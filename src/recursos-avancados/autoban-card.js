/* =================================================
   🛡️ CARD DO AUTOBAN — estilo JORNAL da Nagatoro
   📁 Arquivo: src/recursos-avancados/autoban-card.js
   Foto do intruso no quadrado com faixa "REMOVIDO", número,
   país pelo DDI, grupo e horário. Tema vermelho de alerta.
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
const COR = { alerta: "#ff4d7d", neon: "#9d4dff", lilas: "#c9a2ff", texto: "#efe6ff", apagado: "#8a74b3", slot: "#120a1f" };

// DDI → país (os mais comuns de número fake). O resto aparece como "Exterior".
const DDI = [
    ["1", "EUA / Canadá"], ["7", "Rússia"], ["20", "Egito"], ["27", "África do Sul"], ["30", "Grécia"], ["31", "Holanda"], ["32", "Bélgica"],
    ["33", "França"], ["34", "Espanha"], ["39", "Itália"], ["40", "Romênia"], ["44", "Reino Unido"], ["49", "Alemanha"], ["51", "Peru"],
    ["52", "México"], ["53", "Cuba"], ["54", "Argentina"], ["56", "Chile"], ["57", "Colômbia"], ["58", "Venezuela"], ["60", "Malásia"],
    ["62", "Indonésia"], ["63", "Filipinas"], ["64", "Nova Zelândia"], ["65", "Singapura"], ["66", "Tailândia"], ["81", "Japão"],
    ["82", "Coreia do Sul"], ["84", "Vietnã"], ["86", "China"], ["90", "Turquia"], ["91", "Índia"], ["92", "Paquistão"], ["93", "Afeganistão"],
    ["94", "Sri Lanka"], ["95", "Mianmar"], ["98", "Irã"], ["212", "Marrocos"], ["213", "Argélia"], ["216", "Tunísia"], ["218", "Líbia"],
    ["220", "Gâmbia"], ["221", "Senegal"], ["223", "Mali"], ["225", "Costa do Marfim"], ["226", "Burkina Faso"], ["227", "Níger"],
    ["228", "Togo"], ["229", "Benin"], ["231", "Libéria"], ["232", "Serra Leoa"], ["233", "Gana"], ["234", "Nigéria"], ["237", "Camarões"],
    ["238", "Cabo Verde"], ["244", "Angola"], ["245", "Guiné-Bissau"], ["249", "Sudão"], ["250", "Ruanda"], ["251", "Etiópia"], ["254", "Quênia"],
    ["255", "Tanzânia"], ["256", "Uganda"], ["258", "Moçambique"], ["260", "Zâmbia"], ["263", "Zimbábue"], ["351", "Portugal"], ["352", "Luxemburgo"],
    ["353", "Irlanda"], ["380", "Ucrânia"], ["591", "Bolívia"], ["593", "Equador"], ["595", "Paraguai"], ["598", "Uruguai"], ["880", "Bangladesh"],
    ["964", "Iraque"], ["966", "Arábia Saudita"], ["967", "Iêmen"], ["971", "Emirados Árabes"], ["972", "Israel"], ["977", "Nepal"]
].sort((a, b) => b[0].length - a[0].length);

function paisDoNumero(numero) {
    const n = String(numero || "").replace(/\D/g, "");
    for (const [ddi, nome] of DDI) if (n.startsWith(ddi)) return { ddi, nome };
    return { ddi: n.slice(0, 3), nome: "Exterior" };
}

// +63 955 874 2175 (DDI separado e o resto em blocos)
function formatarNumero(numero) {
    const n = String(numero || "").replace(/\D/g, "");
    const { ddi } = paisDoNumero(n);
    const resto = n.slice(ddi.length);
    const blocos = resto.length > 7 ? [resto.slice(0, 3), resto.slice(3, 6), resto.slice(6)] : [resto.slice(0, 3), resto.slice(3)];
    return `+${ddi} ${blocos.filter(Boolean).join(" ")}`;
}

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
function cantos(ctx, x, y, w, h, cor, t = 34) {
    ctx.strokeStyle = cor; ctx.lineWidth = 5;
    for (const [cx, cy, dx, dy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) {
        ctx.beginPath(); ctx.moveTo(cx + dx * t, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * t); ctx.stroke();
    }
}

async function base(ctx) {
    const fundo = ctx.createLinearGradient(0, 0, PW, PH);
    fundo.addColorStop(0, "#0b0614"); fundo.addColorStop(1, "#1f0a1e");
    ctx.fillStyle = fundo; ctx.fillRect(0, 0, PW, PH);
    ctx.strokeStyle = "rgba(255,77,125,0.06)"; ctx.lineWidth = 1;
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
 * @param {object} d  fotoBuffer, numero, nome, nomeGrupo, horario, nomeBot, frase
 */
