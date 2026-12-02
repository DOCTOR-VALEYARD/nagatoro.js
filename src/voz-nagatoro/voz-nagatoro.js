/* =================================================
   🎙️ VOZ DA NAGATORO — texto → áudio (voz da Microsoft, grátis)
   📁 Arquivo: voz-nagatoro.js   (criador: Doctor Valeyard)

   • Usa a voz neural da Microsoft (a mesma do "Ler em voz alta" do Edge).
     Não precisa de chave nem de instalar nada (usa o "ws" que já vem com o Baileys).
   • Se a Microsoft falhar, cai na voz do Google (a do .gtts) sozinho.

   Comandos (só o dono):
     <prefixo>vozteste [frase]  → manda 3 áudios de teste (A, B e C) pra escolher
     <prefixo>vozia A|B|C       → a IA passa a mandar ALGUMAS respostas em áudio com essa voz
     <prefixo>vozia off         → desliga (volta tudo só em texto)
   ⚠️ Já vem LIGADA na voz B: com a IA ligada (.ia), ela alterna sozinha
      uma resposta em texto e outra em áudio. Pediu "manda áudio" → áudio.
================================================= */

const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const https = require("https");
const { execFile } = require("child_process");
const config = require("../../config");

const RODAPE = "❲ ᶜʳⁱᵃᵈᵒʳ ❲ ⛮ ❳ ᵈᵒᶜᵗᵒʳ ᵛᵃˡᵉʸᵃʳᵈ ❳";
const DB = path.join(__dirname, "../dados/voz-ia.json");

// ───────────── as 3 vozes de teste ─────────────
// A altura média dos áudios do bot é ~188 Hz (voz feminina média, bem solta).
const PRESETS = {
    A: { nome: "Thalita natural",          voz: "pt-BR-ThalitaMultilingualNeural", pitch: "+0Hz",  rate: "+4%"  },
    B: { nome: "Thalita no tom dos áudios", voz: "pt-BR-ThalitaMultilingualNeural", pitch: "-14Hz", rate: "+10%" },
    C: { nome: "Francisca debochada",       voz: "pt-BR-FranciscaNeural",           pitch: "+6Hz",  rate: "+12%" }
};
const VOZ_RESERVA = "pt-BR-FranciscaNeural";   // se a Thalita não existir, usa essa

// ───────────── config salva ─────────────
function lerCfg() { try { return JSON.parse(fs.readFileSync(DB, "utf8")); } catch { return { preset: null }; } }
function salvarCfg(c) { try { fs.mkdirSync(path.dirname(DB), { recursive: true }); fs.writeFileSync(DB, JSON.stringify(c, null, 1)); } catch {} }
// 🎙️ a voz já vem LIGADA (B). Só desliga se o dono mandar .vozia off
function presetAtivo() { const c = lerCfg(); if (c.preset === "OFF") return null; return c.preset && PRESETS[c.preset] ? c.preset : "B"; }

// ═════════════ MICROSOFT EDGE TTS (protocolo do "Ler em voz alta") ═════════════
const TOKEN = "6A5AA1D4EAFF4E9FB37E23D68491D6F4";
const VERSOES = ["143.0.3650.75", "140.0.3485.14", "134.0.3124.66"];  // se uma for recusada, tenta a próxima
// os 2 endereços que o Edge usa (se um recusar, tenta o outro)
const ENDERECOS = [
    v => `wss://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1?TrustedClientToken=${TOKEN}&ConnectionId=${idSemTraco()}&Sec-MS-GEC=${secMsGec()}&Sec-MS-GEC-Version=1-${v}`,
    v => `wss://api.msedgeservices.com/tts/cognitiveservices/websocket/v1?Ocp-Apim-Subscription-Key=${TOKEN}&ConnectionId=${idSemTraco()}&Sec-MS-GEC=${secMsGec()}&Sec-MS-GEC-Version=1-${v}`
];
// ⏰ se o relógio da hospedagem estiver errado a Microsoft recusa (403): corrige pela hora do servidor deles
let atrasoRelogio = 0;

