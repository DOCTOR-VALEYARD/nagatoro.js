/* =================================================
   ⏱️ NAGATORO — MENU COM VELOCÍMETRO DE VERDADE
   📁 Arquivo: src/menu-velocimetro/menu-velocimetro.js

   A arte do menu fica pronta em src/midias/imagens/menu-velocimetro.jpg
   (sem o ponteiro). Na hora de mandar o menu, o bot só desenha:
     • o ponteiro no velocímetro "TEMPO DE RESPOSTA"
     • o tempo (ex.: 0,42 s) e a velocidade (RÁPIDA / NORMAL / LENTA)

   O tempo é contado desde que a pessoa mandou a mensagem até o menu
   ficar pronto pra sair. Se a arte não existir, devolve null e o menu
   continua usando a foto normal (nada quebra).
================================================= */

const fs = require("fs");
const path = require("path");
const { createCanvas, loadImage, GlobalFonts } = require("@napi-rs/canvas");

const ARTE = path.join(__dirname, "../midias/imagens/menu-velocimetro.jpg");
const FONTES = path.join(__dirname, "../midias/assets/fonts");

try {
    GlobalFonts.registerFromPath(path.join(FONTES, "Poppins-Bold.ttf"), "NagaSans");
    GlobalFonts.registerFromPath(path.join(FONTES, "Poppins-Medium.ttf"), "NagaSansM");
} catch {}

// 📐 posição do velocímetro dentro da arte (1200x1200)
const G = { x: 600, y: 1098, r: 86, max: 3 };
const COR = { neon: "#9d4dff", lilas: "#c9a2ff", branco: "#efe6ff" };

let _base = null;
async function base() {
    if (_base) return _base;
    if (!fs.existsSync(ARTE)) return null;
    _base = await loadImage(fs.readFileSync(ARTE));
    return _base;
}

// ⏱️ quanto tempo passou desde que a mensagem foi enviada (em segundos)
function tempoDesde(msg, inicioLocal) {
    const agora = Date.now();
    let ts = msg?.messageTimestamp;
    if (ts && typeof ts === "object" && typeof ts.toNumber === "function") ts = ts.toNumber();
    ts = Number(ts) || 0;
    const local = (agora - (inicioLocal || agora)) / 1000;
    if (!ts) return Math.max(local, 0.05);
    // o WhatsApp manda a hora em segundos inteiros; +0,5s = meio do segundo
    const desdeEnvio = (agora - (ts * 1000 + 500)) / 1000;
    if (!Number.isFinite(desdeEnvio) || desdeEnvio < 0 || desdeEnvio > 120) return Math.max(local, 0.05);
    return Math.max(desdeEnvio, local, 0.05);
}

async function gerarMenuVelocimetro(msg, inicioLocal) {
    const img = await base();
    if (!img) return null;
    const seg = tempoDesde(msg, inicioLocal);

    const canvas = createCanvas(img.width, img.height);
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0);

    const p = Math.min(Math.max(seg / G.max, 0), 1);
    const ang = Math.PI + Math.PI * p;
    const tam = G.r - 20;
    const px = G.x + Math.cos(ang) * tam, py = G.y + Math.sin(ang) * tam;

    // ponteiro com brilho
    ctx.save();
    ctx.lineCap = "round";
    ctx.shadowColor = "rgba(239,230,255,0.9)"; ctx.shadowBlur = 14;
    ctx.strokeStyle = COR.branco; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(G.x, G.y); ctx.lineTo(px, py); ctx.stroke();
    ctx.restore();
    // pino do meio
    ctx.fillStyle = COR.neon; ctx.strokeStyle = COR.branco; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(G.x, G.y, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // tempo + velocidade
    const valor = (seg >= 10 ? "9,99+" : seg.toFixed(2).replace(".", ",")) + " s";
    const nivel = seg < 1 ? "RÁPIDA" : seg < 2 ? "NORMAL" : "LENTA";
    ctx.textAlign = "center"; ctx.textBaseline = "top";
    ctx.fillStyle = COR.branco; ctx.font = "italic 32px NagaSans";
    ctx.fillText(valor, G.x, G.y + 12);
    ctx.fillStyle = COR.lilas; ctx.font = "15px NagaSansM";
    ctx.fillText(`VELOCIDADE: ${nivel}`, G.x, G.y + 52);

    return canvas.encode("jpeg", 90);
}

module.exports = { gerarMenuVelocimetro };
