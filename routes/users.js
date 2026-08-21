/**
 * routes/users.js
 * -----------------------------------------------------------------------
 * Dados pessoais da conta (nome, foto, telefone, gênero, endereço,
 * verificação de identidade) — separado de routes/profiles.js, que cuida
 * dos dados de NEGÓCIO do técnico/empresa (categoria, tipos de serviço,
 * avaliações, boost).
 * -----------------------------------------------------------------------
 */

const express = require("express");
const router = express.Router();
const db = require("../lib/db");

router.get("/:id", async (req, res) => {
  try {
    const user = await db.getById("users", req.params.id);
    if (!user) return res.status(404).json({ erro: "Usuário não encontrado." });
    res.json(user);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao buscar usuário." });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const user = await db.getById("users", req.params.id);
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

    const atualizado = await db.update("users", user.id, patchUser);

    if (user.perfilId) {
      const patchPerfil = {};
      if (nome !== undefined) patchPerfil.nome = nome;
      if (fotoUrl !== undefined) patchPerfil.fotoUrl = fotoUrl;
      if (enderecoExato !== undefined) patchPerfil.enderecoExato = enderecoExato;
      if (endereco !== undefined) patchPerfil.endereco = endereco;
      if (lat !== undefined) patchPerfil.lat = lat;
      if (lng !== undefined) patchPerfil.lng = lng;
      if (Object.keys(patchPerfil).length) await db.update("profiles", user.perfilId, patchPerfil);
    }

    res.json(atualizado);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao atualizar usuário." });
  }
});

// Envio de documento para verificação de identidade (mock — fica "pendente")
router.post("/:id/verificacao", async (req, res) => {
  try {
    const user = await db.getById("users", req.params.id);
    if (!user) return res.status(404).json({ erro: "Usuário não encontrado." });

    const { documentoUrl } = req.body;
    if (!documentoUrl) return res.status(400).json({ erro: "Envie um documento para a verificação." });

    const atualizado = await db.update("users", user.id, {
      verificacao: { status: "pendente", documentoUrl, enviadoEm: new Date().toISOString() }
    });

    res.json(atualizado);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao enviar verificação." });
  }
});

module.exports = router;
