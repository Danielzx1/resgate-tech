# Resgate-Tech

> "Encontre um técnico especializado na área de tecnologia"

MVP funcional cobrindo o mapa mental do projeto, com armazenamento local
(arquivo JSON no servidor + localStorage no navegador) pronto para migrar
para o Firebase quando vocês quiserem.

## Como rodar localmente

```bash
npm install
npm start
```

Abra `http://localhost:3000`. O navegador vai pedir permissão de
localização — aceite para ver os técnicos calculados por distância real
(fórmula de Haversine). Se negar, o app cai para Salvador-BA como padrão.

**Login de teste (seed):** `carlos.tecnico@email.com` / `123456`

## O que já está implementado (mapeado no mind map)

| Requisito do mapa mental | Onde está |
|---|---|
| Objetivo: achar técnico por localização do dispositivo | `routes/technicians.js` (`GET /api/technicians/nearby`) + geolocalização do navegador em `public/js/app.js` |
| Público alvo / tipos de serviço (manutenção de PC, TV, celular) | filtro de categoria na busca |
| Criação de perfis — Empresarial (CNPJ) / Técnico autônomo (certificado + CPF) / Cliente (e-mail + CPF) | modal "Criar conta" com abas, validado em `routes/auth.js` |
| Tipos de serviço — online / presencial domicílio / presencial loja | chips de filtro + campo `tiposServico` no perfil |
| Avaliações — estrelas + comentário | `POST /api/profiles/:id/avaliacoes`, exibido no perfil |
| Assinaturas — impulsionar perfil | `PATCH /api/profiles/:id/boost`, perfis com `boost:true` aparecem primeiro na busca e ganham selo "Destaque" dourado no mapa e na lista |
| Forma de lucro (% em cima do serviço) | ainda não precisa de tela — é regra de cobrança que entra quando o pagamento for integrado |

## Arquitetura de dados (importante para a migração pro Firebase)

Toda leitura/escrita passa por `lib/db.js`, que hoje grava em
`data/db.json` (funciona como um "local storage" do lado do servidor).
As funções (`getAll`, `getById`, `create`, `update`, `remove`, `query`)
têm a mesma cara de uma coleção do Firestore de propósito.

**Quando formos subir pro Firebase:**
1. Trocar o conteúdo de `lib/db.js` por chamadas ao Firestore
   (`getDocs`, `addDoc`, `updateDoc`, `deleteDoc`) — mesmas assinaturas.
2. Trocar `routes/auth.js` por Firebase Authentication
   (`createUserWithEmailAndPassword` / `signInWithEmailAndPassword`),
   mantendo o perfil (CNPJ/CPF/certificado) no Firestore, igual já
   fizemos no projeto da Selma Crochê.
3. O front-end (`public/js/app.js`) não muda quase nada — ele já fala
   só com `/api/...`.

No navegador, a sessão do usuário logado fica em `localStorage`
(`resgate_session`) e o tema claro/escuro em `resgate_theme` — isso
também é o padrão pronto pra virar Firebase Auth sem reescrever a tela.

## Design

Paleta roxa (base do estilo Uber) com dourado como cor de destaque para
perfis "impulsionados" (empresas/técnicos que assinam o plano de
destaque), inspirado no contraste preto/vermelho do iFood. O mapa usa
tiles do OpenStreetMap com um filtro CSS para ficar no tom roxo-escuro,
como o mapa noturno da Uber. Tipografia: Space Grotesk (títulos),
Inter (texto) e JetBrains Mono (distância, avaliações — números).

## Ajustes desta rodada

- **Mapa mais claro (estilo Google Maps):** trocamos o tile escuro roxo
  pelos tiles CARTO Voyager, que são gratuitos e têm as cores de
  ruas/água/parques bem parecidas com o Google Maps. O roxo ficou só nos
  pinos e na interface.
- **Precisão da geolocalização:** o app agora usa `watchPosition` (o
  primeiro sinal de GPS costuma vir de wifi/torre de celular e é
  impreciso; as leituras seguintes refinam), mostra um círculo com o
  raio de precisão no mapa, e o pino do usuário é **arrastável** — se a
  localização vier errada, é só arrastar pro lugar certo.
