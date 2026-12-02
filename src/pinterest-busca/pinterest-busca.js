/* =================================================
   📌 NAGATORO — PINTEREST POR NOME (carrossel)
   📁 Arquivo: pinterest-busca.js

   $pinterest casal   → busca "casal" no Pinterest e manda até 6 imagens
                        num carrossel (igual o do menu), cada uma com 📥 BAIXAR.
   (com link continua do jeito antigo, no comandos-solicitados.js)

   Só 2 mensagens:
     1) "Buscando..." + barrinha (a MESMA mensagem vai sendo editada
        e no fim vira "✅ Mídia baixada com sucesso!")
     2) o carrossel
   No carrossel as imagens vão leves (pra não travar celular);
   o BAIXAR manda a imagem no tamanho original.
================================================= */

const axios = require("axios");
const crypto = require("crypto");
const config = require("../../config");

const MAX_IMAGENS = 6;
const ESPERA_MS = 15000;          // 1 busca a cada 15 s por pessoa
const GUARDA_MS = 30 * 60000;     // botões BAIXAR valem por 30 min
const UA = "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36";

const ultimaBusca = new Map();    // pessoa -> horário
const buscas = new Map();         // id -> { termo, itens:[{url,titulo}], em }

function limparGuardadas() { const a = Date.now(); for (const [k, v] of buscas) if (a - v.em > GUARDA_MS) buscas.delete(k); }

