/* =================================================
   🖼️ NAGATORO — FILTROS DE FOTO
   📁 Arquivo: src/filtros-foto/filtros-foto.js

   Marque (ou mande junto) uma FOTO:
   <prefixo>desfocar     → foto embaçada
   <prefixo>espelho      → foto espelhada
   <prefixo>pretobranco  → preto e branco
   <prefixo>negativo     → cores invertidas
   <prefixo>realcar      → mais cor e contraste
   <prefixo>sepia        → foto antiga
   <prefixo>girarfoto    → gira 90°
   <prefixo>preso        → atrás das grades, hehe~

   Usa o ffmpeg que o bot já tem.
================================================= */

const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { execFile } = require("child_process");
const config = require("../../config");
const U = require("../comandos-base/comandos-base");
const { pegarMidia } = require("../midia-recente/midia-recente");

const LIMITAR = "scale='min(1280,iw)':-2";
const FILTROS = {
    desfocar: { nome: "DESFOCADA", vf: `${LIMITAR},gblur=sigma=14` },
    espelho: { nome: "ESPELHADA", vf: `${LIMITAR},hflip` },
    pretobranco: { nome: "PRETO E BRANCO", vf: `${LIMITAR},hue=s=0` },
    negativo: { nome: "NEGATIVO", vf: `${LIMITAR},negate` },
    realcar: { nome: "REALÇADA", vf: `${LIMITAR},eq=contrast=1.25:saturation=1.6:brightness=0.02,unsharp=5:5:0.8` },
    sepia: { nome: "FOTO ANTIGA", vf: `${LIMITAR},colorchannelmixer=.393:.769:.189:0:.349:.686:.168:0:.272:.534:.131,vignette` },
    girarfoto: { nome: "GIRADA", vf: `${LIMITAR},transpose=1` },
    preso: { nome: "PRESO", vf: `${LIMITAR},eq=brightness=-0.08:saturation=0.6,drawgrid=width=iw/7:height=ih+20:thickness=iw/40:color=0x1a1a1a@0.95,drawbox=x=0:y=0:w=iw:h=ih/22:color=0x1a1a1a@0.95:t=fill,drawbox=x=0:y=ih-ih/22:w=iw:h=ih/22:color=0x1a1a1a@0.95:t=fill` }
};

function ffmpeg(args) {
    return new Promise((ok, erro) => {
        execFile("ffmpeg", args, { timeout: 60000, maxBuffer: 1024 * 1024 * 20 }, (e, _o, stderr) => {
            if (e) return erro(new Error(e.code === "ENOENT" ? "ffmpeg não instalado" : String(stderr || e.message).slice(-300)));
            ok();
        });
    });
}

async function aplicar(buffer, filtro) {
    const id = crypto.randomBytes(6).toString("hex");
    const entrada = path.join(os.tmpdir(), `nag_f_${id}`);
    const saida = path.join(os.tmpdir(), `nag_f_${id}.jpg`);
    try {
        fs.writeFileSync(entrada, buffer);
        await ffmpeg(["-y", "-i", entrada, "-frames:v", "1", "-vf", FILTROS[filtro].vf, "-q:v", "3", saida]);
        return fs.readFileSync(saida);
    } finally {
        for (const f of [entrada, saida]) { try { fs.unlinkSync(f); } catch {} }
    }
}

async function cmdFiltro(sock, msg, command) {
    const from = msg.key.remoteJid;
    let midia;
    try { midia = await pegarMidia(sock, msg); }
    catch { return U.responder(sock, msg, "❌ Não consegui baixar essa foto. Manda de novo e marca."); }
    if (!midia || !["image", "sticker"].includes(midia.tipo)) {
        return U.responder(sock, msg, `🖼️ Marca uma *foto* (ou manda junto) com *${config.PREFIX}${command}*`);
    }
    try {
        const img = await aplicar(midia.buffer, command);
        return sock.sendMessage(from, { image: img, caption: `🖼️ *${FILTROS[command].nome}*\n\n🧣 ${config.BOT_NAME}` }, { quoted: msg });
    } catch (e) {
        console.error(`${command}:`, e?.message || e);
        return U.responder(sock, msg, String(e?.message).includes("ffmpeg não instalado")
            ? "❌ O ffmpeg não está instalado. No Termux: pkg install ffmpeg"
            : "❌ Não consegui aplicar o filtro nessa foto.");
    }
}

module.exports = { cmdFiltro, aplicar, FILTROS };