function secMsGec() {
    let s = Math.floor(Date.now() / 1000 + atrasoRelogio) + 11644473600;   // segundos desde 1601 (padrão Windows)
    s -= s % 300;                                           // arredonda pra 5 min
    const ticks = BigInt(s) * 10000000n;
    return crypto.createHash("sha256").update(`${ticks}${TOKEN}`).digest("hex").toUpperCase();
}
const idSemTraco = () => crypto.randomUUID().replace(/-/g, "");
const dataJs = () => new Date().toUTCString().replace("GMT", "GMT+0000 (Coordinated Universal Time)");
// "pt-BR-FranciscaNeural" → "Microsoft Server Speech Text to Speech Voice (pt-BR, FranciscaNeural)"
const nomeLongo = v => { const m = String(v).match(/^([a-z]{2}-[A-Z]{2})-(.+)$/); return m ? `Microsoft Server Speech Text to Speech Voice (${m[1]}, ${m[2]})` : v; };
const escaparXml = t => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

function edgeUmaVez(texto, { voz, pitch, rate }, versao, endereco = 0) {
    const WebSocket = require("ws");
    const maior = versao.split(".")[0];
    const url = ENDERECOS[endereco](versao);
    return new Promise((resolve, reject) => {
        const ws = new WebSocket(url, {
            headers: {
                "Pragma": "no-cache", "Cache-Control": "no-cache",
                "Origin": "chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold",
                "User-Agent": `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${maior}.0.0.0 Safari/537.36 Edg/${maior}.0.0.0`,
                "Accept-Encoding": "gzip, deflate, br, zstd", "Accept-Language": "en-US,en;q=0.9",
                // a Microsoft agora exige esse cookie (igual o Edge de verdade manda)
                "Cookie": `muid=${crypto.randomBytes(16).toString("hex").toUpperCase()};`
            }
        });
        const pedacos = [];
        const prazo = setTimeout(() => { try { ws.terminate(); } catch {} reject(new Error("Microsoft demorou demais")); }, 30000);
        ws.on("open", () => {
            ws.send(`X-Timestamp:${dataJs()}\r\nContent-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n` +
                `{"context":{"synthesis":{"audio":{"metadataoptions":{"sentenceBoundaryEnabled":"false","wordBoundaryEnabled":"false"},"outputFormat":"audio-24khz-48kbitrate-mono-mp3"}}}}`);
            const ssml = `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='pt-BR'><voice name='${nomeLongo(voz)}'><prosody pitch='${pitch}' rate='${rate}' volume='+0%'>${escaparXml(texto)}</prosody></voice></speak>`;
            ws.send(`X-RequestId:${idSemTraco()}\r\nContent-Type:application/ssml+xml\r\nX-Timestamp:${dataJs()}Z\r\nPath:ssml\r\n\r\n${ssml}`);
        });
        ws.on("message", (dado, binario) => {
            if (binario) {
                const buf = Buffer.from(dado);
                if (buf.length < 2) return;
                const tamCab = buf.readUInt16BE(0);
                const cab = buf.slice(2, 2 + tamCab).toString();
                if (cab.includes("Path:audio")) pedacos.push(buf.slice(2 + tamCab));
            } else if (String(dado).includes("Path:turn.end")) {
                clearTimeout(prazo); try { ws.close(); } catch {}
                const mp3 = Buffer.concat(pedacos);
                mp3.length > 500 ? resolve(mp3) : reject(new Error("Microsoft não mandou áudio"));
            }
        });
        ws.on("unexpected-response", (_r, res) => {
            clearTimeout(prazo);
            // acerta o relógio pela hora que a Microsoft mandou
            const d = Date.parse(res.headers?.date || "");
            if (d) atrasoRelogio = (d - Date.now()) / 1000;
            reject(new Error(`Microsoft recusou (HTTP ${res.statusCode})`));
        });
        ws.on("error", e => { clearTimeout(prazo); reject(e); });
        ws.on("close", () => { clearTimeout(prazo); if (!pedacos.length) reject(new Error("conexão fechou sem áudio")); });
    });
}

