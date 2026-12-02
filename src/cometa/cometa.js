/* =================================================
   ☄️ NAGATORO — COMETA (jogo de cartas no grupo, TUDO POR BOTÃO)
   📁 Arquivo: src/cometa/cometa.js

   Jogo de cartas por cores, de 2 a 8 pessoas, no tema do Sistema Solar:
   🔴 MARTE · 🔵 NETUNO · 🟢 TERRA · 🟡 SOL  +  🌌 BURACO NEGRO (curinga)

   Só se digita UM comando:
   <prefixo>cometa        → abre a mesa (botões ENTRAR / COMEÇAR / REGRAS / ENCERRAR)
   <prefixo>regrascometa  → regras
   <prefixo>topcometa     → ranking de vitórias

   Todo o resto é clicando, igual ao jogo da velha:
   • no GRUPO: ENTRAR, COMEÇAR, VER MINHAS CARTAS, ÚLTIMA CARTA, DEDURAR, SAIR, ENCERRAR
   • no PV de cada um: lista "JOGAR CARTA", COMPRAR, PASSAR e a cor do curinga

   Os botões levam o ID do grupo, então o clique no PV sabe de qual mesa é.
   Vez parada 2 minutos → compra 1 sozinho e passa. Quem ganha leva Gold.
================================================= */

const config = require("../../config");
const U = require("../comandos-base/comandos-base");

const ARQ = "cometa-mesas";
const ARQ_RANK = "cometa-rank";
const MAX_JOG = 8;
const TEMPO_VEZ = 120000;
const PREMIO_POR_JOGADOR = 40;

const COR = {
    vermelho: { e: "🔴", n: "MARTE" },
    azul: { e: "🔵", n: "NETUNO" },
    verde: { e: "🟢", n: "TERRA" },
    amarelo: { e: "🟡", n: "SOL" },
    preto: { e: "🌌", n: "BURACO NEGRO" }
};
const VALOR = { pular: "⏭️ PULAR", inverter: "🔄 INVERTER", "+2": "➕2", curinga: "CURINGA", "+4": "CURINGA ➕4" };

const timers = new Map();
const p = () => config.PREFIX;
const rodape = () => `☄️ ${config.BOT_NAME}`;

// ─────────── estado ───────────
const mesas = () => U.ler(ARQ);
const salvarMesas = db => U.salvar(ARQ, db);
const marca = jid => `@${U.num(jid)}`;
function idDe(msg) { return msg.key.participantAlt || msg.key.participant || msg.key.remoteJid; }
// Todos os IDs de quem clicou/mandou (no grupo vem em participant; no PV vem em remoteJid)
function idsDe(msg) {
    return [msg.key.participant, msg.key.participantAlt, msg.key.remoteJid, msg.key.remoteJidAlt]
        .filter(j => j && !String(j).endsWith("@g.us")).map(U.num);
}

function novoBaralho() {
    const b = [];
    for (const cor of ["vermelho", "azul", "verde", "amarelo"]) {
        b.push(`${cor}|0`);
        for (let n = 1; n <= 9; n++) b.push(`${cor}|${n}`, `${cor}|${n}`);
        for (const v of ["pular", "inverter", "+2"]) b.push(`${cor}|${v}`, `${cor}|${v}`);
    }
    for (let i = 0; i < 4; i++) b.push("preto|curinga", "preto|+4");
    for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
    return b;
}

function nomeCarta(c, corEscolhida) {
    const [cor, v] = c.split("|");
    const base = `${COR[cor].e} ${VALOR[v] || v}`;
    return cor === "preto" && corEscolhida ? `${base} → ${COR[corEscolhida].e}` : base;
}

function podeJogar(carta, m) {
    const [cor, v] = carta.split("|");
    if (cor === "preto") return true;
    const [tCor, tV] = m.topo.split("|");
    return cor === m.corAtual || (tCor !== "preto" && v === tV);
}

