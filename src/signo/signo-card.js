/* =================================================
   🔮 CARD DO SIGNO — estilo roxo DVCL da Nagatoro
   📁 Arquivo: src/signo/signo-card.js
   • criarCardSigno(dados)          → horóscopo do dia (barras + sorte)
   • criarCardCompatibilidade(dados) → dois signos + porcentagem
   No modo Natal o card ganha o enfeite automático (decorarExports).
================================================= */
const fs = require("fs");
const path = require("path");
const { createCanvas, loadImage, GlobalFonts } = require("@napi-rs/canvas");

const PASTA_MODELOS = path.join(__dirname, "../midias/cards");
const PASTA_FONTES = path.join(__dirname, "../midias/assets/fonts");
try {
    GlobalFonts.registerFromPath(path.join(PASTA_FONTES, "Poppins-Bold.ttf"), "NagaSans");
    GlobalFonts.registerFromPath(path.join(PASTA_FONTES, "Poppins-Medium.ttf"), "NagaSansM");
    GlobalFonts.registerFromPath(path.join(PASTA_FONTES, "Zodiaco.ttf"), "NagaZodiaco");
} catch {}

const W = 1200, H = 600;
const COR = { neon: "#9d4dff", lilas: "#c9a2ff", texto: "#efe6ff", apagado: "#8a74b3", painel: "rgba(18,9,32,0.88)" };
const COR_ELEMENTO = { Fogo: "#ff7a45", Terra: "#7bd88f", Ar: "#7cc7ff", "Água": "#5b8cff" };

let _naga = null;
async function imagemNagatoro() {
    if (_naga) return _naga;
    _naga = await loadImage(fs.readFileSync(path.join(PASTA_MODELOS, "play-nagatoro.jpg")));
    return _naga;
}

