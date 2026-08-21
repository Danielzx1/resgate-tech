/**
 * lib/cloudinary.js
 * -----------------------------------------------------------------------
 * Configuração do Cloudinary (armazenamento de imagens/arquivos), mesmo
 * padrão usado no projeto Selma Crochê — plano free, sem custo.
 * Precisa de 3 variáveis de ambiente (Cloudinary Console → Dashboard):
 *   CLOUDINARY_CLOUD_NAME
 *   CLOUDINARY_API_KEY
 *   CLOUDINARY_API_SECRET
 * -----------------------------------------------------------------------
 */

const cloudinary = require("cloudinary").v2;

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

module.exports = cloudinary;
