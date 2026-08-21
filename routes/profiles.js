const express = require("express");
const router = express.Router();
const db = require("../lib/db");

// Listar todos os perfis (com filtro opcional por categoria/tipo)
router.get("/", async (req, res) => {
  try {
    const { categoria, tipo } = req.query;
    let perfis = (await db.getAll("profiles")).filter((p) => p.ativo);
    if (categoria) perfis = perfis.filter((p) => p.categoria === categoria);
    if (tipo) perfis = perfis.filter((p) => p.tipo === tipo);
    res.json(perfis);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao buscar perfis." });
  }
});

// Ver um perfil específico
router.get("/:id", async (req, res) => {
  try {
    const perfil = await db.getById("profiles", req.params.id);
    if (!perfil) return res.status(404).json({ erro: "Perfil não encontrado." });
    const avaliacoes = await db.query("reviews", (r) => r.profileId === perfil.id);
    res.json({ ...perfil, avaliacoes });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao buscar perfil." });
  }
});

// Atualizar perfil (dados, localização, tipos de serviço)
router.put("/:id", async (req, res) => {
  try {
    const atualizado = await db.update("profiles", req.params.id, req.body);
    if (!atualizado) return res.status(404).json({ erro: "Perfil não encontrado." });
    res.json(atualizado);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao atualizar perfil." });
  }
});

// Atualizar apenas a localização (chamado quando o app pega o GPS do dispositivo)
router.patch("/:id/localizacao", async (req, res) => {
  try {
    const { lat, lng, endereco } = req.body;
    if (lat === undefined || lng === undefined) {
      return res.status(400).json({ erro: "lat e lng são obrigatórios." });
    }
    const atualizado = await db.update("profiles", req.params.id, { lat, lng, endereco });
    if (!atualizado) return res.status(404).json({ erro: "Perfil não encontrado." });
    res.json(atualizado);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao atualizar localização." });
  }
});

// Ativar/desativar assinatura de impulsionamento do perfil
router.patch("/:id/boost", async (req, res) => {
  try {
    const { boost } = req.body;
    const atualizado = await db.update("profiles", req.params.id, { boost: !!boost });
    if (!atualizado) return res.status(404).json({ erro: "Perfil não encontrado." });
    res.json(atualizado);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao atualizar boost." });
  }
});

// Criar avaliação (estrelas + comentário)
router.post("/:id/avaliacoes", async (req, res) => {
  try {
    const perfil = await db.getById("profiles", req.params.id);
    if (!perfil) return res.status(404).json({ erro: "Perfil não encontrado." });

    const { estrelas, comentario, clienteNome, servico } = req.body;
    if (!estrelas || estrelas < 1 || estrelas > 5) {
      return res.status(400).json({ erro: "estrelas deve ser um número de 1 a 5." });
    }

    const review = await db.create(
      "reviews",
      { profileId: perfil.id, clienteNome: clienteNome || "Cliente", estrelas, comentario: comentario || "", servico: servico || "" },
      "rev"
    );

    const todasAvaliacoes = await db.query("reviews", (r) => r.profileId === perfil.id);
    const media = todasAvaliacoes.reduce((sum, r) => sum + r.estrelas, 0) / todasAvaliacoes.length;
    await db.update("profiles", perfil.id, {
      estrelasMedia: Math.round(media * 10) / 10,
      avaliacoesCount: todasAvaliacoes.length
    });

    res.status(201).json(review);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao criar avaliação." });
  }
});

module.exports = router;
