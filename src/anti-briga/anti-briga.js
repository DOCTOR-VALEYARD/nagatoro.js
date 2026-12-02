/* =================================================
   🛡️ ANTI-BRIGA — a Nagatoro percebe bate-boca no grupo e age
   -------------------------------------------------
   • $antibriga 1 / 0 — só o DONO. Funciona no PV ou em qualquer grupo
     e vale pra TODOS os grupos de uma vez (salvo em database/botconfig.json
     como ANTIBRIGA). Ao ligar/desligar, avisa em cada grupo monitorado.
   • Só monitora grupo onde a IA da Nagatoro está LIGADA (.ia). Grupo que
     desligou a IA fica de fora (não recebe aviso nem monitoramento).
   • Com o modo aluguel ligado, grupo sem aluguel também fica de fora.
   • Como funciona:
       1) filtro rápido de palavras (sem gastar IA);
       2) se bater, a IA lê as últimas mensagens e diz se é briga de verdade
          (brincadeira entre amigos não conta);
       3) briga → marca a pessoa + um ADM com aviso 1/3, 2/3;
          no 3º a pessoa é removida (se o bot for ADM).
   • Nunca remove ADM, o dono nem o bot. Avisos zeram depois de 24h.
   • Tudo é registrado no PV do dono.
   • Qualquer erro aqui é engolido: nunca derruba o bot.
================================================= */
const fs = require("fs");
const path = require("path");
const config = require("../../config");

const ARQ_CFG = path.join(__dirname, "../../database/botconfig.json");
const ARQ_AVISOS = path.join(__dirname, "../dados/anti-briga.json");

const MAX_AVISOS = 3;
const ZERAR_AVISOS_MS = 24 * 60 * 60 * 1000;   // avisos valem por 24h
const INTERVALO_MESMA_PESSOA_MS = 3 * 60 * 1000; // não dá 2 avisos na mesma pessoa em menos de 3 min
const ESPERA_JUNTAR_MS = 4000;                   // espera o bate-boca "fechar" antes de analisar
const INTERVALO_ANALISE_MS = 20 * 1000;          // no máximo 1 análise de IA a cada 20s por grupo
const GUARDAR_MSGS = 14;                          // mensagens recentes guardadas por grupo
const VALIDADE_MSG_MS = 10 * 60 * 1000;           // só olha mensagens dos últimos 10 min

// ═════════════ ⚙️ liga/desliga global ═════════════
function lerCfg() { try { return JSON.parse(fs.readFileSync(ARQ_CFG, "utf8")) || {}; } catch { return {}; } }
function ligado() {
    const v = String(lerCfg().ANTIBRIGA ?? "off").toLowerCase();
    return v === "on" || v === "true" || v === "1";
}
function definir(on) {
    const c = lerCfg(); c.ANTIBRIGA = on ? "on" : "off";
    fs.mkdirSync(path.dirname(ARQ_CFG), { recursive: true });
    fs.writeFileSync(ARQ_CFG, JSON.stringify(c, null, 2));
}

// ═════════════ 📒 avisos por pessoa (persistem em disco) ═════════════
let avisos = {};
try { if (fs.existsSync(ARQ_AVISOS)) avisos = JSON.parse(fs.readFileSync(ARQ_AVISOS, "utf8")) || {}; } catch { avisos = {}; }
function salvarAvisos() {
    try { fs.mkdirSync(path.dirname(ARQ_AVISOS), { recursive: true }); fs.writeFileSync(ARQ_AVISOS, JSON.stringify(avisos, null, 2)); } catch {}
}
function pegarAviso(grupo, pessoa) {
    const g = avisos[grupo] || (avisos[grupo] = {});
    const a = g[pessoa];
    if (!a || Date.now() - (a.ts || 0) > ZERAR_AVISOS_MS) return (g[pessoa] = { n: 0, ts: 0 });
    return a;
}

// ═════════════ 🔎 helpers ═════════════
const soNum = (j) => String(j || "").split("@")[0].split(":")[0].replace(/\D/g, "");
const norm = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

