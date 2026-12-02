/* =================================================
   ✨ NAGATORO — NICK ESTILIZADO
   📁 Arquivo: src/nick/nick.js

   <prefixo>nick seu nome   → devolve o texto em 16 estilos de letra
   (𝐍𝐞𝐠𝐫𝐢𝐭𝐨, 𝓒𝓾𝓻𝓼𝓲𝓿𝓪, 𝕯𝖚𝖕𝖑𝖆, Ⓑⓞⓛⓘⓝⓗⓐ, ｌａｒｇｏ...) pra copiar
   e usar no nome do WhatsApp, Free Fire, Instagram etc.
   Feito na hora, sem internet.
================================================= */

const config = require("../../config");
const U = require("../comandos-base/comandos-base");

const cp = n => String.fromCodePoint(n);

// estilo baseado nos blocos "Mathematical Alphanumeric" do Unicode
function matematico(maiuscula, minuscula, digito, excecoes = {}) {
    return ch => {
        if (excecoes[ch]) return excecoes[ch];
        const c = ch.charCodeAt(0);
        if (c >= 65 && c <= 90 && maiuscula) return cp(maiuscula + c - 65);
        if (c >= 97 && c <= 122 && minuscula) return cp(minuscula + c - 97);
        if (c >= 48 && c <= 57 && digito) return cp(digito + c - 48);
        return ch;
    };
}

const PEQUENA = { a: "ᴀ", b: "ʙ", c: "ᴄ", d: "ᴅ", e: "ᴇ", f: "ꜰ", g: "ɢ", h: "ʜ", i: "ɪ", j: "ᴊ", k: "ᴋ", l: "ʟ", m: "ᴍ", n: "ɴ", o: "ᴏ", p: "ᴘ", q: "ǫ", r: "ʀ", s: "ꜱ", t: "ᴛ", u: "ᴜ", v: "ᴠ", w: "ᴡ", x: "x", y: "ʏ", z: "ᴢ" };

const ESTILOS = [
    ["Negrito", matematico(0x1D400, 0x1D41A, 0x1D7CE)],
    ["Itálico", matematico(0x1D434, 0x1D44E, 0, { h: "ℎ" })],
    ["Negrito itálico", matematico(0x1D468, 0x1D482, 0x1D7CE)],
    ["Cursiva", matematico(0x1D49C, 0x1D4B6, 0, { B: "ℬ", E: "ℰ", F: "ℱ", H: "ℋ", I: "ℐ", L: "ℒ", M: "ℳ", R: "ℛ", e: "ℯ", g: "ℊ", o: "ℴ" })],
    ["Cursiva negrito", matematico(0x1D4D0, 0x1D4EA, 0x1D7CE)],
    ["Gótica", matematico(0x1D504, 0x1D51E, 0, { C: "ℭ", H: "ℌ", I: "ℑ", R: "ℜ", Z: "ℨ" })],
    ["Gótica negrito", matematico(0x1D56C, 0x1D586, 0x1D7CE)],
    ["Dupla", matematico(0x1D538, 0x1D552, 0x1D7D8, { C: "ℂ", H: "ℍ", N: "ℕ", P: "ℙ", Q: "ℚ", R: "ℝ", Z: "ℤ" })],
    ["Sem serifa", matematico(0x1D5A0, 0x1D5BA, 0x1D7E2)],
    ["Sem serifa negrito", matematico(0x1D5D4, 0x1D5EE, 0x1D7EC)],
    ["Sem serifa itálico", matematico(0x1D608, 0x1D622, 0)],
    ["Máquina de escrever", matematico(0x1D670, 0x1D68A, 0x1D7F6)],
    ["Bolinha", ch => {
        const c = ch.charCodeAt(0);
        if (c >= 65 && c <= 90) return cp(0x24B6 + c - 65);
        if (c >= 97 && c <= 122) return cp(0x24D0 + c - 97);
        if (c === 48) return "⓪";
        if (c >= 49 && c <= 57) return cp(0x2460 + c - 49);
        return ch;
    }],
    ["Quadrado", ch => {
        const c = ch.toUpperCase().charCodeAt(0);
        return c >= 65 && c <= 90 ? cp(0x1F130 + c - 65) : ch;
    }],
    ["Largo", ch => {
        const c = ch.charCodeAt(0);
        if (c >= 33 && c <= 126) return cp(0xFF01 + c - 33);
        if (c === 32) return "　";
        return ch;
    }],
    ["Pequenina", ch => PEQUENA[ch.toLowerCase()] || ch]
];

function converter(texto, fn) {
    // tira o acento da letra, converte e devolve o acento por cima
    return [...texto.normalize("NFD")].map(fn).join("").normalize("NFC");
}

async function cmdNick(sock, msg, args) {
    const texto = (args || []).join(" ").trim().slice(0, 40);
    if (!texto) return U.responder(sock, msg, `✨ Manda o nome.\nEx.: *${config.PREFIX}nick ${String(config.BOT_NAME).toLowerCase()}*`);
    const linhas = ESTILOS.map(([nome, fn], i) => `${i + 1}. ${converter(texto, fn)}`);
    return U.responder(sock, msg, `✨ *NICK ESTILIZADO*\n\n${linhas.join("\n\n")}\n\nSegura em cima pra copiar, senpai~`);
}

module.exports = { cmdNick, converter, ESTILOS };