async function edgeTTS(texto, preset) {
    const erros = [];
    for (let endereco = 0; endereco < ENDERECOS.length; endereco++) {
        for (const versao of VERSOES) {
            try { return await edgeUmaVez(texto, preset, versao, endereco); }
            catch (e) {
                erros.push(`${endereco + 1}/${versao.split(".")[0]}: ${e.message}`);
                // voz não encontrada → tenta com a voz reserva
                if (/sem áudio|não mandou/.test(e.message) && preset.voz !== VOZ_RESERVA) {
                    try { return await edgeUmaVez(texto, { ...preset, voz: VOZ_RESERVA }, versao, endereco); } catch (e2) { erros.push(`reserva: ${e2.message}`); }
                }
                // 403 com relógio corrigido → tenta de novo na hora, uma vez
                if (/HTTP 403/.test(e.message) && Math.abs(atrasoRelogio) > 30) {
                    try { return await edgeUmaVez(texto, preset, versao, endereco); } catch (e3) { erros.push(`relógio: ${e3.message}`); }
                }
                if (!/HTTP 40[13]/.test(e.message)) break;   // só troca de versão se foi recusa de acesso
            }
        }
    }
    throw new Error(erros.slice(-4).join(" | "));
}

// ═════════════ GOOGLE (reserva) — corta em pedaços de até 200 letras ═════════════
function pedacosDeTexto(texto, max = 190) {
    const frases = String(texto).replace(/\s+/g, " ").match(/[^.!?…]+[.!?…]*/g) || [texto];
    const out = []; let atual = "";
    for (let f of frases) {
        f = f.trim(); if (!f) continue;
        while (f.length > max) { const corte = f.lastIndexOf(" ", max) > 40 ? f.lastIndexOf(" ", max) : max; out.push(f.slice(0, corte)); f = f.slice(corte).trim(); }
        if ((atual + " " + f).trim().length > max) { if (atual) out.push(atual); atual = f; } else atual = (atual + " " + f).trim();
    }
    if (atual) out.push(atual);
    return out;
}
function googleUm(texto) {
    const url = `https://translate.google.com/translate_tts?ie=UTF-8&tl=pt-BR&client=tw-ob&q=${encodeURIComponent(texto)}`;
    return new Promise((resolve, reject) => {
        https.get(url, { headers: { "User-Agent": "Mozilla/5.0 (Linux; Android 10)" }, timeout: 15000 }, res => {
            if (res.statusCode !== 200) { res.resume(); return reject(new Error(`Google HTTP ${res.statusCode}`)); }
            const p = []; res.on("data", c => p.push(c)); res.on("end", () => resolve(Buffer.concat(p)));
        }).on("error", reject).on("timeout", function () { this.destroy(new Error("Google demorou")); });
    });
}
async function googleTTS(texto) {
    const partes = [];
    for (const t of pedacosDeTexto(texto)) partes.push(await googleUm(t));
    return Buffer.concat(partes);
}

// ═════════════ MP3 → nota de voz (OGG/Opus) ═════════════
function rodarFfmpeg(args) {
    return new Promise((resolve, reject) => execFile("ffmpeg", args, { timeout: 60000 }, (e, _o, se) => e ? reject(new Error(String(se || e.message).slice(-300))) : resolve()));
}
async function paraNotaDeVoz(mp3, { googleAjuste = false } = {}) {
    const base = path.join(os.tmpdir(), `voz_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
    fs.writeFileSync(base + ".mp3", mp3);
    // na voz do Google: deixa um tiquinho mais grave e mais rápida (mais perto do tom dos áudios)
    const filtro = googleAjuste ? ["-af", "asetrate=24000*0.94,aresample=48000,atempo=1.14"] : [];
    try {
        await rodarFfmpeg(["-y", "-i", base + ".mp3", ...filtro, "-c:a", "libopus", "-b:a", "48k", "-ar", "48000", "-ac", "1", "-vn", base + ".ogg"]);
        return fs.readFileSync(base + ".ogg");
    } finally { for (const e of [".mp3", ".ogg"]) try { fs.unlinkSync(base + e); } catch {} }
}

// limpa o texto pra falar (tira emoji, markdown, links)
function textoFalado(t) {
    return String(t || "")
        .replace(/https?:\/\/\S+/g, "")
        .replace(/[*_~`>#|]/g, "")
        .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, "")
        .replace(/\s+/g, " ").trim();
}

