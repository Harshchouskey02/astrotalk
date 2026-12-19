const { matchKundli } = require("../astrology");

async function geocodePlace(place) {
  if (!place || !place.trim()) return { lat: 23.1815, lon: 79.9864 };
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(place)}`;
    const res = await fetch(url, {
      headers: { "User-Agent": "KundliMatchingApp/1.0" },
      signal: AbortSignal.timeout(5000),
    });
    if (res.ok) {
      const data = await res.json();
      if (data && data.length > 0) {
        return { lat: parseFloat(data[0].lat), lon: parseFloat(data[0].lon) };
      }
    }
  } catch (_) {
    // Fallback to central India coordinates
  }
  return { lat: 23.1815, lon: 79.9864 };
}

async function callGemini(apiKey, parts, jsonMode = false) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`;
  const body = {
    contents: [{ role: "user", parts }],
    generationConfig: jsonMode
      ? { responseMimeType: "application/json", temperature: 0.1 }
      : { temperature: 0.4 },
  };
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error?.message || `Gemini API Error (${res.status})`);
  }
  return data.candidates?.[0]?.content?.parts?.[0]?.text || "";
}

function buildFallbackSummary(boyName, girlName, result) {
  const g = result.totalGunas;
  let verdict = "";
  if (g >= 24) {
    verdict = `${boyName} और ${girlName} की कुंडली में ${g}/36 गुण मिल रहे हैं, जो एक बहुत अच्छा (उत्तम) मिलान माना जाता है।`;
  } else if (g >= 18) {
    verdict = `${boyName} और ${girlName} की कुंडली में ${g}/36 गुण मिल रहे हैं, जो विवाह के लिए एक अच्छा और स्वीकार्य मिलान है।`;
  } else {
    verdict = `${boyName} और ${girlName} की कुंडली में ${g}/36 गुण मिल रहे हैं (18 से कम), इसलिए आगे बढ़ने से पहले किसी अनुभवी पंडित जी से सलाह लेना उचित रहेगा।`;
  }

  const manglikNote = result.girl.isManglik
    ? result.boy.isManglik
      ? "लड़का और लड़की दोनों मांगलिक हैं, इसलिए मांगलिक दोष आपस में संतुलित हो जाता है।"
      : "लड़की मांगलिक हैं (जबकि लड़का मांगलिक नहीं हैं), इस पर पंडित जी से परामर्श लेना अच्छा रहेगा।"
    : "लड़की मांगलिक नहीं हैं, जो इस मिलान के लिए शुभ संकेत है।";

  const doshaParts = [];
  if (result.nadiDosha) doshaParts.push("नाड़ी दोष");
  if (result.bhakootDosha) doshaParts.push("भकूट दोष");
  const doshaNote =
    doshaParts.length > 0
      ? ` ध्यान दें: कुंडली में ${doshaParts.join(" और ")} दिख रहा है।`
      : " कोई बड़ा नाड़ी या भकूट दोष नहीं है।";

  return `${verdict} ${manglikNote}${doshaNote}`;
}

async function extractBiodata({ imageBase64, mimeType, apiKey }) {
  const key = (apiKey || process.env.GEMINI_API_KEY || "").trim();
  if (!key) {
    const err = new Error("Gemini API Key नहीं मिली। कृपया सेटिंग में अपनी फ्री Gemini API Key डालें या विवरण हाथ से भरें।");
    err.status = 400;
    throw err;
  }
  if (!imageBase64 || !mimeType) {
    const err = new Error("कृपया बायोडाटा की फोटो या PDF अपलोड करें।");
    err.status = 400;
    throw err;
  }

  const prompt = `Extract the girl's marriage biodata details from this image/document.
Return ONLY valid JSON with these exact keys:
{
  "name": "Full name as written, or empty string if missing",
  "dob": "Date of birth in DD-MM-YYYY format, or empty string if missing",
  "time": "Time of birth in HH:MM AM/PM format (e.g. 07:47 AM), or empty string if missing",
  "place": "Place of birth (City, State), or empty string if missing"
}
If any field is written in Hindi, transliterate or keep the city/name clearly. Do not guess missing fields.`;

  const text = await callGemini(
    key,
    [
      { text: prompt },
      { inlineData: { mimeType, data: imageBase64 } },
    ],
    true
  );
  const parsed = JSON.parse(text);
  return {
    name: parsed.name || "",
    dob: parsed.dob || "",
    time: parsed.time || "",
    place: parsed.place || "",
  };
}

