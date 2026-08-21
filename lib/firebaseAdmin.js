/**
 * lib/firebaseAdmin.js
 * -----------------------------------------------------------------------
 * Inicializa o Firebase Admin SDK (usado pelo back-end pra falar com o
 * Firestore). Precisa de 3 variáveis de ambiente, geradas em:
 * Firebase Console → Configurações do projeto → Contas de serviço →
 * "Gerar nova chave privada" (baixa um JSON com esses 3 campos):
 *
 *   FIREBASE_PROJECT_ID
 *   FIREBASE_CLIENT_EMAIL
 *   FIREBASE_PRIVATE_KEY   (cole em UMA linha só, com \n literais — o
 *                           .replace abaixo cuida de transformar de volta
 *                           em quebras de linha reais, mesmo padrão usado
 *                           no projeto Selma Crochê)
 * -----------------------------------------------------------------------
 */

const admin = require("firebase-admin");

function inicializar() {
  if (admin.apps.length) return admin.app();

  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY;

  if (!projectId || !clientEmail || !privateKey) {
    console.error(
      "\n⚠️  Variáveis do Firebase não configuradas (FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY).\n" +
        "   Crie um arquivo .env na raiz do projeto com esses valores — veja o README.\n"
    );
    process.exit(1);
  }

  try {
    return admin.initializeApp({
      credential: admin.credential.cert({
        projectId,
        clientEmail,
        privateKey: privateKey.replace(/\\n/g, "\n")
      })
    });
  } catch (err) {
    console.error(
      "\n⚠️  Não foi possível inicializar o Firebase Admin — confira se FIREBASE_PRIVATE_KEY foi colada certinha " +
        "(precisa estar entre aspas, numa linha só, com \\n literais).\n" +
        `   Erro original: ${err.message}\n`
    );
    process.exit(1);
  }
}

inicializar();

const firestore = admin.firestore();

module.exports = { admin, firestore };
