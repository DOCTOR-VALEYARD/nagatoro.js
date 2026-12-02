// ================================================================
// MENU INTERATIVO NAGATORO — Native Flow / Quick Reply
// Compatível com @whiskeysockets/baileys 7.0.0-rc.9+
// Não usa API externa. O clique volta como mensagem interativa.
// ================================================================
const fs = require('fs');
const path = require('path');
const config = require('../../config');
const { resolverCaminhoSalvo } = require('../caminhos/caminhos');

const baileys = require('@whiskeysockets/baileys');
const {
  generateWAMessageFromContent,
  normalizeMessageContent,
  prepareWAMessageMedia,
  isJidGroup,
  generateMessageIDV2,
  generateMessageID,
} = baileys;

function botao(displayText, id) {
  return {
    name: 'quick_reply',
    buttonParamsJson: JSON.stringify({ display_text: displayText, id })
  };
}

function botaoUrl(displayText, url) {
  return {
    name: 'cta_url',
    buttonParamsJson: JSON.stringify({ display_text: displayText, url })
  };
}

function getButtonNode(message) {
  const nativeFlow = message?.interactiveMessage?.nativeFlowMessage;
  const firstName = nativeFlow?.buttons?.[0]?.name;

  if (nativeFlow && (firstName === 'review_and_pay' || firstName === 'payment_info')) {
    return {
      tag: 'biz',
      attrs: { native_flow_name: firstName === 'review_and_pay' ? 'order_details' : firstName }
    };
  }

  if (nativeFlow) {
    return {
      tag: 'biz',
      attrs: {},
      content: [{
        tag: 'interactive',
        attrs: { type: 'native_flow', v: '1' },
        content: [{
          tag: 'native_flow',
          attrs: { v: '9', name: 'mixed' }
        }]
      }]
    };
  }

  return null;
}

function patchInteractiveMessage(message) {
  // Mantém a mensagem interativa dentro do wrapper aceito pelo WhatsApp
  // em clientes que exigem o formato MD patch.
  if (!message || message.documentWithCaptionMessage?.message) return message;
  if (message.interactiveMessage) {
    return { documentWithCaptionMessage: { message } };
  }
  return message;
}

async function enviarNativeFlow(sock, jid, { text, footer, buttons, imageBuffer, videoBuffer, gifPlayback = false, quoted, mentions, messageParamsJson = '', comNoBot = false, contexto = null }) {
  if (typeof generateWAMessageFromContent !== 'function' || typeof sock.relayMessage !== 'function') {
    throw new Error('Baileys não expôs generateWAMessageFromContent/relayMessage.');
  }

  const nativeButtons = buttons.map(b => ({
    name: b.name,
    buttonParamsJson: b.buttonParamsJson
  }));

  const interactive = {
    body: { text },
    footer: { text: footer || config.BOT_NAME || 'Nagatoro' },
    nativeFlowMessage: {
      buttons: nativeButtons,
      messageParamsJson: messageParamsJson || ''
    },
    ...(Array.isArray(mentions) && mentions.length ? { contextInfo: { mentionedJid: mentions } } : {})
  };
  // 📢 contexto extra (ex.: "Encaminhada do canal") — opcional
  if (contexto && typeof contexto === 'object') interactive.contextInfo = { ...(interactive.contextInfo || {}), ...contexto };

  if ((imageBuffer || videoBuffer) && typeof prepareWAMessageMedia === 'function') {
    const media = await prepareWAMessageMedia(
      videoBuffer ? { video: videoBuffer, gifPlayback } : { image: imageBuffer },
      { upload: sock.waUploadToServer }
    );
    interactive.header = {
      title: config.BOT_NAME || 'Nagatoro',
      hasMediaAttachment: true,
      ...media
    };
  } else {
    interactive.header = {
      title: config.BOT_NAME || 'Nagatoro',
      hasMediaAttachment: false
    };
  }

  const content = {
    interactiveMessage: interactive
  };

  const userJid = sock.authState?.creds?.me?.id || sock.user?.id;
  const makeId = generateMessageIDV2 || generateMessageID;
  const messageId = typeof makeId === 'function'
    ? makeId(userJid)
    : undefined;

  const generated = generateWAMessageFromContent(jid, content, {
    logger: sock.logger,
    userJid,
    messageId,
    timestamp: new Date(),
    quoted
  });

  const normalized = typeof normalizeMessageContent === 'function'
    ? normalizeMessageContent(generated.message)
    : generated.message;

  const buttonNode = getButtonNode(normalized);
  const additionalNodes = [];
  if (buttonNode) additionalNodes.push(buttonNode);

  // Conversas privadas precisam do nó bot/biz_bot para o fluxo interativo.
  // ⚠️ O WhatsApp passou a DESCARTAR (sem erro) mensagem com botão no PV que leva o
  // nó biz_bot — testado em 17/11/2026: sem ele o botão aparece. Por isso não vai mais.
  if (comNoBot && (typeof isJidGroup === 'function' ? !isJidGroup(jid) : !String(jid).endsWith('@g.us'))) {
    additionalNodes.push({ tag: 'bot', attrs: { biz_bot: '1' } });
  }

  generated.message = patchInteractiveMessage(generated.message);

  await sock.relayMessage(jid, generated.message, {
    messageId: generated.key.id,
    additionalNodes
  });

  return generated;
}

// ================================================================
// 🧭 MENU HIERÁRQUICO — todos os comandos existentes, por categoria
// ================================================================
const INTERACTIVE_PENDING = new Map();
const COMMAND_CACHE = new Map();
const PAGE_SIZE = 10;

function getPendingKey(msg) {
  const jid = msg?.key?.remoteJid || '';
  const user = msg?.key?.participant || msg?.key?.participantAlt || jid;
  return `${jid}|${user}`;
}

function setInteractivePending(msg, data) {
  INTERACTIVE_PENDING.set(getPendingKey(msg), { ...data, at: Date.now() });
}

function getInteractivePending(msg) {
  const key = getPendingKey(msg);
  const item = INTERACTIVE_PENDING.get(key);
  if (!item) return null;
  if (Date.now() - item.at > 5 * 60 * 1000) {
    INTERACTIVE_PENDING.delete(key);
    return null;
  }
  return item;
}

function clearInteractivePending(msg) {
  INTERACTIVE_PENDING.delete(getPendingKey(msg));
}

