/* =================================================
   📥 NAGATORO — DOWNLOADS NOVOS
   📁 src/downloads-novos/downloads-novos.js

   .spotifyinfo    → informações de uma música (nome ou link do Spotify)
   .spotifybaixar  → baixa a música (identifica no Spotify, baixa o áudio pela
                     mesma API do .play: Savetube/Vreden via ytapi)
   .hospedar       → sobe um arquivo (responda/envie) e devolve o link
   .buscarimagem   → pesquisa imagens e envia
   .soundbaixar    → baixa do SoundCloud (nome ou link)
   .animebuscar    → pesquisa anime (Jikan/MyAnimeList, reserva Kitsu)

   ✅ Só usa axios + ffmpeg + youtubei.js (que o bot já tem). Sem chave de API.
   ✅ Cada serviço tem reserva; se tudo cair, a pessoa recebe um aviso claro.
================================================= */

const axios = require("axios");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");
const { downloadContentFromMessage } = require("@whiskeysockets/baileys");
const config = require("../../config");

const P = () => config.PREFIX;
const UA_BOT = { "User-Agent": "NagatoroBot/5.0 (bot de WhatsApp)" };
const UA_NAV = { "User-Agent": "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36", "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8" };

const get = (url, ms = 10000, extra = {}) => axios.get(url, { timeout: ms, headers: UA_BOT, ...extra });
const sortear = (l) => l[Math.floor(Math.random() * l.length)];
const responder = (sock, from, msg, text) => sock.sendMessage(from, { text }, { quoted: msg });
const tmpBase = (p) => path.join(os.tmpdir(), `nagatoro_${p}_${Date.now()}_${Math.random().toString(36).slice(2)}`);
const limparTmp = (...arqs) => { for (const a of arqs) { try { if (a) fs.rmSync(a, { force: true }); } catch {} } };

function ffmpeg(args, ms = 120000) {
    return new Promise((resolve, reject) => {
        const p = spawn("ffmpeg", args, { stdio: ["ignore", "ignore", "pipe"] });
        let e = "";
        p.stderr.on("data", d => { e += d; });
        p.once("error", reject);
        p.once("close", c => c === 0 ? resolve() : reject(new Error(e.slice(-400) || `ffmpeg código ${c}`)));
        setTimeout(() => { try { p.kill("SIGKILL"); } catch {} }, ms);
    });
}

async function baixarBuffer(url, ms = 15000, maxBytes = 12 * 1024 * 1024, headers = UA_NAV) {
    const r = await axios.get(url, { timeout: ms, headers, responseType: "arraybuffer", maxContentLength: maxBytes, maxBodyLength: maxBytes });
    return { buffer: Buffer.from(r.data), tipo: String(r.headers["content-type"] || "").split(";")[0].trim().toLowerCase() };
}

function formatarMs(ms) {
    const s = Math.round((Number(ms) || 0) / 1000);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
const limitar = (t, n) => { t = String(t || "").replace(/\s+/g, " ").trim(); return t.length > n ? t.slice(0, n - 1).trimEnd() + "…" : t; };
const entradaDe = (args) => (args || []).join(" ").trim();

/* =================================================
   🎧 SPOTIFY — identificar a faixa (nome ou link)
================================================= */

const RE_SPOTIFY = /https?:\/\/(?:open\.spotify\.com\/(?:intl-[a-z]{2}(?:-[A-Za-z]+)?\/)?|spotify\.link\/|spoti\.fi\/)[^\s]+/i;

function parseSpotify(link) {
    const m = String(link).match(/open\.spotify\.com\/(?:intl-[a-z]{2}(?:-[A-Za-z]+)?\/)?(track|album|artist|playlist|episode|show)\/([A-Za-z0-9]+)/i);
    return m ? { tipo: m[1].toLowerCase(), id: m[2] } : null;
}

async function resolverLinkCurto(link) {
    try {
        const r = await axios.get(link, { timeout: 10000, headers: UA_NAV, maxRedirects: 6, validateStatus: () => true });
        return r.request?.res?.responseUrl || link;
    } catch { return link; }
}

const metaOg = (html, prop) => {
    const m = html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']*)["']`, "i"))
        || html.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${prop}["']`, "i"));
    return m ? m[1].replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'") : "";
};

// Link do Spotify → { tipo, titulo, artista, album, ano, capa }
async function lerSpotify(link) {
    if (/spotify\.link|spoti\.fi/i.test(link)) link = await resolverLinkCurto(link);
    const info = parseSpotify(link);
    if (!info) throw new Error("Link do Spotify não reconhecido.");
    const url = `https://open.spotify.com/${info.tipo}/${info.id}`;
    const saida = { tipo: info.tipo, titulo: "", artista: "", album: "", ano: "", capa: "", link: url };

    try {
        const o = await get(`https://open.spotify.com/oembed?url=${encodeURIComponent(url)}`, 8000);
        saida.titulo = o.data?.title || "";
        saida.capa = o.data?.thumbnail_url || "";
    } catch {}

    try {
        const pagina = await axios.get(url, { timeout: 10000, headers: { "User-Agent": "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)", "Accept-Language": "pt-BR,pt;q=0.9" } });
        const html = String(pagina.data || "");
        saida.titulo = saida.titulo || metaOg(html, "og:title");
        saida.capa = saida.capa || metaOg(html, "og:image");
        // og:description de faixa: "Artista · Álbum · Música · 2020"
        const partes = metaOg(html, "og:description").split("·").map(s => s.trim()).filter(Boolean);
        if (info.tipo === "track" && partes.length >= 2) {
            saida.artista = partes[0];
            if (partes.length >= 3) saida.album = partes[1];
            const ano = partes[partes.length - 1].match(/\b(19|20)\d{2}\b/);
            if (ano) saida.ano = ano[0];
        }
    } catch {}

    if (!saida.titulo) throw new Error("O Spotify não respondeu para esse link (faixa privada ou removida?).");
    return saida;
}