function comprarDoMonte(m, qtd) {
    const pegas = [];
    for (let i = 0; i < qtd; i++) {
        if (!m.monte.length) {
            const resto = m.descarte.slice(0, -1);
            m.descarte = m.descarte.slice(-1);
            for (let k = resto.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [resto[k], resto[j]] = [resto[j], resto[k]]; }
            m.monte = resto;
            if (!m.monte.length) break;
        }
        pegas.push(m.monte.pop());
    }
    return pegas;
}

const jogadorDaVez = m => m.jogadores[m.vez];
function avancar(m, passos = 1) {
    const n = m.jogadores.length;
    m.vez = ((m.vez + m.sentido * passos) % n + n) % n;
}
function achar(m, msg) {
    const ids = idsDe(msg);
    return m.jogadores.find(j => [j.id, j.alt, j.pv].filter(Boolean).map(U.num).some(x => ids.includes(x)));
}

// ─────────── envio ───────────
const btn = (texto, id) => ({ name: "quick_reply", buttonParamsJson: JSON.stringify({ display_text: texto, id }) });

async function comBotoes(sock, jid, texto, botoes, mentions = [], quoted) {
    try {
        const { enviarNativeFlow } = require("../menuBotoes/menuBotoes");
        await enviarNativeFlow(sock, jid, { text: texto, footer: rodape(), buttons: botoes, mentions, quoted });
        return true;
    } catch (e) {
        console.error("⚠️ cometa: botão falhou, mandando texto:", e?.message || e);
        await sock.sendMessage(jid, { text: `${texto}\n\n${rodape()}`, mentions }, quoted ? { quoted } : undefined).catch(() => {});
        return false;
    }
}

function texto(sock, jid, t, mentions = [], quoted) {
    return sock.sendMessage(jid, { text: `${t}\n\n${rodape()}`, mentions }, quoted ? { quoted } : undefined).catch(() => {});
}

// Resposta pra quem clicou (no PV ou no grupo, onde clicou)
function aviso(sock, msg, t) {
    return sock.sendMessage(msg.key.remoteJid, { text: t }, { quoted: msg }).catch(() => {});
}

function botoesLobby(g) {
    return [btn("➡️ ENTRAR", `cometa:entrar:${g}`), btn("▶️ COMEÇAR", `cometa:comecar:${g}`), btn("📜 REGRAS", `cometa:regras:${g}`), btn("🛑 ENCERRAR", `cometa:fim:${g}`)];
}
function botoesMesa(g) {
    return [btn("📩 VER MINHAS CARTAS", `cometa:mao:${g}`), btn("☄️ ÚLTIMA CARTA", `cometa:ultima:${g}`), btn("🚨 DEDURAR", `cometa:dedurar:${g}`), btn("🚪 SAIR DA MESA", `cometa:sair:${g}`)];
}

function resumoMesa(m) {
    const ordem = m.jogadores.map((j, i) => `${i === m.vez ? "👉" : "▫️"} ${marca(j.id)} — ${j.mao.length} 🃏`).join("\n");
    return `🃏 Mesa: *${nomeCarta(m.topo, m.corAtual)}*\n🎨 Cor: ${COR[m.corAtual].e} *${COR[m.corAtual].n}*\n${m.sentido === 1 ? "🔁 Sentido normal" : "🔄 Sentido invertido"}\n\n${ordem}`;
}