function extrairComandosDoBot() {
  if (COMMAND_CACHE.has('all')) return COMMAND_CACHE.get('all');
  try {
    const arquivo = fs.readFileSync(path.join(__dirname, "../../nagatoro.js"), 'utf8');
    const encontrados = new Set();
    const re = /case\s+["']([^"']+)["']/g;
    let m;
    while ((m = re.exec(arquivo))) {
      const cmd = String(m[1]).trim().toLowerCase();
      if (!cmd || cmd.startsWith('menu_') || ['menu','menubotoes','menudono','menuadm','menugold','menumidias','menubrinquedos'].includes(cmd)) continue;
      if (/^[\p{L}0-9_-]+$/u.test(cmd)) encontrados.add(cmd);
    }
    const lista = [...encontrados];
    COMMAND_CACHE.set('all', lista);
    return lista;
  } catch (e) {
    console.error('⚠️ Não consegui montar a lista dinâmica de comandos:', e.message);
    return [];
  }
}

// 📋 CATEGORIAS ORGANIZADAS (cada comando em um lugar só, sem repetir apelido:
//   .calculadora, .qr, .tradutor etc. continuam funcionando, só não poluem o menu)
const CATEGORIAS = {
  '🎵 MÚSICA E DOWNLOADS': ['play','musica-aleatoria','dvcl-yt','letra','tomp3','video','tiktok','instagram','kwai','pinterest','mediafire','spotifyinfo','spotifybaixar','soundbaixar','buscarimagem','animebuscar','hospedar'],
  '🎙️ EFEITOS DE VOZ': ['gtts','voz','esquilo','grave','demonio','robo','eco','nightcore','rapido','lento','radio','masculino','feminino','crianca','bebe','idoso','gigante','caverna','banheiro','igreja','estadio','tunel','agua','megafone','walkie','telefone','alien','fantasma','bebado','8bit','distorcao','reverso','coral','dueto','vaporwave'],
  '🖼️ FIGURINHAS E ARTE': ['gerarimagem','s','sf','attp','attp2','attp3','attp4','attp5','addfigurinha','gif','toimg','artenome','artenomegif','meme','efeitos','logos','rename','take','videolento','videorapido','videoreverso','desfocar','espelho','pretobranco','negativo','realcar','sepia','girarfoto','preso'],
  '🛠️ FERRAMENTAS': ['calc','traduzir','wiki','tempo','noticias','esporte_noticias','celular','encurtar','qrcode','base64','md5','spoiler','meuid','info','reagir','ping','afk','voltei','cep','ddd','nick','notas','nota','versiculo','frase'],
  '👤 PERFIL E RANKING': ['perfil','registrar','delregistro','inforegistrar','infoperfil','conquistas','rank','top10','rankativo','rankinativos','tabela','atividades','resumo','historico','membros','botstatus','infobot'],
  '💰 ECONOMIA': ['gold','saldo','moedas','daily','checkin','checkinauto','caca','trabalhar','roubar','transferir','depositar','sacar','extrato','inventario','loja','gastar','bonus','premio','resgatar','token','presente','presentes','missoes','missao','xp','nivel','duelo','topgold','topxp'],
  '💞 SOCIAL': ['amizade','compatibilidade','dupla','casal','casamento','meucasal','divorcio','familia','familias','topcasais','topamizade'],
  '🕹️ JOGOS': ['crush','rankcrush','jogodavelha','forca','quiz','adivinha','roleta','ppt','cassino','cometa','regrascometa','topcometa','pescaria','meuaquario','venderpeixes','toppescadores','rolardado'],
  '🎮 BRINCADEIRAS': ['brincadeiras','pixel','cutucar','aleatory','sortear','sorteionumero','chance','signo','signos','simi','enquete','tapa','matar','beijar','abracar','chute','belezura','petometro','heterometro','bafo','radar','patriotometro','chifrometro','gadoalerta','qibaixo','tomate','cabaçometro','zumbido','comunometro','saldometro','chadscore','realidade','ovada','parasita'],
  '💬 FALE COM A GENTE': ['dono','bot','avalie','sugestao','bug'],
  '🛡️ ADMIN': ['ban','kick','add','promover','rebaixar','mute','unmute','warn','unwarn','advertidos','mutados','infoadv','infomute','marcar','hidetag','citar','aviso','fixar','abrir','fechar','horario','somenteadm','statusadm','regras','grupo','convite','adms','limpar','anotar','tirarnota','blockcmd','unblockcmd','listablock','programar','programadas','cancelarprog','addgatilho','gatilhos','delgatilho'],
  '🛡️ ADMIN · SEGURANÇA': ['antilink','antinota','antiloc','antidoc','antinudes','antinsfw','antifake','antipalavrao','antispam','antiflood','antip','antib','antir','antig','autoban','lista','tirarlista','logban','mencao','antimidia','antiimg','antivideo','antiaudio','antisticker','anticontato','antipix','antiproduto','antievento'],
  '🛡️ ADMIN · AUTOMÁTICOS': ['bemvindo','sair','saudacao','antiamor','aceitar','cagueta','x9','ia','dvcl-auto','dvcl1','dvcl0','level','reacao','saidas','plantao','relatoriodiario','manutencao','modulos','limparbot'],
  '👑 DONO': ['alugar','desalugar','aluguel','gruposalugados','listagrupos','diasgrupo','alugartodos','modoaluguel','modonatal','ativar','configurar-bot','ligar','desligar','restart','broadcast','backup','configaniversario','configaniversario-reset','antiligar','idcanal']
};
const ehCatAdmin = (nome) => String(nome || '').startsWith('🛡️ ADMIN');

const SUBCATEGORIAS = {
  '🛠️ FERRAMENTAS': {
    '⚙️ CONFIGURAÇÕES': ['configurar-bot','ativar','ia','inteligencia','x9','viewonce','vo','antinsfw','menudono','menuadm','menugold','menumidias']
  }
};

function lerComandosValidos() {
  return new Set(extrairComandosDoBot());
}

function montarCategorias() {
  const todos = lerComandosValidos();
  const usados = new Set();
  const resultado = {};

  for (const [nome, lista] of Object.entries(CATEGORIAS)) {
    const presentes = [];
    for (const c of lista) {
      if (todos.has(c) && !usados.has(c)) {
        presentes.push(c);
        usados.add(c);
      }
    }
    if (presentes.length || SUBCATEGORIAS[nome]) resultado[nome] = presentes;
  }

  // Configurações ficam dentro de FERRAMENTAS, mas continuam protegidas
  // pelo mesmo roteador original.
  return resultado;
}

function montarSubcategorias(nome) {
  const todos = lerComandosValidos();
  const sub = SUBCATEGORIAS[nome] || {};
  const resultado = {};
  for (const [titulo, lista] of Object.entries(sub)) {
    resultado[titulo] = lista.filter(c => todos.has(c));
  }
  return resultado;
}

