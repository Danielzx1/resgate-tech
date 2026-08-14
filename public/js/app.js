/**
 * Resgate-Tech — front-end
 * -----------------------------------------------------------------------
 * Sessão de login/usuário fica em sessionStorage (chave "resgate_session")
 * — de propósito, e não em localStorage: sessionStorage é isolado por ABA,
 * então dá pra testar um perfil de cliente numa aba e um perfil de técnico
 * em outra aba do mesmo navegador sem uma sessão sobrescrever a outra.
 * Quando o Firebase Authentication entrar, trocamos apenas as funções
 * fazerLogin() / fazerCadastro() / fazerLogout() por onAuthStateChanged /
 * signInWithEmailAndPassword / signOut do Firebase — o resto do app (mapa,
 * filtros, cards) não muda.
 * -----------------------------------------------------------------------
 */

const SALVADOR_COORDS = { lat: -12.9714, lng: -38.5014 };
const SESSION_KEY = "resgate_session";
const THEME_KEY = "resgate_theme";
const APP_VERSION = "v6-chat-redundant-send";
console.log(`[Resgate-Tech] app.js carregado — ${APP_VERSION}. Se você não vir essa linha ao recarregar, o navegador está usando uma versão em cache: force um refresh (Ctrl+Shift+R).`);

let mapa, marcadorUsuario, grupoMarcadores;
let estado = {
  coords: null,
  tipoServico: "",
  categoria: "",
  perfis: []
};

// ---------------------------------------------------------------- THEME ----
function initTheme() {
  const salvo = localStorage.getItem(THEME_KEY) || "light";
  document.body.setAttribute("data-theme", salvo);
}
document.getElementById("btn-theme").addEventListener("click", () => {
  const atual = document.body.getAttribute("data-theme") === "dark" ? "light" : "dark";
  document.body.setAttribute("data-theme", atual);
  localStorage.setItem(THEME_KEY, atual);
});

// ------------------------------------------------------------- SESSION -----
function getSessao() {
  try {
    return JSON.parse(sessionStorage.getItem(SESSION_KEY));
  } catch {
    return null;
  }
}
function salvarSessao(usuario, token) {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify({ usuario, token }));
  renderAuthArea();
}
function fazerLogout() {
  sessionStorage.removeItem(SESSION_KEY);
  renderAuthArea();
}
function renderAuthArea() {
  const area = document.getElementById("auth-area");
  const sessao = getSessao();
  if (sessao) {
    const nomeExibido = sessao.usuario.nome || sessao.usuario.email;
    area.innerHTML = `
      <button class="btn btn--ghost" id="btn-abrir-chamados">📋 Chamados</button>
      <button class="btn btn--ghost" id="btn-abrir-meuperfil">${avatarMini(sessao.usuario)} ${nomeExibido}</button>
      <button class="btn btn--ghost" id="btn-logout">Sair</button>
    `;
    document.getElementById("btn-logout").addEventListener("click", fazerLogout);
    document.getElementById("btn-abrir-meuperfil").addEventListener("click", abrirMeuPerfil);
    document.getElementById("btn-abrir-chamados").addEventListener("click", abrirMeusChamados);
  } else {
    area.innerHTML = `
      <button id="btn-login" class="btn btn--ghost">Entrar</button>
      <button id="btn-register" class="btn btn--primary">Criar conta</button>
    `;
    document.getElementById("btn-login").addEventListener("click", () => abrirModal("backdrop-login"));
    document.getElementById("btn-register").addEventListener("click", () => abrirModal("backdrop-cadastro"));
  }
}
function avatarMini(usuario) {
  if (usuario.fotoUrl) {
    return `<img src="${usuario.fotoUrl}" style="width:20px;height:20px;border-radius:50%;object-fit:cover;vertical-align:-5px;margin-right:2px;" />`;
  }
  return "";
}

// --------------------------------------------------------------- MODALS ----
function abrirModal(id) {
  fecharTodosModais();
  document.getElementById(id).classList.add("is-open");
  document.getElementById("btn-fechar-modais").classList.add("is-visible");
}
function fecharTodosModais() {
  document.querySelectorAll(".sheet-backdrop").forEach((el) => el.classList.remove("is-open"));
  document.getElementById("btn-fechar-modais").classList.remove("is-visible");
  pararPollingChat();
}
document.getElementById("btn-fechar-modais").addEventListener("click", fecharTodosModais);
document.querySelectorAll(".sheet-backdrop").forEach((backdrop) => {
  backdrop.addEventListener("click", (e) => {
    if (e.target === backdrop) fecharTodosModais();
  });
});
document.getElementById("link-ir-cadastro").addEventListener("click", (e) => {
  e.preventDefault();
  abrirModal("backdrop-cadastro");
});
document.getElementById("link-ir-login").addEventListener("click", (e) => {
  e.preventDefault();
  abrirModal("backdrop-login");
});
// Termos LGPD abrem por cima do cadastro sem perder o que já foi preenchido
document.getElementById("link-termos-lgpd").addEventListener("click", (e) => {
  e.preventDefault();
  document.getElementById("backdrop-lgpd").classList.add("is-open");
  document.getElementById("btn-fechar-modais").classList.add("is-visible");
});
document.getElementById("btn-fechar-lgpd").addEventListener("click", () => {
  document.getElementById("backdrop-lgpd").classList.remove("is-open");
});
document.getElementById("btn-login").addEventListener("click", () => abrirModal("backdrop-login"));
document.getElementById("btn-register").addEventListener("click", () => abrirModal("backdrop-cadastro"));

// ----------------------------------------------------------------- MAP -----
function initMapa() {
  mapa = L.map("map", { zoomControl: false, attributionControl: false }).setView(
    [SALVADOR_COORDS.lat, SALVADOR_COORDS.lng],
    13
  );
  // Tiles CARTO Voyager: visual claro, com ruas/água/parques nas cores certas —
  // o estilo mais próximo do Google Maps sem precisar de chave paga.
  L.tileLayer("https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png", {
    maxZoom: 20,
    subdomains: "abcd"
  }).addTo(mapa);
  grupoMarcadores = L.layerGroup().addTo(mapa);
}