// Mão no PV: lista com as cartas que dá pra jogar + COMPRAR/PASSAR/ÚLTIMA
async function mandarMao(sock, g, m, j, avisarGrupo = false) {
    const vez = jogadorDaVez(m) === j;
    const linhas = j.mao.map((c, i) => `${vez && podeJogar(c, m) ? "✅" : "▫️"} ${nomeCarta(c)}`);
    const t = `☄️ *SUAS CARTAS — COMETA*\n\n🃏 Mesa: ${nomeCarta(m.topo, m.corAtual)}\n🎨 Cor da vez: ${COR[m.corAtual].e} ${COR[m.corAtual].n}\n\n${linhas.join("\n")}\n\n` +
        (vez ? (m.comprou ? "🃏 Você comprou. Jogue uma carta ✅ ou toque em *PASSAR*." : "👉 *É SUA VEZ!* Toque em *JOGAR CARTA* (✅ = dá pra jogar) ou *COMPRAR*.") : `⏳ Vez de ${marca(jogadorDaVez(m).id)}. Espera sua vez~`);
    const botoes = [];
    if (vez) {
        const jogaveis = j.mao.map((c, i) => [c, i]).filter(([c]) => podeJogar(c, m));
        if (jogaveis.length) {
            botoes.push({
                name: "single_select",
                buttonParamsJson: JSON.stringify({
                    title: "🃏 JOGAR CARTA",
                    sections: [{ title: "✅ CARTAS QUE DÁ PRA JOGAR", highlight_label: "", rows: jogaveis.map(([c, i]) => ({ header: "", title: nomeCarta(c), description: c.startsWith("preto") ? "Depois você escolhe a cor" : "Jogar essa carta", id: `cometa:jogar:${g}:${i}:${c}` })) }]
                })
            });
        }
        botoes.push(m.comprou ? btn("⏩ PASSAR A VEZ", `cometa:passar:${g}`) : btn("🃏 COMPRAR CARTA", `cometa:comprar:${g}`));
    }
    if (j.mao.length <= 2) botoes.push(btn("☄️ ÚLTIMA CARTA", `cometa:ultima:${g}`));
    try {
        if (botoes.length) {
            const { enviarNativeFlow } = require("../menuBotoes/menuBotoes");
            await enviarNativeFlow(sock, j.pv || j.id, { text: t, footer: rodape(), buttons: botoes });
        } else {
            await sock.sendMessage(j.pv || j.id, { text: t });
        }
    } catch {
        try { await sock.sendMessage(j.pv || j.id, { text: t }); }
        catch {
            if (avisarGrupo) await texto(sock, g, `📭 ${marca(j.id)}, não consegui te mandar as cartas no PV. Me chama no privado e toque em *VER MINHAS CARTAS*.`, [j.id]);
        }
    }
}

async function anunciar(sock, g, m, t, mentions = []) {
    return comBotoes(sock, g, `${t}\n\n${resumoMesa(m)}\n\n👉 Vez de ${marca(jogadorDaVez(m).id)}`, botoesMesa(g), [...new Set([...mentions, ...m.jogadores.map(x => x.id)])]);
}

function armarTimer(sock, g) {
    clearTimeout(timers.get(g));
    timers.set(g, setTimeout(() => tempoEsgotado(sock, g).catch(() => {}), TEMPO_VEZ));
}

async function tempoEsgotado(sock, g) {
    const db = mesas(); const m = db[g];
    if (!m || m.estado !== "jogando") return;
    const j = jogadorDaVez(m);
    j.ausencias = (j.ausencias || 0) + 1;
    if (j.ausencias >= 3) {
        await texto(sock, g, `💤 ${marca(j.id)} dormiu 3 vezes e saiu da mesa.`, [j.id]);
        return removerJogador(sock, g, db, m, j);
    }
    j.mao.push(...comprarDoMonte(m, 1));
    m.comprou = false; m.semAviso = null;
    avancar(m);
    salvarMesas(db);
    await anunciar(sock, g, m, `⏰ ${marca(j.id)} demorou demais: comprou 1 e perdeu a vez.`, [j.id]);
    await mandarMao(sock, g, m, jogadorDaVez(m));
    armarTimer(sock, g);
}

