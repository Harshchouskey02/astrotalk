// Deterministic Vedic Astrology & Ashtakoota Guna Milan Engine
// Uses Meeus lunar terms, JPL Keplerian Mars elements, and Lahiri Ayanamsa.

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

function norm360(deg) {
  let d = deg % 360;
  return d < 0 ? d + 360 : d;
}

const RASHIS = [
  { id: 0, en: "Mesha (Aries)", hi: "मेष", lord: "Mars", varna: 1 },
  { id: 1, en: "Vrishabha (Taurus)", hi: "वृषभ", lord: "Venus", varna: 2 },
  { id: 2, en: "Mithuna (Gemini)", hi: "मिथुन", lord: "Mercury", varna: 3 },
  { id: 3, en: "Karka (Cancer)", hi: "कर्क", lord: "Moon", varna: 0 },
  { id: 4, en: "Simha (Leo)", hi: "सिंह", lord: "Sun", varna: 1 },
  { id: 5, en: "Kanya (Virgo)", hi: "कन्या", lord: "Mercury", varna: 2 },
  { id: 6, en: "Tula (Libra)", hi: "तुला", lord: "Venus", varna: 3 },
  { id: 7, en: "Vrishchika (Scorpio)", hi: "वृश्चिक", lord: "Mars", varna: 0 },
  { id: 8, en: "Dhanu (Sagittarius)", hi: "धनु", lord: "Jupiter", varna: 1 },
  { id: 9, en: "Makara (Capricorn)", hi: "मकर", lord: "Saturn", varna: 2 },
  { id: 10, en: "Kumbha (Aquarius)", hi: "कुंभ", lord: "Saturn", varna: 3 },
  { id: 11, en: "Meena (Pisces)", hi: "मीन", lord: "Jupiter", varna: 0 },
];

// 27 Nakshatras: [hiName, enName, gana (0=Deva,1=Manushya,2=Rakshasa), nadi (0=Adi,1=Madhya,2=Antya), yoniIndex (0-13)]
// Yoni indices: 0=Ashwa, 1=Gaja, 2=Mesha, 3=Sarpa, 4=Shwan, 5=Marjar, 6=Mushak, 7=Gau, 8=Mahish, 9=Vyaghra, 10=Mriga, 11=Vanar, 12=Nakul, 13=Simha
const NAKSHATRAS = [
  ["अश्विनी", "Ashwini", 0, 0, 0],
  ["भरणी", "Bharani", 1, 1, 1],
  ["कृत्तिका", "Krittika", 2, 2, 2],
  ["रोहिणी", "Rohini", 1, 2, 3],
  ["मृगशिरा", "Mrigashira", 0, 1, 3],
  ["आर्द्रा", "Ardra", 1, 0, 4],
  ["पुनर्वसु", "Punarvasu", 0, 0, 5],
  ["पुष्य", "Pushya", 0, 1, 2],
  ["अश्लेषा", "Ashlesha", 2, 2, 5],
  ["मघा", "Magha", 2, 2, 6],
  ["पूर्वा फाल्गुनी", "Purva Phalguni", 1, 1, 6],
  ["उत्तरा फाल्गुनी", "Uttara Phalguni", 1, 0, 7],
  ["हस्त", "Hasta", 0, 0, 8],
  ["चित्रा", "Chitra", 2, 1, 9],
  ["स्वाति", "Swati", 0, 2, 8],
  ["विशाखा", "Vishakha", 2, 2, 9],
  ["अनुराधा", "Anuradha", 0, 1, 10],
  ["ज्येष्ठा", "Jyeshtha", 2, 0, 10],
  ["मूल", "Moola", 2, 0, 4],
  ["पूर्वाषाढ़ा", "Purva Ashadha", 1, 1, 11],
  ["उत्तराषाढ़ा", "Uttara Ashadha", 1, 2, 12],
  ["श्रवण", "Shravana", 0, 2, 11],
  ["धनिष्ठा", "Dhanishta", 2, 1, 13],
  ["शतभिषा", "Shatabhisha", 2, 0, 0],
  ["पूर्वा भाद्रपद", "Purva Bhadrapada", 1, 0, 13],
  ["उत्तरा भाद्रपद", "Uttara Bhadrapada", 1, 1, 7],
  ["रेवती", "Revati", 0, 2, 1],
];