function ehDonoId(...ids) {
    const dono = soNum(config.OWNER_NUMBER);
    const extras = (Array.isArray(config.DONOS_EXTRAS) ? config.DONOS_EXTRAS : []).map(soNum);
    let db = {}; try { db = lerCfg(); } catch {}
    const extrasDb = (Array.isArray(db.DONOS_EXTRAS) ? db.DONOS_EXTRAS : []).map(soNum);
    const lid = soNum(config.OWNER_LID);
    return ids.filter(Boolean).some(i => { const n = soNum(i); return n && (n === dono || n === lid || extras.includes(n) || extrasDb.includes(n)); });
}
function ehDonoMsg(msg) {
    if (msg?.key?.fromMe) return true;
    try {
        const { ehDono } = require("../utils-validacao/utils-validacao");
        const k = msg.key || {};
        const from = k.remoteJid || "";
        if (ehDono([k.participant, k.participantAlt, k.remoteJidAlt, from.endsWith("@g.us") ? null : from].filter(Boolean), config.OWNER_NUMBER)) return true;
    } catch {}
    return false;
}
function idsDoBot(sock) { return [soNum(sock?.user?.id), soNum(sock?.user?.lid)].filter(Boolean); }

function iaLigadaNoGrupo(grupo) {
    try { return require("../nagatoro-ia/nagatoro-ia").iaAtivaNoChat(grupo); } catch { return false; }
}
function grupoLiberadoAluguel(grupo) {
    try { const a = require("../aluguel/aluguel"); return !a.sistemaLigado() || a.alugado(grupo); } catch { return true; }
}
function grupoMonitorado(grupo) { return ligado() && iaLigadaNoGrupo(grupo) && grupoLiberadoAluguel(grupo); }

function textoDaMsg(m) {
    const x = m?.message || {};
    return String(x.conversation || x.extendedTextMessage?.text || x.imageMessage?.caption || x.videoMessage?.caption || "").trim();
}

// ═════════════ 🚨 filtro rápido (sem IA) ═════════════
// Só serve pra decidir se VALE A PENA chamar a IA. Quem decide se é briga é a IA.
const RE_BRIGA = new RegExp([
    "porra", "caralho", "merda", "fdp", "filh[oa] da puta", "\\bputa\\b", "vagabund", "arrombad", "otari[oa]", "idiota", "imbecil",
    "\\blixo\\b", "nojent", "vtnc", "vai tomar", "\\bvsf\\b", "se fode", "cala (a )?boca", "palhac", "safad", "ridicul", "desgraca",
    "cuzao", "\\bcorno\\b", "piranha", "vadia", "mentiros", "falsiane", "recalcad", "invejos", "babac", "escrot", "retardad",
    "vou te pegar", "te quebr", "te bat", "te mat", "sabe com quem", "\\bx1\\b", "porrada", "na porrada", "minha familia", "sua familia",
    "mostr[ae] (as )?provas?", "cade (a )?prova", "fofoc", "falando de mim", "falou de mim", "falar merda", "inventando", "fala mal",
    "respeita", "se enxerga", "quem (e|eh) voce", "baixo nivel", "vem aqui", "aguenta", "covarde"
].join("|"), "i");

// 😂 risada = brincadeira. "vai se lascar, tá doido mesmo kkk" não é briga.
const RE_RISADA = /(k{3,}|\b(rs){1,}\b|\brsrs|\b(ha){2,}|\b(he){2,}\b|\b(hu){2,}\b|\bhue+|\bkk\b|\blol\b|\blmao\b|[😂🤣😹😆😅😜😝🤪😛😁😄😃])/i;
function temRisada(texto) { return RE_RISADA.test(norm(texto)) || RE_RISADA.test(texto); }

function pareceBriga(texto) {
    if (temRisada(texto)) return false; // brincando: nem chama a IA
    const t = norm(texto);
    if (RE_BRIGA.test(t)) return true;
    const letras = texto.replace(/[^A-Za-zÀ-ÿ]/g, "");
    if (letras.length >= 15 && letras === letras.toUpperCase() && /!{2,}/.test(texto)) return true; // GRITANDO!!
    return false;
}