// 🎙️ gera a nota de voz SÓ com a voz da Microsoft (a do Google foi tirada).
// Se a Microsoft falhar, lança erro → a IA manda a resposta em texto.
let ultimoErro = null, pausaAte = 0;
async function gerarVoz(texto, presetId = presetAtivo() || "B", { forcar = false } = {}) {
    const preset = PRESETS[presetId] || PRESETS.B;
    const limpo = textoFalado(texto).slice(0, 1200);
    if (!limpo) throw new Error("texto vazio");
    // se a Microsoft recusou agora há pouco, espera 10 min antes de tentar de novo (responde em texto)
    if (!forcar && Date.now() < pausaAte) throw new Error("voz em pausa (Microsoft recusou há pouco)");
    try {
        const audio = await paraNotaDeVoz(await edgeTTS(limpo, preset));
        ultimoErro = null;
        return { audio, fonte: "microsoft" };
    } catch (e) {
        ultimoErro = { quando: new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }), erro: String(e?.message || e).slice(0, 200) };
        console.error("⚠️ voz da Microsoft falhou:", ultimoErro.erro);
        pausaAte = Date.now() + 10 * 60 * 1000;
        throw e;
    }
}

// ═════════════ COMANDOS ═════════════
function ehDonoMsg(msg) {
    if (msg.key.fromMe) return true;
    try { return require("../utils-validacao/utils-validacao").ehDono([msg.key.participant || msg.key.remoteJid], config.OWNER_NUMBER); } catch { return false; }
}

const FRASE_TESTE = "Ah, olha só quem apareceu! Tava com saudade de mim, né, senpai? Eu sabia. Fica tranquilo que hoje eu tô de bom humor... mais ou menos. Me conta aí, o que você quer? E vê se não demora, que eu tenho mais o que fazer, hehe.";

async function vozTeste(sock, msg, args = []) {
    const from = msg.key.remoteJid;
    if (!ehDonoMsg(msg)) return sock.sendMessage(from, { text: "🙄 Só o meu dono testa minha voz." }, { quoted: msg });
    const frase = args.join(" ").trim() || FRASE_TESTE;
    await sock.sendMessage(from, { text: `> ❲ ⛮ ❳  Teste de voz  ❲ ⛮ ❳\n> ❲ Vou mandar 3 vozes: A, B e C\n> ❲ Escolhe com ${config.PREFIX}vozia A (ou B, C)\n> ${RODAPE}` }, { quoted: msg });
    for (const id of Object.keys(PRESETS)) {
        try {
            const { audio } = await gerarVoz(frase, id, { forcar: true });
            await sock.sendMessage(from, { text: `🎙️ *${id}* — ${PRESETS[id].nome}` });
            await sock.sendMessage(from, { audio, mimetype: "audio/ogg; codecs=opus", ptt: true });
        } catch (e) {
            await sock.sendMessage(from, { text: `⚠️ Voz ${id} falhou: ${e?.message || e}` });
        }
    }
}

