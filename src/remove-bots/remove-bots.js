/* =================================================
   🤖 REMOVE-BOTS ($antibot) — remove OUTROS bots dos grupos (sem pegar gente de verdade)
   -------------------------------------------------
   • $antibot 1 / 0 — só o DONO. No PV ou em qualquer grupo, vale pra TODOS
     os grupos de uma vez (database/botconfig.json → ANTIBOT). Avisa os grupos.
   • $antibot permitir @/responder/número — libera um bot (ex.: outro bot seu)
   • $antibot tirar @/responder/número   — tira da lista de liberados
   • $antibot lista                      — mostra os liberados e a lista negra
   • $antibot banir @/responder/número   — põe na lista negra (e remove se estiver no grupo)
   🛡️ LISTA NEGRA: todo bot removido entra nela. Se alguém adicionar de novo,
     ele é removido NA HORA, sem precisar falar nada, e quem adicionou é avisado.
     (permitir/tirar: dono em qualquer lugar; ADM dentro do próprio grupo)

   🧠 Como sabe que é bot (precisa de PROVA, não de palpite):
     cada pessoa ganha pontos por sinais que gente de verdade não faz.
       +3  mandou mensagem com BOTÕES / LISTA / CARROSSEL (o WhatsApp normal não deixa)
       +2  respondeu o comando de outra pessoa em até 2,5s marcando, com textão ou mídia (+1 se for curtinho)
       +2  ID de mensagem no formato da biblioteca de bot (BAE5…)
       +1  mandou algo logo depois do comando de outra pessoa (até 2,5s)
       +1  textão com cara de menu (caixinhas + vários comandos)
       +2  mensagem automática de entrada/saída: até 8s depois de alguém entrar/sair,
           (em até 3s) marcando essa pessoa e com "adicionado", "entrou", "bem-vindo", "saiu"... (+1 se mais devagar ou só um dos dois)
       +1  o nome do perfil tem "bot"
     Prova forte (2+ pontos) → remove NA HORA, na 1ª mensagem. Sinais fracos (+1) precisam somar 2.
   • Bot ADM: o bot rebaixa e depois remove.
   • Nunca remove: o dono, o próprio bot, quem está liberado, o criador do grupo.
   • Se não puder remover (não sou ADM / é o criador), marca os ADMs.
   • Tudo é registrado no PV do dono. Erro aqui nunca derruba o bot.
================================================= */
const fs = require("fs");
const path = require("path");
const config = require("../../config");

const ARQ_CFG = path.join(__dirname, "../../database/botconfig.json");
const ARQ = path.join(__dirname, "../dados/anti-bot.json");

const PONTOS_PRA_REMOVER = 2; // 1 prova forte já remove na hora
const JANELA_MS = 30 * 60 * 1000;
const RESPOSTA_RAPIDA_MS = 2500;
const LOGO_DEPOIS_MS = 2500;

// ═════════════ ⚙️ liga/desliga global ═════════════
function lerCfg() { try { return JSON.parse(fs.readFileSync(ARQ_CFG, "utf8")) || {}; } catch { return {}; } }
function ligado() { const v = String(lerCfg().ANTIBOT ?? "off").toLowerCase(); return v === "on" || v === "true" || v === "1"; }
function definir(on) {
    const c = lerCfg(); c.ANTIBOT = on ? "on" : "off";
    fs.mkdirSync(path.dirname(ARQ_CFG), { recursive: true });
    fs.writeFileSync(ARQ_CFG, JSON.stringify(c, null, 2));
}

// ═════════════ 📒 liberados ═════════════
function lerDados() { try { const d = JSON.parse(fs.readFileSync(ARQ, "utf8")) || {}; d.permitidos = d.permitidos || []; d.banidos = d.banidos || {}; return d; } catch { return { permitidos: [], banidos: {} }; } }
// 🚫 LISTA NEGRA: bot removido fica marcado. Se alguém adicionar de novo, sai na hora.
function banir(nums, nome) {
    const d = lerDados(); const chave = nums.find(Boolean); if (!chave) return;
    d.banidos[chave] = { nums: [...new Set(nums.filter(Boolean))], nome: nome || "", ts: Date.now(), readicoes: (d.banidos[chave]?.readicoes || 0) };
    salvarDados(d);
}
function banidoDe(nums) {
    const d = lerDados();
    for (const [k, b] of Object.entries(d.banidos)) if (nums.some(n => n && b.nums.includes(n))) return [k, b];
    return null;
}
function desbanir(nums) {
    const d = lerDados(); let mudou = false;
    for (const [k, b] of Object.entries(d.banidos)) if (nums.some(n => b.nums.includes(n))) { delete d.banidos[k]; mudou = true; }
    if (mudou) salvarDados(d);
}
function salvarDados(d) { try { fs.mkdirSync(path.dirname(ARQ), { recursive: true }); fs.writeFileSync(ARQ, JSON.stringify(d, null, 2)); } catch {} }