// ═════════════ 🧠 memória curta do grupo ═════════════
const recentes = new Map();   // grupo -> [{ id, alt, nome, texto, ts, respondeA }]
const agendado = new Map();   // grupo -> timeout
const ultimaAnalise = new Map();

function guardar(grupo, msg, texto) {
    const lista = recentes.get(grupo) || [];
    const ctx = msg.message?.extendedTextMessage?.contextInfo || {};
    lista.push({
        id: msg.key.participant || "",
        alt: msg.key.participantAlt || "",
        nome: String(msg.pushName || "").trim() || ("+" + soNum(msg.key.participantAlt || msg.key.participant)),
        texto: texto.slice(0, 400),
        ts: Date.now(),
        respondeA: ctx.participant || "",
    });
    while (lista.length > GUARDAR_MSGS) lista.shift();
    recentes.set(grupo, lista);
}

// ═════════════ 👀 chamado em TODA mensagem de grupo (não é comando) ═════════════
async function observar(sock, msg, from) {
    try {
        if (!from || !from.endsWith("@g.us")) return;
        if (msg.key?.fromMe) return;
        if (!grupoMonitorado(from)) return;
        const texto = textoDaMsg(msg);
        if (!texto || texto.startsWith(config.PREFIX)) return;
        guardar(from, msg, texto);
        if (!pareceBriga(texto)) return;
        if (agendado.has(from)) return; // já tem análise marcada pra esse bate-boca
        const espera = Math.max(ESPERA_JUNTAR_MS, INTERVALO_ANALISE_MS - (Date.now() - (ultimaAnalise.get(from) || 0)));
        agendado.set(from, setTimeout(() => {
            agendado.delete(from);
            analisar(sock, from).catch(e => console.error("anti-briga:", e?.message || e));
        }, espera));
    } catch (e) { console.error("anti-briga:", e?.message || e); }
}

function extrairJSON(t) {
    const s = String(t || "");
    const i = s.indexOf("{"), f = s.lastIndexOf("}");
    if (i < 0 || f <= i) return null;
    try { return JSON.parse(s.slice(i, f + 1)); } catch { return null; }
}

