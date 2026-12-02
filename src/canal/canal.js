/* =================================================
   📢 NAGATORO — MENSAGEM "ENCAMINHADA DO CANAL" + FOTO MARCADA
   📁 Arquivo: src/canal/canal.js

   • contexto(mentions)  → contextInfo que faz a mensagem sair como
                           "Encaminhada" do canal, com o link "Ver canal"
   • fotoMarcada()       → mensagem falsa com a fotinho do bot, usada no
                           "quoted" (a mensagem sai respondendo essa foto)
   • <prefixo>idcanal [link] → (dono) mostra o ID e o nome do canal

   O canal vem do config.js:
     CANAL_LINK → link do canal (o bot descobre o ID sozinho)
     CANAL_ID   → se quiser, cole o ID direto (120363...@newsletter)
     CANAL_NOME → nome que aparece (vazio = usa o nome do próprio canal)
   Sem canal configurado (ou se não achar o ID), as mensagens saem normais.
================================================= */

const fs = require("fs");
const path = require("path");
const config = require("../../config");
const U = require("../comandos-base/comandos-base");

const ARQ = "canal";
let sockAtual = null;
let buscando = null;
let ultimaTentativa = 0;
let miniatura = null;

function codigoDoLink(link) {
    const m = String(link || "").match(/whatsapp\.com\/channel\/([A-Za-z0-9_-]+)/i);
    return m ? m[1] : (/^[A-Za-z0-9_-]{15,}$/.test(String(link || "").trim()) ? String(link).trim() : "");
}

function salvo() { return U.ler(ARQ, {}); }

function dadosCanal() {
    const s = salvo();
    const link = config.CANAL_LINK || config.CHANNEL_URL || "";
    const id = String(config.CANAL_ID || "").trim() || (s.link === link ? s.id : "");
    const nome = String(config.CANAL_NOME || "").trim() || s.nome || `${config.BOT_NAME || "Nagatoro"} • Canal`;
    return { id: /@newsletter$/.test(id) ? id : "", nome, link };
}

// 🔎 pergunta pro WhatsApp o ID do canal a partir do link
async function descobrir(sock, link) {
    const codigo = codigoDoLink(link);
    if (!sock || !codigo || typeof sock.newsletterMetadata !== "function") return null;
    const r = await sock.newsletterMetadata("invite", codigo);
    const id = r?.id || r?.jid;
    if (!id) return null;
    const nome = r?.name || r?.thread_metadata?.name?.text || r?.threadMetadata?.name?.text || "";
    return { id: String(id).includes("@") ? String(id) : `${id}@newsletter`, nome };
}

function buscarEmSegundoPlano() {
    const { id, link } = dadosCanal();
    // com o ID já no config, ainda busca uma vez pra pegar o NOME certinho do canal
    const temNome = String(config.CANAL_NOME || "").trim() || salvo().nome;
    if ((id && temNome) || !link || !sockAtual || buscando) return;
    if (Date.now() - ultimaTentativa < 10 * 60 * 1000) return; // tenta de novo só a cada 10 min
    ultimaTentativa = Date.now();
    buscando = descobrir(sockAtual, link)
        .then(r => { if (r) { U.salvar(ARQ, { id: r.id, nome: r.nome, link }); console.log(`📢 Canal encontrado: ${r.nome || ""} (${r.id})`); } })
        .catch(e => console.error("📢 não achei o ID do canal:", e?.message || e))
        .finally(() => { buscando = null; });
}

// Chamado quando o bot conecta
function instalar(sock) {
    sockAtual = sock;
    ultimaTentativa = 0;
    setTimeout(buscarEmSegundoPlano, 8000).unref?.();
}

/** contextInfo de "Encaminhada do canal" (vazio se não tiver canal) */
function contexto(mentions) {
    const ctx = {};
    if (Array.isArray(mentions) && mentions.length) ctx.mentionedJid = mentions;
    const { id, nome } = dadosCanal();
    if (!id || !(String(config.CANAL_NOME || "").trim() || salvo().nome)) buscarEmSegundoPlano();
    if (!id) return ctx;
    return {
        ...ctx,
        isForwarded: true,
        forwardingScore: 1,
        forwardedNewsletterMessageInfo: { newsletterJid: id, newsletterName: nome, serverMessageId: -1 }
    };
}

