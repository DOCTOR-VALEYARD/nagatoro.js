/* =================================================
   🏷️ CARDS DO ALUGUEL — mesmo estilo JORNAL da Nagatoro
   📁 Arquivo: src/aluguel/aluguel-card.js

   • criarCardAluguel   → ativado / renovado / status / vencendo / vencido / sem acesso
   • criarCardGrupos    → resumo de todos os grupos (os que vencem primeiro)
   Usa a mesma base dos cards de jornal (fundo roxo, grade, Nagatoro à direita,
   foto do grupo no quadrado com cantoneiras). Se der qualquer erro, quem chamou
   manda só o texto — o comando nunca fica sem resposta.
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
const COR = { fundoSlot: "#120a1f", neon: "#9d4dff", lilas: "#c9a2ff", texto: "#efe6ff", apagado: "#8a74b3" };
const STATUS = {
    ativo:    { cor: "#39d98a", rotulo: "ATIVO" },
    vencendo: { cor: "#f5c542", rotulo: "VENCENDO" },
    vencido:  { cor: "#ff4d7d", rotulo: "VENCIDO" },
    sem:      { cor: "#8a74b3", rotulo: "SEM ALUGUEL" }
};

let _naga = null;
async function imagemNagatoro() {
    if (_naga) return _naga;
    _naga = await loadImage(fs.readFileSync(path.join(PASTA_MODELOS, "play-nagatoro.jpg")));
    return _naga;
}

const limpar = t => String(t || "").replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{20E3}]/gu, "").replace(/[^\p{L}\p{N}\p{P}\p{Zs}+&$%#=]/gu, "").replace(/\s+/g, " ").trim();

function cortar(ctx, texto, largura) {
    let t = String(texto ?? "");
    if (ctx.measureText(t).width <= largura) return t;
    while (t.length > 1 && ctx.measureText(t + "…").width > largura) t = t.slice(0, -1);
    return t + "…";
}

function cantos(ctx, x, y, w, h, t = 34) {
    ctx.strokeStyle = COR.lilas; ctx.lineWidth = 5;
    for (const [cx, cy, dx, dy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) {
        ctx.beginPath(); ctx.moveTo(cx + dx * t, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * t); ctx.stroke();
    }
}

function pilula(ctx, x, y, w, h, cor, cheia) {
    const r = h / 2;
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    if (cheia) { ctx.save(); ctx.shadowColor = cor; ctx.shadowBlur = 18; ctx.fillStyle = cor; ctx.fill(); ctx.restore(); }
    else { ctx.fillStyle = "rgba(18,10,31,0.85)"; ctx.fill(); ctx.strokeStyle = cor; ctx.lineWidth = 2; ctx.stroke(); }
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

async function fotoQuadrada(ctx, buffer, nomeGrupo, cor) {
    const S = 430, cx = 50, cy = 60;
    ctx.save(); ctx.shadowColor = cor; ctx.shadowBlur = 28;
    ctx.fillStyle = COR.fundoSlot; ctx.fillRect(cx, cy, S, S); ctx.restore();
    let img = null;
    if (buffer && buffer.length) { try { img = await loadImage(buffer); } catch { img = null; } }
    if (img) {
        const esc = Math.max(S / img.width, S / img.height), w = img.width * esc, h = img.height * esc;
        ctx.save(); ctx.beginPath(); ctx.rect(cx, cy, S, S); ctx.clip();
        ctx.drawImage(img, cx + (S - w) / 2, cy + (S - h) / 2, w, h); ctx.restore();
    } else {
        ctx.fillStyle = cor; ctx.font = "200px NagaSans"; ctx.textAlign = "center";
        ctx.fillText((limpar(nomeGrupo)[0] || "N").toUpperCase(), cx + S / 2, cy + S / 2 + 70); ctx.textAlign = "left";
    }
    ctx.strokeStyle = cor; ctx.lineWidth = 4; ctx.strokeRect(cx, cy, S, S);
    cantos(ctx, cx - 12, cy - 12, S + 24, S + 24);
}

function cabecalho(ctx, titulo, sub, cor) {
    const tx = 520;
    ctx.fillStyle = cor; ctx.beginPath(); ctx.arc(tx + 8, 102, 8, 0, Math.PI * 2); ctx.fill();
    ctx.font = "22px NagaSans"; ctx.fillText(titulo, tx + 26, 110);
    ctx.fillStyle = COR.apagado; ctx.font = "18px NagaSansM"; ctx.fillText(sub, tx, 140);
}

function moldura(ctx, rodape, N = null) {
    ctx.fillStyle = COR.apagado; ctx.font = "18px NagaSansM";
    if (N) { N.pilulaTexto(ctx, rodape, 50, 552, 18, 470); ctx.fillStyle = COR.lilas; ctx.fillText(rodape, 50, 552); }
    else ctx.fillText(rodape, 50, 548);
    ctx.strokeStyle = "rgba(157,77,255,0.55)"; ctx.lineWidth = 3; ctx.strokeRect(8, 8, PW - 16, PH - 16);
}

/**
 * @param {object} o
 *  status: "ativo" | "vencendo" | "vencido" | "sem"
 *  titulo, nomeGrupo, fotoGrupoBuffer, destaque (ex.: "30 DIAS"), legendaDestaque,
 *  pct (0..1), vence, inicio, plano, nomeBot, rodape
 */
