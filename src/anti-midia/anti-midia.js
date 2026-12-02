/* =================================================
   🚫 NAGATORO — ANTI-MÍDIA POR TIPO
   📁 Arquivo: src/anti-midia/anti-midia.js

   Liga/desliga em cada grupo (só ADM):
   <prefixo>antiimg on/off      → apaga FOTO de membro
   <prefixo>antivideo on/off    → apaga VÍDEO (e GIF)
   <prefixo>antiaudio on/off    → apaga ÁUDIO e mensagem de voz
   <prefixo>antisticker on/off  → apaga FIGURINHA
   <prefixo>anticontato on/off  → apaga CONTATO compartilhado
   <prefixo>antipix on/off      → apaga pedido de pagamento/cobrança
   <prefixo>antiproduto on/off  → apaga produto e pedido do catálogo
   <prefixo>antievento on/off   → apaga convite de evento
   <prefixo>antimidia           → mostra o que está ligado no grupo

   ADM e dono podem mandar tudo. O bot precisa ser ADM pra apagar.
   Tudo vem DESLIGADO. (antidoc, antiloc e antinota já existiam no bot.)
================================================= */

const config = require("../../config");
const U = require("../comandos-base/comandos-base");

const ARQ = "anti-midia";
const TIPOS = {
    antiimg: { nome: "FOTO", emoji: "🖼️" },
    antivideo: { nome: "VÍDEO", emoji: "🎬" },
    antiaudio: { nome: "ÁUDIO", emoji: "🎙️" },
    antisticker: { nome: "FIGURINHA", emoji: "🎴" },
    anticontato: { nome: "CONTATO", emoji: "📇" },
    antipix: { nome: "COBRANÇA/PIX", emoji: "💸" },
    antiproduto: { nome: "PRODUTO/CATÁLOGO", emoji: "🛍️" },
    antievento: { nome: "EVENTO", emoji: "📅" }
};
const avisos = new Map();

function desembrulhar(m, n = 0) {
    if (!m || n > 5) return m || {};
    const dentro = m.ephemeralMessage?.message || m.viewOnceMessage?.message || m.viewOnceMessageV2?.message ||
        m.viewOnceMessageV2Extension?.message || m.documentWithCaptionMessage?.message;
    return dentro ? desembrulhar(dentro, n + 1) : m;
}

function tipoDaMensagem(msg) {
    const m = desembrulhar(msg.message);
    if (m.imageMessage) return "antiimg";
    if (m.videoMessage || m.ptvMessage) return "antivideo";
    if (m.audioMessage) return "antiaudio";
    if (m.stickerMessage || m.lottieStickerMessage) return "antisticker";
    if (m.contactMessage || m.contactsArrayMessage) return "anticontato";
    if (m.requestPaymentMessage || m.sendPaymentMessage || m.paymentInviteMessage || m.invoiceMessage) return "antipix";
    if (m.productMessage || m.orderMessage) return "antiproduto";
    if (m.eventMessage) return "antievento";
    return null;
}

async function cmdAntiMidia(sock, msg, command, args) {
    if (!U.soGrupo(sock, msg)) return;
    const from = msg.key.remoteJid;
    const db = U.ler(ARQ);
    const grupo = db[from] || {};

    if (!TIPOS[command]) { // .antimidia → painel
        const linhas = Object.entries(TIPOS).map(([k, t]) => `${grupo[k] ? "🟢" : "🔴"} ${t.emoji} ${t.nome}  →  ${config.PREFIX}${k} on/off`);
        return U.responder(sock, msg, `🚫 *ANTI-MÍDIA DO GRUPO*\n\n${linhas.join("\n")}`);
    }
    if (!(await U.soAdm(sock, msg))) return;
    grupo[command] = U.lerChave(args, !!grupo[command]);
    db[from] = grupo;
    U.salvar(ARQ, db);
    const t = TIPOS[command];
    let txt = grupo[command]
        ? `🟢 *ANTI-${t.nome} LIGADO*\n\n${t.emoji} Se membro mandar ${t.nome.toLowerCase()}, eu apago na hora.\nADM continua podendo mandar.`
        : `🔴 *ANTI-${t.nome} DESLIGADO*\n\n${t.emoji} Pode mandar ${t.nome.toLowerCase()} de novo.`;
    if (grupo[command] && !(await U.botEhAdm(sock, from))) txt += "\n\n⚠️ Mas eu preciso ser *ADM* pra conseguir apagar!";
    return U.responder(sock, msg, txt);
}

// Roda em toda mensagem de grupo. true = apagou (não processa mais nada dela).
async function processar(sock, msg) {
    const from = msg.key.remoteJid;
    if (!String(from).endsWith("@g.us") || msg.key.fromMe) return false;
    const grupo = U.ler(ARQ)[from];
    if (!grupo) return false;
    const tipo = tipoDaMensagem(msg);
    if (!tipo || !grupo[tipo]) return false;
    if (await U.ehAdm(sock, msg)) return false;

    const autor = U.autorDe(msg);
    if (!(await U.botEhAdm(sock, from))) {
        const k = `${from}|semadm`;
        if (Date.now() - (avisos.get(k) || 0) > 3600000) {
            avisos.set(k, Date.now());
            await U.responder(sock, msg, `⚠️ O anti-${TIPOS[tipo].nome.toLowerCase()} tá ligado, mas eu não sou ADM, então não consigo apagar.`).catch(() => {});
        }
        return false;
    }
    try { await sock.sendMessage(from, { delete: msg.key }); } catch (e) { console.error("anti-midia apagar:", e?.message || e); return false; }

    const k = `${from}|${U.num(autor)}`;
    if (Date.now() - (avisos.get(k) || 0) > 30000) { // não fica floodando aviso
        avisos.set(k, Date.now());
        await sock.sendMessage(from, {
            text: `${TIPOS[tipo].emoji} @${U.num(autor)}, ${TIPOS[tipo].nome.toLowerCase()} não pode nesse grupo. Apaguei, hehe~\n\n🧣 ${config.BOT_NAME}`,
            mentions: [autor]
        }).catch(() => {});
    }
    return true;
}

module.exports = { cmdAntiMidia, processar, TIPOS };