async function removerJogador(sock, g, db, m, j) {
    const idx = m.jogadores.indexOf(j);
    if (m.monte) m.monte.unshift(...j.mao);
    m.jogadores.splice(idx, 1);
    if (m.estado === "jogando" && m.jogadores.length < 2) {
        const ganhou = m.jogadores[0];
        delete db[g]; salvarMesas(db); clearTimeout(timers.get(g));
        if (ganhou) return vitoria(sock, g, ganhou, m, true);
        return texto(sock, g, "🛑 Mesa encerrada: ficou sem jogador.");
    }
    if (!m.jogadores.length) { delete db[g]; salvarMesas(db); clearTimeout(timers.get(g)); return texto(sock, g, "🛑 Mesa vazia, encerrei."); }
    if (m.estado === "jogando") {
        if (idx < m.vez) m.vez--;
        if (m.vez >= m.jogadores.length) m.vez = 0;
        m.comprou = false;
    } else if (U.num(m.dono) === U.num(j.id)) m.dono = m.jogadores[0].id; // quem abriu saiu: passa pro próximo
    salvarMesas(db);
    if (m.estado === "jogando") {
        await anunciar(sock, g, m, "🔄 A mesa continua!");
        await mandarMao(sock, g, m, jogadorDaVez(m));
        armarTimer(sock, g);
    }
}

async function vitoria(sock, g, j, m, porDesistencia = false) {
    clearTimeout(timers.get(g));
    const premio = PREMIO_POR_JOGADOR * Math.max(2, m.totalInicial || 2);
    let saldoTxt = "";
    try {
        const novo = require("../recursos-avancados/recursos-avancados").addGold(j.id, premio);
        saldoTxt = `\n💰 Prêmio: *+${premio} Gold* (agora tem ${novo})`;
    } catch {}
    const rank = U.ler(ARQ_RANK);
    const k = U.num(j.id);
    rank[k] = { id: j.id, vitorias: (rank[k]?.vitorias || 0) + 1 };
    U.salvar(ARQ_RANK, rank);
    return comBotoes(sock, g,
        `🏆 *${porDesistencia ? "VENCEU POR W.O." : "COMETA VENCEDOR!"}*\n\n☄️ ${marca(j.id)} ${porDesistencia ? "ficou sozinho na mesa" : "jogou a última carta"} e ganhou!${saldoTxt}\n🥇 Vitórias: ${rank[k].vitorias}`,
        [btn("☄️ JOGAR DE NOVO", "cmd:cometa"), btn("🏆 RANKING", "cmd:topcometa")], [j.id]);
}

async function podeControlar(sock, msg, g, m) {
    const ids = idsDe(msg);
    if (ids.includes(U.num(m.dono))) return true;
    if (U.ehDonoMsg(msg)) return true;
    try {
        const { isAdmin } = require("../grupo/grupo");
        for (const j of [msg.key.participant, msg.key.participantAlt, msg.key.remoteJid].filter(x => x && !String(x).endsWith("@g.us"))) {
            if (await isAdmin(sock, g, j)) return true;
        }
    } catch {}
    return false;
}

// ─────────── ações (comando ou botão) ───────────
async function abrir(sock, msg) {
    if (!U.soGrupo(sock, msg)) return;
    const g = msg.key.remoteJid;
    const db = mesas();
    if (db[g]) {
        const m = db[g];
        if (m.estado === "jogando") return anunciar(sock, g, m, "☄️ *JOGO EM ANDAMENTO*");
        return comBotoes(sock, g, `☄️ *MESA ABERTA* (${m.jogadores.length}/${MAX_JOG})\n\n${m.jogadores.map(j => `• ${marca(j.id)}`).join("\n")}\n\nToque em *ENTRAR* pra jogar.\nQuem abriu (ou ADM) toca em *COMEÇAR*.`, botoesLobby(g), m.jogadores.map(x => x.id), msg);
    }
    const id = idDe(msg);
    db[g] = { estado: "esperando", dono: id, jogadores: [{ id, alt: msg.key.participant, pv: msg.key.participant || id, mao: [] }], criado: Date.now() };
    salvarMesas(db);
    return comBotoes(sock, g,
        `☄️ *MESA DE COMETA ABERTA!*\n\n${marca(id)} abriu a mesa.\n👥 2 a ${MAX_JOG} jogadores\n\nToque em *ENTRAR* pra jogar.\nQuando todo mundo entrar, toque em *COMEÇAR*.\n\n⚠️ Suas cartas chegam no PV, com os botões pra jogar.`,
        botoesLobby(g), [id], msg);
}