// ───────── 🔎 BUSCA (3 jeitos, um cai no outro) ─────────
const ehImagem = (u) => /^https:\/\/i\.pinimg\.com\//i.test(u) && !/\.(mp4|m3u8|gif)(\?|$)/i.test(u);
function maiorVersao(u) { return String(u).replace(/\/(\d+x|\d+x\d+(_RS)?)\//, "/736x/"); }

async function viaApiPinterest(termo) {
    const data = JSON.stringify({ options: { query: termo, scope: "pins", page_size: 30, rs: "typed" }, context: {} });
    const url = `https://www.pinterest.com/resource/BaseSearchResource/get/?source_url=${encodeURIComponent("/search/pins/?q=" + termo)}&data=${encodeURIComponent(data)}`;
    const r = await axios.get(url, {
        timeout: 15000,
        headers: { "User-Agent": UA, Accept: "application/json, text/javascript, */*; q=0.01", "X-Requested-With": "XMLHttpRequest", "X-Pinterest-PWS-Handler": "www/search/[scope].js", Referer: "https://www.pinterest.com/" },
    });
    const res = r.data?.resource_response?.data?.results || [];
    return res.map(p => ({
        url: p?.images?.orig?.url || p?.images?.["736x"]?.url || "",
        titulo: String(p?.grid_title || p?.title || p?.description || "").trim(),
        video: !!p?.videos,
    })).filter(x => ehImagem(x.url) && !x.video);
}

async function viaPaginaPinterest(termo) {
    const r = await axios.get(`https://www.pinterest.com/search/pins/?q=${encodeURIComponent(termo)}`, {
        timeout: 15000, headers: { "User-Agent": UA, "Accept-Language": "pt-BR,pt;q=0.9" },
    });
    const html = String(r.data || "").replace(/\\u002F/gi, "/").replace(/\\\//g, "/");
    const vistos = new Set(), out = [];
    for (const m of html.matchAll(/https:\/\/i\.pinimg\.com\/(?:originals|736x|564x|474x)\/[0-9a-f]{2}\/[0-9a-f]{2}\/[0-9a-f]{2}\/[0-9a-f]{32}\.(?:jpg|jpeg|png|webp)/gi)) {
        const chave = m[0].split("/").pop(); if (vistos.has(chave)) continue; vistos.add(chave);
        out.push({ url: maiorVersao(m[0]), titulo: "" });
    }
    return out;
}

async function viaDuckDuckGo(termo) {
    const q = `${termo} pinterest`;
    const pg = await axios.get(`https://duckduckgo.com/?q=${encodeURIComponent(q)}&iax=images&ia=images`, { timeout: 12000, headers: { "User-Agent": UA } });
    const vqd = (String(pg.data).match(/vqd=["']?([\d-]+)["']?/) || [])[1];
    if (!vqd) return [];
    const r = await axios.get(`https://duckduckgo.com/i.js?l=br-pt&o=json&q=${encodeURIComponent(q)}&vqd=${vqd}&f=,,,&p=1`, {
        timeout: 12000, headers: { "User-Agent": UA, Referer: "https://duckduckgo.com/" },
    });
    return (r.data?.results || []).map(x => ({ url: x.image, titulo: String(x.title || "").trim() }))
        .filter(x => /^https:\/\//.test(x.url) && !/\.(gif|svg)(\?|$)/i.test(x.url));
}

async function buscarPins(termo) {
    for (const [nome, fn] of [["Pinterest", viaApiPinterest], ["Pinterest (página)", viaPaginaPinterest], ["DuckDuckGo", viaDuckDuckGo]]) {
        try {
            const r = await fn(termo);
            if (r.length >= 3) return r;
            if (r.length) console.log(`📌 pinterest: ${nome} achou só ${r.length} — tentando outro jeito`);
        } catch (e) { console.error(`⚠️ pinterest: ${nome} não respondeu (${e?.response?.status || e?.code || e?.message})`); }
    }
    return [];
}

// ───────── 📥 DOWNLOAD + IMAGEM LEVE PRO CARROSSEL ─────────
async function baixar(url, limite = 12 * 1024 * 1024) {
    const r = await axios.get(url, { responseType: "arraybuffer", timeout: 20000, maxContentLength: limite, headers: { "User-Agent": UA, Referer: "https://www.pinterest.com/" } });
    const b = Buffer.from(r.data);
    if (b.length < 2000) throw new Error("imagem vazia");
    return b;
}
async function versaoLeve(buf) {
    // carrossel pesado trava celular fraco: deita a imagem em 800x? no máx. e JPEG leve
    try {
        const { createCanvas, loadImage } = require("@napi-rs/canvas");
        const img = await loadImage(buf);
        const k = Math.min(1, 800 / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * k)), h = Math.max(1, Math.round(img.height * k));
        const c = createCanvas(w, h); c.getContext("2d").drawImage(img, 0, 0, w, h);
        return c.toBuffer("image/jpeg", 72);
    } catch { return buf.length < 400 * 1024 ? buf : null; }
}

// ───────── 📊 BARRINHA (uma mensagem só, editada) ─────────
function barra(pct) { const n = Math.round(pct / 10); return "▰".repeat(n) + "▱".repeat(10 - n); }
function criarStatus(sock, from, msg, termo, quem) {
    let chave = null, fila = Promise.resolve();
    const montar = (linha, pct) => `🔎 *Buscando "${termo}" no Pinterest...*\n\n${barra(pct)} ${Math.round(pct)}%\n${linha}\n\n👤 @${quem.split("@")[0]}`;
    return {
        async iniciar() { try { const m = await sock.sendMessage(from, { text: montar("🌐 procurando as melhores imagens~", 5), mentions: [quem] }, { quoted: msg }); chave = m?.key || null; } catch {} },
        passo(linha, pct) { if (!chave) return; fila = fila.then(() => sock.sendMessage(from, { text: montar(linha, pct), mentions: [quem], edit: chave }).catch(() => {})); return fila; },
        async fim(texto) {
            await fila;
            if (chave) { try { await sock.sendMessage(from, { text: texto, mentions: [quem], edit: chave }); return; } catch {} }
            await sock.sendMessage(from, { text: texto, mentions: [quem] }, { quoted: msg }).catch(() => {});
        },
    };
}

const FRASES_OK = ["Achei coisa boa, senpai~ arrasta pro lado e escolhe.", "Olha só o que eu achei pra você, hehe~", "Pronto. Escolhe logo antes que eu me arrependa~"];
const FRASES_NADA = ["Procurei, procurei e nada, senpai. Tenta outra palavra~", "Nem o Pinterest sabe o que é isso, hehe~ tenta de outro jeito."];
const sorteia = (l) => l[Math.floor(Math.random() * l.length)];

/** $pinterest <nome> */
async function buscarPinterest(sock, msg, termo) {
    const from = msg.key.remoteJid;
    const quem = msg.key.participantAlt || msg.key.participant || from;
    termo = String(termo || "").replace(/\s+/g, " ").trim().slice(0, 60);
    if (!termo) return sock.sendMessage(from, { text: `📌 Use: ${config.PREFIX}pinterest casal\n(ou ${config.PREFIX}pinterest link do pin)` }, { quoted: msg });

    const ult = ultimaBusca.get(quem) || 0;
    if (Date.now() - ult < ESPERA_MS) {
        const s = Math.ceil((ESPERA_MS - (Date.now() - ult)) / 1000);
        return sock.sendMessage(from, { text: `⏳ Calma, apressadinho(a)~ espera ${s}s pra buscar de novo.` }, { quoted: msg });
    }
    ultimaBusca.set(quem, Date.now());

    const st = criarStatus(sock, from, msg, termo, quem);
    await st.iniciar();

    const achados = await buscarPins(termo);
    if (!achados.length) return st.fim(`❌ *Nada de "${termo}" no Pinterest.*\n> ${sorteia(FRASES_NADA)}`);
    st.passo(`📌 achei ${achados.length} imagens, escolhendo as melhores...`, 20);

    // sorteia entre as 20 primeiras (pedir de novo traz outras)
    const pool = achados.slice(0, 20).sort(() => Math.random() - 0.5);
    const itens = []; let tentou = 0;
    for (let i = 0; i < pool.length && itens.length < MAX_IMAGENS; i += 3) {
        const lote = pool.slice(i, i + 3);
        const res = await Promise.all(lote.map(async (p) => {
            try { const b = await baixar(p.url); const leve = await versaoLeve(b); return leve ? { ...p, leve } : null; } catch { return null; }
        }));
        for (const r of res) if (r && itens.length < MAX_IMAGENS) itens.push(r);
        tentou += lote.length;
        st.passo(`📥 baixando ${itens.length}/${MAX_IMAGENS}`, 20 + Math.min(70, (itens.length / MAX_IMAGENS) * 70));
        if (tentou >= 12 && itens.length >= 3) break; // já tem o bastante, não deixa a pessoa esperando
    }
    if (!itens.length) return st.fim(`❌ *Achei "${termo}", mas as imagens não quiseram baixar.*\n> Tenta de novo daqui a pouco, senpai~`);

    st.passo("🎠 montando o carrossel...", 95);
    limparGuardadas();
    const id = crypto.randomBytes(4).toString("hex");
    buscas.set(id, { termo, itens: itens.map(x => ({ url: x.url, titulo: x.titulo })), em: Date.now() });

    await st.fim(`✅ *Mídia baixada com sucesso!*\n📌 "${termo}" · ${itens.length} imagens\n> ${sorteia(FRASES_OK)}`);

    try {
        const C = require("../menu-carrossel/menu-carrossel");
        const cards = itens.map((x, i) => ({
            imagem: x.leve, chave: `pin|${id}|${i}`,
            texto: `📌 *${i + 1}/${itens.length}*${x.titulo ? `\n${x.titulo.slice(0, 60)}` : ""}`,
            rodape: `Pinterest · ${termo}`,
            botoes: [C.qr("📥 BAIXAR", `pin:${id}:${i}`)],
        }));
        await C.enviarCarrossel(sock, from, {
            texto: `〔 📌 ᴘɪɴᴛᴇʀᴇsᴛ 〕\n"${termo}" · arrasta pro lado e toca em BAIXAR~`,
            rodape: "👑 ᴅᴏᴄᴛᴏʀ ᴠᴀʟᴇʏᴀʀᴅ", cards, modo: "C",
        });
    } catch (e) {
        // carrossel não rolou: manda até 3 imagens normais
        console.error("⚠️ pinterest: carrossel falhou, mandando as imagens soltas:", e?.message || e);
        for (const x of itens.slice(0, 3)) await sock.sendMessage(from, { image: x.leve, caption: `📌 ${termo}` }).catch(() => {});
    }
}

/** botão 📥 BAIXAR do carrossel (id "pin:<id>:<n>") */
async function baixarEscolhida(sock, msg, idBotao) {
    const from = msg.key.remoteJid;
    const quem = msg.key.participantAlt || msg.key.participant || from;
    const [, id, n] = String(idBotao).split(":");
    const b = buscas.get(id), item = b?.itens?.[Number(n)];
    if (!item) return sock.sendMessage(from, { text: `⌛ Essa busca já expirou, senpai~ manda ${config.PREFIX}pinterest de novo.` }, { quoted: msg });
    try {
        let buf;
        try { buf = await baixar(item.url.replace("/736x/", "/originals/")); } catch { buf = await baixar(item.url); }
        return sock.sendMessage(from, { image: buf, caption: `📌 *${b.termo}* · ${Number(n) + 1}/${b.itens.length}\n👤 @${quem.split("@")[0]}`, mentions: [quem] }, { quoted: msg });
    } catch {
        return sock.sendMessage(from, { text: "❌ Essa imagem não quis baixar agora. Escolhe outra do carrossel~" }, { quoted: msg });
    }
}

module.exports = { buscarPinterest, baixarEscolhida, buscarPins };
