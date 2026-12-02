// ==================================================
// 🩹 CORREÇÃO DO ERRO 405 (QR code não aparece / "ERRO_DESCONHECIDO")
// Desde 2026 o WhatsApp recusa conexões que se apresentam como "WEB".
// Este arquivo ajusta a biblioteca Baileys (no node_modules) pra se apresentar como "MACOS",
// antes dela ser carregada. Roda sozinho toda vez que o bot liga (também depois de npm install).
// ==================================================
const fs = require("fs");
const path = require("path");

function acharArquivo() {
    try {
        const pkg = require.resolve("@whiskeysockets/baileys/package.json");
        const base = path.dirname(pkg);
        const candidatos = [
            path.join(base, "lib", "Utils", "validate-connection.js"),
            path.join(base, "lib", "Utils", "validate-connection.cjs"),
        ];
        return candidatos.find(f => fs.existsSync(f)) || null;
    } catch { return null; }
}

function aplicar() {
    const arq = acharArquivo();
    if (!arq) { console.log("🩹 CORREÇÃO 405: Baileys não encontrado (pulei)"); return false; }
    let txt = fs.readFileSync(arq, "utf8");
    if (txt.includes("/*NAGATORO_405*/")) { console.log("🩹 CORREÇÃO 405: já aplicada ✅"); return true; }
    const antes = txt;
    // plataforma enviada no login: WEB → MACOS (mantém ANDROID se existir)
    txt = txt.replace(/(UserAgent\.Platform)\.WEB\b/g, "$1.MACOS");
    if (txt === antes) { console.log("🩹 CORREÇÃO 405: padrão não encontrado nesta versão do Baileys (pulei)"); return false; }
    txt = "/*NAGATORO_405*/\n" + txt;
    try {
        fs.writeFileSync(arq, txt);
        console.log("🩹 CORREÇÃO 405: aplicada ✅ (WhatsApp vai aceitar a conexão)");
        return true;
    } catch (e) { console.log("🩹 CORREÇÃO 405: não consegui gravar:", e.message); return false; }
}

// versão do WhatsApp Web mais nova (a do Baileys antigo fica velha e também dá 405)
async function versaoWhatsApp(baileys) {
    try {
        if (typeof baileys.fetchLatestWaWebVersion === "function") {
            const r = await baileys.fetchLatestWaWebVersion({});
            if (r?.version?.length === 3 && r.version[2] > 1000000000) return r.version;
        }
    } catch {}
    try { const r = await baileys.fetchLatestBaileysVersion(); if (r?.version) return r.version; } catch {}
    return undefined; // deixa o Baileys usar a dele
}

module.exports = { aplicar, versaoWhatsApp };
