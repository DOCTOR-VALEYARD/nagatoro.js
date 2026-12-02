/* =================================================
   💬 NAGATORO — GATILHOS (resposta automática por palavra)
   📁 Arquivo: src/gatilhos/gatilhos.js

   <prefixo>addgatilho palavra | resposta  → quando alguém falar a palavra, o bot responde (só ADM)
   <prefixo>gatilhos                       → lista os gatilhos do grupo
   <prefixo>delgatilho palavra             → apaga um gatilho (só ADM)

   Ex.: .addgatilho pix | O Pix do grupo é chave@email.com
   A palavra pode ser uma frase ("que horas"). Não liga pra maiúscula nem acento.
   Cada gatilho responde no máximo 1 vez a cada 15 segundos. Máximo 50 por grupo.
================================================= */

const config = require("../../config");
const U = require("../comandos-base/comandos-base");

const ARQ = "gatilhos";
const MAX = 50;
const ESPERA_MS = 15000;
const ultimo = new Map();

const limpar = t => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();

async function cmdAdd(sock, msg, args) {
    if (!U.soGrupo(sock, msg) || !(await U.soAdm(sock, msg))) return;
    const bruto = (args || []).join(" ");
    const i = bruto.indexOf("|");
    const palavra = i >= 0 ? limpar(bruto.slice(0, i)) : "";
    const resposta = i >= 0 ? bruto.slice(i + 1).trim() : "";
    if (!palavra || !resposta) return U.responder(sock, msg, `💬 Use assim:\n*${config.PREFIX}addgatilho palavra | resposta*\n\nEx.: ${config.PREFIX}addgatilho pix | O Pix do grupo é chave@email.com`);
    if (palavra.length < 2) return U.responder(sock, msg, "💬 A palavra precisa ter pelo menos 2 letras.");
    const from = msg.key.remoteJid;
    const db = U.ler(ARQ);
    db[from] = db[from] || {};
    if (!db[from][palavra] && Object.keys(db[from]).length >= MAX) return U.responder(sock, msg, `❌ Limite de ${MAX} gatilhos. Apague algum com *${config.PREFIX}delgatilho*.`);
    const existia = !!db[from][palavra];
    db[from][palavra] = { resposta: resposta.slice(0, 2000), por: U.num(U.autorDe(msg)) };
    U.salvar(ARQ, db);
    return U.responder(sock, msg, `✅ Gatilho *${palavra}* ${existia ? "atualizado" : "criado"}!\nQuando alguém falar isso, eu respondo.`);
}

async function cmdLista(sock, msg) {
    if (!U.soGrupo(sock, msg)) return;
    const lista = Object.entries(U.ler(ARQ)[msg.key.remoteJid] || {});
    if (!lista.length) return U.responder(sock, msg, `📭 Nenhum gatilho nesse grupo.\nADM cria com *${config.PREFIX}addgatilho palavra | resposta*`);
    return U.responder(sock, msg, `💬 *GATILHOS DO GRUPO* (${lista.length})\n\n${lista.map(([k, v], n) => `*${n + 1}.* ${k} → ${v.resposta.slice(0, 50)}${v.resposta.length > 50 ? "..." : ""}`).join("\n")}`);
}

async function cmdDel(sock, msg, args) {
    if (!U.soGrupo(sock, msg) || !(await U.soAdm(sock, msg))) return;
    const from = msg.key.remoteJid;
    const db = U.ler(ARQ);
    const palavra = limpar((args || []).join(" "));
    if (!palavra || !db[from]?.[palavra]) return U.responder(sock, msg, `❌ Não achei esse gatilho. Veja com *${config.PREFIX}gatilhos*`);
    delete db[from][palavra];
    if (!Object.keys(db[from]).length) delete db[from];
    U.salvar(ARQ, db);
    return U.responder(sock, msg, `🗑️ Gatilho *${palavra}* apagado.`);
}

// Roda nas mensagens normais (sem prefixo). true = respondeu.
async function processar(sock, msg, body) {
    const from = msg.key.remoteJid;
    if (!String(from).endsWith("@g.us") || msg.key.fromMe) return false;
    const texto = String(body || "");
    if (!texto || texto.startsWith(config.PREFIX)) return false;
    const lista = U.ler(ARQ)[from];
    if (!lista) return false;
    const t = ` ${limpar(texto)} `;
    for (const [palavra, g] of Object.entries(lista)) {
        if (!t.includes(` ${palavra} `)) continue;
        const k = `${from}|${palavra}`;
        if (Date.now() - (ultimo.get(k) || 0) < ESPERA_MS) return false;
        ultimo.set(k, Date.now());
        await sock.sendMessage(from, { text: g.resposta }, { quoted: msg }).catch(() => {});
        return true;
    }
    return false;
}

module.exports = { cmdAdd, cmdLista, cmdDel, processar };
