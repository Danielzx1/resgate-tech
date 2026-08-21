/**
 * routes/upload.js
 * -----------------------------------------------------------------------
 * Upload de arquivos (foto de perfil, certificado do técnico, documento
 * de verificação) — guardado no Cloudinary, não no disco do servidor.
 *
 * Isso importa especialmente agora que o app vai ficar online: no Render
 * (e na maioria dos serviços de hospedagem grátis) o disco é EFÊMERO —
 * some a cada novo deploy ou reinício. Guardando no Cloudinary, os
 * arquivos ficam permanentes de verdade.
 * -----------------------------------------------------------------------
 */

const express = require("express");
const multer = require("multer");
const cloudinary = require("../lib/cloudinary");

const router = express.Router();

const TIPOS_PERMITIDOS = ["application/pdf", "image/jpeg", "image/jpg", "image/png"];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    if (!TIPOS_PERMITIDOS.includes(file.mimetype)) {
      return cb(new Error("Formato não permitido. Use PDF, JPG ou PNG."));
    }
    cb(null, true);
  }
});

function enviarParaCloudinary(buffer) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream({ folder: "resgate-tech", resource_type: "auto" }, (err, result) => {
      if (err) return reject(err);
      resolve(result);
    });
    stream.end(buffer);
  });
}

router.post("/", (req, res) => {
  upload.single("arquivo")(req, res, async (err) => {
    if (err) return res.status(400).json({ erro: err.message });
    if (!req.file) return res.status(400).json({ erro: "Nenhum arquivo enviado." });

    try {
      const resultado = await enviarParaCloudinary(req.file.buffer);
      res.status(201).json({ url: resultado.secure_url });
    } catch (erroUpload) {
      console.error("Erro no upload pro Cloudinary:", erroUpload);
      res.status(500).json({ erro: "Erro ao enviar o arquivo. Tente novamente." });
    }
  });
});

module.exports = router;
