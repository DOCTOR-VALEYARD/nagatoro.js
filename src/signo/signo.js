// src/signo/signo.js
// Horóscopo do dia: puxa de API pública (inglês), traduz pro português,
// guarda em cache por signo/dia e, se tudo falhar, usa as frases locais (dvcld).
const config = require("../../config");
const fs = require("fs");
const path = require("path");
const axios = require("axios");
const mensagens = require("../dvcld/dvcld");

const SIGNOS = {
    aries:       { en: "aries",       simbolo: "♈", nome: "Áries" },
    touro:       { en: "taurus",      simbolo: "♉", nome: "Touro" },
    gemeos:      { en: "gemini",      simbolo: "♊", nome: "Gêmeos" },
    cancer:      { en: "cancer",      simbolo: "♋", nome: "Câncer" },
    leao:        { en: "leo",         simbolo: "♌", nome: "Leão" },
    virgem:      { en: "virgo",       simbolo: "♍", nome: "Virgem" },
    libra:       { en: "libra",       simbolo: "♎", nome: "Libra" },
    escorpiao:   { en: "scorpio",     simbolo: "♏", nome: "Escorpião" },
    sagitario:   { en: "sagittarius", simbolo: "♐", nome: "Sagitário" },
    capricornio: { en: "capricorn",   simbolo: "♑", nome: "Capricórnio" },
    aquario:     { en: "aquarius",    simbolo: "♒", nome: "Aquário" },
    peixes:      { en: "pisces",      simbolo: "♓", nome: "Peixes" },
};

// aceita também o nome em inglês e apelidos comuns
const APELIDOS = {
    aries: "aries", taurus: "touro", gemini: "gemeos", cancer: "cancer", leo: "leao",
    virgo: "virgem", libra: "libra", scorpio: "escorpiao", escorpio: "escorpiao",
    sagittarius: "sagitario", sagitarius: "sagitario", capricorn: "capricornio",
    aquarius: "aquario", pisces: "peixes", peixe: "peixes", gemeo: "gemeos",
};

const CORES = ["🔴 Vermelho", "🟢 Verde", "🟡 Amarelo", "🔵 Azul", "🟠 Laranja", "🟣 Roxo",
    "🩷 Rosa", "⚪ Branco", "⚫ Preto", "🟤 Marrom", "💛 Dourado", "🩵 Turquesa", "🤍 Prata", "💜 Lilás"];

const ZOEIRAS = [
    "Se der errado, a culpa é de Mercúrio, não sua. Talvez.",
    "Os astros falaram. Se vai ouvir, aí já é problema seu.",
    "Lembrando: horóscopo não paga boleto.",
    "Hoje o universo tá do seu lado. Ou pelo menos não tá contra.",
    "Se nada disso acontecer, finge que aconteceu.",
    "Signo não é desculpa pra responder seco no zap.",
    "Os planetas alinharam, agora alinha tua vida também.",
    "Leu? Agora vai beber água e parar de culpar o signo.",
];

const VERSOS = [
    "“Entrega o teu caminho ao Senhor; confia nele, e ele tudo fará.” — Salmos 37:5",
    "“Tudo posso naquele que me fortalece.” — Filipenses 4:13",
    "“O choro pode durar uma noite, mas a alegria vem pela manhã.” — Salmos 30:5",
    "“Lâmpada para os meus pés é a tua palavra.” — Salmos 119:105",
    "“Não temas, porque eu sou contigo.” — Isaías 41:10",
];

// cache: { "aries|2026-11-06": { texto, fonte } }
const CACHE = new Map();

function hojeBR() {
    // data no fuso de Brasília (YYYY-MM-DD)
    return new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
}

// número pseudo-aleatório fixo por (signo + dia): muda todo dia, igual pra todo mundo no mesmo dia
function semente(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
}

function normalizar(s) {
    const n = String(s || "").trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z]/g, "");
    if (SIGNOS[n]) return n;
    return APELIDOS[n] || null;
}

// tenta achar o texto da previsão em qualquer formato de JSON
function extrairTexto(d) {
    if (!d) return null;
    if (typeof d === "string") return d.length > 30 ? d : null;
    const campos = ["horoscope_data", "horoscope", "prediction", "description", "text", "reading"];
    for (const c of campos) if (typeof d[c] === "string" && d[c].length > 30) return d[c];
    for (const k of ["data", "result", "results"]) {
        if (d[k]) { const t = extrairTexto(Array.isArray(d[k]) ? d[k][0] : d[k]); if (t) return t; }
    }
    return null;
}

