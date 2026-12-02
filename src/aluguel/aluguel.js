/* =================================================
   🏷️ SISTEMA DE ALUGUEL POR GRUPO — NAGATORO
   📁 Arquivo: src/aluguel/aluguel.js
   🎨 Cards: src/aluguel/aluguel-card.js (estilo jornal)

   🔌 O sistema vem DESLIGADO: todos os grupos funcionam normal.
      Acerte os grupos primeiro e depois ligue com .modoaluguel 1
      (.modoaluguel 0 desliga). Fica salvo em database/botconfig.json.

   👑 Só o DONO (no PV ou em qualquer grupo):
   • .listagrupos             → todos os grupos do bot, numerados, com o ID e os dias
   • .alugartodos 30          → 30 dias pra todos que estão sem aluguel (sem limite de grupos)
   • .alugar 30               → dentro do grupo: libera 30 dias (se ainda tiver dias, SOMA)
   • .alugar 5 30             → pelo PV: grupo nº 5 da lista ganha +30 dias
   • .alugar <ID> 30          → pelo PV: o grupo daquele ID ganha +30 dias
   • .diasgrupo 5 15          → grupo nº 5 fica com 15 dias RESTANTES (acerta, não soma)
   • .diasgrupo 5 23/11       → grupo nº 5 vence no dia 23/11
   • .desalugar               → dentro do grupo: corta o aluguel
   • .desalugar 5  /  <ID>    → pelo PV: corta o aluguel daquele grupo (mesmo que o bot já tenha saído)
   • .gruposalugados          → card com o resumo + a lista
   • .modoaluguel 1 / 0       → liga / desliga o sistema
   👥 Qualquer um:
   • .aluguel                 → card com quantos dias faltam neste grupo

   ⏰ Automático (a cada 30 min, só com o sistema ligado):
   • faltando 2 dias ou menos → card de aviso no grupo marcando os ADMs + botão de pagamento,
     e aviso no seu PV
   • venceu → card de vencido no grupo e o bot para de funcionar ali
================================================= */
const fs = require("fs");
const path = require("path");
const config = require("../../config");

const ARQ = path.join(__dirname, "../../database/aluguel.json");
const ARQ_CFG = path.join(__dirname, "../../database/botconfig.json");
const DIA = 24 * 60 * 60 * 1000;
const AVISAR_COM_DIAS = 2;

// ═════════════ 💾 banco ═════════════
function ler() { try { const d = JSON.parse(fs.readFileSync(ARQ, "utf8")) || {}; d.grupos = d.grupos || {}; return d; } catch { return { grupos: {} }; } }
function salvar(d) { try { fs.mkdirSync(path.dirname(ARQ), { recursive: true }); fs.writeFileSync(ARQ, JSON.stringify(d, null, 2)); } catch (e) { console.error("⚠️ aluguel: não salvou:", e.message); } }
function lerCfg() { try { return JSON.parse(fs.readFileSync(ARQ_CFG, "utf8")) || {}; } catch { return {}; } }

const sistemaLigado = () => lerCfg().ALUGUEL_ATIVO === true;
function definirSistema(ligar) {
    const c = lerCfg(); c.ALUGUEL_ATIVO = !!ligar;
    try { fs.mkdirSync(path.dirname(ARQ_CFG), { recursive: true }); fs.writeFileSync(ARQ_CFG, JSON.stringify(c, null, 2)); } catch (e) { console.error("⚠️ aluguel: não salvou config:", e.message); }
    return c.ALUGUEL_ATIVO;
}
function alugado(jid) {
    if (!sistemaLigado()) return true;
    const g = ler().grupos[jid];
    return !!(g && g.vence > Date.now());
}

