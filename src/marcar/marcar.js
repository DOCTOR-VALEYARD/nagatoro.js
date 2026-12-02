/* =================================================
   📢 NAGATORO — MARCAR (convocação inteligente)
   📁 src/marcar/marcar.js

   • Os membros MAIS ATIVOS aparecem na lista, cada um no seu lugar
     (ranking com medalhas e 🛡️ para ADMs, uma linha curta por pessoa),
     dentro das caixinhas do mesmo formato do menu.
   • Quem quase não fala (ou nunca falou) é marcado de forma INVISÍVEL:
     recebe a notificação, mas o nome não aparece no texto — e a
     Nagatoro deixa uma indireta sarcástica logo abaixo.
   • Se o grupo for pequeno ou todo mundo for ativo, não tem lista
     invisível: todo mundo aparece. Os números se ajustam ao grupo.

   📊 A atividade vem da contagem do relatório diário (src/relatorio) e de
      um histórico de 14 dias guardado em database/atividade-marcar.json
      (atualizado a cada vez que o .marcar é usado).
================================================= */

const fs = require("fs");
const path = require("path");
const config = require("../../config");

const LIMITE_LISTA = 40;          // máximo de pessoas visíveis no texto
const DIAS_HISTORICO = 14;
const DB_DIR = path.join(__dirname, "../../database");
const DB_PATH = path.join(DB_DIR, "atividade-marcar.json");

/* ───────────── histórico de atividade ───────────── */

function hojeISO() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function lerHistorico() {
    try { return JSON.parse(fs.readFileSync(DB_PATH, "utf8")); } catch { return {}; }
}
function salvarHistorico(db) {
    try { fs.mkdirSync(DB_DIR, { recursive: true }); fs.writeFileSync(DB_PATH, JSON.stringify(db), "utf8"); } catch (e) {
        console.error("⚠️ marcar: não consegui salvar o histórico de atividade:", e?.message || e);
    }
}

// grava o retrato de hoje e devolve { jid → total de mensagens } dos últimos dias
function atividadeDoGrupo(grupoId) {
    let hoje = {};
    try { hoje = require("../relatorio/relatorio").obterStats(grupoId).usuarios || {}; } catch {}

    const db = lerHistorico();
    const g = (db[grupoId] ||= { dias: {} });
    if (Object.keys(hoje).length) g.dias[hojeISO()] = { ...hoje };

    const limite = Date.now() - DIAS_HISTORICO * 86400000;
    for (const dia of Object.keys(g.dias)) if (new Date(dia).getTime() < limite) delete g.dias[dia];
    salvarHistorico(db);

    const total = {};
    for (const contagens of Object.values(g.dias)) {
        for (const [id, n] of Object.entries(contagens)) total[id] = (total[id] || 0) + Number(n || 0);
    }
    return total;
}

const idsDoParticipante = (p) => [p.id, p.lid, p.jid, p.phoneNumber, p.phoneNumberJid].filter(Boolean).map(String);
const numeroDe = (jid) => String(jid || "").split(":")[0].split("@")[0];

/* ───────────── textos ───────────── */

const DEBOCHE_MARCAR = [
    "Acordem, bando de fantasma 👻",
    "Visualizou? Então responde 🙄",
    "Quem sumir agora leva bronca 😏",
    "Só passando pra lembrar que o grupo existe~ 🥱"
];

const INDIRETAS = [
    "Se o seu nome não apareceu na lista, é porque você nunca apareceu por aqui~ 👀 Mas eu te marquei mesmo assim, de forma invisível. Eu vejo tudo, senpai.",
    "Quem não apareceu aí em cima nunca deu as caras por aqui. Foi marcado(a) em modo fantasma: a notificação chegou, o nome não. 👻",
    "Não achou seu nome? Então o grupo te conhece só pelo número do convite. Marquei você no invisível, não precisa agradecer~ 😏",
    "Os invisíveis existem, e a Nagatoro sabe quem são. Recebeu a notificação sem aparecer na lista? Pois é, vive de bastidores. 🎭"
];