// Yoni 14x14 compatibility (4 = same, 3 = friendly, 2 = neutral, 1 = unfriendly, 0 = sworn enemy)
const YONI_ENEMIES = new Set([
  "0-8", "8-0", // Horse - Buffalo
  "1-13", "13-1", // Elephant - Lion
  "2-11", "11-2", // Sheep - Monkey
  "3-12", "12-3", // Serpent - Mongoose
  "4-10", "10-4", // Dog - Deer
  "5-6", "6-5", // Cat - Rat
  "7-9", "9-7", // Cow - Tiger
]);

function getYoniScore(y1, y2) {
  if (y1 === y2) return 4;
  if (YONI_ENEMIES.has(`${y1}-${y2}`)) return 0;
  // Standard friendly/neutral approximation for non-enemy pairs
  const group1 = [0, 1, 2, 7, 10, 11]; // herbivore/mild
  const group2 = [3, 4, 5, 6, 8, 9, 12, 13];
  if ((group1.includes(y1) && group1.includes(y2)) || (group2.includes(y1) && group2.includes(y2))) {
    return 3;
  }
  return 2;
}

// Planetary Friendship (5 = both friends, 4 = friend+neutral, 3 = both neutral, 1 = friend+enemy, 0.5 = neutral+enemy, 0 = both enemy)
const PLANET_REL = {
  Sun: { friends: ["Moon", "Mars", "Jupiter"], neutral: ["Mercury"], enemies: ["Venus", "Saturn"] },
  Moon: { friends: ["Sun", "Mercury"], neutral: ["Mars", "Jupiter", "Venus", "Saturn"], enemies: [] },
  Mars: { friends: ["Sun", "Moon", "Jupiter"], neutral: ["Venus", "Saturn"], enemies: ["Mercury"] },
  Mercury: { friends: ["Sun", "Venus"], neutral: ["Mars", "Jupiter", "Saturn"], enemies: ["Moon"] },
  Jupiter: { friends: ["Sun", "Moon", "Mars"], neutral: ["Saturn"], enemies: ["Mercury", "Venus"] },
  Venus: { friends: ["Mercury", "Saturn"], neutral: ["Mars", "Jupiter"], enemies: ["Sun", "Moon"] },
  Saturn: { friends: ["Mercury", "Venus"], neutral: ["Jupiter"], enemies: ["Sun", "Moon", "Mars"] },
};

function relType(p1, p2) {
  if (p1 === p2) return "friend";
  if (PLANET_REL[p1].friends.includes(p2)) return "friend";
  if (PLANET_REL[p1].neutral.includes(p2)) return "neutral";
  return "enemy";
}

function getGrahaMaitriScore(lord1, lord2) {
  if (lord1 === lord2) return 5;
  const r1 = relType(lord1, lord2);
  const r2 = relType(lord2, lord1);
  if (r1 === "friend" && r2 === "friend") return 5;
  if ((r1 === "friend" && r2 === "neutral") || (r1 === "neutral" && r2 === "friend")) return 4;
  if (r1 === "neutral" && r2 === "neutral") return 3;
  if ((r1 === "friend" && r2 === "enemy") || (r1 === "enemy" && r2 === "friend")) return 1;
  if ((r1 === "neutral" && r2 === "enemy") || (r1 === "enemy" && r2 === "neutral")) return 0.5;
  return 0;
}

// Vashya types: 0=Chatushpada, 1=Manava, 2=Jalachara, 3=Vanachara, 4=Keeta
function getVashyaType(siderealDeg) {
  const rashi = Math.floor(siderealDeg / 30);
  const degInRashi = siderealDeg % 30;
  if (rashi === 0 || rashi === 1) return 0; // Mesha, Vrishabha
  if (rashi === 2 || rashi === 5 || rashi === 6 || rashi === 10) return 1; // Mithuna, Kanya, Tula, Kumbha
  if (rashi === 3 || rashi === 11) return 2; // Karka, Meena
  if (rashi === 4) return 3; // Simha
  if (rashi === 7) return 4; // Vrishchika
  if (rashi === 8) return degInRashi < 15 ? 1 : 0; // Dhanu
  if (rashi === 9) return degInRashi < 15 ? 0 : 2; // Makara
  return 1;
}