// ═════════════ 🕐 datas ═════════════
const FUSO = { timeZone: "America/Sao_Paulo" };
const dataHora = ts => new Date(ts).toLocaleString("pt-BR", { ...FUSO, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).replace(",", " às");
const dataCurta = ts => new Date(ts).toLocaleDateString("pt-BR", { ...FUSO, day: "2-digit", month: "2-digit", year: "numeric" });
function restante(ms) {
    if (ms <= 0) return "vencido";
    const d = Math.floor(ms / DIA), h = Math.floor((ms % DIA) / 3600000), m = Math.floor((ms % 3600000) / 60000);
    if (d >= 1) return `${d} dia${d > 1 ? "s" : ""}${h ? ` e ${h}h` : ""}`;
    if (h >= 1) return `${h}h${m ? ` ${m}min` : ""}`;
    return `${Math.max(1, m)} min`;
}
function destaqueDias(ms) {
    if (ms <= 0) return { destaque: "VENCIDO", legenda: "o sistema foi desligado aqui" };
    const d = Math.floor(ms / DIA), h = Math.floor((ms % DIA) / 3600000);
    if (d >= 1) return { destaque: `${d} DIA${d > 1 ? "S" : ""}`, legenda: h ? `e ${h}h restantes` : "restantes" };
    return { destaque: restante(ms).toUpperCase(), legenda: "restantes" };
}
const situacao = falta => falta <= 0 ? "vencido" : falta <= AVISAR_COM_DIAS * DIA ? "vencendo" : "ativo";

// "23/11" ou "23/11/2026" → fim desse dia (23:59 de Brasília)
function lerData(txt) {
    const m = String(txt || "").match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/);
    if (!m) return null;
    const hoje = new Date(Date.now() - 3 * 3600000);
    const ano = m[3] ? Number(m[3].length === 2 ? "20" + m[3] : m[3]) : hoje.getUTCFullYear();
    const dia = Number(m[1]), mes = Number(m[2]);
    if (dia < 1 || dia > 31 || mes < 1 || mes > 12) return null;
    let ts = Date.UTC(ano, mes - 1, dia, 23 + 3, 59); // 23:59 em Brasília
    if (!m[3] && ts < Date.now()) ts = Date.UTC(ano + 1, mes - 1, dia, 23 + 3, 59); // já passou este ano → ano que vem
    return ts;
}

// ═════════════ 👑 quem é o dono ═════════════
function ehDonoMsg(msg) {
    if (msg?.key?.fromMe) return true;
    try {
        const { ehDono } = require("../utils-validacao/utils-validacao");
        const k = msg.key || {};
        return ehDono([k.participant, k.participantAlt, k.participantPn, k.participantLid, k.remoteJid, k.remoteJidAlt, k.senderPn].filter(Boolean), config.OWNER_NUMBER);
    } catch { return false; }
}
async function negarSeNaoDono(sock, msg) {
    if (ehDonoMsg(msg)) return false;
    await sock.sendMessage(msg.key.remoteJid, { text: "🚫 Só o dono do bot pode mexer no aluguel." }, { quoted: msg }).catch(() => {});
    return true;
}

// ═════════════ 💳 links ═════════════
function linkPagamento(nomeGrupo, vence) {
    const numero = String(config.OWNER_NUMBER || "").replace(/\D/g, "");
    if (!numero) return null;
    const texto = `Olá, ${config.OWNER_NAME || "dono"}! Quero efetuar o pagamento do aluguel do ${config.BOT_NAME || "bot"} no grupo "${nomeGrupo}"${vence ? ` (vence em ${dataCurta(vence)})` : ""}.`;
    return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
}
function linkAlugar(nomeGrupo) {
    const numero = String(config.OWNER_NUMBER || "").replace(/\D/g, "");
    if (!numero) return null;
    const texto = `Olá, ${config.OWNER_NAME || "dono"}! Quero alugar o ${config.BOT_NAME || "bot"} para o grupo "${nomeGrupo}".`;
    return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
}

// ═════════════ 🎨 envio com card (se o card falhar, vai só o texto) ═════════════
async function fotoDoGrupo(sock, jid) {
    try {
        const { baixarBuffer } = require("../cardGenerator/cardGenerator");
        return await baixarBuffer(await sock.profilePictureUrl(jid, "image"));
    } catch { return null; }
}