const normalizar = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\([^)]*\)|\[[^\]]*\]/g, " ").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
function notaSimilar(a, b) {
    const A = new Set(normalizar(a).split(" ").filter(Boolean));
    const B = normalizar(b).split(" ").filter(Boolean);
    if (!A.size || !B.length) return 0;
    return B.filter(w => A.has(w)).length / Math.max(A.size, B.length);
}

// iTunes Search (grátis, estável, sem chave) → dados completos da faixa
async function buscarItunes(titulo, artista) {
    const termo = `${artista || ""} ${titulo}`.trim();
    const r = await get(`https://itunes.apple.com/search?term=${encodeURIComponent(termo)}&entity=song&limit=8&country=BR`, 9000);
    const lista = (r.data?.results || []).filter(x => x.trackName);
    if (!lista.length) return null;
    lista.sort((x, y) => (notaSimilar(titulo, y.trackName) + (artista ? notaSimilar(artista, y.artistName) : 0)) - (notaSimilar(titulo, x.trackName) + (artista ? notaSimilar(artista, x.artistName) : 0)));
    const t = lista[0];
    if (notaSimilar(titulo, t.trackName) < 0.34) return null;   // não é a mesma música
    return {
        titulo: t.trackName, artista: t.artistName, album: t.collectionName || "",
        data: t.releaseDate ? String(t.releaseDate).slice(0, 10) : "", genero: t.primaryGenreName || "",
        duracaoMs: t.trackTimeMillis || 0, explicita: String(t.trackExplicitness || "").toLowerCase() === "explicit",
        capa: (t.artworkUrl100 || "").replace(/\d+x\d+bb/, "600x600bb"), preview: t.previewUrl || "",
        faixa: t.trackNumber && t.trackCount ? `${t.trackNumber}/${t.trackCount}` : "", apple: t.trackViewUrl || ""
    };
}

// Deezer (grátis, sem chave) → reserva
async function buscarDeezer(titulo, artista) {
    const q = artista ? `artist:"${artista}" track:"${titulo}"` : titulo;
    let r = await get(`https://api.deezer.com/search?q=${encodeURIComponent(q)}&limit=5`, 9000);
    let lista = r.data?.data || [];
    if (!lista.length && artista) { r = await get(`https://api.deezer.com/search?q=${encodeURIComponent(`${artista} ${titulo}`)}&limit=5`, 9000); lista = r.data?.data || []; }
    const t = lista.find(x => notaSimilar(titulo, x.title) >= 0.34);
    if (!t) return null;
    return {
        titulo: t.title, artista: t.artist?.name || "", album: t.album?.title || "", data: "", genero: "",
        duracaoMs: (t.duration || 0) * 1000, explicita: !!t.explicit_lyrics,
        capa: t.album?.cover_xl || t.album?.cover_big || "", preview: t.preview || "", faixa: "", apple: "", deezer: t.link || ""
    };
}

// entrada (nome ou link) → faixa resolvida
async function resolverFaixa(entrada) {
    const achouLink = entrada.match(RE_SPOTIFY);
    let sp = null, titulo = entrada, artista = "";
    if (achouLink) {
        sp = await lerSpotify(achouLink[0]);
        if (sp.tipo !== "track") return { naoFaixa: sp };
        titulo = sp.titulo; artista = sp.artista;
    } else if (entrada.includes(" - ")) {
        [artista, titulo] = entrada.split(" - ").map(s => s.trim());
    }
    let dados = null;
    try { dados = await buscarItunes(titulo, artista); } catch {}
    if (!dados) { try { dados = await buscarDeezer(titulo, artista); } catch {} }
    if (!dados && sp) {   // o Spotify sozinho já basta para identificar
        dados = { titulo: sp.titulo, artista: sp.artista, album: sp.album, data: sp.ano, genero: "", duracaoMs: 0, explicita: false, capa: sp.capa, preview: "", faixa: "", apple: "" };
    }
    if (!dados) return null;
    if (sp) { dados.spotify = sp.link; if (sp.capa && !dados.capa) dados.capa = sp.capa; if (sp.album && !dados.album) dados.album = sp.album; }
    return dados;
}

async function enviarCartaoFaixa(sock, from, msg, d, rodape = "") {
    const linhas = [
        `🎧 *${d.titulo}*`,
        d.artista ? `👤 ${d.artista}` : "",
        d.album ? `💿 ${d.album}` : "",
        d.data ? `📅 ${d.data}` : "",
        d.genero ? `🎼 ${d.genero}` : "",
        d.duracaoMs ? `⏱️ ${formatarMs(d.duracaoMs)}` : "",
        d.faixa ? `🔢 Faixa ${d.faixa}` : "",
        d.explicita ? "🔞 Letra explícita" : "",
        d.spotify ? `\n🟢 Spotify: ${d.spotify}` : "",
        d.apple ? `🍎 Apple Music: ${d.apple}` : "",
        d.deezer ? `🟣 Deezer: ${d.deezer}` : "",
        rodape
    ].filter(Boolean).join("\n");
    const legenda = `🎵 *INFORMAÇÕES DA MÚSICA*\n\n${linhas}`;
    if (d.capa) {
        try {
            const { buffer } = await baixarBuffer(d.capa, 12000);
            return await sock.sendMessage(from, { image: buffer, caption: legenda }, { quoted: msg });
        } catch {}
    }
    return responder(sock, from, msg, legenda);
}