function lerBotConfigAtual() {
  try {
    const dbPath = path.join(__dirname, "../../database/botconfig.json");
    if (!fs.existsSync(dbPath)) return {};
    return JSON.parse(fs.readFileSync(dbPath, 'utf8')) || {};
  } catch {
    return {};
  }
}

function fotoMenuBuffer() {
  const db = lerBotConfigAtual();
  const configurada = db.BOT_PHOTO ? resolverCaminhoSalvo(db.BOT_PHOTO) : null;
  const candidatos = [
    configurada,
    path.join(__dirname, "../midias/imagens/menu.png"),
    path.join(__dirname, "../midias/imagens/menu_backup.png"),
    path.join(__dirname, "../midias/imagens/fundo.png")
  ].filter(Boolean);
  for (const arquivo of candidatos) {
    try {
      if (fs.existsSync(arquivo)) return fs.readFileSync(arquivo);
    } catch {}
  }
  return null;
}

// Usa exatamente a mídia atualmente registrada no banco.
// Se for GIF/vídeo, o Native Flow recebe vídeo; se for imagem, recebe imagem.
function obterMidiaMenuAtual() {
  const db = lerBotConfigAtual();
  const caminho = db.BOT_PHOTO ? resolverCaminhoSalvo(db.BOT_PHOTO) : null;
  if (caminho && fs.existsSync(caminho)) {
    const dados = fs.readFileSync(caminho);
    const ehVideo = /\.(mp4|webm|mov|m4v)$/i.test(caminho) || db.BOT_PHOTO_GIF === true;
    return ehVideo
      ? { videoBuffer: dados, gifPlayback: db.BOT_PHOTO_GIF === true }
      : { imageBuffer: dados };
  }
  const imagem = fotoMenuBuffer();
  return imagem ? { imageBuffer: imagem } : {};
}

// 💜 Menu: manda a arte pronta do menu (src/midias/imagens/menu.png, ou a que
// foi trocada pelo configurar-bot). Não gera nada na hora — sai instantâneo.
// ⏱️ Se existir a arte do velocímetro (menu-velocimetro.jpg), desenha o
// ponteiro com o tempo de resposta de verdade. Se der qualquer erro, volta
// pra foto normal do menu.
async function obterMidiaMenuJornal(sock, jid, msg) {
  if (msg) {
    try {
      const { gerarMenuVelocimetro } = require('../menu-velocimetro/menu-velocimetro');
      const comPonteiro = await gerarMenuVelocimetro(msg, msg.__inicioMenu);
      if (comPonteiro) return { imageBuffer: comPonteiro };
    } catch (e) {
      console.error('⚠️ velocímetro do menu:', e?.message || e);
    }
  }
  const imageBuffer = fotoMenuBuffer();
  return imageBuffer ? { imageBuffer } : {};
}

function linhaLista(id, titulo, descricao = '') {
  return {
    id,
    title: String(titulo).slice(0, 24),
    description: String(descricao || '').slice(0, 72)
  };
}

function botaoLista(displayText, sections, id = 'lista_principal') {
  return {
    name: 'single_select',
    buttonParamsJson: JSON.stringify({
      title: displayText,
      sections
    })
  };
}

async function enviarListaWhatsApp(sock, jid, {
  text,
  title = '📋 LISTA',
  sections = [],
  footer,
  quoted,
  mentions,
  extraButtons = [],
  messageParamsJson = '',
  midia
} = {}) {
  const buttons = [botaoLista(title, sections), ...extraButtons];
  return enviarNativeFlow(sock, jid, {
    text: text || `〔 ${title} 〕`,
    footer: footer || config.BOT_NAME || 'Nagatoro',
    buttons,
    ...(midia || obterMidiaMenuAtual()),
    quoted,
    mentions,
    messageParamsJson
  });
}

// 📋 Só 1 botão "VER TUDO" na conversa; o resto abre na folha (igual ao /play).
function messageParamsVerTudo(totalBotoes, tituloLista = '🎶 OPÇÕES DO MENU') {
  const divisores = [];
  for (let i = 1; i < totalBotoes; i++) divisores.push(i);
  divisores.push(999);
  return JSON.stringify({
    bottom_sheet: {
      in_thread_buttons_limit: 1,
      divider_indices: divisores,
      list_title: tituloLista,
      button_title: '📋 VER TUDO'
    }
  });
}