async function enviarCard(sock, para, { card, lista = false, texto, botao, quoted, mentions } = {}) {
    let img = null;
    try {
        const C = require("./aluguel-card");
        const out = lista ? await C.criarCardGrupos(card) : await C.criarCardAluguel(card);
        img = Buffer.isBuffer(out) ? out : Buffer.from(out);
    } catch (e) { console.warn("⚠️ card do aluguel:", e?.message || e); }

    // legenda muito grande (lista de muitos grupos): o resto vai em texto logo depois
    const LIM = 3500;
    let legenda = String(texto || ""), resto = "";
    if (legenda.length > LIM) {
        let corte = legenda.lastIndexOf("\n", LIM);
        if (corte < 500) corte = LIM;
        resto = legenda.slice(corte).trim(); legenda = legenda.slice(0, corte);
    }
    const opts = quoted ? { quoted } : undefined;
    try {
        if (botao?.url) {
            const { enviarNativeFlow, botaoUrl } = require("../menuBotoes/menuBotoes");
            await enviarNativeFlow(sock, para, { text: legenda, footer: config.BOT_NAME || "BOT", buttons: [botaoUrl(botao.rotulo, botao.url)], imageBuffer: img || undefined, quoted, mentions });
        } else if (img) {
            await sock.sendMessage(para, { image: img, caption: legenda, mentions }, opts);
        } else {
            await sock.sendMessage(para, { text: legenda, mentions }, opts);
        }
    } catch (e) {
        console.warn("⚠️ aluguel envio:", e?.message || e);
        await sock.sendMessage(para, { text: legenda, mentions }, opts).catch(() => {});
    }
    for (let i = 0; i < resto.length; i += 6000) await sock.sendMessage(para, { text: resto.slice(i, i + 6000) }).catch(() => {});
}

function dadosCard(g, nome, foto, titulo, extra = {}) {
    const falta = g ? g.vence - Date.now() : 0;
    const st = g ? situacao(falta) : "sem";
    const d = g ? destaqueDias(falta) : { destaque: "SEM ACESSO", legenda: "este grupo não tem aluguel" };
    const plano = (g?.ultimoPlano || 30) * DIA;
    return {
        status: st, titulo, nomeGrupo: nome, fotoGrupoBuffer: foto,
        destaque: d.destaque, legendaDestaque: d.legenda,
        pct: g ? Math.max(0, Math.min(1, falta / Math.max(plano, falta))) : 0,
        vence: g ? dataHora(g.vence) : "—",
        inicio: g?.inicio ? dataCurta(g.inicio) : "—",
        nomeBot: config.BOT_NAME || "NAGATORO",
        ...extra
    };
}

async function nomeDoGrupo(sock, jid, padrao = "Grupo") {
    try { return (await sock.groupMetadata(jid)).subject || padrao; } catch { return padrao; }
}

// ═════════════ 📋 lista única de grupos (mesmo número em todos os comandos) ═════════════
// 1º os grupos em que o bot está (por nome), depois os alugados em que ele não está mais
async function todosOsGrupos(sock) {
    let mapa = {};
    try { mapa = await sock.groupFetchAllParticipating(); } catch {}
    const dentro = Object.values(mapa || {})
        .map(g => ({ jid: g.id, nome: g.subject || "Grupo", fora: false }))
        .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR") || a.jid.localeCompare(b.jid));
    const ids = new Set(dentro.map(g => g.jid));
    const fora = Object.entries(ler().grupos)
        .filter(([jid]) => !ids.has(jid))
        .map(([jid, g]) => ({ jid, nome: g.nome || "Grupo", fora: true }))
        .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR") || a.jid.localeCompare(b.jid));
    return [...dentro, ...fora];
}

// aceita o número da lista (5) ou o ID do grupo (120363...@g.us ou só os números)
async function resolverAlvo(sock, arg) {
    const a = String(arg || "").trim();
    if (!a) return null;
    const lista = await todosOsGrupos(sock);
    if (/@g\.us$/i.test(a) || /^\d{12,}(-\d+)?$/.test(a)) {
        const jid = /@g\.us$/i.test(a) ? a : `${a}@g.us`;
        const achou = lista.find(g => g.jid === jid);
        return achou || { jid, nome: ler().grupos[jid]?.nome || await nomeDoGrupo(sock, jid), fora: true };
    }
    const n = parseInt(a.replace(/\D/g, ""), 10);
    return n ? lista[n - 1] || null : null;
}