async function spotifyinfo(sock, msg, args) {
    const from = msg.key.remoteJid;
    const entrada = entradaDe(args);
    if (!entrada) return responder(sock, from, msg, `🎧 Me manda o nome da música ou o link do Spotify.\n\nEx.: *${P()}spotifyinfo Blinding Lights*\nEx.: *${P()}spotifyinfo https://open.spotify.com/track/...*`);
    try {
        const d = await resolverFaixa(entrada);
        if (d?.naoFaixa) {
            const s = d.naoFaixa;
            const nomes = { album: "Álbum", artist: "Artista", playlist: "Playlist", episode: "Episódio", show: "Podcast" };
            return responder(sock, from, msg, `🎧 *${nomes[s.tipo] || "Spotify"}:* ${s.titulo}\n🟢 ${s.link}\n\nO *${P()}spotifyinfo* detalha *músicas*. Mande o link de uma faixa específica, senpai.`);
        }
        if (!d) return responder(sock, from, msg, `❌ Não achei essa música. Tente com artista e nome: *${P()}spotifyinfo artista - música*`);
        return await enviarCartaoFaixa(sock, from, msg, d, `\n💡 Baixar: *${P()}spotifybaixar ${d.artista ? d.artista + " - " : ""}${d.titulo}*`);
    } catch (e) {
        console.error("❌ spotifyinfo:", e?.message || e);
        return responder(sock, from, msg, `❌ Não consegui consultar agora.\n⚠️ ${limitar(e?.message, 160)}`);
    }
}

/* =================================================
   ⬇️ SPOTIFY BAIXAR — identifica no Spotify, baixa o áudio pela API do .play
================================================= */

let _yt = null;
function obterYoutubei() {
    if (!_yt) _yt = Promise.resolve().then(() => require("youtubei.js")).then(({ Innertube }) => Innertube.create()).catch(e => { _yt = null; throw e; });
    return _yt;
}

function duracaoSeg(item) {
    const s = item?.duration?.seconds ?? item?.length_seconds ?? 0;
    return Number(s) || 0;
}

// acha o vídeo do YouTube mais parecido com a faixa (título/artista + duração)
async function acharNoYoutube(d) {
    const yt = await obterYoutubei();
    const pesquisa = await yt.search(`${d.artista} ${d.titulo} official audio`.trim(), { type: "video" });
    const itens = Array.from(pesquisa?.results || []).filter(i => i?.id || i?.video_id).slice(0, 10);
    if (!itens.length) throw new Error("Nenhum resultado no YouTube.");
    const esperado = (d.duracaoMs || 0) / 1000;
    const pontuar = (i) => {
        const tit = i?.title?.text || i?.title || "";
        let n = notaSimilar(`${d.artista} ${d.titulo}`, tit) * 2;
        const dur = duracaoSeg(i);
        if (esperado && dur) { const dif = Math.abs(dur - esperado); n += dif <= 6 ? 2 : dif <= 20 ? 1 : dif > 90 ? -2 : 0; }
        if (/live|ao vivo|cover|karaok|reaction|remix|sped|slowed|nightcore/i.test(tit) && !/live|remix|cover/i.test(d.titulo)) n -= 1.5;
        return n;
    };
    itens.sort((a, b) => pontuar(b) - pontuar(a));
    const melhor = itens[0];
    const id = melhor.id || melhor.video_id;
    return { url: `https://www.youtube.com/watch?v=${id}`, titulo: melhor?.title?.text || melhor?.title || d.titulo };
}

// coloca título/artista/álbum/capa no MP3 (se der erro, usa o arquivo original)
async function etiquetarMp3(arquivo, d, capaBuf) {
    const base = tmpBase("tag");
    const saida = `${base}.mp3`;
    const capa = capaBuf ? `${base}.jpg` : null;
    try {
        if (capa) fs.writeFileSync(capa, capaBuf);
        const meta = ["-metadata", `title=${d.titulo}`, "-metadata", `artist=${d.artista}`, ...(d.album ? ["-metadata", `album=${d.album}`] : [])];
        const args = capa
            ? ["-y", "-i", arquivo, "-i", capa, "-map", "0:a", "-map", "1:v", "-c", "copy", "-id3v2_version", "3", ...meta, "-metadata:s:v", "title=Capa", "-metadata:s:v", "comment=Cover (front)", saida]
            : ["-y", "-i", arquivo, "-c", "copy", "-id3v2_version", "3", ...meta, saida];
        await ffmpeg(args, 60000);
        if (fs.existsSync(saida) && fs.statSync(saida).size > 5000) return saida;
    } catch {}
    finally { limparTmp(capa); }
    limparTmp(saida);
    return null;
}

