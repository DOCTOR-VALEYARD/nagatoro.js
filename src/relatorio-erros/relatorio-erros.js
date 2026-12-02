/* =================================================
   🧾 RELATÓRIO DE ERROS EM PORTUGUÊS + CONSOLE LIMPO
   📁 src/relatorio-erros/relatorio-erros.js
   -------------------------------------------------
   • traduzir(erro)  → explica em português o que quebrou e como resolver
   • relatar(onde, erro) → imprime no console um bloco claro, em português
   • avisarNoChat(sock, chat, msg, onde, erro) → responde no WhatsApp com o motivo
   • limparConsole() → esconde o "lixo" do WhatsApp (sessões, criptografia,
     SessionEntry, Bad MAC...) que não serve pra nada e polui o terminal
================================================= */

// ───────────── 📚 dicionário de erros (do mais específico pro mais geral) ─────────────
const REGRAS = [
    [/sign in to confirm you.?re not a bot|confirm you.?re not a bot/i,
        "O YouTube bloqueou o servidor da hospedagem (acha que é robô).",
        "Isso é do YouTube, não do bot. A API de reserva é usada; se continuar, coloque um arquivo cookies.txt do YouTube na pasta do bot."],
    [/video unavailable|this video is (private|unavailable)|private video/i,
        "Esse vídeo é privado, foi apagado ou não está disponível.",
        "Tente outro vídeo ou outro nome de música."],
    [/age.?restricted|confirm your age/i,
        "O vídeo tem restrição de idade e o YouTube não libera sem login.",
        "Escolha outro vídeo da mesma música."],
    [/savetube não gerou o link|não gerou o link de download/i,
        "A API de download (Savetube) não conseguiu gerar o arquivo desse vídeo.",
        "O bot já tenta outros servidores e qualidades; tente de novo em alguns minutos ou com outro resultado."],
    [/rate-?overlimit|too many requests|\b429\b/i,
        "Muitos pedidos em pouco tempo — o servidor pediu pra esperar.",
        "Espere 1 ou 2 minutos e tente de novo."],
    [/not-authorized|forbidden|\b403\b/i,
        "Sem permissão pra fazer isso (o WhatsApp ou o site recusou).",
        "No grupo: o bot precisa ser ADM. Em site/API: o acesso foi bloqueado."],
    [/item-not-found|\b404\b|not found/i,
        "Não encontrado: o grupo, a pessoa, a mensagem ou o link não existe mais.",
        "Confira se a pessoa ainda está no grupo e se o link está certo."],
    [/ENOTFOUND|EAI_AGAIN|getaddrinfo/i,
        "O site/API que o bot usa não foi encontrado (fora do ar ou a internet da hospedagem caiu).",
        "Normalmente volta sozinho; se não voltar, a API mudou de endereço."],
    [/ETIMEDOUT|ESOCKETTIMEDOUT|timeout|timed out|demorou demais|aborted/i,
        "Demorou demais pra responder e o bot desistiu.",
        "A internet da hospedagem ou o site está lento; tente de novo."],
    [/ECONNRESET|socket hang up|EPIPE|ECONNREFUSED/i,
        "A conexão com o site/servidor caiu no meio.",
        "Tente de novo; se repetir, o site está instável."],
    [/connection closed|connection lost|stream errored|conflict/i,
        "A conexão com o WhatsApp caiu nesse momento.",
        "O bot reconecta sozinho; mande o comando de novo daqui a pouco."],
    [/bad-request|\b400\b/i,
        "O WhatsApp recusou a mensagem (formato inválido).",
        "Pode ser botão/lista que esse WhatsApp não aceita; tente com os botões desligados."],
    [/ffmpeg|ffprobe/i,
        "O conversor de áudio/vídeo (ffmpeg) falhou ou não está instalado na hospedagem.",
        "Confira se a hospedagem tem ffmpeg; tente com outro arquivo."],
    [/ENOSPC|no space left/i,
        "O disco da hospedagem está cheio.",
        "Apague arquivos velhos (downloads, logs) ou aumente o disco no painel."],
    [/ENOMEM|heap out of memory|JavaScript heap/i,
        "A memória (RAM) da hospedagem acabou.",
        "Reinicie o bot; se repetir, aumente a RAM no painel."],
    [/ENOENT|no such file/i,
        "Um arquivo que o bot precisava não existe (foi apagado ou o caminho está errado).",
        "Confira se todos os arquivos foram enviados pra hospedagem."],
    [/EACCES|EPERM|permission denied/i,
        "A hospedagem não deu permissão pra ler/gravar um arquivo.",
        "Confira as permissões da pasta do bot no painel."],
    [/Unexpected token|JSON\.parse|is not valid JSON|Unexpected end of JSON/i,
        "Um arquivo de dados (.json) ou a resposta de um site veio quebrada.",
        "Se for arquivo do bot (database/*.json), ele pode ter corrompido; restaure o backup."],
    [/is not a function/i,
        "O bot chamou uma função que não existe — algum arquivo está desatualizado ou faltando.",
        "Suba de novo a versão completa dos arquivos do bot."],
    [/Cannot read propert(y|ies) of (undefined|null)|undefined is not an object/i,
        "O bot esperava uma informação que não veio (mensagem, pessoa ou resposta vazia).",
        "Normalmente é um caso raro; tente de novo. Se repetir sempre, mande o relatório pro desenvolvedor."],
    [/is not defined/i,
        "O código usou algo que não foi declarado — erro de programação em algum arquivo.",
        "Mande o relatório pro desenvolvedor."],
    [/Maximum call stack/i,
        "O bot entrou num loop infinito.",
        "Mande o relatório pro desenvolvedor."],
];

