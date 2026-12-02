/* =================================================
   🎠 NAGATORO — MENU EM CARROSSEL (cards deslizantes)
   📁 Arquivo: menu-carrossel.js

   • $menu manda UMA mensagem com 2 cards lado a lado (leve, não trava celular):
     card MENU (botão ABRIR MENU → início do menu escrito, menu-texto.js)
     e card ZOAÇÃO (botão ME ZOA → a Nagatoro zoa quem tocou).
   • $testecarrossel (só o dono) manda o carrossel em 4 formatos (A, B, C, D).
     O que aparecer no seu WhatsApp, você escolhe com: $testecarrossel usar B
     O formato C já foi testado e vem ligado por padrão.
   • $testecarrossel off → volta pro menu antigo.
================================================= */

const fs = require("fs");
const path = require("path");
const config = require("../../config");
const baileys = require("@whiskeysockets/baileys");
const { generateWAMessageFromContent, prepareWAMessageMedia, generateMessageIDV2, generateMessageID } = baileys;

const ARQ = path.join(__dirname, "../dados/menu-carrossel.json");
// ✅ formato C testado em 18/11/2026 e aparece certinho: vem ligado. "off" volta pro menu antigo.
function lerModo() { let m = "C"; try { m = JSON.parse(fs.readFileSync(ARQ, "utf8")).modo || "C"; } catch {} return m === "off" ? null : m; }
function salvarModo(modo) { try { fs.mkdirSync(path.dirname(ARQ), { recursive: true }); fs.writeFileSync(ARQ, JSON.stringify({ modo })); } catch {} }

// 🗣️ o que a Nagatoro fala em cada card (debochada, mas sem humilhar)
const TEXTOS = {
    "🎵 MÚSICA E DOWNLOADS": ["Música, vídeo, TikTok, Insta… eu baixo tudo, senpai.", "Só não me pede funk de 2012 que eu finjo que não ouvi~"],
    "🎙️ EFEITOS DE VOZ": ["Manda um áudio e eu te transformo em esquilo, robô ou demônio.", "Juro que fica melhor que a sua voz original, hehe~"],
    "🖼️ FIGURINHAS E ARTE": ["Figurinha, logo, texto bonito e arte.", "Pelo menos alguma coisa sua vai ficar bonita hoje~"],
    "🛠️ FERRAMENTAS": ["Calculadora, tradutor, clima, QR code, Wikipédia…", "Tudo que você devia saber fazer sozinho, eu faço por você~"],
    "👤 PERFIL E RANKING": ["Seu perfil, seu nível e quem manda no ranking.", "Spoiler: não é você no topo, senpai~"],
    "💰 ECONOMIA": ["Ouro, check-in diário, trabalho e loja.", "Finalmente um lugar onde você tem algum dinheiro~"],
    "💞 SOCIAL": ["Casal, amizade, família e compatibilidade.", "Vamos ver quem aguenta você de verdade, hehe~"],
    "🕹️ JOGOS": ["Espaço Crush, quiz, forca, velha, duelo…", "Perde pra mim com estilo, pelo menos~"],
    "🎮 BRINCADEIRAS": ["Zoeira, sorteio, roleta e brincadeira de grupo.", "O lugar oficial de quem não tem nada pra fazer~"],
    "💬 FALE COM A GENTE": ["Sugestão, bug, chamado e recado pro criador.", "Reclama à vontade, eu leio… às vezes~"],
};
const RESTRITO = "🔒 ADM · DONO · CONTATO";
const TEXTO_RESTRITO = ["Área de ADM, do dono e o canal com a gente.", "Se você não é ADM, nem adianta tocar, eu confiro~"];

const limpo = (t) => String(t || "").replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{20E3}]/gu, "").replace(/\s+/g, " ").trim();