- **Endereço exato no cadastro:** todo cadastro (cliente, técnico e
  empresa) agora pede rua, número, bairro, cidade, estado e CEP. Esse
  endereço é geocodificado (vira lat/lng) e usado como localização
  oficial do perfil — tem prioridade sobre o GPS do dispositivo,
  exatamente pra cobrir os casos em que a geolocalização falha.
- **Anexo de certificado/comprovante (técnico):** novo endpoint
  `POST /api/upload` (usando `multer`) salva o arquivo em
  `public/uploads/` e devolve uma URL, guardada no perfil como
  `certificadoUrl`. É obrigatório pra concluir o cadastro de técnico
  autônomo. Quando migrarmos pro Firebase, é só trocar o `diskStorage`
  do multer pelo upload do Cloudinary (mesmo padrão da Selma Crochê).
- **Aceite dos termos LGPD:** checkbox obrigatório no cadastro (com um
  modal com o resumo dos termos), validado também no back-end antes de
  criar a conta.

## Ajustes desta rodada (2)

- **Bug corrigido — localização não seguia o endereço da conta:** o
  problema era que o `watchPosition` do GPS ficava rodando pra sempre e
  sobrescrevia a localização toda vez que chegava uma leitura nova, mesmo
  depois de você já ter um endereço cadastrado. Agora, assim que você
  faz login ou cria a conta, o app **trava a localização no endereço
  cadastrado** (`usarLocalizacaoDeConta`) e para de escutar o GPS. Só
  volta a usar o GPS se você clicar no botão ⟳ de atualizar localização.
- **"Meu perfil":** clicando no seu nome no topo agora abre uma tela
  pra: trocar a foto de perfil, editar nome completo, telefone/WhatsApp,
  gênero, e o endereço exato (que já sai preenchido com o que foi
  cadastrado, e ao salvar atualiza a localização no mapa na hora).
- **Verificação de identidade:** dentro de "Meu perfil" tem um envio de
  documento (RG/CNH/CPF) que fica com status "em análise" — é um mock
  por enquanto (não valida o documento de verdade), mas já deixa a
  esteira pronta pra quando integrarmos um serviço de verificação de
  fato.
- Novo endpoint `GET/PUT /api/users/:id` e `POST /api/users/:id/verificacao`
  (`routes/users.js`) — separado de `routes/profiles.js` porque cuida dos
  dados **pessoais** da conta (nome, foto, telefone, gênero, endereço,
  verificação), enquanto `profiles.js` continua com os dados de
  **negócio** do técnico/empresa (categoria, avaliações, boost). Quando
  um técnico/empresa edita nome/foto/endereço em "Meu perfil", isso é
  espelhado automaticamente no perfil de negócio também.

## Ajustes desta rodada (3) — Chamados e chat

- **Abrir chamado:** botão "🆘 Abrir chamado" na tela principal (aberto
  pra qualquer técnico da categoria escolhida) e botão "💬 Solicitar
  este técnico" dentro do perfil de cada técnico/empresa (direcionado
  só pra ele). Os dois abrem o mesmo formulário: **título** + **caixa de
  descrição completa do problema** — essa descrição já entra
  automaticamente como a primeira mensagem do chat assim que o chamado
  é criado.
- **Regra do "primeiro que aceita, leva":** chamados sem técnico
  específico ficam visíveis pra todos os técnicos da mesma categoria.
  Quando um deles aceita (`PATCH /api/chamados/:id/aceitar`), o back-end
  trava o chamado (`status: 'aceito'`) e qualquer outro técnico que
  tentar aceitar depois recebe erro 409 avisando que já foi atendido.
- **Chat:** tela de conversa (bolhas de mensagem, técnico à esquerda /
  cliente à direita conforme quem está logado), com envio de mensagem e
  atualização automática a cada 4s (polling — sem WebSocket por
  enquanto, mas dá pra trocar depois se quiser tempo real de verdade).
