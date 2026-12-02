/* =================================================
   🏓 CARD DO PING — mesmo estilo JORNAL da Nagatoro
   📁 Arquivo: src/ping/ping-card.js
   Fundo roxo com grade, Nagatoro à direita, número grande da
   velocidade, barra de sinal e o painel com os dados reais do bot.
================================================= */
const fs = require("fs");
const path = require("path");
const { createCanvas, loadImage, GlobalFonts } = require("@napi-rs/canvas");

const PASTA_MODELOS = path.join(__dirname, "../midias/cards");
const PASTA_FONTES = path.join(__dirname, "../midias/assets/fonts");
try {
    GlobalFonts.registerFromPath(path.join(PASTA_FONTES, "Poppins-Bold.ttf"), "NagaSans");
    GlobalFonts.registerFromPath(path.join(PASTA_FONTES, "Poppins-Medium.ttf"), "NagaSansM");
} catch {}

const PW = 1200, PH = 600;
const COR = { neon: "#9d4dff", lilas: "#c9a2ff", texto: "#efe6ff", apagado: "#8a74b3" };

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

function cantos(ctx, x, y, w, h, cor, t = 30) {
    ctx.strokeStyle = cor; ctx.lineWidth = 5;
    for (const [cx, cy, dx, dy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) {
        ctx.beginPath(); ctx.moveTo(cx + dx * t, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * t); ctx.stroke();
    }
}

async function base(ctx) {
    const fundo = ctx.createLinearGradient(0, 0, PW, PH);
    fundo.addColorStop(0, "#0b0614"); fundo.addColorStop(1, "#1a0c2e");
    ctx.fillStyle = fundo; ctx.fillRect(0, 0, PW, PH);
    ctx.strokeStyle = "rgba(157,77,255,0.07)"; ctx.lineWidth = 1;
    for (let x = 0; x < PW; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, PH); ctx.stroke(); }
    for (let y = 0; y < PH; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(PW, y); ctx.stroke(); }
    try {
        const naga = await imagemNagatoro();
        const h = PH, w = naga.width * (h / naga.height), x = PW - w + 30;
        ctx.drawImage(naga, x, 0, w, h);
        const fade = ctx.createLinearGradient(x, 0, x + w * 0.55, 0);
        fade.addColorStop(0, "rgba(14,8,25,1)"); fade.addColorStop(1, "rgba(14,8,25,0)");
        ctx.fillStyle = fade; ctx.fillRect(x - 2, 0, w * 0.55 + 2, h);
        const baixo = ctx.createLinearGradient(0, PH - 120, 0, PH);
        baixo.addColorStop(0, "rgba(14,8,25,0)"); baixo.addColorStop(1, "rgba(14,8,25,0.85)");
        ctx.fillStyle = baixo; ctx.fillRect(x, PH - 120, w, 120);
    } catch {}
}

/**
 * @param {object} d
 *  ms, nivel {rotulo, cor, barras(0..10)}, nomeBot,
 *  linhas: [{ rotulo, valor }]  (até 6, vão no painel da direita)
 *  rodape
 */
