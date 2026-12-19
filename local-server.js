const http = require("http");
const fs = require("fs");
const path = require("path");
const { extractBiodata, performMatch } = require("./lib/kundliService");

function loadEnv() {
  const envPath = path.join(__dirname, ".env");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}
loadEnv();

const PORT = process.env.PORT || 3000;

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 15 * 1024 * 1024) {
        reject(new Error("फ़ाइल बहुत बड़ी है (अधिकतम 10MB)।"));
      }
    });
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (e) {
        reject(new Error("Invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

function sendJson(res, status, obj) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(obj));
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === "GET" && (req.url === "/" || req.url === "/index.html")) {
      const html = fs.readFileSync(path.join(__dirname, "public", "index.html"), "utf8");
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(html);
      return;
    }

    if (req.method === "GET" && req.url === "/api/health") {
      return sendJson(res, 200, { ok: true, hasEnvKey: Boolean(process.env.GEMINI_API_KEY) });
    }

    if (req.method === "POST" && req.url === "/api/extract") {
      const body = await readJsonBody(req);
      const data = await extractBiodata(body);
      return sendJson(res, 200, data);
    }

    if (req.method === "POST" && req.url === "/api/match") {
      const body = await readJsonBody(req);
      const data = await performMatch(body);
      return sendJson(res, 200, data);
    }

    res.writeHead(404);
    res.end("Not found");
  } catch (err) {
    sendJson(res, err.status || 500, { error: err.message || "कुछ गड़बड़ हो गई।" });
  }
});

server.listen(PORT, () => {
  console.log(`Kundli Matching App running at http://localhost:${PORT}`);
});
