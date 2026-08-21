/**
 * routes/technicians.js
 * -----------------------------------------------------------------------
 * Rota principal do objetivo do projeto:
 * "Encontrar um técnico especializado baseado na localização do dispositivo"
 * -----------------------------------------------------------------------
 */

const express = require("express");
const router = express.Router();
const db = require("../lib/db");
const { distanceKm } = require("../lib/geo");

// GET /api/technicians/nearby?lat=..&lng=..&raioKm=10&tipoServico=presencial_domicilio&categoria=..
router.get("/nearby", async (req, res) => {
  try {
    const { lat, lng, raioKm, tipoServico, categoria } = req.query;

    if (lat === undefined || lng === undefined) {
      return res.status(400).json({ erro: "lat e lng são obrigatórios (localização do dispositivo)." });
    }

    const origemLat = parseFloat(lat);
    const origemLng = parseFloat(lng);
    const raio = raioKm ? parseFloat(raioKm) : 15; // 15km padrão

    let perfis = (await db.getAll("profiles")).filter((p) => p.ativo && p.lat != null && p.lng != null);

    if (tipoServico) perfis = perfis.filter((p) => (p.tiposServico || []).includes(tipoServico));
    if (categoria) perfis = perfis.filter((p) => p.categoria === categoria);

    const comDistancia = perfis
      .map((p) => ({ ...p, distanciaKm: Math.round(distanceKm(origemLat, origemLng, p.lat, p.lng) * 10) / 10 }))
      .filter((p) => p.distanciaKm <= raio)
      .sort((a, b) => {
        if (a.boost !== b.boost) return a.boost ? -1 : 1;
        return a.distanciaKm - b.distanciaKm;
      });

    res.json(comDistancia);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao buscar técnicos próximos." });
  }
});

module.exports = router;
