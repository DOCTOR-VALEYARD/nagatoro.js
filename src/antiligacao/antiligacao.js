/* =================================================
   📵 NAGATORO — ANTI-LIGAÇÃO
   📁 Arquivo: src/antiligacao/antiligacao.js

   <prefixo>antiligar on/off  → (só o dono) recusa SOZINHA toda ligação
                                 que chegar no número do bot e avisa a pessoa.

   Ligação do dono nunca é recusada. Vem DESLIGADO.
   Ligado no nagatoro.js (instalarAntiLigacao).
================================================= */

const config = require("../../config");
const U = require("../comandos-base/comandos-base");

const ARQ = "antiligacao";
const avisados = new Map();

function ligado() { return U.ler(ARQ, { ativo: false }).ativo === true; }

async function cmdAntiLigar(sock, msg, args) {
    if (!U.soDono(sock, msg)) return;
    const novo = U.lerChave(args, ligado());
    U.salvar(ARQ, { ativo: novo });
    return U.responder(sock, msg, novo
        ? "📵 *ANTI-LIGAÇÃO LIGADO*\n\nToda ligação pro bot vai ser recusada na hora (menos a sua)."
        : "📞 *ANTI-LIGAÇÃO DESLIGADO*\n\nAs ligações voltam a tocar normal.");
}

function instalar(sock) {
    if (!sock?.ev || sock.__antiLigacao) return;
    sock.__antiLigacao = true;
    sock.ev.on("call", async (chamadas) => {
        if (!ligado()) return;
        for (const c of chamadas || []) {
            try {
                if (c.status !== "offer") continue;
                const quem = c.from || c.chatId;
                const { ehDono } = require("../utils-validacao/utils-validacao");
                if (ehDono([quem, c.callerPn].filter(Boolean), config.OWNER_NUMBER)) continue;
                await sock.rejectCall(c.id, quem);
                const k = U.num(quem);
                if (Date.now() - (avisados.get(k) || 0) < 10 * 60000) continue; // avisa 1x a cada 10 min
                avisados.set(k, Date.now());
                await sock.sendMessage(c.isGroup && c.groupJid ? c.groupJid : quem, {
                    text: `📵 @${k}, aqui não atende ligação, senpai.\nSou bot, manda mensagem! Digita *${config.PREFIX}menu*.\n\n🧣 ${config.BOT_NAME}`,
                    mentions: [quem]
                });
            } catch (e) { console.error("antiligacao:", e?.message || e); }
        }
    });
}

module.exports = { cmdAntiLigar, instalar, ligado };
