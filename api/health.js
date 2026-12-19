module.exports = (req, res) => {
  res.status(200).json({ ok: true, hasEnvKey: Boolean(process.env.GEMINI_API_KEY) });
};
