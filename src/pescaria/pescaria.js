/* =================================================
   🎣 NAGATORO — PESCARIA
   📁 Arquivo: src/pescaria/pescaria.js

   <prefixo>pescaria       → joga a linha (espera 1 min entre uma e outra)
   <prefixo>meuaquario     → o que você pescou e quanto vale
   <prefixo>venderpeixes   → vende tudo e o dinheiro cai no seu GOLD
   <prefixo>toppescadores  → quem mais faturou pescando

   Depois do primeiro .pescaria é tudo por botão:
   PESCAR DE NOVO · MEU AQUÁRIO · VENDER PEIXES · TOP PESCADORES

   Peixes comuns, raros, épicos e LENDÁRIOS (e lixo também, hehe~).
   O Gold é o mesmo do .saldo / .daily do bot.
================================================= */

const config = require("../../config");
const U = require("../comandos-base/comandos-base");

const ARQ = "pescaria";
const ESPERA_MS = 60 * 1000;

// [nome, emoji, raridade, valor mínimo, valor máximo, peso]
const PEIXES = [
    ["Bota velha", "🥾", "lixo", 1, 3, 9],
    ["Lata amassada", "🥫", "lixo", 1, 2, 8],
    ["Alga", "🌿", "lixo", 1, 4, 6],
    ["Lambari", "🐟", "comum", 8, 15, 20],
    ["Tilápia", "🐟", "comum", 10, 18, 18],
    ["Sardinha", "🐟", "comum", 6, 12, 18],
    ["Bagre", "🐟", "comum", 12, 20, 14],
    ["Baiacu", "🐡", "raro", 25, 40, 8],
    ["Tucunaré", "🐠", "raro", 30, 45, 7],
    ["Caranguejo", "🦀", "raro", 20, 35, 8],
    ["Lula", "🦑", "raro", 30, 50, 6],
    ["Polvo", "🐙", "épico", 60, 90, 3],
    ["Pirarucu", "🐊", "épico", 80, 120, 2.5],
    ["Tubarão", "🦈", "épico", 100, 150, 2],
    ["Baleia Cósmica", "🐋", "lendário", 300, 450, 0.5],
    ["Peixe de Saturno", "🪐", "lendário", 250, 400, 0.6],
    ["Estrela-do-mar Estelar", "⭐", "lendário", 200, 350, 0.7]
];
const COR_RAR = { lixo: "⚫", comum: "⚪", raro: "🔵", "épico": "🟣", "lendário": "🟡" };

function idDe(msg) { return msg.key.participantAlt || msg.key.participant || msg.key.remoteJid; }

function sortearPeixe() {
    const total = PEIXES.reduce((s, x) => s + x[5], 0);
    let r = Math.random() * total;
    for (const x of PEIXES) { r -= x[5]; if (r <= 0) return x; }
    return PEIXES[3];
}

function usuario(db, id) {
    const k = U.num(id);
    db[k] = db[k] || { id, aquario: {}, faturado: 0, pescas: 0, ultima: 0 };
    db[k].id = id;
    return db[k];
}

async function cmdPescaria(sock, msg) {
    const id = idDe(msg);
    const db = U.ler(ARQ);
    const u = usuario(db, id);
    const falta = ESPERA_MS - (Date.now() - (u.ultima || 0));
    if (falta > 0) return U.responderBotoes(sock, msg, `🎣 A isca ainda tá voltando... espera *${Math.ceil(falta / 1000)}s*, apressadinho~`, [["🐠 MEU AQUÁRIO", "cmd:meuaquario"]]);

    const [nome, emoji, rar, min, max] = sortearPeixe();
    const valor = min + Math.floor(Math.random() * (max - min + 1));
    const kg = (rar === "lixo" ? 0.2 + Math.random() : (rar === "lendário" ? 50 : rar === "épico" ? 15 : rar === "raro" ? 3 : 0.5) * (0.6 + Math.random())).toFixed(1);
    u.aquario[nome] = u.aquario[nome] || { emoji, rar, qtd: 0, valor: 0 };
    u.aquario[nome].qtd += 1;
    u.aquario[nome].valor += valor;
    u.pescas += 1;
    u.ultima = Date.now();
    U.salvar(ARQ, db);

    const frase = rar === "lendário" ? "🌟 *LENDÁRIO!!* O grupo inteiro devia ver isso!"
        : rar === "épico" ? "🔥 *ÉPICO!* Tá com sorte hoje, hein."
            : rar === "raro" ? "✨ Raro! Nada mal, senpai."
                : rar === "lixo" ? "🙄 Pescou lixo. Pelo menos limpou o rio."
                    : "🐟 Peixinho comum. Serve pro almoço.";
    const autor = U.autorDe(msg);
    return U.responderBotoes(sock, msg,
        `🎣 *PESCARIA*\n\n@${U.num(autor)} jogou a linha e...\n\n${emoji} *${nome}*\n${COR_RAR[rar]} ${rar.toUpperCase()} · ⚖️ ${kg} kg · 💰 ${valor} Gold\n\n${frase}`,
        [["🎣 PESCAR DE NOVO", "cmd:pescaria"], ["🐠 MEU AQUÁRIO", "cmd:meuaquario"], ["💵 VENDER PEIXES", "cmd:venderpeixes"]],
        { mentions: [autor] });
}

