const { extractBiodata } = require("../lib/kundliService");

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }
  try {
    const data = await extractBiodata(req.body || {});
    return res.status(200).json(data);
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message || "कुछ गड़बड़ हो गई।" });
  }
};
