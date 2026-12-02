/* =================================================
   🚪 CARDS DE ENTRADA E SAÍDA — no mesmo estilo do "NA PORTA."
   📁 Arquivo: src/cards-nagatoro/cards-entrada-saida.js
   Card deitado 1200x720: foto no quadrado à esquerda, título gigante,
   painel de sistema no meio e a Nagatoro grande e nítida à direita.
================================================= */
const fs = require("fs");
const path = require("path");
const { createCanvas, loadImage, GlobalFonts } = require("@napi-rs/canvas");

const PASTA_MODELOS = path.join(__dirname, "../midias/cards");
const PASTA_FONTES = path.join(__dirname, "../midias/assets/fonts");
try {
    GlobalFonts.registerFromPath(path.join(PASTA_FONTES, "Poppins-Bold.ttf"), "PortaBold");
    GlobalFonts.registerFromPath(path.join(PASTA_FONTES, "Poppins-Medium.ttf"), "PortaMed");
} catch {}

const W = 1200, H = 720;
const COR = { roxo: "#9d4dff", lilas: "#b98cff", claro: "#efe6ff", apagado: "#8a74b3", fundo: "#0b0614", verde: "#3ddc84" };

let _naga = null;
async function nagatoro() {
    if (_naga) return _naga;
    _naga = await loadImage(fs.readFileSync(path.join(PASTA_MODELOS, "play-nagatoro.jpg")));
    return _naga;
}

