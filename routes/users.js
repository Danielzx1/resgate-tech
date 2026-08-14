/**
 * routes/users.js
 * -----------------------------------------------------------------------
 * Dados pessoais da conta (nome, foto, telefone, gênero, endereço,
 * verificação de identidade) — separado de routes/profiles.js, que cuida
 * dos dados de NEGÓCIO do técnico/empresa (categoria, tipos de serviço,
 * avaliações, boost).
 *
 * Quando um técnico/empresa atualiza nome/foto/endereço aqui, espelhamos
 * essas mudanças no perfil de negócio (profiles) também, pra manter tudo
 * sincronizado no mapa e nos cards de busca.
 * -----------------------------------------------------------------------
 */

const express = require("express");
const router = express.Router();
const db = require("../lib/db");

function semSenha(user) {
  if (!user) return null;
  const { senha, ...resto } = user;
  return resto;
}

router.get("/:id", (req, res) => {
  const user = db.getById("users", req.params.id);
  if (!user) return res.status(404).json({ erro: "Usuário não encontrado." });
  res.json(semSenha(user));
});

router.put("/:id", (req, res) => {
  const user = db.getById("users", req.params.id);
  if (!user) return res.status(404).json({ erro: "Usuário não encontrado." });

  const { nome, telefone, genero, fotoUrl, enderecoExato, endereco, lat, lng } = req.body;

  const patchUser = {};
  if (nome !== undefined) patchUser.nome = nome;
  if (telefone !== undefined) patchUser.telefone = telefone;
  if (genero !== undefined) patchUser.genero = genero;
  if (fotoUrl !== undefined) patchUser.fotoUrl = fotoUrl;
  if (enderecoExato !== undefined) patchUser.enderecoExato = enderecoExato;
  if (endereco !== undefined) patchUser.endereco = endereco;
  if (lat !== undefined) patchUser.lat = lat;
  if (lng !== undefined) patchUser.lng = lng;

  const atualizado = db.update("users", user.id, patchUser);

  // Espelha nome/endereço/foto no perfil de negócio (técnico/empresa), se existir
  if (user.perfilId) {
    const patchPerfil = {};
    if (nome !== undefined) patchPerfil.nome = nome;
    if (fotoUrl !== undefined) patchPerfil.fotoUrl = fotoUrl;
    if (enderecoExato !== undefined) patchPerfil.enderecoExato = enderecoExato;
    if (endereco !== undefined) patchPerfil.endereco = endereco;
    if (lat !== undefined) patchPerfil.lat = lat;
    if (lng !== undefined) patchPerfil.lng = lng;
    if (Object.keys(patchPerfil).length) db.update("profiles", user.perfilId, patchPerfil);
  }

  res.json(semSenha(atualizado));
});

// Envio de documento para verificação de identidade (mock — fica "pendente")
router.post("/:id/verificacao", (req, res) => {
  const user = db.getById("users", req.params.id);
  if (!user) return res.status(404).json({ erro: "Usuário não encontrado." });

  const { documentoUrl } = req.body;
  if (!documentoUrl) return res.status(400).json({ erro: "Envie um documento para a verificação." });

  const atualizado = db.update("users", user.id, {
    verificacao: { status: "pendente", documentoUrl, enviadoEm: new Date().toISOString() }
  });

  res.json(semSenha(atualizado));
});

module.exports = router;