async function analisar(sock, grupo) {
    if (!grupoMonitorado(grupo)) return;
    ultimaAnalise.set(grupo, Date.now());
    const lista = (recentes.get(grupo) || []).filter(m => Date.now() - m.ts < VALIDADE_MSG_MS);
    if (lista.length < 2) return; // uma mensagem solta não é bate-boca

    // rótulos P1, P2... por pessoa (a IA não vê número de ninguém)
    const rotulos = new Map();
    const rot = (id) => { if (!rotulos.has(id)) rotulos.set(id, "P" + (rotulos.size + 1)); return rotulos.get(id); };
    const linhas = lista.map(m => {
        const r = rot(m.id);
        const alvo = m.respondeA ? ` (respondendo ${rotulos.get(m.respondeA) || "alguém"})` : "";
        const tom = temRisada(m.texto) ? " [rindo]" : "";
        return `${r} ${m.nome}${alvo}${tom}: ${m.texto}`;
    });
    const pessoaDoRotulo = new Map([...rotulos.entries()].map(([id, r]) => [r, lista.find(m => m.id === id)]));

    const { chamarIA } = require("../nagatoro-ia/nagatoro-ia");
    const pedido =
        "Você é moderadora de um grupo de WhatsApp. Leia a conversa abaixo (mais antiga primeiro) e diga se está acontecendo uma BRIGA de verdade " +
        "(bate-boca, ofensa, acusação agressiva, provocação, ameaça, humilhação ou discriminação). " +
        "COMO DIFERENCIAR: na brincadeira a pessoa ri (kkk, rsrs, hahaha, 😂🤣) ou zoa sem raiva — ex.: 'vai se lascar, você tá doido mesmo kkk' é BRINCADEIRA. " +
        "Na briga não tem risada: a pessoa xinga com raiva, acusa, manda calar a boca, ameaça, fala da família, exige provas, grita em MAIÚSCULAS — " +
        "ex.: 'pô, vai tomar no cu, caramba, se faz de doido' é BRIGA. Mensagem marcada com [rindo] é quase sempre brincadeira. " +
        "Palavrão sozinho não é briga; o que vale é o TOM (raiva, ataque à pessoa). Discussão educada também não é briga.\n" +
        "Níveis: 0 = normal/brincadeira; 1 = discussão esquentando mas sem ofensa; 2 = bate-boca com ofensa/acusação/provocação; 3 = ameaça, ofensa grave ou discriminação.\n" +
        "Em 'agressores' coloque só os rótulos (P1, P2...) de quem ofendeu/provocou de verdade nas mensagens mais recentes (no máximo 2).\n" +
        "Em 'resumo' escreva UMA frase curta, neutra e profissional do que está acontecendo, sem repetir palavrão e sem citar número.\n" +
        "Responda SÓ com JSON, sem mais nada: {\"nivel\":0,\"agressores\":[],\"resumo\":\"\"}\n\nCONVERSA:\n" + linhas.join("\n");

    const resp = await chamarIA([
        { role: "system", content: "Você é uma moderadora justa e profissional. Responde apenas JSON válido." },
        { role: "user", content: pedido },
    ], config.AI_MODEL);
    const j = extrairJSON(resp);
    if (!j) return;
    const nivel = Number(j.nivel) || 0;
    if (nivel < 2) return;
    const resumo = String(j.resumo || "o clima esquentou e começaram as ofensas").replace(/\s+/g, " ").trim().slice(0, 220);
    const agressores = (Array.isArray(j.agressores) ? j.agressores : [])
        .map(r => pessoaDoRotulo.get(String(r).trim().toUpperCase()))
        .filter(Boolean)
        .filter((p, i, arr) => arr.findIndex(x => x.id === p.id) === i)
        .slice(0, 2);
    if (!agressores.length) return;

    let meta = null;
    try { meta = await sock.groupMetadata(grupo); } catch {}
    for (const p of agressores) {
        try { await advertir(sock, grupo, meta, p, resumo, nivel); } catch (e) { console.error("anti-briga aviso:", e?.message || e); }
    }
    // começa a contar de novo a partir daqui (não reavalia as mesmas ofensas)
    recentes.set(grupo, []);
}

function participanteNoGrupo(meta, p) {
    const ids = [p.id, p.alt].filter(Boolean);
    return meta?.participants?.find(x => ids.some(i => i === x.id || i === x.lid || i === x.jid || i === x.phoneNumber)) || null;
}

function escolherAdm(meta, sock, alvo) {
    const bot = idsDoBot(sock);
    const adms = (meta?.participants || []).filter(x => x.admin && !bot.includes(soNum(x.id)) && !bot.includes(soNum(x.phoneNumber)) && x.id !== alvo?.id);
    if (!adms.length) return null;
    return adms[Math.floor(Math.random() * adms.length)];
}

function botEhAdm(meta, sock) {
    const bot = idsDoBot(sock);
    return !!(meta?.participants || []).find(x => x.admin && [x.id, x.lid, x.jid, x.phoneNumber].some(i => bot.includes(soNum(i))));
}