// 🏷️ título curto de cada card (no estilo dos cards dela: "MÍDIAS.", "RESUMO.")
const TITULOS = {
    "🎵 MÚSICA E DOWNLOADS": "MÚSICA.", "🎙️ EFEITOS DE VOZ": "VOZ.", "🖼️ FIGURINHAS E ARTE": "FIGURINHAS.",
    "🛠️ FERRAMENTAS": "FERRAMENTAS.", "👤 PERFIL E RANKING": "PERFIL.", "💰 ECONOMIA": "ECONOMIA.",
    "💞 SOCIAL": "SOCIAL.", "🕹️ JOGOS": "JOGOS.", "🎮 BRINCADEIRAS": "ZOEIRA.", "💬 FALE COM A GENTE": "CONTATO.",
};
TITULOS[RESTRITO] = "RESTRITO.";
const FAIXAS = {
    "🎵 MÚSICA E DOWNLOADS": "DOWNLOAD LIBERADO • SEM ENROLAR •", "🎙️ EFEITOS DE VOZ": "SUA VOZ, SÓ QUE MELHOR •",
    "🖼️ FIGURINHAS E ARTE": "ARTE NA HORA • SEM DRAMA •", "🛠️ FERRAMENTAS": "EU FAÇO, VOCÊ AGRADECE •",
    "👤 PERFIL E RANKING": "QUEM MANDA AQUI SOU EU •", "💰 ECONOMIA": "OURO NÃO CAI DO CÉU •",
    "💞 SOCIAL": "TUDO ANOTADO • FOFOCA OFICIAL •", "🕹️ JOGOS": "PERDE COM ESTILO •", "🎮 BRINCADEIRAS": "ZONA DE DEBOCHE • NÃO ULTRAPASSE •",
};
FAIXAS[RESTRITO] = "SÓ ADM • ACESSO CONFERIDO •";