async function criarCardAutoban(d = {}) {
    const canvas = createCanvas(PW, PH); const ctx = canvas.getContext("2d");
    let N = null, natal = false;
    try { N = require("../natal/natal"); natal = await N.fundoNatal(ctx, "autoban", PW, PH); } catch {}
    if (!natal) await base(ctx);
    if (natal) N.vidro(ctx, 504, 72, 462, 460, COR.alerta); // 🎄 cobre o exemplo que vem no fundo

    // ── foto do intruso ──
    const S = 430, cx = 50, cy = 60;
    ctx.save(); ctx.shadowColor = COR.alerta; ctx.shadowBlur = 30;
    ctx.fillStyle = COR.slot; ctx.fillRect(cx, cy, S, S); ctx.restore();
    let img = null;
    if (d.fotoBuffer && d.fotoBuffer.length) { try { img = await loadImage(d.fotoBuffer); } catch { img = null; } }
    if (img) {
        const esc = Math.max(S / img.width, S / img.height), w = img.width * esc, h = img.height * esc;
        ctx.save(); ctx.beginPath(); ctx.rect(cx, cy, S, S); ctx.clip();
        ctx.drawImage(img, cx + (S - w) / 2, cy + (S - h) / 2, w, h);
        // leve tom vermelho por cima, cara de "ficha policial"
        ctx.fillStyle = "rgba(255,40,90,0.14)"; ctx.fillRect(cx, cy, S, S);
        ctx.restore();
    } else {
        ctx.fillStyle = COR.alerta; ctx.font = "220px NagaSans"; ctx.textAlign = "center";
        ctx.fillText("?", cx + S / 2, cy + S / 2 + 78);
        ctx.fillStyle = COR.apagado; ctx.font = "19px NagaSansM";
        ctx.fillText("Sem foto. Nem coragem de mostrar a cara~", cx + S / 2, cy + S - 30, S - 30);
        ctx.textAlign = "left";
    }
    // faixa diagonal REMOVIDO
    ctx.save();
    ctx.beginPath(); ctx.rect(cx, cy, S, S); ctx.clip();
    ctx.translate(cx + S / 2, cy + S / 2); ctx.rotate(-Math.PI / 9);
    ctx.fillStyle = "rgba(255,77,125,0.92)"; ctx.fillRect(-S, -34, S * 2, 68);
    ctx.fillStyle = "#14091f"; ctx.font = "40px NagaSans"; ctx.textAlign = "center";
    ctx.fillText("R E M O V I D O", 0, 14);
    ctx.restore();
    ctx.strokeStyle = COR.alerta; ctx.lineWidth = 4; ctx.strokeRect(cx, cy, S, S);
    cantos(ctx, cx - 12, cy - 12, S + 24, S + 24, COR.lilas);

    // ── painel ──
    const tx = 520, larg = 400;
    ctx.fillStyle = COR.alerta; ctx.beginPath(); ctx.arc(tx + 8, 102, 8, 0, Math.PI * 2); ctx.fill();
    ctx.font = "22px NagaSans"; ctx.fillText("INTRUSO EXPULSO", tx + 26, 110);
    ctx.fillStyle = COR.apagado; ctx.font = "18px NagaSansM";
    ctx.fillText(`${limpar(d.nomeBot) || "NAGATORO"} • AUTOBAN`, tx, 140);

    const pais = paisDoNumero(d.numero);
    ctx.save(); ctx.shadowColor = COR.alerta; ctx.shadowBlur = 22;
    ctx.fillStyle = COR.alerta; let tam = 44; ctx.font = `${tam}px NagaSans`;
    const numFmt = formatarNumero(d.numero);
    while (ctx.measureText(numFmt).width > larg && tam > 26) { tam -= 2; ctx.font = `${tam}px NagaSans`; }
    ctx.fillText(numFmt, tx, 200); ctx.restore();

    // selo do país
    ctx.font = "17px NagaSans";
    const rot = `FORA DO BRASIL • ${pais.nome.toUpperCase()}`;
    const ws = Math.min(larg, ctx.measureText(rot).width + 40), sy = 218, sh = 34;
    ctx.beginPath(); ctx.moveTo(tx + sh / 2, sy); ctx.arcTo(tx + ws, sy, tx + ws, sy + sh, sh / 2); ctx.arcTo(tx + ws, sy + sh, tx, sy + sh, sh / 2);
    ctx.arcTo(tx, sy + sh, tx, sy, sh / 2); ctx.arcTo(tx, sy, tx + ws, sy, sh / 2); ctx.closePath();
    ctx.save(); ctx.shadowColor = COR.alerta; ctx.shadowBlur = 16; ctx.fillStyle = COR.alerta; ctx.fill(); ctx.restore();
    ctx.fillStyle = "#14091f"; ctx.textAlign = "center"; ctx.fillText(cortar(ctx, rot, ws - 24), tx + ws / 2, sy + 23); ctx.textAlign = "left";

    const caixa = (y, r, v) => {
        ctx.fillStyle = "rgba(18,10,31,0.82)"; ctx.fillRect(tx, y, larg, 56);
        ctx.fillStyle = COR.alerta; ctx.fillRect(tx, y, 6, 56);
        ctx.fillStyle = COR.apagado; ctx.font = "14px NagaSans"; ctx.fillText(r, tx + 18, y + 22);
        ctx.fillStyle = COR.texto; ctx.font = "20px NagaSansM"; ctx.fillText(cortar(ctx, v || "—", larg - 32), tx + 18, y + 45);
    };
    caixa(274, "QUEM TENTOU", limpar(d.nome) || "Sem nome (nem isso tinha)");
    caixa(338, "GRUPO", limpar(d.nomeGrupo) || "Grupo");
    caixa(402, "QUANDO", d.horario || "agora");
    caixa(466, "MOTIVO", "Número de fora do Brasil (+55)");

    ctx.fillStyle = COR.apagado; ctx.font = "18px NagaSansM";
    const fr = d.frase || "Achou que ia entrar fácil? Fofo~";
    if (natal) { N.pilulaTexto(ctx, fr, 50, 552, 18, 470); ctx.fillStyle = COR.lilas; ctx.fillText(fr, 50, 552); }
    else ctx.fillText(fr, 50, 548);
    ctx.strokeStyle = "rgba(255,77,125,0.5)"; ctx.lineWidth = 3; ctx.strokeRect(8, 8, PW - 16, PH - 16);
    const out = await canvas.encode("jpeg", 88);
    if (natal) out.__natal = true;
    return out;
}

module.exports = require("../natal/natal").decorarExports({ criarCardAutoban, paisDoNumero, formatarNumero });