// ═════════════ 🚧 porteiro: grupo sem aluguel não funciona ═════════════
const _avisouSemAluguel = new Map(); // grupo -> quando avisou (1 aviso a cada 6h)
async function bloquearSeNaoAlugado(sock, msg) {
    if (!sistemaLigado()) return false;
    const jid = msg?.key?.remoteJid || "";
    if (!jid.endsWith("@g.us")) return false;
    if (alugado(jid)) return false;
    if (ehDonoMsg(msg)) return false; // o dono usa em qualquer lugar (inclusive pra alugar)

    const texto = msg.message?.conversation || msg.message?.extendedTextMessage?.text || msg.message?.imageMessage?.caption || msg.message?.videoMessage?.caption || "";
    if (!String(texto).trim().startsWith(config.PREFIX)) return true; // conversa normal: só ignora

    const ultimo = _avisouSemAluguel.get(jid) || 0;
    if (Date.now() - ultimo < 6 * 60 * 60 * 1000) return true;
    _avisouSemAluguel.set(jid, Date.now());
    const g = ler().grupos[jid];
    const nome = await nomeDoGrupo(sock, jid);
    const foto = await fotoDoGrupo(sock, jid);
    const vencido = g && g.vence <= Date.now();
    await enviarCard(sock, jid, {
        card: dadosCard(g, nome, foto, vencido ? "SISTEMA BLOQUEADO" : "GRUPO SEM ACESSO", { rodape: vencido ? "Sem aluguel, sem Nagatoro~" : "Quer a Nagatoro aqui? Fala com o dono~" }),
        texto: vencido
            ? `『 ✦ 』 SISTEMA BLOQUEADO 『 ✦ 』\n\nO aluguel deste grupo venceu em ${dataCurta(g.vence)}.\nEnquanto não renovar, eu não respondo nada aqui.\n\n▸ Toca no botão pra falar com o dono e renovar.`
            : `『 ✦ 』 GRUPO SEM ACESSO 『 ✦ 』\n\nEste grupo não tem o ${config.BOT_NAME || "bot"} alugado.\nOs comandos só funcionam em grupo com aluguel ativo.\n\n▸ Toca no botão pra falar com o dono e alugar.`,
        botao: { rotulo: g ? "💳 RENOVAR ALUGUEL" : "🔑 ALUGAR O BOT", url: g ? linkPagamento(nome, g.vence) : linkAlugar(nome) },
        quoted: msg
    });
    return true;
}

// ═════════════ 👑 comandos ═════════════
function aplicarDias(g, agora, dias) {
    const renovacao = g.vence > agora;
    if (!renovacao) { g.inicio = agora; g.vence = agora; }
    g.vence += dias * DIA;
    g.ultimoPlano = dias;
    g.historico = [...(g.historico || []), { em: agora, dias }].slice(-20);
    delete g.avisoDia; delete g.avisouVencido;
    return renovacao;
}

async function cardConfirmacao(sock, para, msg, g, alvo, titulo, linhaExtra) {
    const foto = alvo.fora ? null : await fotoDoGrupo(sock, alvo.jid);
    const falta = g.vence - Date.now();
    return enviarCard(sock, para, {
        card: dadosCard(g, alvo.nome, foto, titulo, { plano: linhaExtra }),
        texto: [
            `『 ✦ 』 ${titulo} 『 ✦ 』`, "",
            `> 🏷️ Grupo: *${alvo.nome}*`,
            linhaExtra ? `> ➕ ${linhaExtra}` : null,
            `> ⏳ Vence: *${dataHora(g.vence)}*`,
            `> 📆 Restam: *${restante(falta)}*`,
            "",
            "✅ Sistema liberado neste grupo."
        ].filter(l => l !== null).join("\n"),
        quoted: msg
    });
}

// .alugar 30  (no grupo)  |  .alugar 5 30  /  .alugar <ID> 30  (de qualquer lugar)
async function cmdAlugar(sock, msg, args) {
    if (await negarSeNaoDono(sock, msg)) return;
    const jid = msg.key.remoteJid, P = config.PREFIX;
    const a = (args || []).map(String);
    let alvo = null, diasTxt = a[0];
    if (a.length >= 2) { alvo = await resolverAlvo(sock, a[0]); diasTxt = a[1]; }
    else if (jid.endsWith("@g.us")) alvo = { jid, nome: await nomeDoGrupo(sock, jid), fora: false };
    const dias = parseInt(String(diasTxt || "").replace(/\D/g, ""), 10);
    if (!alvo || !dias || dias < 1 || dias > 3650) {
        return sock.sendMessage(jid, { text: `『 ✦ 』 ALUGUEL 『 ✦ 』\n\n▸ No grupo: *${P}alugar 30*\n▸ Pelo PV: *${P}alugar 5 30* (nº do *${P}listagrupos*)\n▸ Pelo ID: *${P}alugar 1203630...@g.us 30*\n\nSe o grupo ainda tiver dias, eles são SOMADOS.` }, { quoted: msg });
    }
    const db = ler(), agora = Date.now();
    const g = db.grupos[alvo.jid] || {};
    g.nome = alvo.nome;
    const renovou = aplicarDias(g, agora, dias);
    db.grupos[alvo.jid] = g; salvar(db);
    _avisouSemAluguel.delete(alvo.jid);
    return cardConfirmacao(sock, jid, msg, g, alvo, renovou ? "ALUGUEL RENOVADO" : "ALUGUEL ATIVADO", `+${dias} dias${renovou ? " (somado)" : ""}`);
}