// Vashya matrix [boy][girl]
const VASHYA_MATRIX = [
  [2, 1, 1, 0, 1],     // Chatushpada
  [1, 2, 1, 0, 1],     // Manava
  [1, 1, 2, 0, 1],     // Jalachara
  [0, 0, 0, 2, 0],     // Vanachara
  [1, 1, 1, 0, 2],     // Keeta
];

// Gana matrix [boy][girl] (0=Deva, 1=Manushya, 2=Rakshasa)
const GANA_MATRIX = [
  [6, 6, 1],
  [5, 6, 0],
  [1, 0, 6],
];

function toJulianDay(year, month, day, hourDecimalUTC) {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + hourDecimalUTC / 24 + B - 1524.5;
}

function getLahiriAyanamsa(jd) {
  const yearsSinceJ2000 = (jd - 2451545.0) / 365.25;
  return 23.8546 + 0.01396971 * yearsSinceJ2000;
}

// Meeus Ch. 47 Lunar Longitude (tropical, degrees)
function getMoonLongitudeTropical(jd) {
  const T = (jd - 2451545.0) / 36525.0;
  const Lp = norm360(218.3164477 + 481267.88123421 * T - 0.0015786 * T * T);
  const D = norm360(297.8501921 + 445267.1114034 * T - 0.0018819 * T * T);
  const M = norm360(357.5291092 + 35999.0502909 * T - 0.0001536 * T * T);
  const Mp = norm360(134.9633964 + 477198.8675055 * T + 0.0087414 * T * T);
  const F = norm360(93.2720950 + 483202.0175233 * T - 0.0036539 * T * T);

  const dL =
    6.288774 * Math.sin(Mp * DEG2RAD) +
    1.274027 * Math.sin((2 * D - Mp) * DEG2RAD) +
    0.658314 * Math.sin(2 * D * DEG2RAD) +
    0.213618 * Math.sin(2 * Mp * DEG2RAD) -
    0.185116 * Math.sin(M * DEG2RAD) -
    0.114332 * Math.sin(2 * F * DEG2RAD) +
    0.058793 * Math.sin((2 * D - 2 * Mp) * DEG2RAD) +
    0.057066 * Math.sin((2 * D - M - Mp) * DEG2RAD) +
    0.053322 * Math.sin((2 * D + Mp) * DEG2RAD) +
    0.045758 * Math.sin((2 * D - M) * DEG2RAD) -
    0.040923 * Math.sin((M - Mp) * DEG2RAD) -
    0.034720 * Math.sin(D * DEG2RAD) -
    0.030383 * Math.sin((M + Mp) * DEG2RAD) +
    0.015327 * Math.sin((2 * D - 2 * F) * DEG2RAD) -
    0.012528 * Math.sin((Mp + 2 * F) * DEG2RAD) +
    0.010980 * Math.sin((Mp - 2 * F) * DEG2RAD);

  return norm360(Lp + dL);
}