async function entrar(sock, msg, g) {
    const db = mesas(); const m = db[g];
    if (!m) return aviso(sock, msg, `🃏 Essa mesa já fechou. Abra outra com *${p()}cometa*`);
    if (m.estado === "jogando") return aviso(sock, msg, "⏳ O jogo já começou, espera o próximo.");
    if (achar(m, msg)) return aviso(sock, msg, "😏 Você já tá na mesa.");
    if (m.jogadores.length >= MAX_JOG) return aviso(sock, msg, `🚫 Mesa cheia (${MAX_JOG}).`);
    const id = idDe(msg);
    m.jogadores.push({ id, alt: msg.key.participant, pv: msg.key.participant || id, mao: [] });
    salvarMesas(db);
    return comBotoes(sock, g, `✅ ${marca(id)} entrou! (${m.jogadores.length}/${MAX_JOG})\n\n${m.jogadores.map(j => `• ${marca(j.id)}`).join("\n")}`, botoesLobby(g), m.jogadores.map(x => x.id));
}

async function comecar(sock, msg, g) {
    const db = mesas(); const m = db[g];
    if (!m) return aviso(sock, msg, `🃏 Não tem mesa. Abra com *${p()}cometa*`);
    if (m.estado === "jogando") return aviso(sock, msg, "⏳ Já está rolando.");
    if (!(await podeControlar(sock, msg, g, m))) return aviso(sock, msg, "🚫 Só quem abriu a mesa (ou ADM) começa.");
    if (m.jogadores.length < 2) return aviso(sock, msg, "👥 Precisa de pelo menos 2. Chama alguém pra tocar em *ENTRAR*.");

    m.monte = novoBaralho();
    for (const j of m.jogadores) j.mao = comprarDoMonte(m, 7);
    let topo = m.monte.pop();
    while (topo.startsWith("preto")) { m.monte.unshift(topo); topo = m.monte.pop(); }
    m.topo = topo; m.descarte = [topo]; m.corAtual = topo.split("|")[0];
    m.estado = "jogando"; m.vez = Math.floor(Math.random() * m.jogadores.length); m.sentido = 1;
    m.comprou = false; m.totalInicial = m.jogadores.length; m.semAviso = null;
    const v = topo.split("|")[1];
    let extra = "";
    if (v === "pular") { extra = `\n⏭️ Começou com PULAR: ${marca(jogadorDaVez(m).id)} perdeu a vez!`; avancar(m); }
    else if (v === "inverter") { m.sentido = -1; extra = "\n🔄 Começou invertido!"; }
    else if (v === "+2") { const j = jogadorDaVez(m); j.mao.push(...comprarDoMonte(m, 2)); extra = `\n➕2 ${marca(j.id)} começou comprando 2!`; avancar(m); }
    salvarMesas(db);

    await anunciar(sock, g, m, `☄️ *O COMETA PASSOU! JOGO COMEÇOU*${extra}\n\n📩 Mandei as cartas de cada um no PV, com os botões pra jogar.`);
    for (const j of m.jogadores) await mandarMao(sock, g, m, j, true);
    armarTimer(sock, g);
}