async function criarCardAluguel(o = {}) {
    const st = STATUS[o.status] || STATUS.ativo;
    const canvas = createCanvas(PW, PH); const ctx = canvas.getContext("2d");
    let N = null, natal = false;
    try { N = require("../natal/natal"); natal = await N.fundoNatal(ctx, "aluguel", PW, PH); } catch {}
    if (!natal) await base(ctx);
    if (natal) N.vidro(ctx, 504, 72, 462, 460, st.cor); // 🎄 cobre o exemplo que vem no fundo
    await fotoQuadrada(ctx, o.fotoGrupoBuffer, o.nomeGrupo, st.cor);
    cabecalho(ctx, o.titulo || "ALUGUEL DO GRUPO", `${limpar(o.nomeBot) || "NAGATORO"} • ALUGUEL`, st.cor);

    const tx = 520, larg = 400;
    ctx.fillStyle = COR.texto; ctx.font = "34px NagaSans";
    ctx.fillText(cortar(ctx, limpar(o.nomeGrupo) || "Grupo", larg), tx, 195);

    // selo do status
    ctx.font = "16px NagaSans";
    const wSelo = ctx.measureText(st.rotulo).width + 40;
    pilula(ctx, tx, 214, wSelo, 32, st.cor, true);
    ctx.fillStyle = "#14091f"; ctx.textAlign = "center"; ctx.fillText(st.rotulo, tx + wSelo / 2, 236); ctx.textAlign = "left";

    // número grande (dias que faltam)
    ctx.save(); ctx.shadowColor = st.cor; ctx.shadowBlur = 24;
    ctx.fillStyle = st.cor; ctx.font = "64px NagaSans";
    ctx.fillText(cortar(ctx, o.destaque || "—", larg), tx, 318); ctx.restore();
    ctx.fillStyle = COR.lilas; ctx.font = "18px NagaSansM";
    ctx.fillText(cortar(ctx, o.legendaDestaque || "restantes", larg), tx, 346);

    // barra do tempo
    const by = 368, pct = Math.max(0, Math.min(1, Number(o.pct) || 0));
    ctx.fillStyle = "rgba(18,10,31,0.85)"; ctx.fillRect(tx, by, larg, 14);
    ctx.save(); ctx.shadowColor = st.cor; ctx.shadowBlur = 12; ctx.fillStyle = st.cor;
    ctx.fillRect(tx, by, Math.max(pct > 0 ? 8 : 0, larg * pct), 14); ctx.restore();
    ctx.strokeStyle = "rgba(157,77,255,0.5)"; ctx.lineWidth = 1.5; ctx.strokeRect(tx, by, larg, 14);

    // caixinhas de data
    const caixa = (y, rot, val) => {
        ctx.fillStyle = "rgba(18,10,31,0.8)"; ctx.fillRect(tx, y, larg, 52);
        ctx.fillStyle = st.cor; ctx.fillRect(tx, y, 6, 52);
        ctx.fillStyle = COR.apagado; ctx.font = "15px NagaSans"; ctx.fillText(rot, tx + 18, y + 21);
        ctx.fillStyle = COR.texto; ctx.font = "20px NagaSansM"; ctx.fillText(cortar(ctx, val || "—", larg - 32), tx + 18, y + 43);
    };
    caixa(402, "VENCE EM", o.vence);
    caixa(462, o.plano ? "PLANO" : "INÍCIO", o.plano || o.inicio);

    moldura(ctx, o.rodape || "Grupo alugado é grupo cuidado~", natal ? N : null);
    const out = await canvas.encode("jpeg", 88);
    if (natal) out.__natal = true;
    return out;
}

/**
 * Resumo de todos os grupos.
 *  itens: [{ n, nome, status, texto }]  (já na ordem que vai aparecer)
 *  totais: { total, ativos, vencendo, vencidos, sem }
 */
