/**
 * scripts/seed.js
 * -----------------------------------------------------------------------
 * Popula o Firestore com dados de demonstração e cria as contas
 * correspondentes no Firebase Authentication (senha "123456" pra todas).
 *
 * Rodar com: npm run seed
 * (precisa das variáveis de ambiente do Firebase já configuradas — .env
 * localmente, ou as env vars configuradas no Render antes do deploy)
 *
 * É seguro rodar mais de uma vez: se um e-mail já existir no Firebase
 * Auth, esse usuário é pulado (mostra um aviso) em vez de duplicar.
 * -----------------------------------------------------------------------
 */

require("dotenv").config();
const { admin, firestore } = require("../lib/firebaseAdmin");
const db = require("../lib/db");

const SENHA_DEMO = "123456";

async function criarUsuarioAuth(email) {
  try {
    const userRecord = await admin.auth().createUser({ email, password: SENHA_DEMO });
    return userRecord.uid;
  } catch (err) {
    if (err.code === "auth/email-already-exists") {
      console.log(`  ↳ ${email} já existe no Firebase Auth, reaproveitando a conta.`);
      const existente = await admin.auth().getUserByEmail(email);
      return existente.uid;
    }
    throw err;
  }
}

async function seed() {
  console.log("🌱 Populando Firestore + Firebase Authentication...\n");

  // ---------- Carlos (técnico, Manutenção de Celulares) ----------
  console.log("Criando Carlos Andrade (técnico)...");
  const carlosUid = await criarUsuarioAuth("carlos.tecnico@email.com");
  const perfilCarlos = await db.create(
    "profiles",
    {
      userId: carlosUid,
      tipo: "tecnico",
      nome: "Carlos Andrade",
      categoria: "Manutenção de Celulares",
      cpf: "111.111.111-11",
      certificado: "Certificado SENAI - Reparo de Smartphones",
      certificadoUrl: null,
      lat: -12.9714,
      lng: -38.5014,
      endereco: "Barra, Salvador - BA",
      enderecoExato: { rua: "Av. Oceânica", numero: "500", bairro: "Barra", cidade: "Salvador", estado: "BA", cep: "40140-130" },
      tiposServico: ["online", "presencial_domicilio"],
      estrelasMedia: 4.8,
      avaliacoesCount: 32,
      boost: true,
      bio: "Especialista em troca de tela e reparo de placas, atendo em domicílio.",
      ativo: true
    },
    "prof"
  );
  await firestore
    .collection("users")
    .doc(carlosUid)
    .set({
      email: "carlos.tecnico@email.com",
      tipo: "tecnico",
      perfilId: perfilCarlos.id,
      nome: "Carlos Andrade",
      telefone: null,
      genero: null,
      fotoUrl: null,
      lat: -12.9714,
      lng: -38.5014,
      endereco: "Barra, Salvador - BA",
      enderecoExato: { rua: "Av. Oceânica", numero: "500", bairro: "Barra", cidade: "Salvador", estado: "BA", cep: "40140-130" },
      verificacao: { status: "nao_enviado", documentoUrl: null },
      aceitouLgpd: true,
      aceitouLgpdEm: new Date().toISOString(),
      createdAt: new Date().toISOString()
    });

  // ---------- Informática Bahia (empresa) ----------
  console.log("Criando Informática Bahia (empresa)...");
  const infoBahiaUid = await criarUsuarioAuth("informatica.bahia@email.com");
  const perfilInfoBahia = await db.create(
    "profiles",
    {
      userId: infoBahiaUid,
      tipo: "empresa",
      nome: "Informática Bahia Ltda",
      categoria: "Manutenção de Computadores",
      cnpj: "12.345.678/0001-90",
      lat: -12.9822,
      lng: -38.4813,
      endereco: "Pituba, Salvador - BA",
      enderecoExato: { rua: "Av. Manoel Dias da Silva", numero: "1200", bairro: "Pituba", cidade: "Salvador", estado: "BA", cep: "41830-001" },
      tiposServico: ["presencial_loja", "online"],
      estrelasMedia: 4.5,
      avaliacoesCount: 58,
      boost: false,
      bio: "Loja física especializada em formatação, manutenção e upgrade de PCs.",
      ativo: true
    },
    "prof"
  );
  await firestore
    .collection("users")
    .doc(infoBahiaUid)
    .set({
      email: "informatica.bahia@email.com",
      tipo: "empresa",
      perfilId: perfilInfoBahia.id,
      nome: "Informática Bahia Ltda",
      telefone: null,
      genero: null,
      fotoUrl: null,
      lat: -12.9822,
      lng: -38.4813,
      endereco: "Pituba, Salvador - BA",
      enderecoExato: { rua: "Av. Manoel Dias da Silva", numero: "1200", bairro: "Pituba", cidade: "Salvador", estado: "BA", cep: "41830-001" },
      verificacao: { status: "verificado", documentoUrl: null },
      aceitouLgpd: true,
      aceitouLgpdEm: new Date().toISOString(),
      createdAt: new Date().toISOString()
    });

  // ---------- Juliana (técnica, TVs) ----------
  console.log("Criando Juliana Ferreira (técnica)...");
  const julianaUid = await criarUsuarioAuth("juliana.tvs@email.com");
  const perfilJuliana = await db.create(
    "profiles",
    {
      userId: julianaUid,
      tipo: "tecnico",
      nome: "Juliana Ferreira",
      categoria: "Manutenção de Televisões",
      cpf: "222.222.222-22",
      certificado: "Certificado Técnico em Eletrônica",
      certificadoUrl: null,
      lat: -12.9977,
      lng: -38.4614,
      endereco: "Itaigara, Salvador - BA",
      enderecoExato: { rua: "Av. Tancredo Neves", numero: "800", bairro: "Itaigara", cidade: "Salvador", estado: "BA", cep: "41820-021" },
      tiposServico: ["presencial_domicilio"],
      estrelasMedia: 5.0,
      avaliacoesCount: 14,
      boost: false,
      bio: "Conserto de TVs de todas as marcas, orçamento sem compromisso.",
      ativo: true
    },
    "prof"
  );
  await firestore
    .collection("users")
    .doc(julianaUid)
    .set({
      email: "juliana.tvs@email.com",
      tipo: "tecnico",
      perfilId: perfilJuliana.id,
      nome: "Juliana Ferreira",
      telefone: null,
      genero: "feminino",
      fotoUrl: null,
      lat: -12.9977,
      lng: -38.4614,
      endereco: "Itaigara, Salvador - BA",
      enderecoExato: { rua: "Av. Tancredo Neves", numero: "800", bairro: "Itaigara", cidade: "Salvador", estado: "BA", cep: "41820-021" },
      verificacao: { status: "pendente", documentoUrl: null },
      aceitouLgpd: true,
      aceitouLgpdEm: new Date().toISOString(),
      createdAt: new Date().toISOString()
    });

  // ---------- Maria (cliente demo) ----------
  console.log("Criando Maria Souza (cliente demo)...");
  const mariaUid = await criarUsuarioAuth("maria.cliente@email.com");
  const enderecoMaria = { rua: "Av. Oceânica", numero: "300", bairro: "Barra", cidade: "Salvador", estado: "BA", cep: "40140-130" };
  await firestore
    .collection("users")
    .doc(mariaUid)
    .set({
      email: "maria.cliente@email.com",
      tipo: "cliente",
      perfilId: null,
      nome: "Maria Souza",
      telefone: null,
      genero: null,
      fotoUrl: null,
      lat: -12.9714,
      lng: -38.5014,
      endereco: "Barra, Salvador - BA",
      enderecoExato: enderecoMaria,
      verificacao: { status: "nao_enviado", documentoUrl: null },
      aceitouLgpd: true,
      aceitouLgpdEm: new Date().toISOString(),
      createdAt: new Date().toISOString()
    });

  // ---------- Avaliações de exemplo ----------
  console.log("Criando avaliações de exemplo...");
  await db.create("reviews", { profileId: perfilCarlos.id, clienteNome: "Marcos", estrelas: 5, comentario: "Trocou a tela do meu celular rapidinho, muito bom!" }, "rev");
  await db.create("reviews", { profileId: perfilInfoBahia.id, clienteNome: "Fernanda", estrelas: 4, comentario: "Formatou meu PC e resolveu o problema de lentidão." }, "rev");
  await db.create("reviews", { profileId: perfilJuliana.id, clienteNome: "Rodrigo", estrelas: 5, comentario: "Veio em casa e consertou minha TV no mesmo dia." }, "rev");
  await db.update("profiles", perfilCarlos.id, { estrelasMedia: 4.8, avaliacoesCount: 1 });
  await db.update("profiles", perfilInfoBahia.id, { estrelasMedia: 4.0, avaliacoesCount: 1 });
  await db.update("profiles", perfilJuliana.id, { estrelasMedia: 5.0, avaliacoesCount: 1 });

  // ---------- Chamado de exemplo (aberto, esperando um técnico de celular aceitar) ----------
  console.log("Criando chamado de exemplo...");
  const descricaoChamado =
    "Meu celular (Samsung Galaxy) caiu no chão ontem à noite e agora não liga de jeito nenhum. Já tentei carregar por umas 2 horas e a tela continua preta, sem nenhuma luz ou vibração. Preciso resolver com urgência porque uso pra trabalhar.";
  const chamado = await db.create(
    "chamados",
    {
      titulo: "Celular não liga mais depois de cair",
      descricao: descricaoChamado,
      categoria: "Manutenção de Celulares",
      tipoServico: "presencial_domicilio",
      clienteId: mariaUid,
      clienteNome: "Maria Souza",
      clienteBairro: enderecoMaria.bairro,
      clienteCidade: enderecoMaria.cidade,
      clienteEnderecoExato: enderecoMaria,
      clienteTelefone: null,
      tecnicoAlvoId: null,
      tecnicoAlvoNome: null,
      tecnicoAceitoId: null,
      tecnicoAceitoNome: null,
      status: "aberto",
      ordemServico: null
    },
    "cham"
  );
  await db.create("mensagens", { chamadoId: chamado.id, autorId: mariaUid, autorNome: "Maria Souza", autorTipo: "cliente", texto: descricaoChamado }, "msg");

  console.log("\n✅ Seed concluído!");
  console.log("\nContas de teste (senha \"123456\" pra todas):");
  console.log("  - carlos.tecnico@email.com      (técnico, Manutenção de Celulares)");
  console.log("  - informatica.bahia@email.com   (empresa, Manutenção de Computadores)");
  console.log("  - juliana.tvs@email.com         (técnica, Manutenção de Televisões)");
  console.log("  - maria.cliente@email.com       (cliente)");
  process.exit(0);
}

seed().catch((err) => {
  console.error("\n❌ Erro ao popular o banco:", err);
  process.exit(1);
});
