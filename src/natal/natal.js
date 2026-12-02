/* =================================================
   🎄 CLIMA DE NATAL — NAGATORO
   📁 Arquivo: src/natal/natal.js

   Enquanto o Natal estiver ligado:
   • TODOS os cards ganham pisca-pisca no topo, neve caindo,
     montinho de neve embaixo e a fitinha "FELIZ NATAL"
   • as mensagens trocam o 『 ✦ 』 por 『 🎄 』
   • a IA da Nagatoro entra no clima (de leve)

   Igual ao aluguel: vem DESLIGADO e o dono liga quando quiser,
   pelo PV ou de qualquer grupo — vale pra TODOS os grupos de uma vez.
   • .modonatal 1    → liga em todos os grupos
   • .modonatal 0    → desliga em todos os grupos
   • .modonatal auto → liga sozinho de 15/11 a 26/12 (opcional)
   (fica salvo em database/botconfig.json como NATAL)
   Se der qualquer erro ao enfeitar, o card sai normal (sem enfeite).
================================================= */
const fs = require("fs");
const path = require("path");

const ARQ_CFG = path.join(__dirname, "../../database/botconfig.json");
const PASTA_FONTES = path.join(__dirname, "../midias/assets/fonts");

function lerCfg() { try { return JSON.parse(fs.readFileSync(ARQ_CFG, "utf8")) || {}; } catch { return {}; } }

function noPeriodo(d = new Date()) {
    const br = new Date(d.toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }));
    const m = br.getMonth() + 1, dia = br.getDate();
    return (m === 11 && dia >= 15) || (m === 12 && dia <= 26);
}

function ativo() {
    const modo = String(lerCfg().NATAL ?? "off").toLowerCase(); // vem desligado
    if (modo === "on" || modo === "true") return true;
    if (modo === "off" || modo === "false") return false;
    return noPeriodo();
}

function definirModo(modo) {
    const c = lerCfg(); c.NATAL = modo;
    fs.mkdirSync(path.dirname(ARQ_CFG), { recursive: true });
    fs.writeFileSync(ARQ_CFG, JSON.stringify(c, null, 2));
}

// ═════════════ ✉️ mensagens ═════════════
function natalizarTexto(txt) {
    if (typeof txt !== "string" || !txt || !ativo()) return txt;
    return txt.replace(/『 ✦ 』/g, "『 🎄 』");
}

// 🎄 O clima de Natal NÃO vai em toda resposta: só em saudação (bom dia...), quando o
// assunto é Natal/festa, ou quando a pessoa está sendo malcriada/provocando a bot
// ("vai ganhar carvão", "o Papai Noel tá vendo"). No resto ela fala normal.
const TOM_IA = "\n\n[MODO NATAL — NESTA RESPOSTA] Entre no clima de Natal nesta resposta: use alguns emojis natalinos (🎄 🎅 🎁 ❄️ ⛄ ✨) " +
    "e uma referência ao Natal (Papai Noel, presente, árvore, ceia, 'feliz Natal', 'ho ho ho'), encaixando no assunto. " +
    "Se a pessoa estiver sendo malcriada, xingando ou provocando você, use o Natal pra dar a bronca no seu jeito (ex.: 'assim vai ganhar carvão do Papai Noel', 'o bom velhinho tá anotando'). " +
    "Continue com a SUA personalidade.";
const TOM_SEM_NATAL = "\n\n[NATAL — NÃO NESTA RESPOSTA] Nesta resposta NÃO fale de Natal: nada de Papai Noel, presentes, carvão, ceia nem emojis natalinos. Responda normal, no seu jeito.";
// gatilhos do clima de Natal
const RE_SAUDACAO = /^\s*(bom dia|boa tarde|boa noite|bom diaa+|boa noitee+|boa tardee+|feliz natal|boas festas)\b/i;
const RE_TEMA_NATAL = /natal|papai noel|noel|presente|ceia|panetone|chester|amigo secreto|amigo oculto|fim de ano|ano novo|r[eé]veillon|boas festas|enfeite|árvore de natal|arvore de natal|rena|duende|duende|nevando|neve/i;
const RE_MALCRIADO = /\b(fofoqueir[ao]|chat[ao]|burr[ao]|idiota|lixo|in[uú]til|ot[aá]ri[ao]|feia|fei[ao]|ridicul[ao]|cala (a )?boca|vsf|vtnc|fdp|porra|caralho|merda|bot de merda|bot lixo|vagabund[ao]|besta|chata demais|sua chata|safad[ao]|mentiros[ao]|metid[ao])\b/i;
function querNatal(texto) {
    const t = String(texto || "").toLowerCase();
    return RE_SAUDACAO.test(t) || RE_TEMA_NATAL.test(t) || RE_MALCRIADO.test(t);
}
// sem texto (uso antigo) = comportamento antigo; com texto = só quando combinar
const tomIA = (texto) => (!ativo() ? "" : (texto === undefined || querNatal(texto)) ? TOM_IA : TOM_SEM_NATAL);