function descricaoComando(command) {
  const mapa = {
    'musica-aleatoria': 'Escolha estilo e cantor sem repetir o que já foi baixado.',
    gerarimagem: 'Cria uma imagem com IA a partir do que você escrever.',
    pixel: 'Mostra o bonequinho pixel seu ou de quem você marcar.',
    play: 'Pesquisar e baixar música ou vídeo.',
    video: 'Pesquisar e baixar vídeo.',
    gtts: 'Transformar texto em áudio.',
    s: 'Criar figurinha.',
    gif: 'Criar/enviar GIF.',
    calc: 'Fazer cálculos.',
    tempo: 'Consultar o clima.',
    noticias: 'Plantão de notícias · categoria ou assunto.',
    plantao: 'Liga/desliga o alerta de notícia urgente.',
    ping: 'Verificar resposta do bot.',
    configurar: 'Abrir configuração do bot.',
    sf: 'Figurinha sem fundo (apaga fundo preto/branco).',
    attp: 'Texto vira figurinha piscando (cores sorteadas).',
    attp2: 'Texto em figurinha arco-íris.',
    attp3: 'Texto em figurinha neon pulsante.',
    attp4: 'Texto em figurinha digitando.',
    attp5: 'Texto em figurinha onda.',
    toimg: 'Figurinha vira imagem.',
    addfigurinha: 'Salvar figurinha com um nome.',
    efeitos: 'Efeitos em foto.',
    logos: 'Criar logo com seu texto.',
    x9: 'Liga/desliga o X9 (mostra o que apagarem).',
    antinsfw: 'Liga/desliga o anti-pornografia.',
    ia: 'Liga/desliga a IA da Nagatoro no chat.',
    level: 'Liga/desliga o sistema de level.',
    reacao: 'Liga/desliga reação automática.',
    saidas: 'Histórico de quem saiu do grupo.',
    limpar: 'Apaga a mensagem marcada.',
    cagueta: 'Avisa quem ganhou/perdeu ADM.',
    dono: 'Contato do dono da bot.',
    chute: 'Chutar alguém (GIF).',
    cutucar: 'Cutucar alguém (ou um aleatório).',
    horario: 'Abrir/fechar o grupo sozinho no horário.',
    crush: '🔮 Jogo de gemas no espaço · solo ou desafio.',
    rankcrush: '🏆 Ranking do Espaço Crush.',
    jogos: 'Menu só com os jogos.',
    jogodavelha: 'Contra alguém ou contra a Nagatoro.',
    abrir: 'Abrir agora · ou .abrir 06:00 todo dia.',
    fechar: 'Fechar agora · ou .fechar 00:00 todo dia.',
    aleatory: 'Número aleatório ou escolher entre opções.',
    broadcast: 'Enviar texto/foto pra todos os grupos.',
    gold: 'Ver seu gold.',
    daily: 'Pegar o prêmio diário.',
    bot: 'Chamar a Nagatoro.',
    ativar: 'Painel de resposta a xingamentos.',
    'configurar-bot': 'Painel de configuração.',
    menumidias: 'Menu de mídias.',
    menugold: 'Menu de economia.',
    menuadm: 'Menu de ADM.',
    menudono: 'Menu do dono.',
    brincadeiras: 'Menu de brincadeiras.',
    belezura: 'Mede o nível de beleza (com GIF) · .belezura [@pessoa]',
    petometro: 'Porcentagem de petismo, de zoeira (com GIF) · .petometro [@pessoa]',
    heterometro: 'Porcentagem fictícia de hétero (GIF) · .heterometro [@pessoa]',
    bafo: 'Mede o nível de bafo (com GIF) · .bafo [@pessoa]',
    radar: 'Radar de solteiros do grupo (com GIF) · .radar',
    patriotometro: 'Mede o nível de patriotismo (com GIF) · .patriotometro [@pessoa]',
    chifrometro: 'Mede o nível de chifre (com GIF) · .chifrometro [@pessoa]',
    gadoalerta: 'Mede o nível de gado (com GIF) · .gadoalerta [@pessoa]',
    qibaixo: 'Avaliação de QI de zoeira (com GIF) · .qibaixo [@pessoa]',
    tomate: 'Tomatada em alguém (com GIF) · .tomate @pessoa',
    'cabaçometro': 'Mede o nível de cabaço (com GIF) · .cabaçometro [@pessoa]',
    zumbido: 'Muriçoca no seu ouvido (com GIF) · .zumbido [@pessoa]',
    comunometro: 'Porcentagem de comunismo, de zoeira (GIF) · .comunometro [@pessoa]',
    saldometro: 'Avaliação humorística de pobreza (GIF) · .saldometro [@pessoa]',
    chadscore: 'Mede o nível de Gigachad (com GIF) · .chadscore [@pessoa]',
    realidade: 'Quanto a realidade destrói os sonhos (GIF) · .realidade [@pessoa]',
    ovada: 'Ovada em alguém (com GIF) · .ovada @pessoa',
    parasita: 'Avaliação humorística de parasita (GIF) · .parasita [@pessoa]',
    spotifyinfo: 'Informações de uma música · .spotifyinfo nome ou link',
    spotifybaixar: 'Baixar música do Spotify · .spotifybaixar link ou nome',
    soundbaixar: 'Baixar do SoundCloud · .soundbaixar link ou nome',
    buscarimagem: 'Pesquisar e enviar imagens · .buscarimagem assunto',
    animebuscar: 'Pesquisar anime (nota, sinopse, trailer) · .animebuscar nome',
    hospedar: 'Hospedar arquivo e gerar link · responda o arquivo com .hospedar',
    alugar: 'No grupo: .alugar 30 · no PV: .alugar 5 30',
    desalugar: 'No grupo ou no PV: .desalugar 5',
    aluguel: 'Ver quantos dias faltam no grupo.',
    gruposalugados: 'Lista dos grupos alugados e vencimentos.',
    modoaluguel: 'Liga/desliga o modo aluguel (1/0).',
    modonatal: 'Clima de Natal nos cards e mensagens (1/0/auto).',
    listagrupos: 'Todos os grupos do bot com número, ID e dias.',
    diasgrupo: 'Acertar prazo · .diasgrupo 5 15 ou 5 23/11',
    alugartodos: 'Dar dias a todos sem aluguel · ex.: .alugartodos 30',
    afk: 'Fica ausente · quem te marcar recebe o aviso · .afk motivo',
    voltei: 'Sai do AFK (ou é só mandar qualquer mensagem).',
    cep: 'Rua, bairro e cidade de um CEP · .cep 14400000',
    ddd: 'Estado e cidades de um DDD · .ddd 16',
    nick: 'Seu nome em 16 estilos de letra · .nick seu nome',
    notas: 'Anotações salvas no grupo.',
    nota: 'Ver uma anotação · .nota titulo',
    versiculo: 'Um versículo da Bíblia.',
    frase: 'Uma frase motivacional.',
    rename: 'Renomear figurinha · marque e use .rename pacote | autor',
    take: 'Põe seu nome como autor da figurinha marcada.',
    videolento: 'Vídeo marcado em câmera lenta.',
    videorapido: 'Vídeo marcado acelerado 2x.',
    videoreverso: 'Vídeo marcado de trás pra frente.',
    ppt: 'Pedra, papel e tesoura contra a Nagatoro (escolhe no botão).',
    cassino: 'Caça-níquel (só diversão).',
    chance: 'Qual a chance de... · .chance de chover',
    sorteionumero: 'Número aleatório · .sorteionumero 1 100',
    anotar: 'Salvar anotação do grupo · .anotar titulo | texto',
    tirarnota: 'Apagar anotação · .tirarnota titulo',
    blockcmd: 'Bloquear comando no grupo · .blockcmd play',
    unblockcmd: 'Liberar comando bloqueado · .unblockcmd play',
    listablock: 'Comandos bloqueados no grupo.',
    antimidia: 'Painel do anti-mídia do grupo.',
    antiimg: 'Liga/desliga: apaga foto de membro.',
    antivideo: 'Liga/desliga: apaga vídeo de membro.',
    antiaudio: 'Liga/desliga: apaga áudio de membro.',
    antisticker: 'Liga/desliga: apaga figurinha de membro.',
    anticontato: 'Liga/desliga: apaga contato compartilhado.',
    antiligar: 'Liga/desliga: recusa ligação pro bot (on/off).',
    idcanal: 'Mostra o ID do canal das mensagens encaminhadas.',
    cometa: 'Jogo de cartas de 2 a 8 pessoas · tudo por botão',
    regrascometa: 'Regras do Cometa.',
    topcometa: 'Ranking de vitórias no Cometa.',
    pescaria: 'Joga a linha e pesca (1 min entre pescas).',
    meuaquario: 'Seus peixes e quanto valem.',
    venderpeixes: 'Vende os peixes e ganha Gold.',
    toppescadores: 'Ranking dos pescadores.',
    rolardado: 'Rola um dado · .rolardado 20 2',
    desfocar: 'Foto marcada embaçada.',
    espelho: 'Foto marcada espelhada.',
    pretobranco: 'Foto marcada em preto e branco.',
    negativo: 'Foto marcada com cores invertidas.',
    realcar: 'Foto marcada com mais cor e contraste.',
    sepia: 'Foto marcada com cara de antiga.',
    girarfoto: 'Gira a foto marcada 90°.',
    preso: 'Coloca a foto marcada atrás das grades.',
    programar: 'Programa mensagem no grupo · .programar texto / 30m',
    programadas: 'Mensagens programadas do grupo.',
    cancelarprog: 'Cancela mensagem programada · .cancelarprog 1',
    addgatilho: 'Resposta automática · .addgatilho palavra | resposta',
    gatilhos: 'Gatilhos do grupo.',
    delgatilho: 'Apaga gatilho · .delgatilho palavra',
    antipix: 'Liga/desliga: apaga cobrança/pagamento.',
    antiproduto: 'Liga/desliga: apaga produto do catálogo.',
    antievento: 'Liga/desliga: apaga convite de evento.'
  };
  return mapa[command] || `Executar ${config.PREFIX}${command}`;
}

