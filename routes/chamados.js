/**
 * routes/chamados.js
 * -----------------------------------------------------------------------
 * "Chamado" = pedido de serviço aberto pelo cliente, com título + descrição
 * detalhada do problema. Pode ser:
 *  - Direcionado a um técnico específico (tecnicoAlvoId preenchido)
 *  - Aberto pra qualquer técnico da categoria (tecnicoAlvoId = null),
 *    e o primeiro que aceitar (PATCH /:id/aceitar) fica com o chamado.
 *
 * Cada chamado tem uma "mensagens" própria (coleção separada) que forma
 * o chat entre cliente e técnico. A descrição do problema já entra como
 * a primeira mensagem do chat.
 *
 * PRIVACIDADE DE ENDEREÇO: pra atendimento domiciliar, o técnico só vê o
 * BAIRRO/cidade do cliente antes de aceitar e enquanto o chamado está em
 * atendimento. O endereço completo (rua, número, CEP) só é liberado pro
 * técnico depois que ele aperta "Fechar acordo" — nesse momento também
 * geramos a Ordem de Serviço, que fica disponível pros dois lados como
 * comprovante.
 * -----------------------------------------------------------------------
 */

const express = require("express");
const router = express.Router();
const db = require("../lib/db");

async function chamadoComContagem(chamado) {
  const mensagens = await db.query("mensagens", (m) => m.chamadoId === chamado.id);
  const ultima = mensagens[mensagens.length - 1];
  return { ...chamado, totalMensagens: mensagens.length, ultimaMensagem: ultima || null };
}

function podeVerEnderecoCompleto(chamado, { viewerTipo, viewerId }) {
  if (viewerTipo === "cliente") return chamado.clienteId === viewerId;
  if (!viewerId) return false;
  const acordoFechado = chamado.status === "acordo_fechado" || chamado.status === "concluido";
  return acordoFechado && chamado.tecnicoAceitoId === viewerId;
}

function sanitizarChamado(chamado, viewer) {
  if (podeVerEnderecoCompleto(chamado, viewer)) return chamado;
  const { clienteEnderecoExato, clienteTelefone, ...resto } = chamado;
  return resto;
}

async function gerarNumeroOS() {
  const todos = await db.getAll("chamados");
  const totalComOS = todos.filter((c) => c.ordemServico).length;
  return String(500 + totalComOS + 1);
}

// Criar um novo chamado (abre automaticamente a conversa com a descrição como 1ª mensagem)
router.post("/", async (req, res) => {
  try {
    const { titulo, descricao, categoria, tipoServico, clienteId, clienteNome, tecnicoAlvoId, tecnicoAlvoNome } = req.body;

    if (!titulo || !descricao || !clienteId) {
      return res.status(400).json({ erro: "Título, descrição e cliente são obrigatórios." });
    }

    const clienteUser = await db.getById("users", clienteId);
    const enderecoCliente = clienteUser?.enderecoExato || null;

    const chamado = await db.create(
      "chamados",
      {
        titulo,
        descricao,
        categoria: categoria || null,
        tipoServico: tipoServico || null,
        clienteId,
        clienteNome: clienteNome || clienteUser?.nome || "Cliente",
        clienteBairro: enderecoCliente?.bairro || null,
        clienteCidade: enderecoCliente?.cidade || null,
        clienteEnderecoExato: enderecoCliente,
        clienteTelefone: clienteUser?.telefone || null,
        tecnicoAlvoId: tecnicoAlvoId || null,
        tecnicoAlvoNome: tecnicoAlvoNome || null,
        tecnicoAceitoId: null,
        tecnicoAceitoNome: null,
        status: "aberto",
        ordemServico: null
      },
      "cham"
    );

    await db.create(
      "mensagens",
      { chamadoId: chamado.id, autorId: clienteId, autorNome: clienteNome || "Cliente", autorTipo: "cliente", texto: descricao },
      "msg"
    );

    res.status(201).json(chamado);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao criar chamado." });
  }
});

// Chamados de um cliente (aba "Meus chamados")
router.get("/cliente/:clienteId", async (req, res) => {
  try {
    const chamados = await db.query("chamados", (c) => c.clienteId === req.params.clienteId);
    chamados.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const comContagem = await Promise.all(chamados.map(chamadoComContagem));
    res.json(comContagem);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao buscar chamados." });
  }
});

// Chamados relevantes pra um técnico/empresa (aba "Chamados recentes")
router.get("/tecnico/:perfilId", async (req, res) => {
  try {
    const { perfilId } = req.params;
    const { categoria } = req.query;
    const todos = await db.getAll("chamados");
    const viewer = { viewerTipo: "tecnico", viewerId: perfilId };

    const disponiveisBase = todos
      .filter((c) => c.status === "aberto")
      .filter((c) => c.tecnicoAlvoId === perfilId || (!c.tecnicoAlvoId && categoria && c.categoria === categoria))
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const meusAtendimentosBase = todos
      .filter((c) => c.tecnicoAceitoId === perfilId)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const disponiveis = (await Promise.all(disponiveisBase.map(chamadoComContagem))).map((c) => sanitizarChamado(c, viewer));
    const meusAtendimentos = (await Promise.all(meusAtendimentosBase.map(chamadoComContagem))).map((c) => sanitizarChamado(c, viewer));

    res.json({ disponiveis, meusAtendimentos });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao buscar chamados do técnico." });
  }
});