async function criarCardPing(d = {}) {
    const canvas = createCanvas(PW, PH); const ctx = canvas.getContext("2d");
    // 🎄 Natal: fundo natalino no lugar do fundo normal
    let N = null, natal = false;
    try { N = require("../natal/natal"); natal = await N.fundoNatal(ctx, "ping", PW, PH); } catch {}
    if (!natal) await base(ctx);
    const cor = d.nivel?.cor || "#39d98a";

    // ── painel da esquerda: a velocidade ──
    const px = 50, py = 60, pw = 430, ph = 430;
    ctx.save(); ctx.shadowColor = cor; ctx.shadowBlur = 26;
    ctx.fillStyle = natal ? "rgb(14,8,25)" : "rgba(18,10,31,0.92)"; ctx.fillRect(px - (natal ? 6 : 0), py - (natal ? 6 : 0), pw + (natal ? 12 : 0), ph + (natal ? 12 : 0)); ctx.restore();
    ctx.strokeStyle = cor; ctx.lineWidth = 4; ctx.strokeRect(px, py, pw, ph);
    cantos(ctx, px - 12, py - 12, pw + 24, ph + 24, COR.lilas);

    ctx.fillStyle = COR.apagado; ctx.font = "18px NagaSans"; ctx.textAlign = "center";
    ctx.fillText("TEMPO DE RESPOSTA", px + pw / 2, py + 62);

    // número grande
    const num = String(Math.max(0, Math.round(d.ms || 0)));
    ctx.save(); ctx.shadowColor = cor; ctx.shadowBlur = 30; ctx.fillStyle = cor;
    let tam = 150; ctx.font = `${tam}px NagaSans`;
    while (ctx.measureText(num).width > pw - 120 && tam > 70) { tam -= 6; ctx.font = `${tam}px NagaSans`; }
    const wNum = ctx.measureText(num).width;
    ctx.font = "34px NagaSans"; const wMs = ctx.measureText("ms").width;
    const xNum = px + (pw - (wNum + 10 + wMs)) / 2; // número + "ms" centralizados juntos
    ctx.font = `${tam}px NagaSans`; ctx.textAlign = "left";
    ctx.fillText(num, xNum, py + 215); ctx.restore();
    ctx.fillStyle = COR.lilas; ctx.font = "34px NagaSans"; ctx.textAlign = "left";
    ctx.fillText("ms", xNum + wNum + 10, py + 215);

    // selo da classificação
    ctx.font = "20px NagaSans";
    const rot = d.nivel?.rotulo || "ONLINE";
    const ws = ctx.measureText(rot).width + 48, sx = px + (pw - ws) / 2, sy = py + 250, sh = 40;
    ctx.beginPath(); ctx.moveTo(sx + sh / 2, sy); ctx.arcTo(sx + ws, sy, sx + ws, sy + sh, sh / 2); ctx.arcTo(sx + ws, sy + sh, sx, sy + sh, sh / 2);
    ctx.arcTo(sx, sy + sh, sx, sy, sh / 2); ctx.arcTo(sx, sy, sx + ws, sy, sh / 2); ctx.closePath();
    ctx.save(); ctx.shadowColor = cor; ctx.shadowBlur = 18; ctx.fillStyle = cor; ctx.fill(); ctx.restore();
    ctx.fillStyle = "#14091f"; ctx.textAlign = "center"; ctx.fillText(rot, px + pw / 2, sy + 28);

    // barras de sinal (10 blocos, sobem da esquerda pra direita)
    const nb = 10, bw = 26, gap = 10, total = nb * bw + (nb - 1) * gap, bx0 = px + (pw - total) / 2, bBase = py + 395;
    const acesas = Math.max(1, Math.min(nb, Math.round(d.nivel?.barras ?? 10)));
    for (let i = 0; i < nb; i++) {
        const h = 16 + i * 6, x = bx0 + i * (bw + gap);
        if (i < acesas) { ctx.save(); ctx.shadowColor = cor; ctx.shadowBlur = 12; ctx.fillStyle = cor; ctx.fillRect(x, bBase - h, bw, h); ctx.restore(); }
        else { ctx.fillStyle = "rgba(157,77,255,0.18)"; ctx.fillRect(x, bBase - h, bw, h); }
    }
    ctx.textAlign = "left";

    // ── painel da direita: os dados ──
    const tx = 520, larg = 400;
    if (natal) N.vidro(ctx, tx - 16, 50, larg + 32, 482, cor); // cobre o exemplo que vem no fundo
    ctx.fillStyle = cor; ctx.beginPath(); ctx.arc(tx + 8, 72, 8, 0, Math.PI * 2); ctx.fill();
    ctx.font = "22px NagaSans"; ctx.fillText("PING DO SISTEMA", tx + 26, 80);
    ctx.fillStyle = COR.apagado; ctx.font = "18px NagaSansM";
    ctx.fillText(`${String(d.nomeBot || "NAGATORO").toUpperCase()} • ${d.data || "AO VIVO"}`, tx, 110);

    // linhas: com "pct" vira barra de carregamento (RAM, CPU, disco); sem "pct" é só texto
    const linhas = (d.linhas || []).slice(0, 5);
    let y = 128;
    for (const l of linhas) {
        const comBarra = l.pct != null;
        const h = comBarra ? 76 : 56;
        const corL = l.cor || COR.neon;
        ctx.fillStyle = "rgba(18,10,31,0.82)"; ctx.fillRect(tx, y, larg, h);
        ctx.fillStyle = corL; ctx.fillRect(tx, y, 6, h);
        ctx.fillStyle = COR.apagado; ctx.font = "14px NagaSans"; ctx.textAlign = "left";
        ctx.fillText(String(l.rotulo || "").toUpperCase(), tx + 18, y + 22);
        if (comBarra) {
            const pct = Math.max(0, Math.min(100, Number(l.pct) || 0));
            ctx.fillStyle = corL; ctx.font = "24px NagaSans"; ctx.textAlign = "right";
            ctx.fillText(`${Math.round(pct)}%`, tx + larg - 14, y + 30);
            ctx.fillStyle = COR.texto; ctx.font = "15px NagaSansM"; ctx.textAlign = "left";
            ctx.fillText(cortar(ctx, l.detalhe || "", 250), tx + 18, y + 42);
            // barra em gomos (20 gomos)
            const gx = tx + 18, gw = larg - 32, gy = y + 54, gh = 12, n = 20, gap = 3;
            const wg = (gw - gap * (n - 1)) / n, cheios = Math.round(pct / 100 * n);
            for (let i = 0; i < n; i++) {
                const x = gx + i * (wg + gap);
                if (i < cheios) { ctx.save(); ctx.shadowColor = corL; ctx.shadowBlur = 8; ctx.fillStyle = corL; ctx.fillRect(x, gy, wg, gh); ctx.restore(); }
                else { ctx.fillStyle = "rgba(157,77,255,0.16)"; ctx.fillRect(x, gy, wg, gh); }
            }
        } else {
            ctx.fillStyle = COR.texto; ctx.font = "21px NagaSansM"; ctx.textAlign = "left";
            ctx.fillText(cortar(ctx, l.valor, larg - 32), tx + 18, y + 46);
        }
        ctx.textAlign = "left";
        y += h + 8;
    }

    ctx.fillStyle = COR.apagado; ctx.font = "18px NagaSansM";
    const rod = d.rodape || "Rápida assim e você ainda reclama, senpai~";
    if (natal) { N.pilulaTexto(ctx, rod, 50, 552, 18, 470); ctx.fillStyle = COR.lilas; }
    ctx.fillText(rod, 50, natal ? 552 : 548);
    ctx.strokeStyle = "rgba(157,77,255,0.55)"; ctx.lineWidth = 3; ctx.strokeRect(8, 8, PW - 16, PH - 16);
    const out = await canvas.encode("jpeg", 88);
    if (natal) out.__natal = true;
    return out;
}

module.exports = require("../natal/natal").decorarExports({ criarCardPing });