// .diasgrupo 5 15  |  .diasgrupo 5 23/11  |  .diasgrupo <ID> 15  — ACERTA (não soma)
async function cmdDiasGrupo(sock, msg, args) {
    if (await negarSeNaoDono(sock, msg)) return;
    const jid = msg.key.remoteJid, P = config.PREFIX;
    const a = (args || []).map(String);
    const alvo = await resolverAlvo(sock, a[0]);
    const quando = lerData(a[1]);
    const dias = quando ? null : parseInt(String(a[1] || "").replace(/\D/g, ""), 10);
    if (!alvo || (!quando && (!dias || dias < 1 || dias > 3650))) {
        return sock.sendMessage(jid, { text: `『 ✦ 』 DIAS DO GRUPO 『 ✦ 』\n\n▸ *${P}diasgrupo 5 15* — o grupo nº 5 fica com 15 dias restantes\n▸ *${P}diasgrupo 5 23/11* — o grupo nº 5 vence no dia 23/11\n▸ Também aceita o ID no lugar do número\n\n(Esse comando ACERTA os dias, não soma. Veja os números em *${P}listagrupos*.)` }, { quoted: msg });
    }
    const db = ler(), agora = Date.now();
    const g = db.grupos[alvo.jid] || { inicio: agora };
    g.nome = alvo.nome;
    g.vence = quando || agora + dias * DIA;
    const diasReais = Math.max(1, Math.ceil((g.vence - agora) / DIA));
    g.ultimoPlano = Math.max(30, diasReais);
    g.historico = [...(g.historico || []), { em: agora, dias: diasReais, ajuste: true }].slice(-20);
    delete g.avisoDia; delete g.avisouVencido;
    db.grupos[alvo.jid] = g; salvar(db);
    _avisouSemAluguel.delete(alvo.jid);
    return cardConfirmacao(sock, jid, msg, g, alvo, "PRAZO ACERTADO", quando ? `vence em ${dataCurta(g.vence)}` : `${dias} dias restantes`);
}

// .alugartodos 30 — todos os grupos em que o bot está e que ainda não têm aluguel (sem limite)
async function cmdAlugarTodos(sock, msg, args) {
    if (await negarSeNaoDono(sock, msg)) return;
    const jid = msg.key.remoteJid, P = config.PREFIX;
    const dias = parseInt(String((args || [])[0] || "").replace(/\D/g, ""), 10);
    if (!dias || dias < 1 || dias > 3650) return sock.sendMessage(jid, { text: `Use: *${P}alugartodos 30*\n▸ dá 30 dias para TODOS os grupos que estão sem aluguel.\n▸ quem já tem aluguel não muda.` }, { quoted: msg });
    const grupos = (await todosOsGrupos(sock)).filter(g => !g.fora);
    const db = ler(), agora = Date.now();
    let novos = 0;
    for (const alvo of grupos) {
        const g = db.grupos[alvo.jid];
        if (g && g.vence > agora) continue;
        const n = { ...(g || {}), nome: alvo.nome };
        aplicarDias(n, agora, dias);
        db.grupos[alvo.jid] = n; novos++;
    }
    salvar(db);
    return mostrarLista(sock, jid, msg, "GRUPOS ALUGADOS", `✅ *${novos}* grupo(s) receberam *${dias} dias*. ${grupos.length - novos} já tinham aluguel e ficaram como estavam.\n\nAcerte os que têm outro prazo com *${P}diasgrupo nº dias* ou *${P}diasgrupo nº 23/11*.`);
}