// Detalhe de um chamado + histórico do chat
router.get("/:id", async (req, res) => {
  try {
    const chamado = await db.getById("chamados", req.params.id);
    if (!chamado) return res.status(404).json({ erro: "Chamado não encontrado." });

    const viewer = { viewerTipo: req.query.viewerTipo, viewerId: req.query.viewerId };
    const mensagens = await db.query("mensagens", (m) => m.chamadoId === chamado.id);
    mensagens.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));

    res.json({ ...sanitizarChamado(chamado, viewer), mensagens });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao buscar chamado." });
  }
});

// Técnico aceita o chamado — primeiro que aceitar, leva
router.patch("/:id/aceitar", async (req, res) => {
  try {
    const chamado = await db.getById("chamados", req.params.id);
    if (!chamado) return res.status(404).json({ erro: "Chamado não encontrado." });

    if (chamado.status !== "aberto") {
      return res.status(409).json({ erro: "Esse chamado já foi aceito por outro técnico." });
    }

    const { tecnicoId, tecnicoNome } = req.body;
    if (!tecnicoId) return res.status(400).json({ erro: "tecnicoId é obrigatório." });

    const atualizado = await db.update("chamados", chamado.id, {
      tecnicoAceitoId: tecnicoId,
      tecnicoAceitoNome: tecnicoNome || "Técnico",
      status: "aceito",
      aceitoEm: new Date().toISOString()
    });

    await db.create(
      "mensagens",
      {
        chamadoId: chamado.id,
        autorId: tecnicoId,
        autorNome: tecnicoNome || "Técnico",
        autorTipo: "sistema",
        texto: `${tecnicoNome || "O técnico"} aceitou o chamado e vai te atender.`
      },
      "msg"
    );

    res.json(sanitizarChamado(atualizado, { viewerTipo: "tecnico", viewerId: tecnicoId }));
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao aceitar chamado." });
  }
});

// Técnico fecha o acordo com o cliente — libera o endereço completo e gera a Ordem de Serviço
router.post("/:id/fechar-acordo", async (req, res) => {
  try {
    const chamado = await db.getById("chamados", req.params.id);
    if (!chamado) return res.status(404).json({ erro: "Chamado não encontrado." });

    const { tecnicoId, tecnicoNome, valorCombinado, observacoes } = req.body;

    if (chamado.status !== "aceito") {
      return res.status(409).json({ erro: "Só é possível fechar o acordo depois que o chamado foi aceito." });
    }
    if (!tecnicoId || chamado.tecnicoAceitoId !== tecnicoId) {
      return res.status(403).json({ erro: "Só o técnico que aceitou o chamado pode fechar o acordo." });
    }

    const ordemServico = {
      numero: await gerarNumeroOS(),
      dataHora: new Date().toISOString(),
      clienteNome: chamado.clienteNome,
      clienteTelefone: chamado.clienteTelefone || null,
      clienteEndereco: chamado.clienteEnderecoExato || null,
      tecnicoNome: tecnicoNome || chamado.tecnicoAceitoNome,
      categoria: chamado.categoria,
      tipoServico: chamado.tipoServico,
      titulo: chamado.titulo,
      descricao: chamado.descricao,
      valorCombinado: valorCombinado || null,
      observacoes: observacoes || null
    };

    const atualizado = await db.update("chamados", chamado.id, {
      status: "acordo_fechado",
      ordemServico,
      acordoFechadoEm: new Date().toISOString()
    });

    await db.create(
      "mensagens",
      {
        chamadoId: chamado.id,
        autorId: tecnicoId,
        autorNome: tecnicoNome || chamado.tecnicoAceitoNome,
        autorTipo: "sistema",
        texto: `Acordo fechado! Ordem de Serviço nº ${ordemServico.numero} gerada — o endereço completo já está disponível pra vocês dois.`
      },
      "msg"
    );

    res.json(atualizado);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao fechar acordo." });
  }
});

// Concluir ou cancelar
router.patch("/:id/status", async (req, res) => {
  try {
    const { status } = req.body;
    if (!["concluido", "cancelado"].includes(status)) {
      return res.status(400).json({ erro: "status deve ser 'concluido' ou 'cancelado'." });
    }
    const atualizado = await db.update("chamados", req.params.id, { status, [`${status}Em`]: new Date().toISOString() });
    if (!atualizado) return res.status(404).json({ erro: "Chamado não encontrado." });
    res.json(atualizado);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao atualizar status." });
  }
});

// ------------------------------------------------------------- MENSAGENS ---
router.get("/:id/mensagens", async (req, res) => {
  try {
    const mensagens = await db.query("mensagens", (m) => m.chamadoId === req.params.id);
    mensagens.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    res.json(mensagens);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao buscar mensagens." });
  }
});

router.post("/:id/mensagens", async (req, res) => {
  try {
    const chamado = await db.getById("chamados", req.params.id);
    if (!chamado) return res.status(404).json({ erro: "Chamado não encontrado." });

    const { autorId, autorNome, autorTipo, texto } = req.body;
    if (!autorId || !texto || !texto.trim()) {
      return res.status(400).json({ erro: "autorId e texto são obrigatórios." });
    }

    const mensagem = await db.create(
      "mensagens",
      { chamadoId: chamado.id, autorId, autorNome: autorNome || "Usuário", autorTipo: autorTipo || "cliente", texto: texto.trim() },
      "msg"
    );

    res.status(201).json(mensagem);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao enviar mensagem." });
  }
});

module.exports = router;
