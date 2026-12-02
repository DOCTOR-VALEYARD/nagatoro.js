/* =================================================
   ⏰ NAGATORO — MENSAGEM PROGRAMADA (só ADM)
   📁 Arquivo: src/programar/programar.js

   <prefixo>programar texto / 30m   → manda o texto no grupo daqui a 30 minutos
        tempos: 30s · 10m · 2h · 1d  (até 7 dias)
   <prefixo>programadas             → lista as mensagens que vão sair
   <prefixo>cancelarprog 2          → cancela a nº 2 da lista

   Fica salvo: se o bot reiniciar, a mensagem continua marcada.
   Máximo 10 por grupo.
================================================= */

const config = require("../../config");
const U = require("../comandos-base/comandos-base");

const ARQ = "programadas";
const MAX = 10;
const timers = new Map();
let sockAtual = null;

function lerTempo(t) {
    const m = String(t || "").trim().toLowerCase().match(/^(\d+)\s*(s|seg|m|min|h|d)$/);
    if (!m) return 0;
    const n = parseInt(m[1], 10);
    const mult = { s: 1e3, seg: 1e3, m: 6e4, min: 6e4, h: 36e5, d: 864e5 }[m[2]];
    return n * mult;
}

function hora(ms) {
    return new Date(ms).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

function agendar(item) {
    clearTimeout(timers.get(item.id));
    const espera = Math.max(1000, item.quando - Date.now());
    // setTimeout não aceita mais de ~24 dias, mas o limite aqui é 7 dias
    timers.set(item.id, setTimeout(() => disparar(item.id).catch(() => {}), espera));
}

async function disparar(id) {
    const db = U.ler(ARQ);
    for (const [grupo, lista] of Object.entries(db)) {
        const i = (lista || []).findIndex(x => x.id === id);
        if (i < 0) continue;
        const item = lista[i];
        lista.splice(i, 1);
        if (!lista.length) delete db[grupo];
        U.salvar(ARQ, db);
        timers.delete(id);
        if (!sockAtual) return;
        let mentions = [];
        try { mentions = (await sockAtual.groupMetadata(grupo)).participants.map(p => p.id); } catch {}
        await sockAtual.sendMessage(grupo, { text: `⏰ *MENSAGEM PROGRAMADA*\n\n${item.texto}\n\n🧣 ${config.BOT_NAME}`, mentions }).catch(e => console.error("programar:", e?.message || e));
        return;
    }
}

// Chamado quando o bot conecta: guarda o sock e remarca o que ficou salvo
function instalar(sock) {
    sockAtual = sock;
    const db = U.ler(ARQ);
    for (const lista of Object.values(db)) for (const item of lista || []) agendar(item);
}

async function cmdProgramar(sock, msg, args) {
    if (!U.soGrupo(sock, msg) || !(await U.soAdm(sock, msg))) return;
    sockAtual = sockAtual || sock;
    const bruto = (args || []).join(" ");
    const corte = bruto.lastIndexOf("/");
    const texto = corte >= 0 ? bruto.slice(0, corte).trim() : "";
    const ms = corte >= 0 ? lerTempo(bruto.slice(corte + 1)) : 0;
    if (!texto || !ms) {
        return U.responder(sock, msg, `⏰ Use assim:\n*${config.PREFIX}programar texto / tempo*\n\nEx.: ${config.PREFIX}programar Reunião começando! / 30m\nTempos: 30s · 10m · 2h · 1d`);
    }
    if (ms < 10000 || ms > 7 * 864e5) return U.responder(sock, msg, "⏰ O tempo tem que ser entre 10 segundos e 7 dias.");
    const from = msg.key.remoteJid;
    const db = U.ler(ARQ);
    db[from] = db[from] || [];
    if (db[from].length >= MAX) return U.responder(sock, msg, `❌ Já tem ${MAX} programadas aqui. Cancele uma com *${config.PREFIX}cancelarprog N*.`);
    const item = { id: `${Date.now()}${Math.random().toString(36).slice(2, 6)}`, texto: texto.slice(0, 3000), quando: Date.now() + ms, por: U.num(U.autorDe(msg)) };
    db[from].push(item);
    db[from].sort((a, b) => a.quando - b.quando);
    U.salvar(ARQ, db);
    agendar(item);
    return U.responder(sock, msg, `✅ *MENSAGEM PROGRAMADA*\n\n🕐 Sai em: *${hora(item.quando)}*\n📝 ${item.texto.slice(0, 200)}${item.texto.length > 200 ? "..." : ""}\n\nVer todas: *${config.PREFIX}programadas*`);
}

async function cmdProgramadas(sock, msg) {
    if (!U.soGrupo(sock, msg) || !(await U.soAdm(sock, msg))) return;
    const lista = U.ler(ARQ)[msg.key.remoteJid] || [];
    if (!lista.length) return U.responder(sock, msg, `📭 Nenhuma mensagem programada.\n*${config.PREFIX}programar texto / 10m*`);
    return U.responder(sock, msg, `⏰ *MENSAGENS PROGRAMADAS*\n\n${lista.map((x, i) => `*${i + 1}.* 🕐 ${hora(x.quando)}\n   ${x.texto.slice(0, 80)}${x.texto.length > 80 ? "..." : ""}`).join("\n\n")}\n\nCancelar: *${config.PREFIX}cancelarprog número*`);
}

async function cmdCancelar(sock, msg, args) {
    if (!U.soGrupo(sock, msg) || !(await U.soAdm(sock, msg))) return;
    const from = msg.key.remoteJid;
    const db = U.ler(ARQ);
    const n = parseInt((args || [])[0], 10);
    const lista = db[from] || [];
    if (!n || n < 1 || n > lista.length) return U.responder(sock, msg, `❌ Fala o número da lista. Veja com *${config.PREFIX}programadas*`);
    const [item] = lista.splice(n - 1, 1);
    if (!lista.length) delete db[from];
    U.salvar(ARQ, db);
    clearTimeout(timers.get(item.id)); timers.delete(item.id);
    return U.responder(sock, msg, `🗑️ Cancelada a mensagem das *${hora(item.quando)}*.`);
}

module.exports = { cmdProgramar, cmdProgramadas, cmdCancelar, instalar, lerTempo };
