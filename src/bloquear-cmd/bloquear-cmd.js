/* =================================================
   ⛔ NAGATORO — BLOQUEAR COMANDO NO GRUPO
   📁 Arquivo: src/bloquear-cmd/bloquear-cmd.js

   <prefixo>blockcmd play        → ninguém (fora ADM e dono) usa .play nesse grupo
   <prefixo>blockcmd play s gif  → bloqueia vários de uma vez
   <prefixo>unblockcmd play      → libera de novo
   <prefixo>listablock           → mostra os bloqueados do grupo

   ADM e dono continuam usando normal. Cada grupo tem a sua lista.
================================================= */

const config = require("../../config");
const U = require("../comandos-base/comandos-base");

const ARQ = "comandos-bloqueados";
const PROTEGIDOS = new Set(["blockcmd", "unblockcmd", "listablock", "menu", "ligar", "desligar", "restart"]);
const avisado = new Map();

const limpar = c => String(c || "").trim().toLowerCase().replace(new RegExp("^\\" + (config.PREFIX || ".")), "");

async function cmdBlock(sock, msg, args, liberar = false) {
    if (!U.soGrupo(sock, msg) || !(await U.soAdm(sock, msg))) return;
    const from = msg.key.remoteJid;
    const cmds = (args || []).map(limpar).filter(Boolean);
    if (!cmds.length) {
        return U.responder(sock, msg, liberar
            ? `✅ Fala qual liberar.\nEx.: *${config.PREFIX}unblockcmd play*`
            : `⛔ Fala qual bloquear.\nEx.: *${config.PREFIX}blockcmd play*\n(pode mandar vários: ${config.PREFIX}blockcmd play s gif)`);
    }
    const db = U.ler(ARQ);
    const atual = new Set(db[from] || []);
    const feitos = [], recusados = [];
    for (const c of cmds) {
        if (liberar) { if (atual.delete(c)) feitos.push(c); else recusados.push(c); }
        else if (PROTEGIDOS.has(c)) recusados.push(c);
        else { atual.add(c); feitos.push(c); }
    }
    db[from] = [...atual];
    U.salvar(ARQ, db);
    const p = config.PREFIX;
    let txt = liberar
        ? (feitos.length ? `✅ Liberado: ${feitos.map(c => p + c).join(", ")}` : "")
        : (feitos.length ? `⛔ Bloqueado nesse grupo: ${feitos.map(c => p + c).join(", ")}\n(ADM e dono continuam podendo usar)` : "");
    if (recusados.length) txt += `${txt ? "\n\n" : ""}${liberar ? "⚠️ Não estavam bloqueados" : "🚫 Esses não dá pra bloquear"}: ${recusados.map(c => p + c).join(", ")}`;
    return U.responder(sock, msg, txt);
}

async function cmdLista(sock, msg) {
    if (!U.soGrupo(sock, msg)) return;
    const lista = U.ler(ARQ)[msg.key.remoteJid] || [];
    if (!lista.length) return U.responder(sock, msg, "✅ Nenhum comando bloqueado nesse grupo.");
    return U.responder(sock, msg, `⛔ *COMANDOS BLOQUEADOS* (${lista.length})\n\n${lista.map(c => `• ${config.PREFIX}${c}`).join("\n")}`);
}

// Chamado antes de executar QUALQUER comando. true = bloqueado (já avisou).
async function estaBloqueado(sock, msg, command) {
    const from = msg.key.remoteJid;
    if (!String(from).endsWith("@g.us")) return false;
    const lista = U.ler(ARQ)[from];
    if (!lista || !lista.includes(String(command).toLowerCase())) return false;
    if (await U.ehAdm(sock, msg)) return false;
    const autor = U.autorDe(msg);
    const k = `${from}|${U.num(autor)}|${command}`;
    if (Date.now() - (avisado.get(k) || 0) > 30000) {
        avisado.set(k, Date.now());
        await U.responder(sock, msg, `⛔ @${U.num(autor)}, o comando *${config.PREFIX}${command}* foi bloqueado pelos ADMs desse grupo.`, { mentions: [autor] }).catch(() => {});
    }
    return true;
}

module.exports = { cmdBlock, cmdLista, estaBloqueado };
