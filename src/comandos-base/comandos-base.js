/* =================================================
   🧩 NAGATORO — BASE DOS COMANDOS (funções de apoio)
   📁 Arquivo: src/comandos-base/comandos-base.js
   Usado pelo afk, cep, ppt, anotar, blockcmd, anti-mídia etc.
   Os dados ficam em database/comandos/<nome>.json (já está no .gitignore).
================================================= */

const fs = require("fs");
const path = require("path");
const config = require("../../config");

const PASTA_DB = path.join(__dirname, "../../database/comandos");

function num(jid) {
    return String(jid || "").split("@")[0].split(":")[0];
}

// Quem mandou a mensagem (no grupo vem em participant; no PV é o próprio chat)
function autorDe(msg) {
    return msg.key.participant || msg.key.participantAlt || msg.key.remoteJid;
}

// Todos os "jeitos" de identificar a pessoa (número e LID), pra comparar sem errar
function idsDe(msg) {
    return [msg.key.participant, msg.key.participantAlt, msg.key.remoteJidAlt,
        String(msg.key.remoteJid || "").endsWith("@g.us") ? null : msg.key.remoteJid]
        .filter(Boolean).map(num);
}

function ehDonoMsg(msg) {
    try {
        if (msg.key.fromMe) return true;
        const { ehDono } = require("../utils-validacao/utils-validacao");
        // o ID do grupo não entra na conta (só quem mandou)
        const ehGrupo = String(msg.key.remoteJid || "").endsWith("@g.us");
        return ehDono([msg.key.participant, msg.key.participantAlt, ehGrupo ? null : msg.key.remoteJid], config.OWNER_NUMBER);
    } catch { return false; }
}

async function ehAdm(sock, msg) {
    if (ehDonoMsg(msg)) return true;
    const from = msg.key.remoteJid;
    if (!String(from).endsWith("@g.us")) return false;
    try {
        const { isAdmin } = require("../grupo/grupo");
        return !!(await isAdmin(sock, from, autorDe(msg)));
    } catch { return false; }
}

async function botEhAdm(sock, from) {
    try {
        const { isBotAdmin } = require("../grupo/grupo");
        return !!(await isBotAdmin(sock, from));
    } catch { return false; }
}

function ler(nome, padrao = {}) {
    try {
        const arq = path.join(PASTA_DB, `${nome}.json`);
        if (!fs.existsSync(arq)) return padrao;
        const txt = fs.readFileSync(arq, "utf8").trim();
        return txt ? JSON.parse(txt) : padrao;
    } catch { return padrao; }
}

function salvar(nome, dados) {
    try {
        fs.mkdirSync(PASTA_DB, { recursive: true });
        const arq = path.join(PASTA_DB, `${nome}.json`);
        fs.writeFileSync(arq + ".tmp", JSON.stringify(dados, null, 2));
        fs.renameSync(arq + ".tmp", arq);
    } catch (e) { console.error(`comandos-base: não salvei ${nome}:`, e?.message || e); }
}

function rodape() {
    return `\n\n🧣 ${config.BOT_NAME}`;
}

function responder(sock, msg, texto, extra = {}) {
    return sock.sendMessage(msg.key.remoteJid, { text: texto + rodape(), ...extra }, { quoted: msg });
}

// Resposta com botões (quick_reply). Se o botão falhar, manda só o texto.
// botoes: [["🎣 PESCAR DE NOVO", "cmd:pescaria"], ...]
async function responderBotoes(sock, msg, texto, botoes, extra = {}) {
    try {
        const { enviarNativeFlow } = require("../menuBotoes/menuBotoes");
        await enviarNativeFlow(sock, msg.key.remoteJid, {
            text: texto,
            footer: `🧣 ${config.BOT_NAME}`,
            quoted: msg,
            mentions: extra.mentions,
            buttons: botoes.map(([t, id]) => ({ name: "quick_reply", buttonParamsJson: JSON.stringify({ display_text: t, id }) }))
        });
    } catch (e) {
        console.error("botões falharam, mandando texto:", e?.message || e);
        return responder(sock, msg, texto, extra);
    }
}

function soGrupo(sock, msg) {
    if (String(msg.key.remoteJid).endsWith("@g.us")) return true;
    responder(sock, msg, "👥 Esse comando só funciona em grupo, senpai.").catch(() => {});
    return false;
}

async function soAdm(sock, msg) {
    if (await ehAdm(sock, msg)) return true;
    const a = autorDe(msg);
    await responder(sock, msg, `🚫 @${num(a)}, só administrador pode usar isso. Hehe~`, { mentions: [a] }).catch(() => {});
    return false;
}

function soDono(sock, msg) {
    if (ehDonoMsg(msg)) return true;
    responder(sock, msg, "👑 Só o meu dono pode usar esse comando.").catch(() => {});
    return false;
}

// Liga/desliga por texto: on/off, 1/0, ligar/desligar. Sem nada = inverte.
function lerChave(args, atual) {
    const a = String((args || [])[0] || "").toLowerCase();
    if (["1", "on", "ligar", "ativar", "sim"].includes(a)) return true;
    if (["0", "off", "desligar", "desativar", "nao", "não"].includes(a)) return false;
    return !atual;
}

function textoDe(msg) {
    const m = msg.message || {};
    return m.conversation || m.extendedTextMessage?.text || m.imageMessage?.caption ||
        m.videoMessage?.caption || m.documentMessage?.caption || "";
}

module.exports = { num, autorDe, idsDe, ehDonoMsg, ehAdm, botEhAdm, ler, salvar, rodape, responder, responderBotoes, soGrupo, soAdm, soDono, lerChave, textoDe };