async function criarCardGrupos({ titulo, itens = [], totais = {}, nomeBot, rodape } = {}) {
    const canvas = createCanvas(PW, PH); const ctx = canvas.getContext("2d");
    let N = null, natal = false;
    try { N = require("../natal/natal"); natal = await N.fundoNatal(ctx, "aluguel-lista", PW, PH); } catch {}
    if (!natal) await base(ctx);
    if (natal) { N.vidro(ctx, 34, 44, 448, 456); N.vidro(ctx, 504, 56, 432, 484); } // 🎄 cobre o exemplo do fundo

    // coluna da esquerda: números
    const lx = 50;
    ctx.fillStyle = COR.neon; ctx.beginPath(); ctx.arc(lx + 8, 72, 8, 0, Math.PI * 2); ctx.fill();
    ctx.font = "22px NagaSans"; ctx.fillText(titulo || "GRUPOS ALUGADOS", lx + 26, 80);
    ctx.fillStyle = COR.apagado; ctx.font = "18px NagaSansM"; ctx.fillText(`${limpar(nomeBot) || "NAGATORO"} • ALUGUEL`, lx, 110);

    ctx.save(); ctx.shadowColor = COR.neon; ctx.shadowBlur = 26;
    ctx.fillStyle = COR.texto; ctx.font = "120px NagaSans"; ctx.fillText(String(totais.total || 0), lx, 250); ctx.restore();
    ctx.fillStyle = COR.lilas; ctx.font = "22px NagaSansM"; ctx.fillText("grupos no total", lx, 285);

    const bloco = (x, y, cor, num, rot) => {
        ctx.fillStyle = "rgba(18,10,31,0.85)"; ctx.fillRect(x, y, 200, 74);
        ctx.fillStyle = cor; ctx.fillRect(x, y, 6, 74);
        ctx.fillStyle = cor; ctx.font = "34px NagaSans"; ctx.fillText(String(num || 0), x + 20, y + 42);
        ctx.fillStyle = COR.apagado; ctx.font = "15px NagaSans"; ctx.fillText(rot, x + 20, y + 63);
    };
    bloco(lx, 318, STATUS.ativo.cor, totais.ativos, "ATIVOS");
    bloco(lx + 215, 318, STATUS.vencendo.cor, totais.vencendo, "VENCENDO");
    bloco(lx, 406, STATUS.vencido.cor, totais.vencidos, "VENCIDOS");
    bloco(lx + 215, 406, STATUS.sem.cor, totais.sem, "SEM ALUGUEL");

    // coluna da direita: os que vencem primeiro
    const tx = 520, larg = 400;
    ctx.fillStyle = COR.lilas; ctx.font = "16px NagaSans"; ctx.fillText("VENCEM PRIMEIRO", tx, 80);
    const lista = itens.slice(0, 7);
    if (!lista.length) { ctx.fillStyle = COR.lilas; ctx.font = "24px NagaSansM"; ctx.fillText("Nenhum grupo ainda.", tx, 140); }
    lista.forEach((it, i) => {
        const y = 96 + i * 62;
        const cor = (STATUS[it.status] || STATUS.ativo).cor;
        ctx.fillStyle = "rgba(18,10,31,0.82)"; ctx.fillRect(tx, y, larg, 52);
        ctx.fillStyle = cor; ctx.fillRect(tx, y, 6, 52);
        ctx.fillStyle = COR.apagado; ctx.font = "16px NagaSans"; ctx.fillText(String(it.n), tx + 18, y + 32);
        ctx.fillStyle = COR.texto; ctx.font = "19px NagaSans";
        ctx.fillText(cortar(ctx, limpar(it.nome) || "Grupo", 215), tx + 54, y + 32);
        ctx.fillStyle = cor; ctx.font = "17px NagaSansM"; ctx.textAlign = "right";
        ctx.fillText(cortar(ctx, it.texto || "", 120), tx + larg - 14, y + 32); ctx.textAlign = "left";
    });
    if (itens.length > lista.length) {
        ctx.fillStyle = COR.apagado; ctx.font = "16px NagaSansM";
        ctx.fillText(`+ ${itens.length - lista.length} grupo(s) na lista abaixo`, tx, 96 + lista.length * 62 + 22);
    }

    moldura(ctx, rodape || "Eu anoto o prazo de todo mundo~", natal ? N : null);
    const out = await canvas.encode("jpeg", 88);
    if (natal) out.__natal = true;
    return out;
}

module.exports = require("../natal/natal").decorarExports({ criarCardAluguel, criarCardGrupos });