async function enviarListaPrincipal(sock, jid, msg) {
  const cats = montarCategorias();
  const sections = [{
    title: 'CATEGORIAS',
    rows: Object.keys(cats).map(nome => linhaLista(`cat:${encodeURIComponent(nome)}`, nome,
      ehCatAdmin(nome) ? 'Somente administradores.' :
      nome === '👑 DONO' ? 'Somente o dono do bot.' : 'Abrir opções relacionadas.'))
  }];

  const extras = [
    botao('BY : DOCTOR VALEYARD', 'zoar_dono'),
    botaoUrl('📢 ENTRAR NO CANAL', obterLinkCanalConfig() || config.CHANNEL_URL || ''),
    botaoUrl('💬 FALAR COM O CRIADOR', linkFalarComCriador() || '')
  ].filter(b => b.buttonParamsJson && !b.buttonParamsJson.includes('"url":""'));

  return enviarListaWhatsApp(sock, jid, {
    text: `〔 📋 PRINCIPAL — ${config.BOT_NAME || 'NAGATORO'} 〕\n\n✦ Escolha o que você quer usar ✦`,
    title: '📋 PRINCIPAL',
    midia: await obterMidiaMenuJornal(sock, jid, msg),
    sections,
    footer: '👑 ᴅᴏᴄᴛᴏʀ ᴠᴀʟᴇʏᴀʀᴅ',
    quoted: msg,
    extraButtons: extras,
    messageParamsJson: messageParamsVerTudo(1 + extras.length)
  });
}

async function enviarListaCategoria(sock, jid, msg, nome) {
  const sub = montarSubcategorias(nome);
  const cats = montarCategorias();
  const comandos = cats[nome] || [];
  const rows = [];

  if (nome === '🛠️ FERRAMENTAS' && sub['⚙️ CONFIGURAÇÕES']) {
    rows.push(linhaLista('sub:configuracoes', '⚙️ CONFIGURAÇÕES', 'Ajustes e configurações do bot.'));
  }

  for (const c of comandos) {
    // CONFIGURAR-BOT agora é o próprio painel acima. Não duplica o
    // mesmo acesso como mais uma linha dentro da categoria.
    if (nome === '🛠️ FERRAMENTAS' && c === 'configurar-bot') continue;
    rows.push(linhaLista(`cmd:${c}`, `${config.PREFIX}${c}`, descricaoComando(c)));
  }

  const sections = [{ title: nome, rows }];
  const extraButtons = [
    botaoUrl('📢 ENTRAR NO CANAL', obterLinkCanalConfig() || config.CHANNEL_URL || ''),
    botaoUrl('💬 FALAR COM O CRIADOR', linkFalarComCriador() || '')
  ].filter(b => b.buttonParamsJson && !b.buttonParamsJson.includes('"url":""'));

  if (nome === '🎮 BRINCADEIRAS' || nome === '🕹️ JOGOS') {
    extraButtons.unshift(botao('🟢 LIGAR BRINCADEIRAS', 'brincadeiras_ligar'));
    extraButtons.splice(1, 0, botao('🔴 DESLIGAR BRINCADEIRAS', 'brincadeiras_desligar'));
  }

  return enviarListaWhatsApp(sock, jid, {
    text: `〔 ${nome} 〕\n\n${nome === '🎮 BRINCADEIRAS' || nome === '🕹️ JOGOS' ? 'Status: ' + require('../brincadeiras-control/brincadeiras-control').status() + '\n\n' : ''}Escolha uma opção:`,
    title: nome,
    sections,
    quoted: msg,
    extraButtons: extraButtons.slice(0, 2)
  });
}

async function enviarListaSubcategoria(sock, jid, msg, titulo, comandos) {
  const rows = comandos.map(c => linhaLista(`cmd:${c}`, `${config.PREFIX}${c}`, descricaoComando(c)));
  return enviarListaWhatsApp(sock, jid, {
    text: `〔 ${titulo} 〕\n\nEscolha uma configuração:`,
    title: titulo,
    sections: [{ title: titulo, rows }],
    quoted: msg,
    extraButtons: [
      botaoUrl('📢 ENTRAR NO CANAL', obterLinkCanalConfig() || config.CHANNEL_URL || ''),
      botaoUrl('💬 FALAR COM O CRIADOR', linkFalarComCriador() || '')
    ].filter(b => b.buttonParamsJson && !b.buttonParamsJson.includes('"url":""'))
  });
}

function comandoPrecisaEntrada(command) {
  const c = command.toLowerCase();
  return new Set([
    'play','musica','dvcl-yt','video','baixarvideo','tiktok','instagram','kwai','pinterest','mediafire','media-fire',
    'gtts','tomp3','artenome','artenomegif','meme','signo','gerarimagem','tempo','celular','wiki','traduzir','tradutor',
    'calc','calculadora','base64','md5','hashmd5','spoiler','encurtar','encurtador','encurtarlink','qrcode','qr','qr-code',
    'roubar','transferir','depositar','sacar','presente','resgatar','token','gastar','warn','unwarn','mute','unmute',
    'autoban','configaniversario','manutencao','broadcast','alugar','add','dvcl-prt','dvcl-ptr','caca','caça',
    'quando','chance','vab','adivinharnmr','configurar-bot','letra','simi','attp','attp2','attp3','attp4','attp5','matar','tapa','beijar','abracar','chute','ban','kick','promover','rebaixar','tirarlista',
    'tomate','ovada','spotifyinfo','spotifybaixar','soundbaixar','buscarimagem','animebuscar',
    'cep','ddd','nick','nota','anotar','tirarnota','blockcmd','unblockcmd',
    'programar','cancelarprog','addgatilho','delgatilho'
  ]).has(c);
}