const limpar = t => String(t || "").replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{20E3}]/gu, "").replace(/[^\p{Script=Latin}\p{N}\p{P}\p{Zs}+&$%#=]/gu, "").replace(/\s+/g, " ").trim();
function cortar(ctx, t, larg) {
    t = String(t ?? "");
    if (ctx.measureText(t).width <= larg) return t;
    while (t.length > 1 && ctx.measureText(t + "…").width > larg) t = t.slice(0, -1);
    return t + "…";
}
function espacado(ctx, txt, x, y, esp) {
    let cx = x;
    for (const ch of String(txt)) { ctx.fillText(ch, cx, y); cx += ctx.measureText(ch).width + esp; }
    return cx - x;
}

async function fundo(ctx) {
    ctx.fillStyle = COR.fundo; ctx.fillRect(0, 0, W, H);
    const g = ctx.createRadialGradient(330, 400, 40, 330, 400, 520);
    g.addColorStop(0, "rgba(120,60,220,0.28)"); g.addColorStop(1, "rgba(11,6,20,0)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "rgba(157,77,255,0.07)"; ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 30) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += 30) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

    // a Nagatoro grande e nítida à direita (igual o "NA PORTA.")
    try {
        const n = await nagatoro();
        const h = H, w = n.width * (h / n.height), x = W - w + 10;
        ctx.drawImage(n, x, 0, w, h);
        const fade = ctx.createLinearGradient(x, 0, x + w * 0.45, 0);
        fade.addColorStop(0, "rgba(11,6,20,1)"); fade.addColorStop(1, "rgba(11,6,20,0)");
        ctx.fillStyle = fade; ctx.fillRect(x - 2, 0, w * 0.45 + 2, h);
        const topo = ctx.createLinearGradient(0, 0, 0, 140);
        topo.addColorStop(0, "rgba(11,6,20,0.85)"); topo.addColorStop(1, "rgba(11,6,20,0)");
        ctx.fillStyle = topo; ctx.fillRect(x, 0, w, 140);
    } catch {}

    // anel de HUD atrás da foto
    ctx.save(); ctx.strokeStyle = "rgba(157,77,255,0.22)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(240, 400, 300, 0, Math.PI * 2); ctx.stroke();
    for (let a = 0; a < 360; a += 6) {
        const r = a % 30 === 0 ? 18 : 8, rad = a * Math.PI / 180;
        ctx.beginPath(); ctx.moveTo(240 + Math.cos(rad) * 300, 400 + Math.sin(rad) * 300);
        ctx.lineTo(240 + Math.cos(rad) * (300 - r), 400 + Math.sin(rad) * (300 - r)); ctx.stroke();
    }
    ctx.restore();
    // cruzinhas
    ctx.strokeStyle = "rgba(239,230,255,0.8)"; ctx.lineWidth = 2;
    for (const [x, y] of [[690, 206], [1170, 120], [720, 470], [1150, 300]]) {
        ctx.beginPath(); ctx.moveTo(x - 7, y); ctx.lineTo(x + 7, y); ctx.moveTo(x, y - 7); ctx.lineTo(x, y + 7); ctx.stroke();
    }
}

async function fotoQuadrada(ctx, buffer) {
    const x = 59, y = 219, s = 360;
    ctx.save(); ctx.shadowColor = COR.roxo; ctx.shadowBlur = 34;
    ctx.fillStyle = "#130a22"; ctx.fillRect(x, y, s, s); ctx.restore();
    let img = null;
    if (buffer && buffer.length) { try { img = await loadImage(buffer); } catch { img = null; } }
    if (img) {
        const esc = Math.max(s / img.width, s / img.height), w = img.width * esc, h = img.height * esc;
        ctx.save(); ctx.beginPath(); ctx.rect(x, y, s, s); ctx.clip();
        ctx.drawImage(img, x + (s - w) / 2, y + (s - h) / 2, w, h); ctx.restore();
    }
    ctx.strokeStyle = COR.roxo; ctx.lineWidth = 4; ctx.strokeRect(x, y, s, s);
    // cantoneiras
    ctx.strokeStyle = COR.lilas; ctx.lineWidth = 5;
    const e = 14, t = 36, X = x - e, Y = y - e, S = s + e * 2;
    for (const [cx, cy, dx, dy] of [[X, Y, 1, 1], [X + S, Y, -1, 1], [X, Y + S, 1, -1], [X + S, Y + S, -1, -1]]) {
        ctx.beginPath(); ctx.moveTo(cx + dx * t, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * t); ctx.stroke();
    }
}

function cabecalho(ctx, sub) {
    ctx.fillStyle = COR.claro; ctx.font = "19px PortaMed";
    espacado(ctx, "BOT ONLINE", 32, 44, 1.5);
    ctx.fillStyle = COR.verde; ctx.beginPath(); ctx.arc(170, 38, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = COR.roxo; ctx.fillRect(32, 56, 22, 6); ctx.fillRect(58, 56, 12, 6); ctx.fillRect(74, 56, 12, 6);
    ctx.fillStyle = COR.roxo; ctx.font = "26px PortaBold"; ctx.fillText("NAGATORO", 32, 106);
    ctx.fillStyle = COR.apagado; ctx.font = "17px PortaMed"; espacado(ctx, `// ${sub}`, 196, 104, 1);
    ctx.fillStyle = COR.claro; ctx.font = "19px PortaMed"; ctx.textAlign = "right";
    ctx.fillText("DVCL SYSTEM", W - 40, 50); ctx.textAlign = "left";
}

function titulo(ctx, texto) {
    const x = 500, y = 128;
    ctx.save();
    ctx.font = "108px PortaBold";
    ctx.translate(x, y); ctx.transform(1, 0, -0.18, 1, 0, 0); // itálico
    let tam = 108; while (ctx.measureText(texto).width > 560 && tam > 70) { tam -= 4; ctx.font = `${tam}px PortaBold`; }
    ctx.fillStyle = "#5b2bb5"; ctx.fillText(texto, 6, 6);
    ctx.fillStyle = "#f3ecff"; ctx.shadowColor = "rgba(157,77,255,0.7)"; ctx.shadowBlur = 18; ctx.fillText(texto, 0, 0);
    ctx.restore();
    // régua
    ctx.strokeStyle = COR.roxo; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(505, 150); ctx.lineTo(930, 150); ctx.stroke();
    for (let i = 0; i <= 26; i++) { const h = i % 5 === 0 ? 12 : 7; ctx.beginPath(); ctx.moveTo(505 + i * 16.3, 150); ctx.lineTo(505 + i * 16.3, 150 - h); ctx.stroke(); }
}

function painel(ctx, { linha, rotuloBarra, cheias, codigo }) {
    ctx.fillStyle = COR.claro; ctx.font = "14px PortaMed"; espacado(ctx, cortar(ctx, linha, 420), 505, 176, 1);
    // radar
    const cx = 565, cy = 268, r = 56;
    ctx.strokeStyle = COR.roxo; ctx.lineWidth = 2;
    for (const rr of [r, r * 0.62, r * 0.28]) { ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(cx - r - 8, cy); ctx.lineTo(cx + r + 8, cy); ctx.moveTo(cx, cy - r - 8); ctx.lineTo(cx, cy + r + 8); ctx.stroke();
    ctx.fillStyle = "rgba(157,77,255,0.65)"; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, r, -Math.PI / 2.4, -Math.PI / 12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = COR.verde; ctx.beginPath(); ctx.arc(cx + 24, cy - 22, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = COR.claro; ctx.font = "13px PortaMed"; ctx.textAlign = "center"; ctx.fillText("SCAN", cx, cy + r + 30); ctx.textAlign = "left";
    // barrinhas
    ctx.fillStyle = COR.claro; ctx.font = "13px PortaMed"; ctx.fillText(rotuloBarra, 505, 382);
    for (let i = 0; i < 8; i++) {
        if (i < cheias) { ctx.fillStyle = COR.roxo; ctx.fillRect(505 + i * 17, 392, 13, 13); }
        else { ctx.strokeStyle = COR.roxo; ctx.lineWidth = 1.5; ctx.strokeRect(505.5 + i * 17, 392.5, 12, 12); }
    }
    // código de barras
    let x = 505; const seed = [...String(codigo)].reduce((a, c) => a + c.charCodeAt(0), 7);
    for (let i = 0; x < 640; i++) { const w = 1 + ((seed * (i + 3)) % 4); ctx.fillStyle = COR.lilas; ctx.fillRect(x, 430, w, 42); x += w + 2 + ((seed + i) % 3); }
    ctx.fillStyle = COR.claro; ctx.font = "13px PortaMed"; ctx.fillText(`ID-${codigo} • DVCL`, 505, 494);
}

function caixaFrase(ctx, l1, l2) {
    const x = 640, y = 530, w = 525, h = 116;
    ctx.fillStyle = "rgba(14,8,26,0.9)"; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = COR.roxo; ctx.lineWidth = 2.5; ctx.strokeRect(x, y, w, h);
    ctx.save(); ctx.translate(x + 26, y + 50); ctx.transform(1, 0, -0.15, 1, 0, 0);
    ctx.fillStyle = "#ffffff"; ctx.font = "29px PortaBold"; ctx.fillText(cortar(ctx, l1, 470), 0, 0);
    ctx.fillStyle = COR.lilas; ctx.fillText(cortar(ctx, l2, 470), 0, 42); ctx.restore();
    ctx.strokeStyle = COR.apagado; ctx.lineWidth = 1.5; ctx.font = "18px PortaMed"; ctx.fillStyle = COR.apagado; ctx.fillText("♡", x + w - 32, y + h - 16);
}

function rodapeStatus(ctx, linhas) {
    ctx.font = "17px PortaMed";
    linhas.forEach((l, i) => { ctx.fillStyle = COR.claro; espacado(ctx, `> ${l}`, 59, 628 + i * 30, 1); });
}

function rotuloFoto(ctx, txt) {
    ctx.fillStyle = COR.lilas; ctx.font = "19px PortaMed"; espacado(ctx, `[ ${txt} ]`, 59, 196, 1.5);
}

// 🎄 versão de Natal: o modelo natalino já vem com tudo desenhado; só entra a foto e o nome do grupo
async function desenharNatal(nomeModelo, { linhaPainel, fotoBuffer }) {
    let N; try { N = require("../natal/natal"); } catch { return null; }
    const canvas = createCanvas(W, H); const ctx = canvas.getContext("2d");
    if (!(await N.fundoNatal(ctx, nomeModelo, W, H))) return null;
    // foto dentro do quadro que já vem desenhado
    const x = 62, y = 222, s = 354;
    let img = null;
    if (fotoBuffer && fotoBuffer.length) { try { img = await loadImage(fotoBuffer); } catch { img = null; } }
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, s, s); ctx.clip();
    ctx.fillStyle = "#130a22"; ctx.fillRect(x, y, s, s);
    if (img) { const esc = Math.max(s / img.width, s / img.height), w = img.width * esc, h = img.height * esc; ctx.drawImage(img, x + (s - w) / 2, y + (s - h) / 2, w, h); }
    else { ctx.fillStyle = COR.lilas; ctx.font = "180px PortaBold"; ctx.textAlign = "center"; ctx.fillText("?", x + s / 2, y + s / 2 + 62); ctx.textAlign = "left"; }
    ctx.restore();
    // nome do grupo / membros de verdade por cima do texto de exemplo
    ctx.font = "15px PortaMed";
    const linha = cortar(ctx, linhaPainel, 400);
    N.pilulaTexto(ctx, linha, 506, 176, 15, 290);
    ctx.fillStyle = COR.claro; ctx.fillText(linha, 506, 176);
    const buf = await canvas.encode("jpeg", 90);
    buf.__natal = true;
    return buf;
}

async function desenhar({ titulo: tit, sub, rotulo, linhaPainel, rotuloBarra, cheias, frase, status, fotoBuffer, codigo, natal }) {
    if (natal) { const b = await desenharNatal(natal, { linhaPainel, fotoBuffer }); if (b) return b; }
    const canvas = createCanvas(W, H); const ctx = canvas.getContext("2d");
    await fundo(ctx);
    cabecalho(ctx, sub);
    rotuloFoto(ctx, rotulo);
    await fotoQuadrada(ctx, fotoBuffer);
    titulo(ctx, tit);
    painel(ctx, { linha: linhaPainel, rotuloBarra, cheias, codigo });
    caixaFrase(ctx, frase[0], frase[1]);
    rodapeStatus(ctx, status);
    ctx.strokeStyle = "rgba(157,77,255,0.35)"; ctx.lineWidth = 2; ctx.strokeRect(6, 6, W - 12, H - 12);
    return canvas.encode("jpeg", 90);
}

const sorteia = l => l[Math.floor(Math.random() * l.length)];
const codigoDe = n => String(n || "").replace(/\D/g, "").slice(-4).padStart(4, "0");

async function criarCardEntradaPorta({ fotoBuffer, fotoCardBuffer, nomeUsuario, nomeGrupo, totalMembros } = {}) {
    return desenhar({
        titulo: "ENTROU.", sub: "NOVATO NO RADAR", rotulo: "ALVO DETECTADO",
        linhaPainel: `// ${limpar(nomeGrupo).toUpperCase() || "GRUPO"}${totalMembros ? `  •  Nº ${totalMembros}` : ""}`,
        rotuloBarra: "PACIÊNCIA DELA", cheias: 2,
        frase: sorteia([["Chegou achando que ia", "ser fácil? Tá fofo."], ["Novato(a) na área?", "Vou pegar leve… ou não."], ["Entrou sem bater?", "Seja bem-vindo(a), senpai."]]),
        status: ["STATUS: NOVATO(A)", "PACIÊNCIA DELA: ZERO", `CHANCE DE SOBREVIVER: ${10 + Math.floor(Math.random() * 30)}%`],
        fotoBuffer: fotoCardBuffer || fotoBuffer, codigo: codigoDe(nomeUsuario), natal: "entrada-porta"
    });
}

async function criarCardSaidaPorta({ fotoBuffer, nomeUsuario, nomeGrupo, totalMembros } = {}) {
    return desenhar({
        titulo: "FUGIU.", sub: "ALVO PERDIDO", rotulo: "FUGA REGISTRADA",
        linhaPainel: `// ${limpar(nomeGrupo).toUpperCase() || "GRUPO"}${totalMembros ? `  •  RESTAM ${totalMembros}` : ""}`,
        rotuloBarra: "SAUDADE", cheias: 0,
        frase: sorteia([["Saiu correndo?", "Já vai tarde, senpai."], ["Não aguentou o grupo?", "Fraquinho(a)~"], ["Foi embora sem tchau?", "Nem vou sentir falta."]]),
        status: ["CORAGEM: NÃO ENCONTRADA", "SAUDADE: 0%", "MOTIVO: NÃO AGUENTOU"],
        fotoBuffer, codigo: codigoDe(nomeUsuario), natal: "saida-porta"
    });
}

module.exports = { criarCardEntradaPorta, criarCardSaidaPorta };