// .desalugar (no grupo)  |  .desalugar 5  /  .desalugar <ID>  (de qualquer lugar)
async function cmdDesalugar(sock, msg, args) {
    if (await negarSeNaoDono(sock, msg)) return;
    const jid = msg.key.remoteJid, P = config.PREFIX;
    const a = (args || []).map(String);
    const alvo = a[0] ? await resolverAlvo(sock, a[0]) : (jid.endsWith("@g.us") ? { jid, nome: await nomeDoGrupo(sock, jid) } : null);
    if (!alvo) return sock.sendMessage(jid, { text: `▸ No grupo: *${P}desalugar*\n▸ Pelo PV: *${P}desalugar 5* ou *${P}desalugar <ID>* (veja em *${P}listagrupos*)` }, { quoted: msg });
    const db = ler();
    if (!db.grupos[alvo.jid]) return sock.sendMessage(jid, { text: `ℹ️ *${alvo.nome}* não tem aluguel.` }, { quoted: msg });
    const nome = db.grupos[alvo.jid].nome || alvo.nome;
    delete db.grupos[alvo.jid]; salvar(db);
    return sock.sendMessage(jid, { text: `『 ✦ 』 ALUGUEL ENCERRADO 『 ✦ 』\n\n> 🏷️ ${nome}\n> 🔒 Com o modo aluguel ligado, o bot para de funcionar nesse grupo.` }, { quoted: msg });
}

// .aluguel — status deste grupo (qualquer pessoa)
async function cmdAluguel(sock, msg) {
    const jid = msg.key.remoteJid;
    if (!jid.endsWith("@g.us")) return cmdGruposAlugados(sock, msg);
    const g = ler().grupos[jid];
    const nome = g?.nome || await nomeDoGrupo(sock, jid);
    const foto = await fotoDoGrupo(sock, jid);
    if (!g) return enviarCard(sock, jid, { card: dadosCard(null, nome, foto, "STATUS DO ALUGUEL", { rodape: "Quer a Nagatoro aqui? Fala com o dono~" }), texto: "ℹ️ Este grupo não tem aluguel ativo.", quoted: msg });
    const falta = g.vence - Date.now();
    const st = situacao(falta);
    const texto = [
        "『 ✦ 』 STATUS DO ALUGUEL 『 ✦ 』", "",
        `> 🏷️ Grupo: *${nome}*`,
        `> ${st === "vencido" ? "🔴 VENCIDO" : st === "vencendo" ? "🟡 VENCENDO" : "🟢 ATIVO"}`,
        `> ⏳ Vence: ${dataHora(g.vence)}`,
        `> 📆 Restam: *${restante(falta)}*`
    ].join("\n");
    return enviarCard(sock, jid, {
        card: dadosCard(g, nome, foto, "STATUS DO ALUGUEL", st !== "ativo" ? { rodape: "Renova logo, senpai, antes que eu suma daqui~" } : {}),
        texto,
        botao: st !== "ativo" ? { rotulo: "💳 EFETUAR PAGAMENTO", url: linkPagamento(nome, g.vence) } : null,
        quoted: msg
    });
}

// card de resumo + lista completa (número, nome, ID e dias) — usado por .listagrupos e .gruposalugados
async function mostrarLista(sock, jid, msg, titulo, aviso = "") {
    const P = config.PREFIX;
    const grupos = await todosOsGrupos(sock);
    const db = ler(), agora = Date.now();
    const itens = grupos.map((g, i) => {
        const a = db.grupos[g.jid];
        const falta = a ? a.vence - agora : 0;
        return { ...g, n: i + 1, a, falta, status: a ? situacao(falta) : "sem" };
    });
    const totais = {
        total: itens.length,
        ativos: itens.filter(i => i.status === "ativo").length,
        vencendo: itens.filter(i => i.status === "vencendo").length,
        vencidos: itens.filter(i => i.status === "vencido").length,
        sem: itens.filter(i => i.status === "sem").length
    };
    const ordemCard = itens.filter(i => i.a).sort((x, y) => x.falta - y.falta)
        .map(i => ({ n: i.n, nome: i.nome, status: i.status, texto: i.falta > 0 ? restante(i.falta).replace(/ e \d+h$/, "") : "venceu" }));
    const linha = i => {
        const sit = !i.a ? "⚪ sem aluguel" : i.falta <= 0 ? `🔴 venceu ${dataCurta(i.a.vence)}` : `${i.status === "vencendo" ? "🟡" : "🟢"} ${restante(i.falta)} · vence ${dataCurta(i.a.vence)}`;
        return `*${i.n}.* ${i.nome}${i.fora ? " _(bot fora do grupo)_" : ""}\n      ${sit}\n      🆔 ${i.jid}`;
    };
    const texto = [
        `『 ✦ 』 ${titulo} 『 ✦ 』`,
        aviso ? `\n${aviso}` : "",
        "",
        itens.length ? itens.map(linha).join("\n\n") : "Nenhum grupo encontrado.",
        "",
        `▸ *${P}alugar 5 30* — grupo nº 5 ganha +30 dias`,
        `▸ *${P}diasgrupo 5 15* — grupo nº 5 fica com 15 dias`,
        `▸ *${P}diasgrupo 5 23/11* — grupo nº 5 vence dia 23/11`,
        `▸ *${P}desalugar 5* — tira o aluguel do grupo nº 5`,
        `▸ *${P}alugartodos 30* — 30 dias pra todos sem aluguel`,
        `▸ Modo aluguel: ${sistemaLigado() ? "🟢 LIGADO" : `🔴 DESLIGADO (liga com *${P}modoaluguel 1*)`}`
    ].join("\n");
    return enviarCard(sock, jid, { lista: true, card: { titulo, itens: ordemCard, totais, nomeBot: config.BOT_NAME || "NAGATORO" }, texto, quoted: msg });
}