async function jogar(sock, msg, g, idx, cartaEsperada, corEscolhida) {
    const db = mesas(); const m = db[g];
    if (!m || m.estado !== "jogando") return aviso(sock, msg, "🃏 Esse jogo já acabou.");
    const j = achar(m, msg);
    if (!j) return aviso(sock, msg, "🙄 Você não está nessa mesa.");
    if (jogadorDaVez(m) !== j) return aviso(sock, msg, "⏳ Calma, não é sua vez.");
    // a mão pode ter mudado desde o botão: confere se a carta ainda é a mesma
    let n = Number(idx);
    if (j.mao[n] !== cartaEsperada) n = j.mao.indexOf(cartaEsperada);
    if (n < 0) { await aviso(sock, msg, "🔄 Suas cartas mudaram, mandei de novo."); return mandarMao(sock, g, m, j); }
    const carta = j.mao[n];
    if (!podeJogar(carta, m)) return aviso(sock, msg, `❌ ${nomeCarta(carta)} não combina com ${nomeCarta(m.topo, m.corAtual)}.`);

    const [cor, v] = carta.split("|");
    if (cor === "preto" && !COR[corEscolhida]) {
        // curinga: pergunta a cor com botões
        return comBotoes(sock, msg.key.remoteJid, `🌌 *${nomeCarta(carta)}*\n\nEscolha a nova cor:`, ["vermelho", "azul", "verde", "amarelo"].map(c => btn(`${COR[c].e} ${COR[c].n}`, `cometa:cor:${g}:${n}:${carta}:${c}`)), [], msg);
    }
    const corNova = cor === "preto" ? corEscolhida : cor;

    j.mao.splice(n, 1);
    j.ausencias = 0;
    m.topo = carta; m.descarte.push(carta); m.corAtual = corNova; m.comprou = false;
    m.semAviso = null;

    if (!j.mao.length) { delete db[g]; salvarMesas(db); return vitoria(sock, g, j, m); }
    if (j.mao.length === 1 && !j.avisou) m.semAviso = U.num(j.id);
    j.avisou = false;

    let efeito = "";
    if (v === "pular") { avancar(m); efeito = `\n⏭️ ${marca(jogadorDaVez(m).id)} foi pulado!`; avancar(m); }
    else if (v === "inverter") {
        m.sentido *= -1;
        if (m.jogadores.length === 2) { avancar(m); efeito = "\n🔄 Inverteu! (com 2, joga de novo)"; avancar(m); }
        else { efeito = "\n🔄 Sentido invertido!"; avancar(m); }
    } else if (v === "+2" || v === "+4") {
        avancar(m);
        const alvo = jogadorDaVez(m);
        alvo.mao.push(...comprarDoMonte(m, v === "+2" ? 2 : 4));
        efeito = `\n💥 ${marca(alvo.id)} comprou ${v === "+2" ? 2 : 4} e perdeu a vez!`;
        avancar(m);
        salvarMesas(db);
        await mandarMao(sock, g, m, alvo);
    } else avancar(m);
    if (cor === "preto") efeito += `\n🎨 Cor escolhida: ${COR[corNova].e} *${COR[corNova].n}*`;

    salvarMesas(db);
    const prox = jogadorDaVez(m);
    const aviso1 = j.mao.length === 1 ? `\n\n⚠️ ${marca(j.id)} tá com *1 carta*! ${m.semAviso ? "Não avisou... toque em *DEDURAR*!" : "E avisou. 😤"}` : "";
    await anunciar(sock, g, m, `🃏 ${marca(j.id)} jogou *${nomeCarta(carta, corNova)}*${efeito}${aviso1}`, [j.id]);
    await mandarMao(sock, g, m, j);
    if (prox !== j) await mandarMao(sock, g, m, prox);
    armarTimer(sock, g);
}