function textoPrompt(command) {
  const c = command.toLowerCase();
  if (c === 'spotifyinfo') return '🎧 Qual música? Mande o nome ou o link do Spotify.\n\nEx.: *Blinding Lights*';
  if (c === 'spotifybaixar') return '⬇️ Qual música do Spotify você quer baixar?\n\nMande o link ou *artista - música*.';
  if (c === 'soundbaixar') return '☁️ Qual música do SoundCloud? Mande o link ou o nome.';
  if (c === 'buscarimagem') return '🖼️ O que você quer procurar?\n\nEx.: *gato preto*';
  if (c === 'animebuscar') return '🎌 Qual anime você quer pesquisar?\n\nEx.: *jujutsu kaisen*';
  if (['tomate','ovada'].includes(c)) return `👤 Marque ou responda à mensagem de quem vai levar a *${c}*.`;
  if (['matar','tapa','beijar','abracar','chute'].includes(c)) return `👤 Marque ou responda à mensagem da pessoa para usar *${c}*.`;
  if (['ban','kick','promover','rebaixar'].includes(c)) return `👤 Marque a pessoa (@) para usar *${c}*.`;
  if (c === 'tirarlista') return '📵 Envie o número que vai sair da lista negra.';
  if (['play','musica'].includes(c)) return '🎵 Qual música você deseja baixar?\n\nDigite somente o nome da música.';
  if (['video','baixarvideo'].includes(c)) return '🎬 Qual vídeo você deseja baixar?\n\nDigite o nome ou envie o link.';
  if (['tiktok','instagram','kwai','pinterest','mediafire','media-fire'].includes(c)) return `🔗 Envie o link para *${c}*.`;
  if (/^attp\d?$/.test(c)) return '✍️ Manda o texto da figurinha, senpai. Ex.: *Nagatoro*';
  if (c === 'letra') return '🎤 Qual música? Pode escrever do seu jeito.\n\nEx.: *legião urbana tempo perdido*';
  if (c === 'simi') return '🔮 Faz a pergunta pro oráculo, senpai.';
  if (c === 'gerarimagem') return '🎨 O que você quer que eu desenhe?\n\nEx.: *gato astronauta no espaço, estilo anime*';
  if (c === 'configurar-bot') return '⚙️ Envie a configuração que deseja alterar. Ex.: *prefixo !*';
  if (c === 'alugar') return '🏷️ Quantos dias de aluguel para este grupo? Ex.: *30*';
  if (c === 'cep') return '📮 Qual o CEP? Ex.: *14400000*';
  if (c === 'ddd') return '📞 Qual o DDD? Ex.: *16*';
  if (c === 'nick') return '✨ Qual nome você quer estilizar?';
  if (c === 'chance') return '🔮 Chance de quê, senpai? Ex.: *de eu ficar rico*';
  if (c === 'nota') return '📝 Qual anotação? Mande o título (veja todas com *.notas*).';
  if (c === 'anotar') return '📝 Mande assim: *titulo | texto da anotação*';
  if (c === 'tirarnota') return '🗑️ Qual anotação apagar? Mande o título.';
  if (c === 'blockcmd') return '⛔ Qual comando bloquear nesse grupo? Ex.: *play*';
  if (c === 'unblockcmd') return '✅ Qual comando liberar? Ex.: *play*';
  if (c === 'programar') return '⏰ Mande assim: *texto / tempo* (ex.: *Reunião! / 30m*)';
  if (c === 'cancelarprog') return '🗑️ Qual o número da mensagem? (veja em *.programadas*)';
  if (c === 'addgatilho') return '💬 Mande assim: *palavra | resposta*';
  if (c === 'delgatilho') return '🗑️ Qual palavra apagar?';
  return `✍️ Envie agora os dados necessários para *${c}*.`;
}

async function enviarPaginaCategoria(sock, jid, msg, nome, comandos, pagina = 0) {
  return enviarListaCategoria(sock, jid, msg, nome);
}

// 🏠 MENU INICIAL — somente os 4 acessos principais.
// A lógica dos menus internos, categorias e loja permanece intacta.
function botaoMenuInicial(rotulo, id) {
  // Espaçamento fixo para manter o padrão visual das caixinhas mesmo
  // quando o nome do botão possui poucos caracteres.
  const espaco = '\u3000';
  const nomes = {
    principal: '『 ✦ 』 PRINCIPAL 『 ✦ 』',
    lista:     '『 ✦ 』 LISTA 『 ✦ 』',
    canal:     '『 ✦ 』 CANAL 『 ✦ 』',
    criador:   '『 ✦ 』 CRIADOR 『 ✦ 』'
  };
  return botao(nomes[rotulo] || rotulo, id);
}

// MENU DIRETO: UMA mensagem só. O botão "ABRIR MENU" já abre a lista com todas as
// categorias e os comandos de cada uma — tocou no comando, executa. Antes, tocar numa
// categoria mandava OUTRA mensagem com outro botão pra abrir a lista.
// Se a categoria tiver mais comandos que o limite, a última linha "Ver todos" abre
// a lista completa dela. ADMIN e DONO ficam numa área à parte (a permissão é checada).
const MAX_COMANDOS_POR_CATEGORIA = 12;

function montarSecoesDoMenuDireto() {
  const cats = montarCategorias();
  const restritas = Object.keys(CATEGORIAS).filter(n => ehCatAdmin(n) || n === '👑 DONO');
  const sections = [];

  for (const nome of Object.keys(cats)) {
    if (restritas.includes(nome)) continue;
    const comandos = (cats[nome] || []).filter(c => !(nome === '🛠️ FERRAMENTAS' && c === 'configurar-bot'));
    const rows = [];
    if (nome === '🛠️ FERRAMENTAS') {
      rows.push(linhaLista('cmd:configurar-bot', '⚙️ CONFIGURAÇÕES', 'Abrir o painel de configuração do bot.'));
    }
    for (const c of comandos.slice(0, MAX_COMANDOS_POR_CATEGORIA)) {
      rows.push(linhaLista(`cmd:${c}`, `${config.PREFIX}${c}`, descricaoComando(c)));
    }
    if (comandos.length > MAX_COMANDOS_POR_CATEGORIA) {
      rows.push(linhaLista(`cat:${encodeURIComponent(nome)}`, `➕ Ver todos (${comandos.length})`, `Abrir a lista completa de ${nome}`));
    }
    if (rows.length) sections.push({ title: nome, rows });
  }

  const rowsRestritas = restritas.filter(n => cats[n]).map(n =>
    linhaLista(`cat:${encodeURIComponent(n)}`, n, n === '👑 DONO' ? 'Somente o dono do bot.' : 'Somente administradores.'));
  if (rowsRestritas.length) sections.push({ title: '🔒 ÁREAS RESTRITAS', rows: rowsRestritas });

  return sections;
}