async function cmdListaGrupos(sock, msg) {
    if (await negarSeNaoDono(sock, msg)) return;
    return mostrarLista(sock, msg.key.remoteJid, msg, "TODOS OS GRUPOS");
}
async function cmdGruposAlugados(sock, msg) {
    if (await negarSeNaoDono(sock, msg)) return;
    return mostrarLista(sock, msg.key.remoteJid, msg, "GRUPOS ALUGADOS");
}

async function cmdModoAluguel(sock, msg, args) {
    if (await negarSeNaoDono(sock, msg)) return;
    const jid = msg.key.remoteJid, P = config.PREFIX;
    const op = String((args || [])[0] || "").toLowerCase();
    if (["1", "on", "ligar", "ativar"].includes(op)) definirSistema(true);
    else if (["0", "off", "desligar", "desativar"].includes(op)) definirSistema(false);
    else {
        const total = Object.values(ler().grupos).filter(g => g.vence > Date.now()).length;
        return sock.sendMessage(jid, { text: `『 ✦ 』 MODO ALUGUEL 『 ✦ 』\n\n> Agora: ${sistemaLigado() ? "🟢 *LIGADO* (só grupo alugado funciona)" : "🔴 *DESLIGADO* (todos os grupos funcionam)"}\n> Grupos com aluguel ativo: *${total}*\n\n▸ *${P}modoaluguel 1* — liga\n▸ *${P}modoaluguel 0* — desliga\n\n💡 Acerte seus grupos com *${P}alugartodos* e *${P}diasgrupo* antes de ligar.` }, { quoted: msg });
    }
    const lig = sistemaLigado();
    if (lig) verificarVencimentos().catch(() => {});
    return sock.sendMessage(jid, { text: lig
        ? `🟢 *Modo aluguel LIGADO!*\n\nAgora o bot só funciona nos grupos alugados. Veja a lista com *${P}gruposalugados*.`
        : "🔴 *Modo aluguel DESLIGADO!*\n\nO bot voltou a funcionar em todos os grupos." }, { quoted: msg });
}

// ═════════════ ⏰ avisos automáticos ═════════════
let sockAtual = null, _intervalo = null;
const hojeBR = () => new Date().toLocaleDateString("en-CA", FUSO);

async function admsDoGrupo(sock, jid) {
    try { return (await sock.groupMetadata(jid)).participants.filter(p => p.admin).map(p => p.id); } catch { return []; }
}
async function avisarDono(sock, texto) {
    const numero = String(config.OWNER_NUMBER || "").replace(/\D/g, "");
    if (!numero) return;
    try { await sock.sendMessage(`${numero}@s.whatsapp.net`, { text: texto }); } catch {}
}