function iconeUsuario() {
  return L.divIcon({
    className: "",
    html: `<div style="width:18px;height:18px;border-radius:50%;background:#6C2BD9;border:3px solid #fff;box-shadow:0 0 0 4px rgba(108,43,217,.35)"></div>`,
    iconSize: [18, 18]
  });
}
function iconeTecnico(boost) {
  const cor = boost ? "#F5A623" : "#6C2BD9";
  return L.divIcon({
    className: "",
    html: `<div style="width:30px;height:30px;border-radius:50% 50% 50% 0;background:${cor};transform:rotate(-45deg);box-shadow:0 3px 8px rgba(0,0,0,.3)"></div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 30]
  });
}

let circuloPrecisao;

function centralizarMapa(lat, lng, accuracy) {
  mapa.setView([lat, lng], 15);
  posicionarMarcadorUsuario(lat, lng, accuracy);
}

function posicionarMarcadorUsuario(lat, lng, accuracy) {
  if (marcadorUsuario) mapa.removeLayer(marcadorUsuario);
  if (circuloPrecisao) mapa.removeLayer(circuloPrecisao);

  if (accuracy) {
    circuloPrecisao = L.circle([lat, lng], {
      radius: accuracy,
      color: "#6C2BD9",
      weight: 1,
      fillColor: "#6C2BD9",
      fillOpacity: 0.08
    }).addTo(mapa);
  }

  // Marcador arrastável: se o GPS errar, o usuário ajusta manualmente
  marcadorUsuario = L.marker([lat, lng], { icon: iconeUsuario(), draggable: true })
    .addTo(mapa)
    .bindPopup("Você está aqui — arraste para ajustar");

  marcadorUsuario.on("dragend", (e) => {
    const { lat: novoLat, lng: novoLng } = e.target.getLatLng();
    if (circuloPrecisao) mapa.removeLayer(circuloPrecisao);
    document.getElementById("locate-status-text").textContent = "Localização ajustada manualmente";
    reverseGeocode(novoLat, novoLng);
    usarCoordenadas(novoLat, novoLng, { manterView: true });
  });
}

function renderMarcadores(perfis) {
  grupoMarcadores.clearLayers();
  perfis.forEach((p) => {
    const marker = L.marker([p.lat, p.lng], { icon: iconeTecnico(p.boost) });
    marker.bindPopup(`<strong>${p.nome}</strong><br/>${p.categoria}<br/>⭐ ${p.estrelasMedia || "novo"} · ${p.distanciaKm} km`);
    marker.on("click", () => abrirPerfil(p.id));
    marker.addTo(grupoMarcadores);
  });
}

// ------------------------------------------------------------ GEOLOCATION --
// Usamos watchPosition (em vez de uma leitura única) porque o primeiro fix
// do GPS costuma vir impreciso (baseado em wifi/torres de celular) e o
// navegador refina a posição nas leituras seguintes. Também mostramos o
// raio de precisão no mapa e deixamos o pino arrastável — se mesmo assim
// a geolocalização vier errada, o usuário corrige na hora, e no cadastro
// pedimos o endereço exato como fonte de verdade.
let idVigia = null;
let primeiraLeitura = true;
let localizacaoTravada = false; // true quando a localização vem do endereço cadastrado na conta

function iniciarGeolocalizacao() {
  const statusText = document.getElementById("locate-status-text");
  const input = document.getElementById("input-endereco");
  const hint = document.getElementById("accuracy-hint");

  localizacaoTravada = false;

  if (!navigator.geolocation) {
    statusText.textContent = "Geolocalização indisponível — usando Salvador, BA";
    input.value = "Salvador, BA (padrão)";
    usarCoordenadas(SALVADOR_COORDS.lat, SALVADOR_COORDS.lng);
    return;
  }

  if (idVigia !== null) navigator.geolocation.clearWatch(idVigia);
  primeiraLeitura = true;
  statusText.textContent = "Localizando seu dispositivo…";
  hint.style.display = "none";

  idVigia = navigator.geolocation.watchPosition(
    (pos) => {
      if (localizacaoTravada) return; // usuário já tem endereço de conta definido — GPS não sobrescreve
      const { latitude, longitude, accuracy } = pos.coords;
      statusText.textContent = `Localização encontrada (precisão de ~${Math.round(accuracy)}m)`;
      hint.style.display = "block";
      reverseGeocode(latitude, longitude);
      usarCoordenadas(latitude, longitude, { manterView: !primeiraLeitura, accuracy });
      primeiraLeitura = false;

      // depois de uma leitura precisa (<30m), paramos de vigiar pra não ficar recentralizando o mapa
      if (accuracy && accuracy < 30) {
        navigator.geolocation.clearWatch(idVigia);
      }
    },
    () => {
      if (localizacaoTravada) return;
      statusText.textContent = "Não foi possível obter sua localização — usando Salvador, BA";
      input.value = "Salvador, BA (padrão)";
      usarCoordenadas(SALVADOR_COORDS.lat, SALVADOR_COORDS.lng);
    },
    { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
  );
}
document.getElementById("btn-relocate").addEventListener("click", iniciarGeolocalizacao);

// Usa o endereço cadastrado na conta como localização — tem prioridade sobre o GPS,
// já que é o que resolve o caso de a geolocalização do dispositivo falhar/errar.
function usarLocalizacaoDeConta(lat, lng, enderecoTexto) {
  if (lat == null || lng == null) return;
  if (idVigia !== null) navigator.geolocation.clearWatch(idVigia);
  localizacaoTravada = true;
  document.getElementById("locate-status-text").textContent = "Localização definida pelo endereço da conta";
  document.getElementById("accuracy-hint").style.display = "none";
  document.getElementById("input-endereco").value = enderecoTexto || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  usarCoordenadas(lat, lng, {});
}

function usarCoordenadas(lat, lng, opts = {}) {
  estado.coords = { lat, lng };
  if (opts.manterView) {
    posicionarMarcadorUsuario(lat, lng, opts.accuracy);
  } else {
    centralizarMapa(lat, lng, opts.accuracy);
  }
  carregarTecnicosProximos();
}

// Converte lat/lng em endereço legível (usa OpenStreetMap Nominatim, gratuito)
async function reverseGeocode(lat, lng) {
  const input = document.getElementById("input-endereco");
  try {
    const resp = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=17&addressdetails=1`,
      { headers: { Accept: "application/json" } }
    );
    const data = await resp.json();
    input.value = data.display_name || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  } catch {
    input.value = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  }
}

// -------------------------------------------------------------- LISTAGEM ---
async function carregarTecnicosProximos() {
  if (!estado.coords) return;
  const lista = document.getElementById("lista-tecnicos");
  lista.innerHTML = `<div class="skeleton-card"></div><div class="skeleton-card"></div>`;

  const params = new URLSearchParams({
    lat: estado.coords.lat,
    lng: estado.coords.lng,
    raioKm: 30
  });
  if (estado.tipoServico) params.set("tipoServico", estado.tipoServico);
  if (estado.categoria) params.set("categoria", estado.categoria);

  try {
    const resp = await fetch(`/api/technicians/nearby?${params.toString()}`);
    const perfis = await resp.json();
    estado.perfis = perfis;
    renderLista(perfis);
    renderMarcadores(perfis);
  } catch (err) {
    lista.innerHTML = `<div class="empty-state">Não foi possível carregar os técnicos agora.</div>`;
  }
}

function iniciais(nome) {
  return nome.split(" ").slice(0, 2).map((p) => p[0]).join("").toUpperCase();
}
function rotuloTipo(tipo) {
  return { online: "Online", presencial_domicilio: "Domicílio", presencial_loja: "Loja física" }[tipo] || tipo;
}