async function vozIA(sock, msg, args = []) {
    const from = msg.key.remoteJid;
    if (!ehDonoMsg(msg)) return sock.sendMessage(from, { text: "🙄 Só o meu dono mexe na minha voz." }, { quoted: msg });
    const op = String(args[0] || "").toUpperCase();
    if (op === "OFF" || op === "DESLIGAR") {
        salvarCfg({ ...lerCfg(), preset: "OFF" });
        return sock.sendMessage(from, { text: `> ❲ ⛮ ❳  Voz da IA  ❲ ⛮ ❳\n> ❲ Desligada: a IA responde só em texto\n> ${RODAPE}` }, { quoted: msg });
    }
    if (!PRESETS[op]) {
        const atual = presetAtivo();
        return sock.sendMessage(from, { text: `> ❲ ⛮ ❳  Voz da IA  ❲ ⛮ ❳\n> ❲ Agora ❳  ${atual ? `${atual} · ${PRESETS[atual].nome}` : "desligada"}\n> ❲ Último erro ❳  ${ultimoErro ? `${ultimoErro.quando} · ${ultimoErro.erro}` : "nenhum"}\n\n❲ ${config.PREFIX}vozteste → ouvir as 3 vozes\n❲ ${config.PREFIX}vozia A, B ou C → ligar\n❲ ${config.PREFIX}vozia off → desligar\n> ${RODAPE}` }, { quoted: msg });
    }
    salvarCfg({ ...lerCfg(), preset: op });
    return sock.sendMessage(from, { text: `> ❲ ⛮ ❳  Voz da IA  ❲ ⛮ ❳\n> ❲ Ligada ❳  ${op} · ${PRESETS[op].nome}\n\n🎙️ Agora eu respondo algumas mensagens em áudio. Se pedirem "manda áudio", eu mando sempre.\n> ${RODAPE}` }, { quoted: msg });
}

// ═════════════ DECIDE SE A RESPOSTA DA IA VAI EM ÁUDIO ═════════════
const PEDIU_AUDIO = /\b(manda|mande|envia|envie|fala|grava|responde|quero)\b.{0,20}\b(audio|áudio|voz|audinho|áudinho)\b|\b(em|por|no|num) (audio|áudio)\b|\b(audio|áudio)\b.{0,10}\b(pf|por favor|ai|aí)\b|(?:^|\s)(voce|você|vc|tu)\s.{0,12}(fala|falar|tem voz|manda audio|manda áudio)|\bsabe falar\b|\bfala comigo\b|\bsua voz\b|\bouvir (sua|tua) voz\b/i;
// alterna sozinho em cada conversa: uma resposta em texto, a outra em áudio, e assim vai
const ultimaFoiAudio = new Map();
function vaiEmAudio(textoUsuario, chave = "geral") {
    if (!presetAtivo()) return false;
    let audio = PEDIU_AUDIO.test(String(textoUsuario || "")) ? true : (ultimaFoiAudio.has(chave) ? !ultimaFoiAudio.get(chave) : false);  // a 1ª vai em texto
    ultimaFoiAudio.set(chave, audio);
    return audio;
}
// recado pra IA quando a resposta vai virar áudio
const NOTA_AUDIO = "[ÁUDIO] Você ESTÁ mandando um áudio de voz agora, com a sua própria voz. NUNCA diga que não sabe falar, que é só texto, que não manda áudio ou que é uma IA de texto. Se a pessoa perguntar da sua voz ou se você fala, responda debochando, tipo que tá aprimorando a voz, que essa é a voz nova dela, que ainda tá treinando pra ficar perfeita. Essa sua resposta vai ser FALADA num áudio de WhatsApp. Escreva como alguém falando de verdade: frases naturais, debochada, provocadora e com personalidade, de 3 a 6 frases (nada de resposta seca tipo 'tô bem'). Sem emoji, sem asterisco, sem lista, sem link. Pode usar 'hehe', 'né', 'tá' e reticências.";

// 📝 recado que vai SEMPRE pra IA (mesmo quando responde em texto)
const NOTA_SEMPRE = "[VOZ] Você manda áudios de voz no WhatsApp (umas respostas vão em texto, outras em áudio). Nunca diga que não sabe falar, que é só texto ou que não consegue mandar áudio. Se perguntarem da sua voz, diga debochando que tá aprimorando a voz, que é voz nova, ainda em treino. Se pedirem áudio, a próxima resposta vai em áudio.";

module.exports = { NOTA_SEMPRE, gerarVoz, vozTeste, vozIA, vaiEmAudio, presetAtivo, NOTA_AUDIO, _pedacosDeTexto: pedacosDeTexto, _secMsGec: secMsGec };
