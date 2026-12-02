/* =================================================
   📝 NAGATORO — ANOTAÇÕES DO GRUPO
   📁 Arquivo: src/anotacoes/anotacoes.js

   <prefixo>anotar titulo | texto   → salva uma anotação (só ADM)
   <prefixo>notas                   → lista as anotações do grupo
   <prefixo>nota titulo             → mostra uma anotação
   <prefixo>tirarnota titulo        → apaga uma anotação (só ADM)

   Bom pra regras extras, links fixos, horário de evento, Pix do grupo etc.
   Cada grupo tem as suas (máximo 50).
================================================= */

const config = require("../../config");
const U = require("../comandos-base/comandos-base");

const ARQ = "anotacoes";
const MAX = 50;

const chave = t => String(t || "").trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

async function cmdAnotar(sock, msg, args) {
    if (!U.soGrupo(sock, msg) || !(await U.soAdm(sock, msg))) return;
    const bruto = (args || []).join(" ");
    const [titulo, ...resto] = bruto.split("|");
    const texto = resto.join("|").trim();
    if (!titulo?.trim() || !texto) {
        return U.responder(sock, msg, `📝 Use assim:\n*${config.PREFIX}anotar titulo | texto da anotação*\n\nEx.: ${config.PREFIX}anotar pix | Pix do grupo: chave@email.com`);
    }
    const from = msg.key.remoteJid;
    const db = U.ler(ARQ);
    db[from] = db[from] || {};
    const k = chave(titulo).slice(0, 40);
    if (!db[from][k] && Object.keys(db[from]).length >= MAX) {
        return U.responder(sock, msg, `❌ Esse grupo já tem ${MAX} anotações. Apaga alguma com *${config.PREFIX}tirarnota*.`);
    }
    const existia = !!db[from][k];
    db[from][k] = { titulo: titulo.trim().slice(0, 40), texto: texto.slice(0, 3000), por: U.num(U.autorDe(msg)), em: Date.now() };
    U.salvar(ARQ, db);
    return U.responder(sock, msg, `✅ Anotação *${db[from][k].titulo}* ${existia ? "atualizada" : "salva"}!\nPra ver: *${config.PREFIX}nota ${k}*`);
}

async function cmdNotas(sock, msg) {
    if (!U.soGrupo(sock, msg)) return;
    const lista = Object.entries(U.ler(ARQ)[msg.key.remoteJid] || {});
    if (!lista.length) return U.responder(sock, msg, `📭 Nenhuma anotação nesse grupo ainda.\nADM salva com *${config.PREFIX}anotar titulo | texto*`);
    const linhas = lista.sort((a, b) => a[0].localeCompare(b[0])).map(([k, n], i) => `${i + 1}. *${n.titulo}*  →  ${config.PREFIX}nota ${k}`);
    return U.responder(sock, msg, `📝 *ANOTAÇÕES DO GRUPO* (${lista.length})\n\n${linhas.join("\n")}`);
}

async function cmdNota(sock, msg, args) {
    if (!U.soGrupo(sock, msg)) return;
    const k = chave((args || []).join(" "));
    if (!k) return cmdNotas(sock, msg);
    const notas = U.ler(ARQ)[msg.key.remoteJid] || {};
    const n = notas[k] || Object.values(notas).find(x => chave(x.titulo).startsWith(k));
    if (!n) return U.responder(sock, msg, `❌ Não achei a anotação *${k}*. Veja todas com *${config.PREFIX}notas*`);
    const data = new Date(n.em).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
    return U.responder(sock, msg, `📝 *${n.titulo}*\n\n${n.texto}\n\n🗓️ ${data}`);
}

async function cmdTirarNota(sock, msg, args) {
    if (!U.soGrupo(sock, msg) || !(await U.soAdm(sock, msg))) return;
    const k = chave((args || []).join(" "));
    const from = msg.key.remoteJid;
    const db = U.ler(ARQ);
    if (!k || !db[from]?.[k]) return U.responder(sock, msg, `❌ Fala o título certinho.\nEx.: *${config.PREFIX}tirarnota pix*`);
    const titulo = db[from][k].titulo;
    delete db[from][k];
    U.salvar(ARQ, db);
    return U.responder(sock, msg, `🗑️ Anotação *${titulo}* apagada.`);
}

module.exports = { cmdAnotar, cmdNotas, cmdNota, cmdTirarNota };