// ═════════════ 🔎 helpers ═════════════
const soNum = (j) => String(j || "").split("@")[0].split(":")[0].replace(/\D/g, "");
function idsDoBot(sock) { return [soNum(sock?.user?.id), soNum(sock?.user?.lid)].filter(Boolean); }
function ehDonoId(...ids) {
    const lista = [config.OWNER_NUMBER, config.OWNER_LID, ...(Array.isArray(config.DONOS_EXTRAS) ? config.DONOS_EXTRAS : []),
        ...(Array.isArray(lerCfg().DONOS_EXTRAS) ? lerCfg().DONOS_EXTRAS : [])].map(soNum).filter(Boolean);
    return ids.filter(Boolean).some(i => lista.includes(soNum(i)));
}
function ehDonoMsg(msg) {
    if (msg?.key?.fromMe) return true;
    try {
        const { ehDono } = require("../utils-validacao/utils-validacao");
        const k = msg.key || {}, from = k.remoteJid || "";
        return ehDono([k.participant, k.participantAlt, k.remoteJidAlt, from.endsWith("@g.us") ? null : from].filter(Boolean), config.OWNER_NUMBER);
    } catch { return false; }
}
function liberado(...ids) { const p = lerDados().permitidos; return ids.filter(Boolean).some(i => p.includes(soNum(i))); }
function grupoLiberadoAluguel(g) { try { const a = require("../aluguel/aluguel"); return !a.sistemaLigado() || a.alugado(g); } catch { return true; } }