async function buscarIngles(en) {
    // todas ao mesmo tempo: vale a primeira que responder com texto
    const pega = async (req) => { const r = await req; const t = extrairTexto(r.data); if (!t) throw new Error("vazio"); return t.trim(); };
    const H = { timeout: 7000, headers: { "User-Agent": "Mozilla/5.0" } };
    return Promise.any([
        pega(axios.get(`https://horoscope-app-api.vercel.app/api/v1/get-horoscope/daily?sign=${en}&day=TODAY`, H)),
        pega(axios.get(`https://freehoroscopeapi.com/api/v1/get-horoscope/daily?sign=${en}`, H)),
        pega(axios.get(`https://freehoroscopeapi.com/api/v1/daily?sign=${en}`, H)),
        pega(axios.get(`https://ohmanda.com/api/horoscope/${en}/`, H)),
        pega(axios.post(`https://aztro.sameerkumar.website/?sign=${en}&day=today`, {}, H)),
    ]).catch(() => null);
}

async function traduzir(texto) {
    try {
        const r = await axios.get(
            `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=pt&dt=t&q=${encodeURIComponent(texto)}`,
            { timeout: 7000 }
        );
        const out = r.data[0].map(x => x[0]).join("").trim();
        return out || null;
    } catch { return null; }
}

async function previsaoDoDia(chave) {
    const dia = hojeBR();
    const id = `${chave}|${dia}`;
    if (CACHE.has(id)) return CACHE.get(id);

    // limpa cache de dias anteriores
    for (const k of CACHE.keys()) if (!k.endsWith(dia)) CACHE.delete(k);

    let res = null;
    // 0) varredura no site (João Bidu), igual notícia: texto em português, cor, palpite e link
    try {
        const site = await require("../apis-publicas/apis-publicas").horoscopoSite(SIGNOS[chave].nome);
        if (site) { res = { texto: site.texto, online: "site", site }; CACHE.set(id, res); return res; }
    } catch {}
    const ingles = await buscarIngles(SIGNOS[chave].en);
    if (ingles) {
        const pt = await traduzir(ingles);
        if (pt) res = { texto: pt, online: true };
    }
    if (!res) {
        // reserva 1: a IA grátis da Nagatoro escreve o horóscopo do dia (já em português)
        const [a, m, d] = dia.split("-");
        const txt = await require("../apis-publicas/apis-publicas").horoscopoIA(SIGNOS[chave].nome, `${d}/${m}/${a}`);
        if (txt) res = { texto: txt, online: "ia" };
        if (res) { CACHE.set(id, res); return res; }
    }
    if (!res) {
        // reserva 2: frase local, mas fixa no dia (não muda a cada comando)
        const lista = mensagens[chave] || [];
        const rnd = semente(`frase|${id}`);
        res = { texto: lista.length ? lista[Math.floor(rnd() * lista.length)] : "Os astros tão de folga hoje. Tenta mais tarde.", online: false };
        // não guarda a reserva por muito tempo: deixa tentar a API de novo na próxima
        return res;
    }
    CACHE.set(id, res);
    return res;
}

// ═════════════ 📚 dados reais de cada signo ═════════════
const INFO = {
    aries:       { elemento: "Fogo",  regente: "Marte",    periodo: "21/03 a 19/04", modo: "cardinal" },
    touro:       { elemento: "Terra", regente: "Vênus",    periodo: "20/04 a 20/05", modo: "fixo" },
    gemeos:      { elemento: "Ar",    regente: "Mercúrio", periodo: "21/05 a 20/06", modo: "mutável" },
    cancer:      { elemento: "Água",  regente: "Lua",      periodo: "21/06 a 22/07", modo: "cardinal" },
    leao:        { elemento: "Fogo",  regente: "Sol",      periodo: "23/07 a 22/08", modo: "fixo" },
    virgem:      { elemento: "Terra", regente: "Mercúrio", periodo: "23/08 a 22/09", modo: "mutável" },
    libra:       { elemento: "Ar",    regente: "Vênus",    periodo: "23/09 a 22/10", modo: "cardinal" },
    escorpiao:   { elemento: "Água",  regente: "Plutão",   periodo: "23/10 a 21/11", modo: "fixo" },
    sagitario:   { elemento: "Fogo",  regente: "Júpiter",  periodo: "22/11 a 21/12", modo: "mutável" },
    capricornio: { elemento: "Terra", regente: "Saturno",  periodo: "22/12 a 19/01", modo: "cardinal" },
    aquario:     { elemento: "Ar",    regente: "Urano",    periodo: "20/01 a 18/02", modo: "fixo" },
    peixes:      { elemento: "Água",  regente: "Netuno",   periodo: "19/02 a 20/03", modo: "mutável" },
};
const EMOJI_ELEMENTO = { Fogo: "🔥", Terra: "🌿", Ar: "🌬️", "Água": "🌊" };
const PAR_ELEMENTO = { Fogo: "Ar", Ar: "Fogo", Terra: "Água", "Água": "Terra" };

