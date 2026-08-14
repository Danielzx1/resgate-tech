/**
 * routes/upload.js
 * -----------------------------------------------------------------------
 * Upload de arquivos (hoje: certificado/comprovante do técnico autônomo).
 * Guarda os arquivos em public/uploads e devolve a URL pública.
 *
 * QUANDO FORMOS PRO FIREBASE: trocamos o multer.diskStorage por upload
 * pro Cloudinary (mesmo padrão já usado no projeto Selma Crochê, pra não
 * depender do plano pago do Firebase Storage) — só essa rota muda, o
 * front-end continua chamando POST /api/upload normalmente.
 * -----------------------------------------------------------------------
 */

const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");

const router = express.Router();

const UPLOAD_DIR = path.join(__dirname, "..", "public", "uploads");
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const TIPOS_PERMITIDOS = [".pdf", ".jpg", ".jpeg", ".png"];

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const nomeUnico = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`;
    cb(null, nomeUnico);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!TIPOS_PERMITIDOS.includes(ext)) {
      return cb(new Error("Formato não permitido. Use PDF, JPG ou PNG."));
    }
    cb(null, true);
  }
});

router.post("/", (req, res) => {
  upload.single("arquivo")(req, res, (err) => {
    if (err) return res.status(400).json({ erro: err.message });
    if (!req.file) return res.status(400).json({ erro: "Nenhum arquivo enviado." });
    res.status(201).json({ url: `/uploads/${req.file.filename}` });
  });
});

module.exports = router;