async function spotifybaixar(sock, msg, args) {
    const from = msg.key.remoteJid;
    const entrada = entradaDe(args);
    if (!entrada) return responder(sock, from, msg, `⬇️ Me manda o link da música do Spotify ou o nome.\n\nEx.: *${P()}spotifybaixar https://open.spotify.com/track/...*\nEx.: *${P()}spotifybaixar The Weeknd - Blinding Lights*`);

    let arquivo = null, etiquetado = null;
    try {
        const d = await resolverFaixa(entrada);
        if (d?.naoFaixa) return responder(sock, from, msg, `🎧 Esse link é de ${d.naoFaixa.tipo === "playlist" ? "uma playlist" : d.naoFaixa.tipo === "album" ? "um álbum" : "algo que não é uma faixa"}. O *${P()}spotifybaixar* baixa *uma música por vez*, senpai. Mande o link da faixa.`);
        if (!d) return responder(sock, from, msg, `❌ Não consegui identificar essa música. Tente: *${P()}spotifybaixar artista - música*`);
        if (d.duracaoMs && d.duracaoMs > 30 * 60 * 1000) return responder(sock, from, msg, "⚠️ Essa faixa é longa demais para baixar por aqui (mais de 30 min).");

        await enviarCartaoFaixa(sock, from, msg, d, "\n⏳ Baixando o áudio…");

        let achado;
        try { achado = await acharNoYoutube(d); }
        catch (e) {
            // sem busca própria: usa o fluxo normal do .play (card com ÁUDIO/VÍDEO)
            console.error("⚠️ spotifybaixar: busca no YouTube falhou, usando o .play:", e?.message || e);
            return require("../musica/musica").baixarMusica(sock, msg, [`${d.artista} ${d.titulo}`.trim()]);
        }

        const { baixarAudioApi } = require("../ytapi/ytapi");
        const destino = tmpBase("spt");
        const r = await baixarAudioApi(achado.url, destino, { qualidade: config.MUSICA?.API_QUALIDADE || 128 });
        arquivo = r.arquivo;

        let capaBuf = null;
        try { if (d.capa) capaBuf = (await baixarBuffer(d.capa, 12000)).buffer; } catch {}
        etiquetado = await etiquetarMp3(arquivo, d, capaBuf);

        const final = etiquetado || arquivo;
        const tamanho = fs.statSync(final).size;
        if (tamanho < 20000) throw new Error("O arquivo de áudio veio vazio.");
        const nome = `${d.artista ? d.artista + " - " : ""}${d.titulo}`.replace(/[\\/:*?"<>|]/g, "").slice(0, 120);
        const conteudo = tamanho > 64 * 1024 * 1024
            ? { document: fs.readFileSync(final), mimetype: "audio/mpeg", fileName: `${nome}.mp3` }
            : { audio: fs.readFileSync(final), mimetype: "audio/mpeg", fileName: `${nome}.mp3`, ptt: false };
        return await sock.sendMessage(from, conteudo, { quoted: msg });
    } catch (e) {
        console.error("❌ spotifybaixar:", e?.message || e);
        return responder(sock, from, msg, `❌ Não consegui baixar essa música agora.\n⚠️ ${limitar(e?.message, 180)}\n\n💡 Tente de novo em instantes ou use *${P()}play nome da música*.`);
    } finally { limparTmp(arquivo, etiquetado); }
}

/* =================================================
   ☁️ HOSPEDAR — sobe o arquivo e devolve o link
================================================= */

const TIPOS_MIDIA = [
    ["imageMessage", "image"], ["videoMessage", "video"], ["audioMessage", "audio"],
    ["documentMessage", "document"], ["stickerMessage", "sticker"], ["documentWithCaptionMessage", "documentWithCaption"]
];

function acharMidia(msg) {
    const alvos = [msg.message, msg.message?.extendedTextMessage?.contextInfo?.quotedMessage];
    for (const m of alvos) {
        if (!m) continue;
        for (const [campo, tipo] of TIPOS_MIDIA) {
            let node = m[campo];
            if (!node) continue;
            if (campo === "documentWithCaptionMessage") { node = node.message?.documentMessage; if (!node) continue; return { node, tipo: "document" }; }
            return { node, tipo };
        }
    }
    return null;
}

const EXT_POR_MIME = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "video/mp4": "mp4", "audio/mpeg": "mp3", "audio/mp4": "m4a", "audio/ogg": "ogg", "application/pdf": "pdf", "application/zip": "zip", "text/plain": "txt", "application/vnd.android.package-archive": "apk" };

async function baixarDoWhatsApp(node, tipo) {
    const stream = await downloadContentFromMessage(node, tipo);
    const partes = [];
    for await (const p of stream) partes.push(Buffer.from(p));
    return Buffer.concat(partes);
}

// vários serviços grátis, sem cadastro: o 1º que responder entrega o link
async function enviarParaHospedagem(buffer, nome, mime) {
    const falhas = [];
    const tentar = async (rotulo, fn) => { try { const url = await fn(); if (/^https?:\/\//i.test(url)) return { servico: rotulo, url }; falhas.push(`${rotulo}: resposta inválida`); } catch (e) { falhas.push(`${rotulo}: ${e?.response?.status || e?.code || e?.message}`); } return null; };
    const formulario = (campo, extra = {}) => { const f = new FormData(); for (const [k, v] of Object.entries(extra)) f.append(k, v); f.append(campo, new Blob([buffer], { type: mime || "application/octet-stream" }), nome); return f; };
    const post = async (url, form, ms = 120000, headers = {}) => {
        const r = await fetch(url, { method: "POST", body: form, headers: { "User-Agent": UA_BOT["User-Agent"], ...headers }, signal: AbortSignal.timeout(ms) });
        const t = (await r.text()).trim();
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return t;
    };
    const metodos = [
        ["Catbox (permanente)", () => post("https://catbox.moe/user/api.php", formulario("fileToUpload", { reqtype: "fileupload" }))],
        ["Litterbox (72 h)", () => post("https://litterbox.catbox.moe/resources/internals/api.php", formulario("fileToUpload", { reqtype: "fileupload", time: "72h" }))],
        ["Uguu (temporário)", async () => { const t = await post("https://uguu.se/upload?output=text", formulario("files[]")); return t.split(/\s+/)[0]; }],
        ["0x0.st", () => post("https://0x0.st", formulario("file"))]
    ];
    for (const [rotulo, fn] of metodos) { const r = await tentar(rotulo, fn); if (r) return r; }
    throw new Error(`Nenhum serviço de hospedagem respondeu (${falhas.join(" | ")})`);
}

async function hospedar(sock, msg, args) {
    const from = msg.key.remoteJid;
    const m = acharMidia(msg);
    if (!m) return responder(sock, from, msg, `☁️ *HOSPEDAR ARQUIVO*\n\nResponda um arquivo (foto, vídeo, áudio, documento, APK, ZIP…) com *${P()}hospedar* — ou mande o arquivo com *${P()}hospedar* na legenda.\n\nEu devolvo um link para você compartilhar.`);
    if (typeof fetch !== "function" || typeof FormData === "undefined" || typeof Blob === "undefined") {
        return responder(sock, from, msg, "❌ O Node da hospedagem é antigo demais para esse comando (precisa do Node 18 ou mais novo).");
    }
    const tamanhoDeclarado = Number(m.node.fileLength?.low ?? m.node.fileLength ?? 0);
    if (tamanhoDeclarado > 190 * 1024 * 1024) return responder(sock, from, msg, "⚠️ Arquivo grande demais. O limite é de 190 MB.");
    try {
        const buffer = await baixarDoWhatsApp(m.node, m.tipo);
        if (!buffer.length) throw new Error("Não consegui baixar o arquivo do WhatsApp.");
        if (buffer.length > 190 * 1024 * 1024) return responder(sock, from, msg, "⚠️ Arquivo grande demais. O limite é de 190 MB.");
        const mime = m.node.mimetype || "application/octet-stream";
        const ext = EXT_POR_MIME[String(mime).split(";")[0]] || (String(mime).split("/")[1] || "bin").replace(/[^a-z0-9]/gi, "").slice(0, 5) || "bin";
        const nomeOriginal = m.node.fileName ? String(m.node.fileName).replace(/[^\w.\- ]/g, "_") : `arquivo_${Date.now()}.${ext}`;
        const r = await enviarParaHospedagem(buffer, nomeOriginal, mime);
        const mb = (buffer.length / 1024 / 1024).toFixed(buffer.length > 1024 * 1024 ? 2 : 3);
        return responder(sock, from, msg, `☁️ *ARQUIVO HOSPEDADO*\n\n📄 ${nomeOriginal}\n📦 ${mb} MB\n🌐 ${r.servico}\n\n🔗 ${r.url}\n\n⚠️ Serviço grátis de terceiros: não suba nada privado ou ilegal.`);
    } catch (e) {
        console.error("❌ hospedar:", e?.message || e);
        return responder(sock, from, msg, `❌ Não consegui hospedar agora.\n⚠️ ${limitar(e?.message, 200)}`);
    }
}

/* =================================================
   🖼️ BUSCAR IMAGEM — pesquisa e envia (busca segura)
================================================= */

const PROIBIDAS = /\b(porn\w*|pornografia|nude?s?|nua|nu|pelad[ao]s?|sexo|sex|xxx|hentai|rule34|gore|onlyfans|put[ao]|buceta|pau|pinto|vazad[ao]s?)\b/i;

async function imgsDuckDuckGo(q) {
    const pag = await axios.get(`https://duckduckgo.com/?q=${encodeURIComponent(q)}&iax=images&ia=images`, { timeout: 9000, headers: UA_NAV });
    const vqd = String(pag.data).match(/vqd=["']?([\d-]+)["']?/)?.[1];
    if (!vqd) throw new Error("sem vqd");
    const r = await axios.get("https://duckduckgo.com/i.js", { timeout: 9000, headers: { ...UA_NAV, Referer: "https://duckduckgo.com/" }, params: { l: "br-pt", o: "json", q, vqd, f: ",,,,,", p: "1" } });
    return (r.data?.results || []).map(x => ({ url: x.image, miniatura: x.thumbnail, titulo: x.title, fonte: "DuckDuckGo" }));
}
async function imgsBing(q) {
    const r = await axios.get(`https://www.bing.com/images/search?q=${encodeURIComponent(q)}&form=HDRSC2&first=1&adlt=strict`, { timeout: 10000, headers: UA_NAV });
    const out = [];
    const re = /murl&quot;:&quot;(.*?)&quot;/g; let m;
    while ((m = re.exec(String(r.data))) && out.length < 25) out.push({ url: m[1].replace(/&amp;/g, "&"), titulo: q, fonte: "Bing" });
    return out;
}
async function imgsOpenverse(q) {
    const r = await get(`https://api.openverse.org/v1/images/?q=${encodeURIComponent(q)}&page_size=15&mature=false`, 10000);
    return (r.data?.results || []).map(x => ({ url: x.url, miniatura: x.thumbnail, titulo: x.title, fonte: "Openverse" }));
}
async function imgsWikimedia(q) {
    const r = await get(`https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent("filetype:bitmap " + q)}&gsrnamespace=6&gsrlimit=12&prop=imageinfo&iiprop=url|mime&iiurlwidth=1024&format=json&origin=*`, 10000);
    return Object.values(r.data?.query?.pages || {}).map(p => p.imageinfo?.[0]).filter(Boolean).map(i => ({ url: i.thumburl || i.url, titulo: q, fonte: "Wikimedia Commons" }));
}

function tipoImagem(b) {
    if (b.length > 3 && b[0] === 0xFF && b[1] === 0xD8) return "image/jpeg";
    if (b.length > 8 && b.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]))) return "image/png";
    if (b.length > 12 && b.slice(0, 4).toString() === "RIFF" && b.slice(8, 12).toString() === "WEBP") return "image/webp";
    return null;   // GIF e o resto ficam de fora (imagem tem que ser imagem mesmo)
}

async function buscarimagem(sock, msg, args) {
    const from = msg.key.remoteJid;
    let lista = [...(args || [])];
    let quantidade = 3;
    if (/^[1-5]$/.test(lista[0] || "") && lista.length > 1) quantidade = Number(lista.shift());
    const termo = lista.join(" ").trim();
    if (!termo) return responder(sock, from, msg, `🖼️ O que você quer procurar?\n\nEx.: *${P()}buscarimagem gato preto*\nEx.: *${P()}buscarimagem 5 pôr do sol* (de 1 a 5 imagens)`);
    if (PROIBIDAS.test(termo)) return responder(sock, from, msg, "🚫 Esse tipo de busca eu não faço, senpai. Tente outro assunto.");

    const provedores = [["DuckDuckGo", imgsDuckDuckGo], ["Bing", imgsBing], ["Openverse", imgsOpenverse], ["Wikimedia Commons", imgsWikimedia]];
    const candidatos = [];
    const vistos = new Set();
    const falhas = [];
    const enviadas = [];
    let fonte = "";

    try {
        for (const [nome, fn] of provedores) {
            let achou = [];
            try { achou = await fn(termo); } catch (e) { falhas.push(`${nome}: ${e?.response?.status || e?.code || e?.message}`); }
            for (const c of achou) {
                if (!c?.url || !/^https?:\/\//i.test(c.url) || vistos.has(c.url)) continue;
                vistos.add(c.url); candidatos.push({ ...c, fonte: c.fonte || nome });
            }
            // baixa em lotes de 4 até completar a quantidade pedida
            while (candidatos.length && enviadas.length < quantidade) {
                const lote = candidatos.splice(0, 4);
                const baixados = await Promise.all(lote.map(async c => {
                    for (const url of [c.url, c.miniatura].filter(Boolean)) {
                        try {
                            const { buffer } = await baixarBuffer(url, 12000, 8 * 1024 * 1024);
                            const tipo = tipoImagem(buffer);
                            if (tipo && buffer.length > 5000) return { buffer, tipo, c };
                        } catch {}
                    }
                    return null;
                }));
                for (const b of baixados) if (b && enviadas.length < quantidade) enviadas.push(b);
            }
            if (enviadas.length >= quantidade) break;
        }

        if (!enviadas.length) {
            console.error("❌ buscarimagem sem resultado:", falhas.join(" | "));
            return responder(sock, from, msg, `❌ Não achei imagens para *${termo}* agora.\n\n💡 Tente outras palavras ou repita em instantes.`);
        }
        fonte = enviadas[0].c.fonte;
        for (let i = 0; i < enviadas.length; i++) {
            const legenda = i === 0 ? `🖼️ *${limitar(termo, 60)}*\n🔎 ${fonte}${enviadas.length > 1 ? ` · ${enviadas.length} imagens` : ""}` : "";
            await sock.sendMessage(from, { image: enviadas[i].buffer, caption: legenda }, i === 0 ? { quoted: msg } : {});
        }
    } catch (e) {
        console.error("❌ buscarimagem:", e?.message || e);
        return responder(sock, from, msg, `❌ A busca de imagem falhou.\n⚠️ ${limitar(e?.message, 160)}`);
    }
}

/* =================================================
   ☁️ SOUNDCLOUD BAIXAR
================================================= */

let scClientId = null, scClientIdEm = 0;

async function obterClientIdSoundCloud(forcar = false) {
    if (!forcar && scClientId && Date.now() - scClientIdEm < 6 * 3600 * 1000) return scClientId;
    const home = await axios.get("https://soundcloud.com/", { timeout: 12000, headers: UA_NAV });
    const scripts = [...String(home.data).matchAll(/<script[^>]+src="(https:\/\/a-v2\.sndcdn\.com\/assets\/[^"]+\.js)"/g)].map(m => m[1]).reverse();
    for (const url of scripts) {
        try {
            const js = await axios.get(url, { timeout: 12000, headers: UA_NAV });
            const m = String(js.data).match(/client_id\s*[:=]\s*["']([a-zA-Z0-9]{32})["']/);
            if (m) { scClientId = m[1]; scClientIdEm = Date.now(); return scClientId; }
        } catch {}
    }
    throw new Error("não consegui a chave pública do SoundCloud");
}

async function scGet(url, params = {}) {
    for (let tentativa = 0; tentativa < 2; tentativa++) {
        const client_id = await obterClientIdSoundCloud(tentativa > 0);
        try { return (await axios.get(url, { timeout: 12000, headers: UA_NAV, params: { ...params, client_id } })).data; }
        catch (e) { if (tentativa === 0 && [401, 403].includes(e?.response?.status)) continue; throw e; }
    }
}

async function acharFaixaSoundCloud(entrada) {
    const link = entrada.match(/https?:\/\/(?:www\.|m\.|on\.)?soundcloud\.com\/[^\s]+/i)?.[0];
    if (link) {
        const final = /on\.soundcloud\.com/i.test(link) ? await resolverLinkCurto(link) : link;
        const obj = await scGet("https://api-v2.soundcloud.com/resolve", { url: final });
        if (obj?.kind === "track") return obj;
        if (obj?.kind === "playlist" && obj.tracks?.[0]) {
            const t = obj.tracks[0];
            return t.media ? t : scGet(`https://api-v2.soundcloud.com/tracks/${t.id}`);
        }
        throw new Error("Esse link do SoundCloud não é de uma música.");
    }
    const r = await scGet("https://api-v2.soundcloud.com/search/tracks", { q: entrada, limit: 8 });
    const faixas = (r?.collection || []).filter(t => t.streamable !== false && t.policy !== "BLOCK" && t.policy !== "SNIP" && t.media?.transcodings?.length);
    if (!faixas.length) throw new Error("Nenhuma música liberada encontrada.");
    faixas.sort((a, b) => notaSimilar(entrada, `${b.user?.username} ${b.title}`) - notaSimilar(entrada, `${a.user?.username} ${a.title}`));
    return faixas[0];
}

async function baixarFaixaSoundCloud(faixa, destinoMp3) {
    const trans = faixa.media?.transcodings || [];
    const progressivo = trans.find(t => t.format?.protocol === "progressive" && /mpeg/.test(t.format?.mime_type || ""));
    const hlsMp3 = trans.find(t => t.format?.protocol === "hls" && /mpeg/.test(t.format?.mime_type || ""));
    const hlsOutro = trans.find(t => t.format?.protocol === "hls");
    const escolhido = progressivo || hlsMp3 || hlsOutro;
    if (!escolhido) throw new Error("Essa música não tem áudio liberado para baixar.");
    const resp = await scGet(escolhido.url, faixa.track_authorization ? { track_authorization: faixa.track_authorization } : {});
    const urlMidia = resp?.url;
    if (!urlMidia) throw new Error("O SoundCloud não entregou o link do áudio.");

    if (escolhido === progressivo) {
        const r = await axios.get(urlMidia, { timeout: 180000, headers: UA_NAV, responseType: "stream", maxContentLength: 190 * 1024 * 1024 });
        await new Promise((resolve, reject) => { const w = fs.createWriteStream(destinoMp3); r.data.pipe(w); w.on("finish", resolve); w.on("error", reject); r.data.on("error", reject); });
        return;
    }
    const copiar = escolhido === hlsMp3;
    await ffmpeg(["-y", "-protocol_whitelist", "file,http,https,tcp,tls,crypto", "-i", urlMidia, ...(copiar ? ["-c:a", "copy"] : ["-c:a", "libmp3lame", "-q:a", "2"]), destinoMp3], 15 * 60000);
}

async function soundbaixar(sock, msg, args) {
    const from = msg.key.remoteJid;
    const entrada = entradaDe(args);
    if (!entrada) return responder(sock, from, msg, `☁️ Me manda o nome da música ou o link do SoundCloud.\n\nEx.: *${P()}soundbaixar https://soundcloud.com/artista/musica*\nEx.: *${P()}soundbaixar nome da música*`);
    const arq = `${tmpBase("sc")}.mp3`;
    try {
        const faixa = await acharFaixaSoundCloud(entrada);
        const titulo = faixa.title || "SoundCloud";
        const artista = faixa.user?.username || "";
        const legenda = `☁️ *SOUNDCLOUD*\n\n🎵 *${limitar(titulo, 80)}*\n👤 ${artista}\n⏱️ ${formatarMs(faixa.duration || faixa.full_duration)}${faixa.playback_count ? `\n▶️ ${Number(faixa.playback_count).toLocaleString("pt-BR")} plays` : ""}\n🔗 ${faixa.permalink_url || ""}\n\n⏳ Baixando o áudio…`;
        const capa = (faixa.artwork_url || faixa.user?.avatar_url || "").replace("-large", "-t500x500");
        let enviouCapa = false;
        if (capa) { try { const { buffer } = await baixarBuffer(capa, 10000); await sock.sendMessage(from, { image: buffer, caption: legenda }, { quoted: msg }); enviouCapa = true; } catch {} }
        if (!enviouCapa) await responder(sock, from, msg, legenda);

        await baixarFaixaSoundCloud(faixa, arq);
        const tamanho = fs.existsSync(arq) ? fs.statSync(arq).size : 0;
        if (tamanho < 20000) throw new Error("O áudio veio vazio.");
        const nome = `${artista ? artista + " - " : ""}${titulo}`.replace(/[\\/:*?"<>|]/g, "").slice(0, 120);
        const conteudo = tamanho > 64 * 1024 * 1024
            ? { document: fs.readFileSync(arq), mimetype: "audio/mpeg", fileName: `${nome}.mp3` }
            : { audio: fs.readFileSync(arq), mimetype: "audio/mpeg", fileName: `${nome}.mp3`, ptt: false };
        return await sock.sendMessage(from, conteudo, { quoted: msg });
    } catch (e) {
        console.error("❌ soundbaixar:", e?.message || e);
        return responder(sock, from, msg, `❌ Não consegui baixar do SoundCloud agora.\n⚠️ ${limitar(e?.message, 180)}`);
    } finally { limparTmp(arq); }
}

/* =================================================
   🎌 ANIME BUSCAR — Jikan (MyAnimeList) com reserva no Kitsu
================================================= */

const STATUS_PT = { "Finished Airing": "Finalizado", "Currently Airing": "Em exibição", "Not yet aired": "Ainda não estreou", current: "Em exibição", finished: "Finalizado", upcoming: "Em breve", unreleased: "Não lançado", tba: "A anunciar" };
const TIPO_PT = { TV: "Série (TV)", Movie: "Filme", OVA: "OVA", ONA: "ONA", Special: "Especial", Music: "Música", TV_Special: "Especial de TV", movie: "Filme", special: "Especial", music: "Música" };

async function traduzirPt(texto) {
    if (!texto) return "";
    try {
        const r = await axios.get(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=pt&dt=t&q=${encodeURIComponent(texto.slice(0, 900))}`, { timeout: 7000 });
        const t = (r.data?.[0] || []).map(p => p?.[0]).filter(Boolean).join("");
        return t || texto;
    } catch { return texto; }
}

async function animeJikan(q) {
    const r = await get(`https://api.jikan.moe/v4/anime?q=${encodeURIComponent(q)}&limit=5&sfw=true`, 12000);
    const lista = r.data?.data || [];
    if (!lista.length) return null;
    const a = lista[0];
    return {
        titulo: a.title_english || a.title, original: a.title_japanese || (a.title !== (a.title_english || a.title) ? a.title : ""),
        tipo: TIPO_PT[a.type] || a.type || "", episodios: a.episodes || "?", status: STATUS_PT[a.status] || a.status || "",
        periodo: a.aired?.string || "", nota: a.score || "", votos: a.scored_by || 0, rank: a.rank || "", popularidade: a.popularity || "",
        generos: (a.genres || []).map(g => g.name).join(", "), estudios: (a.studios || []).map(s => s.name).join(", "),
        classificacao: a.rating || "", duracao: a.duration || "", sinopse: a.synopsis || "",
        capa: a.images?.jpg?.large_image_url || a.images?.jpg?.image_url || "", trailer: a.trailer?.url || "", link: a.url || "",
        outros: lista.slice(1).map(x => `${x.title_english || x.title}${x.year ? ` (${x.year})` : ""}`), fonte: "MyAnimeList (Jikan)"
    };
}

async function animeKitsu(q) {
    const r = await get(`https://kitsu.io/api/edge/anime?filter[text]=${encodeURIComponent(q)}&page[limit]=5`, 12000, { headers: { ...UA_BOT, Accept: "application/vnd.api+json" } });
    const lista = r.data?.data || [];
    if (!lista.length) return null;
    const a = lista[0].attributes || {};
    return {
        titulo: a.titles?.en || a.titles?.en_us || a.canonicalTitle, original: a.titles?.ja_jp || "",
        tipo: TIPO_PT[a.subtype] || a.subtype || "", episodios: a.episodeCount || "?", status: STATUS_PT[a.status] || a.status || "",
        periodo: [a.startDate, a.endDate].filter(Boolean).join(" → "), nota: a.averageRating ? (Number(a.averageRating) / 10).toFixed(2) : "", votos: 0,
        rank: a.ratingRank || "", popularidade: a.popularityRank || "", generos: "", estudios: "", classificacao: a.ageRatingGuide || a.ageRating || "",
        duracao: a.episodeLength ? `${a.episodeLength} min por ep.` : "", sinopse: a.synopsis || "",
        capa: a.posterImage?.large || a.posterImage?.original || "", trailer: a.youtubeVideoId ? `https://youtu.be/${a.youtubeVideoId}` : "", link: `https://kitsu.io/anime/${a.slug || lista[0].id}`,
        outros: lista.slice(1).map(x => x.attributes?.titles?.en || x.attributes?.canonicalTitle).filter(Boolean), fonte: "Kitsu"
    };
}

async function animebuscar(sock, msg, args) {
    const from = msg.key.remoteJid;
    const termo = entradaDe(args);
    if (!termo) return responder(sock, from, msg, `🎌 Qual anime você quer pesquisar?\n\nEx.: *${P()}animebuscar naruto*\nEx.: *${P()}animebuscar jujutsu kaisen*`);
    if (PROIBIDAS.test(termo)) return responder(sock, from, msg, "🚫 Esse tipo de busca eu não faço, senpai.");
    let a = null; const falhas = [];
    try { a = await animeJikan(termo); } catch (e) { falhas.push(`Jikan: ${e?.response?.status || e?.code || e?.message}`); }
    if (!a) { try { a = await animeKitsu(termo); } catch (e) { falhas.push(`Kitsu: ${e?.response?.status || e?.code || e?.message}`); } }
    if (!a) {
        if (falhas.length) console.error("❌ animebuscar:", falhas.join(" | "));
        return responder(sock, from, msg, falhas.length
            ? "❌ Os serviços de anime não responderam agora. Tente de novo em instantes."
            : `❌ Não achei nenhum anime chamado *${termo}*. Tente o nome em inglês ou japonês (romaji).`);
    }
    const sinopse = limitar(await traduzirPt(limitar(a.sinopse, 700)), 520);
    const linhas = [
        `🎌 *${a.titulo}*`,
        a.original && a.original !== a.titulo ? `🈶 ${a.original}` : null,
        "",
        [a.tipo && `📺 ${a.tipo}`, a.episodios && `🎞️ ${a.episodios} ep.`].filter(Boolean).join(" · ") || null,
        a.status ? `📡 ${a.status}` : null,
        a.periodo ? `📅 ${a.periodo}` : null,
        a.duracao ? `⏱️ ${a.duracao}` : null,
        a.nota ? `⭐ Nota *${a.nota}*${a.votos ? ` (${Number(a.votos).toLocaleString("pt-BR")} votos)` : ""}` : null,
        [a.rank && `🏆 Rank #${a.rank}`, a.popularidade && `🔥 Popularidade #${a.popularidade}`].filter(Boolean).join(" · ") || null,
        a.generos ? `🎭 ${a.generos}` : null,
        a.estudios ? `🏢 ${a.estudios}` : null,
        a.classificacao ? `🔞 ${a.classificacao}` : null,
        sinopse ? `\n📖 ${sinopse}` : null,
        a.trailer ? `\n▶️ Trailer: ${a.trailer}` : null,
        a.link ? `🔗 ${a.link}` : null,
        a.outros?.length ? `\n🔎 *Parecidos:* ${a.outros.slice(0, 4).join(" · ")}` : null,
        `\n_Fonte: ${a.fonte}_`
    ].filter(l => l !== null).join("\n");
    if (a.capa) {
        try {
            const { buffer } = await baixarBuffer(a.capa, 12000);
            return await sock.sendMessage(from, { image: buffer, caption: linhas }, { quoted: msg });
        } catch {}
    }
    return responder(sock, from, msg, linhas);
}

module.exports = { spotifyinfo, spotifybaixar, hospedar, buscarimagem, soundbaixar, animebuscar, resolverFaixa, notaSimilar };
