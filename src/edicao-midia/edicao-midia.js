/* =================================================
   🎞️ NAGATORO — EDIÇÃO DE MÍDIA (figurinha renomeada + efeitos de vídeo)
   📁 Arquivo: src/edicao-midia/edicao-midia.js

   Marque uma FIGURINHA:
   <prefixo>rename pacote | autor   → troca o nome do pacote e o autor
   <prefixo>take                    → coloca o SEU nome como autor

   Marque (ou mande junto) um VÍDEO:
   <prefixo>videolento     → câmera lenta (metade da velocidade)
   <prefixo>videorapido    → acelerado (2x)
   <prefixo>videoreverso   → de trás pra frente (até 60 segundos)

   Usa o ffmpeg que o bot já tem (o mesmo dos efeitos de voz).
================================================= */

const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { execFile } = require("child_process");
const config = require("../../config");
const U = require("../comandos-base/comandos-base");
const { pegarMidia } = require("../midia-recente/midia-recente");
const { adicionarMetadados } = require("../figurinha-meta/figurinha-meta");

// ─────────── FIGURINHA: RENOMEAR ───────────
async function cmdRename(sock, msg, command, args) {
    const from = msg.key.remoteJid;
    let midia;
    try { midia = await pegarMidia(sock, msg); }
    catch { return U.responder(sock, msg, "❌ Não consegui baixar essa figurinha. Manda ela de novo e marca."); }
    if (!midia || midia.tipo !== "sticker") {
        return U.responder(sock, msg, `🎴 Marca uma *figurinha* e manda:\n*${config.PREFIX}rename pacote | autor*\nou *${config.PREFIX}take* pra pôr seu nome.`);
    }
    let pacote, autor;
    if (command === "take") {
        pacote = (args || []).join(" ").trim() || `🎴 ${config.BOT_NAME}`;
        autor = msg.pushName || U.num(U.autorDe(msg));
    } else {
        const texto = (args || []).join(" ");
        if (!texto.trim()) return U.responder(sock, msg, `🎴 Fala o nome: *${config.PREFIX}rename pacote | autor*`);
        [pacote, autor = ""] = texto.split(/[|/]/).map(s => s.trim());
    }
    const nova = adicionarMetadados(midia.buffer, { packname: pacote.slice(0, 120), author: String(autor).slice(0, 120) });
    return sock.sendMessage(from, { sticker: nova }, { quoted: msg });
}

// ─────────── VÍDEO: EFEITOS ───────────
const EFEITOS = {
    videolento: { nome: "CÂMERA LENTA", v: "setpts=2.0*PTS", a: "atempo=0.5", max: 60 },
    videorapido: { nome: "ACELERADO 2x", v: "setpts=0.5*PTS", a: "atempo=2.0", max: 180 },
    videoreverso: { nome: "REVERSO", v: "reverse", a: "areverse", max: 60 }
};

function ffmpeg(args) {
    return new Promise((ok, erro) => {
        execFile("ffmpeg", args, { timeout: 180000, maxBuffer: 1024 * 1024 * 20 }, (e, _o, stderr) => {
            if (e) return erro(new Error(e.code === "ENOENT" ? "ffmpeg não instalado" : String(stderr || e.message).slice(-300)));
            ok();
        });
    });
}

async function cmdVideoEfeito(sock, msg, command) {
    const from = msg.key.remoteJid;
    const ef = EFEITOS[command];
    let midia;
    try { midia = await pegarMidia(sock, msg); }
    catch { return U.responder(sock, msg, "❌ Não consegui baixar esse vídeo. Manda de novo e marca."); }
    if (!midia || midia.tipo !== "video") {
        return U.responder(sock, msg, `🎬 Marca um *vídeo* (ou manda junto) com *${config.PREFIX}${command}*`);
    }
    if (midia.buffer.length > 40 * 1024 * 1024) return U.responder(sock, msg, "🙄 Vídeo grande demais (máx. 40 MB).");

    const id = crypto.randomBytes(6).toString("hex");
    const entrada = path.join(os.tmpdir(), `nag_in_${id}.mp4`);
    const saida = path.join(os.tmpdir(), `nag_out_${id}.mp4`);
    try {
        fs.writeFileSync(entrada, midia.buffer);
        const base = ["-y", "-t", String(ef.max), "-i", entrada];
        const fim = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "28", "-pix_fmt", "yuv420p", "-movflags", "+faststart", saida];
        try {
            // com som
            await ffmpeg([...base, "-filter_complex", `[0:v]${ef.v}[v];[0:a]${ef.a}[a]`, "-map", "[v]", "-map", "[a]", "-c:a", "aac", "-b:a", "128k", ...fim]);
        } catch {
            // vídeo sem som (ou GIF)
            await ffmpeg([...base, "-an", "-vf", ef.v, ...fim]);
        }
        const buffer = fs.readFileSync(saida);
        return sock.sendMessage(from, {
            video: buffer, mimetype: "video/mp4", gifPlayback: !!midia.gif,
            caption: `🎬 *${ef.nome}*\n\n🧣 ${config.BOT_NAME}`
        }, { quoted: msg });
    } catch (e) {
        console.error(`${command}:`, e?.message || e);
        return U.responder(sock, msg, String(e?.message).includes("ffmpeg não instalado")
            ? "❌ O ffmpeg não está instalado. No Termux: pkg install ffmpeg"
            : "❌ Não consegui aplicar o efeito nesse vídeo.");
    } finally {
        for (const f of [entrada, saida]) { try { fs.unlinkSync(f); } catch {} }
    }
}

module.exports = { cmdRename, cmdVideoEfeito, EFEITOS };
