/* =================================================
   🎬 NAGATORO — TIKTOK POR NOME (carrossel)
   📁 Arquivo: tiktok-busca.js

   $tiktok gato engraçado → busca no TikTok e manda até 5 vídeos num
   carrossel (capa leve + título + autor), cada um com 📥 BAIXAR e 🎵 ÁUDIO.
   (com link continua do jeito antigo, pelo musica.js)

   Só 2 mensagens: "Buscando..." com barrinha (editada até virar
   "✅ Mídia baixada com sucesso!") e o carrossel.
   Se o carrossel falhar, manda a lista em texto com os vídeos numerados.
================================================= */

const axios = require("axios");
const crypto = require("crypto");
const config = require("../../config");

const MAX_VIDEOS = 5;
const ESPERA_MS = 15000;
const GUARDA_MS = 30 * 60000;
const LIMITE_VIDEO = 60 * 1024 * 1024;
const UA = "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36";
const TIKWM = "https://www.tikwm.com";

const ultimaBusca = new Map();
const buscas = new Map();
const abs = (u) => !u ? "" : /^https?:\/\//i.test(u) ? u : TIKWM + (String(u).startsWith("/") ? "" : "/") + u;
const num = (n) => { n = Number(n) || 0; return n >= 1e6 ? (n / 1e6).toFixed(1).replace(".0", "") + "M" : n >= 1e3 ? (n / 1e3).toFixed(1).replace(".0", "") + "mil" : String(n); };
const tempo = (s) => { s = Math.round(Number(s) || 0); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
function limparGuardadas() { const a = Date.now(); for (const [k, v] of buscas) if (a - v.em > GUARDA_MS) buscas.delete(k); }

// ───────── 🔎 BUSCA ─────────
async function buscarVideos(termo) {
    const corpo = new URLSearchParams({ keywords: termo, count: "12", cursor: "0", HD: "1" }).toString();
    const r = await axios.post(`${TIKWM}/api/feed/search`, corpo, {
        timeout: 20000, headers: { "User-Agent": UA, "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8", Referer: TIKWM + "/" },
    });
    const lista = r.data?.data?.videos || r.data?.data || [];
    return (Array.isArray(lista) ? lista : []).map(v => ({
        id: v.video_id || v.id,
        titulo: String(v.title || "").replace(/\s+/g, " ").trim(),
        capa: abs(v.cover || v.origin_cover || v.ai_dynamic_cover),
        video: abs(v.play || v.wmplay || v.hdplay),
        audio: abs(v.music || v.music_info?.play),
        autor: v.author?.unique_id || v.author?.nickname || "",
        duracao: v.duration || 0, views: v.play_count || 0, likes: v.digg_count || 0,
    })).filter(v => v.video && v.capa);
}

// 🔁 plano B: acha links de vídeo num buscador e pega os dados de cada um pelo
// mesmo caminho que o bot já usa pra baixar TikTok por link (tikwm /api/?url=)
const RE_VIDEO = /https?:\/\/(?:www\.|m\.)?tiktok\.com\/@[\w.-]+\/video\/\d+/gi;
async function linksDoBuscador(termo) {
    const q = `site:tiktok.com ${termo}`;
    const achados = new Set();
    const colher = (html) => { for (const m of String(html).replace(/%2F/gi, "/").replace(/%3A/gi, ":").replace(/%40/gi, "@").matchAll(RE_VIDEO)) achados.add(m[0].replace("m.tiktok", "www.tiktok")); };
    const tentativas = [
        () => axios.get(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(q)}`, { timeout: 12000, headers: { "User-Agent": UA, "Accept-Language": "pt-BR,pt;q=0.9" } }),
        () => axios.get(`https://www.bing.com/search?q=${encodeURIComponent(q)}&count=30&setlang=pt-BR`, { timeout: 12000, headers: { "User-Agent": UA, "Accept-Language": "pt-BR,pt;q=0.9" } }),
        () => axios.get(`https://duckduckgo.com/html/?q=${encodeURIComponent(q + " video")}`, { timeout: 12000, headers: { "User-Agent": UA } }),
    ];
    for (const t of tentativas) {
        try { colher((await t()).data); } catch (e) { console.error(`⚠️ tiktok: buscador não respondeu (${e?.response?.status || e?.code || e?.message})`); }
        if (achados.size >= 8) break;
    }
    return [...achados];
}
async function dadosDoLink(link) {
    const r = await axios.get(`${TIKWM}/api/`, { params: { url: link, hd: 1 }, timeout: 15000, headers: { "User-Agent": "Mozilla/5.0" } });
    const v = r.data?.data; if (!v) return null;
    return {
        id: v.id || link.split("/").pop(), titulo: String(v.title || "").replace(/\s+/g, " ").trim(),
        capa: abs(v.cover || v.origin_cover), video: abs(v.play || v.wmplay || v.hdplay), audio: abs(v.music || v.music_info?.play),
        autor: v.author?.unique_id || (link.match(/@([\w.-]+)/) || [])[1] || "", duracao: v.duration || 0, views: v.play_count || 0, likes: v.digg_count || 0,
    };
}
async function viaBuscador(termo, quantos) {
    const links = (await linksDoBuscador(termo)).sort(() => Math.random() - .5).slice(0, quantos + 3);
    const out = [];
    for (const l of links) { // tikwm grátis aceita ~1 pedido por segundo: vai um de cada vez
        if (out.length >= quantos) break;
        try { const d = await dadosDoLink(l); if (d && d.video && d.capa) out.push(d); } catch {}
        await new Promise(r => setTimeout(r, 1100));
    }
    return out;
}

async function baixar(url, limite) {
    const r = await axios.get(url, { responseType: "arraybuffer", timeout: 60000, maxContentLength: limite, headers: { "User-Agent": UA, Referer: TIKWM + "/" } });
    return Buffer.from(r.data);
}
async function capaLeve(url) {
    const buf = await baixar(url, 6 * 1024 * 1024);
    try {
        const { createCanvas, loadImage } = require("@napi-rs/canvas");
        const img = await loadImage(buf);
        const k = Math.min(1, 720 / Math.max(img.width, img.height));
        const w = Math.round(img.width * k), h = Math.round(img.height * k);
        const c = createCanvas(w, h), g = c.getContext("2d"); g.drawImage(img, 0, 0, w, h);
        // ▶ no meio da capa, pra parecer vídeo
        const r = Math.min(w, h) * .11; g.fillStyle = "rgba(0,0,0,.45)"; g.beginPath(); g.arc(w / 2, h / 2, r * 1.5, 0, 7); g.fill();
        g.fillStyle = "#fff"; g.beginPath(); g.moveTo(w / 2 - r * .55, h / 2 - r * .8); g.lineTo(w / 2 + r * .85, h / 2); g.lineTo(w / 2 - r * .55, h / 2 + r * .8); g.fill();
        return c.toBuffer("image/jpeg", 72);
    } catch { return buf.length < 400 * 1024 ? buf : null; }
}

// ───────── 📊 BARRINHA (mensagem única editada) ─────────
const barra = (p) => { const n = Math.round(p / 10); return "▰".repeat(n) + "▱".repeat(10 - n); };
function criarStatus(sock, from, msg, termo, quem) {
    let chave = null, fila = Promise.resolve();
    const montar = (linha, p) => `🔎 *Buscando "${termo}" no TikTok...*\n\n${barra(p)} ${Math.round(p)}%\n${linha}\n\n👤 @${quem.split("@")[0]}`;
    return {
        async iniciar() { try { const m = await sock.sendMessage(from, { text: montar("🌐 caçando os vídeos mais legais~", 5), mentions: [quem] }, { quoted: msg }); chave = m?.key || null; } catch {} },
        passo(linha, p) { if (!chave) return; fila = fila.then(() => sock.sendMessage(from, { text: montar(linha, p), mentions: [quem], edit: chave }).catch(() => {})); },
        async fim(texto) {
            await fila;
            if (chave) { try { await sock.sendMessage(from, { text: texto, mentions: [quem], edit: chave }); return; } catch {} }
            await sock.sendMessage(from, { text: texto, mentions: [quem] }, { quoted: msg }).catch(() => {});
        },
    };
}
const sorteia = (l) => l[Math.floor(Math.random() * l.length)];

/** $tiktok <nome> */
async function buscarTikTok(sock, msg, termo) {
    const from = msg.key.remoteJid;
    const quem = msg.key.participantAlt || msg.key.participant || from;
    termo = String(termo || "").replace(/\s+/g, " ").trim().slice(0, 60);
    if (!termo) return sock.sendMessage(from, { text: `🎬 Use: ${config.PREFIX}tiktok gato engraçado\n(ou ${config.PREFIX}tiktok link do vídeo)` }, { quoted: msg });
    const ult = ultimaBusca.get(quem) || 0;
    if (Date.now() - ult < ESPERA_MS) return sock.sendMessage(from, { text: `⏳ Calma~ espera ${Math.ceil((ESPERA_MS - (Date.now() - ult)) / 1000)}s pra buscar de novo, senpai.` }, { quoted: msg });
    ultimaBusca.set(quem, Date.now());

    const st = criarStatus(sock, from, msg, termo, quem);
    await st.iniciar();
    let achados = [];
    try { achados = await buscarVideos(termo); } catch (e) { console.error(`⚠️ tiktok: a busca do tikwm não respondeu (${e?.response?.status || e?.code || e?.message}) — tentando pelo buscador`); }
    if (achados.length < 3) {
        st.passo("🌐 procurando por outro caminho...", 15);
        try { const extra = await viaBuscador(termo, MAX_VIDEOS); if (extra.length) achados = [...achados, ...extra]; } catch (e) { console.error("⚠️ tiktok: plano B falhou:", e?.message || e); }
    }
    if (!achados.length) return st.fim(`❌ *Nada de "${termo}" no TikTok agora.*\n> Tenta outra palavra, senpai~ ou manda o link direto.`);
    st.passo(`🎬 achei ${achados.length} vídeos, separando os melhores...`, 25);

    const escolhidos = achados.slice(0, 10).sort(() => Math.random() - .5);
    const itens = [];
    for (let i = 0; i < escolhidos.length && itens.length < MAX_VIDEOS; i += 3) {
        const res = await Promise.all(escolhidos.slice(i, i + 3).map(async v => { try { const leve = await capaLeve(v.capa); return leve ? { ...v, leve } : null; } catch { return null; } }));
        for (const r of res) if (r && itens.length < MAX_VIDEOS) itens.push(r);
        st.passo(`🖼️ preparando capas ${itens.length}/${MAX_VIDEOS}`, 25 + (itens.length / MAX_VIDEOS) * 65);
    }
    if (!itens.length) return st.fim(`❌ *Achei vídeos, mas as capas não carregaram.*\n> Tenta de novo daqui a pouco~`);

    st.passo("🎠 montando o carrossel...", 95);
    limparGuardadas();
    const id = crypto.randomBytes(4).toString("hex");
    buscas.set(id, { termo, itens: itens.map(({ leve, ...x }) => x), em: Date.now() });
    await st.fim(`✅ *Mídia baixada com sucesso!*\n🎬 "${termo}" · ${itens.length} vídeos\n> ${sorteia(["Escolhe um aí, senpai~ arrasta pro lado.", "Olha o que eu achei, hehe~", "Pronto. Agora para de rolar o feed e escolhe~"])}`);

    try {
        const C = require("../menu-carrossel/menu-carrossel");
        const cards = itens.map((v, i) => ({
            imagem: v.leve, chave: `tt|${id}|${i}`,
            texto: `🎬 *${i + 1}/${itens.length}*${v.titulo ? ` · ${v.titulo.slice(0, 70)}` : ""}\n👤 @${v.autor || "tiktok"} · ⏱️ ${tempo(v.duracao)}\n👁️ ${num(v.views)} · ❤️ ${num(v.likes)}`,
            rodape: `TikTok · ${termo}`,
            botoes: [C.qr("📥 BAIXAR", `tt:${id}:${i}:v`), ...(v.audio ? [C.qr("🎵 ÁUDIO", `tt:${id}:${i}:a`)] : [])],
        }));
        await C.enviarCarrossel(sock, from, { texto: `〔 🎬 ᴛɪᴋᴛᴏᴋ 〕\n"${termo}" · arrasta pro lado e escolhe~`, rodape: "👑 ᴅᴏᴄᴛᴏʀ ᴠᴀʟᴇʏᴀʀᴅ", cards, modo: "C" });
    } catch (e) {
        // ✋ carrossel falhou: lista normal em texto (a pessoa responde com o número)
        console.error("⚠️ tiktok: carrossel falhou, mandando a lista normal:", e?.message || e);
        const linhas = itens.map((v, i) => `*${i + 1}.* ${v.titulo.slice(0, 60) || "vídeo"}\n   👤 @${v.autor} · ⏱️ ${tempo(v.duracao)}`);
        await sock.sendMessage(from, { image: itens[0].leve, caption: `🎬 *TikTok · ${termo}*\n\n${linhas.join("\n")}\n\n> Manda ${config.PREFIX}tiktok link pra baixar~\n${itens.map((v, i) => `${i + 1}: https://www.tiktok.com/@${v.autor}/video/${v.id}`).join("\n")}` }, { quoted: msg }).catch(() => {});
    }
}

/** botões 📥 BAIXAR / 🎵 ÁUDIO (id "tt:<id>:<n>:v|a") */
async function baixarEscolhido(sock, msg, idBotao) {
    const from = msg.key.remoteJid;
    const quem = msg.key.participantAlt || msg.key.participant || from;
    const [, id, n, tipo] = String(idBotao).split(":");
    const b = buscas.get(id), v = b?.itens?.[Number(n)];
    if (!v) return sock.sendMessage(from, { text: `⌛ Essa busca expirou, senpai~ manda ${config.PREFIX}tiktok de novo.` }, { quoted: msg });
    try {
        if (tipo === "a") {
            const buf = await baixar(v.audio, 25 * 1024 * 1024);
            return sock.sendMessage(from, { audio: buf, mimetype: "audio/mpeg", fileName: "tiktok.mp3" }, { quoted: msg });
        }
        const buf = await baixar(v.video, LIMITE_VIDEO);
        return sock.sendMessage(from, { video: buf, mimetype: "video/mp4", caption: `🎬 *${(v.titulo || b.termo).slice(0, 80)}*\n👤 @${v.autor} · pedido por @${quem.split("@")[0]}`, mentions: [quem] }, { quoted: msg });
    } catch (e) {
        const grande = /maxContentLength|exceeded/i.test(e?.message || "");
        return sock.sendMessage(from, { text: grande ? "📦 Esse vídeo é grande demais pro WhatsApp, senpai~ escolhe outro." : "❌ Esse não quis baixar agora. Escolhe outro do carrossel~" }, { quoted: msg });
    }
}

module.exports = { buscarTikTok, baixarEscolhido, buscarVideos };