async function comprar(sock, msg, g) {
    const db = mesas(); const m = db[g];
    if (!m || m.estado !== "jogando") return aviso(sock, msg, "🃏 Esse jogo já acabou.");
    const j = achar(m, msg);
    if (!j) return aviso(sock, msg, "🙄 Você não está nessa mesa.");
    if (jogadorDaVez(m) !== j) return aviso(sock, msg, "⏳ Não é sua vez.");
    if (m.comprou) return aviso(sock, msg, "🃏 Já comprou. Jogue uma carta ou toque em *PASSAR*.");
    const [c] = comprarDoMonte(m, 1);
    if (!c) { m.comprou = true; salvarMesas(db); return mandarMao(sock, g, m, j); }
    j.mao.push(c); m.comprou = true; j.ausencias = 0; m.semAviso = null;
    salvarMesas(db);
    await texto(sock, g, `🃏 ${marca(j.id)} comprou 1 carta.`, [j.id]);
    await mandarMao(sock, g, m, j);
    armarTimer(sock, g);
}

async function passar(sock, msg, g) {
    const db = mesas(); const m = db[g];
    if (!m || m.estado !== "jogando") return aviso(sock, msg, "🃏 Esse jogo já acabou.");
    const j = achar(m, msg);
    if (!j || jogadorDaVez(m) !== j) return aviso(sock, msg, "⏳ Não é sua vez.");
    if (!m.comprou) return aviso(sock, msg, "🃏 Compre antes de passar.");
    m.comprou = false; avancar(m); salvarMesas(db);
    await anunciar(sock, g, m, `⏩ ${marca(j.id)} passou a vez.`, [j.id]);
    await mandarMao(sock, g, m, jogadorDaVez(m));
    armarTimer(sock, g);
}

async function verMao(sock, msg, g) {
    const m = mesas()[g];
    if (!m || m.estado !== "jogando") return aviso(sock, msg, "🃏 Não tem jogo rolando.");
    const j = achar(m, msg);
    if (!j) return aviso(sock, msg, "🙄 Você não está nessa mesa.");
    await mandarMao(sock, g, m, j, true);
    return sock.sendMessage(msg.key.remoteJid, { react: { text: "📩", key: msg.key } }).catch(() => {});
}

async function ultima(sock, msg, g) {
    const db = mesas(); const m = db[g];
    if (!m || m.estado !== "jogando") return;
    const j = achar(m, msg);
    if (!j) return aviso(sock, msg, "🙄 Você não está nessa mesa.");
    if (j.mao.length > 2) return aviso(sock, msg, "🤨 Você tem cartas demais pra avisar isso.");
    if (m.semAviso === U.num(j.id)) m.semAviso = null;
    j.avisou = j.mao.length === 2;
    salvarMesas(db);
    return texto(sock, g, `☄️ *ÚLTIMA CARTA!* ${marca(j.id)} avisou. Ninguém pode dedurar.`, [j.id]);
}

async function dedurar(sock, msg, g) {
    const db = mesas(); const m = db[g];
    if (!m || m.estado !== "jogando") return;
    if (!achar(m, msg)) return aviso(sock, msg, "🙄 Só quem joga pode dedurar.");
    const alvo = m.jogadores.find(j => U.num(j.id) === m.semAviso);
    if (!alvo) return aviso(sock, msg, "🕵️ Ninguém pra dedurar agora.");
    alvo.mao.push(...comprarDoMonte(m, 2));
    m.semAviso = null;
    salvarMesas(db);
    await texto(sock, g, `🚨 *DEDURADO!* ${marca(alvo.id)} ficou com 1 carta e não avisou: *+2 cartas*! Hehe~`, [alvo.id]);
    return mandarMao(sock, g, m, alvo);
}

async function sair(sock, msg, g) {
    const db = mesas(); const m = db[g];
    if (!m) return aviso(sock, msg, "🃏 Essa mesa já fechou.");
    const j = achar(m, msg);
    if (!j) return aviso(sock, msg, "🙄 Você nem está na mesa.");
    await texto(sock, g, `🚪 ${marca(j.id)} saiu da mesa.`, [j.id]);
    return removerJogador(sock, g, db, m, j);
}