// tira as "cascas" (temporária, visualização única...) pra ver o tipo de verdade
function miolo(m) {
    let x = m || {};
    for (let i = 0; i < 5; i++) {
        const dentro = x.ephemeralMessage?.message || x.viewOnceMessage?.message || x.viewOnceMessageV2?.message ||
            x.viewOnceMessageV2Extension?.message || x.documentWithCaptionMessage?.message || x.deviceSentMessage?.message ||
            x.editedMessage?.message;
        if (!dentro) break;
        x = dentro;
    }
    return x;
}
function textoDe(m) {
    const x = miolo(m);
    return String(x.conversation || x.extendedTextMessage?.text || x.imageMessage?.caption || x.videoMessage?.caption ||
        x.interactiveMessage?.body?.text || x.buttonsMessage?.contentText || x.listMessage?.description || "").trim();
}
const RE_CMD = /^[.$!#/][a-z0-9]/i;
function ehComando(t) { return RE_CMD.test(String(t || "").trim()); }

// mensagens que o WhatsApp normal NÃO deixa uma pessoa mandar
function tipoSoDeBot(m) {
    const x = miolo(m);
    if (x.buttonsMessage) return "mensagem com botões";
    if (x.listMessage) return "mensagem com lista";
    if (x.templateMessage) return "mensagem com botões (template)";
    if (x.interactiveMessage) return "mensagem interativa (botões/carrossel)";
    if (x.highlyStructuredMessage) return "mensagem estruturada de bot";
    return null;
}
function pareceMenu(t) {
    const linhas = String(t || "").split("\n");
    if (linhas.length < 8) return false;
    const caixas = linhas.filter(l => /^[\s>]*[╭╰│┃├└┌━═『❲▸➤◈⬡✦❀•⭔⊷]/.test(l)).length;
    const cmds = (String(t).match(/(^|\s)[.$!#/][a-z]{3,}/gi) || []).length;
    return caixas >= 4 && cmds >= 4;
}

// ═════════════ 🧠 memória curta ═════════════
const vistos = new Map();     // id da msg -> { ts, autor, cmd }
const ultimoCmd = new Map();  // grupo -> { ts, autor }
const suspeitos = new Map();  // grupo|pessoa -> [{ ts, pts, motivo }]
const emAcao = new Set();

function lembrar(id, info) {
    vistos.set(id, info);
    if (vistos.size > 3000) { const k = vistos.keys().next().value; vistos.delete(k); }
}
function somar(grupo, pessoa, pts, motivo) {
    const chave = grupo + "|" + pessoa;
    const agora = Date.now();
    const lista = (suspeitos.get(chave) || []).filter(e => agora - e.ts < JANELA_MS);
    lista.push({ ts: agora, pts, motivo });
    suspeitos.set(chave, lista);
    return lista;
}

// ═════════════ 🚪 entradas e saídas (pra pegar bot de boas-vindas) ═════════════
const eventos = new Map(); // grupo -> { ts, nums: Set }
const _instalados = new WeakSet();
function instalarEventos(sock) {
    if (!sock?.ev || _instalados.has(sock)) return;
    _instalados.add(sock);
    sock.ev.on("group-participants.update", (u) => {
        try {
            if (!u?.id || !["add", "remove", "promote", "demote"].includes(u.action)) return;
            const nums = new Set();
            for (const p of u.participants || []) for (const v of (typeof p === "string" ? [p] : [p.id, p.phoneNumber, p.lid, p.jid])) { const n = soNum(v); if (n) nums.add(n); }
            if (u.author) nums.add("autor:" + soNum(u.author));
            eventos.set(u.id, { ts: Date.now(), nums });
            if (u.action === "add") barrarBanidos(sock, u).catch(e => console.error("anti-bot (lista negra):", e?.message || e));
        } catch {}
    });
}
async function barrarBanidos(sock, u) {
    if (!ligado() || !grupoLiberadoAluguel(u.id)) return;
    for (const p of u.participants || []) {
        const ids = typeof p === "string" ? [p] : [p.id, p.phoneNumber, p.lid, p.jid];
        const nums = ids.map(soNum).filter(Boolean);
        if (!nums.length || liberado(...ids) || ehDonoId(...ids)) continue;
        const achado = banidoDe(nums);
        if (!achado) continue;
        const [chave, ban] = achado;
        const alvo = (typeof p === "string" ? p : p.id) || ids.find(Boolean);
        let meta = null; try { meta = await sock.groupMetadata(u.id); } catch {}
        const autor = u.author || "";
        const autorEhDono = autor && ehDonoId(autor);
        let removido = false, porque = "";
        if (!botEhAdm(meta, sock)) porque = "eu não sou ADM do grupo";
        else { try { await sock.groupParticipantsUpdate(u.id, [alvo], "remove"); removido = true; } catch (e) { porque = "o WhatsApp não deixou"; } }
        const d = lerDados(); if (d.banidos[chave]) { d.banidos[chave].readicoes = (d.banidos[chave].readicoes || 0) + 1; d.banidos[chave].nums = [...new Set([...d.banidos[chave].nums, ...nums])]; salvarDados(d); }
        const vezes = d.banidos[chave]?.readicoes || 1;
        const tagAlvo = "@" + String(alvo).split("@")[0];
        const tagAutor = autor && !autorEhDono ? "@" + String(autor).split("@")[0] : "";
        const texto = removido
            ? `『 🛡️ 』 *ANTI-BOT — PROTEÇÃO ATIVA* 『 🛡️ 』

${tagAlvo} já foi identificado como *bot* e está na *lista negra*. Foi removido de novo na hora.
` +
              (tagAutor ? `
${tagAutor}, outros bots não são permitidos aqui. Adicionar de novo não adianta: ele sempre vai sair.
` : "") +
              `
> 🔁 Tentativas de readicionar: *${vezes}*`
            : `『 🛡️ 』 *ANTI-BOT — PROTEÇÃO ATIVA* 『 🛡️ 』

${tagAlvo} está na *lista negra* de bots, mas não consegui remover porque ${porque}.`;
        await sock.sendMessage(u.id, { text: texto, mentions: [alvo, ...(tagAutor ? [autor] : [])] }).catch(() => {});
        const dono = soNum(config.OWNER_NUMBER);
        if (dono) await sock.sendMessage(dono + "@s.whatsapp.net", { text:
            `『 🛡️ 』 *ANTI-BOT — BOT READICIONADO* 『 🛡️ 』

> 👥 Grupo: *${meta?.subject || u.id}*
> 🤖 Bot: *${ban.nome || "sem nome"}* (${nums.find(n => n.length >= 10 && n.length <= 13) || nums[0]})
> 👤 Quem adicionou: ${autor ? soNum(autor) : "?"}
> 📌 ${removido ? "🚫 removido de novo" : "⚠️ " + porque}
> 🔁 Tentativas: ${vezes}` }).catch(() => {});
    }
}

const RE_EVENTO = /\b(adicionad[oa]|entrou|entrar(am)?|bem[- ]?vind[oa]|saiu|sa[ií]ram|removid[oa]|promovid[oa]|rebaixad[oa]|novo membro|nov[oa]\(?a?\)? integrante|deixou o grupo)\b/i;

// ═════════════ 👀 chamado em TODA mensagem de grupo ═════════════
async function observar(sock, msg, from) {
    try {
        if (!from?.endsWith("@g.us") || msg.key?.fromMe || !msg.message) return;
        instalarEventos(sock);
        const autor = msg.key.participant || "";
        if (!autor || autor.endsWith("@bot")) return; // Meta AI e afins: não mexe
        const agora = Date.now();
        const texto = textoDe(msg.message);
        const cmd = ehComando(texto);
        const corpo = miolo(msg.message);
        const chaveCtx = Object.keys(corpo).find(k => corpo[k] && typeof corpo[k] === "object" && corpo[k].contextInfo);
        const ctx = chaveCtx ? corpo[chaveCtx].contextInfo : {};

        // guarda pra comparar depois (mesmo com o anti-bot desligado não custa nada)
        lembrar(msg.key.id, { ts: agora, autor, cmd });
        const anterior = ultimoCmd.get(from);
        if (cmd) ultimoCmd.set(from, { ts: agora, autor });

        if (!ligado() || !grupoLiberadoAluguel(from)) return;
        const alt = msg.key.participantAlt || "";
        if (idsDoBot(sock).some(b => [autor, alt].map(soNum).includes(b))) return;
        if (ehDonoId(autor, alt) || liberado(autor, alt)) return;

        const sinais = [];
        const tipo = tipoSoDeBot(msg.message);
        if (tipo) sinais.push([3, tipo]);
        const citada = ctx.stanzaId ? vistos.get(ctx.stanzaId) : null;
        if (citada && citada.cmd && citada.autor !== autor && agora - citada.ts < RESPOSTA_RAPIDA_MS) {
            // bot responde o comando na hora com textão ou mídia; pessoa no máximo solta um "kkk"
            const x = miolo(msg.message);
            const midia = !!(x.imageMessage || x.videoMessage || x.audioMessage || x.stickerMessage || x.documentMessage);
            const forte = midia || texto.length >= 15;
            sinais.push([forte ? 2 : 1, `respondeu um comando em ${((agora - citada.ts) / 1000).toFixed(1)}s${midia ? " com mídia" : ""}`]);
        }
        else if (!cmd && anterior && anterior.autor !== autor && agora - anterior.ts < LOGO_DEPOIS_MS)
            sinais.push([1, "falou logo depois do comando de outra pessoa"]);
        const id = String(msg.key.id || "");
        if (/^BAE5/i.test(id) && id.length === 16) sinais.push([2, "ID de mensagem de biblioteca de bot"]);
        if (pareceMenu(texto)) sinais.push([1, "textão com cara de menu de bot"]);
        // 🚪 mandou mensagem automática logo depois de alguém entrar/sair
        const ev = eventos.get(from);
        if (ev && agora - ev.ts < 8000 && !ev.nums.has("autor:" + soNum(autor)) && !ev.nums.has(soNum(autor)) && !ev.nums.has(soNum(alt))) {
            const marcou = (ctx.mentionedJid || []).some(j => ev.nums.has(soNum(j)));
            const falaDeEvento = RE_EVENTO.test(texto);
            // gente de verdade não digita "@fulano foi adicionado" em menos de 3s
            if (marcou && falaDeEvento && agora - ev.ts < 3000) sinais.push([2, `mensagem automática ${((agora - ev.ts) / 1000).toFixed(1)}s depois de alguém entrar/sair`]);
            else if (marcou || falaDeEvento) sinais.push([1, "reagiu na hora à entrada/saída de alguém"]);
        }
        if (/\bbot\b|b0t|ʙᴏᴛ/i.test(String(msg.pushName || ""))) sinais.push([1, "o nome do perfil tem \"bot\""]);
        if (!sinais.length) return;

        let lista;
        for (const [p, m] of sinais) lista = somar(from, autor, p, m);
        const total = lista.reduce((s, e) => s + e.pts, 0);
        if (total < PONTOS_PRA_REMOVER) return;

        const chave = from + "|" + autor;
        if (emAcao.has(chave)) return;
        emAcao.add(chave);
        const motivos = [...new Set(lista.map(e => e.motivo))];
        try { await agir(sock, from, { id: autor, alt, nome: msg.pushName || "" }, motivos, total); }
        finally { suspeitos.delete(chave); setTimeout(() => emAcao.delete(chave), 60000); }
    } catch (e) { console.error("anti-bot:", e?.message || e); }
}

function botEhAdm(meta, sock) {
    const bot = idsDoBot(sock);
    return !!(meta?.participants || []).find(x => x.admin && [x.id, x.lid, x.jid, x.phoneNumber].some(i => bot.includes(soNum(i))));
}
function admsPraMarcar(meta, sock, alvoId) {
    const bot = idsDoBot(sock);
    return (meta?.participants || []).filter(x => x.admin && x.id !== alvoId && ![x.id, x.phoneNumber].some(i => bot.includes(soNum(i)))).map(x => x.id).slice(0, 3);
}

async function agir(sock, grupo, p, motivos, total) {
    let meta = null; try { meta = await sock.groupMetadata(grupo); } catch {}
    const ids = [p.id, p.alt].filter(Boolean);
    const part = meta?.participants?.find(x => ids.some(i => [x.id, x.lid, x.jid, x.phoneNumber].includes(i)));
    if (meta && !part) return; // já saiu
    const alvo = part?.id || p.id;
    if (ehDonoId(alvo, part?.phoneNumber, part?.jid)) return;
    const tag = "@" + alvo.split("@")[0];
    const listaMotivos = motivos.map(m => `> • ${m}`).join("\n");
    const adms = admsPraMarcar(meta, sock, alvo);

    let removido = false, porque = "";
    if (part?.admin === "superadmin") porque = "ele é o criador do grupo";
    else if (!botEhAdm(meta, sock)) porque = "eu não sou ADM do grupo";
    else {
        try {
            if (part?.admin) await sock.groupParticipantsUpdate(grupo, [alvo], "demote").catch(() => {});
            await sock.groupParticipantsUpdate(grupo, [alvo], "remove");
            removido = true;
            banir([soNum(p.alt), soNum(p.id), soNum(part?.phoneNumber), soNum(part?.id), soNum(part?.jid)], p.nome);
        } catch (e) { porque = "o WhatsApp não deixou (" + (e?.message || "erro") + ")"; }
    }

    const texto = removido
        ? `『 🤖 』 *ANTI-BOT — BOT REMOVIDO* 『 🤖 』\n\n${tag} foi identificado como *bot* e removido do grupo${part?.admin ? " (era ADM: rebaixado e removido)" : ""}.\n\n🔎 *Provas:*\n${listaMotivos}\n\n_Se era um bot autorizado, um ADM pode liberar com *${config.PREFIX}antibot permitir* e adicionar de novo._`
        : `『 🤖 』 *ANTI-BOT — BOT DETECTADO* 『 🤖 』\n\n${tag} foi identificado como *bot*, mas não consegui remover porque ${porque}.\n\n🔎 *Provas:*\n${listaMotivos}\n\n${adms.length ? adms.map(a => "@" + a.split("@")[0]).join(" ") + ", " : ""}peço que um ADM avalie.`;
    await sock.sendMessage(grupo, { text: texto, mentions: [alvo, ...(removido ? [] : adms)] }).catch(() => {});

    const dono = soNum(config.OWNER_NUMBER);
    if (dono) await sock.sendMessage(dono + "@s.whatsapp.net", { text:
        `『 🤖 』 *REGISTRO ANTI-BOT* 『 🤖 』\n\n> 👥 Grupo: *${meta?.subject || grupo}*\n> 🤖 Bot: *${p.nome || "sem nome"}* (${soNum(p.alt) || soNum(p.id)})\n> 📌 ${removido ? "🚫 REMOVIDO" : "⚠️ não removido — " + porque}\n> 🎯 Pontos: ${total}\n${listaMotivos}` }).catch(() => {});
}

// ═════════════ 📣 aviso nos grupos ═════════════
const espera = (ms) => new Promise(r => setTimeout(r, ms));
async function avisarGrupos(sock, on) {
    let grupos = {}; try { grupos = await sock.groupFetchAllParticipating(); } catch { return { enviados: 0, fora: 0 }; }
    let enviados = 0, fora = 0;
    for (const id of Object.keys(grupos)) {
        if (!grupoLiberadoAluguel(id)) { fora++; continue; }
        const texto = on
            ? `『 🤖 』 *SISTEMA ANTI-BOT ATIVADO* 『 🤖 』\n\nRecebi uma ordem do meu criador, *Doctor Valeyard*: a partir de agora *outros bots não são permitidos* neste grupo.\n\n> 🔎 Identifico bot por provas (botões, listas, respostas automáticas instantâneas), nunca por palpite.\n> 🚫 Bot identificado é removido — mesmo se for ADM.\n> 👥 Membros de verdade não são afetados.\n\n_ADM que quiser manter um bot pode liberar com *${config.PREFIX}antibot permitir* respondendo a mensagem dele._`
            : `『 🤖 』 *SISTEMA ANTI-BOT DESATIVADO* 『 🤖 』\n\nRecebi uma ordem do meu criador, *Doctor Valeyard*: outros bots voltaram a ser permitidos neste grupo.`;
        try { await sock.sendMessage(id, { text: texto }); enviados++; } catch {}
        await espera(2500 + Math.floor(Math.random() * 2000));
    }
    return { enviados, fora };
}

// ═════════════ 🎛️ $antibot ═════════════
let _avisando = false;
function alvoDoComando(msg, args) {
    const ctx = miolo(msg.message).extendedTextMessage?.contextInfo || {};
    const ids = [];
    if (ctx.participant) ids.push(ctx.participant);
    for (const j of ctx.mentionedJid || []) ids.push(j);
    const n = soNum(args.slice(1).join(""));
    if (n.length >= 8) ids.push(n);
    return ids;
}
async function cmdAntiBot(sock, msg, args) {
    const from = msg.key.remoteJid, P = config.PREFIX;
    args = (args || []).map(String);
    const op = String(args[0] || "").toLowerCase();
    const dono = ehDonoMsg(msg);
    const responder = (text, mentions) => sock.sendMessage(from, { text, mentions }, { quoted: msg });

    if (["permitir", "liberar", "tirar", "remover", "lista", "banir"].includes(op)) {
        let pode = dono;
        if (!pode && from.endsWith("@g.us")) {
            try {
                const meta = await sock.groupMetadata(from);
                const k = msg.key;
                pode = !!meta.participants.find(x => x.admin && [k.participant, k.participantAlt].filter(Boolean).some(i => [x.id, x.lid, x.phoneNumber].includes(i)));
            } catch {}
        }
        if (!pode) return responder("🚫 Só ADM ou o dono do bot mexe na lista do Anti-Bot.");
        const d = lerDados();
        if (op === "lista") {
            const ban = Object.values(d.banidos);
            return responder(`『 🤖 』 ANTI-BOT — LIBERADOS 『 🤖 』\n\n${d.permitidos.length ? d.permitidos.map((n, i) => `> ${i + 1}. ${n}`).join("\n") : "> Nenhum bot liberado."}\n\n『 🚫 』 LISTA NEGRA 『 🚫 』\n\n${ban.length ? ban.map((b, i) => `> ${i + 1}. ${b.nome || "sem nome"} (${b.nums.find(n => n.length >= 10 && n.length <= 13) || b.nums[0]}) · readicionado ${b.readicoes || 0}x`).join("\n") : "> Nenhum bot na lista negra."}`);
        }
        const ids = alvoDoComando(msg, args);
        if (!ids.length) return responder(`Responda a mensagem do bot (ou marque/digite o número):\n▸ *${P}antibot ${op} @bot*`);
        const nums = [...new Set(ids.map(soNum).filter(Boolean))];
        if (op === "banir") {
            const P2 = lerDados(); P2.permitidos = P2.permitidos.filter(n => !nums.includes(n)); salvarDados(P2);
            banir(nums, "banido manualmente");
            let saiu = "";
            if (from.endsWith("@g.us")) {
                try {
                    const meta = await sock.groupMetadata(from);
                    const part = meta.participants.find(x => [x.id, x.phoneNumber, x.lid, x.jid].some(i => nums.includes(soNum(i))));
                    if (part && botEhAdm(meta, sock) && !ehDonoId(part.id, part.phoneNumber)) {
                        if (part.admin) await sock.groupParticipantsUpdate(from, [part.id], "demote").catch(() => {});
                        await sock.groupParticipantsUpdate(from, [part.id], "remove"); saiu = "\n> 🚫 Removido do grupo agora.";
                        const d3 = lerDados(); const k = Object.keys(d3.banidos).find(k => d3.banidos[k].nums.some(n => nums.includes(n)));
                        if (k) { d3.banidos[k].nums = [...new Set([...d3.banidos[k].nums, soNum(part.id), soNum(part.phoneNumber)].filter(Boolean))]; salvarDados(d3); }
                    }
                } catch {}
            }
            return responder(`『 🚫 』 ANTI-BOT — LISTA NEGRA 『 🚫 』\n\n> Bot colocado na lista negra.${saiu}\n> Se alguém adicionar de novo, sai na hora.`);
        }
        if (op === "permitir" || op === "liberar") { desbanir(nums); const d2 = lerDados(); d2.permitidos = [...new Set([...d2.permitidos, ...nums])]; salvarDados(d2); return responder(`『 🤖 』 ANTI-BOT 『 🤖 』\n\n> ✅ Liberado: ${ids.map(i => "@" + String(i).split("@")[0]).join(" ")}\n> Esse bot não será removido em nenhum grupo.`, ids.filter(i => String(i).includes("@"))); }
        d.permitidos = d.permitidos.filter(n => !nums.includes(n)); salvarDados(d);
        return responder(`『 🤖 』 ANTI-BOT 『 🤖 』\n\n> 🗑️ Tirado da lista de liberados.`);
    }

    if (!dono) return responder("🚫 Só o dono do bot pode ligar/desligar o Anti-Bot.");
    let on;
    if (["1", "on", "ligar", "ativar"].includes(op)) on = true;
    else if (["0", "off", "desligar", "desativar"].includes(op)) on = false;
    else return responder(
        `『 🤖 』 ANTI-BOT 『 🤖 』\n\n> Agora: ${ligado() ? "🟢 *LIGADO*" : "🔴 *DESLIGADO*"} (vale pra todos os grupos)\n\n` +
        `▸ *${P}antibot 1* — liga e avisa os grupos\n▸ *${P}antibot 0* — desliga e avisa os grupos\n` +
        `▸ *${P}antibot permitir* — responda o bot que pode ficar\n▸ *${P}antibot tirar* — tira da lista\n▸ *${P}antibot banir* — responda o bot: lista negra + remove\n▸ *${P}antibot lista* — liberados e lista negra`);
    if (ligado() === on) return responder(`『 🤖 』 ANTI-BOT 『 🤖 』\n\n> Já está ${on ? "🟢 *LIGADO*" : "🔴 *DESLIGADO*"} em todos os grupos.`);
    definir(on);
    if (!on) suspeitos.clear();
    await responder(`『 🤖 』 ANTI-BOT 『 🤖 』\n\n> ${on ? "🟢 *LIGADO em todos os grupos*" : "🔴 *DESLIGADO em todos os grupos*"}\n> 📣 Avisando os grupos agora (um por vez, pra não cair o número)...`);
    if (_avisando) return;
    _avisando = true;
    try {
        const r = await avisarGrupos(sock, on);
        await responder(`『 🤖 』 ANTI-BOT 『 🤖 』\n\n> ✅ Aviso enviado em *${r.enviados}* grupo(s).${r.fora ? `\n> 🔕 *${r.fora}* sem aluguel ficaram de fora.` : ""}`).catch(() => {});
    } finally { _avisando = false; }
}

module.exports = { observar, cmdAntiBot, ligado, instalarEventos };
