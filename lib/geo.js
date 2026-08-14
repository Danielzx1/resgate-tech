/**
 * lib/geo.js
 * Cálculo de distância entre coordenadas (fórmula de Haversine).
 * Usado para "encontrar um técnico especializado baseado na localização
 * do dispositivo" — o requisito principal do projeto.
 */

function toRad(value) {
  return (value * Math.PI) / 180;
}

/** Retorna a distância em km entre dois pontos lat/lng. */
function distanceKm(lat1, lng1, lat2, lng2) {
  const R = 6371; // raio da Terra em km
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

module.exports = { distanceKm };