// Heliocentric -> Geocentric Mars Longitude (JPL J2000 elements)
function getMarsLongitudeTropical(jd) {
  const T = (jd - 2451545.0) / 36525.0;

  // Earth
  const e_a = 1.00000261;
  const e_e = 0.01671123 - 0.00004392 * T;
  const e_L = norm360(100.46457166 + 35999.37244981 * T);
  const e_w = norm360(102.93768193 + 0.32327364 * T);
  const e_M = norm360(e_L - e_w) * DEG2RAD;
  const e_E = e_M + e_e * Math.sin(e_M) + 0.5 * e_e * e_e * Math.sin(2 * e_M);
  const ex = e_a * (Math.cos(e_E) - e_e);
  const ey = e_a * Math.sqrt(1 - e_e * e_e) * Math.sin(e_E);
  const e_lon = e_w * DEG2RAD;
  const xe = ex * Math.cos(e_lon) - ey * Math.sin(e_lon);
  const ye = ex * Math.sin(e_lon) + ey * Math.cos(e_lon);

  // Mars
  const m_a = 1.52371034;
  const m_e = 0.09339410 + 0.00007882 * T;
  const m_i = (1.84969142 - 0.00813131 * T) * DEG2RAD;
  const m_L = norm360(-4.55343205 + 19140.30268499 * T);
  const m_wbar = norm360(-23.94362959 + 0.44441088 * T);
  const m_O = norm360(49.55953891 - 0.29257343 * T) * DEG2RAD;
  const m_w = norm360(m_wbar - m_O * RAD2DEG) * DEG2RAD;
  const m_M = norm360(m_L - m_wbar) * DEG2RAD;

  let m_E = m_M;
  for (let i = 0; i < 5; i++) {
    m_E = m_M + m_e * Math.sin(m_E);
  }
  const xp = m_a * (Math.cos(m_E) - m_e);
  const yp = m_a * Math.sqrt(1 - m_e * m_e) * Math.sin(m_E);

  const xm =
    (Math.cos(m_w) * Math.cos(m_O) - Math.sin(m_w) * Math.sin(m_O) * Math.cos(m_i)) * xp +
    (-Math.sin(m_w) * Math.cos(m_O) - Math.cos(m_w) * Math.sin(m_O) * Math.cos(m_i)) * yp;
  const ym =
    (Math.cos(m_w) * Math.sin(m_O) + Math.sin(m_w) * Math.cos(m_O) * Math.cos(m_i)) * xp +
    (-Math.sin(m_w) * Math.sin(m_O) + Math.cos(m_w) * Math.cos(m_O) * Math.cos(m_i)) * yp;

  return norm360(Math.atan2(ym - ye, xm - xe) * RAD2DEG);
}

// Sidereal Ascendant (Lagna)
function getAscendantSidereal(jd, latDeg, lonDeg, ayanamsa) {
  const T = (jd - 2451545.0) / 36525.0;
  const gmst = norm360(280.46061837 + 360.98564736629 * (jd - 2451545.0) + 0.000387933 * T * T);
  const lst = norm360(gmst + lonDeg) * DEG2RAD;
  const eps = (23.4392911 - 0.0130042 * T) * DEG2RAD;
  const lat = latDeg * DEG2RAD;

  const y = Math.cos(lst);
  const x = -(Math.sin(lst) * Math.cos(eps) + Math.tan(lat) * Math.sin(eps));
  const tropAsc = norm360(Math.atan2(y, x) * RAD2DEG);
  return norm360(tropAsc - ayanamsa);
}

function parseDateTime(dobStr, timeStr) {
  // Supports YYYY-MM-DD or DD-MM-YYYY or DD/MM/YYYY
  let year, month, day;
  const cleanDob = dobStr.trim();
  if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(cleanDob)) {
    [year, month, day] = cleanDob.split("-").map(Number);
  } else {
    const parts = cleanDob.split(/[-/.]/).map(Number);
    if (parts.length === 3) {
      if (parts[2] > 1000) {
        [day, month, year] = parts;
      } else {
        [year, month, day] = parts;
      }
    }
  }

  let hour = 12, minute = 0;
  let timeEstimated = false;
  if (timeStr && timeStr.trim()) {
    const m = timeStr.trim().match(/(\d{1,2})[:.](\d{2})\s*(AM|PM)?/i);
    if (m) {
      hour = parseInt(m[1], 10);
      minute = parseInt(m[2], 10);
      const ampm = m[3] ? m[3].toUpperCase() : null;
      if (ampm === "PM" && hour < 12) hour += 12;
      if (ampm === "AM" && hour === 12) hour = 0;
    } else {
      timeEstimated = true;
    }
  } else {
    timeEstimated = true;
  }

  return { year, month, day, hour, minute, timeEstimated };
}