function renderLista(perfis) {
  const lista = document.getElementById("lista-tecnicos");
  document.getElementById("results-count").textContent = `${perfis.length} encontrado${perfis.length === 1 ? "" : "s"}`;

  if (perfis.length === 0) {
    lista.innerHTML = `<div class="empty-state">Nenhum técnico encontrado nessa região com esse filtro.<br/>Tente ampliar a busca.</div>`;
    return;
  }

  lista.innerHTML = perfis
    .map(
      (p) => `
    <article class="tech-card" data-id="${p.id}">
      <div class="tech-card__avatar">${iniciais(p.nome)}</div>
      <div class="tech-card__body">
        <div class="tech-card__top">
          <div>
            <div class="tech-card__name">${p.nome}</div>
            <div class="tech-card__cat">${p.categoria}</div>
          </div>
          <div class="tech-card__distance">${p.distanciaKm} km</div>
        </div>
        <div class="tech-card__meta">
          <span class="stars">⭐ ${p.estrelasMedia || "novo"} ${p.avaliacoesCount ? `(${p.avaliacoesCount})` : ""}</span>
          ${p.boost ? `<span class="badge badge--boost">Destaque</span>` : ""}
          ${(p.tiposServico || []).map((t) => `<span class="badge badge--tipo">${rotuloTipo(t)}</span>`).join("")}
        </div>
      </div>
    </article>`
    )
    .join("");

  lista.querySelectorAll(".tech-card").forEach((card) => {
    card.addEventListener("click", () => abrirPerfil(card.dataset.id));
  });
}

// --------------------------------------------------------------- FILTROS ---
document.getElementById("chip-row").addEventListener("click", (e) => {
  const chip = e.target.closest(".chip");
  if (!chip) return;
  document.querySelectorAll("#chip-row .chip").forEach((c) => c.classList.remove("is-active"));
  chip.classList.add("is-active");
  estado.tipoServico = chip.dataset.tipo;
  carregarTecnicosProximos();
});
document.getElementById("select-categoria").addEventListener("change", (e) => {
  estado.categoria = e.target.value;
  carregarTecnicosProximos();
});

// ---------------------------------------------------------- PERFIL DETALHE -
async function abrirPerfil(id) {
  const resp = await fetch(`/api/profiles/${id}`);
  if (!resp.ok) return;
  const p = await resp.json();

  const html = `
    <div class="perfil-header">
      <div class="perfil-avatar">${iniciais(p.nome)}</div>
      <div>
        <h3 style="margin-bottom:2px;">${p.nome} ${p.boost ? '<span class="badge badge--boost">Destaque</span>' : ""}</h3>
        <div style="color:var(--ink-soft);font-size:.88rem;">${p.categoria} · ${p.endereco || ""}</div>
        <div class="stars" style="margin-top:4px;">⭐ ${p.estrelasMedia || "novo"} (${p.avaliacoesCount} avaliações)</div>
      </div>
    </div>
    <p class="perfil-bio">${p.bio || "Sem descrição."}</p>
    <div class="perfil-servicos">
      ${(p.tiposServico || []).map((t) => `<span class="badge badge--tipo">${rotuloTipo(t)}</span>`).join("")}
    </div>

    <button class="btn btn--primary btn--block" id="btn-solicitar-tecnico" style="margin-top:6px;">💬 Solicitar este técnico</button>

    <h3 style="font-size:1rem;margin-top:22px;margin-bottom:8px;">Avaliar este profissional</h3>
    <form id="form-avaliacao" style="display:flex;flex-direction:column;gap:10px;">
      <input type="text" id="av-nome" placeholder="Seu nome" style="border:1px solid var(--border);border-radius:10px;padding:10px;background:var(--bg);color:var(--ink);" />
      <select id="av-estrelas" style="border:1px solid var(--border);border-radius:10px;padding:10px;background:var(--bg);color:var(--ink);">
        <option value="5">⭐⭐⭐⭐⭐ Excelente</option>
        <option value="4">⭐⭐⭐⭐ Bom</option>
        <option value="3">⭐⭐⭐ Regular</option>
        <option value="2">⭐⭐ Ruim</option>
        <option value="1">⭐ Péssimo</option>
      </select>
      <textarea id="av-comentario" placeholder="Comente sobre o serviço prestado" rows="2" style="border:1px solid var(--border);border-radius:10px;padding:10px;background:var(--bg);color:var(--ink);resize:vertical;"></textarea>
      <button class="btn btn--primary btn--block" type="submit">Enviar avaliação</button>
    </form>

    <h3 style="font-size:1rem;margin-top:22px;">Avaliações</h3>
    <div id="lista-avaliacoes">
      ${
        (p.avaliacoes || [])
          .slice()
          .reverse()
          .map(
            (r) => `
        <div class="review">
          <div class="review__top"><span>${r.clienteNome}</span><span class="stars">${"⭐".repeat(r.estrelas)}</span></div>
          <div class="review__comment">${r.comentario || ""}</div>
        </div>`
          )
          .join("") || `<p style="color:var(--ink-soft);font-size:.85rem;">Ainda sem avaliações.</p>`
      }
    </div>
  `;

  document.getElementById("perfil-conteudo").innerHTML = html;
  abrirModal("backdrop-perfil");

  document.getElementById("btn-solicitar-tecnico").addEventListener("click", () => {
    abrirNovoChamado({ id: p.id, nome: p.nome, categoria: p.categoria });
  });

  document.getElementById("form-avaliacao").addEventListener("submit", async (e) => {
    e.preventDefault();
    const nome = document.getElementById("av-nome").value || "Cliente";
    const estrelas = parseInt(document.getElementById("av-estrelas").value, 10);
    const comentario = document.getElementById("av-comentario").value;
    await fetch(`/api/profiles/${id}/avaliacoes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clienteNome: nome, estrelas, comentario })
    });
    abrirPerfil(id);
    carregarTecnicosProximos();
  });
}

// -------------------------------------------------------------- LOGIN ------
document.getElementById("form-login").addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = document.getElementById("login-email").value;
  const senha = document.getElementById("login-senha").value;
  const erroEl = document.getElementById("login-erro");
  erroEl.textContent = "";

  try {
    const resp = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, senha })
    });
    const data = await resp.json();
    if (!resp.ok) {
      erroEl.textContent = data.erro || "Erro ao entrar.";
      return;
    }
    salvarSessao(data.usuario, data.token);
    fecharTodosModais();
    if (data.usuario.lat != null && data.usuario.lng != null) {
      usarLocalizacaoDeConta(data.usuario.lat, data.usuario.lng, data.usuario.endereco);
    }
  } catch {
    erroEl.textContent = "Erro de conexão.";
  }
});

// ------------------------------------------------------------ CADASTRO -----
let tipoCadastroAtivo = "cliente";

document.getElementById("cadastro-tabs").addEventListener("click", (e) => {
  const tab = e.target.closest(".tab");
  if (!tab) return;
  document.querySelectorAll("#cadastro-tabs .tab").forEach((t) => t.classList.remove("is-active"));
  tab.classList.add("is-active");
  tipoCadastroAtivo = tab.dataset.tipo;
  atualizarCamposCadastro();
});

function atualizarCamposCadastro() {
  document.querySelectorAll(".campo-perfil").forEach((campo) => {
    const paras = campo.dataset.para.split(",");
    campo.style.display = paras.includes(tipoCadastroAtivo) ? "" : "none";
  });
  document.getElementById("label-nome-tipo").textContent =
    tipoCadastroAtivo === "empresa" ? "(razão social)" : tipoCadastroAtivo === "tecnico" ? "(nome completo)" : "";
}
atualizarCamposCadastro();

// Geocodifica o endereço digitado (rua/número/bairro/cidade/estado) pra virar lat/lng.
// Esse endereço manual é a fonte de verdade da localização do perfil — mais preciso
// que o GPS do dispositivo, que é só usado como ponto de partida no mapa.
async function geocodificarEndereco({ rua, numero, bairro, cidade, estado: uf, cep }) {
  const query = `${rua}, ${numero}, ${bairro}, ${cidade}, ${uf}, ${cep}, Brasil`;
  try {
    const resp = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`,
      { headers: { Accept: "application/json" } }
    );
    const data = await resp.json();
    if (data && data[0]) {
      return { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon), encontrado: true };
    }
  } catch {
    /* segue pro fallback abaixo */
  }
  return null;
}