- **"📋 Chamados"** no topo, visível pra quem está logado:
  - Cliente vê a lista de chamados que abriu, com status.
  - Técnico/empresa vê duas abas: "Disponíveis" (direcionados a ele +
    abertos da própria categoria, com botão Aceitar) e "Meus
    atendimentos" (os que ele já aceitou).
- Duas coleções novas em `data/db.json`: `chamados` e `mensagens`
  (mesmo padrão de storage local pronto pra virar Firestore depois).
  Adicionei também uma conta de cliente demo
  (`maria.cliente@email.com` / `123456`) e um chamado de exemplo já
  aberto, pra testar o fluxo de aceitar/conversar direto.

## Ajustes desta rodada (4) — bug do chat

Achei dois problemas reais testando o cenário que você descreveu (cliente
numa aba, técnico em outra):

- **Causa raiz provável:** a sessão de login ficava em `localStorage`, que
  é **compartilhado entre todas as abas do mesmo navegador**. Fazendo
  login como técnico numa aba, isso sobrescrevia a sessão da aba do
  cliente também — então, na hora de enviar, o app podia estar usando o
  usuário errado (ou nenhum) por trás dos panos. Troquei pra
  `sessionStorage`, que é isolado por aba: agora dá pra logar como
  cliente numa aba e como técnico em outra sem uma bagunçar a outra.
- **Envio de mensagem mais robusto:** antes, se o `fetch` falhasse, o
  erro era engolido silenciosamente (o texto só voltava pra caixa, sem
  avisar nada). Agora: a mensagem aparece **na hora** na conversa (antes
  mesmo da resposta do servidor chegar), o app checa se o envio deu erro
  de verdade (`response.ok`), mostra uma mensagem de erro visível embaixo
  do chat se falhar, loga o erro no console (`F12` → Console) pra dar pra
  investigar, e evita envio duplicado se você clicar o botão duas vezes
  rápido.

Se ainda assim não enviar depois dessa atualização, abre o console do
navegador (F12) na hora de clicar em enviar — o erro agora aparece lá com
detalhe (tipo "Failed to fetch" = servidor não está rodando/rota errada,
ou uma mensagem vinda do backend).

## Ajustes desta rodada (5) — privacidade de endereço + Ordem de Serviço

- **Endereço protegido até o acordo ser fechado:** pra atendimento
  domiciliar, o técnico agora só vê o **bairro/cidade** do cliente — no
  card do chamado disponível e no topo do chat aparece algo como "🔒
  Atendimento domiciliar no bairro Barra, Salvador. O endereço completo
  só é liberado depois que o acordo for fechado." O endereço completo
  (rua, número, CEP, telefone) fica escondido em TODAS as respostas da
  API até esse momento — não é só uma máscara visual no front-end, o
  backend mesmo não manda esse dado (`routes/chamados.js`, função
  `sanitizarChamado`). Cliente sempre vê o próprio endereço, é claro.
- **Botão "🤝 Fechar acordo":** aparece no chat só pro técnico que
  aceitou o chamado, enquanto o status é "Em atendimento". Ao confirmar
  (com campos opcionais de valor combinado e observações):
  - o endereço completo do cliente é liberado no chat pra esse técnico;
  - o status vira "Acordo fechado";
  - uma mensagem de sistema avisa os dois lados na conversa;
  - uma **Ordem de Serviço** é gerada, com número sequencial, dados do
    cliente, do técnico, o problema relatado e o combinado — inspirada
    no modelo que você mandou (mesmo aviso de "não é documento fiscal").
- **"📄 Ver Ordem de Serviço":** aparece pros dois lados assim que ela é
  gerada, com botão de imprimir/salvar como PDF (abre numa aba nova já
  formatada pra impressão).
- Novo status `acordo_fechado` na linha do tempo do chamado: `aberto` →
  `aceito` → `acordo_fechado` → (`concluido` ou `cancelado`).

## Próximos passos sugeridos

- Migrar `lib/db.js` e `routes/auth.js` para Firebase (Firestore + Auth)
- Upload de foto de perfil (Cloudinary, como no projeto da Selma)
- Tela de pagamento/assinatura para o boost de perfil
- Chat ou chamada de vídeo para o serviço "online"
