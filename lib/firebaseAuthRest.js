/**
 * lib/firebaseAuthRest.js
 * -----------------------------------------------------------------------
 * Autenticação real via Firebase Authentication, chamada pelo back-end
 * usando a API REST do Identity Toolkit (não precisamos adicionar o SDK
 * do Firebase no front-end — o back-end conversa com o Firebase por
 * baixo dos panos, e o front continua só falando com /api/auth/*, sem
 * nenhuma mudança).
 *
 * Precisa da variável de ambiente FIREBASE_API_KEY — é a "Web API Key"
 * do projeto (Firebase Console → Configurações do projeto → Geral →
 * "Chave de API da Web"). Essa chave é pública por natureza (é a mesma
 * que apps Firebase expõem no navegador), então não tem problema ela
 * estar no back-end também.
 *
 * As senhas dos usuários NUNCA são guardadas no Firestore — quem cuida
 * disso é o Firebase Authentication.
 * -----------------------------------------------------------------------
 */

const BASE_URL = "https://identitytoolkit.googleapis.com/v1/accounts";

function apiKey() {
  const key = process.env.FIREBASE_API_KEY;
  if (!key) throw new Error("FIREBASE_API_KEY não configurada (veja o README).");
  return key;
}

function traduzirErro(codigo) {
  const mapa = {
    EMAIL_EXISTS: "Já existe uma conta com esse e-mail.",
    EMAIL_NOT_FOUND: "E-mail ou senha inválidos.",
    INVALID_PASSWORD: "E-mail ou senha inválidos.",
    INVALID_LOGIN_CREDENTIALS: "E-mail ou senha inválidos.",
    WEAK_PASSWORD: "A senha precisa ter pelo menos 6 caracteres.",
    INVALID_EMAIL: "E-mail inválido.",
    USER_DISABLED: "Essa conta foi desativada."
  };
  return mapa[codigo] || "Não foi possível autenticar. Tente novamente.";
}

async function chamarIdentityToolkit(endpoint, body) {
  const resp = await fetch(`${BASE_URL}:${endpoint}?key=${apiKey()}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...body, returnSecureToken: true })
  });
  const data = await resp.json();
  if (!resp.ok) {
    const codigo = data?.error?.message || "ERRO_DESCONHECIDO";
    const erro = new Error(traduzirErro(codigo));
    erro.codigoFirebase = codigo;
    throw erro;
  }
  return data;
}

// Cria a conta no Firebase Authentication — devolve { uid, idToken }
async function criarContaFirebase(email, senha) {
  const data = await chamarIdentityToolkit("signUp", { email, password: senha });
  return { uid: data.localId, idToken: data.idToken };
}

// Autentica no Firebase Authentication — devolve { uid, idToken }
async function autenticarFirebase(email, senha) {
  const data = await chamarIdentityToolkit("signInWithPassword", { email, password: senha });
  return { uid: data.localId, idToken: data.idToken };
}

module.exports = { criarContaFirebase, autenticarFirebase };