function textoDoErro(e) {
    if (!e) return "erro desconhecido";
    if (typeof e === "string") return e;
    return String(e.message || e.data?.message || e.output?.payload?.message || e.code || e) || "erro desconhecido";
}

function traduzir(e) {
    const t = `${textoDoErro(e)} ${e?.code || ""} ${e?.output?.statusCode || e?.response?.status || ""}`;
    for (const [re, oque, dica] of REGRAS) if (re.test(t)) return { oque, dica };
    return { oque: "Aconteceu um erro inesperado.", dica: "Tente de novo. Se repetir, mande o relatório do console pro desenvolvedor." };
}

function ondeNoCodigo(e) {
    const pilha = String(e?.stack || "").split("\n").slice(1);
    const linha = pilha.find(l => /\/src\/|nagatoro\.js/.test(l) && !/node_modules/.test(l));
    if (!linha) return "";
    const m = linha.match(/\((.*):(\d+):\d+\)$/) || linha.match(/at (.*):(\d+):\d+$/);
    if (!m) return "";
    const arq = m[1].replace(/^.*?\/(src\/|nagatoro\.js)/, "$1");
    return `${arq} (linha ${m[2]})`;
}

const _original = { log: console.log, info: console.info, warn: console.warn, error: console.error, debug: console.debug };

function relatar(onde, e) {
    const { oque, dica } = traduzir(e);
    const arq = ondeNoCodigo(e);
    const bloco = [
        "",
        "━━━━━━━━━━━━ ❌ ERRO ━━━━━━━━━━━━",
        `📍 Onde: ${onde || "não identificado"}`,
        `🧩 O que aconteceu: ${oque}`,
        `💡 Como resolver: ${dica}`,
        arq ? `📄 Arquivo: ${arq}` : null,
        `🔧 Detalhe técnico: ${textoDoErro(e).replace(/\s+/g, " ").slice(0, 300)}`,
        `🕒 ${new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}`,
        "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━",
        "",
    ].filter(l => l !== null).join("\n");
    _original.error(bloco);
}

const _ultimoAviso = new Map();
async function avisarNoChat(sock, chat, msg, onde, e) {
    try {
        if (!sock || !chat) return;
        const agora = Date.now();
        if (agora - (_ultimoAviso.get(chat) || 0) < 15000) return; // não spamma o grupo
        _ultimoAviso.set(chat, agora);
        const { oque, dica } = traduzir(e);
        await sock.sendMessage(chat, {
            text: `⟦ ❌ ERRO ⟧\n\n📍 *${onde}*\n🧩 ${oque}\n💡 ${dica}`
        }, msg ? { quoted: msg } : {});
    } catch {}
}

// ───────────── 🧹 console limpo ─────────────
// Mensagens internas do WhatsApp/criptografia que não ajudam ninguém.
const LIXO = [
    /Closing session/i, /SessionEntry/i, /Closing open session/i, /Removing old closed session/i,
    /Decrypted message with closed session/i, /Failed to decrypt message/i, /Session error/i, /Bad MAC/i,
    /MessageCounterError/i, /No matching sessions/i, /No session record/i, /Key used already or never filled/i,
    /prekey bundle/i, /_chains|currentRatchet|indexInfo|pendingPreKey|ephemeralKeyPair|registrationId|rootKey|baseKey/,
    /Over 2000 messages into the future/i, /Invalid PreKey ID/i, /Session record/i,
];
function ehLixo(args) {
    try {
        const primeiro = args.map(a => typeof a === "string" ? a : (a && typeof a === "object" ? (a.constructor?.name || "") + " " + Object.keys(a).slice(0, 6).join(",") : String(a))).join(" ");
        return LIXO.some(re => re.test(primeiro));
    } catch { return false; }
}
let _limpo = false;
function limparConsole() {
    if (_limpo) return;
    _limpo = true;
    for (const nome of ["log", "info", "warn", "error", "debug"]) {
        console[nome] = (...args) => { if (!ehLixo(args)) _original[nome](...args); };
    }
}

module.exports = { traduzir, relatar, avisarNoChat, limparConsole };
