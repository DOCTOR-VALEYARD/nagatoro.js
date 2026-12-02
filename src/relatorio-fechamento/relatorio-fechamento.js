/* =================================================
   NAGATORO — RELATÓRIO DO DIA (antes de fechar o grupo)
   - Guarda as mensagens de TEXTO do dia (quem mandou + texto), no máx. 400 por grupo.
   - Quando o horário automático (.fechar HH:MM ou cronômetro) vai fechar o grupo,
     a Nagatoro manda: CARD (top + assunto) e TEXTO (assuntos, quem mais falou, fofoca).
   - Funciona com a IA ligada ou desligada no grupo (usa a mesma IA grátis/chaves).
   - Desligar no config (opcional): RELATORIO_FECHAR: false
================================================= */

const fs = require("fs");
const path = require("path");
const config = require("../../config");

const ARQ = path.join(__dirname, "../dados/relatorio-fechamento.json");
const MAX_MSGS = 400;

function hoje() {
    const d = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }));
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function dataBR(iso) { const [a, m, d] = String(iso).split("-"); return `${d}/${m}/${a}`; }
function horaBR() { return new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" }); }

let db = {};
try { if (fs.existsSync(ARQ)) db = JSON.parse(fs.readFileSync(ARQ, "utf8")) || {}; } catch { db = {}; }
let sujo = false;
setInterval(() => { if (!sujo) return; sujo = false; try { fs.writeFileSync(ARQ, JSON.stringify(db)); } catch {} }, 30000).unref?.();
function salvarAgora() { sujo = false; try { fs.writeFileSync(ARQ, JSON.stringify(db)); } catch {} }

function dia(grupo) {
    if (!db[grupo] || db[grupo].data !== hoje()) db[grupo] = { data: hoje(), nomes: {}, msgs: [] };
    return db[grupo];
}

/** chamado pra cada mensagem do grupo */
function registrarTextoRelatorio(msg, grupo, autor, body) {
    try {
        if (!grupo?.endsWith("@g.us") || msg?.key?.fromMe) return;
        const texto = String(body || "").replace(/\s+/g, " ").trim();
        if (!texto || texto.startsWith(config.PREFIX) || texto.length < 2) return;
        const d = dia(grupo);
        const j = String(autor || "");
        if (msg.pushName) d.nomes[j] = String(msg.pushName).slice(0, 40);
        d.msgs.push({ j, t: texto.slice(0, 160), h: horaBR() });
        if (d.msgs.length > MAX_MSGS) d.msgs.splice(0, d.msgs.length - MAX_MSGS);
        sujo = true;
    } catch {}
}

function numeroDe(j) { return String(j || "").split("@")[0].split(":")[0]; }

function nomeDe(d, meta, j) {
    if (d.nomes[j]) return d.nomes[j];
    const p = (meta?.participants || []).find(x => [x.id, x.lid, x.jid, x.phoneNumber].filter(Boolean).some(v => String(v) === j));
    const n = String(p?.notify || p?.name || "").trim();
    return n || `+${numeroDe(j)}`;
}

function lerJSON(t) {
    if (!t) return null;
    let s = String(t).replace(/```(?:json)?/gi, "");
    const i = s.indexOf("{");
    if (i < 0) return null;
    s = s.slice(i);
    const f = s.lastIndexOf("}");
    if (f > 0) { try { return JSON.parse(s.slice(0, f + 1)); } catch {} }
    // 🩹 a IA cortou no meio: fecha aspas/listas/chaves que ficaram abertas
    try {
        let r = s.replace(/,\s*"[^"]*"?\s*:?\s*"?[^"{}\[\]]*$/, "");
        const aspas = (r.match(/(?<!\\)"/g) || []).length;
        if (aspas % 2) r += '"';
        const pilha = [];
        for (const c of r) { if (c === "{" || c === "[") pilha.push(c); else if (c === "}" || c === "]") pilha.pop(); }
        while (pilha.length) r += pilha.pop() === "{" ? "}" : "]";
        return JSON.parse(r.replace(/,\s*([}\]])/g, "$1"));
    } catch { return null; }
}

const REGRAS_REL =
    "Regras: use só o que está nas mensagens, não invente nada. Nunca coloque número de telefone, endereço, CPF, senha ou dado pessoal. " +
    "Fofoca é só o que rolou no grupo (brigas, indiretas, casais, dramas), em tom de zoeira, sem humilhar ninguém por aparência, raça, religião ou orientação. " +
    "Família (mãe, filho, filhote, bença) e religião se respeitam: não é fofoca. " +
    `${String(config.ESPOSA_NOME || "Amara Zahra")} é a esposa do criador do bot (a rainha): nunca faça fofoca, deboche ou piada sobre ela; se ela aparecer, fale dela com carinho e respeito. ` +
    "Escreva em português do Brasil.";
const FORMATO_REL =
    '{"assunto":"assunto mais comentado em até 6 palavras","assuntos":["até 5 assuntos do dia, curtos"],' +
    '"resumo":"resumo do dia em 2 ou 3 frases, como uma repórter debochada contando o que rolou",' +
    '"clima":"humor do grupo hoje em até 4 palavras com 1 emoji (ex.: animado e caótico 🔥)",' +
    '"fofoca":"a fofoca do dia em 2 a 4 frases, citando os nomes de quem falou o quê (vazio se não teve fofoca)",' +
    '"frase":{"autor":"nome de quem disse","texto":"a frase mais marcante/engraçada do dia, copiada da conversa"},' +
    '"destaque":"nome de quem mais animou o grupo","comediante":"nome de quem mais fez o grupo rir",' +
    '"dupla":"os 2 nomes que mais conversaram entre si (ex.: Ana e João), vazio se não deu pra saber",' +
    '"fechamento":"1 frase debochada de boa noite pro grupo"}';

// 🤖 IA em PEDAÇOS: cada pedaço da conversa é pequeno (as IAs grátis/públicas aceitam),
// cada IA anota o que rolou naquele pedaço e no fim uma IA junta as anotações no relatório.
async function analisarComIA(d, meta) {
    let chamarIA;
    try { ({ chamarIA } = require("../nagatoro-ia/nagatoro-ia")); } catch { return null; }
    const linhas = d.msgs.map(m => `[${m.h}] ${nomeDe(d, meta, m.j)}: ${m.t}`);
    const pedacos = []; let atual = "";
    for (const l of linhas) {
        if (atual.length + l.length > 3500 && atual) { pedacos.push(atual); atual = ""; }
        atual += l + "\n";
    }
    if (atual) pedacos.push(atual);
    const usar = pedacos.slice(-8); // no máx. 8 pedaços (~28 mil letras)
    const grupoNome = meta?.subject || "Grupo";
    const final = async (conteudo, rotulo) => lerJSON(await chamarIA([
        { role: "system", content: "Você é a Nagatoro, bot de WhatsApp debochada e provocadora, e hoje é a repórter do grupo. " +
            `Com base no que ${rotulo}, faça o relatório do dia. Responda SOMENTE com um JSON válido, sem texto fora dele, no formato: ${FORMATO_REL}. ` + REGRAS_REL },
        { role: "user", content: `Grupo: ${grupoNome}\n${conteudo}` },
    ], config.AI_MODEL, { limiteMs: 60000, semCortar: true, validar: (txt) => !!lerJSON(txt) }));
    try {
        // conversa curta: vai direto, numa chamada só
        if (usar.length === 1) {
            const r = await final(`Mensagens de hoje:\n${usar[0]}`, "rolou nas mensagens de hoje");
            if (r) return r;
        }
        // conversa grande: anota pedaço por pedaço (2 por vez, pra não estourar limite das IAs)
        const notas = new Array(usar.length).fill(null);
        const anotar = async (i) => {
            notas[i] = await chamarIA([
                { role: "system", content: "Você anota o que rolou num trecho de conversa de grupo de WhatsApp. Responda em até 8 tópicos curtos, começando cada um com '- ': " +
                    "assuntos falados; fofocas/dramas/indiretas/casais (com os nomes); a frase mais engraçada ou marcante (com o autor, copiada); quem mais animou; quem mais fez rir; quem conversou com quem. " + REGRAS_REL },
                { role: "user", content: `Trecho ${i + 1} de ${usar.length} (do mais antigo pro mais novo):\n${usar[i]}` },
            ], config.AI_MODEL, { limiteMs: 45000, semCortar: true, validar: (txt) => String(txt).trim().length > 20 }).catch(() => null);
        };
        for (let i = 0; i < usar.length; i += 2) await Promise.all([anotar(i), i + 1 < usar.length ? anotar(i + 1) : null]);
        const ok = notas.map((n, i) => n ? `Trecho ${i + 1}:\n${String(n).slice(0, 900)}` : null).filter(Boolean);
        console.log(`📰 relatório: IA anotou ${ok.length} de ${usar.length} pedaços da conversa`);
        if (ok.length) {
            const r = await final(`Anotações do dia, do mais antigo pro mais novo:\n${ok.join("\n\n")}`, "foi anotado das conversas de hoje");
            if (r) return r;
        }
        console.error("⚠️ relatório: as IAs não conseguiram agora — a Nagatoro vai montar o relatório sozinha (sem IA)");
        return null;
    } catch (e) {
        console.error("⚠️ relatório: erro na IA:", e?.message || e);
        return null;
    }
}

// 🧠 RELATÓRIO SEM IA — a Nagatoro lê as mensagens sozinha e monta assuntos, fofoca, frase e prêmios.
// Sempre funciona (mesmo com todas as IAs fora do ar).
const RE_RISADA = /k{3,}|haha|hehe|rsrs|😂|🤣|💀/i;
const RE_FOFOCA = /\b(fofoca|babado|treta|indireta|ci[uú]me|ciumento|ciumenta|namor\w*|ficou com|ficando|terminou|termin\w+|trai[cç]\w*|traiu|chifre|corno|crush|ex dela|ex dele|meu ex|minha ex|separ\w+|briga\w*|brigou|mentir\w*|mentiu|falsiane|falsa|falso|recalque|invej\w*|v[cs]? viu|fiquei sabendo|ouvi dizer|contaram|soube que|beijou|pegou)\b/i;
const RE_FAMILIA = /\b(m[ãa]e|m[ãa]ezinha|pai|filh\w+|bença|ben[çc][aã]o|deus|v[oó]|tia|tio|irm[ãa]o?)\b/i;
const tirarDados = (x) => String(x || "").replace(/\+?\d[\d\s().-]{7,}\d/g, "•••").replace(/https?:\/\/\S+/gi, "(link)");
function cortarFrase(x, n = 110) { x = tirarDados(x).trim(); return x.length > n ? x.slice(0, n - 1).trim() + "…" : x; }

function analisarSemIA(d, meta) {
    const nome = (j) => nomeDe(d, meta, j);
    const esposa = String(config.ESPOSA_NOME || "").trim().toLowerCase();
    const daRainha = (m) => esposa && (nome(m.j).toLowerCase().includes(esposa.split(" ")[0]) || m.t.toLowerCase().includes(esposa.split(" ")[0]));
    const msgs = d.msgs;
    const nomesBaixos = new Set(Object.values(d.nomes).flatMap(n => String(n).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").split(/\s+/)));
    const palavrasDe = (tx) => (String(tx).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").match(/[a-z]{4,}/g) || [])
        .filter(w => !PALAVRAS_FORA.has(w) && !/^k+$/.test(w) && !/^(haha|hehe|rsrs|kkkk)/.test(w) && !nomesBaixos.has(w));

    // 💬 assuntos: divide o dia em "conversas" (pausa de 25 min ou a cada 40 msgs) e vê do que cada uma falou
    const minutos = (h) => { const [a, b] = String(h || "0:0").split(":").map(Number); return a * 60 + (b || 0); };
    const blocos = []; let bloco = [];
    msgs.forEach((m, i) => {
        if (bloco.length && (minutos(m.h) - minutos(msgs[i - 1].h) > 25 || bloco.length >= 40)) { blocos.push(bloco); bloco = []; }
        bloco.push(m);
    });
    if (bloco.length) blocos.push(bloco);
    const geral = {};
    for (const m of msgs) for (const w of new Set(palavrasDe(m.t))) geral[w] = (geral[w] || 0) + 1;
    const assuntosAch = [];
    for (const b of blocos) {
        if (b.length < 4) continue;
        const cont = {};
        for (const m of b) for (const w of new Set(palavrasDe(m.t))) cont[w] = (cont[w] || 0) + 1;
        const tops = Object.entries(cont).filter(([, q]) => q >= 2).sort((a, b2) => b2[1] - a[1]).slice(0, 2).map(([w]) => w);
        if (!tops.length) continue;
        const gente = [...new Set(b.map(m => nome(m.j)))].slice(0, 3);
        assuntosAch.push({ chave: tops[0], texto: `${tops.join(" e ")} (${b[0].h}, ${gente.join(", ")})`, peso: b.length });
    }
    const vistos = new Set();
    let assuntos = assuntosAch.sort((a, b) => b.peso - a.peso).filter(a => !vistos.has(a.chave) && vistos.add(a.chave)).slice(0, 5);
    if (!assuntos.length) {
        assuntos = Object.entries(geral).filter(([, q]) => q >= 2).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([w, q]) => ({ chave: w, texto: `${w} (${q}x)` }));
    }

    // 😂 quem fez rir: mensagem que veio seguida de risada de OUTRA pessoa
    const risos = {}, frasesRiso = [];
    msgs.forEach((m, i) => {
        if (RE_RISADA.test(m.t) && m.t.replace(/[^a-zà-ú]/gi, "").length < 6) return; // a própria risada não conta
        if (tirarDados(m.t) !== m.t) return; // tem número/link: nunca vira frase do dia
        // conta só reação de risada curta (ex.: "kkkk morri"), não outra piada que veio depois
        const depois = msgs.slice(i + 1, i + 4).filter(x => x.j !== m.j && RE_RISADA.test(x.t) && x.t.replace(/k+|ha|he|rs|[^a-zà-ú]/gi, "").length < 12).length;
        if (depois) { risos[m.j] = (risos[m.j] || 0) + depois; frasesRiso.push({ m, q: depois }); }
    });
    // 💞 dupla: quem mais respondeu quem (mensagens seguidas entre 2 pessoas)
    const pares = {};
    for (let i = 1; i < msgs.length; i++) {
        const a = msgs[i - 1].j, b = msgs[i].j;
        if (a === b) continue;
        const k = [a, b].sort().join("|"); pares[k] = (pares[k] || 0) + 1;
    }
    const parTop = Object.entries(pares).sort((a, b) => b[1] - a[1])[0];
    // ☕ fofoca: mensagens com cara de babado (sem família/religião e sem a rainha)
    const fofocas = msgs.filter(m => RE_FOFOCA.test(m.t) && !RE_FAMILIA.test(m.t) && !daRainha(m) && m.t.length >= 12)
        .slice(-3);
    const contagem = msgs.reduce((o, m) => (o[m.j] = (o[m.j] || 0) + 1, o), {});
    const falador = Object.entries(contagem).sort((a, b) => b[1] - a[1])[0];
    const comediante = Object.entries(risos).sort((a, b) => b[1] - a[1])[0];
    const est = estatisticas(d);
    const risadaPct = msgs.length ? est.risadas / msgs.length : 0;
    const clima = risadaPct > 0.2 ? "zoeira total 😂" : fofocas.length >= 2 ? "cheio de babado ☕" : msgs.length > 150 ? "agitado e caótico 🔥" : est.perguntas > msgs.length * 0.25 ? "curioso e perguntador 🤔" : msgs.length < 30 ? "calminho 😴" : "de boa, conversando 💬";
    const melhorFrase = frasesRiso.sort((a, b) => b.q - a.q).find(x => !daRainha(x.m) && x.m.t.length >= 8)?.m
        || msgs.filter(m => !daRainha(m) && tirarDados(m.t) === m.t && m.t.length >= 25 && m.t.length <= 140 && !RE_FAMILIA.test(m.t)).sort((a, b) => b.t.length - a.t.length)[0];
    const principal = assuntos[0]?.chave;

    const partesResumo = [];
    partesResumo.push(`Hoje o grupo mandou ${msgs.length} mensagens${est.pico ? ` e o pico foi às ${est.pico.hora}h` : ""}`);
    if (principal) partesResumo[0] += `, com o papo girando em torno de "${principal}"`;
    partesResumo[0] += ".";
    if (falador) partesResumo.push(`${nome(falador[0])} não largou o celular${comediante && comediante[0] !== falador[0] ? ` e ${nome(comediante[0])} fez a galera rir` : ""}~`);
    return {
        assunto: principal ? principal.slice(0, 40) : "",
        assuntos: assuntos.map(a => a.texto),
        resumo: partesResumo.join(" "),
        clima,
        fofoca: fofocas.length ? fofocas.map(m => `${nome(m.j)} soltou: "${cortarFrase(m.t)}"`).join("\n") + "\nE eu só anotando tudo, né~ ☕👀" : "",
        frase: melhorFrase ? { autor: nome(melhorFrase.j), texto: cortarFrase(melhorFrase.t, 200) } : null,
        destaque: falador ? nome(falador[0]) : "",
        comediante: comediante ? nome(comediante[0]) : "",
        dupla: parTop && parTop[1] >= 4 ? parTop[0].split("|").map(nome).join(" e ") : "",
        fechamento: "",
        semIA: true,
    };
}

// junta: o que a IA mandou vale; o que faltou, a Nagatoro completa sozinha
function completarRelatorio(ia, off) {
    if (!ia) return off;
    const r = { ...ia };
    for (const k of ["assunto", "resumo", "clima", "fofoca", "destaque", "comediante", "dupla"]) if (!String(r[k] || "").trim() && off[k]) r[k] = off[k];
    if (!Array.isArray(r.assuntos) || !r.assuntos.filter(Boolean).length) r.assuntos = off.assuntos;
    if (!r.frase?.texto && off.frase) r.frase = off.frase;
    return r;
}

// 📈 números do dia tirados das mensagens guardadas (não depende da IA)
const PALAVRAS_FORA = new Set("a o e é de do da dos das que em um uma pra para por com no na nos nas eu tu ele ela nós vc vcs você vocês me te se mas mais muito já não sim ai aí ta tá to tô isso esse essa aqui lá foi vai ser ter tem kkk kkkk kkkkk rs né mano mana pq porque quando como qual quem hj hoje oq q ou só tbm também então ent".split(" "));
function estatisticas(d) {
    const porHora = {}, palavras = {}, emojis = {};
    let risadas = 0, perguntas = 0;
    for (const m of d.msgs) {
        const h = String(m.h || "").slice(0, 2); if (h) porHora[h] = (porHora[h] || 0) + 1;
        const tx = String(m.t || "");
        if (/k{3,}|haha|hehe|rsrs|😂|🤣/i.test(tx)) risadas++;
        if (/\?/.test(tx)) perguntas++;
        for (const e of tx.match(/\p{Extended_Pictographic}/gu) || []) emojis[e] = (emojis[e] || 0) + 1;
        for (const w of tx.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").match(/[a-z]{4,}/g) || []) {
            if (!PALAVRAS_FORA.has(w) && !/^k+$/.test(w)) palavras[w] = (palavras[w] || 0) + 1;
        }
    }
    const top = o => Object.entries(o).sort((a, b) => b[1] - a[1]);
    const horas = top(porHora);
    return {
        pico: horas[0] ? { hora: horas[0][0], qtd: horas[0][1] } : null,
        horas: horas.slice(0, 3),
        palavra: top(palavras)[0] || null,
        emoji: top(emojis)[0] || null,
        risadas, perguntas,
        primeiro: d.msgs[0] || null,
        ultimo: d.msgs[d.msgs.length - 1] || null
    };
}
const barrinha = (v, max, n = 8) => { const c = max ? Math.max(1, Math.round(v / max * n)) : 0; return "▰".repeat(c) + "▱".repeat(n - c); };

/** troca nomes conhecidos por @número (pra marcar), devolve { texto, mentions } */
function marcarNomes(texto, d, meta, top) {
    let t = String(texto || ""); const mentions = new Set();
    const pessoas = top.map(([j]) => ({ j, nome: nomeDe(d, meta, j) }))
        .concat(Object.entries(d.nomes).map(([j, nome]) => ({ j, nome })))
        .filter(p => p.nome && p.nome.length >= 3 && !p.nome.startsWith("+"))
        .sort((a, b) => b.nome.length - a.nome.length);
    const feitos = new Set();
    for (const p of pessoas) {
        if (feitos.has(p.nome.toLowerCase())) continue; feitos.add(p.nome.toLowerCase());
        const re = new RegExp(p.nome.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
        if (re.test(t)) { t = t.replace(re, `@${numeroDe(p.j)}`); mentions.add(p.j); }
    }
    return { texto: t, mentions: [...mentions] };
}

// .relatorio — mostra o relatório do dia ATÉ AGORA (qualquer membro, 1 vez a cada 3 min por grupo)
const _ultimoAgora = new Map();
async function cmdRelatorioAgora(sock, msg) {
    const grupo = msg?.key?.remoteJid;
    if (!grupo?.endsWith("@g.us")) return sock.sendMessage(grupo, { text: "📰 O relatório do dia só funciona em grupo." }, { quoted: msg });
    const falta = 180000 - (Date.now() - (_ultimoAgora.get(grupo) || 0));
    if (falta > 0) return sock.sendMessage(grupo, { text: `⏳ Calma, acabei de fazer um relatório. Tenta de novo em ${Math.ceil(falta / 60000)} min~` }, { quoted: msg });
    _ultimoAgora.set(grupo, Date.now());
    await sock.sendMessage(grupo, { text: "📰 Lendo tudo que rolou hoje… espera aí, senpai~" }, { quoted: msg }).catch(() => {});
    return enviarRelatorioFechamento(sock, grupo, { agora: true, quoted: msg });
}

const t = (x) => `> ❲ ⛮ ❳  ${x}  ❲ ⛮ ❳`;

/** chamado pelo horário automático ANTES de fechar */
async function enviarRelatorioFechamento(sock, grupo, { agora = false, quoted } = {}) {
    if (!agora && config.RELATORIO_FECHAR === false) return;
    const op = quoted ? { quoted } : {};
    const d = dia(grupo);
    let meta = null;
    try { meta = await sock.groupMetadata(grupo); } catch {}
    let stats = null;
    try { stats = require("../relatorio/relatorio").obterStats(grupo); } catch {}
    const usarStats = stats?.usuarios && (stats.mensagens || 0) >= d.msgs.length && Object.keys(stats.usuarios).length;
    const contagem = usarStats ? stats.usuarios : d.msgs.reduce((o, m) => (o[m.j] = (o[m.j] || 0) + 1, o), {});
    const total = usarStats ? stats.mensagens : d.msgs.length;
    const top = Object.entries(contagem).sort((a, b) => b[1] - a[1]);
    if (!total) {
        await sock.sendMessage(grupo, { text: `${t("ʀᴇʟᴀᴛᴏ́ʀɪᴏ ᴅᴏ ᴅɪᴀ")}\n\n> 📅 ${dataBR(hoje())}${agora ? ` · ⏰ até ${horaBR()}` : ""}\n\nDia parado. Ninguém falou nada hoje… que grupo morto, hein~ 🙄` }, op).catch(() => {});
        return;
    }

    let ia = null;
    if (d.msgs.length >= 5) {
        let off = null;
        try { off = analisarSemIA(d, meta); } catch (e) { console.error("⚠️ relatório (sem IA) falhou:", e?.message || e); }
        const daIA = await analisarComIA(d, meta);
        ia = off ? completarRelatorio(daIA, off) : daIA;
    }

    // 🖼️ card
    try {
        let foto = null;
        try { foto = await require("../cardGenerator/cardGenerator").baixarBuffer(await sock.profilePictureUrl(grupo, "image")); } catch {}
        const { criarCardRelatorio } = require("../cards-nagatoro/cards-nagatoro");
        const img = await criarCardRelatorio({
            fotoGrupoBuffer: foto, nomeGrupo: meta?.subject || "Grupo", data: dataBR(hoje()),
            total, pessoas: top.length, assunto: ia?.assunto,
            lista: top.slice(0, 4).map(([j, qtd]) => ({ nome: nomeDe(d, meta, j), qtd })),
        });
        await sock.sendMessage(grupo, { image: img, caption: `📰 Relatório do dia — ${meta?.subject || "Grupo"}${agora ? ` · até ${horaBR()}` : ""}` }, op);
    } catch (e) { console.error("⚠️ relatório: card falhou:", e?.message || e); }

    // 📝 texto
    const medalhas = ["🥇", "🥈", "🥉"];
    const mentions = new Set();
    const linhasTop = top.slice(0, 5).map(([j, q], i) => { mentions.add(j); return `> ${medalhas[i] || "🏅"} @${numeroDe(j)} — ${q} msg`; });
    const est = estatisticas(d);
    const membros = meta?.participants?.length || 0;
    const calados = membros ? Math.max(0, membros - top.length) : 0;
    const marcar = (txt, lim = 80) => { const m = marcarNomes(String(txt).slice(0, lim), d, meta, top); m.mentions.forEach(x => mentions.add(x)); return m.texto; };
    const partes = [
        t("ʀᴇʟᴀᴛᴏ́ʀɪᴏ ᴅᴏ ᴅɪᴀ"),
        `> 📅 ${dataBR(hoje())} · ${agora ? `⏰ até agora (${horaBR()})` : "🔒 o grupo vai fechar"}`,
        `> 💬 ${total} mensagens · 👥 ${top.length} pessoas falaram${membros ? ` de ${membros}` : ""}`,
        ia?.clima ? `> 🌡️ Clima do grupo: *${String(ia.clima).slice(0, 50)}*` : null,
        "",
    ].filter(l => l !== null);
    if (ia?.resumo) partes.push("📰 *O QUE ROLOU HOJE:*", `> ${marcar(ia.resumo, 500).replace(/\n+/g, "\n> ")}`, "");
    const assuntos = Array.isArray(ia?.assuntos) ? ia.assuntos.filter(Boolean).slice(0, 5) : [];
    if (assuntos.length) partes.push("💬 *Assuntos do dia:*", ...assuntos.map(a => `> ❀ ${String(a).slice(0, 80)}`), "");
    partes.push("🗣️ *Quem mais falou:*", ...linhasTop, "");

    // ⏰ movimento do dia
    if (est.horas.length) {
        const max = est.horas[0][1];
        partes.push("⏰ *Horários mais agitados:*", ...est.horas.map(([h, q]) => `> ${h}h ${barrinha(q, max)} ${q} msg`), "");
    }
    // 📊 curiosidades
    const curiosidades = [];
    if (est.primeiro) curiosidades.push(`> 🌅 Primeiro a falar: @${numeroDe(est.primeiro.j)} (${est.primeiro.h})`), mentions.add(est.primeiro.j);
    if (est.ultimo && !agora) curiosidades.push(`> 🌙 Último a falar: @${numeroDe(est.ultimo.j)} (${est.ultimo.h})`), mentions.add(est.ultimo.j);
    if (est.risadas) curiosidades.push(`> 😂 Mensagens com risada: ${est.risadas}`);
    if (est.perguntas) curiosidades.push(`> ❓ Perguntas feitas: ${est.perguntas}`);
    if (est.palavra && est.palavra[1] >= 3) curiosidades.push(`> 🔤 Palavra do dia: "${est.palavra[0]}" (${est.palavra[1]}x)`);
    if (est.emoji && est.emoji[1] >= 2) curiosidades.push(`> ${est.emoji[0]} Emoji do dia (${est.emoji[1]}x)`);
    if (calados) curiosidades.push(`> 👻 ${calados} membro(s) só ficaram olhando`);
    if (curiosidades.length) partes.push("📊 *Curiosidades:*", ...curiosidades, "");

    // 🏆 prêmios do dia
    const premios = [];
    if (ia?.destaque) premios.push(`> 👑 Destaque: ${marcar(ia.destaque, 60)}`);
    if (ia?.comediante) premios.push(`> 🤡 Comediante: ${marcar(ia.comediante, 60)}`);
    if (ia?.dupla && String(ia.dupla).trim()) premios.push(`> 💞 Dupla do dia: ${marcar(ia.dupla, 80)}`);
    if (premios.length) partes.push("🏆 *PRÊMIOS DO DIA:*", ...premios, "");
    if (ia?.frase?.texto) partes.push("💭 *Frase do dia:*", `> "${String(ia.frase.texto).slice(0, 200)}"`, ia.frase.autor ? `> — ${marcar(ia.frase.autor, 60)}` : null, "");
    while (partes.includes(null)) partes.splice(partes.indexOf(null), 1);
    if (ia?.fofoca && String(ia.fofoca).trim()) {
        const m = marcarNomes(String(ia.fofoca).slice(0, 600), d, meta, top); m.mentions.forEach(x => mentions.add(x));
        partes.push("☕ *FOFOCA DO DIA:*", `> ${m.texto.replace(/\n+/g, "\n> ")}`, "");
    }
    if (ia?.semIA) partes.push("> 🤖 (as IAs tavam cheias agora, então eu mesma li tudo e anotei~)", "");
    partes.push(agora ? "O dia ainda não acabou… continuem que eu tô anotando tudo~ 👀" : (ia?.fechamento ? String(ia.fechamento).slice(0, 160) : "Boa noite, senpais. Amanhã eu abro de novo~ 🌙"));
    try {
        const { RODAPE_CRIADOR } = require("../boasvindas-mensagens/boasvindas-mensagens");
        if (RODAPE_CRIADOR) partes.push(`> ${RODAPE_CRIADOR}`);
    } catch {}
    await sock.sendMessage(grupo, { text: partes.join("\n"), mentions: [...mentions] }, op).catch(e => console.error("⚠️ relatório: texto falhou:", e?.message || e));

    if (agora) return; // relatório de agora não zera o dia
    // zera o dia desse grupo
    db[grupo] = { data: hoje(), nomes: {}, msgs: [] };
    salvarAgora();
}

module.exports = { registrarTextoRelatorio, enviarRelatorioFechamento, cmdRelatorioAgora };