async function enviarArquivoCertificado(arquivo) {
  const form = new FormData();
  form.append("arquivo", arquivo);
  const resp = await fetch("/api/upload", { method: "POST", body: form });
  if (!resp.ok) throw new Error("Falha no upload");
  const data = await resp.json();
  return data.url;
}

document.getElementById("form-cadastro").addEventListener("submit", async (e) => {
  e.preventDefault();
  const erroEl = document.getElementById("cad-erro");
  const btnSubmit = e.target.querySelector('button[type="submit"]');
  erroEl.textContent = "";

  const email = document.getElementById("cad-email").value;
  const senha = document.getElementById("cad-senha").value;
  const aceitouLgpd = document.getElementById("cad-lgpd").checked;

  if (!aceitouLgpd) {
    erroEl.textContent = "É preciso aceitar os termos da LGPD para criar a conta.";
    return;
  }

  const enderecoExato = {
    rua: document.getElementById("cad-end-rua").value,
    numero: document.getElementById("cad-end-numero").value,
    bairro: document.getElementById("cad-end-bairro").value,
    cidade: document.getElementById("cad-end-cidade").value,
    estado: document.getElementById("cad-end-estado").value,
    cep: document.getElementById("cad-end-cep").value
  };
  if (Object.values(enderecoExato).some((v) => !v.trim())) {
    erroEl.textContent = "Preencha o endereço completo (é o que garante a localização certa).";
    return;
  }

  btnSubmit.disabled = true;
  btnSubmit.textContent = "Criando conta…";

  try {
    // 1) upload do certificado, se for técnico e um arquivo foi selecionado
    let certificadoUrl = null;
    const inputArquivo = document.getElementById("cad-certificado-arquivo");
    if (tipoCadastroAtivo === "tecnico" && inputArquivo.files[0]) {
      certificadoUrl = await enviarArquivoCertificado(inputArquivo.files[0]);
    }

    // 2) geocodifica o endereço exato digitado (fonte de verdade da localização)
    const geocodificado = await geocodificarEndereco(enderecoExato);
    const lat = geocodificado ? geocodificado.lat : estado.coords ? estado.coords.lat : SALVADOR_COORDS.lat;
    const lng = geocodificado ? geocodificado.lng : estado.coords ? estado.coords.lng : SALVADOR_COORDS.lng;

    const dadosPerfil = {
      nome: document.getElementById("cad-nome").value,
      cpf: document.getElementById("cad-cpf").value,
      cnpj: document.getElementById("cad-cnpj").value,
      certificado: document.getElementById("cad-certificado").value,
      certificadoUrl,
      categoria: document.getElementById("cad-categoria").value,
      tiposServico: Array.from(document.querySelectorAll(".cad-tiposervico:checked")).map((c) => c.value),
      lat,
      lng,
      enderecoExato,
      endereco: `${enderecoExato.rua}, ${enderecoExato.numero} - ${enderecoExato.bairro}, ${enderecoExato.cidade}/${enderecoExato.estado}`,
      localizacaoOrigem: geocodificado ? "endereco_cadastrado" : "geolocalizacao_dispositivo",
      aceitouLgpd
    };

    const resp = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, senha, tipo: tipoCadastroAtivo, dadosPerfil })
    });
    const data = await resp.json();
    if (!resp.ok) {
      erroEl.textContent = data.erro || "Erro ao criar conta.";
      return;
    }
    salvarSessao(data.usuario, data.token);
    fecharTodosModais();
    if (data.usuario.lat != null && data.usuario.lng != null) {
      usarLocalizacaoDeConta(data.usuario.lat, data.usuario.lng, data.usuario.endereco);
    } else {
      carregarTecnicosProximos();
    }
  } catch {
    erroEl.textContent = "Erro de conexão. Tente novamente.";
  } finally {
    btnSubmit.disabled = false;
    btnSubmit.textContent = "Criar conta";
  }
});

// ------------------------------------------------------------ MEU PERFIL ---
let fotoUrlSelecionada = null;
let docUrlSelecionado = null;

function iniciaisDe(nome) {
  return (nome || "?").split(" ").slice(0, 2).map((p) => p[0]).join("").toUpperCase();
}

function renderStatusVerificacao(verificacao) {
  const el = document.getElementById("mp-verificacao-status");
  const status = verificacao?.status || "nao_enviado";
  const rotulos = {
    nao_enviado: "🔒 Identidade não verificada",
    pendente: "⏳ Verificação em análise",
    verificado: "✅ Identidade verificada"
  };
  el.className = `verificacao-status status--${status}`;
  el.textContent = rotulos[status] || rotulos.nao_enviado;
}

async function abrirMeuPerfil() {
  const sessao = getSessao();
  if (!sessao) return;

  const resp = await fetch(`/api/users/${sessao.usuario.id}`);
  if (!resp.ok) return;
  const usuario = await resp.json();

  fotoUrlSelecionada = usuario.fotoUrl || null;
  docUrlSelecionado = null;

  const preview = document.getElementById("mp-avatar-preview");
  preview.innerHTML = usuario.fotoUrl ? `<img src="${usuario.fotoUrl}" />` : iniciaisDe(usuario.nome);

  document.getElementById("mp-nome").value = usuario.nome || "";
  document.getElementById("mp-email").value = usuario.email || "";
  document.getElementById("mp-telefone").value = usuario.telefone || "";
  document.getElementById("mp-genero").value = usuario.genero || "";

  const end = usuario.enderecoExato || {};
  document.getElementById("mp-end-rua").value = end.rua || "";
  document.getElementById("mp-end-numero").value = end.numero || "";
  document.getElementById("mp-end-cep").value = end.cep || "";
  document.getElementById("mp-end-bairro").value = end.bairro || "";
  document.getElementById("mp-end-cidade").value = end.cidade || "";
  document.getElementById("mp-end-estado").value = end.estado || "";

  renderStatusVerificacao(usuario.verificacao);
  document.getElementById("mp-erro").textContent = "";
  document.getElementById("mp-sucesso").textContent = "";

  abrirModal("backdrop-meuperfil");
}

document.getElementById("btn-trocar-foto").addEventListener("click", () => {
  document.getElementById("mp-foto-arquivo").click();
});
document.getElementById("mp-foto-arquivo").addEventListener("change", async (e) => {
  const arquivo = e.target.files[0];
  if (!arquivo) return;
  const preview = document.getElementById("mp-avatar-preview");
  const anterior = preview.innerHTML;
  preview.innerHTML = "…";
  try {
    fotoUrlSelecionada = await enviarArquivoCertificado(arquivo);
    preview.innerHTML = `<img src="${fotoUrlSelecionada}" />`;
  } catch {
    preview.innerHTML = anterior;
    document.getElementById("mp-erro").textContent = "Não foi possível enviar a foto.";
  }
});