async function encerrar(sock, msg, g) {
    const db = mesas(); const m = db[g];
    if (!m) return aviso(sock, msg, "🃏 Não tem mesa aberta.");
    if (!(await podeControlar(sock, msg, g, m))) return aviso(sock, msg, "🚫 Só quem abriu a mesa (ou ADM) encerra.");
    delete db[g]; salvarMesas(db); clearTimeout(timers.get(g));
    return texto(sock, g, "🛑 Mesa de Cometa encerrada.");
}

function textoRegras() {
    return `📜 *REGRAS DO COMETA*

🎯 Objetivo: ficar sem cartas primeiro.

🃏 Na sua vez, jogue uma carta da *mesma cor* ou do *mesmo número/símbolo* da mesa.
🌌 *Curinga* vale sempre, e você escolhe a cor.
🌌 *Curinga ➕4*: o próximo compra 4 e perde a vez.
➕2: o próximo compra 2 e perde a vez.
⏭️ *Pular*: o próximo perde a vez.
🔄 *Inverter*: muda o sentido da roda.

👆 Tudo por botão: as cartas chegam no seu PV com *JOGAR CARTA*, *COMPRAR* e *PASSAR*.
😬 Não tem carta? Toque em *COMPRAR*. Se não servir, *PASSAR*.
☄️ Ficou com 1 carta? Toque em *ÚLTIMA CARTA* antes que alguém toque em *DEDURAR* (+2 pra você).
⏰ 2 minutos parado = compra 1 e perde a vez. 3 vezes = sai da mesa.
🏆 Quem ganha leva Gold (mais gente na mesa = prêmio maior).`;
}

// ─────────── comandos digitados ───────────
async function cmdAbrir(sock, msg) { return abrir(sock, msg); }
async function cmdRegras(sock, msg) { return texto(sock, msg.key.remoteJid, textoRegras(), [], msg); }
async function cmdTop(sock, msg) {
    const lista = Object.values(U.ler(ARQ_RANK)).sort((a, b) => b.vitorias - a.vitorias).slice(0, 10);
    if (!lista.length) return comBotoes(sock, msg.key.remoteJid, "🏆 Ninguém ganhou ainda.", [btn("☄️ ABRIR MESA", "cmd:cometa")], [], msg);
    const med = ["🥇", "🥈", "🥉"];
    return texto(sock, msg.key.remoteJid, `🏆 *TOP COMETA*\n\n${lista.map((r, i) => `${med[i] || `${i + 1}º`} ${marca(r.id)} — ${r.vitorias} vitória(s)`).join("\n")}`, lista.map(r => r.id), msg);
}

// ─────────── botões (id "cometa:acao:grupo[:...]") ───────────
async function processarBotao(sock, msg, idBotao) {
    try {
        const partes = String(idBotao).split(":");
        const acao = partes[1];
        const g = partes[2];
        if (!g || !g.endsWith("@g.us")) return false;
        switch (acao) {
            case "entrar": await entrar(sock, msg, g); return true;
            case "comecar": await comecar(sock, msg, g); return true;
            case "regras": await texto(sock, msg.key.remoteJid, textoRegras(), [], msg); return true;
            case "fim": await encerrar(sock, msg, g); return true;
            case "mao": await verMao(sock, msg, g); return true;
            case "ultima": await ultima(sock, msg, g); return true;
            case "dedurar": await dedurar(sock, msg, g); return true;
            case "sair": await sair(sock, msg, g); return true;
            case "comprar": await comprar(sock, msg, g); return true;
            case "passar": await passar(sock, msg, g); return true;
            case "jogar": await jogar(sock, msg, g, partes[3], partes.slice(4).join(":")); return true;
            case "cor": await jogar(sock, msg, g, partes[3], partes[4], partes[5]); return true;
            default: return false;
        }
    } catch (e) {
        console.error("⚠️ cometa (botão):", e?.message || e);
        return false;
    }
}

module.exports = { cmdAbrir, cmdRegras, cmdTop, processarBotao, _interno: { novoBaralho, podeJogar, nomeCarta, mesas } };