// 🖼️ card da categoria — feito com a arte da própria Nagatoro (cards/resumo.png), deitado
// (1280x784) porque o carrossel do WhatsApp corta imagem quadrada em cima e embaixo.
const _cacheImg = new Map();
async function criarCardCategoria(nome, comandos, _fundo, indice, total, legenda) {
    const chave = `${nome}|${comandos.length}|${indice}/${total}|${legenda || ""}`;
    if (_cacheImg.has(chave)) return _cacheImg.get(chave);
    const { createCanvas, loadImage, GlobalFonts } = require("@napi-rs/canvas");
    const F = path.join(__dirname, "../midias/assets/fonts");
    try { GlobalFonts.registerFromPath(path.join(F, "Poppins-Bold.ttf"), "NagaSans"); GlobalFonts.registerFromPath(path.join(F, "Poppins-Medium.ttf"), "NagaSansM"); } catch {}
    const W = 1280, H = 784, c = createCanvas(W, H), g = c.getContext("2d");
    const ROXO = "#9d4dff", LILAS = "#c9a2ff", CLARO = "#efe6ff", APAGADO = "#8a74b3";
    // fundo escuro + grade fininha (igual aos cards dela)
    g.fillStyle = "#0a0612"; g.fillRect(0, 0, W, H);
    g.strokeStyle = "rgba(157,77,255,0.06)"; g.lineWidth = 1;
    for (let x = 0; x < W; x += 40) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
    for (let y = 0; y < H; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    // 💜 a Nagatoro do lado direito (recorte da arte original)
    try {
        const arte = await loadImage(path.join(__dirname, "../midias/cards/resumo.png"));
        const sx = 690, sy = 70, sw = 390, sh = 770, k = H / sh;
        g.drawImage(arte, sx, sy, sw, sh, W - sw * k, 0, sw * k, H);
        const fade = g.createLinearGradient(W - sw * k, 0, W - sw * k + 260, 0);
        fade.addColorStop(0, "rgba(10,6,18,1)"); fade.addColorStop(1, "rgba(10,6,18,0)");
        g.fillStyle = fade; g.fillRect(W - sw * k - 2, 0, 262, H);
    } catch {}
    // cantinhos
    g.strokeStyle = "rgba(157,77,255,0.55)"; g.lineWidth = 2;
    for (const [x, y, dx, dy] of [[24, 24, 1, 1], [W - 24, 24, -1, 1], [24, H - 24, 1, -1], [W - 24, H - 24, -1, -1]]) {
        g.beginPath(); g.moveTo(x, y + dy * 50); g.lineTo(x, y); g.lineTo(x + dx * 50, y); g.stroke();
    }
    // topo
    g.font = "26px NagaSans"; g.textAlign = "left"; g.fillStyle = CLARO;
    g.fillText("BOT ONLINE", 52, 72);
    g.fillStyle = "#3dff7a"; g.beginPath(); g.arc(52 + g.measureText("BOT ONLINE").width + 18, 63, 8, 0, Math.PI * 2); g.fill();
    g.fillStyle = ROXO; [0, 38, 58, 78].forEach((x, i) => g.fillRect(52 + x, 90, i ? 12 : 30, 7));
    g.textAlign = "right"; g.fillStyle = CLARO; g.fillText("DVCL SYSTEM", W - 52, 72);
    g.textAlign = "left"; g.font = "26px NagaSans"; g.fillStyle = LILAS;
    g.fillText(`NAGATORO SAN`, 52, 150);
    const larg1 = g.measureText("NAGATORO SAN").width;
    g.font = "22px NagaSansM"; g.fillStyle = APAGADO;
    g.fillText(`// ${legenda || `MENU ${indice}/${total} · ${comandos.length} COMANDOS`}`, 52 + larg1 + 16, 150);
    // TÍTULO itálico com brilho
    const titulo = TITULOS[nome] || limpo(nome).toUpperCase() + ".";
    let tam = 118; g.font = `${tam}px NagaSans`;
    while (g.measureText(titulo).width > 700 && tam > 60) { tam -= 4; g.font = `${tam}px NagaSans`; }
    g.save(); g.translate(60, 165 + tam * 0.85); g.transform(1, 0, -0.2, 1, 0, 0);
    g.fillStyle = "rgba(157,77,255,0.55)"; g.fillText(titulo, 6, 6);
    g.shadowColor = ROXO; g.shadowBlur = 30; g.fillStyle = CLARO; g.fillText(titulo, 0, 0);
    g.restore();
    // 💬 balão com o deboche dela
    const [fala1, fala2] = (TEXTOS[nome] || TEXTO_RESTRITO).map(limpo);
    const bx = 52, by = 330, bw = 640;
    g.font = "30px NagaSans";
    const quebrar = (t, w, fonte) => { g.font = fonte; const out = []; let l = ""; for (const p of t.split(" ")) { const tt = l ? l + " " + p : p; if (g.measureText(tt).width > w && l) { out.push(l); l = p; } else l = tt; } if (l) out.push(l); return out; };
    const l1 = quebrar(fala1, bw - 60, "28px NagaSans").slice(0, 2), l2 = quebrar(fala2, bw - 60, "26px NagaSansM").slice(0, 2);
    const bh = 40 + (l1.length + l2.length) * 38 + 10;
    g.fillStyle = "rgba(20,10,36,0.92)"; g.fillRect(bx, by, bw, bh);
    g.strokeStyle = ROXO; g.lineWidth = 2; g.strokeRect(bx, by, bw, bh);
    let ty = by + 48;
    g.font = "28px NagaSans"; g.fillStyle = CLARO; for (const l of l1) { g.fillText(l, bx + 28, ty); ty += 38; }
    g.font = "26px NagaSansM"; g.fillStyle = "#b57bff"; for (const l of l2) { g.fillText(l, bx + 28, ty); ty += 38; }
    { const hx = bx + bw - 26, hy = by + bh - 22, r2 = 6; g.fillStyle = ROXO; g.beginPath(); g.moveTo(hx, hy + r2 * 1.6); g.bezierCurveTo(hx - r2 * 2.2, hy, hx - r2, hy - r2 * 1.6, hx, hy - r2 * 0.4); g.bezierCurveTo(hx + r2, hy - r2 * 1.6, hx + r2 * 2.2, hy, hx, hy + r2 * 1.6); g.fill(); }
    // 📋 comandos em 2 colunas, no estilo "> MÚSICA • play"
    const P = config.PREFIX || "$";
    const lista = comandos.slice(0, 6);
    g.font = "26px NagaSansM";
    lista.forEach((cmd, i) => {
        const col = i % 2, lin = Math.floor(i / 2);
        const x = 60 + col * 320, y = by + bh + 50 + lin * 40;
        g.fillStyle = ROXO; g.fillText(">", x, y);
        g.fillStyle = CLARO; let t = P + cmd; while (g.measureText(t).width > 270 && t.length > 4) t = t.slice(0, -2) + "…";
        g.fillText(t, x + 26, y);
    });
    if (comandos.length > 6 && !legenda) { g.fillStyle = APAGADO; g.font = "22px NagaSansM"; g.textAlign = "right"; g.fillText(`+${comandos.length - 6} no ABRIR`, bx + bw, by + bh + 50 + 2 * 40); g.textAlign = "left"; }
    // faixa roxa inclinada (igual a "FOFOCA OFICIAL • TUDO ANOTADO")
    g.save(); g.translate(0, H - 52); g.rotate(-0.03);
    g.fillStyle = "#6a2bd9"; g.fillRect(-40, -30, W + 80, 52);
    g.font = "24px NagaSans"; g.fillStyle = CLARO;
    const faixa = (FAIXAS[nome] || "NAGATORO • MENU •") + " ";
    let fx = -20; const fw = g.measureText(faixa).width; while (fx < W + 40) { g.fillText(faixa, fx, 5); fx += fw; }
    g.restore();
    const buf = c.toBuffer("image/jpeg", 90);
    _cacheImg.set(chave, buf);
    return buf;
}

// 📤 sobe a imagem uma vez e reaproveita por 6h (o menu sai rápido)
const _cacheMidia = new Map();
async function midiaDoCard(sock, buf, chave) {
    const c = _cacheMidia.get(chave);
    if (c && Date.now() - c.em < 6 * 3600000) return c.media;
    const media = await prepareWAMessageMedia({ image: buf }, { upload: sock.waUploadToServer });
    _cacheMidia.set(chave, { media, em: Date.now() });
    return media;
}

const qr = (texto, id) => ({ name: "quick_reply", buttonParamsJson: JSON.stringify({ display_text: texto, id }) });
const url = (texto, link) => ({ name: "cta_url", buttonParamsJson: JSON.stringify({ display_text: texto, url: link, merchant_url: link }) });

/**
 * Envia um carrossel.
 * cards: [{ imagem: Buffer, chave: "id-cache", texto, rodape, botoes: [quick_reply/cta_url] }]
 * modo: A = direto · B = viewOnce · C = direto + nó biz · D = documentWithCaption (o mesmo das listas atuais)
 */
async function enviarCarrossel(sock, jid, { texto, rodape, cards, quoted, modo = "A", contexto = null }) {
    const prontos = await Promise.all(cards.map(async (cd) => ({
        header: { title: "", hasMediaAttachment: true, ...(await midiaDoCard(sock, cd.imagem, cd.chave)) },
        body: { text: cd.texto || "" },
        footer: { text: cd.rodape || "" },
        nativeFlowMessage: { buttons: cd.botoes || [], messageParamsJson: "" },
    })));
    const interactive = {
        body: { text: texto || "" },
        footer: { text: rodape || "" },
        header: { hasMediaAttachment: false },
        carouselMessage: { cards: prontos, messageVersion: 1 },
    };
    // 📢 contexto extra (ex.: "Encaminhada do canal") — opcional
    if (contexto && typeof contexto === "object") interactive.contextInfo = { ...contexto };
    let conteudo = { interactiveMessage: interactive };
    if (modo === "B") conteudo = { viewOnceMessage: { message: { messageContextInfo: { deviceListMetadata: {}, deviceListMetadataVersion: 2 }, interactiveMessage: interactive } } };
    if (modo === "D") conteudo = { documentWithCaptionMessage: { message: { interactiveMessage: interactive } } };
    const userJid = sock.authState?.creds?.me?.id || sock.user?.id;
    const makeId = generateMessageIDV2 || generateMessageID;
    const gerada = generateWAMessageFromContent(jid, conteudo, { logger: sock.logger, userJid, messageId: typeof makeId === "function" ? makeId(userJid) : undefined, timestamp: new Date(), quoted });
    const nos = modo === "C" ? [{ tag: "biz", attrs: {}, content: [{ tag: "interactive", attrs: { type: "native_flow", v: "1" }, content: [{ tag: "native_flow", attrs: { v: "9", name: "mixed" } }] }] }] : [];
    await sock.relayMessage(jid, gerada.message, { messageId: gerada.key.id, additionalNodes: nos });
    return gerada;
}

// 🎠 o $menu agora tem SÓ 2 cards (leve: não trava celular fraco):
//   1) MENU   → botão ABRIR MENU  → abre o INÍCIO (menu-texto.js)
//   2) ZOAÇÃO → botão ME ZOA      → a Nagatoro zoa quem tocou
const MENUS = [
    { chave: "MENU", titulo: "MENU.", id: "mc:HOME", botao: "📋 ABRIR MENU",
      fala: ["Todos os meus comandos, separadinhos por menu.", "Toca em ABRIR MENU e escolhe, eu não mordo… muito~"], faixa: "MENU OFICIAL • TUDO AQUI •" },
    { chave: "ZOA", titulo: "ZOAÇÃO.", id: "mzoa", botao: "😈 ME ZOA",
      fala: ["Esse card não serve pra nada. Só pra eu te zoar.", "Toca no botão se tiver coragem, senpai~"], faixa: "ZONA DE DEBOCHE • NÃO ULTRAPASSE •" },
];
for (const m of MENUS) { TEXTOS[m.chave] = m.fala; TITULOS[m.chave] = m.titulo; FAIXAS[m.chave] = m.faixa; }

async function montarCardsMenu() {
    let total = 0;
    try {
        const T = require("./menu-texto");
        const existentes = new Set(require("../menuBotoes/menuBotoes").extrairComandosDoBot());
        const todos = new Set();
        for (const lista of Object.values(T.SECOES)) for (const [, , cmds, x] of lista) if (!x) cmds.forEach(c => existentes.has(c) && todos.add(c));
        total = todos.size;
    } catch {}
    const destaque = ["play", "s", "tiktok", "cometa", "pescaria", "perfil"];
    const cards = [];
    for (let i = 0; i < MENUS.length; i++) {
        const m = MENUS[i];
        const comandos = m.chave === "MENU" ? destaque : [];
        cards.push({
            imagem: await criarCardCategoria(m.chave, comandos, null, i + 1, MENUS.length, m.chave === "MENU" ? `${total} COMANDOS` : "SÓ ZOEIRA"),
            chave: `menu2|${m.chave}`,
            texto: `*${m.titulo.replace(".", "")}*\n${m.fala[0]}\n_${m.fala[1]}_`,
            rodape: m.chave === "MENU" ? `${total} comandos · ${config.PREFIX || "$"}menu` : "só zoeira, hehe~",
            botoes: [qr(m.botao, m.id)],
        });
    }
    return cards;
}

const ABERTURAS = [
    "Arrasta pro lado, senpai~ um card é o menu, o outro é só pra eu te zoar.",
    "Olha só quem lembrou que eu existo~ toca em ABRIR MENU.",
    "Menu fresquinho pra você, senpai. Tenta não se perder, tá? Hehe~",
    "Vai, toca em ABRIR MENU. Ou no outro card, se for corajoso(a)~",
];

/** $menu em carrossel. Retorna false se o carrossel não estiver ativado (aí vai o INÍCIO escrito). */
async function enviarMenuCarrossel(sock, jid, msg) {
    const modo = lerModo();
    if (!modo) return false;
    try {
        const cards = await montarCardsMenu();
        await enviarCarrossel(sock, jid, {
            texto: `〔 ${config.BOT_NAME || "Nagatoro"} 〕\n${ABERTURAS[Math.floor(Math.random() * ABERTURAS.length)]}`,
            rodape: "👑 ᴅᴏᴄᴛᴏʀ ᴠᴀʟᴇʏᴀʀᴅ",
            cards, modo,
            // 📢 sai "encaminhada do canal" e respondendo a fotinho do bot
            quoted: (await canalFotoMarcada(msg)) || msg,
            contexto: canalContexto(),
        });
        return true;
    } catch (e) {
        console.error("⚠️ menu carrossel falhou (vai o menu escrito):", e?.message || e);
        return false;
    }
}

function canalContexto(m) { try { return require("../canal/canal").contexto(m); } catch { return null; } }
async function canalFotoMarcada(m) { try { return await require("../canal/canal").fotoMarcada(`📋 ${config.BOT_NAME || "Nagatoro"} • MENU`, m); } catch { return null; } }

// 😈 botão ME ZOA do 2º card — zoa leve, sem humilhar ninguém
const ZOEIRAS = [
    "@{u} tocou no botão de zoação de propósito. Isso já diz muito sobre você, senpai~",
    "@{u}, eu ia te zoar, mas a sua vontade de ser zoado(a) já é engraçada o suficiente. Hehe~",
    "Parabéns, @{u}! Você achou o botão mais inútil do bot. Igual você no grupo~ brincadeira… ou não 😏",
    "@{u}, se esforçar desse jeito pra receber atenção? Tá carente, senpai? Hehe~",
    "@{u} apertou ME ZOA. Pronto: você foi zoado(a). Satisfeito(a)? Volta pro menu, vai~",
    "Alô, @{u}? Aqui é a central de zoação. Seu pedido foi aceito: você é muito previsível, hehe~",
    "@{u}, eu te zoaria, mas o grupo já faz isso por mim todo dia~ 😏",
    "Olha o @{u} procurando sarna pra se coçar. Achou! Hehe~",
    "@{u}, até o meu botão de zoação tem mais utilidade que o seu último áudio no grupo~",
    "Te dei um card inteiro só pra isso, @{u}. Aproveita que hoje eu tô boazinha~",
];
async function zoar(sock, msg) {
    const jid = msg.key.remoteJid;
    const autor = msg.key.participant || msg.key.participantAlt || jid;
    const u = String(autor).split("@")[0].split(":")[0];
    const frase = ZOEIRAS[Math.floor(Math.random() * ZOEIRAS.length)].replace("{u}", u);
    try {
        const { enviarNativeFlow } = require("../menuBotoes/menuBotoes");
        await enviarNativeFlow(sock, jid, {
            text: `😈 ${frase}`, footer: `💜 ${config.BOT_NAME || "Nagatoro"}`, quoted: msg, mentions: [autor],
            buttons: [qr("😈 ME ZOA DE NOVO", "mzoa"), qr("📋 ABRIR MENU", "mc:HOME")]
        });
    } catch {
        await sock.sendMessage(jid, { text: `😈 ${frase}`, mentions: [autor] }, { quoted: msg });
    }
    return true;
}

/** $testecarrossel — só o dono */
async function cmdTesteCarrossel(sock, msg, args = []) {
    const jid = msg.key.remoteJid;
    let dono = !!msg.key.fromMe;
    try { dono = dono || require("../configurar-bot/configurar-bot").donoDeVerdade(msg); } catch {}
    if (!dono) return sock.sendMessage(jid, { text: `🙄 Teste de carrossel é coisa do meu criador, senpai. Vai brincar no ${config.PREFIX}menu~` }, { quoted: msg });
    const sub = String(args[0] || "").toLowerCase();
    if (sub === "usar") {
        const m = String(args[1] || "").toUpperCase();
        if (!["A", "B", "C", "D"].includes(m)) return sock.sendMessage(jid, { text: `Use: ${config.PREFIX}testecarrossel usar A (ou B, C, D)` }, { quoted: msg });
        salvarModo(m);
        return sock.sendMessage(jid, { text: `✅ Pronto, Doctor Valeyard-senpai~ o *${config.PREFIX}menu* agora sai em carrossel no formato *${m}*.` }, { quoted: msg });
    }
    if (sub === "off") { salvarModo("off"); return sock.sendMessage(jid, { text: `↩️ Carrossel desligado. O ${config.PREFIX}menu voltou pro formato antigo.` }, { quoted: msg }); }
    const cards = await montarCardsMenu();
    await sock.sendMessage(jid, { text: `🎠 Vou mandar o carrossel em 4 formatos: *A, B, C e D*.\nO que aparecer com os cards deslizando, me fala: *${config.PREFIX}testecarrossel usar LETRA*` }, { quoted: msg });
    for (const modo of ["A", "B", "C", "D"]) {
        try {
            await enviarCarrossel(sock, jid, { texto: `🎠 *FORMATO ${modo}*`, rodape: `teste ${modo}`, cards, modo });
        } catch (e) {
            await sock.sendMessage(jid, { text: `❌ Formato ${modo} deu erro: ${e?.message || e}` }).catch(() => {});
        }
        await new Promise(r => setTimeout(r, 1500));
    }
    return sock.sendMessage(jid, { text: `Modo atual do ${config.PREFIX}menu: *${lerModo() || "antigo (lista)"}*` });
}

module.exports = { enviarCarrossel, enviarMenuCarrossel, cmdTesteCarrossel, criarCardCategoria, zoar, qr, url };