function listaSignos() {
    return Object.values(SIGNOS).map(s => `${s.simbolo} ${s.nome}`).join("  ");
}
function limpar(t, max = 400) {
    return String(t || "").replace(/[*_`]/g, "").replace(/\s+/g, " ").trim().slice(0, max);
}
function extrairJSON(t) {
    const s = String(t || ""); const i = s.indexOf("{"), f = s.lastIndexOf("}");
    if (i < 0 || f <= i) return null;
    try { return JSON.parse(s.slice(i, f + 1)); } catch { return null; }
}
const pct = (v, padrao) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.max(10, Math.min(99, n)) : padrao; };
async function perguntarIA(sistema, pedido, opcoes = {}) {
    try {
        const { chamarIA } = require("../nagatoro-ia/nagatoro-ia");
        return extrairJSON(await chamarIA([{ role: "system", content: sistema }, { role: "user", content: pedido }], config.AI_MODEL, opcoes));
    } catch { return null; }
}
function signoPorElemento(elemento, menos, rnd) {
    const ops = Object.keys(INFO).filter(k => k !== menos && INFO[k].elemento === PAR_ELEMENTO[elemento]);
    return ops[Math.floor(rnd() * ops.length)] || ops[0];
}

// ═════════════ 🧠 leitura completa do dia (IA + texto do site) ═════════════
const LEITURA = new Map(); // "aries|2026-11-16" -> leitura
async function leituraDoDia(chave) {
    const dia = hojeBR(), id = `${chave}|${dia}`;
    if (LEITURA.has(id)) return LEITURA.get(id);
    for (const k of LEITURA.keys()) if (!k.endsWith(dia)) LEITURA.delete(k);

    const s = SIGNOS[chave], inf = INFO[chave];
    const base = await previsaoDoDia(chave); // site → API → IA → frase local
    const rnd = semente(`sorte|${chave}|${dia}`);
    const [a, m, d] = dia.split("-");

    const j = await perguntarIA(
        "Você é uma astróloga profissional que escreve horóscopo de entretenimento em português do Brasil. Texto claro, elegante e positivo, sem prometer nada certo. Responde só JSON válido.",
        `Horóscopo de HOJE (${d}/${m}/${a}) para ${s.nome} (elemento ${inf.elemento}, regente ${inf.regente}, signo ${inf.modo}).\n` +
        `Use como base esta previsão do dia (pode reescrever e completar): "${limpar(base.texto, 600)}"\n\n` +
        "Responda SÓ com este JSON (cada texto com 1 a 2 frases, sem emojis, sem markdown):\n" +
        '{"geral":"","amor":"","trabalho":"","dinheiro":"","bemestar":"","conselho":"","combina":"nome de UM signo que combina hoje","evite":"algo curto pra evitar hoje",' +
        '"energia":0,"amor_pct":0,"dinheiro_pct":0,' +
        '"frase":"uma frase curtinha da Nagatoro (personagem fofa e levemente debochada) falando com quem pediu, chamando de senpai, sem ofender e sem chamar de burro"}\n' +
        "As porcentagens (10 a 99) TÊM que combinar com o que você escreveu em cada área."
    );

    let leitura;
    if (j && j.geral) {
        const comb = normalizar(String(j.combina || "").split(/[\s,]/)[0]);
        leitura = {
            fonte: base.online === "site" ? `${base.site.fonte} + IA Nagatoro` : "IA Nagatoro",
            geral: limpar(j.geral), amor: limpar(j.amor), trabalho: limpar(j.trabalho), dinheiro: limpar(j.dinheiro),
            bemestar: limpar(j.bemestar), conselho: limpar(j.conselho, 200), evite: limpar(j.evite, 120),
            combina: comb && comb !== chave ? comb : signoPorElemento(inf.elemento, chave, rnd),
            energia: pct(j.energia, 60), amorPct: pct(j.amor_pct, 60), granaPct: pct(j.dinheiro_pct, 60),
            frase: limpar(j.frase, 180).replace(/burrinh/gi, "doidinh"),
        };
    } else {
        // IA fora do ar: mantém a previsão do site, com números fixos do dia
        leitura = {
            fonte: base.online === "site" ? base.site.fonte : "Previsão do dia",
            geral: limpar(base.texto, 500), combina: signoPorElemento(inf.elemento, chave, rnd),
            energia: 40 + Math.floor(rnd() * 56), amorPct: 25 + Math.floor(rnd() * 70), granaPct: 20 + Math.floor(rnd() * 75),
            frase: ZOEIRAS[Math.floor(rnd() * ZOEIRAS.length)], semIA: true,
        };
        LEITURA.set(id, leitura); setTimeout(() => LEITURA.delete(id), 15 * 60 * 1000); // tenta a IA de novo depois
        return Object.assign(leitura, extrasDoDia(chave, base, rnd));
    }
    Object.assign(leitura, extrasDoDia(chave, base, rnd));
    // 🔗 mesmos números do $signos (todos) se ele já foi gerado hoje
    const T = TODAS.get(hojeBR())?.[chave];
    if (T) Object.assign(leitura, { energia: T.energia, amorPct: T.amorPct, granaPct: T.granaPct, combina: T.combina });
    LEITURA.set(id, leitura);
    return leitura;
}

// ═════════════ 🔮 TODOS OS SIGNOS (uma IA só pros 12, cache do dia) ═════════════
const TODAS = new Map(); // "2026-11-18" -> { aries: {...}, touro: {...} }
let _gerandoTodas = null;
async function todasDoDia() {
    const dia = hojeBR();
    if (TODAS.has(dia)) return TODAS.get(dia);
    if (_gerandoTodas) return _gerandoTodas;
    _gerandoTodas = (async () => {
        for (const k of TODAS.keys()) if (k !== dia) TODAS.delete(k);
        const chaves = Object.keys(SIGNOS);
        const bases = await Promise.all(chaves.map(k => previsaoDoDia(k).catch(() => ({ texto: "" }))));
        const [a, m, d] = dia.split("-");
        const j = await perguntarIA(
            "Você é uma astróloga profissional que escreve horóscopo de entretenimento em português do Brasil. Texto claro, elegante e positivo, sem prometer nada certo. Responde só JSON válido.",
            `Horóscopo de HOJE (${d}/${m}/${a}) para os 12 signos. Use como base a previsão de cada um (pode reescrever e completar):\n` +
            chaves.map((k, i) => `- ${k} = ${SIGNOS[k].nome} (${INFO[k].elemento}, regente ${INFO[k].regente}): "${limpar(bases[i].texto, 280)}"`).join("\n") +
            "\n\nResponda SÓ com um JSON com as 12 chaves exatamente assim (aries, touro, gemeos, cancer, leao, virgem, libra, escorpiao, sagitario, capricornio, aquario, peixes), " +
            "cada uma no formato (textos de 1 frase, sem emojis, sem markdown):\n" +
            '{"aries":{"geral":"","amor":"","trabalho":"","conselho":"","combina":"nome de UM signo","energia":0,"amor_pct":0,"dinheiro_pct":0}, ...}\n' +
            "As porcentagens (10 a 99) TÊM que combinar com o texto de cada signo, e precisam variar entre os signos.",
            { limiteMs: 120000 }
        );
        const out = {};
        chaves.forEach((k, i) => {
            const e = (j && (j[k] || j[SIGNOS[k].nome] || j[SIGNOS[k].nome.toLowerCase()])) || {};
            const rnd = semente(`sorte|${k}|${dia}`);
            const L = LEITURA.get(`${k}|${dia}`); // se o signo já foi pedido sozinho hoje, mantém os números
            const comb = normalizar(String(e.combina || "").split(/[\s,]/)[0]);
            out[k] = {
                geral: limpar(e.geral, 260) || limpar(bases[i].texto, 260),
                amor: limpar(e.amor, 200), trabalho: limpar(e.trabalho, 200), conselho: limpar(e.conselho, 160),
                combina: L?.combina || (comb && comb !== k ? comb : signoPorElemento(INFO[k].elemento, k, rnd)),
                energia: L?.energia ?? pct(e.energia, 40 + Math.floor(rnd() * 56)),
                amorPct: L?.amorPct ?? pct(e.amor_pct, 25 + Math.floor(rnd() * 70)),
                granaPct: L?.granaPct ?? pct(e.dinheiro_pct, 20 + Math.floor(rnd() * 75)),
            };
        });
        if (j) TODAS.set(dia, out);
        return out;
    })().finally(() => { _gerandoTodas = null; });
    return _gerandoTodas;
}

async function enviarTodos(sock, from, msg) {
    try { await sock.sendMessage(from, { react: { text: "🔮", key: msg.key } }); } catch {}
    const remetente = msg.key.participant || msg.key.remoteJid;
    const [a, m, d] = hojeBR().split("-");
    const dataBR = `${d}/${m}/${a}`;
    const T = await todasDoDia();
    const lista = Object.keys(SIGNOS).map(k => ({ chave: k, ...SIGNOS[k], ...INFO[k], ...T[k], combinaNome: SIGNOS[T[k].combina]?.nome || "" }));

    let card = null;
    try { card = await require("./signo-card").criarCardTodos({ data: dataBR, lista }); } catch (e) { console.error("signo card (todos):", e?.message || e); }
    const destaque = [...lista].sort((x, y) => (y.energia + y.amorPct + y.granaPct) - (x.energia + x.amorPct + x.granaPct))[0];
    await enviar(sock, from, msg, card,
`🔮 *HORÓSCOPO DO DIA — TODOS OS SIGNOS*
📅 ${dataBR}  •  👤 Pra: @${remetente.split("@")[0]}

⭐ *Signo em alta hoje:* ${destaque.simbolo} ${destaque.nome}
📜 A previsão completa de cada signo vem logo abaixo.
🔎 Detalhes de um signo: *${config.PREFIX}signo leão*`, [remetente]);

    const blocos = lista.map(s =>
`${s.simbolo} *${s.nome.toUpperCase()}*  ·  ${EMOJI_ELEMENTO[s.elemento] || "✨"} ${s.elemento}  ·  🪐 ${s.regente}
> 🌟 ${s.geral}${s.amor ? `\n> ❤️ ${s.amor}` : ""}${s.trabalho ? `\n> 💼 ${s.trabalho}` : ""}${s.conselho ? `\n> 🎯 ${s.conselho}` : ""}
⚡ ${s.energia}%  •  ❤️ ${s.amorPct}%  •  💸 ${s.granaPct}%${s.combinaNome ? `  •  🤝 ${s.combinaNome}` : ""}`);
    await sock.sendMessage(from, {
        text: `📜 *PREVISÃO COMPLETA — ${dataBR}*\n\n${blocos.join("\n\n━━━━━━━━━━━━━━\n\n")}\n\n✨ Previsão do dia · só diversão\n🤍 ${config.BOT_NAME}`
    }, { quoted: msg });
}
function extrasDoDia(chave, base, rnd) {
    const site = base.site;
    return {
        numero: site && site.palpite && site.palpite.length ? site.palpite.slice(0, 3).join(", ") : String(1 + Math.floor(rnd() * 60)),
        cor: site && site.cor ? site.cor.charAt(0) + site.cor.slice(1).toLowerCase() : CORES[Math.floor(rnd() * CORES.length)].replace(/^\S+\s/, ""),
        hora: `${String(6 + Math.floor(rnd() * 17)).padStart(2, "0")}:${String(Math.floor(rnd() * 60)).padStart(2, "0")}`,
        verso: VERSOS[Math.floor(rnd() * VERSOS.length)],
        link: site ? site.link : null,
    };
}

// ═════════════ 💞 compatibilidade ═════════════
const COMPAT = new Map();
function nivelCompat(p) { return p >= 85 ? "Combinação de alma" : p >= 70 ? "Muito boa" : p >= 55 ? "Dá liga" : "Desafiadora"; }
async function compatibilidade(ka, kb) {
    const id = [ka, kb].sort().join("+");
    if (COMPAT.has(id)) return COMPAT.get(id);
    const A = INFO[ka], B = INFO[kb];
    const rnd = semente(`compat|${id}`);
    const faixa = ka === kb ? [78, 92] : A.elemento === B.elemento ? [82, 95] : PAR_ELEMENTO[A.elemento] === B.elemento ? [72, 90] : [45, 70];
    const porcentagem = faixa[0] + Math.floor(rnd() * (faixa[1] - faixa[0] + 1));
    const amor = Math.max(10, Math.min(99, porcentagem + Math.floor(rnd() * 15) - 7));
    const amizade = Math.max(10, Math.min(99, porcentagem + Math.floor(rnd() * 15) - 5));

    const j = await perguntarIA(
        "Você é uma astróloga profissional que escreve compatibilidade de signos (entretenimento) em português do Brasil. Texto claro, elegante e equilibrado. Responde só JSON válido.",
        `Compatibilidade entre ${SIGNOS[ka].nome} (${A.elemento}, regente ${A.regente}) e ${SIGNOS[kb].nome} (${B.elemento}, regente ${B.regente}).\n` +
        `Notas já definidas: geral ${porcentagem}%, amor ${amor}%, amizade ${amizade}% — o texto TEM que combinar com elas.\n` +
        "Responda SÓ com este JSON (cada texto 1 a 2 frases, sem emojis, sem markdown):\n" +
        '{"resumo":"","amor":"","amizade":"","trabalho":"","ponto_forte":"","cuidado":"","frase":"frase curtinha da Nagatoro (fofa e levemente debochada) chamando de senpai, sem ofender"}'
    );
    const r = {
        porcentagem, amor, amizade, nivel: nivelCompat(porcentagem),
        resumo: limpar(j?.resumo) || `${A.elemento} com ${B.elemento}: ${porcentagem >= 70 ? "uma dupla que se entende com facilidade" : "uma dupla que precisa de paciência e diálogo"}.`,
        amorTxt: limpar(j?.amor), amizadeTxt: limpar(j?.amizade), trabalho: limpar(j?.trabalho),
        forte: limpar(j?.ponto_forte, 200), cuidado: limpar(j?.cuidado, 200),
        frase: limpar(j?.frase, 180).replace(/burrinh/gi, "doidinh"),
    };
    if (j) COMPAT.set(id, r);
    return r;
}

// ═════════════ 📤 envio ═════════════
async function enviar(sock, from, msg, card, legenda, mencoes) {
    if (card) {
        try { return await sock.sendMessage(from, { image: card, caption: legenda, mentions: mencoes }, { quoted: msg }); } catch {}
    }
    const caminhoImagem = path.join(__dirname, "../midias/imagens/menu.png");
    if (fs.existsSync(caminhoImagem)) return sock.sendMessage(from, { image: fs.readFileSync(caminhoImagem), caption: legenda, mentions: mencoes }, { quoted: msg });
    return sock.sendMessage(from, { text: legenda, mentions: mencoes }, { quoted: msg });
}
const bloco = (titulo, texto) => texto ? `${titulo}\n> ${texto}\n\n` : "";

class Cassi {
    static async getHoroscope(sock, from, msg, sign) {
        const P = config.PREFIX;
        const pedido = String(sign || "").trim();
        if (/^(todos|todas|tds|geral|12)$/i.test(pedido)) return enviarTodos(sock, from, msg);
        if (!pedido) {
            return sock.sendMessage(from, {
                text: `🔮 *HORÓSCOPO DO DIA*\n\n▸ *${P}signo leão* — previsão do dia\n▸ *${P}signo áries leão* — compatibilidade\n▸ *${P}signos* — horóscopo de todos os signos\n\n${listaSignos()}`
            }, { quoted: msg });
        }
        const achados = pedido.split(/[\s,+&/]+|\be\b|\bcom\b|\bx\b/i).map(normalizar).filter(Boolean).slice(0, 2);
        if (!achados.length) {
            return sock.sendMessage(from, { text: `❌ Não encontrei o signo "${pedido}".\nEscolha um destes:\n\n${listaSignos()}` }, { quoted: msg });
        }

        try { await sock.sendMessage(from, { react: { text: "🔮", key: msg.key } }); } catch {}
        const remetente = msg.key.participant || msg.key.remoteJid;
        const idUsuario = remetente.split("@")[0];
        const [a, m, d] = hojeBR().split("-");
        const dataBR = `${d}/${m}/${a}`;

        // 💞 dois signos → compatibilidade
        if (achados.length === 2) {
            const [ka, kb] = achados, A = SIGNOS[ka], B = SIGNOS[kb];
            const c = await compatibilidade(ka, kb);
            let card = null;
            try {
                card = await require("./signo-card").criarCardCompatibilidade({
                    a: { ...A, ...INFO[ka] }, b: { ...B, ...INFO[kb] }, porcentagem: c.porcentagem, nivel: c.nivel, amor: c.amor, amizade: c.amizade,
                });
            } catch (e) { console.error("signo card:", e?.message || e); }
            const legenda =
`💞 *COMPATIBILIDADE*
${A.simbolo} *${A.nome}*  +  ${B.simbolo} *${B.nome}*
👤 Pra: @${idUsuario}

📊 *${c.porcentagem}%* — ${c.nivel}
❤️ Amor ${c.amor}%  •  🤝 Amizade ${c.amizade}%

${bloco("🌟 *Resumo*", c.resumo)}${bloco("❤️ *No amor*", c.amorTxt)}${bloco("🤝 *Na amizade*", c.amizadeTxt)}${bloco("💼 *No trabalho*", c.trabalho)}${c.forte ? `✅ *Ponto forte:* ${c.forte}\n` : ""}${c.cuidado ? `⚠️ *Cuidado:* ${c.cuidado}\n` : ""}${c.frase ? `\n💜 _${c.frase}_\n` : ""}
✨ Compatibilidade dos signos · só diversão
🤍 ${config.BOT_NAME}`;
            return enviar(sock, from, msg, card, legenda, [remetente]);
        }

        // 🔮 um signo → horóscopo do dia completo
        const chave = achados[0], s = SIGNOS[chave], inf = INFO[chave];
        const L = await leituraDoDia(chave);
        const comb = SIGNOS[L.combina];
        let card = null;
        try {
            card = await require("./signo-card").criarCardSigno({
                simbolo: s.simbolo, nome: s.nome, data: dataBR, periodo: inf.periodo, elemento: inf.elemento, regente: inf.regente,
                energia: L.energia, amor: L.amorPct, grana: L.granaPct, numero: L.numero, cor: L.cor, combina: comb ? comb.nome : "",
            });
        } catch (e) { console.error("signo card:", e?.message || e); }

        const legenda =
`${s.simbolo} *${s.nome.toUpperCase()}* · Horóscopo do dia
📅 ${dataBR}  •  👤 Pra: @${idUsuario}
${EMOJI_ELEMENTO[inf.elemento] || "✨"} ${inf.elemento}  •  🪐 ${inf.regente}  •  🗓️ ${inf.periodo}

${bloco("🌟 *Geral*", L.geral)}${bloco("❤️ *Amor*", L.amor)}${bloco("💼 *Trabalho e estudos*", L.trabalho)}${bloco("💸 *Dinheiro*", L.dinheiro)}${bloco("🧘 *Bem-estar*", L.bemestar)}${L.conselho ? `🎯 *Conselho:* ${L.conselho}\n` : ""}${comb ? `🤝 *Combina hoje com:* ${comb.simbolo} ${comb.nome}\n` : ""}${L.evite ? `⚠️ *Evite:* ${L.evite}\n` : ""}
🍀 Número: *${L.numero}*  •  🎨 ${L.cor}  •  ⏰ ${L.hora}
⚡ Energia ${L.energia}%  •  ❤️ Amor ${L.amorPct}%  •  💸 Grana ${L.granaPct}%
${L.frase ? `\n💜 _${L.frase}_` : ""}
📖 ${L.verso}

✨ ${L.fonte} · só diversão
🤍 ${config.BOT_NAME}`;
        return enviar(sock, from, msg, card, legenda, [remetente]);
    }
}

Cassi.todos = (sock, from, msg) => enviarTodos(sock, from, msg);
module.exports = { Cassi };
