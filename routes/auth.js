/**
 * routes/auth.js
 * -----------------------------------------------------------------------
 * Autenticação com o Firebase Authentication de verdade (via
 * lib/firebaseAuthRest.js) + perfil do usuário salvo no Firestore.
 * A senha nunca é guardada por nós — quem cuida disso é o Firebase.
 * O documento do usuário no Firestore usa o mesmo id (uid) que o
 * Firebase Authentication gera, então as duas coisas ficam sempre
 * amarradas uma à outra.
 * -----------------------------------------------------------------------
 */

const express = require("express");
const router = express.Router();
const db = require("../lib/db");
const { criarContaFirebase, autenticarFirebase } = require("../lib/firebaseAuthRest");
const { firestore } = require("../lib/firebaseAdmin");

// Cadastro de cliente, técnico autônomo ou empresa
router.post("/register", async (req, res) => {
  const { email, senha, tipo, dadosPerfil } = req.body;

  if (!email || !senha || !tipo) {
    return res.status(400).json({ erro: "email, senha e tipo são obrigatórios." });
  }
  if (!["cliente", "tecnico", "empresa"].includes(tipo)) {
    return res.status(400).json({ erro: "tipo deve ser cliente, tecnico ou empresa." });
  }
  if (!dadosPerfil?.aceitouLgpd) {
    return res.status(400).json({ erro: "É preciso aceitar os termos da LGPD para criar a conta." });
  }
  if (!dadosPerfil?.nome) {
    return res.status(400).json({ erro: "Nome completo é obrigatório." });
  }
  const end = dadosPerfil?.enderecoExato;
  const enderecoCompleto = end && ["rua", "numero", "bairro", "cidade", "estado", "cep"].every((campo) => end[campo]);
  if (!enderecoCompleto) {
    return res.status(400).json({ erro: "Endereço exato (rua, número, bairro, cidade, estado e CEP) é obrigatório." });
  }
  if (tipo === "empresa" && !dadosPerfil?.cnpj) {
    return res.status(400).json({ erro: "CNPJ é obrigatório para perfil empresarial." });
  }
  if (tipo === "tecnico" && (!dadosPerfil?.cpf || !dadosPerfil?.certificado)) {
    return res.status(400).json({ erro: "CPF e certificado são obrigatórios para técnico autônomo." });
  }
  if (tipo === "tecnico" && !dadosPerfil?.certificadoUrl) {
    return res.status(400).json({ erro: "Anexe o certificado ou comprovação de experiência." });
  }
  if (tipo === "cliente" && !dadosPerfil?.cpf) {
    return res.status(400).json({ erro: "CPF é obrigatório para cadastro de cliente." });
  }

  try {
    // 1) cria a conta no Firebase Authentication (aqui é validado se o e-mail já existe, senha fraca, etc.)
    const { uid, idToken } = await criarContaFirebase(email, senha);

    // 2) cria o perfil de negócio (técnico/empresa) no Firestore, se for o caso
    let perfilId = null;
    if (tipo === "tecnico" || tipo === "empresa") {
      const perfil = await db.create(
        "profiles",
        {
          userId: uid,
          tipo,
          nome: dadosPerfil.nome,
          categoria: dadosPerfil.categoria || "Geral",
          cpf: dadosPerfil.cpf || null,
          cnpj: dadosPerfil.cnpj || null,
          certificado: dadosPerfil.certificado || null,
          certificadoUrl: dadosPerfil.certificadoUrl || null,
          lat: dadosPerfil.lat ?? null,
          lng: dadosPerfil.lng ?? null,
          endereco: dadosPerfil.endereco || "",
          enderecoExato: dadosPerfil.enderecoExato || null,
          localizacaoOrigem: dadosPerfil.localizacaoOrigem || "geolocalizacao_dispositivo",
          tiposServico: dadosPerfil.tiposServico || [],
          estrelasMedia: 0,
          avaliacoesCount: 0,
          boost: false,
          bio: dadosPerfil.bio || "",
          ativo: true
        },
        "prof"
      );
      perfilId = perfil.id;
    }

    // 3) cria o documento do usuário no Firestore, usando o MESMO id (uid) do Firebase Auth —
    // por isso usamos .doc(uid).set() direto em vez de db.create (que geraria outro id aleatório)
    const usuario = {
      email,
      tipo,
      perfilId,
      nome: dadosPerfil.nome,
      cpf: dadosPerfil.cpf || null,
      telefone: dadosPerfil.telefone || null,
      genero: dadosPerfil.genero || null,
      fotoUrl: null,
      lat: dadosPerfil.lat ?? null,
      lng: dadosPerfil.lng ?? null,
      endereco: dadosPerfil.endereco || "",
      enderecoExato: dadosPerfil.enderecoExato || null,
      verificacao: { status: "nao_enviado", documentoUrl: null },
      aceitouLgpd: true,
      aceitouLgpdEm: new Date().toISOString(),
      createdAt: new Date().toISOString()
    };
    await firestore.collection("users").doc(uid).set(usuario);

    if (perfilId) await db.update("profiles", perfilId, { userId: uid });

    res.status(201).json({ usuario: { id: uid, ...usuario }, token: idToken });
  } catch (err) {
    console.error("Erro no cadastro:", err.message);
    res.status(400).json({ erro: err.message });
  }
});

// Login
router.post("/login", async (req, res) => {
  const { email, senha } = req.body;
  if (!email || !senha) {
    return res.status(400).json({ erro: "email e senha são obrigatórios." });
  }

  try {
    const { uid, idToken } = await autenticarFirebase(email, senha);
    const doc = await firestore.collection("users").doc(uid).get();

    if (!doc.exists) {
      return res.status(404).json({ erro: "Conta autenticada, mas o perfil não foi encontrado. Fale com o suporte." });
    }

    res.json({ usuario: { id: uid, ...doc.data() }, token: idToken });
  } catch (err) {
    console.error("Erro no login:", err.message);
    res.status(401).json({ erro: err.message });
  }
});

module.exports = router;