function cortar(ctx, texto, largura) {
    let t = String(texto ?? "");
    if (ctx.measureText(t).width <= largura) return t;
    while (t.length > 1 && ctx.measureText(t + "…").width > largura) t = t.slice(0, -1);
    return t + "…";
}
function caixa(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function cantos(ctx, x, y, w, h, cor, t = 26) {
    ctx.strokeStyle = cor; ctx.lineWidth = 4;
    for (const [cx, cy, dx, dy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) {
        ctx.beginPath(); ctx.moveTo(cx + dx * t, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * t); ctx.stroke();
    }
}

async function fundo(ctx) {
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, "#0b0614"); g.addColorStop(1, "#1a0c2e");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // estrelinhas
    let s = 7; const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    for (let i = 0; i < 90; i++) {
        ctx.fillStyle = `rgba(201,162,255,${0.15 + rnd() * 0.5})`;
        ctx.beginPath(); ctx.arc(rnd() * W, rnd() * H, rnd() * 1.8 + 0.3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = "rgba(157,77,255,0.06)"; ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    try {
        const naga = await imagemNagatoro();
        const h = H, w = naga.width * (h / naga.height), x = W - w + 40;
        ctx.drawImage(naga, x, 0, w, h);
        const fade = ctx.createLinearGradient(x, 0, x + w * 0.6, 0);
        fade.addColorStop(0, "rgba(14,8,25,1)"); fade.addColorStop(1, "rgba(14,8,25,0)");
        ctx.fillStyle = fade; ctx.fillRect(x - 2, 0, w * 0.6 + 2, h);
    } catch {}
    cantos(ctx, 18, 18, W - 36, H - 36, "rgba(157,77,255,0.55)");
}

function selo(ctx, cx, cy, r, simbolo, corAura) {
    const aura = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 1.5);
    aura.addColorStop(0, corAura + "55"); aura.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = aura; ctx.beginPath(); ctx.arc(cx, cy, r * 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(18,9,32,0.95)"; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = COR.neon; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    // marquinhas da roda do zodíaco
    ctx.strokeStyle = "rgba(201,162,255,0.6)"; ctx.lineWidth = 2;
    for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * (r + 6), cy + Math.sin(a) * (r + 6));
        ctx.lineTo(cx + Math.cos(a) * (r + 14), cy + Math.sin(a) * (r + 14)); ctx.stroke();
    }
    ctx.fillStyle = COR.texto; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = `${Math.round(r * 1.05)}px NagaZodiaco`;
    ctx.fillText(simbolo, cx, cy + 3);
    ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
}

function barra(ctx, x, y, w, rotulo, valor, cor) {
    ctx.font = "20px NagaSansM, NagaZodiaco"; ctx.fillStyle = COR.lilas; ctx.fillText(rotulo, x, y);
    ctx.font = "22px NagaSans, NagaZodiaco"; ctx.fillStyle = COR.texto; ctx.textAlign = "right";
    ctx.fillText(`${valor}%`, x + w, y); ctx.textAlign = "left";
    caixa(ctx, x, y + 10, w, 14, 7); ctx.fillStyle = "rgba(157,77,255,0.18)"; ctx.fill();
    const v = Math.max(0, Math.min(100, Number(valor) || 0));
    if (v > 0) {
        const g = ctx.createLinearGradient(x, 0, x + w, 0);
        g.addColorStop(0, COR.neon); g.addColorStop(1, cor);
        caixa(ctx, x, y + 10, Math.max(14, w * v / 100), 14, 7); ctx.fillStyle = g; ctx.fill();
    }
}

function pilula(ctx, x, y, rotulo, valor, maxW = 300) {
    ctx.font = "15px NagaSansM, NagaZodiaco"; const wr = ctx.measureText(rotulo).width;
    ctx.font = "19px NagaSans, NagaZodiaco"; const v = cortar(ctx, valor, maxW - wr - 40); const wv = ctx.measureText(v).width;
    const w = wr + wv + 36;
    caixa(ctx, x, y, w, 40, 20); ctx.fillStyle = "rgba(157,77,255,0.16)"; ctx.fill();
    ctx.strokeStyle = "rgba(157,77,255,0.55)"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.font = "15px NagaSansM, NagaZodiaco"; ctx.fillStyle = COR.apagado; ctx.fillText(rotulo, x + 16, y + 26);
    ctx.font = "19px NagaSans, NagaZodiaco"; ctx.fillStyle = COR.texto; ctx.fillText(v, x + 20 + wr, y + 27);
    return w;
}

function cabecalho(ctx, titulo) {
    ctx.font = "18px NagaSans, NagaZodiaco"; ctx.fillStyle = COR.neon; ctx.fillText(`◆ ${titulo}`, 54, 66);
    ctx.font = "15px NagaSansM, NagaZodiaco"; ctx.fillStyle = COR.apagado; ctx.fillText("DVCL SYSTEM · NAGATORO", 54, 90);
}
function rodape(ctx, texto) {
    ctx.font = "15px NagaSansM, NagaZodiaco"; ctx.fillStyle = COR.apagado; ctx.fillText(texto, 54, H - 40);
}

/* ───────────── horóscopo do dia ───────────── */
async function criarCardSigno(d) {
    const cv = createCanvas(W, H), ctx = cv.getContext("2d");
    await fundo(ctx);
    caixa(ctx, 34, 34, 680, H - 68, 26); ctx.fillStyle = COR.painel; ctx.fill();
    cabecalho(ctx, "HORÓSCOPO DO DIA");

    const corEl = COR_ELEMENTO[d.elemento] || COR.lilas;
    selo(ctx, 140, 205, 74, d.simbolo, corEl);
    ctx.font = "64px NagaSans, NagaZodiaco"; ctx.fillStyle = COR.texto; ctx.fillText(cortar(ctx, String(d.nome).toUpperCase(), 450), 244, 205);
    ctx.font = "21px NagaSansM, NagaZodiaco"; ctx.fillStyle = COR.lilas;
    ctx.fillText(cortar(ctx, `${d.data}  ·  ${d.periodo}`, 440), 246, 242);
    ctx.fillStyle = corEl; ctx.fillText(cortar(ctx, `${d.elemento}  ·  regente ${d.regente}`, 440), 246, 272);

    barra(ctx, 70, 330, 600, "⚡ ENERGIA", d.energia, "#ffd166");
    barra(ctx, 70, 384, 600, "♥ AMOR", d.amor, "#ff5c8a");
    barra(ctx, 70, 438, 600, "$ DINHEIRO", d.grana, "#7bd88f");

    let x = 70;
    x += pilula(ctx, x, 482, "Nº ", String(d.numero), 190) + 10;
    x += pilula(ctx, x, 482, "COR ", String(d.cor).replace(/^\S+\s/, ""), 200) + 10;
    if (d.combina && x < 560) pilula(ctx, x, 482, "COMBINA ", d.combina, 690 - x);
    rodape(ctx, "Previsão do dia · só diversão");
    const buf = cv.toBuffer("image/jpeg", 92);
    return buf;
}

/* ───────────── compatibilidade ───────────── */
async function criarCardCompatibilidade(d) {
    const cv = createCanvas(W, H), ctx = cv.getContext("2d");
    await fundo(ctx);
    caixa(ctx, 34, 34, 680, H - 68, 26); ctx.fillStyle = COR.painel; ctx.fill();
    cabecalho(ctx, "COMPATIBILIDADE");

    const a = d.a, b = d.b;
    selo(ctx, 160, 230, 70, a.simbolo, COR_ELEMENTO[a.elemento] || COR.lilas);
    selo(ctx, 590, 230, 70, b.simbolo, COR_ELEMENTO[b.elemento] || COR.lilas);
    // porcentagem no meio
    ctx.textAlign = "center";
    ctx.font = "70px NagaSans, NagaZodiaco"; ctx.fillStyle = COR.texto; ctx.fillText(`${d.porcentagem}%`, 375, 245);
    ctx.font = "17px NagaSansM, NagaZodiaco"; ctx.fillStyle = COR.lilas; ctx.fillText(String(d.nivel || "").toUpperCase(), 375, 278);
    ctx.font = "26px NagaSans, NagaZodiaco"; ctx.fillStyle = COR.texto;
    ctx.fillText(a.nome.toUpperCase(), 160, 345); ctx.fillText(b.nome.toUpperCase(), 590, 345);
    ctx.font = "16px NagaSansM, NagaZodiaco"; ctx.fillStyle = COR.apagado;
    ctx.fillText(`${a.elemento} · ${a.regente}`, 160, 372); ctx.fillText(`${b.elemento} · ${b.regente}`, 590, 372);
    ctx.textAlign = "left";

    barra(ctx, 70, 430, 600, "♥ AMOR", d.amor, "#ff5c8a");
    barra(ctx, 70, 490, 600, "✦ AMIZADE", d.amizade, "#7cc7ff");
    rodape(ctx, "Compatibilidade dos signos · só diversão");
    return cv.toBuffer("image/jpeg", 92);
}

/* ───────────── 🔮 todos os 12 signos (retrato 1080x1500) ───────────── */
async function criarCardTodos({ data, lista }) {
    const CW = 1080, CH = 1500;
    const cv = createCanvas(CW, CH), ctx = cv.getContext("2d");
    // fundo: degradê + estrelas + grade
    const g = ctx.createLinearGradient(0, 0, CW, CH);
    g.addColorStop(0, "#0b0614"); g.addColorStop(1, "#1a0c2e");
    ctx.fillStyle = g; ctx.fillRect(0, 0, CW, CH);
    let sd = 11; const rnd = () => ((sd = (sd * 9301 + 49297) % 233280) / 233280);
    for (let i = 0; i < 160; i++) {
        ctx.fillStyle = `rgba(201,162,255,${0.12 + rnd() * 0.5})`;
        ctx.beginPath(); ctx.arc(rnd() * CW, rnd() * CH, rnd() * 1.8 + 0.3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = "rgba(157,77,255,0.05)"; ctx.lineWidth = 1;
    for (let x = 0; x < CW; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, CH); ctx.stroke(); }
    for (let y = 0; y < CH; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(CW, y); ctx.stroke(); }
    // Nagatoro no canto do cabeçalho
    try {
        const naga = await imagemNagatoro();
        const h = 230, w = naga.width * (h / naga.height), x = CW - w + 30;
        ctx.save(); ctx.globalAlpha = 0.95; ctx.drawImage(naga, x, 0, w, h); ctx.restore();
        const fade = ctx.createLinearGradient(x, 0, x + w * 0.7, 0);
        fade.addColorStop(0, "rgba(11,6,20,1)"); fade.addColorStop(1, "rgba(11,6,20,0)");
        ctx.fillStyle = fade; ctx.fillRect(x - 2, 0, w * 0.7 + 2, h);
        const baixo = ctx.createLinearGradient(0, h - 70, 0, h);
        baixo.addColorStop(0, "rgba(11,6,20,0)"); baixo.addColorStop(1, "rgba(11,6,20,1)");
        ctx.fillStyle = baixo; ctx.fillRect(x, h - 70, w, 70);
    } catch {}
    cantos(ctx, 18, 18, CW - 36, CH - 36, "rgba(157,77,255,0.55)");

    // cabeçalho
    ctx.font = "18px NagaSans, NagaZodiaco"; ctx.fillStyle = COR.neon; ctx.fillText("◆ HORÓSCOPO DO DIA", 50, 72);
    ctx.font = "58px NagaSans, NagaZodiaco"; ctx.fillStyle = COR.texto; ctx.fillText("TODOS OS SIGNOS", 48, 138);
    ctx.font = "20px NagaSansM, NagaZodiaco"; ctx.fillStyle = COR.lilas; ctx.fillText(`${data}  ·  DVCL SYSTEM · NAGATORO`, 50, 176);

    // grade 3 x 4
    const M = 34, GAP = 16, TOP = 214, BASE = 70;
    const cw = (CW - M * 2 - GAP * 2) / 3, chh = (CH - TOP - BASE - GAP * 3) / 4;
    lista.forEach((s, i) => {
        const col = i % 3, lin = Math.floor(i / 3);
        const x = M + col * (cw + GAP), y = TOP + lin * (chh + GAP);
        const corEl = COR_ELEMENTO[s.elemento] || COR.lilas;
        caixa(ctx, x, y, cw, chh, 20); ctx.fillStyle = "rgba(18,9,32,0.92)"; ctx.fill();
        ctx.strokeStyle = corEl + "88"; ctx.lineWidth = 2; ctx.stroke();
        // selo do signo
        const cx = x + 52, cy = y + 54, r = 34;
        const aura = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 1.6);
        aura.addColorStop(0, corEl + "55"); aura.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = aura; ctx.beginPath(); ctx.arc(cx, cy, r * 1.6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#120920"; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = COR.neon; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = COR.texto; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.font = "36px NagaZodiaco"; ctx.fillText(s.simbolo, cx, cy + 2);
        ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
        // nome + elemento
        ctx.font = "25px NagaSans, NagaZodiaco"; ctx.fillStyle = COR.texto; ctx.fillText(cortar(ctx, String(s.nome).toUpperCase(), cw - 110), x + 98, y + 50);
        ctx.font = "15px NagaSansM, NagaZodiaco"; ctx.fillStyle = corEl; ctx.fillText(cortar(ctx, `${s.elemento} · ${s.regente}`, cw - 110), x + 99, y + 74);
        // mini barras
        const bx = x + 18, bw = cw - 36;
        [["ENERGIA", s.energia, "#ffd166"], ["AMOR", s.amorPct, "#ff5c8a"], ["DINHEIRO", s.granaPct, "#7bd88f"]].forEach(([rot, v, cor], k) => {
            const by = y + 116 + k * 40;
            ctx.font = "13px NagaSansM, NagaZodiaco"; ctx.fillStyle = COR.apagado; ctx.fillText(rot, bx, by);
            ctx.font = "15px NagaSans, NagaZodiaco"; ctx.fillStyle = COR.texto; ctx.textAlign = "right"; ctx.fillText(`${v}%`, bx + bw, by); ctx.textAlign = "left";
            caixa(ctx, bx, by + 7, bw, 9, 4.5); ctx.fillStyle = "rgba(157,77,255,0.18)"; ctx.fill();
            const vv = Math.max(0, Math.min(100, Number(v) || 0));
            if (vv > 0) {
                const gg = ctx.createLinearGradient(bx, 0, bx + bw, 0); gg.addColorStop(0, COR.neon); gg.addColorStop(1, cor);
                caixa(ctx, bx, by + 7, Math.max(9, bw * vv / 100), 9, 4.5); ctx.fillStyle = gg; ctx.fill();
            }
        });
        // combina
        if (s.combinaNome) {
            ctx.font = "13px NagaSansM, NagaZodiaco"; ctx.fillStyle = COR.apagado; ctx.fillText("COMBINA HOJE", bx, y + chh - 20);
            ctx.font = "15px NagaSans, NagaZodiaco"; ctx.fillStyle = COR.lilas; ctx.textAlign = "right";
            ctx.fillText(cortar(ctx, String(s.combinaNome).toUpperCase(), bw - 110), bx + bw, y + chh - 20); ctx.textAlign = "left";
        }
    });
    ctx.font = "16px NagaSansM, NagaZodiaco"; ctx.fillStyle = COR.apagado;
    ctx.fillText("Previsão do dia · só diversão", 50, CH - 36);
    return cv.toBuffer("image/jpeg", 90);
}

let mod = { criarCardSigno, criarCardCompatibilidade, criarCardTodos };
try { mod = require("../natal/natal").decorarExports(mod); } catch {}
module.exports = mod;