async function verificarVencimentos() {
    const sock = sockAtual;
    if (!sock || !sistemaLigado()) return;
    const db = ler();
    const agora = Date.now(), hoje = hojeBR();
    let mudou = false;
    for (const [jid, g] of Object.entries(db.grupos)) {
        const falta = g.vence - agora;
        try {
            if (falta > 0 && falta <= AVISAR_COM_DIAS * DIA && g.avisoDia !== hoje) {
                g.avisoDia = hoje; mudou = true;
                const adms = await admsDoGrupo(sock, jid);
                await enviarCard(sock, jid, {
                    card: dadosCard(g, g.nome || "Grupo", await fotoDoGrupo(sock, jid), "ALUGUEL VENCENDO", { rodape: "Renova logo, senpai, antes que eu suma daqui~" }),
                    texto: [
                        "『 ⚠️ 』 ALUGUEL VENCENDO 『 ⚠️ 』", "",
                        `> 🏷️ Grupo: *${g.nome || "Grupo"}*`,
                        `> ⏳ Vence: *${dataHora(g.vence)}*`,
                        `> 📆 Faltam: *${restante(falta)}*`, "",
                        "Quando vencer, eu paro de funcionar aqui: comandos, segurança, boas-vindas, tudo.",
                        adms.length ? `\n👮 ${adms.map(a => "@" + String(a).split("@")[0]).join(" ")}` : "",
                        "▸ Toca no botão pra falar com o dono e renovar."
                    ].join("\n"),
                    botao: { rotulo: "💳 EFETUAR PAGAMENTO", url: linkPagamento(g.nome || "Grupo", g.vence) },
                    mentions: adms
                });
                await avisarDono(sock, `『 ✦ 』 AVISO DE ALUGUEL\n\n🟡 *${g.nome || jid}* vence em *${restante(falta)}* (${dataHora(g.vence)}).`);
            } else if (falta <= 0 && !g.avisouVencido) {
                g.avisouVencido = true; mudou = true;
                await enviarCard(sock, jid, {
                    card: dadosCard(g, g.nome || "Grupo", await fotoDoGrupo(sock, jid), "ALUGUEL VENCIDO", { rodape: "Sem aluguel, sem Nagatoro~" }),
                    texto: [
                        "『 🔒 』 ALUGUEL VENCIDO 『 🔒 』", "",
                        `> 🏷️ Grupo: *${g.nome || "Grupo"}*`,
                        `> ⛔ Venceu em: ${dataHora(g.vence)}`, "",
                        "O sistema foi desligado neste grupo. Renova pra eu voltar a funcionar.",
                        "▸ Toca no botão pra falar com o dono."
                    ].join("\n"),
                    botao: { rotulo: "💳 EFETUAR PAGAMENTO", url: linkPagamento(g.nome || "Grupo", g.vence) }
                });
                await avisarDono(sock, `『 ✦ 』 ALUGUEL VENCIDO\n\n🔴 *${g.nome || jid}* venceu em ${dataHora(g.vence)}.`);
            }
        } catch (e) { console.warn("⚠️ aluguel aviso:", jid, e?.message || e); }
        await new Promise(r => setTimeout(r, 1500));
    }
    if (mudou) salvar(db);
}

function iniciarAluguel(sock) {
    if (sock) sockAtual = sock;
    if (!_intervalo) {
        _intervalo = setInterval(() => verificarVencimentos().catch(() => {}), 30 * 60 * 1000);
        _intervalo.unref?.();
        setTimeout(() => verificarVencimentos().catch(() => {}), 90 * 1000).unref?.();
    }
}

module.exports = {
    sistemaLigado, definirSistema, alugado, bloquearSeNaoAlugado,
    cmdAlugar, cmdDesalugar, cmdAluguel, cmdGruposAlugados, cmdListaGrupos, cmdDiasGrupo, cmdAlugarTodos, cmdModoAluguel,
    iniciarAluguel, verificarVencimentos, _restante: restante, _lerData: lerData
};

// ═════════════ 🚫 VERSÃO GRATUITA: SEM SISTEMA DE ALUGUEL ═════════════
// Esta é a versão gratuita da Nagatoro (veja o arquivo LICENSE): é proibido alugar ou vender.
// Por isso o sistema de aluguel fica desligado aqui — o bot funciona em TODOS os grupos, de graça.
(() => {
    const aviso = async (sock, msg) => {
        const jid = msg?.key?.remoteJid;
        if (!jid) return;
        return sock.sendMessage(jid, { text: "🚫 Esta é a *versão gratuita* da Nagatoro.\n\nAqui não existe sistema de aluguel: o bot funciona em todos os grupos, de graça.\nÉ *proibido alugar ou vender* esta versão — veja o arquivo LICENSE." }, { quoted: msg });
    };
    Object.assign(module.exports, {
        sistemaLigado: () => false,
        definirSistema: () => false,
        alugado: () => true,
        bloquearSeNaoAlugado: async () => false,
        iniciarAluguel: () => {},
        verificarVencimentos: async () => {},
        cmdAlugar: aviso, cmdDesalugar: aviso, cmdAluguel: aviso, cmdGruposAlugados: aviso,
        cmdDiasGrupo: aviso, cmdAlugarTodos: aviso, cmdModoAluguel: aviso,
    });
})();