document.getElementById("btn-enviar-verificacao").addEventListener("click", async () => {
  const sessao = getSessao();
  const inputDoc = document.getElementById("mp-doc-arquivo");
  const erroEl = document.getElementById("mp-erro");
  const sucessoEl = document.getElementById("mp-sucesso");
  erroEl.textContent = "";
  sucessoEl.textContent = "";

  if (!inputDoc.files[0]) {
    erroEl.textContent = "Selecione um documento para enviar.";
    return;
  }
  try {
    docUrlSelecionado = await enviarArquivoCertificado(inputDoc.files[0]);
    const resp = await fetch(`/api/users/${sessao.usuario.id}/verificacao`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ documentoUrl: docUrlSelecionado })
    });
    const data = await resp.json();
    if (!resp.ok) {
      erroEl.textContent = data.erro || "Erro ao enviar documento.";
      return;
    }
    renderStatusVerificacao(data.verificacao);
    sucessoEl.textContent = "Documento enviado! Sua verificação está em análise.";
  } catch {
    erroEl.textContent = "Erro de conexão ao enviar o documento.";
  }
});

document.getElementById("btn-logout-perfil").addEventListener("click", () => {
  fazerLogout();
  fecharTodosModais();
});

document.getElementById("form-meuperfil").addEventListener("submit", async (e) => {
  e.preventDefault();
  const sessao = getSessao();
  if (!sessao) return;

  const erroEl = document.getElementById("mp-erro");
  const sucessoEl = document.getElementById("mp-sucesso");
  const btnSubmit = e.target.querySelector('button[type="submit"]');
  erroEl.textContent = "";
  sucessoEl.textContent = "";

  const enderecoExato = {
    rua: document.getElementById("mp-end-rua").value,
    numero: document.getElementById("mp-end-numero").value,
    bairro: document.getElementById("mp-end-bairro").value,
    cidade: document.getElementById("mp-end-cidade").value,
    estado: document.getElementById("mp-end-estado").value,
    cep: document.getElementById("mp-end-cep").value
  };
  if (Object.values(enderecoExato).some((v) => !v.trim())) {
    erroEl.textContent = "Preencha o endereço completo.";
    return;
  }

  btnSubmit.disabled = true;
  btnSubmit.textContent = "Salvando…";

  try {
    const geocodificado = await geocodificarEndereco(enderecoExato);
    const lat = geocodificado ? geocodificado.lat : sessao.usuario.lat;
    const lng = geocodificado ? geocodificado.lng : sessao.usuario.lng;
    const endereco = `${enderecoExato.rua}, ${enderecoExato.numero} - ${enderecoExato.bairro}, ${enderecoExato.cidade}/${enderecoExato.estado}`;

    const patch = {
      nome: document.getElementById("mp-nome").value,
      telefone: document.getElementById("mp-telefone").value,
      genero: document.getElementById("mp-genero").value,
      fotoUrl: fotoUrlSelecionada,
      enderecoExato,
      endereco,
      lat,
      lng
    };

    const resp = await fetch(`/api/users/${sessao.usuario.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch)
    });
    const usuarioAtualizado = await resp.json();
    if (!resp.ok) {
      erroEl.textContent = usuarioAtualizado.erro || "Erro ao salvar.";
      return;
    }

    salvarSessao(usuarioAtualizado, sessao.token);
    sucessoEl.textContent = "Perfil atualizado!";
    usarLocalizacaoDeConta(lat, lng, endereco);
  } catch {
    erroEl.textContent = "Erro de conexão. Tente novamente.";
  } finally {
    btnSubmit.disabled = false;
    btnSubmit.textContent = "Salvar alterações";
  }
});

// -------------------------------------------------------------- CHAMADOS ---
function escapeHtml(texto) {
  const div = document.createElement("div");
  div.textContent = texto ?? "";
  return div.innerHTML;
}
function formatarHora(iso) {
  const d = new Date(iso);
  return d.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}
function rotuloStatus(status) {
  return {
    aberto: "Aberto",
    aceito: "Em atendimento",
    acordo_fechado: "Acordo fechado",
    concluido: "Concluído",
    cancelado: "Cancelado"
  }[status] || status;
}

let novoChamadoAlvo = null; // { id, nome, categoria } ou null (chamado aberto pra qualquer técnico)

function abrirNovoChamado(alvo) {
  const sessao = getSessao();
  if (!sessao) {
    abrirModal("backdrop-login");
    return;
  }
  novoChamadoAlvo = alvo || null;

  const badge = document.getElementById("novochamado-alvo-badge");
  const campoCategoria = document.querySelector('#form-novochamado .campo-categoria-geral');

  if (novoChamadoAlvo) {
    badge.style.display = "block";
    badge.innerHTML = `Solicitando diretamente: <strong>${escapeHtml(novoChamadoAlvo.nome)}</strong> (${escapeHtml(novoChamadoAlvo.categoria)})`;
    campoCategoria.style.display = "none";
  } else {
    badge.style.display = "block";
    badge.innerHTML = `Esse chamado fica aberto pra qualquer técnico da categoria escolhida — o primeiro que aceitar, atende você.`;
    campoCategoria.style.display = "";
  }

  document.getElementById("form-novochamado").reset();
  document.getElementById("nc-erro").textContent = "";
  abrirModal("backdrop-novochamado");
}
document.getElementById("btn-abrir-chamado-geral").addEventListener("click", () => abrirNovoChamado(null));

document.getElementById("form-novochamado").addEventListener("submit", async (e) => {
  e.preventDefault();
  const sessao = getSessao();
  const erroEl = document.getElementById("nc-erro");
  erroEl.textContent = "";

  const titulo = document.getElementById("nc-titulo").value.trim();
  const descricao = document.getElementById("nc-descricao").value.trim();
  const tipoServico = document.getElementById("nc-tiposervico").value;
  const categoria = novoChamadoAlvo ? novoChamadoAlvo.categoria : document.getElementById("nc-categoria").value;

  if (!titulo || !descricao) {
    erroEl.textContent = "Preencha o título e a descrição do problema.";
    return;
  }

  const btnSubmit = e.target.querySelector('button[type="submit"]');
  btnSubmit.disabled = true;
  btnSubmit.textContent = "Abrindo…";

  try {
    const resp = await fetch("/api/chamados", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        titulo,
        descricao,
        categoria,
        tipoServico,
        clienteId: sessao.usuario.id,
        clienteNome: sessao.usuario.nome || sessao.usuario.email,
        tecnicoAlvoId: novoChamadoAlvo?.id || null,
        tecnicoAlvoNome: novoChamadoAlvo?.nome || null
      })
    });
    const chamado = await resp.json();
    if (!resp.ok) {
      erroEl.textContent = chamado.erro || "Erro ao abrir chamado.";
      return;
    }
    fecharTodosModais();
    abrirChat(chamado.id);
  } catch {
    erroEl.textContent = "Erro de conexão. Tente novamente.";
  } finally {
    btnSubmit.disabled = false;
    btnSubmit.textContent = "Abrir chamado e iniciar conversa";
  }
});

// ------------------------------------------------------------- MEUS CHAMADOS
async function abrirMeusChamados() {
  const sessao = getSessao();
  if (!sessao) return;
  const container = document.getElementById("chamados-conteudo");
  container.innerHTML = `<div class="skeleton-card"></div><div class="skeleton-card"></div>`;
  abrirModal("backdrop-chamados");

  if (sessao.usuario.tipo === "cliente") {
    const resp = await fetch(`/api/chamados/cliente/${sessao.usuario.id}`);
    const chamados = await resp.json();
    renderListaChamadosCliente(chamados);
    return;
  }

  // técnico / empresa: precisa saber a própria categoria pra filtrar chamados em aberto
  let categoria = "";
  if (sessao.usuario.perfilId) {
    const respPerfil = await fetch(`/api/profiles/${sessao.usuario.perfilId}`);
    if (respPerfil.ok) categoria = (await respPerfil.json()).categoria || "";
  }
  const resp = await fetch(`/api/chamados/tecnico/${sessao.usuario.perfilId}?categoria=${encodeURIComponent(categoria)}`);
  const { disponiveis, meusAtendimentos } = await resp.json();
  renderListaChamadosTecnico(disponiveis, meusAtendimentos);
}

function cardChamadoHtml(c, { mostrarAceitar = false } = {}) {
  return `
    <article class="chamado-card" data-id="${c.id}">
      <div class="chamado-card__top">
        <div class="chamado-card__titulo">${escapeHtml(c.titulo)}</div>
        <span class="status-pill status-pill--${c.status}">${rotuloStatus(c.status)}</span>
      </div>
      <div class="chamado-card__desc">${escapeHtml(c.descricao)}</div>
      <div class="chamado-card__meta">
        <span>${escapeHtml(c.categoria || "")}</span>
        ${c.tipoServico ? `<span>· ${rotuloTipo(c.tipoServico)}</span>` : ""}
        ${c.tipoServico === "presencial_domicilio" && c.clienteBairro ? `<span>· 📍 bairro ${escapeHtml(c.clienteBairro)}</span>` : ""}
        ${c.tecnicoAlvoNome ? `<span>· direcionado a ${escapeHtml(c.tecnicoAlvoNome)}</span>` : ""}
        ${c.tecnicoAceitoNome ? `<span>· com ${escapeHtml(c.tecnicoAceitoNome)}</span>` : ""}
      </div>
      ${mostrarAceitar ? `<button type="button" class="btn btn--primary btn--sm chamado-card__aceitar" data-aceitar="${c.id}">Aceitar chamado</button>` : ""}
    </article>`;
}

function renderListaChamadosCliente(chamados) {
  const container = document.getElementById("chamados-conteudo");
  if (!chamados.length) {
    container.innerHTML = `<div class="empty-state">Você ainda não abriu nenhum chamado.</div>`;
    return;
  }
  container.innerHTML = chamados.map((c) => cardChamadoHtml(c)).join("");
  container.querySelectorAll(".chamado-card").forEach((card) => {
    card.addEventListener("click", () => abrirChat(card.dataset.id));
  });
}

function renderListaChamadosTecnico(disponiveis, meusAtendimentos) {
  const container = document.getElementById("chamados-conteudo");
  container.innerHTML = `
    <div class="chamados-tabs" id="chamados-tabs">
      <button type="button" class="is-active" data-aba="disponiveis">Disponíveis (${disponiveis.length})</button>
      <button type="button" data-aba="meus">Meus atendimentos (${meusAtendimentos.length})</button>
    </div>
    <div id="aba-disponiveis">
      ${
        disponiveis.length
          ? disponiveis.map((c) => cardChamadoHtml(c, { mostrarAceitar: c.status === "aberto" })).join("")
          : `<div class="empty-state">Nenhum chamado disponível no momento.</div>`
      }
    </div>
    <div id="aba-meus" style="display:none;">
      ${
        meusAtendimentos.length
          ? meusAtendimentos.map((c) => cardChamadoHtml(c)).join("")
          : `<div class="empty-state">Você ainda não aceitou nenhum chamado.</div>`
      }
    </div>
  `;

  document.getElementById("chamados-tabs").addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    document.querySelectorAll("#chamados-tabs button").forEach((b) => b.classList.remove("is-active"));
    btn.classList.add("is-active");
    document.getElementById("aba-disponiveis").style.display = btn.dataset.aba === "disponiveis" ? "" : "none";
    document.getElementById("aba-meus").style.display = btn.dataset.aba === "meus" ? "" : "none";
  });

  container.querySelectorAll("[data-aceitar]").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      e.stopPropagation();
      await aceitarChamado(btn.dataset.aceitar);
    });
  });
  container.querySelectorAll(".chamado-card").forEach((card) => {
    card.addEventListener("click", () => abrirChat(card.dataset.id));
  });
}

async function aceitarChamado(chamadoId) {
  const sessao = getSessao();
  try {
    const resp = await fetch(`/api/chamados/${chamadoId}/aceitar`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tecnicoId: sessao.usuario.perfilId, tecnicoNome: sessao.usuario.nome || sessao.usuario.email })
    });
    const data = await resp.json();
    if (!resp.ok) {
      alert(data.erro || "Não foi possível aceitar o chamado.");
      abrirMeusChamados();
      return;
    }
    abrirChat(chamadoId);
  } catch {
    alert("Erro de conexão ao aceitar o chamado.");
  }
}

// -------------------------------------------------------------------- CHAT -
let chamadoAtualId = null;
let chatPollingId = null;
let enviandoMensagem = false;

function pararPollingChat() {
  if (chatPollingId) {
    clearInterval(chatPollingId);
    chatPollingId = null;
  }
  chamadoAtualId = null;
}

// Identifica quem está olhando (cliente = usa o próprio id de usuário;
// técnico/empresa = usa o id do perfil de negócio) — é isso que o back-end
// usa pra decidir se libera o endereço completo do cliente ou não.
function viewerAtual() {
  const sessao = getSessao();
  if (!sessao) return { viewerTipo: "", viewerId: "" };
  const viewerTipo = sessao.usuario.tipo === "cliente" ? "cliente" : "tecnico";
  const viewerId = sessao.usuario.tipo === "cliente" ? sessao.usuario.id : sessao.usuario.perfilId;
  return { viewerTipo, viewerId };
}

async function abrirChat(chamadoId) {
  const { viewerTipo, viewerId } = viewerAtual();
  const resp = await fetch(`/api/chamados/${chamadoId}?viewerTipo=${viewerTipo}&viewerId=${viewerId || ""}`);
  if (!resp.ok) return;
  const chamado = await resp.json();

  chamadoAtualId = chamadoId;
  document.getElementById("chat-erro").textContent = "";
  renderChatHeader(chamado);
  renderChatMensagens(chamado.mensagens);
  abrirModal("backdrop-chat");

  if (chatPollingId) clearInterval(chatPollingId);
  chatPollingId = setInterval(() => atualizarChat(chamadoId), 4000);
}

function blocoEndereco(chamado) {
  if (chamado.tipoServico !== "presencial_domicilio") return "";

  if (chamado.clienteEnderecoExato) {
    const e = chamado.clienteEnderecoExato;
    return `
      <div class="endereco-liberado">
        📍 <div>
          <strong>Endereço liberado:</strong><br/>
          ${escapeHtml(e.rua)}, ${escapeHtml(e.numero)} — ${escapeHtml(e.bairro)}<br/>
          ${escapeHtml(e.cidade)}/${escapeHtml(e.estado)} · CEP ${escapeHtml(e.cep)}
          ${chamado.clienteTelefone ? `<br/>📞 ${escapeHtml(chamado.clienteTelefone)}` : ""}
        </div>
      </div>`;
  }

  if (chamado.clienteBairro) {
    return `
      <div class="endereco-privacidade">
        🔒 <div>Atendimento domiciliar no bairro <strong>${escapeHtml(chamado.clienteBairro)}</strong>${chamado.clienteCidade ? `, ${escapeHtml(chamado.clienteCidade)}` : ""}.
        O endereço completo só é liberado depois que o acordo for fechado.</div>
      </div>`;
  }
  return "";
}

function renderChatHeader(chamado) {
  const sessao = getSessao();
  const meuPerfilId = sessao?.usuario?.perfilId;
  const souTecnico = sessao?.usuario?.tipo === "tecnico" || sessao?.usuario?.tipo === "empresa";
  const podeAceitar =
    souTecnico && chamado.status === "aberto" && (chamado.tecnicoAlvoId === meuPerfilId || !chamado.tecnicoAlvoId);
  const podeFecharAcordo = souTecnico && chamado.status === "aceito" && chamado.tecnicoAceitoId === meuPerfilId;
  const temOrdemServico = !!chamado.ordemServico;

  const outraParte = sessao?.usuario?.tipo === "cliente" ? chamado.tecnicoAceitoNome || chamado.tecnicoAlvoNome : chamado.clienteNome;

  document.getElementById("chat-header").innerHTML = `
    <h4>${escapeHtml(chamado.titulo)}</h4>
    <div class="chat-header__meta">
      <span class="status-pill status-pill--${chamado.status}">${rotuloStatus(chamado.status)}</span>
      <span>${outraParte ? `com ${escapeHtml(outraParte)}` : "aguardando um técnico aceitar"}</span>
    </div>
    ${blocoEndereco(chamado)}
    <div style="display:flex; gap:8px; margin-top:10px; flex-wrap:wrap;">
      ${podeAceitar ? `<button type="button" class="btn btn--primary btn--sm" id="btn-aceitar-no-chat">Aceitar chamado</button>` : ""}
      ${podeFecharAcordo ? `<button type="button" class="btn btn--primary btn--sm" id="btn-fechar-acordo-chat">🤝 Fechar acordo</button>` : ""}
      ${temOrdemServico ? `<button type="button" class="btn btn--ghost btn--sm" id="btn-ver-os">📄 Ver Ordem de Serviço</button>` : ""}
    </div>
  `;

  if (podeAceitar) {
    document.getElementById("btn-aceitar-no-chat").addEventListener("click", () => aceitarChamado(chamado.id));
  }
  if (podeFecharAcordo) {
    document.getElementById("btn-fechar-acordo-chat").addEventListener("click", () => abrirFecharAcordo(chamado));
  }
  if (temOrdemServico) {
    document.getElementById("btn-ver-os").addEventListener("click", () => abrirOrdemServico(chamado));
  }
}

function renderChatMensagens(mensagens) {
  const sessao = getSessao();
  const container = document.getElementById("chat-mensagens");
  container.innerHTML = mensagens
    .map((m) => {
      if (m.autorTipo === "sistema") {
        return `<div class="msg-bubble sistema">${escapeHtml(m.texto)}</div>`;
      }
      const eu = sessao && m.autorId === sessao.usuario.id;
      return `
        <div class="msg-bubble ${eu ? "eu" : "outro"}">
          ${escapeHtml(m.texto)}
          <span class="msg-bubble__hora">${eu ? "" : escapeHtml(m.autorNome) + " · "}${formatarHora(m.createdAt)}</span>
        </div>`;
    })
    .join("");
  container.scrollTop = container.scrollHeight;
}

async function atualizarChat(chamadoId) {
  if (chamadoAtualId !== chamadoId) return;
  try {
    const { viewerTipo, viewerId } = viewerAtual();
    const resp = await fetch(`/api/chamados/${chamadoId}?viewerTipo=${viewerTipo}&viewerId=${viewerId || ""}`);
    if (!resp.ok) return;
    const chamado = await resp.json();
    renderChatHeader(chamado);
    renderChatMensagens(chamado.mensagens);
  } catch {
    /* silencioso — tenta de novo no próximo ciclo */
  }
}

async function enviarMensagemChat() {
  console.log("[Resgate-Tech] enviarMensagemChat() disparada"); // ajuda a confirmar, no console, que o clique chegou até aqui
  const sessao = getSessao();
  const erroEl = document.getElementById("chat-erro");
  erroEl.textContent = "";

  if (!sessao) {
    erroEl.textContent = "Sua sessão expirou — entre novamente para conversar.";
    return;
  }
  if (!chamadoAtualId) return;
  if (enviandoMensagem) return; // evita clique duplo/duplo envio

  const input = document.getElementById("chat-input");
  const texto = input.value.trim();
  if (!texto) return;

  const autorTipo = sessao.usuario.tipo === "cliente" ? "cliente" : "tecnico";
  const mensagemOtimista = {
    id: `local_${Date.now()}`,
    chamadoId: chamadoAtualId,
    autorId: sessao.usuario.id,
    autorNome: sessao.usuario.nome || sessao.usuario.email,
    autorTipo,
    texto,
    createdAt: new Date().toISOString()
  };

  // Mostra a mensagem na hora (otimista), sem esperar a resposta do servidor,
  // e só limpa o campo depois que ela já apareceu na tela.
  adicionarMensagemNaTela(mensagemOtimista);
  input.value = "";
  input.focus();

  enviandoMensagem = true;
  try {
    const resp = await fetch(`/api/chamados/${chamadoAtualId}/mensagens`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ autorId: sessao.usuario.id, autorNome: sessao.usuario.nome || sessao.usuario.email, autorTipo, texto })
    });
    if (!resp.ok) {
      const data = await resp.json().catch(() => ({}));
      throw new Error(data.erro || `Erro ao enviar (HTTP ${resp.status})`);
    }
    // sincroniza com o servidor (troca a mensagem otimista pela real, com o id definitivo)
    atualizarChat(chamadoAtualId);
  } catch (err) {
    console.error("Falha ao enviar mensagem:", err);
    erroEl.textContent = "Não foi possível enviar. Verifique sua conexão e tente de novo.";
    input.value = texto; // devolve o texto pro usuário tentar de novo
    removerMensagemOtimista(mensagemOtimista.id);
  } finally {
    enviandoMensagem = false;
  }
}

// Três formas de disparar o envio, propositalmente redundantes: o evento "submit"
// do form pode ser bloqueado por algum bloqueador/extensão do navegador em certos
// ambientes — então também escutamos o clique no botão e o Enter no campo direto,
// sem depender do form disparar nada.
document.getElementById("form-chat").addEventListener("submit", (e) => {
  e.preventDefault();
  enviarMensagemChat();
});
document.getElementById("chat-input").addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    enviarMensagemChat();
  }
});
document.querySelector('#form-chat button[type="submit"]').addEventListener("click", (e) => {
  e.preventDefault();
  enviarMensagemChat();
});

function adicionarMensagemNaTela(m) {
  const sessao = getSessao();
  const container = document.getElementById("chat-mensagens");
  const eu = sessao && m.autorId === sessao.usuario.id;
  const bubble = document.createElement("div");
  bubble.className = `msg-bubble ${eu ? "eu" : "outro"}`;
  bubble.dataset.msgId = m.id;
  bubble.innerHTML = `${escapeHtml(m.texto)}<span class="msg-bubble__hora">${eu ? "" : escapeHtml(m.autorNome) + " · "}${formatarHora(m.createdAt)}</span>`;
  container.appendChild(bubble);
  container.scrollTop = container.scrollHeight;
}
function removerMensagemOtimista(id) {
  const el = document.querySelector(`.msg-bubble[data-msg-id="${id}"]`);
  if (el) el.remove();
}

// ------------------------------------------------------------ FECHAR ACORDO
let chamadoParaFechar = null;

function abrirFecharAcordo(chamado) {
  chamadoParaFechar = chamado;
  document.getElementById("form-fecharacordo").reset();
  document.getElementById("fa-erro").textContent = "";
  abrirModal("backdrop-fecharacordo");
}

document.getElementById("form-fecharacordo").addEventListener("submit", async (e) => {
  e.preventDefault();
  const sessao = getSessao();
  const erroEl = document.getElementById("fa-erro");
  erroEl.textContent = "";
  if (!sessao || !chamadoParaFechar) return;

  const btnSubmit = e.target.querySelector('button[type="submit"]');
  btnSubmit.disabled = true;
  btnSubmit.textContent = "Fechando…";

  try {
    const resp = await fetch(`/api/chamados/${chamadoParaFechar.id}/fechar-acordo`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tecnicoId: sessao.usuario.perfilId,
        tecnicoNome: sessao.usuario.nome || sessao.usuario.email,
        valorCombinado: document.getElementById("fa-valor").value.trim(),
        observacoes: document.getElementById("fa-observacoes").value.trim()
      })
    });
    const chamadoAtualizado = await resp.json();
    if (!resp.ok) {
      erroEl.textContent = chamadoAtualizado.erro || "Não foi possível fechar o acordo.";
      return;
    }
    fecharTodosModais();
    abrirChat(chamadoParaFechar.id);
  } catch {
    erroEl.textContent = "Erro de conexão. Tente novamente.";
  } finally {
    btnSubmit.disabled = false;
    btnSubmit.textContent = "Confirmar e gerar Ordem de Serviço";
  }
});

// --------------------------------------------------------- ORDEM DE SERVIÇO
function formatarDataHora(iso) {
  return new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function htmlOrdemServico(chamado) {
  const os = chamado.ordemServico;
  const e = os.clienteEndereco;
  return `
    <div class="os-doc">
      <div class="os-doc__header">
        <div style="font-family:var(--font-display);font-weight:700;font-size:1.1rem;color:var(--primary);">Resgate<span style="color:var(--ink);">Tech</span></div>
        <h4>ORDEM DE SERVIÇO Nº ${escapeHtml(os.numero)}</h4>
        <div class="os-doc__aviso">Não é documento fiscal. Não é válido como recibo e como garantia de mercadoria. Não comprova pagamento.</div>
      </div>

      <div class="os-doc__secao">
        <h5>Cliente</h5>
        <div class="os-doc__linha"><span>Nome</span><span>${escapeHtml(os.clienteNome)}</span></div>
        <div class="os-doc__linha"><span>Telefone</span><span>${escapeHtml(os.clienteTelefone || "não informado")}</span></div>
        <div class="os-doc__linha"><span>Endereço</span><span>${e ? `${escapeHtml(e.rua)}, ${escapeHtml(e.numero)} - ${escapeHtml(e.bairro)}` : "atendimento não domiciliar"}</span></div>
        ${e ? `<div class="os-doc__linha"><span>Cidade/CEP</span><span>${escapeHtml(e.cidade)}/${escapeHtml(e.estado)} · ${escapeHtml(e.cep)}</span></div>` : ""}
      </div>

      <div class="os-doc__secao">
        <h5>Técnico responsável</h5>
        <div class="os-doc__linha"><span>Nome</span><span>${escapeHtml(os.tecnicoNome)}</span></div>
        <div class="os-doc__linha"><span>Categoria</span><span>${escapeHtml(os.categoria || "-")}</span></div>
        <div class="os-doc__linha"><span>Tipo de atendimento</span><span>${escapeHtml(rotuloTipo(os.tipoServico))}</span></div>
        <div class="os-doc__linha"><span>Data/hora do acordo</span><span>${formatarDataHora(os.dataHora)}</span></div>
      </div>

      <div class="os-doc__secao">
        <h5>Problema relatado</h5>
        <div class="os-doc__problema"><strong>${escapeHtml(os.titulo)}</strong><br/>${escapeHtml(os.descricao)}</div>
      </div>

      ${
        os.valorCombinado || os.observacoes
          ? `<div class="os-doc__secao">
              <h5>Combinado entre as partes</h5>
              ${os.valorCombinado ? `<div class="os-doc__linha"><span>Valor combinado</span><span>${escapeHtml(os.valorCombinado)}</span></div>` : ""}
              ${os.observacoes ? `<div class="os-doc__problema" style="margin-top:8px;">${escapeHtml(os.observacoes)}</div>` : ""}
            </div>`
          : ""
      }
    </div>
  `;
}

function abrirOrdemServico(chamado) {
  document.getElementById("os-conteudo").innerHTML = htmlOrdemServico(chamado);
  abrirModal("backdrop-ordemservico");
}

document.getElementById("btn-imprimir-os").addEventListener("click", () => {
  const conteudo = document.getElementById("os-conteudo").innerHTML;
  const janela = window.open("", "_blank");
  janela.document.write(`
    <html>
      <head>
        <title>Ordem de Serviço — Resgate-Tech</title>
        <style>
          body{font-family:Arial, sans-serif; padding:24px; color:#1B0E33;}
          h4{font-size:1.1rem; margin:6px 0;}
          h5{font-size:.78rem; text-transform:uppercase; letter-spacing:.05em; color:#6A5B8C; margin:16px 0 6px;}
          .os-doc__header{text-align:center; border-bottom:2px solid #1B0E33; padding-bottom:12px; margin-bottom:14px;}
          .os-doc__aviso{font-size:.68rem; color:#6A5B8C; margin-top:4px;}
          .os-doc__linha{display:flex; justify-content:space-between; gap:10px; font-size:.9rem; padding:5px 0; border-bottom:1px dashed #ddd;}
          .os-doc__linha span:first-child{color:#6A5B8C;}
          .os-doc__problema{background:#F6F2FF; border-radius:8px; padding:10px 12px; font-size:.9rem; line-height:1.5;}
        </style>
      </head>
      <body>${conteudo}</body>
    </html>
  `);
  janela.document.close();
  janela.focus();
  setTimeout(() => janela.print(), 300);
});

// ------------------------------------------------------------------ INIT ---
initTheme();
renderAuthArea();
initMapa();
iniciarGeolocalizacao();