async function performMatch({ boy, girl, apiKey }) {
  if (!girl?.dob) {
    const err = new Error("लड़की की जन्म तिथि (Date of Birth) आवश्यक है।");
    err.status = 400;
    throw err;
  }

  const boyCoords = await geocodePlace(boy.place || "Jabalpur, Madhya Pradesh");
  const girlCoords = await geocodePlace(girl.place || "Jabalpur, Madhya Pradesh");

  const result = matchKundli(
    { ...boy, lat: boyCoords.lat, lon: boyCoords.lon },
    { ...girl, lat: girlCoords.lat, lon: girlCoords.lon }
  );

  const key = (apiKey || process.env.GEMINI_API_KEY || "").trim();
  let summary = buildFallbackSummary(boy.name || "लड़का", girl.name || "लड़की", result);

  if (key) {
    try {
      const summaryPrompt = `आप एक अनुभवी और विनम्र भारतीय ज्योतिषी हैं। एक माँ अपने बेटे (${boy.name}) के लिए लड़की (${girl.name || "लड़की"}) की कुंडली देख रही हैं।
नीचे दिए गए सटीक गणना परिणाम के आधार पर, बहुत ही सरल, आदरणीय और समझने में आसान हिंदी में 3-4 वाक्यों का संक्षिप्त सारांश (Astrotalk जैसा) लिखें:
- कुल गुण मिलान: ${result.totalGunas} / 36
- लड़के की राशि: ${result.boy.rashi.hi}, नक्षत्र: ${result.boy.nakshatra[0]}
- लड़की की राशि: ${result.girl.rashi.hi}, नक्षत्र: ${result.girl.nakshatra[0]}
- लड़की मांगलिक है?: ${result.girl.isManglik ? "हाँ (मांगलिक)" : "नहीं"}
- लड़का मांगलिक है?: ${result.boy.isManglik ? "हाँ (मांगलिक)" : "नहीं"}
- नाड़ी दोष: ${result.nadiDosha ? "हाँ" : "नहीं"}, भकूट दोष: ${result.bhakootDosha ? "हाँ" : "नहीं"}
${result.girl.timeEstimated ? "- नोट: लड़की का जन्म समय उपलब्ध नहीं था, इसलिए दोपहर 12:00 बजे के आधार पर गणना की गई है।" : ""}

सीधा हिंदी सारांश लिखें, कोई अंग्रेज़ी शब्द या बुलेट पॉइंट न डालें।`;
      const aiSummary = await callGemini(key, [{ text: summaryPrompt }], false);
      if (aiSummary && aiSummary.trim()) {
        summary = aiSummary.trim();
      }
    } catch (_) {
      // Keep deterministic Hindi summary fallback
    }
  }

  return {
    totalGunas: result.totalGunas,
    maxGunas: result.maxGunas,
    kootas: result.kootas,
    nadiDosha: result.nadiDosha,
    bhakootDosha: result.bhakootDosha,
    boy: {
      name: boy.name,
      rashi: result.boy.rashi.hi,
      nakshatra: result.boy.nakshatra[0],
      isManglik: result.boy.isManglik,
    },
    girl: {
      name: girl.name || "लड़की",
      rashi: result.girl.rashi.hi,
      nakshatra: result.girl.nakshatra[0],
      isManglik: result.girl.isManglik,
      timeEstimated: result.girl.timeEstimated,
    },
    summary,
  };
}

module.exports = { extractBiodata, performMatch };
