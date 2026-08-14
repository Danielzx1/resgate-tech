/**
 * lib/db.js
 * -----------------------------------------------------------------------
 * Camada de acesso a dados do Resgate-Tech.
 *
 * FASE ATUAL: armazenamento em arquivo JSON local (data/db.json), que faz
 * o papel de "local storage" do lado do servidor enquanto o app não sobe
 * pro Firebase.
 *
 * FASE FUTURA: quando formos migrar pro Firebase, cada função abaixo será
 * reescrita usando Firestore (getDocs, addDoc, updateDoc, deleteDoc), mas
 * a ASSINATURA das funções (nomes e parâmetros) continua a mesma. Ou seja,
 * as rotas em routes/*.js não vão precisar mudar quase nada — só trocamos
 * o "motor" aqui dentro. É o mesmo padrão usado no projeto Selma Crochê.
 * -----------------------------------------------------------------------
 */

const fs = require("fs");
const path = require("path");

const DB_PATH = path.join(__dirname, "..", "data", "db.json");

function readDb() {
  const raw = fs.readFileSync(DB_PATH, "utf-8");
  return JSON.parse(raw);
}

function writeDb(data) {
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), "utf-8");
}

function uid(prefix = "id") {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

// ---------- CRUD genérico por coleção (profiles, reviews, users) ----------

function getAll(collection) {
  const db = readDb();
  return db[collection] || [];
}

function getById(collection, id) {
  const db = readDb();
  return (db[collection] || []).find((item) => item.id === id) || null;
}

function create(collection, data, prefix = "doc") {
  const db = readDb();
  if (!db[collection]) db[collection] = [];
  const item = { id: uid(prefix), createdAt: new Date().toISOString(), ...data };
  db[collection].push(item);
  writeDb(db);
  return item;
}

function update(collection, id, patch) {
  const db = readDb();
  const list = db[collection] || [];
  const idx = list.findIndex((item) => item.id === id);
  if (idx === -1) return null;
  list[idx] = { ...list[idx], ...patch, updatedAt: new Date().toISOString() };
  writeDb(db);
  return list[idx];
}

function remove(collection, id) {
  const db = readDb();
  const list = db[collection] || [];
  const next = list.filter((item) => item.id !== id);
  const removed = next.length !== list.length;
  db[collection] = next;
  writeDb(db);
  return removed;
}

function query(collection, predicate) {
  return getAll(collection).filter(predicate);
}

module.exports = { getAll, getById, create, update, remove, query, uid };