// 🖼️ miniatura pequena (o WhatsApp só mostra se for JPEG pequeno)
async function gerarMiniatura() {
    if (miniatura) return miniatura;
    let origem = config.BOT_PHOTO || "./src/midias/imagens/menu.png";
    let buffer = null;
    try {
        if (/^https?:\/\//i.test(origem)) {
            const r = await fetch(origem);
            buffer = Buffer.from(await r.arrayBuffer());
        } else {
            const caminho = path.isAbsolute(origem) ? origem : path.join(__dirname, "../..", origem);
            if (fs.existsSync(caminho)) buffer = fs.readFileSync(caminho);
        }
    } catch {}
    if (!buffer) return null;
    try {
        const { createCanvas, loadImage } = require("@napi-rs/canvas");
        const img = await loadImage(buffer);
        const lado = 300;
        const c = createCanvas(lado, lado);
        const g = c.getContext("2d");
        // corta no meio, quadradinho
        const menor = Math.min(img.width, img.height);
        g.drawImage(img, (img.width - menor) / 2, (img.height - menor) / 2, menor, menor, 0, 0, lado, lado);
        miniatura = c.toBuffer("image/jpeg", 70);
    } catch {
        // sem canvas: tenta o ffmpeg (o mesmo dos efeitos de voz)
        miniatura = await miniaturaFfmpeg(buffer);
        if (!miniatura && buffer.length < 60 * 1024) miniatura = buffer;
    }
    return miniatura;
}

function miniaturaFfmpeg(buffer) {
    return new Promise(ok => {
        try {
            const os = require("os");
            const { execFile } = require("child_process");
            const ent = path.join(os.tmpdir(), `nag_thumb_${process.pid}_in`);
            const sai = path.join(os.tmpdir(), `nag_thumb_${process.pid}.jpg`);
            fs.writeFileSync(ent, buffer);
            execFile("ffmpeg", ["-y", "-i", ent, "-frames:v", "1", "-vf", "scale=300:300:force_original_aspect_ratio=increase,crop=300:300", "-q:v", "5", sai], { timeout: 20000 }, (e) => {
                let r = null;
                try { if (!e) r = fs.readFileSync(sai); } catch {}
                for (const f of [ent, sai]) { try { fs.unlinkSync(f); } catch {} }
                ok(r);
            });
        } catch { ok(null); }
    });
}

// o que a pessoa digitou (ou o texto do botão que ela tocou)
function textoDaPessoa(msg) {
    const m = msg?.message || {};
    const t = m.conversation || m.extendedTextMessage?.text || m.imageMessage?.caption || m.videoMessage?.caption ||
        m.buttonsResponseMessage?.selectedDisplayText || m.templateButtonReplyMessage?.selectedDisplayText ||
        m.listResponseMessage?.title || "";
    if (t) return String(t).trim().slice(0, 120);
    try {
        const p = JSON.parse(m.interactiveResponseMessage?.nativeFlowResponseMessage?.paramsJson || "{}");
        return String(p.display_text || p.title || "").slice(0, 120);
    } catch { return ""; }
}

/**
 * mensagem falsa pra usar em { quoted }:
 * aparece o NOME de quem pediu, a fotinho do bot e, embaixo, o comando que a pessoa mandou.
 * (sem msg → aparece como "WhatsApp" com a legenda)
 */
async function fotoMarcada(legenda, msg) {
    try {
        const thumb = await gerarMiniatura();
        if (!thumb) return null;
        const comando = msg ? textoDaPessoa(msg) : "";
        const texto = comando || legenda || `💜 ${config.BOT_NAME || "Nagatoro"} • MENU`;
        const chat = msg?.key?.remoteJid;
        const pessoa = msg?.key?.participant || msg?.key?.participantAlt || (chat && !String(chat).endsWith("@g.us") ? chat : null);
        const key = pessoa
            ? { fromMe: false, participant: pessoa, remoteJid: chat, id: `NAGATORO${Date.now()}` }
            : { fromMe: false, participant: "0@s.whatsapp.net", remoteJid: "status@broadcast", id: "NAGATORO-MENU" };
        return { key, message: { imageMessage: { caption: texto, jpegThumbnail: thumb, mimetype: "image/jpeg" } } };
    } catch { return null; }
}

/** $idcanal [link] — só o dono */
async function cmdIdCanal(sock, msg, args) {
    if (!U.soDono(sock, msg)) return;
    const link = (args || []).join(" ").trim() || config.CANAL_LINK || config.CHANNEL_URL || "";
    if (!codigoDoLink(link)) return U.responder(sock, msg, `📢 Manda o link do canal:\n*${config.PREFIX}idcanal https://whatsapp.com/channel/...*`);
    try {
        const r = await descobrir(sock, link);
        if (!r) return U.responder(sock, msg, "❌ O WhatsApp não devolveu o ID desse canal. Confere o link.");
        U.salvar(ARQ, { id: r.id, nome: r.nome, link });
        return U.responder(sock, msg,
            `📢 *CANAL ENCONTRADO*\n\n📛 Nome: ${r.nome || "-"}\n🆔 ID: ${r.id}\n\n✅ Já salvei: menus e play saem como "encaminhada" desse canal.\n(Se quiser fixo, cole no config.js: CANAL_ID: "${r.id}")`);
    } catch (e) {
        return U.responder(sock, msg, `❌ Não consegui consultar o canal agora: ${e?.message || e}`);
    }
}

module.exports = { instalar, contexto, fotoMarcada, cmdIdCanal, dadosCanal };