async function advertir(sock, grupo, meta, p, resumo, nivel) {
    const doGrupo = participanteNoGrupo(meta, p);
    const alvoId = doGrupo?.id || p.id;
    // o dono e o próprio bot nunca recebem aviso
    if (ehDonoId(p.id, p.alt, doGrupo?.phoneNumber, doGrupo?.jid)) return;
    if (idsDoBot(sock).some(b => [p.id, p.alt].map(soNum).includes(b))) return;

    const chave = soNum(p.alt) || soNum(p.id);
    const reg = pegarAviso(grupo, chave);
    if (reg.ts && Date.now() - reg.ts < INTERVALO_MESMA_PESSOA_MS) return; // acabou de levar aviso
    reg.n += 1; reg.ts = Date.now(); salvarAvisos();

    const adm = escolherAdm(meta, sock, doGrupo || { id: alvoId });
    const mencoes = [alvoId, adm?.id].filter(Boolean);
    const tagAlvo = "@" + alvoId.split("@")[0];
    const tagAdm = adm ? "@" + adm.id.split("@")[0] : "";
    const ehAdm = !!(doGrupo?.admin);
    const grave = nivel >= 3 ? " _(ocorrência grave)_" : "";

    let texto;
    let removido = false;
    if (reg.n < MAX_AVISOS) {
        const ultimo = reg.n === MAX_AVISOS - 1;
        texto =
            `『 🛡️ 』 *ANTI-BRIGA — AVISO ${reg.n}/${MAX_AVISOS}* 『 🛡️ 』\n\n` +
            `${tagAlvo}, identifiquei uma situação de conflito aqui no grupo${grave}:\n` +
            `> ${resumo}\n\n` +
            `Vamos manter o respeito. Discordar é normal, ofender não é.\n` +
            (ultimo
                ? `⚠️ *Este é o último aviso.* Na próxima ocorrência a remoção é automática.\n`
                : `Mais um aviso e, no *${MAX_AVISOS}º*, a remoção é automática.\n`) +
            (tagAdm ? `\n👮 ADM ciente: ${tagAdm}` : "");
    } else {
        const podeRemover = !ehAdm && botEhAdm(meta, sock);
        if (podeRemover) {
            try { await sock.groupParticipantsUpdate(grupo, [alvoId], "remove"); removido = true; } catch (e) { console.error("anti-briga remover:", e?.message || e); }
        }
        if (removido) {
            delete avisos[grupo][chave]; salvarAvisos();
            texto =
                `『 🚫 』 *ANTI-BRIGA — REMOVIDO(A)* 『 🚫 』\n\n` +
                `${tagAlvo} atingiu *${MAX_AVISOS}/${MAX_AVISOS} avisos* e foi removido(a) do grupo.\n` +
                `> ${resumo}\n\n` +
                `Aqui o respeito vem em primeiro lugar.` +
                (tagAdm ? `\n\n👮 ADM ciente: ${tagAdm}` : "");
        } else {
            const motivo = ehAdm ? "a pessoa é ADM" : "eu não sou ADM do grupo";
            texto =
                `『 🛡️ 』 *ANTI-BRIGA — ${MAX_AVISOS}/${MAX_AVISOS} AVISOS* 『 🛡️ 』\n\n` +
                `${tagAlvo} atingiu o limite de avisos.\n` +
                `> ${resumo}\n\n` +
                `Não consegui remover porque ${motivo}.` +
                (tagAdm ? ` ${tagAdm}, peço que avalie a situação.` : " Peço que um ADM avalie a situação.");
        }
    }

    await sock.sendMessage(grupo, { text: texto, mentions: mencoes });
    relatarDono(sock, grupo, meta, p, reg.n, resumo, removido).catch(() => {});
}

async function relatarDono(sock, grupo, meta, p, n, resumo, removido) {
    const numero = soNum(config.OWNER_NUMBER);
    if (!numero) return;
    const nomeGrupo = meta?.subject || grupo;
    const fone = soNum(p.alt) || soNum(p.id);
    const status = removido ? "🚫 REMOVIDO(A)" : `⚠️ aviso ${Math.min(n, MAX_AVISOS)}/${MAX_AVISOS}`;
    await sock.sendMessage(numero + "@s.whatsapp.net", {
        text: `『 🛡️ 』 *REGISTRO ANTI-BRIGA* 『 🛡️ 』\n\n` +
            `> 👥 Grupo: *${nomeGrupo}*\n> 👤 Pessoa: *${p.nome}* (${fone})\n> 📌 Status: ${status}\n> 📝 ${resumo}\n> 💬 Última fala: "${p.texto.slice(0, 160)}"`
    });
}

