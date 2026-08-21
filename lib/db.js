/**
 * lib/db.js
 * -----------------------------------------------------------------------
 * Camada de acesso a dados do Resgate-Tech — agora usando o Firestore.
 *
 * Isso substitui a fase anterior (arquivo JSON local), que tinha o
 * problema de perder tudo (contas, chamados, mensagens) toda vez que o
 * servidor reiniciava. Com o Firestore os dados ficam persistidos de
 * verdade, então reiniciar o servidor (ou fazer um novo deploy) não
 * apaga mais nada — foi exatamente isso que estava causando o bug do
 * chat/sessão "fantasma" que a gente vinha caçando.
 *
 * IMPORTANTE: as funções abaixo mantêm a MESMA assinatura de antes
 * (getAll, getById, create, update, remove, query) de propósito — as
 * rotas em routes/*.js não precisaram mudar nada, só trocamos o "motor"
 * aqui dentro.
 * -----------------------------------------------------------------------
 */

const { firestore } = require("./firebaseAdmin");

function uid(prefix = "id") {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function docParaObjeto(doc) {
  return { id: doc.id, ...doc.data() };
}

async function getAll(collection) {
  const snapshot = await firestore.collection(collection).get();
  return snapshot.docs.map(docParaObjeto);
}

async function getById(collection, id) {
  if (!id) return null;
  const doc = await firestore.collection(collection).doc(id).get();
  return doc.exists ? docParaObjeto(doc) : null;
}

async function create(collection, data, prefix = "doc") {
  const id = uid(prefix);
  const registro = { ...data, createdAt: new Date().toISOString() };
  await firestore.collection(collection).doc(id).set(registro);
  return { id, ...registro };
}

async function update(collection, id, patch) {
  const ref = firestore.collection(collection).doc(id);
  const atual = await ref.get();
  if (!atual.exists) return null;

  const registroAtualizado = { ...patch, updatedAt: new Date().toISOString() };
  await ref.update(registroAtualizado);
  return { id, ...atual.data(), ...registroAtualizado };
}

async function remove(collection, id) {
  const ref = firestore.collection(collection).doc(id);
  const atual = await ref.get();
  if (!atual.exists) return false;
  await ref.delete();
  return true;
}

// Sem índice composto configurado no Firestore ainda, então filtramos em
// memória (igual antes) — funciona bem no volume de dados de um MVP.
async function query(collection, predicate) {
  const todos = await getAll(collection);
  return todos.filter(predicate);
}

module.exports = { getAll, getById, create, update, remove, query, uid };
