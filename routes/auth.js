/**
 * routes/auth.js
 * -----------------------------------------------------------------------
 * Autenticação simples baseada no nosso "local storage" (db.json).
 *
 * QUANDO FORMOS PRO FIREBASE: trocamos createUserWithEmailAndPassword /
 * signInWithEmailAndPassword do Firebase Auth aqui dentro. O front-end
 * (public/js/app.js) já está escrito pra só falar com /api/auth/*, então
 * ele não precisa mudar — só o que acontece "por dentro" dessas rotas.
 * -----------------------------------------------------------------------
 */

const express = require("express");
const router = express.Router();
const db = require("../lib/db");

// Cadastro de cliente, técnico autônomo ou empresa
router.post("/register", (req, res) => {
  const { email, senha, tipo, dadosPerfil } = req.body;

  if (!email || !senha || !tipo) {
    return res.status(400).json({ erro: "email, senha e tipo são obrigatórios." });
  }
  if (!["cliente", "tecnico", "empresa"].includes(tipo)) {
    return res.status(400).json({ erro: "tipo deve ser cliente, tecnico ou empresa." });
  }

  const jaExiste = db.query("users", (u) => u.email === email)[0];
  if (jaExiste) {
    return res.status(409).json({ erro: "Já existe uma conta com esse e-mail." });
  }

  // Aceite dos termos LGPD é obrigatório pra qualquer tipo de conta
  if (!dadosPerfil?.aceitouLgpd) {
    return res.status(400).json({ erro: "É preciso aceitar os termos da LGPD para criar a conta." });
  }
  if (!dadosPerfil?.nome) {
    return res.status(400).json({ erro: "Nome completo é obrigatório." });
  }

  // Endereço exato é obrigatório — é o que garante a localização certa
  // caso a geolocalização do dispositivo falhe ou venha imprecisa
  const end = dadosPerfil?.enderecoExato;
  const enderecoCompleto = end && ["rua", "numero", "bairro", "cidade", "estado", "cep"].every((campo) => end[campo]);
  if (!enderecoCompleto) {
    return res.status(400).json({ erro: "Endereço exato (rua, número, bairro, cidade, estado e CEP) é obrigatório." });
  }

  // Validação básica por tipo de perfil (conforme requisitos do projeto)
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

  let perfilId = null;
  if (tipo === "tecnico" || tipo === "empresa") {
    const perfil = db.create(
      "profiles",
      {
        userId: null,
        tipo,
        nome: dadosPerfil.nome || email,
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

  const user = db.create(
    "users",
    {
      email,
      senha,
      tipo,
      perfilId,
      nome: dadosPerfil?.nome || null,
      cpf: dadosPerfil?.cpf || null,
      telefone: dadosPerfil?.telefone || null,
      genero: dadosPerfil?.genero || null,
      fotoUrl: null,
      lat: dadosPerfil?.lat ?? null,
      lng: dadosPerfil?.lng ?? null,
      endereco: dadosPerfil?.endereco || "",
      enderecoExato: dadosPerfil?.enderecoExato || null,
      verificacao: { status: "nao_enviado", documentoUrl: null },
      aceitouLgpd: true,
      aceitouLgpdEm: new Date().toISOString()
    },
    "user"
  );

  if (perfilId) db.update("profiles", perfilId, { userId: user.id });

  const { senha: _omit, ...userSemSenha } = user;
  res.status(201).json({ usuario: userSemSenha, token: `mock-token-${user.id}` });
});

// Login
router.post("/login", (req, res) => {
  const { email, senha } = req.body;
  const user = db.query("users", (u) => u.email === email && u.senha === senha)[0];

  if (!user) {
    return res.status(401).json({ erro: "E-mail ou senha inválidos." });
  }

  const { senha: _omit, ...userSemSenha } = user;
  res.json({ usuario: userSemSenha, token: `mock-token-${user.id}` });
});

module.exports = router;