async function cmdAquario(sock, msg) {
    const db = U.ler(ARQ);
    const u = db[U.num(idDe(msg))];
    const itens = Object.entries(u?.aquario || {}).filter(([, v]) => v.qtd > 0);
    if (!itens.length) return U.responderBotoes(sock, msg, "🐠 Seu aquário tá vazio. Vai pescar!", [["🎣 PESCAR", "cmd:pescaria"]]);
    const ordem = ["lendário", "épico", "raro", "comum", "lixo"];
    itens.sort((a, b) => ordem.indexOf(a[1].rar) - ordem.indexOf(b[1].rar));
    const total = itens.reduce((s, [, v]) => s + v.valor, 0);
    const linhas = itens.map(([n, v]) => `${COR_RAR[v.rar]} ${v.emoji} ${n} ×${v.qtd} — ${v.valor} Gold`);
    return U.responderBotoes(sock, msg, `🐠 *MEU AQUÁRIO*\n\n${linhas.join("\n")}\n\n💰 Vale: *${total} Gold*\n🎣 Pescarias: ${u.pescas}`,
        [["💵 VENDER TUDO", "cmd:venderpeixes"], ["🎣 PESCAR", "cmd:pescaria"]]);
}

async function cmdVender(sock, msg) {
    const id = idDe(msg);
    const db = U.ler(ARQ);
    const u = usuario(db, id);
    const total = Object.values(u.aquario).reduce((s, v) => s + (v.valor || 0), 0);
    const qtd = Object.values(u.aquario).reduce((s, v) => s + (v.qtd || 0), 0);
    if (!qtd) return U.responderBotoes(sock, msg, "💸 Nada pra vender. Pesca primeiro!", [["🎣 PESCAR", "cmd:pescaria"]]);
    let saldo = null;
    try { saldo = require("../recursos-avancados/recursos-avancados").addGold(id, total); }
    catch (e) { console.error("pescaria vender:", e?.message || e); return U.responder(sock, msg, "❌ Não consegui depositar seu Gold agora. Tenta de novo."); }
    u.aquario = {};
    u.faturado = (u.faturado || 0) + total;
    U.salvar(ARQ, db);
    return U.responderBotoes(sock, msg, `💵 *PEIXES VENDIDOS!*\n\n🐟 ${qtd} item(ns) vendidos\n💰 *+${total} Gold*\n🏦 Saldo agora: *${saldo} Gold*`,
        [["🎣 PESCAR DE NOVO", "cmd:pescaria"], ["🏆 TOP PESCADORES", "cmd:toppescadores"]]);
}

async function cmdTop(sock, msg) {
    const lista = Object.values(U.ler(ARQ)).filter(u => u.faturado > 0 || u.pescas > 0)
        .sort((a, b) => (b.faturado || 0) - (a.faturado || 0)).slice(0, 10);
    if (!lista.length) return U.responderBotoes(sock, msg, "🏆 Ninguém pescou ainda.", [["🎣 PESCAR", "cmd:pescaria"]]);
    const med = ["🥇", "🥈", "🥉"];
    return U.responder(sock, msg,
        `🏆 *TOP PESCADORES*\n\n${lista.map((u, i) => `${med[i] || `${i + 1}º`} @${U.num(u.id)} — ${u.faturado || 0} Gold · ${u.pescas} pescas`).join("\n")}`,
        { mentions: lista.map(u => u.id) });
}

module.exports = { cmdPescaria, cmdAquario, cmdVender, cmdTop };