const MEDALHAS = ["🥇", "🥈", "🥉"];
const barra = (pct) => { const c = Math.round(pct / 10); return "█".repeat(c) + "░".repeat(10 - c); };
const sortear = (l) => l[Math.floor(Math.random() * l.length)];

function saudacao() {
    const h = Number(new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo", hour: "2-digit", hour12: false })) % 24;
    return h < 5 ? "🌙 Boa madrugada" : h < 12 ? "☀️ Bom dia" : h < 18 ? "🌤️ Boa tarde" : "🌙 Boa noite";
}

/* ───────────── comando ───────────── */

async function marcarTodos(sock, msg, args, ctx = {}) {
    const from = ctx.from || msg.key.remoteJid;
    const sender = ctx.sender || msg.key.participant || msg.key.remoteJid;
    const senderTelefone = msg.key.participantAlt || sender;

    const meta = await sock.groupMetadata(from);
    const participantes = meta.participants || [];
    const botNumero = numeroDe(sock.user?.id);
    const botLid = numeroDe(sock.user?.lid);
    const ehBot = (p) => idsDoParticipante(p).some(id => [botNumero, botLid].filter(Boolean).includes(numeroDe(id)));

    const mensagemBase = (args || []).join(" ").trim() || sortear(DEBOCHE_MARCAR);
    const atividade = atividadeDoGrupo(from);

    // pontuação de cada membro (soma as chaves que batem com qualquer id dele)
    const membros = participantes.filter(p => !ehBot(p)).map((p, ordem) => {
        const ids = idsDoParticipante(p);
        const msgs = Object.entries(atividade).reduce((s, [id, n]) => s + (ids.includes(id) ? n : 0), 0);
        return { p, msgs, ordem };
    });

    const ativos = membros.filter(m => m.msgs > 0).sort((a, b) => b.msgs - a.msgs || a.ordem - b.ordem);
    const semDados = ativos.length === 0;

    // sem nenhum registro ainda: todo mundo aparece (não dá pra saber quem fala)
    const visiveis = semDados ? membros.slice(0, LIMITE_LISTA) : ativos.slice(0, LIMITE_LISTA);
    const idsVisiveis = new Set(visiveis.map(m => m.p.id));
    const invisiveis = membros.filter(m => !idsVisiveis.has(m.p.id));

    const admins = participantes.filter(p => !!p.admin).length;
    const total = membros.length;
    const pctAtivos = total ? Math.round((ativos.length / total) * 100) : 0;

    // ── monta o card em texto ──
    // 📦 MESMO FORMATO DO MENU (menu-texto.js): caixinhas ╭━〔 〕 ┃ │ ╰, títulos em
    // negrito unicode e frase na citação ">". Sai com __semEstilo para o
    // estilo-texto NÃO apagar as caixinhas (igual o menu faz).
    const negrito = (t) => String(t).normalize("NFD").replace(/[A-Za-z0-9]/g, (c) => {
        const n = c.charCodeAt(0);
        if (n >= 65 && n <= 90) return String.fromCodePoint(0x1D5D4 + n - 65);
        if (n >= 97 && n <= 122) return String.fromCodePoint(0x1D5EE + n - 97);
        return String.fromCodePoint(0x1D7EC + n - 48);
    });
    const quebrar = (txt, max = 30) => {
        const linhas = []; let atual = "";
        for (const palavra of String(txt).split(/\s+/)) {
            if (atual && (atual + " " + palavra).length > max) { linhas.push(atual); atual = palavra; }
            else atual = atual ? `${atual} ${palavra}` : palavra;
        }
        if (atual) linhas.push(atual);
        return linhas;
    };
    const secao = (emoji, titulo, linhas) => [`╭─〔 ${emoji} ${negrito(titulo)} 〕`, ...linhas.map(l => `│ ${l}`), "╰────────────"].join("\n");

    const topo = [
        `╭━〔 📢 ${negrito("ATENÇÃO")} 〕`,
        `┃ 🏷️ ${String(meta.subject || "Grupo")}`,
        `┃ ${saudacao()}, pessoal!`,
        `┃ 👥 ${negrito("Membros")} ${total}`,
        "╰━━━━━━━━━━━━",
        `> 💜 ${mensagemBase}`
    ].join("\n");

    const resumo = [`❖ 🛡️ ${admins} ${admins === 1 ? "ADM" : "ADMs"}`];
    if (!semDados) {
        resumo.push(`❖ 🔥 ${ativos.length} ativos · 👻 ${total - ativos.length} no silêncio`);
        resumo.push(`❖ 📈 ${barra(pctAtivos)} ${pctAtivos}%`);
    } else {
        resumo.push("❖ 📭 Sem registro de atividade ainda");
    }

    const pessoas = visiveis.map((m, i) => `${semDados ? "🧣" : (MEDALHAS[i] || "🔥")}${m.p.admin ? "🛡️" : ""} @${numeroDe(m.p.id)}`);
    if (!semDados && ativos.length > LIMITE_LISTA) pessoas.push(`➕ ${ativos.length - LIMITE_LISTA} ativos marcados sem aparecer`);

    const blocos = [topo, secao("📊", "RELATÓRIO", resumo), secao(semDados ? "👥" : "🏆", semDados ? "MEMBROS" : "MAIS ATIVOS", pessoas)];

    if (invisiveis.length) {
        blocos.push(secao("👻", "INVISÍVEIS", [
            `❖ 🫥 ${invisiveis.length} ${invisiveis.length === 1 ? "pessoa marcada" : "pessoas marcadas"}`,
            " ╰ sem aparecer aqui."
        ]));
        blocos.push(secao("💭", "RECADINHO", quebrar(sortear(INDIRETAS), 30).map(l => `_${l}_`)));
    }

    // rodapé: bot + dono (nome do dono ABAIXO do nome da bot).
    // 🔗 Canal e criador NÃO vão escritos no texto: saem como BOTÕES de URL
    // (1 toque abre direto), do mesmo jeito do marcar antigo (botaoUrl + enviarNativeFlow).
    blocos.push([`╭━〔 🖤 ${negrito(config.BOT_NAME || "Nagatoro")} 〕`, `┃ 🌹 ${config.OWNER_NAME}`, "╰━━━━━━━━━━━━"].join("\n"));
    const texto = blocos.join("\n\n");

    // todos são marcados: os visíveis aparecem no texto, os outros só notificam
    const mencoes = [...new Set([sender, senderTelefone, ...participantes.map(p => p.id)])];

    let mb = null, linkCanal = config.CHANNEL_URL || "", linkCriador = "";
    try {
        mb = require("../menuBotoes/menuBotoes");
        linkCanal = mb.obterLinkCanalConfig() || linkCanal;
        linkCriador = mb.linkFalarComCriador() || "";
    } catch (e) {
        console.error("⚠️ marcar: não consegui carregar o menuBotoes:", e?.message || e);
    }

    const botoes = [];
    if (mb && linkCanal) botoes.push(mb.botaoUrl("📢 ENTRAR NO CANAL", linkCanal));
    if (mb && linkCriador) botoes.push(mb.botaoUrl("👑 FALAR COM O CRIADOR", linkCriador));

    if (botoes.length) {
        try {
            return await mb.enviarNativeFlow(sock, from, {
                text: texto,
                footer: config.BOT_NAME || "Nagatoro",
                quoted: msg,
                mentions: mencoes,
                buttons: botoes
            });
        } catch (e) {
            console.error("⚠️ marcar: botões falharam, enviando só o texto:", e?.message || e);
        }
    }

    // plano B (só se o botão falhar): texto puro, com os links no fim pra não se perderem
    const extra = [];
    if (linkCanal) extra.push(`> 📢 Canal: ${linkCanal}`);
    if (linkCriador) extra.push(`> 👑 Criador: ${linkCriador}`);
    return sock.sendMessage(from, { text: extra.length ? `${texto}\n${extra.join("\n")}` : texto, mentions: mencoes, __semEstilo: true }, { quoted: msg });
}

module.exports = { marcarTodos };