async function enviarMenuCategoriasDireto(sock, jid, msg) {
  const canal = obterLinkCanalConfig();
  const linkCriador = linkFalarComCriador();

  const botoes = [botaoLista('📋 ABRIR MENU', montarSecoesDoMenuDireto())];
  botoes.push(botao('BY : DOCTOR VALEYARD', 'zoar_dono'));
  if (canal) botoes.push(botaoUrl('📢 ENTRAR NO CANAL', canal));
  if (linkCriador) botoes.push(botaoUrl('💬 FALAR COM O CRIADOR', linkCriador));

  return enviarNativeFlow(sock, jid, {
    text: `『 ✦ 』 ${config.BOT_NAME || 'Nagatoro'} 『 ✦ 』\n\nToque em *ABRIR MENU* e escolha direto o comando:`,
    footer: '👑 ᴅᴏᴄᴛᴏʀ ᴠᴀʟᴇʏᴀʀᴅ',
    quoted: msg,
    ...(await obterMidiaMenuJornal(sock, jid, msg)),
    buttons: botoes,
    messageParamsJson: messageParamsVerTudo(botoes.length)
  });
}

async function sendMenuBotoes(sock, jid, msg) {
  // As categorias que antes ficavam atrás de PRINCIPAL agora aparecem
  // diretamente no primeiro menu. Os callbacks continuam sendo os mesmos.
  return enviarMenuCategoriasDireto(sock, jid, msg);
}

async function sendMenuLista(sock, jid, msg) {
  return enviarListaPrincipal(sock, jid, msg);
}

async function enviarListaTexto(sock, jid, msg, nome = null) {
  const cats = montarCategorias();
  const blocos = [];
  const entradas = nome && cats[nome] ? [[nome, cats[nome]]] : Object.entries(cats);
  for (const [titulo, lista] of entradas) {
    blocos.push(`╭─❁「 ${titulo} 」\n${lista.map(c => `❀ ${config.PREFIX}${c}`).join('\n')}\n╰─❁`);
  }
  for (let i = 0; i < blocos.join('\n\n').length; i += 6000) {
    const texto = blocos.join('\n\n');
    await sock.sendMessage(jid, { text: texto.slice(i, i + 6000) }, { quoted: i === 0 ? msg : undefined });
  }
  return enviarListaPrincipal(sock, jid, msg);
}

function extrairIdBotaoClicado(msg) {
  // O WhatsApp/Baileys pode entregar a resposta do clique dentro de
  // wrappers (ephemeral, viewOnce, documentWithCaption, etc.).
  // O botão já está correto; aqui apenas normalizamos a mensagem recebida
  // antes de procurar o callback.
  try {
    const raiz = msg?.message;
    if (!raiz) return null;

    const visitados = new Set();
    const fila = [raiz];
    const wrappers = [
      'ephemeralMessage',
      'viewOnceMessage',
      'viewOnceMessageV2',
      'viewOnceMessageV2Extension',
      'documentWithCaptionMessage',
      'editedMessage',
      'deviceSentMessage',
      'associatedChildMessage'
    ];

    while (fila.length) {
      const atual = fila.shift();
      if (!atual || typeof atual !== 'object' || visitados.has(atual)) continue;
      visitados.add(atual);

      const response = atual.interactiveResponseMessage;
      const paramsJson = response?.nativeFlowResponseMessage?.paramsJson;
      if (paramsJson) {
        try {
          const dados = JSON.parse(paramsJson);
          return dados.id || dados.row_id || dados.selectedId || null;
        } catch {}
      }

      // Alguns clientes entregam o nativeFlowResponseMessage diretamente.
      const direto = atual.nativeFlowResponseMessage?.paramsJson;
      if (direto) {
        try {
          const dados = JSON.parse(direto);
          return dados.id || dados.row_id || dados.selectedId || null;
        } catch {}
      }

      // Compatibilidade com botões antigos.
      const legacy = atual.buttonsResponseMessage;
      if (legacy?.selectedButtonId) return legacy.selectedButtonId;

      // ✅ Formato que essa conta/versão do WhatsApp realmente usa para
      // responder botões quick_reply de nativeFlowMessage: chega como
      // templateButtonReplyMessage.selectedId (não como
      // buttonsResponseMessage nem interactiveResponseMessage).
      const template = atual.templateButtonReplyMessage;
      if (template?.selectedId) return template.selectedId;

      // Compatibilidade com listas.
      const list = atual.listResponseMessage?.singleSelectReply;
      if (list?.selectedRowId) return list.selectedRowId;

      for (const nome of wrappers) {
        const interno = atual[nome]?.message;
        if (interno && typeof interno === 'object') fila.push(interno);
      }
    }
  } catch (erro) {
    console.error('⚠️ Não consegui ler a interação do botão:', erro.message);
  }
  return null;
}


// ================================================================
// 🧭 NAVEGAÇÃO DOS MENUS — reutiliza o MESMO native-flow/callback
// ================================================================

async function enviarBotoesNavegacao(sock, jid, {
  text,
  footer,
  buttons,
  quoted,
  mentions
} = {}) {
  return enviarNativeFlow(sock, jid, {
    text: text || `〔 ${config.BOT_NAME || 'NAGATORO'} 〕`,
    footer: footer || config.BOT_NAME || 'Nagatoro',
    buttons: (buttons || []).map(b =>
      typeof b === 'string'
        ? botao(b, b)
        : botao(b.text, b.id)
    ),
    quoted,
    mentions
  });
}

// ================================================================
// 📦 CAIXINHA PADRÃO — visual único pra qualquer mensagem de
// confirmação/aviso do bot: cabeçalho 『 ✦ 』, linhas em citação,
// nome do bot embaixo e (por padrão) botão de entrar no canal.
// Serve pra parar de ter uma moldura ╭━━╮ diferente em cada arquivo.
// ================================================================
function montarMensagemPadrao(titulo, linhas) {
  const corpo = (Array.isArray(linhas) ? linhas : [linhas])
    .filter(Boolean)
    .map(l => `> ${l}`)
    .join('\n');
  const nomeBot = config.BOT_NAME || 'Nagatoro';
  return `『 ✦ 』${titulo}『 ✦ 』\n${corpo}\n\n『 ✦ 』 ${nomeBot} 『 ✦ 』`;
}