// ═════════════ 📣 aviso em todos os grupos monitorados ═════════════
const espera = (ms) => new Promise(r => setTimeout(r, ms));
async function avisarGrupos(sock, on) {
    let grupos = {};
    try { grupos = await sock.groupFetchAllParticipating(); } catch { return { enviados: 0, fora: 0 }; }
    let enviados = 0, fora = 0;
    const P = config.PREFIX;
    for (const id of Object.keys(grupos)) {
        if (!iaLigadaNoGrupo(id) || !grupoLiberadoAluguel(id)) { fora++; continue; }
        const texto = on
            ? `『 🛡️ 』 *SISTEMA ANTI-BRIGA ATIVADO* 『 🛡️ 』\n\n` +
              `Recebi uma ordem do meu criador, *Doctor Valeyard*: a partir de agora estou *monitorando este grupo* para manter o respeito entre todos.\n\n` +
              `> 🔎 Detecto bate-boca, ofensas, provocações e ameaças.\n` +
              `> ⚠️ Quem passar do limite recebe aviso (1/${MAX_AVISOS}, 2/${MAX_AVISOS}) e um ADM é marcado.\n` +
              `> 🚫 No ${MAX_AVISOS}º aviso, a pessoa é removida do grupo.\n` +
              `> 😄 Brincadeira entre amigos continua liberada.\n\n` +
              `_Os avisos zeram depois de 24h. Para não ser monitorado, o grupo pode desligar a minha IA com *${P}ia*._`
            : `『 🛡️ 』 *SISTEMA ANTI-BRIGA DESATIVADO* 『 🛡️ 』\n\n` +
              `Recebi uma ordem do meu criador, *Doctor Valeyard*: o monitoramento de brigas foi *desligado* neste grupo.\n` +
              `> Os avisos registrados foram zerados.`;
        try { await sock.sendMessage(id, { text: texto }); enviados++; } catch {}
        await espera(2500 + Math.floor(Math.random() * 2000)); // devagar, pra não parecer spam
    }
    return { enviados, fora };
}

// ═════════════ 🎛️ comando $antibriga (só o dono) ═════════════
let _avisando = false;
async function cmdAntiBriga(sock, msg, args) {
    const from = msg.key.remoteJid, P = config.PREFIX;
    if (!ehDonoMsg(msg)) return sock.sendMessage(from, { text: "🚫 Só o dono do bot pode mexer no Anti-Briga." }, { quoted: msg });
    const op = String((args || [])[0] || "").toLowerCase();
    let on;
    if (["1", "on", "ligar", "ativar"].includes(op)) on = true;
    else if (["0", "off", "desligar", "desativar"].includes(op)) on = false;
    else {
        return sock.sendMessage(from, { text:
            `『 🛡️ 』 ANTI-BRIGA 『 🛡️ 』\n\n> Agora: ${ligado() ? "🟢 *LIGADO*" : "🔴 *DESLIGADO*"}\n> Vale pra *todos os grupos* de uma vez.\n> Só monitora grupo com a IA ligada (*${P}ia*).\n\n` +
            `▸ *${P}antibriga 1* — liga e avisa os grupos\n▸ *${P}antibriga 0* — desliga e avisa os grupos` }, { quoted: msg });
    }
    if (ligado() === on) {
        return sock.sendMessage(from, { text: `『 🛡️ 』 ANTI-BRIGA 『 🛡️ 』\n\n> Já está ${on ? "🟢 *LIGADO*" : "🔴 *DESLIGADO*"} em todos os grupos.` }, { quoted: msg });
    }
    definir(on);
    if (!on) { avisos = {}; salvarAvisos(); for (const t of agendado.values()) clearTimeout(t); agendado.clear(); recentes.clear(); }
    await sock.sendMessage(from, { text: `『 🛡️ 』 ANTI-BRIGA 『 🛡️ 』\n\n> ${on ? "🟢 *LIGADO em todos os grupos*" : "🔴 *DESLIGADO em todos os grupos*"}\n> 📣 Avisando os grupos agora (um por vez, pra não cair o número)...` }, { quoted: msg });
    if (_avisando) return;
    _avisando = true;
    try {
        const r = await avisarGrupos(sock, on);
        await sock.sendMessage(from, { text: `『 🛡️ 』 ANTI-BRIGA 『 🛡️ 』\n\n> ✅ Aviso enviado em *${r.enviados}* grupo(s).\n> 🔕 *${r.fora}* grupo(s) ficaram de fora (IA desligada ou sem aluguel).` }, { quoted: msg }).catch(() => {});
    } finally { _avisando = false; }
}

module.exports = { observar, cmdAntiBriga, ligado };
