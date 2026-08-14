const express = require("express");
const router = express.Router();
const db = require("../lib/db");

// Listar todos os perfis (com filtro opcional por categoria/tipo)
router.get("/", (req, res) => {
  const { categoria, tipo } = req.query;
  let perfis = db.getAll("profiles").filter((p) => p.ativo);
  if (categoria) perfis = perfis.filter((p) => p.categoria === categoria);
  if (tipo) perfis = perfis.filter((p) => p.tipo === tipo);
  res.json(perfis);
});

// Ver um perfil específico
router.get("/:id", (req, res) => {
  const perfil = db.getById("profiles", req.params.id);
  if (!perfil) return res.status(404).json({ erro: "Perfil não encontrado." });
  const avaliacoes = db.query("reviews", (r) => r.profileId === perfil.id);
  res.json({ ...perfil, avaliacoes });
});

// Atualizar perfil (dados, localização, tipos de serviço)
router.put("/:id", (req, res) => {
  const atualizado = db.update("profiles", req.params.id, req.body);
  if (!atualizado) return res.status(404).json({ erro: "Perfil não encontrado." });
  res.json(atualizado);
});

// Atualizar apenas a localização (chamado quando o app pega o GPS do dispositivo)
router.patch("/:id/localizacao", (req, res) => {
  const { lat, lng, endereco } = req.body;
  if (lat === undefined || lng === undefined) {
    return res.status(400).json({ erro: "lat e lng são obrigatórios." });
  }
  const atualizado = db.update("profiles", req.params.id, { lat, lng, endereco });
  if (!atualizado) return res.status(404).json({ erro: "Perfil não encontrado." });
  res.json(atualizado);
});

// Ativar/desativar assinatura de impulsionamento do perfil
router.patch("/:id/boost", (req, res) => {
  const { boost } = req.body;
  const atualizado = db.update("profiles", req.params.id, { boost: !!boost });
  if (!atualizado) return res.status(404).json({ erro: "Perfil não encontrado." });
  res.json(atualizado);
});

// Criar avaliação (estrelas + comentário)
router.post("/:id/avaliacoes", (req, res) => {
  const perfil = db.getById("profiles", req.params.id);
  if (!perfil) return res.status(404).json({ erro: "Perfil não encontrado." });

  const { estrelas, comentario, clienteNome, servico } = req.body;
  if (!estrelas || estrelas < 1 || estrelas > 5) {
    return res.status(400).json({ erro: "estrelas deve ser um número de 1 a 5." });
  }

  const review = db.create(
    "reviews",
    { profileId: perfil.id, clienteNome: clienteNome || "Cliente", estrelas, comentario: comentario || "", servico: servico || "" },
    "rev"
  );

  const todasAvaliacoes = db.query("reviews", (r) => r.profileId === perfil.id);
  const media = todasAvaliacoes.reduce((sum, r) => sum + r.estrelas, 0) / todasAvaliacoes.length;
  db.update("profiles", perfil.id, {
    estrelasMedia: Math.round(media * 10) / 10,
    avaliacoesCount: todasAvaliacoes.length
  });

  res.status(201).json(review);
});

module.exports = router;