async function enviarMensagemPadrao(sock, jid, { titulo, linhas, quoted, mentions, comBotaoCanal = true }) {
  const text = montarMensagemPadrao(titulo, linhas);
  const canal = obterLinkCanalConfig();
  if (comBotaoCanal && canal) {
    return enviarNativeFlow(sock, jid, {
      text,
      footer: config.BOT_NAME || 'Nagatoro',
      quoted,
      mentions,
      buttons: [botaoUrl('📢 ENTRAR NO CANAL', canal)]
    });
  }
  return sock.sendMessage(jid, { text, mentions }, { quoted });
}

function obterLinkCanalConfig() {
  // Não inventa nenhum endereço: aceita somente chaves que já possam
  // existir na configuração/banco do bot.
  const candidatos = [
    config.CHANNEL_URL,
    config.CHANNEL_LINK,
    config.CHANNEL,
    config.CANAL_URL,
    config.CANAL_LINK,
    config.CANAL,
    config.CHANNEL_USERNAME,
    config.CANAL_USERNAME
  ];

  const valor = candidatos.find(v => typeof v === 'string' && v.trim());
  if (!valor) return null;

  const limpo = valor.trim();
  if (/^https?:\/\//i.test(limpo)) return limpo;
  if (/^(whatsapp\.com\/channel\/|wa\.me\/)/i.test(limpo)) {
    return `https://${limpo}`;
  }
  // Username/identificador de canal já configurado.
  if (/^[A-Za-z0-9._-]+$/.test(limpo)) {
    return `https://whatsapp.com/channel/${limpo}`;
  }
  return null;
}

// ================================================================
// 💬 LINK "FALAR COM O CRIADOR" — mensagem pré-definida no wa.me,
// pra quem clicar já cair com o texto pronto no campo de digitação.
// Mudar a mensagem AQUI atualiza em todos os botões do bot de uma vez.
// ================================================================
function linkFalarComCriador() {
  const numero = String(config.OWNER_NUMBER || '').replace(/\D/g, '');
  if (!numero) return null;
  const mensagem = 'Olá, Doctor Valeyard! Tenho interesse no Nagatoro. Pode me passar os planos e valores disponíveis?';
  return `https://wa.me/${numero}?text=${encodeURIComponent(mensagem)}`;
}

async function sendMenuPrincipal(sock, jid, msg) {
  return enviarListaPrincipal(sock, jid, msg);
}

// ================================================================
// 😈 BOTÃO COM O NOME DO DONO — zoeira aleatória ao clicar
// ================================================================
const FRASES_ZOEIRA_DONO = [
  '👀 curioso(a) pra clicar em cima do meu nome, foi?',
  '🙄 clicou achando que ia rolar alguma coisa, né? não rolou.',
  '😹 parabéns, você clicou num botão. sua mãe deve ter orgulho.',
  '🫵 ei, sim, VOCÊ. clicou à toa de novo.',
  '😏 continua clicando que um dia acontece alguma coisa.',
  '🤡 achou que era mágica? é só um botão bobo mesmo.',
  '📌 seu nome já tá na lista de "gente sem o que fazer".',
  '🐌 clicou rápido, mas a decepção chegou mais rápido ainda.',
  '😴 nem eu sei por que você clicou aqui, sinceramente.',
  '🎯 você errou o alvo, isso aqui não faz nada de mais.',
  '🧃 bebe uma água e clica em outra coisa, vai.',
  '🥲 tava esperando algo épico? que triste pra você.',
  '🔁 clica de novo, quem sabe na próxima é diferente (não é).',
  '🫠 mais um clique perdido na história da humanidade.',
  '🍿 só eu sei o quanto isso aqui não leva a lugar nenhum.'
];

function sortearFraseZoeiraDono() {
  return FRASES_ZOEIRA_DONO[Math.floor(Math.random() * FRASES_ZOEIRA_DONO.length)];
}

async function sendZoeiraDono(sock, jid, msg) {
  const autor = msg?.key?.participant || msg?.key?.participantAlt || jid;
  const frase = sortearFraseZoeiraDono();
  return sock.sendMessage(jid, {
    text: `@${String(autor).split('@')[0]} ${frase}`,
    mentions: [autor]
  }, { quoted: msg });
}

async function enviarMenuCategoria(sock, jid, msg, titulo, conteudo, voltarId = 'menu_lista') {
  const linhas = String(conteudo || '').split(/\n/).map(x => x.trim()).filter(Boolean);
  const comandos = linhas.map(x => x.replace(/^.*?\b([a-z0-9_-]+)(?:\s.*)?$/i, '$1')).filter(x => x && /^[a-z0-9_-]+$/i.test(x));
  return enviarListaCategoria(sock, jid, msg, titulo, comandos);
}

async function sendMenuCanal(sock, jid, msg) {
  const link = obterLinkCanalConfig();
  if (!link) return sock.sendMessage(jid, { text: '⚠️ O canal não está configurado.' }, { quoted: msg });
  return enviarNativeFlow(sock, jid, {
    text: `📢 ${config.BOT_NAME || 'BOT'} — CANAL\n\nToque no botão abaixo para abrir diretamente.`,
    footer: config.BOT_NAME || 'Nagatoro',
    quoted: msg,
    ...obterMidiaMenuAtual(),
    buttons: [botaoUrl('📢 ENTRAR NO CANAL', link)]
  });
}

async function sendMenuDonoContato(sock, jid, msg) {
  const link = linkFalarComCriador();
  if (!link) return sock.sendMessage(jid, { text: '⚠️ O número do dono não está configurado.' }, { quoted: msg });
  return enviarNativeFlow(sock, jid, {
    text: `💬 ${config.OWNER_NAME || 'Criador'}\n\nToque no botão abaixo para abrir o PV diretamente.`,
    footer: config.BOT_NAME || 'Nagatoro',
    quoted: msg,
    ...obterMidiaMenuAtual(),
    buttons: [botaoUrl('💬 FALAR COM O CRIADOR', link)]
  });
}


module.exports = {
  sendMenuBotoes,
  extrairIdBotaoClicado,
  enviarNativeFlow,
  enviarListaWhatsApp,
  enviarListaPrincipal,
  enviarListaCategoria,
  enviarListaSubcategoria,
  botaoLista,
  botao,
  botaoUrl,
  enviarBotoesNavegacao,
  sendMenuPrincipal,
  sendMenuLista,
  enviarMenuCategoria,
  sendMenuCanal,
  sendMenuDonoContato,
  enviarListaTexto,
  montarCategorias,
  montarSubcategorias,
  extrairComandosDoBot,
  getInteractivePending,
  setInteractivePending,
  clearInteractivePending,
  textoPrompt,
  comandoPrecisaEntrada,
  sendZoeiraDono,
  montarMensagemPadrao,
  enviarMensagemPadrao,
  obterLinkCanalConfig,
  linkFalarComCriador,
  linhaLista,
  descricaoComando,
  fotoMenuBuffer,
  ehCatAdmin
};