// garante pelo menos um enfeite natalino na resposta da IA
const EMOJIS_NATAL = ["🎄", "🎅", "🎁", "❄️", "⛄", "🤶"];
function natalizarResposta(txt, textoDaPessoa) {
    if (typeof txt !== "string" || !txt || !ativo()) return txt;
    if (textoDaPessoa !== undefined && !querNatal(textoDaPessoa)) return txt; // não era hora de Natal
    if (/[🎄🎅🎁⛄🤶]|❄️|natal|papai noel|ho ho ho/i.test(txt)) return txt;
    const e1 = EMOJIS_NATAL[Math.floor(Math.random() * EMOJIS_NATAL.length)];
    return `${txt.trim()} ${e1}✨`;
}

// ═════════════ 🎨 enfeite dos cards ═════════════
let _canvas = null, _fonte = false;
function canvasLib() {
    if (_canvas) return _canvas;
    _canvas = require("@napi-rs/canvas");
    if (!_fonte) {
        _fonte = true;
        try { _canvas.GlobalFonts.registerFromPath(path.join(PASTA_FONTES, "Poppins-Bold.ttf"), "NatalSans"); } catch {}
    }
    return _canvas;
}

// sorteio fixo (o enfeite fica igual toda vez, sem "piscar" diferente a cada card)
function sorteio(semente) {
    let s = semente >>> 0;
    return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function piscaPisca(ctx, W, H) {
    const esc = W / 1200;
    const caida = 34 * esc, y0 = 6 * esc, passo = 150 * esc;
    const cores = ["#ff4d6d", "#ffd166", "#3ddc84", "#4cc9f0", "#ff9f1c", "#c77dff"];
    // fio
    ctx.save();
    ctx.strokeStyle = "rgba(20,40,20,0.95)"; ctx.lineWidth = 3 * esc;
    ctx.beginPath(); ctx.moveTo(0, y0);
    for (let x = 0; x < W + passo; x += passo) ctx.quadraticCurveTo(x + passo / 2, y0 + caida * 2, x + passo, y0);
    ctx.stroke();
    // lâmpadas ao longo da curva
    let i = 0;
    for (let x = 0; x < W + passo; x += passo) {
        for (const t of [0.2, 0.5, 0.8]) {
            const px = x + passo * t;
            const py = y0 + (2 * (1 - t) * t) * caida * 2;
            const cor = cores[i++ % cores.length];
            ctx.save();
            ctx.translate(px, py);
            ctx.fillStyle = "#2b2b2b"; ctx.fillRect(-4 * esc, 0, 8 * esc, 8 * esc);
            ctx.shadowColor = cor; ctx.shadowBlur = 22 * esc; ctx.fillStyle = cor;
            ctx.beginPath(); ctx.ellipse(0, 18 * esc, 8 * esc, 12 * esc, 0, 0, Math.PI * 2); ctx.fill();
            ctx.shadowBlur = 0; ctx.fillStyle = "rgba(255,255,255,0.55)";
            ctx.beginPath(); ctx.ellipse(-3 * esc, 13 * esc, 2.5 * esc, 4 * esc, 0, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
        }
    }
    ctx.restore();
}

function floco(ctx, x, y, r, a) {
    ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = Math.max(1, r / 4);
    ctx.translate(x, y);
    for (let k = 0; k < 3; k++) {
        ctx.rotate(Math.PI / 3);
        ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(r, 0); ctx.stroke();
    }
    ctx.restore();
}

function neve(ctx, W, H) {
    const rnd = sorteio(W * 31 + H);
    const esc = W / 1200;
    const total = Math.round(70 * (W * H) / (1200 * 600));
    for (let i = 0; i < total; i++) {
        const x = rnd() * W, y = 40 * esc + rnd() * (H - 60 * esc), r = (1.5 + rnd() * 3.5) * esc, a = 0.35 + rnd() * 0.55;
        if (rnd() < 0.18) floco(ctx, x, y, r * 2.4, a);
        else {
            ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = "#ffffff"; ctx.shadowColor = "#ffffff"; ctx.shadowBlur = 6 * esc;
            ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        }
    }
}

function montinhoNeve(ctx, W, H) {
    const esc = W / 1200, alt = 15 * esc, rnd = sorteio(W + H * 7); // montinho baixo pra não cobrir o rodapé
    ctx.save();
    const g = ctx.createLinearGradient(0, H - alt * 2, 0, H);
    g.addColorStop(0, "rgba(255,255,255,0.95)"); g.addColorStop(1, "rgba(215,230,255,0.95)");
    ctx.fillStyle = g; ctx.shadowColor = "rgba(180,210,255,0.8)"; ctx.shadowBlur = 14 * esc;
    ctx.beginPath(); ctx.moveTo(0, H);
    let x = 0;
    ctx.lineTo(0, H - alt);
    while (x < W) {
        const w = (60 + rnd() * 90) * esc, h = alt * (0.6 + rnd() * 0.9);
        ctx.quadraticCurveTo(x + w / 2, H - h - alt * 0.6, x + w, H - alt * (0.5 + rnd() * 0.5));
        x += w;
    }
    ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
    ctx.restore();
}

function arvorezinha(ctx, x, y, t) {
    ctx.save();
    ctx.fillStyle = "#1f9e57";
    for (let i = 0; i < 3; i++) {
        const w = t * (1 - i * 0.22), yy = y + i * t * 0.32;
        ctx.beginPath(); ctx.moveTo(x, yy - t * 0.35); ctx.lineTo(x - w / 2, yy + t * 0.18); ctx.lineTo(x + w / 2, yy + t * 0.18); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = "#ffd166"; ctx.beginPath(); ctx.arc(x, y - t * 0.38, t * 0.09, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
}

function fitaFelizNatal(ctx, W, H) {
    const esc = W / 1200;
    const txt = "FELIZ NATAL";
    ctx.save();
    ctx.font = `${Math.round(20 * esc)}px NatalSans, sans-serif`;
    const wt = ctx.measureText(txt).width;
    const h = 36 * esc, w = wt + 70 * esc, x = (W - w) / 2, y = 6 * esc, r = h / 2; // plaquinha no meio do topo, pendurada no pisca-pisca
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    ctx.shadowColor = "#ff4d6d"; ctx.shadowBlur = 18 * esc; ctx.fillStyle = "#d7263d"; ctx.fill();
    ctx.shadowBlur = 0; ctx.lineWidth = 2 * esc; ctx.strokeStyle = "#ffd166"; ctx.stroke();
    arvorezinha(ctx, x + 26 * esc, y + h / 2 + 3 * esc, 24 * esc);
    ctx.fillStyle = "#ffffff"; ctx.textBaseline = "middle";
    ctx.fillText(txt, x + 46 * esc, y + h / 2 + 1 * esc);
    ctx.restore();
}

function ehImagem(buf) {
    if (!buf || buf.length < 4) return null;
    if (buf[0] === 0xff && buf[1] === 0xd8) return "jpeg";
    if (buf[0] === 0x89 && buf[1] === 0x50) return "png";
    return null; // gif/vídeo/webp: deixa como está
}

async function enfeitarBuffer(buf) {
    const formato = ehImagem(buf);
    if (!formato || !ativo()) return buf;
    try {
        const { createCanvas, loadImage } = canvasLib();
        const img = await loadImage(buf);
        const W = img.width, H = img.height;
        const c = createCanvas(W, H), ctx = c.getContext("2d");
        ctx.drawImage(img, 0, 0, W, H);
        neve(ctx, W, H);
        montinhoNeve(ctx, W, H);
        piscaPisca(ctx, W, H);
        fitaFelizNatal(ctx, W, H);
        return formato === "png" ? await c.encode("png") : await c.encode("jpeg", 90);
    } catch (e) {
        console.warn("🎄 enfeite de Natal falhou, card sai normal:", e?.message || e);
        return buf;
    }
}

// embrulha todas as funções criarCard... de um módulo
function decorarExports(mod) {
    for (const [nome, fn] of Object.entries(mod)) {
        if (typeof fn !== "function" || !/^criarCard/.test(nome)) continue;
        mod[nome] = async function (...args) {
            const out = await fn.apply(this, args);
            if (out && out.__natal) return out; // modelo natalino próprio: não enfeita por cima
            if (!Buffer.isBuffer(out)) {
                if (out instanceof Uint8Array) return enfeitarBuffer(Buffer.from(out));
                return out;
            }
            return enfeitarBuffer(out);
        };
    }
    return mod;
}

// ═════════════ 🖼️ fundos/modelos de Natal (src/midias/cards/natal/<nome>.jpg) ═════════════
const PASTA_NATAL = path.join(__dirname, "../midias/cards/natal");
const _cacheFundo = new Map();
async function imagemNatal(nome) {
    if (!ativo()) return null;
    if (_cacheFundo.has(nome)) return _cacheFundo.get(nome);
    let img = null;
    try {
        const arq = path.join(PASTA_NATAL, `${nome}.jpg`);
        if (fs.existsSync(arq)) img = await canvasLib().loadImage(fs.readFileSync(arq));
    } catch { img = null; }
    _cacheFundo.set(nome, img);
    return img;
}
// desenha o fundo natalino no card; devolve true se desenhou
async function fundoNatal(ctx, nome, W, H) {
    const img = await imagemNatal(nome);
    if (!img) return false;
    ctx.drawImage(img, 0, 0, W, H);
    return true;
}
function caminhoArredondado(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
// painel de vidro escuro (cobre o texto de exemplo que vem desenhado no fundo)
function vidro(ctx, x, y, w, h, cor = "#9d4dff") {
    ctx.save();
    caminhoArredondado(ctx, x, y, w, h, 14);
    ctx.shadowColor = "rgba(0,0,0,0.6)"; ctx.shadowBlur = 18;
    ctx.fillStyle = "rgb(12,6,22)"; ctx.fill();
    ctx.shadowBlur = 0; ctx.lineWidth = 2; ctx.strokeStyle = cor; ctx.stroke();
    ctx.restore();
}
// pílula escura atrás de um texto (baseline em y)
function pilulaTexto(ctx, texto, x, y, tamanho, larguraMin = 0) {
    const w = Math.max(ctx.measureText(String(texto)).width, larguraMin);
    ctx.save();
    caminhoArredondado(ctx, x - 14, y - tamanho - 6, w + 28, tamanho + 18, (tamanho + 18) / 2);
    ctx.fillStyle = "rgb(12,6,22)"; ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = "rgba(157,77,255,0.8)"; ctx.stroke();
    ctx.restore();
}

// ═════════════ 👑 comando do dono ═════════════
async function cmdModoNatal(sock, msg, args) {
    const config = require("../../config");
    const from = msg.key.remoteJid, P = config.PREFIX;
    let dono = !!msg.key.fromMe;
    try {
        const { ehDono } = require("../utils-validacao/utils-validacao");
        dono = dono || ehDono([msg.key.participant, msg.key.participantAlt, msg.key.remoteJidAlt, from.endsWith("@g.us") ? null : from].filter(Boolean), config.OWNER_NUMBER);
    } catch {}
    if (!dono) return sock.sendMessage(from, { text: "🚫 Só o dono do bot pode mexer no modo Natal." }, { quoted: msg });
    const op = String((args || [])[0] || "").toLowerCase();
    if (["1", "on", "ligar", "ativar"].includes(op)) definirModo("on");
    else if (["0", "off", "desligar", "desativar"].includes(op)) definirModo("off");
    else if (["auto", "automatico", "automático"].includes(op)) definirModo("auto");
    else {
        const modo = String(lerCfg().NATAL ?? "off");
        return sock.sendMessage(from, { text: `『 🎄 』 MODO NATAL 『 🎄 』\n\n> Agora: ${ativo() ? "🟢 *LIGADO*" : "🔴 *DESLIGADO*"}${modo === "auto" ? " (automático: 15/11 a 26/12)" : ""}\n> Vale pra *todos os grupos* de uma vez.\n\n▸ *${P}modonatal 1* — liga\n▸ *${P}modonatal 0* — desliga\n▸ *${P}modonatal auto* — liga sozinho de 15/11 a 26/12` }, { quoted: msg });
    }
    return sock.sendMessage(from, { text: `『 🎄 』 MODO NATAL 『 🎄 』\n\n> ${ativo() ? "🟢 *LIGADO em todos os grupos* — cards com pisca-pisca e neve, mensagens no clima 🎅" : "🔴 *DESLIGADO em todos os grupos* — cards e mensagens normais"}` }, { quoted: msg });
}

module.exports = { imagemNatal, fundoNatal, vidro, pilulaTexto, ativo, noPeriodo, natalizarTexto, natalizarResposta, tomIA, querNatal, enfeitarBuffer, decorarExports, cmdModoNatal };