function computeChart(person) {
  const { year, month, day, hour, minute, timeEstimated } = parseDateTime(person.dob, person.time);
  const tzOffset = person.tzOffset ?? 5.5; // Default IST +5:30
  const hourUTC = hour + minute / 60 - tzOffset;
  const jd = toJulianDay(year, month, day, hourUTC);
  const ayanamsa = getLahiriAyanamsa(jd);

  const moonSid = norm360(getMoonLongitudeTropical(jd) - ayanamsa);
  const marsSid = norm360(getMarsLongitudeTropical(jd) - ayanamsa);
  const lagnaSid = getAscendantSidereal(jd, person.lat ?? 23.1815, person.lon ?? 79.9864, ayanamsa);

  const rashiIdx = Math.floor(moonSid / 30);
  const nakSize = 360 / 27;
  const nakIdx = Math.floor(moonSid / nakSize);
  const pada = Math.floor((moonSid % nakSize) / (nakSize / 4)) + 1;

  const lagnaRashi = Math.floor(lagnaSid / 30);
  const marsRashi = Math.floor(marsSid / 30);

  // House of Mars from Lagna (1..12) and from Moon (1..12)
  const marsHouseFromLagna = ((marsRashi - lagnaRashi + 12) % 12) + 1;
  const marsHouseFromMoon = ((marsRashi - rashiIdx + 12) % 12) + 1;
  const manglikHouses = [1, 2, 4, 7, 8, 12];
  const isManglikLagna = manglikHouses.includes(marsHouseFromLagna);
  const isManglikMoon = manglikHouses.includes(marsHouseFromMoon);

  return {
    moonSid,
    rashiIdx,
    rashi: RASHIS[rashiIdx],
    nakIdx,
    nakshatra: NAKSHATRAS[nakIdx],
    pada,
    lagnaRashi: RASHIS[lagnaRashi],
    marsRashi: RASHIS[marsRashi],
    marsHouseFromLagna,
    marsHouseFromMoon,
    isManglik: isManglikLagna,
    isManglikMoon,
    timeEstimated,
  };
}

function matchKundli(boyInput, girlInput) {
  const boy = computeChart(boyInput);
  const girl = computeChart(girlInput);

  // 1. Varna (1)
  const varna = boy.rashi.varna <= girl.rashi.varna ? 1 : 0;

  // 2. Vashya (2)
  const vashya = VASHYA_MATRIX[getVashyaType(boy.moonSid)][getVashyaType(girl.moonSid)];

  // 3. Tara (3)
  const countGtoB = ((boy.nakIdx - girl.nakIdx + 27) % 27) + 1;
  const countBtoG = ((girl.nakIdx - boy.nakIdx + 27) % 27) + 1;
  const badTaras = [3, 5, 7];
  const t1Bad = badTaras.includes(((countGtoB - 1) % 9) + 1);
  const t2Bad = badTaras.includes(((countBtoG - 1) % 9) + 1);
  const tara = !t1Bad && !t2Bad ? 3 : !t1Bad || !t2Bad ? 1.5 : 0;

  // 4. Yoni (4)
  const yoni = getYoniScore(boy.nakshatra[4], girl.nakshatra[4]);

  // 5. Graha Maitri (5)
  const grahaMaitri = getGrahaMaitriScore(boy.rashi.lord, girl.rashi.lord);

  // 6. Gana (6)
  const gana = GANA_MATRIX[boy.nakshatra[2]][girl.nakshatra[2]];

  // 7. Bhakoot (7)
  const rashiDiff = ((girl.rashiIdx - boy.rashiIdx + 12) % 12) + 1;
  const badBhakoot = [2, 12, 5, 9, 6, 8].includes(rashiDiff);
  const bhakoot = badBhakoot ? 0 : 7;

  // 8. Nadi (8)
  const nadi = boy.nakshatra[3] === girl.nakshatra[3] ? 0 : 8;

  const totalGunas = varna + vashya + tara + yoni + grahaMaitri + gana + bhakoot + nadi;

  const kootas = [
    { name: "वर्ण (Varna)", max: 1, score: varna },
    { name: "वश्य (Vashya)", max: 2, score: vashya },
    { name: "तारा (Tara)", max: 3, score: tara },
    { name: "योनि (Yoni)", max: 4, score: yoni },
    { name: "ग्रह मैत्री (Graha Maitri)", max: 5, score: grahaMaitri },
    { name: "गण (Gana)", max: 6, score: gana },
    { name: "भकूट (Bhakoot)", max: 7, score: bhakoot },
    { name: "नाड़ी (Nadi)", max: 8, score: nadi },
  ];

  return {
    totalGunas,
    maxGunas: 36,
    kootas,
    boy,
    girl,
    nadiDosha: nadi === 0,
    bhakootDosha: bhakoot === 0,
  };
}

module.exports = { matchKundli, computeChart };
