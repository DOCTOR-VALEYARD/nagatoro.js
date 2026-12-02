/* =================================================
   💤 NAGATORO — AFK (ausente)
   📁 Arquivo: src/afk/afk.js

   <prefixo>afk [motivo]  → marca você como ausente neste grupo
   <prefixo>voltei        → tira o AFK na mão (ou é só mandar qualquer mensagem)

   Quando alguém MARCA ou RESPONDE uma pessoa AFK, a Nagatoro avisa que ela
   está fora, há quanto tempo e o motivo. Cada grupo é separado.
================================================= */

const config = require("../../config");
const U = require("../comandos-base/comandos-base");

const ARQ = "afk";
const avisados = new Map(); // evita avisar a mesma coisa várias vezes seguidas

function tempoDesde(ms) {
    const s = Math.max(1, Math.floor((Date.now() - ms) / 1000));
    if (s < 60) return `${s}s`;
    const m = Math.floor(s / 60);
    if (m < 60) return `${m}min`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}h ${m % 60}min`;
    const d = Math.floor(h / 24);
    return `${d}d ${h % 24}h`;
}

async function cmdAfk(sock, msg, args) {
    if (!U.soGrupo(sock, msg)) return;
    const from = msg.key.remoteJid;
    const db = U.ler(ARQ);
    db[from] = db[from] || {};
    const motivo = (args || []).join(" ").trim().slice(0, 150) || "sem motivo (preguiça, né?)";
    const autor = U.autorDe(msg);
    const registro = { ids: U.idsDe(msg), jid: autor, motivo, desde: Date.now() };
    db[from][U.num(autor)] = registro;
    U.salvar(ARQ, db);
    return U.responder(sock, msg,
        `💤 *AFK ATIVADO*\n\n@${U.num(autor)} foi dar uma sumida.\n📝 Motivo: ${motivo}\n\nQuem te marcar vai ficar sabendo, senpai~ hehe`,
        { mentions: [autor] });
}

function acharRegistro(lista, ids) {
    for (const [chave, r] of Object.entries(lista || {})) {
        const todos = [chave, ...(r.ids || [])];
        if (ids.some(i => i && todos.includes(i))) return [chave, r];
    }
    return null;
}

async function cmdVoltei(sock, msg) {
    if (!U.soGrupo(sock, msg)) return;
    const from = msg.key.remoteJid;
    const db = U.ler(ARQ);
    const achado = acharRegistro(db[from], U.idsDe(msg));
    const autor = U.autorDe(msg);
    if (!achado) return U.responder(sock, msg, `🙄 @${U.num(autor)}, você nem tava AFK.`, { mentions: [autor] });
    delete db[from][achado[0]];
    U.salvar(ARQ, db);
    return U.responder(sock, msg,
        `👋 *VOLTOU!*\n\n@${U.num(autor)} ficou fora por *${tempoDesde(achado[1].desde)}*.\nSentimos sua falta... mentira. Hehe~`,
        { mentions: [autor] });
}

// Roda em TODA mensagem de grupo (antes dos comandos). Nunca bloqueia nada.
async function processar(sock, msg, body) {
    const from = msg.key.remoteJid;
    if (!String(from).endsWith("@g.us") || msg.key.fromMe) return false;
    const db = U.ler(ARQ);
    const lista = db[from];
    if (!lista || !Object.keys(lista).length) return false;

    // 1) a própria pessoa AFK falou → volta sozinha (menos se for o próprio .afk)
    const texto = String(body || "").trim().toLowerCase();
    const ehCmdAfk = texto.startsWith(`${config.PREFIX}afk`) || texto.startsWith(`${config.PREFIX}voltei`);
    const proprio = acharRegistro(lista, U.idsDe(msg));
    if (proprio && !ehCmdAfk) {
        delete lista[proprio[0]];
        U.salvar(ARQ, db);
        const autor = U.autorDe(msg);
        await U.responder(sock, msg,
            `👋 @${U.num(autor)} saiu do AFK depois de *${tempoDesde(proprio[1].desde)}*. Bem-vindo de volta, senpai~`,
            { mentions: [autor] }).catch(() => {});
    }

    // 2) marcaram ou responderam alguém AFK → avisa
    const ctx = Object.values(msg.message || {}).find(v => v && typeof v === "object" && v.contextInfo)?.contextInfo || {};
    const alvos = [...(ctx.mentionedJid || []), ctx.participant].filter(Boolean);
    const vistos = new Set();
    for (const alvo of alvos) {
        const achado = acharRegistro(lista, [U.num(alvo)]);
        if (!achado || vistos.has(achado[0])) continue;
        vistos.add(achado[0]);
        const chaveAviso = `${from}|${achado[0]}`;
        if (Date.now() - (avisados.get(chaveAviso) || 0) < 60000) continue; // 1 aviso por minuto
        avisados.set(chaveAviso, Date.now());
        const r = achado[1];
        const jid = r.jid || alvo;
        await U.responder(sock, msg,
            `💤 @${U.num(jid)} está *AFK* há *${tempoDesde(r.desde)}*.\n📝 Motivo: ${r.motivo}\n\nEspera a pessoa voltar, apressadinho~`,
            { mentions: [jid] }).catch(() => {});
    }
    return false;
}

module.exports = { cmdAfk, cmdVoltei, processar };
