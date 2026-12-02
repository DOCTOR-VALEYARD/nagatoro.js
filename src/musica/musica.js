/* =================================================
   🎵 NAGATORO — MUSICA V6.7
   📁 musica.js
   👑 DOCTOR VALEYARD

   V6.7
   ✅ .play Artista -> escolhe uma música do artista
   ✅ .play Artista Música -> procura a música
   ✅ .play Música -> procura a música
   ✅ Busca vários resultados antes do download
   ✅ SOMENTE 1 download
   ✅ Retry automático trocando de cliente do YouTube (android/default/ios)
      se um estiver bloqueado (403 / "confirme que não é robô")
   ✅ Áudio enviado no formato ORIGINAL (m4a/webm/opus) — sem conversão
      pra MP3, que era a etapa mais lenta (ffmpeg recodificando tudo).
      O WhatsApp toca esses formatos direto, sem perda de qualidade.
   ✅ Vídeo e documento mantidos
   ✅ Card final mantido
   ✅ V6.8: card do /play em CARROSSEL, igual ao $menu
      (card 1 ÁUDIO · card 2 VÍDEO + MAIS OPÇÕES).
      Se o carrossel estiver desligado ou falhar, sai o card antigo.
================================================= */

const { exec } = require('child_process');
const fs = require('fs');
const path = require('path');
const https = require('https');
const os = require('os');
const axios = require('axios');

// =================================================
// 🗂️ PASTA TEMPORÁRIA PRÓPRIA (corrige ENOSPC no /tmp)
// =================================================
// O Baileys cria arquivos temporários em os.tmpdir() (/tmp) ao enviar mídia.
// Em hospedagem o /tmp costuma ser minúsculo e enche ("ENOSPC: no space left
// on device") mesmo com o disco do painel livre. Aqui o bot passa a usar uma
// pasta dentro do próprio disco e apaga sobras antigas ao ligar.
try {
    const tmpBot = path.join(process.cwd(), 'tmp');
    fs.mkdirSync(tmpBot, { recursive: true });
    process.env.TMPDIR = tmpBot;
    process.env.TEMP = tmpBot;
    process.env.TMP = tmpBot;
    const limite = Date.now() - 30 * 60 * 1000;
    for (const nome of fs.readdirSync(tmpBot)) {
        const caminho = path.join(tmpBot, nome);
        try {
            if (fs.statSync(caminho).mtimeMs < limite) fs.rmSync(caminho, { recursive: true, force: true });
        } catch {}
    }
} catch (erroTmp) {
    console.log('⚠️ Não consegui criar a pasta tmp do bot: ' + erroTmp.message);
}

const config = require('../../config');
const { enviarNativeFlow, botao, botaoUrl } = require('../menuBotoes/menuBotoes');

const { criarCardMusica } =
    require('../cardGenerator/cardGenerator');

const { enviarCardOuAnimado } =
    require('../card-envio/card-envio');

const { buscarFotoContexto } =
    require('../foto-contexto/foto-contexto');

const { baixarAudioApi, baixarVideoApi, extrairIdYoutube } =
    require('../ytapi/ytapi');

// youtubei.js é usado somente para pesquisar. O yt-dlp continua sendo o
// fallback automático e também continua responsável pelo download.
let youtubeiInstanciaPromise = null;

function obterYoutubei() {
    if (!youtubeiInstanciaPromise) {
        youtubeiInstanciaPromise = Promise.resolve()
            .then(() => require('youtubei.js'))
            .then(({ Innertube }) => Innertube.create())
            .catch(erro => {
                // Se a dependência ainda não foi instalada ou o YouTube.js
                // não conseguir iniciar, a busca antiga assume imediatamente.
                youtubeiInstanciaPromise = null;
                throw erro;
            });
    }
    return youtubeiInstanciaPromise;
}

// =================================================
// 🎵 CONFIGURAÇÃO
// =================================================

async function baixarTikTokDireto(url, destino) {
    const resposta = await axios.get("https://www.tikwm.com/api/", { params: { url }, timeout: 20000, headers: { "User-Agent": "Mozilla/5.0" } });
    const dados = resposta.data?.data || {};
    const urlVideo = dados.play || dados.wmplay || dados.hdplay;
    if (!urlVideo) throw new Error("TikTok não retornou uma URL de vídeo utilizável");
    const video = await axios.get(urlVideo, { responseType: "arraybuffer", timeout: 60000, headers: { "User-Agent": "Mozilla/5.0" } });
    fs.writeFileSync(destino, Buffer.from(video.data));
    return { titulo: dados.title || "TikTok" };
}

// =================================================
// ⬇️ yt-dlp AUTOMÁTICO (hospedagem sem root / sem apt)
// =================================================
// Baixa o binário standalone do yt-dlp (não precisa de Python) pra dentro
// da pasta do bot e reaproveita nas próximas vezes. Atualiza sozinho a cada
// 7 dias, porque o YouTube muda toda hora e versão velha quebra.

function pastaEscrevivel() {
    const candidatas = [process.cwd(), path.join(__dirname, '..', '..'), os.tmpdir()];
    for (const dir of candidatas) {
        try { fs.accessSync(dir, fs.constants.W_OK); return dir; } catch {}
    }
    return os.tmpdir();
}

// 🧹 O yt-dlp NÃO fica mais na pasta do bot: vai para a pasta temporária do sistema
// e é APAGADO sozinho depois de uns minutos sem uso (baixa de novo só se precisar).
const YTDLP_PASTA = path.join(os.tmpdir(), 'dvcl-ytdlp');
const YTDLP_PATH = path.join(YTDLP_PASTA, 'yt-dlp');
const YTDLP_APAGAR_APOS_MS = 10 * 60 * 1000;

// Apaga o que as versões antigas deixaram na pasta do bot (yt-dlp e yt-dlp.novo).
try {
    for (const dir of new Set([process.cwd(), path.join(__dirname, '..', '..')])) {
        for (const nome of ['yt-dlp', 'yt-dlp.novo']) {
            try { fs.rmSync(path.join(dir, nome), { force: true }); } catch {}
        }
    }
} catch {}
const YTDLP_URL = 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_linux';
const YTDLP_MAX_IDADE_MS = 7 * 24 * 60 * 60 * 1000;

// Cookies opcionais: se existir cookies.txt na pasta do bot, é usado sozinho.
const COOKIES_PATH = [
    path.join(process.cwd(), 'cookies.txt'),
    path.join(__dirname, 'cookies.txt'),
    path.join(__dirname, '..', '..', 'cookies.txt')
].find(p => fs.existsSync(p)) || null;

function baixarArquivo(url, destino, redirecionamentos = 5) {
    return new Promise((resolve, reject) => {
        https.get(url, { headers: { 'User-Agent': 'node' } }, res => {
            if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
                res.resume();
                if (redirecionamentos <= 0) return reject(new Error('Redirecionamentos demais'));
                return resolve(baixarArquivo(res.headers.location, destino, redirecionamentos - 1));
            }
            if (res.statusCode !== 200) {
                res.resume();
                return reject(new Error('HTTP ' + res.statusCode));
            }
            const arquivo = fs.createWriteStream(destino);
            res.pipe(arquivo);
            arquivo.on('finish', () => arquivo.close(() => resolve()));
            arquivo.on('error', reject);
            res.on('error', reject);
        }).on('error', reject);
    });
}

let ytdlpPromise = null;
let ytdlpTimerApagar = null;

function apagarYtDlp() {
    try { fs.rmSync(YTDLP_PASTA, { recursive: true, force: true }); } catch {}
    ytdlpPromise = null;
}
function agendarApagarYtDlp() {
    if (ytdlpTimerApagar) clearTimeout(ytdlpTimerApagar);
    ytdlpTimerApagar = setTimeout(apagarYtDlp, YTDLP_APAGAR_APOS_MS);
    if (ytdlpTimerApagar.unref) ytdlpTimerApagar.unref();
}
process.once('exit', () => { try { fs.rmSync(YTDLP_PASTA, { recursive: true, force: true }); } catch {} });

function garantirYtDlp() {
    // Se o admin definiu um binário próprio no config, respeita.
    const bin = config.MUSICA?.BINARIO;
    if (bin && bin !== 'yt-dlp') return Promise.resolve(bin);

    if (ytdlpPromise) { agendarApagarYtDlp(); return ytdlpPromise; }

    ytdlpPromise = (async () => {
        try { fs.mkdirSync(YTDLP_PASTA, { recursive: true }); } catch {}
        agendarApagarYtDlp();
        let existe = fs.existsSync(YTDLP_PATH);
        let velho = false;
        if (existe) {
            try { velho = Date.now() - fs.statSync(YTDLP_PATH).mtimeMs > YTDLP_MAX_IDADE_MS; } catch {}
            if (!velho) return YTDLP_PATH;
        }

        console.log(existe ? '🔄 Atualizando yt-dlp...' : '⬇️ Baixando yt-dlp...');
        const temp = YTDLP_PATH + '.novo';
        try {
            await baixarArquivo(YTDLP_URL, temp);
            fs.chmodSync(temp, 0o755);
            fs.renameSync(temp, YTDLP_PATH);
            console.log('✅ yt-dlp pronto em ' + YTDLP_PATH);
        } catch (erro) {
            try { fs.unlinkSync(temp); } catch {}
            console.log('❌ Falha ao baixar yt-dlp: ' + erro.message);
            if (!existe) {
                ytdlpPromise = null; // tenta de novo na próxima vez
                throw new Error('yt-dlp não está instalado e não consegui baixar: ' + erro.message);
            }
        }
        return YTDLP_PATH;
    })();

    return ytdlpPromise;
}

// Apaga sobras de downloads que ficaram no meio (ex.: bot caiu) com mais de 30 min.
try {
    const limiteSobras = Date.now() - 30 * 60 * 1000;
    for (const nome of fs.readdirSync(__dirname)) {
        if (!/^\d{10,}_[a-z0-9]+/i.test(nome)) continue;
        const caminho = path.join(__dirname, nome);
        try { if (fs.statSync(caminho).mtimeMs < limiteSobras) fs.rmSync(caminho, { force: true }); } catch {}
    }
} catch {}

// Já começa a baixar quando o bot liga (não trava nada se falhar).
if (config.MUSICA?.USAR_API === false) garantirYtDlp().catch(() => {});

function comandoBase() {

    const extra =
        config.MUSICA?.ARGS_EXTRA
            ? ` ${config.MUSICA.ARGS_EXTRA}`
            : "";

    const binConfig = config.MUSICA?.BINARIO;
    const bin = (binConfig && binConfig !== 'yt-dlp')
        ? binConfig
        : (fs.existsSync(YTDLP_PATH) ? `"${YTDLP_PATH}"` : 'yt-dlp');

    const cookies = COOKIES_PATH ? ` --cookies "${COOKIES_PATH}"` : "";

    return `${bin} --js-runtimes node${cookies}${extra}`;
}

// =================================================
// 🔠 BOLD
// =================================================

function toBold(str) {

    const BASE_UPPER = 0x1D400;
    const BASE_LOWER = 0x1D41A;
    const BASE_DIGIT = 0x1D7CE;

    return String(str)
        .normalize('NFD')
        .split('')
        .map(ch => {

            const code =
                ch.charCodeAt(0);

            if (
                code >= 65 &&
                code <= 90
            ) {
                return String.fromCodePoint(
                    BASE_UPPER +
                    code - 65
                );
            }

            if (
                code >= 97 &&
                code <= 122
            ) {
                return String.fromCodePoint(
                    BASE_LOWER +
                    code - 97
                );
            }

            if (
                code >= 48 &&
                code <= 57
            ) {
                return String.fromCodePoint(
                    BASE_DIGIT +
                    code - 48
                );
            }

            return ch;

        })
        .join('');
}

// =================================================
// ⏱️ DURAÇÃO
// =================================================

function formatDuration(s) {
    const segundos = Number(s);
    if (!Number.isFinite(segundos) || segundos <= 0) return "—";

    const m = Math.floor(segundos / 60);

    const r = Math.floor(segundos % 60);

    return (
        String(m).padStart(2, '0') +
        ":" +
        String(r).padStart(2, '0')
    );
}

// =================================================
// 👁️ VISUALIZAÇÕES
// =================================================

function formatViews(n) {
    const valor = converterViews(n);
    if (!Number.isFinite(valor) || valor <= 0) return null;
    return Math.floor(valor).toLocaleString('pt-BR');
}

// =================================================
// 📅 DATA
// =================================================

function formatUploadDate(dateStr) {

    if (
        !dateStr ||
        String(dateStr).length !== 8
    ) {
        return "—";
    }

    const ano =
        String(dateStr).slice(0, 4);

    const mes =
        String(dateStr).slice(4, 6);

    const dia =
        String(dateStr).slice(6, 8);

    return `${dia}/${mes}/${ano}`;
}

// =================================================
// 🕐 HORA
// =================================================

function formatUploadTime(timestamp) {

    if (!timestamp) {
        return null;
    }

    try {

        return new Date(
            timestamp * 1000
        ).toLocaleTimeString(
            'pt-BR',
            {
                hour: '2-digit',
                minute: '2-digit'
            }
        );

    } catch {

        return null;
    }
}

// =================================================
// 🖼️ IMAGEM
// =================================================

function baixarImagem(url) {

    return new Promise(
        (resolve, reject) => {

            if (!url) {
                return reject(
                    new Error(
                        "URL da imagem vazia"
                    )
                );
            }

            https.get(
                url,
                res => {

                    if (
                        res.statusCode !== 200
                    ) {
                        return reject(
                            new Error(
                                `HTTP ${res.statusCode}`
                            )
                        );
                    }

                    const chunks = [];

                    res.on(
                        'data',
                        chunk => {
                            chunks.push(chunk);
                        }
                    );

                    res.on(
                        'end',
                        () => {

                            resolve(
                                Buffer.concat(
                                    chunks
                                )
                            );

                        }
                    );

                }
            ).on(
                'error',
                reject
            );
        }
    );
}

// =================================================
// ⏱️ LIMITE PARA OPERAÇÕES AUXILIARES
// =================================================
// Evita que capa, foto de contexto ou metadados do grupo deixem o
// comando pendurado depois que o áudio já foi entregue.
function comTimeout(promessa, tempoMs, valorFallback = null) {
    return Promise.race([
        Promise.resolve(promessa).catch(() => valorFallback),
        new Promise(resolve => {
            setTimeout(() => resolve(valorFallback), tempoMs);
        })
    ]);
}

// =================================================
// ⚙️ EXEC
// =================================================

function execPromise(
    comando,
    timeoutMs,
    ctl = null
) {

    return new Promise(
        (resolve, reject) => {

            // 🧹 console limpo: não imprime mais a linha gigante do comando do yt-dlp
            if (process.env.DEBUG_MUSICA) console.log(`▶️ Comando: ${comando}`);

            // Com "ctl", o comando roda com "exec" na frente: o shell é
            // substituído pelo yt-dlp, então cancelar mata o processo de verdade.
            const filho = exec(
                ctl ? `exec ${comando}` : comando,
                {
                    maxBuffer:
                        1024 * 1024 * 30,

                    timeout:
                        timeoutMs
                },

                (
                    err,
                    stdout,
                    stderr
                ) => {

                    if (err) {

                        const detalhe =
                            (
                                stderr ||
                                err.message ||
                                ""
                            )
                            .trim()
                            .split('\n')
                            .filter(Boolean)
                            .slice(-3)
                            .join(' | ')
                            .slice(0, 800);

                        return reject(
                            new Error(
                                detalhe ||
                                "Falha no comando."
                            )
                        );
                    }

                    resolve({
                        stdout:
                            stdout || "",

                        stderr:
                            stderr || ""
                    });
                }
            );
            if (ctl) ctl.filho = filho;
        }
    );
}

// =================================================
// 🧹 LIMPEZA
// =================================================

function limparArquivos(
    template
) {

    // Igual ao encontrarArquivo: limpa QUALQUER arquivo com esse nome de
    // template, seja qual for a extensão que o yt-dlp tenha usado —
    // assim não sobra lixo de tentativas que falharam no meio do caminho.
    const pasta =
        path.dirname(template);

    const prefixo =
        path.basename(template);

    let arquivos = [];

    try {
        arquivos =
            fs.readdirSync(pasta);
    } catch {
        return;
    }

    for (
        const nome of arquivos
    ) {

        if (
            !nome.startsWith(prefixo)
        ) continue;

        try {
            fs.unlinkSync(
                path.join(pasta, nome)
            );
        } catch {}
    }
}

// =================================================
// ✂️ GARANTE QUE SÓ VAI ÁUDIO (sem vídeo grudado)
// =================================================
//
// Alguns clientes do YouTube (o "android"/"ios" usados aqui pra driblar
// bloqueio) às vezes não expõem uma trilha de áudio separada — nesse
// caso o fallback de formato escolhido baixe o VÍDEO inteiro junto
// (muito mais pesado, é por isso que às vezes a música demora mais pra
// enviar: o arquivo é maior do que precisa). Aqui a gente confere se
// veio vídeo junto e, se vier, tira só o áudio com cópia direta (sem
// recodificar — é rápido) antes de mandar pro WhatsApp.
async function garantirSoAudio(caminho) {
    // O WhatsApp/Baileys aceita os formatos de áudio entregues pelo yt-dlp
    // (m4a/webm/opus/mp3). Não recodificar: isso elimina a espera extra do
    // ffmpeg e preserva o arquivo original.
    if (!caminho || !fs.existsSync(caminho)) throw new Error("Arquivo de áudio não encontrado.");
    if (fs.statSync(caminho).size < 5000) throw new Error("Arquivo de áudio baixado está vazio ou incompleto.");
    return caminho;
}

// =================================================
// 🔎 ACHA ARQUIVO
// =================================================

function encontrarArquivo(
    template,
    modo
) {

    // Em vez de só procurar uma lista fixa de extensões (que pode não
    // bater com o container que aquele cliente específico do YouTube
    // devolveu), procura QUALQUER arquivo gerado com esse nome de
    // template, ignorando só os arquivos que sabemos que não são mídia
    // final (.part, .ytdl, .json, .description são sobras do yt-dlp).
    const pasta =
        path.dirname(template);

    const prefixo =
        path.basename(template);

    const IGNORAR = [
        '.part',
        '.ytdl',
        '.json',
        '.description',
        '.info.json',
        '.jpg',
        '.jpeg',
        '.png',
        '.webp',
        '.vtt',
        '.ass',
        '.srt'
    ];

    let arquivos = [];

    try {
        arquivos =
            fs.readdirSync(pasta);
    } catch {
        return null;
    }

    for (
        const nome of arquivos
    ) {

        if (
            !nome.startsWith(prefixo)
        ) continue;

        if (
            IGNORAR.some(
                ext => nome.endsWith(ext)
            )
        ) continue;

        const caminho =
            path.join(pasta, nome);

        try {

            if (
                fs.statSync(caminho).size >= 5000
            ) {

                return caminho;
            }

        } catch {}
    }

    return null;
}

// =================================================
// 🔠 RÓTULOS
// =================================================

const L = {

    erroSemBusca:
        toBold("ERRO — SEM BUSCA"),

    motivo:
        toBold("MOTIVO"),

    comoUsar:
        toBold("COMO USAR"),

    video:
        toBold("VÍDEO"),

    documento:
        toBold("DOCUMENTO"),

    erroDownload:
        toBold("ERRO NO DOWNLOAD"),

    busca:
        toBold("BUSCA"),

    solicitadoPor:
        toBold("SOLICITADO POR"),

    info:
        toBold("INFO"),

    musicaEncontrada:
        toBold("MÚSICA ENCONTRADA"),

    musica:
        toBold("MÚSICA"),

    cantor:
        toBold("CANTOR"),

    canal:
        toBold("CANAL"),

    visualizacoes:
        toBold("VISUALIZAÇÕES"),

    publicadoEm:
        toBold("PUBLICADO EM"),

    musicaEnviada:
        toBold("MÚSICA ENVIADA"),

    nagatoroBot:
        toBold("NAGATORO")
};

const LINHA =
    "━━━━━━━━━━━━━━━━━━━━";

// =================================================
// CONTROLE DE REFERÊNCIA
// =================================================

let aguardandoReferencia = null;

exports.setReferenciaEspera =
    ref => {

        aguardandoReferencia =
            ref;
    };

// =================================================
// 🔗 RESOLVE LINK CURTO DO TIKTOK
// =================================================

function resolverIdentidadeSolicitante(msg) {
    const pushName = String(msg?.pushName || "").trim();
    const key = msg?.key || {};
    const candidatos = [
        key.participantAlt,
        key.remoteJidAlt,
        key.participant,
        key.remoteJid
    ].filter(Boolean);

    const jidNumero = candidatos.find(jid =>
        /@(s\.whatsapp\.net|c\.us)$/i.test(String(jid))
    );

    const numero = jidNumero
        ? String(jidNumero).split("@")[0].replace(/\D/g, "")
        : "";

    const nome = pushName || (numero ? `+${numero}` : "Usuário");
    const exibicao = numero && pushName
        ? `${pushName} (+${numero})`
        : nome;

    return {
        nome,
        exibicao,
        numero,
        jid: jidNumero || candidatos[0] || ""
    };
}

function resolverRedirect(url, tentativas = 0) {
    return new Promise((resolve, reject) => {
        if (tentativas > 5) return resolve(url);

        let req;
        try {
            req = https.get(url, {
                headers: {
                    "user-agent": "Mozilla/5.0 (Linux; Android 10) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36"
                }
            }, res => {
                const codigo = res.statusCode || 0;
                const destino = res.headers.location;
                res.resume();

                if (codigo >= 300 && codigo < 400 && destino) {
                    const proximo = new URL(destino, url).toString();
                    return resolverRedirect(proximo, tentativas + 1)
                        .then(resolve)
                        .catch(reject);
                }

                resolve(url);
            });
            req.on("error", () => resolve(url));
            req.setTimeout(12000, () => {
                req.destroy();
                resolve(url);
            });
        } catch {
            resolve(url);
        }
    });
}

// =================================================
// 🎵 COMANDO PRINCIPAL
// =================================================


// =================================================
// 🧠 RESULTADOS PENDENTES DO /PLAY
// =================================================
// Guarda somente os dados necessários para que o callback saiba qual
// resultado foi escolhido. Expira sozinho para não acumular memória.
const resultadosPlay = new Map();
const TEMPO_RESULTADO_PLAY = 10 * 60 * 1000;

function criarTokenPlay() {
    return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

function salvarResultadoPlay(dados) {
    const token = criarTokenPlay();
    resultadosPlay.set(token, {
        ...dados,
        criadoEm: Date.now()
    });

    setTimeout(() => {
        resultadosPlay.delete(token);
    }, TEMPO_RESULTADO_PLAY);

    return token;
}

function limparNomeArquivo(nome, fallback = "arquivo") {
    const limpo = String(nome || fallback)
        .replace(/[<>:"/\\|?*]/g, "")
        .replace(/\s+/g, " ")
        .trim();

    return limpo || fallback;
}

function extrairJsonsYtDlp(stdout) {
    const saida = [];
    const linhas = String(stdout || "")
        .split("\n")
        .map(l => l.trim())
        .filter(Boolean);

    for (const linha of linhas) {
        try {
            const obj = JSON.parse(linha);
            if (obj && typeof obj === "object") saida.push(obj);
        } catch {}
    }
    return saida;
}

function extrairJsonYtDlp(stdout) {
    const lista = extrairJsonsYtDlp(stdout);
    return lista.length ? lista[lista.length - 1] : null;
}

// =================================================
// 🖼️ CAPA DA MÚSICA (thumbnail)
// =================================================
// Com --flat-playlist o yt-dlp quase sempre devolve só a lista "thumbnails"
// (e não o campo "thumbnail"), então a capa nunca aparecia. Aqui a gente
// monta uma lista de endereços possíveis e tenta um por um, sempre
// terminando na miniatura oficial do YouTube (i.ytimg.com), que existe
// para qualquer vídeo.
function listarUrlsCapa(info) {
    const urls = [];
    const add = (u) => {
        if (typeof u === 'string' && /^https?:\/\//i.test(u) && !urls.includes(u)) urls.push(u);
    };

    // 🖼️ primeiro a capa 16:9 grande (sem faixa preta); se não existir, segue pras outras
    const idCapa = info?.id || info?.display_id;
    if (idCapa && /^[A-Za-z0-9_-]{11}$/.test(String(idCapa))) add(`https://i.ytimg.com/vi/${idCapa}/maxresdefault.jpg`);
    add(info?.thumbnail);

    if (Array.isArray(info?.thumbnails)) {
        const jpgs = info.thumbnails
            .filter(t => t && typeof t.url === 'string' && /\.jpe?g(\?|$)/i.test(t.url))
            .sort((a, b) => (Number(b.width || 0) * Number(b.height || 0)) - (Number(a.width || 0) * Number(a.height || 0)));
        jpgs.forEach(t => add(t.url));
    }

    const id = info?.id || info?.display_id;
    if (id && /^[A-Za-z0-9_-]{11}$/.test(String(id))) {
        add(`https://i.ytimg.com/vi/${id}/hqdefault.jpg`);
        add(`https://i.ytimg.com/vi/${id}/mqdefault.jpg`);
    }

    return urls;
}

async function baixarCapaMusica(info) {
    for (const url of listarUrlsCapa(info)) {
        const buffer = await comTimeout(baixarImagem(url), 8000, null);
        if (Buffer.isBuffer(buffer) && buffer.length > 2000) return buffer;
    }
    return null;
}

function textoYoutubei(valor, fallback = '') {
    if (valor == null) return fallback;
    try {
        const texto = String(valor).trim();
        return texto || fallback;
    } catch {
        return fallback;
    }
}

function numeroVisualizacoesYoutubei(valor) {
    const texto = textoYoutubei(valor).toLowerCase().normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
    // O short_view_count pode conter texto de antiguidade (ex.: "4 years ago").
    // Exija explicitamente "views/visualizações" para nunca converter esse 4 em views.
    const encontrado = texto.match(/([\d.,]+)\s*(mil|mi|bi|k|m|b)?\s*(?:de\s+)?(?:visualizacoes|views?)\b/i);
    if (!encontrado) return 0;

    const sufixos = { k: 1e3, m: 1e6, b: 1e9, mil: 1e3, mi: 1e6, bi: 1e9 };
    let numero = encontrado[1];
    if (numero.includes(',') && numero.includes('.')) {
        numero = numero.lastIndexOf(',') > numero.lastIndexOf('.')
            ? numero.replace(/\./g, '').replace(',', '.')
            : numero.replace(/,/g, '');
    } else if (numero.includes(',')) {
        // "12,345" (inglês, sem sufixo) é milhar; "1,2" (com mi/mil/k/m) é decimal
        numero = (!encontrado[2] && /^\d{1,3}(,\d{3})+$/.test(numero))
            ? numero.replace(/,/g, '')
            : numero.replace(',', '.');
    } else if (!encontrado[2] && /\.\d{3}$/.test(numero)) {
        numero = numero.replace(/\./g, '');
    }
    const base = Number(numero);
    return Number.isFinite(base) ? Math.round(base * (sufixos[encontrado[2]] || 1)) : 0;
}

// Converte QUALQUER formato de views em número inteiro certo.
// Ponto/vírgula como separador de milhar ("381.821", "1.234.567", "12,345") não vira decimal.
function converterViews(valor) {
    if (typeof valor === 'number') return Number.isFinite(valor) && valor > 0 ? Math.floor(valor) : 0;
    const t = textoYoutubei(valor).toLowerCase().trim();
    if (!t) return 0;
    if (/^\d+$/.test(t)) return Number(t);
    if (/^\d{1,3}([.,\s]\d{3})+$/.test(t)) return Number(t.replace(/[.,\s]/g, ''));
    return numeroVisualizacoesYoutubei(/views?|visualiza/.test(t) ? t : `${t} views`);
}

function segundosYoutubei(item) {
    const duracao = item?.duration;
    if (duracao && typeof duracao === 'object' && duracao.seconds != null) {
        return Number(duracao.seconds) || 0;
    }
    const texto = textoYoutubei(duracao || item?.length_text);
    const partes = texto.split(':').map(Number);
    if (!partes.length || partes.some(Number.isNaN)) return 0;
    return partes.length === 3
        ? partes[0] * 3600 + partes[1] * 60 + partes[2]
        : partes.length === 2 ? partes[0] * 60 + partes[1] : partes[0] || 0;
}

function normalizarResultadoYoutubei(item, busca) {
    const videoId = item?.video_id || item?.videoId || item?.id;
    if (!videoId) return null;

    const pagina = `https://www.youtube.com/watch?v=${videoId}`;
    const thumbnail = item?.best_thumbnail?.url || item?.thumbnails?.[0]?.url || null;
    const titulo = textoYoutubei(item?.title, busca);
    const autor = textoYoutubei(item?.author?.name || item?.author, '—');
    const publicado = textoYoutubei(item?.published, '');
    const viewsPrimarias = typeof item?.view_count === 'number'
        ? (Number.isFinite(item.view_count) ? Math.max(0, Math.floor(item.view_count)) : 0)
        : /^\d+$/.test(String(item?.view_count || '').trim())
            ? Number(item.view_count)
            : numeroVisualizacoesYoutubei(item?.view_count);
    const visualizacoes = viewsPrimarias || numeroVisualizacoesYoutubei(item?.short_view_count);

    return {
        id: videoId,
        webpage_url: pagina,
        title: titulo,
        uploader: autor,
        channel: autor,
        duration: segundosYoutubei(item),
        view_count: visualizacoes,
        thumbnail,
        upload_date: null,
        timestamp: null,
        // Mantém a informação textual disponível sem interferir no download.
        description: publicado
    };
}

async function pesquisarResultadoYoutubei(busca, limite = 5) {
    const yt = await obterYoutubei();
    const pesquisa = await yt.search(busca, { type: 'video' });
    const maximo = Math.max(1, Math.min(Number(limite) || 5, 30));
    const candidatos = Array.from(pesquisa?.results || [])
        .map(item => normalizarResultadoYoutubei(item, busca))
        .filter(Boolean)
        .slice(0, maximo);

    if (!candidatos.length) {
        throw new Error('youtubei.js não retornou vídeos válidos.');
    }
    return { ...candidatos[0], candidatos };
}

async function pesquisarResultadoYtDlp(busca, limite = 5) {
    await garantirYtDlp();
    const link = busca.match(/https?:\/\/[^\s]+/i)?.[0]?.replace(/[),.;]+$/, "");
    const alvo = link
        ? link
        : `ytsearch${Math.max(1, Math.min(Number(limite) || 5, 30))}:${busca.replace(/"/g, '\\"')}`;

    const comando =
        `${comandoBase()} "${alvo}" ` +
        `--flat-playlist --playlist-end ${Math.max(1, Math.min(Number(limite) || 5, 30))} --skip-download ` +
        `--no-warnings --print-json`;

    const { stdout } = await execPromise(comando, 30000);
    const infos = extrairJsonsYtDlp(stdout);
    if (!infos.length) {
        throw new Error("Não encontrei informações para esse resultado.");
    }

    const candidatos = infos.map(info => {
        const videoId = info.id || info.display_id;
        const pagina = info.webpage_url ||
            (videoId ? `https://www.youtube.com/watch?v=${videoId}` : null);
        if (!pagina) return null;
        return {
            ...info,
            webpage_url: pagina,
            title: info.title || busca,
            uploader: info.uploader || info.channel || "—",
            channel: info.channel || info.uploader || "—",
            duration: Number(info.duration || 0),
            view_count: converterViews(info.view_count),
            thumbnail: listarUrlsCapa({ ...info, id: videoId })[0] || null,
            upload_date: info.upload_date || null,
            timestamp: info.timestamp || null
        };
    }).filter(Boolean);

    if (!candidatos.length) {
        throw new Error("Os resultados não possuem endereços de mídia válidos.");
    }

    return { ...candidatos[0], candidatos };
}

// Link do YouTube → dados do vídeo SEM yt-dlp (youtubei.js; se falhar, segue só com o ID).
async function resolverLinkYoutube(busca) {
    const link = busca.match(/https?:\/\/[^\s]+/i)?.[0]?.replace(/[),.;]+$/, "") || busca;
    const id = extrairIdYoutube(link);
    if (!id) throw new Error('Por enquanto o /play só aceita link do YouTube ou o nome da música.');
    let titulo = 'Vídeo do YouTube', autor = '—', duracao = 0, views = 0, capa = null;
    try {
        const yt = await obterYoutubei();
        const info = await Promise.race([
            yt.getBasicInfo(id),
            new Promise((_, rej) => setTimeout(() => rej(new Error('demorou')), 12000))
        ]);
        const b = info?.basic_info || {};
        titulo = b.title || titulo;
        autor = b.author || b.channel?.name || autor;
        duracao = Number(b.duration || 0);
        views = converterViews(b.view_count);
        capa = b.thumbnail?.[0]?.url || null;
    } catch (e) { console.log('🔎 [youtubei.js] Não consegui os detalhes do link, seguindo só com o ID:', e.message); }
    const item = {
        id, webpage_url: `https://www.youtube.com/watch?v=${id}`, title: titulo,
        uploader: autor, channel: autor, duration: duracao, view_count: views,
        thumbnail: capa || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
        upload_date: null, timestamp: null
    };
    return { ...item, candidatos: [item] };
}

async function pesquisarResultado(busca, limite = 5) {
    const apiLigada = config.MUSICA?.USAR_API !== false;
    // Link do YouTube: com a API ligada, resolve sem yt-dlp. Links de outros sites (TikTok, Instagram, Kwai...) seguem o fluxo antigo.
    if (apiLigada && extrairIdYoutube(busca.match(/https?:\/\/[^\s]+/i)?.[0] || '')) return resolverLinkYoutube(busca);
    // URLs já informadas continuam sendo resolvidas pelo fluxo original.
    if (!/https?:\/\/[^\s]+/i.test(busca)) {
        const tentativas = apiLigada ? 2 : 1;
        for (let i = 1; i <= tentativas; i++) {
            try {
                const resultado = await Promise.race([
                    pesquisarResultadoYoutubei(busca, limite),
                    new Promise((_, rejeitar) => setTimeout(
                        () => rejeitar(new Error('youtubei.js demorou demais.')),
                        12000
                    ))
                ]);
                console.log('🔎 [youtubei.js] Busca concluída.');
                return resultado;
            } catch (erroYoutubei) {
                console.log(`🔎 [youtubei.js] Falhou (${i}/${tentativas}): ${erroYoutubei.message}`);
                youtubeiInstanciaPromise = null; // recria a sessão na próxima tentativa
            }
        }
    }

    if (config.MUSICA?.USAR_API !== false && !/https?:\/\/[^\s]+/i.test(busca)) {
        // youtubei.js não achou nada: tenta a busca do yt-dlp antes de desistir.
        // Para desligar essa reserva: config.MUSICA.BUSCA_YTDLP_RESERVA = false
        if (config.MUSICA?.BUSCA_YTDLP_RESERVA !== false) {
            try {
                const reserva = await pesquisarResultadoYtDlp(busca, limite);
                console.log('🔎 [yt-dlp] Busca de reserva concluída.');
                return reserva;
            } catch (erroReserva) {
                console.log('🔎 [yt-dlp] Busca de reserva falhou:', erroReserva.message);
            }
        }
        throw new Error('Não consegui pesquisar agora. Tente de novo em instantes.');
    }
    return pesquisarResultadoYtDlp(busca, limite);
}

function formatarInfoPlay(info) {
    const duracao = formatDuration(info.duration);
    const visualizacoes = formatViews(info.view_count);

    let data = "";
    if (info.upload_date) {
        data = formatUploadDate(info.upload_date);
        if (info.timestamp) {
            const hora = formatUploadTime(info.timestamp);
            if (hora) data += ` às ${hora}`;
        }
    }

    return [
        `🎵 *${info.title || "Sem título"}*`,
        `👤 ${info.uploader || info.channel || "—"}`,
        `📺 ${info.channel || info.uploader || "—"}`,
        `⏱️ ${duracao || "—"}`,
        visualizacoes && visualizacoes !== "0" ? `👁️ ${visualizacoes}` : null,
        data ? `📅 ${data}` : null
    ].filter(Boolean).join("\n");
}


// =================================================
// 🎲 MÚSICA ALEATÓRIA — categorias + artistas
// =================================================
const RANDOM_MUSIC_FILE = path.join(__dirname, "../dados/musicas-aleatorias.json");

// 12 estilos para deixar o sorteio realmente variado.
// Os artistas são usados como fonte da pesquisa; o histórico evita
// que a mesma música seja entregue novamente para o mesmo artista.
const RANDOM_MUSIC_CATEGORIES = {
    sertanejo: {
        nome: '🎤 SERTANEJO',
        artistas: [
            'Chitãozinho & Xororó', 'Zezé Di Camargo & Luciano', 'Leonardo',
            'Bruno & Marrone', 'Jorge & Mateus', 'Henrique & Juliano',
            'Maiara & Maraisa', 'Gusttavo Lima', 'Luan Santana', 'Marília Mendonça',
            'Eduardo Costa', 'Murilo Huff', 'Zé Neto & Cristiano', 'Panda',
            'Danilo & Davi', 'Diego & Victor Hugo', 'Felipe & Rodrigo',
            'Gustavo Mioto', 'Ana Castela', 'Léo Foguete'
        ]
    },
    modao: {
        nome: '🤠 MODÃO',
        artistas: [
            'Milionário & José Rico', 'Trio Parada Dura', 'Tião Carreiro & Pardinho',
            'Barrerito', 'Mato Grosso & Mathias', 'Chrystian & Ralf',
            'João Mineiro & Marciano', 'Liu & Léu', 'Pedro Bento & Zé da Estrada',
            'Zilo & Zalo'
        ]
    },
    funk: {
        nome: '🔥 FUNK',
        artistas: [
            'MC Ryan SP', 'MC IG', 'MC Hariel', 'MC PH', 'MC Kevin',
            'MC Livinho', 'MC Poze do Rodo', 'MC Cabelinho', 'MC Paiva',
            'MC Daniel', 'MC Meno K', 'MC Negão Original', 'MC Tuto',
            'MC Luuky', 'MC GP', 'MC Don Juan', 'MC Leozinho ZS',
            'MC Joãozinho VT', 'MC GW', 'MC Lele JP'
        ]
    },
    pagode: {
        nome: '🥁 PAGODE',
        artistas: [
            'Sorriso Maroto', 'Ferrugem', 'Dilsinho', 'Menos é Mais',
            'Grupo Revelação', 'Pixote', 'Turma do Pagode', 'Péricles',
            'Thiaguinho', 'Belo'
        ]
    },
    samba: {
        nome: '🎶 SAMBA',
        artistas: [
            'Zeca Pagodinho', 'Martinho da Vila', 'Beth Carvalho', 'Arlindo Cruz',
            'Jorge Aragão', 'Paulinho da Viola', 'Alcione', 'Diogo Nogueira',
            'Neguinho da Beija-Flor', 'Clara Nunes'
        ]
    },
    forro: {
        nome: '🪗 FORRÓ',
        artistas: [
            'Luiz Gonzaga', 'Dominguinhos', 'Wesley Safadão', 'Calcinha Preta',
            'Limão com Mel', 'Aviões do Forró', 'Mastruz com Leite',
            'Solange Almeida', 'Zé Vaqueiro', 'Tarcísio do Acordeon',
            'Mulekes de Brasília', 'Nattan', 'Mari Fernandez'
        ]
    },
    piseiro: {
        nome: '🎹 PISEIRO',
        artistas: [
            'João Gomes', 'Vitor Fernandes', 'Barões da Pisadinha',
            'Felipe Amorim', 'Zé Felipe', 'Iguinho e Lulinha',
            'Guilherme Silva', 'Thiago Paredão', 'Manu Bahtidão',
            'Lauana Prado'
        ]
    },
    mpb: {
        nome: '🎼 MPB',
        artistas: [
            'Djavan', 'Tim Maia', 'Caetano Veloso', 'Gilberto Gil',
            'Milton Nascimento', 'Jorge Ben Jor', 'Elis Regina',
            'Cássia Eller', 'Ana Carolina', 'Marisa Monte'
        ]
    },
    rock: {
        nome: '🎸 ROCK BR',
        artistas: [
            'Legião Urbana', 'Charlie Brown Jr.', 'Capital Inicial',
            'Titãs', 'Engenheiros do Hawaii', 'Skank', 'Raimundos',
            'O Rappa', 'Detonautas', 'Pitty'
        ]
    },
    rap_trap: {
        nome: '🎤 RAP / TRAP',
        artistas: [
            'Racionais MCs', 'Emicida', 'Criolo', 'Matuê', 'Orochi',
            'L7NNON', 'Filipe Ret', 'Xamã', 'Veigh', 'KayBlack',
            'Oruam', 'WIU', 'TZ da Coronel', 'Yunk Vino', 'J. Eskine',
            'Froid', 'Major RD', 'Borges'
        ]
    },
    pop: {
        nome: '✨ POP',
        artistas: [
            'Michael Jackson', 'Bruno Mars', 'The Weeknd', 'Ed Sheeran',
            'Adele', 'Rihanna', 'Taylor Swift', 'Lady Gaga',
            'Justin Bieber', 'Shakira'
        ]
    },
    hits_jovens: {
        nome: '🎧 HITS JOVENS',
        artistas: [
            'Jão', 'Simone Mendes', 'Luan Pereira', 'Grelo',
            'Matheus Fernandes', 'Manu', 'Duda Beat', 'Mumuzinho',
            'Pedro Sampaio', 'MC Kako', 'MC Vine7', 'MC Jvila',
            'MC Rodrigo do CN', 'Mc Paiva ZS'
        ]
    },
    ninar: {
        nome: '🌙 MÚSICA PARA NINAR',
        artistas: [
            'Canções de Ninar', 'Músicas para Bebê', 'Instrumental para Dormir',
            'Piano para Dormir', 'Lullaby', 'Música Relaxante'
        ]
    },
    francildo: {
        nome: '🎙️ FRANCILDO SILVA',
        artistas: ['Francildo Silva']
    },
    gospel: {
        nome: '🙏 GOSPEL',
        artistas: [
            'Aline Barros', 'Fernandinho', 'Anderson Freire', 'Gabriela Rocha',
            'Bruna Karla', 'Thalles Roberto', 'Damares', 'Isadora Pompeo',
            'Kemuel', 'Preto no Branco'
        ]
    }
};

function lerHistoricoMusicaAleatoria() {
    try {
        if (!fs.existsSync(RANDOM_MUSIC_FILE)) return {};
        const dados = JSON.parse(fs.readFileSync(RANDOM_MUSIC_FILE, 'utf8'));
        return dados && typeof dados === 'object' ? dados : {};
    } catch {
        return {};
    }
}

function salvarHistoricoMusicaAleatoria(db) {
    try {
        fs.writeFileSync(RANDOM_MUSIC_FILE, JSON.stringify(db, null, 2));
    } catch (erro) {
        console.error('⚠️ Não consegui salvar histórico da música aleatória:', erro.message);
    }
}

function normalizarHistoricoAleatorio(historico, chave) {
    const valor = historico[chave];
    if (Array.isArray(valor)) return valor;
    if (valor && typeof valor === 'object' && Array.isArray(valor.musicas)) {
        return valor.musicas;
    }
    return [];
}

function registrarMusicaAleatoriaBaixada(historico, chave, info) {
    const anteriores = normalizarHistoricoAleatorio(historico, chave);
    const url = String(info?.webpage_url || info?.url || '').trim();
    if (!url) return;
    const registro = {
        url,
        id: info?.id || info?.display_id || null,
        titulo: info?.title || 'Sem título',
        baixadaEm: new Date().toISOString()
    };
    historico[chave] = [
        ...anteriores.filter(item => {
            const antigoUrl = typeof item === 'string' ? item : item?.url;
            return antigoUrl !== url;
        }),
        registro
    ].slice(-200);
    salvarHistoricoMusicaAleatoria(historico);
}


exports.menuMusicaAleatoria = async function(sock, msg) {
    const { enviarListaWhatsApp } = require('../menuBotoes/menuBotoes');
    const entradas = Object.entries(RANDOM_MUSIC_CATEGORIES);
    const rows = entradas.map(([id, cat]) => ({
        id: `musica_random_cat:${id}`,
        title: cat.nome,
        description: `${cat.artistas.length} artistas disponíveis`
    }));
    return enviarListaWhatsApp(sock, msg.key.remoteJid, {
        text: `🎲 *MÚSICAS ALEATÓRIAS*\n\nEscolha um estilo. Depois escolha o cantor e o bot sorteia a música.\n📚 ${entradas.length} categorias disponíveis`,
        title: '🎵 MÚSICAS ALEATÓRIAS',
        footer: config.BOT_NAME || 'Nagatoro',
        quoted: msg,
        sections: [{ title: 'ESTILOS MUSICAIS', rows }]
    });
};

exports.processarMusicaAleatoriaBotao = async function(sock, msg, idBotao) {
    const id = String(idBotao || '');

    if (id.startsWith('musica_random_cat:')) {
        const categoria = id.split(':')[1];
        const cat = RANDOM_MUSIC_CATEGORIES[categoria];
        if (!cat) return false;

        const { enviarListaWhatsApp } = require('../menuBotoes/menuBotoes');
        const rows = cat.artistas.map((artista, i) => ({
            id: `musica_random_artist:${categoria}:${i}`,
            title: `🎵 ${artista}`,
            description: 'Sortear uma música desse cantor'
        }));
        rows.push({ id: 'musica_random_menu', title: '↩️ CATEGORIAS', description: 'Voltar aos estilos' });
        return enviarListaWhatsApp(sock, msg.key.remoteJid, {
            text: `${cat.nome}\n\nEscolha o cantor para sortear uma música:\n📚 ${cat.artistas.length} artistas disponíveis`,
            title: cat.nome, footer: config.BOT_NAME || 'Nagatoro', quoted: msg,
            sections: [{ title: 'CANTORES', rows }]
        });
    }

    if (id === 'musica_random_menu') return exports.menuMusicaAleatoria(sock, msg);

    if (id.startsWith('musica_random_artist:')) {
        const [, categoria, indiceStr] = id.split(':');
        const cat = RANDOM_MUSIC_CATEGORIES[categoria];
        const indice = Number(indiceStr);
        const artista = cat?.artistas?.[indice];
        if (!artista) return false;

        const remetente = msg.key.participant || msg.key.remoteJid;

        try {
            // 🌙 NINAR: nunca procurar/baixar vídeos longos de horas.
            // Esse era o motivo das canções de ninar demorarem vários minutos:
            // buscas genéricas retornavam vídeos de 1h/2h e o yt-dlp baixava
            // todo o áudio antes de enviar. Para essa categoria usamos
            // pesquisas focadas em faixas curtas e limitamos a duração.
            const ehNinar = categoria === 'ninar';
            const consultaArtista = ehNinar
                ? `${artista} 5 minutos curta`
                : artista;
            const pesquisa = await pesquisarResultado(consultaArtista, ehNinar ? 30 : 20);
            let candidatos = (pesquisa.candidatos || [pesquisa])
                .filter(x => x?.webpage_url);

            if (ehNinar) {
                candidatos = candidatos.filter(x => {
                    const duracao = Number(x.duration || 0);
                    return duracao > 0 && duracao <= 12 * 60;
                });
            }

            const historico = lerHistoricoMusicaAleatoria();
            const chave = `artista:${String(artista).trim().toLowerCase()}`;
            const usados = new Set(
                normalizarHistoricoAleatorio(historico, chave).map(item =>
                    typeof item === 'string' ? item : item?.url
                ).filter(Boolean)
            );

            let disponiveis = candidatos.filter(x => !usados.has(x.webpage_url));

            // Se a busca trouxe apenas músicas já baixadas, faz uma segunda
            // busca mais ampla antes de considerar que não há novidade.
            if (!disponiveis.length) {
                const buscaAmpla = ehNinar
                    ? `${artista} canção de ninar 5 minutos`
                    : `${artista} músicas`;
                const pesquisaAmpla = await pesquisarResultado(buscaAmpla, 30);
                const extras = (pesquisaAmpla.candidatos || [])
                    .filter(x => x?.webpage_url && !candidatos.some(c => c.webpage_url === x.webpage_url));
                disponiveis = extras.filter(x => !usados.has(x.webpage_url));
                if (ehNinar) {
                    disponiveis = disponiveis.filter(x => {
                        const duracao = Number(x.duration || 0);
                        return duracao > 0 && duracao <= 12 * 60;
                    });
                }
            }

            if (!disponiveis.length) {
                throw new Error(`Não encontrei uma música nova de *${artista}* que ainda não tenha sido baixada.`);
            }

            const escolhido = disponiveis[Math.floor(Math.random() * disponiveis.length)];

            await enviarMensagemMusical(
                sock,
                msg.key.remoteJid,
                `🎲 *MÚSICA ALEATÓRIA*\n\n🎤 Artista: *${artista}*\n🎵 Música: *${escolhido.title || 'Sem título'}*\n👤 Pedido por: @${String(remetente).split('@')[0]}`,
                msg,
                [remetente]
            );

            const token = salvarResultadoPlay({
                jid: msg.key.remoteJid,
                solicitante: remetente,
                url: escolhido.webpage_url,
                info: escolhido,
                // O sorteado vai primeiro; se o vídeo estiver indisponível/bloqueado,
                // o download tenta sozinho outros do mesmo artista (até 4 reservas).
                candidatos: [
                    escolhido,
                    ...disponiveis
                        .filter(x => x.webpage_url !== escolhido.webpage_url)
                        .sort(() => Math.random() - 0.5)
                        .slice(0, 4)
                ],
                randomMusic: {
                    categoria,
                    artista,
                    historicoChave: chave,
                    maxDuration: ehNinar ? 12 * 60 : null
                }
            });

            // O histórico NÃO é salvo aqui. Ele só é confirmado dentro do
            // download depois que o áudio foi realmente entregue.
            await baixarResultadoPlay(sock, msg, token, 'audio', { silencioso: true });
        } catch (erro) {
            console.error('❌ Música aleatória:', erro);
            await enviarMensagemMusical(
                sock,
                msg.key.remoteJid,
                `〔 ❌ MÚSICA ALEATÓRIA 〕\n\n🎤 Artista: *${artista}*\n⚠️ ${erro.message || 'Não foi possível concluir a busca.'}`,
                msg
            );
        }
        return true;
    }

    return false;
};

function obterLinkCanalMusica() {
    const candidatos = [
        config.CHANNEL_URL, config.CHANNEL_LINK, config.CHANNEL,
        config.CANAL_URL, config.CANAL_LINK, config.CANAL,
        config.CHANNEL_USERNAME, config.CANAL_USERNAME
    ];
    const valor = candidatos.find(v => typeof v === 'string' && v.trim());
    if (!valor) return null;
    const limpo = valor.trim();
    if (/^https?:\/\//i.test(limpo)) return limpo;
    if (/^(whatsapp\.com\/channel\/|wa\.me\/)/i.test(limpo)) return `https://${limpo}`;
    if (/^[A-Za-z0-9._-]+$/.test(limpo)) return `https://whatsapp.com/channel/${limpo}`;
    return null;
}

function obterLinkCriadorMusica() {
    const numero = String(config.OWNER_NUMBER || '').replace(/\D/g, '');
    return numero ? `https://wa.me/${numero}` : null;
}

// =================================================
// 📊 BARRINHA DE DOWNLOAD DO PLAY
// Manda UMA mensagem e vai editando ela (igual o ping faz com a ampulheta).
// Quando o arquivo fica pronto, a barrinha some e no lugar dela chega o áudio.
// Poucas edições (no máx. ~8, com 1,5 s entre elas) pra ser rápido e seguro.
// =================================================
function criarBarraPlay(sock, from, quoted, modo, titulo) {
    const rotulo = modo === "audio" ? "ʙᴀɪxᴀɴᴅᴏ ᴏ ᴀ́ᴜᴅɪᴏ" : modo === "video" ? "ʙᴀɪxᴀɴᴅᴏ ᴏ ᴠɪ́ᴅᴇᴏ" : "ʙᴀɪxᴀɴᴅᴏ ᴏ ᴀʀǫᴜɪᴠᴏ";
    const nome = String(titulo || "música").slice(0, 60);
    const texto = pct => {
        const cheio = Math.round(pct / 10);
        return [
            `> ❲ ⛮ ❳  ${rotulo}  ❲ ⛮ ❳`,
            `> ❲ ${nome}`,
            `> ${"▰".repeat(cheio)}${"▱".repeat(10 - cheio)} ${superscrito(pct)}%`
        ].join("\n");
    };
    const b = { chave: null, mostrado: -1, alvo: 0, ultimo: 0, edicoes: 0, fila: Promise.resolve(), timer: null, rastejo: null, fim: false };
    const editar = (pct, forcar = false) => {
        if (!b.chave || b.fim && !forcar) return b.fila;
        pct = Math.max(0, Math.min(100, Math.round(pct)));
        if (pct <= b.mostrado) return b.fila;
        if (!forcar && b.edicoes >= 8) return b.fila;
        b.mostrado = pct; b.edicoes++; b.ultimo = Date.now();
        b.fila = b.fila.then(() => sock.sendMessage(from, { text: texto(pct), edit: b.chave }).catch(() => {}));
        return b.fila;
    };
    // só edita de 1,5 em 1,5 s (o resto fica guardado pro próximo pulo)
    const agendar = () => {
        if (b.timer || b.fim) return;
        const espera = Math.max(0, 1500 - (Date.now() - b.ultimo));
        b.timer = setTimeout(() => { b.timer = null; if (b.alvo - b.mostrado >= 8) editar(b.alvo); }, espera);
    };
    return {
        get ok() { return !!b.chave; },
        async iniciar() {
            try {
                const enviada = await sock.sendMessage(from, { text: texto(0) }, { quoted });
                b.chave = enviada?.key || null; b.mostrado = 0; b.ultimo = Date.now();
            } catch { b.chave = null; }
            // enquanto o link não chega, a barrinha anda devagarzinho sozinha (até 25%)
            b.rastejo = setInterval(() => { if (b.alvo < 25) { b.alvo = Math.min(25, b.alvo + 8); agendar(); } }, 1600);
        },
        // fração 0..1 do download de verdade (25% → 95%)
        progresso(f) {
            if (b.fim) return;
            if (b.rastejo && f > 0) { clearInterval(b.rastejo); b.rastejo = null; }
            b.alvo = Math.max(b.alvo, 25 + Math.round(f * 70));
            agendar();
        },
        // download sem medição (yt-dlp): segue andando sozinha até 90%
        semMedicao() {
            if (b.rastejo) clearInterval(b.rastejo);
            b.rastejo = setInterval(() => { if (b.alvo < 90) { b.alvo = Math.min(90, b.alvo + 10); agendar(); } }, 2000);
        },
        parar() {
            b.fim = true;
            if (b.timer) clearTimeout(b.timer);
            if (b.rastejo) clearInterval(b.rastejo);
            b.timer = b.rastejo = null;
        },
        // terminou: a barrinha vira o aviso de "baixado" (fica lá, e o áudio chega logo abaixo)
        async completar() {
            this.parar(); await b.fila;
            if (!b.chave) return;
            const pronto = modo === "audio" ? "ᴀ́ᴜᴅɪᴏ ʙᴀɪxᴀᴅᴏ" : modo === "video" ? "ᴠɪ́ᴅᴇᴏ ʙᴀɪxᴀᴅᴏ" : "ᴀʀǫᴜɪᴠᴏ ʙᴀɪxᴀᴅᴏ";
            const txt = [`> ❲ ⛮ ❳  ${pronto} ✅  ❲ ⛮ ❳`, `> ❲ ${nome}`, `> ${"▰".repeat(10)} ${superscrito(100)}%`].join("\n");
            b.fila = b.fila.then(() => sock.sendMessage(from, { text: txt, edit: b.chave }).catch(() => {}));
            await b.fila;
        },
        // tira a barrinha (o áudio já chegou no lugar dela)
        async sumir() { this.parar(); await b.fila; if (b.chave) { try { await sock.sendMessage(from, { delete: b.chave }); } catch {} } },
        // deu erro: a própria barrinha vira a mensagem de erro
        async virarErro(txt) {
            this.parar(); await b.fila;
            if (!b.chave) return false;
            try { await sock.sendMessage(from, { text: txt, edit: b.chave }); return true; } catch { return false; }
        }
    };
}

async function enviarMensagemMusical(sock, jid, text, quoted, mentions) {
    const linkCanal = obterLinkCanalMusica();
    const buttons = [];
    if (linkCanal) buttons.push(botaoUrl("📢 ENTRAR NO CANAL", linkCanal));
    if (buttons.length) {
        return enviarNativeFlow(sock, jid, {
            text,
            footer: ASSINATURA,
            buttons,
            quoted,
            mentions
        });
    }
    return sock.sendMessage(jid, { text, mentions }, { quoted });
}

// =================================================
// 🃏 CARD DO /PLAY (SÓ 2 BOTÕES: ÁUDIO e VER TUDO)
// =================================================

const ASSINATURA = '👑 ᴅᴏᴄᴛᴏʀ ᴠᴀʟᴇʏᴀʀᴅ';

// Letras pequeninhas (small caps) em Unicode
const MAPA_SC = {
    a:'ᴀ',b:'ʙ',c:'ᴄ',d:'ᴅ',e:'ᴇ',f:'ꜰ',g:'ɢ',h:'ʜ',i:'ɪ',j:'ᴊ',k:'ᴋ',l:'ʟ',m:'ᴍ',
    n:'ɴ',o:'ᴏ',p:'ᴘ',q:'ǫ',r:'ʀ',s:'ꜱ',t:'ᴛ',u:'ᴜ',v:'ᴠ',w:'ᴡ',x:'x',y:'ʏ',z:'ᴢ'
};
function sc(texto) {
    return String(texto).normalize('NFD').split('')
        .map(ch => MAPA_SC[ch.toLowerCase()] || ch)
        .join('').normalize('NFC');
}

function botaoCopiarPlay(texto, codigo) {
    const m = require('../menuBotoes/menuBotoes');
    if (typeof m.botaoCopiar === 'function') return m.botaoCopiar(texto, codigo);
    return {
        name: 'cta_copy',
        buttonParamsJson: JSON.stringify({ display_text: texto, id: 'copiar_link', copy_code: codigo })
    };
}

// ⁰¹² — números pequenininhos pro tempo da barrinha
function superscrito(txt) {
    const M = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
    return String(txt).replace(/\d/g, d => M[d]);
}
function tempoSuperscrito(segundos) {
    const t = Math.max(0, Math.round(Number(segundos) || 0));
    if (!t) return '⁰⁰ ⁰⁰';
    const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
    const dois = n => String(n).padStart(2, '0');
    return superscrito(h ? `${h} ${dois(m)} ${dois(s)}` : `${dois(m)} ${dois(s)}`);
}

// Layout do texto do card do play (pedido do Doctor Valeyard)
const RODAPE_PLAY = '❲ ᶜʳⁱᵃᵈᵒʳ ❲ ⛮ ❳ ᵈᵒᶜᵗᵒʳ ᵛᵃˡᵉʸᵃʳᵈ ❳';
// "Deu Bão and 2 more" (YouTube em inglês) → "Deu Bão e mais 2"
function artistaPt(nome) {
    return String(nome || "").replace(/\s+and\s+(\d+)\s+more\b/i, " e mais $1").trim();
}

// 📺 YouTube Data API v3 (oficial). Só funciona se tiver a chave em
// config.AI_CHAVES.youtube (ou config.YOUTUBE_API_KEY). Sem chave, nada muda.
function chaveYoutube() {
    const k = String(config.AI_CHAVES?.youtube || config.YOUTUBE_API_KEY || "").trim();
    return k && !/SUA_|AQUI/i.test(k) ? k : "";
}
async function dadosYoutubeAPI(id) {
    const chave = chaveYoutube();
    if (!chave || !id) return null;
    try {
        const url = `https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics,contentDetails&id=${encodeURIComponent(id)}&key=${encodeURIComponent(chave)}`;
        const r = await axios.get(url, { timeout: 3500 });
        const v = r?.data?.items?.[0];
        if (!v) return null;
        // "PT5M45S" → 345 segundos
        const m = String(v.contentDetails?.duration || "").match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/) || [];
        const dur = (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0);
        return { views: converterViews(v.statistics?.viewCount), canal: v.snippet?.channelTitle || "", titulo: v.snippet?.title || "", duracao: dur };
    } catch (e) {
        console.log("⚠️ YouTube API:", e?.response?.data?.error?.message || e.message);
        return null;
    }
}

// 👁️ a busca às vezes não traz as views: pergunta pro YouTube rapidinho (máx. 3 s)
async function viewsRapido(info) {
    const id = extrairIdYoutube(info?.webpage_url || info?.url || info?.id || "");
    // 1º: API oficial (se tiver chave) — traz views, canal e duração certinhos
    const oficial = await dadosYoutubeAPI(id);
    if (oficial) {
        if (oficial.canal && !info.uploader && !info.channel) info.channel = oficial.canal;
        if (oficial.duracao && !(Number(info.duration) > 0)) info.duration = oficial.duracao;
        if (oficial.views > 0) return oficial.views;
    }
    // O número da busca é só um texto ("12,345 views", "381.821") e pode vir arredondado ou lido
    // errado: pergunta o valor EXATO ao YouTube (máx. 3 s) e só usa o da busca se isso falhar.
    const atual = converterViews(info?.view_count);
    const daBusca = atual > 0 ? atual : 0;
    if (!id) return daBusca;
    try {
        const yt = await obterYoutubei();
        const r = await Promise.race([
            yt.getBasicInfo(id),
            new Promise((_, rej) => setTimeout(() => rej(new Error("demorou")), 3000))
        ]);
        const v = converterViews(r?.basic_info?.view_count);
        return v > 0 ? v : daBusca;
    } catch { return daBusca; }
}

// "Dennis e MC's Nandinho - Malandramente (Clipe)" → { artista: "Dennis e MC's Nandinho", musica: "Malandramente (Clipe)" }
function separarTituloArtista(info) {
    const titulo = String(info?.title || "").trim();
    const canal = artistaPt(info?.uploader || info?.channel || "").trim();
    const m = titulo.match(/^(.{2,80}?)\s+[-–—|]\s+(.{2,})$/);
    if (m) return { artista: m[1].trim(), musica: m[2].trim(), canal };
    return { artista: canal, musica: titulo || "Sem título", canal };
}

function textoCardPlay(info, pedidoPor) {
    const views = formatViews(info.view_count);
    // Só o essencial: a barrinha do player com o tempo e as views com o olhinho.
    // Título, artista, canal e "pedido por" já aparecem dentro da imagem do player.
    return [
        `> 𝄞𝄢 ⇆◁ㅤ❚❚ㅤ▷ ↻ 𝄞𝄢`,
        `> =========⬤---------- ${tempoSuperscrito(info.duration)}`,
        ...(views ? [`👁 ${views}`] : [])
    ].join("\n");
}

// =================================================
// 🎠 CARROSSEL DO /PLAY (igual ao $menu: cards deslizantes)
// =================================================
// 2 cards: 🎧 ME DÁ O ÁUDIO · 🎬 QUERO O VÍDEO + 😈 TEM MAIS AQUI~.
// - Usa o MESMO formato (A/B/C/D) salvo em dados/menu-carrossel.json
//   ($testecarrossel usar X). Não depende do arquivo menu-carrossel.js.
// - Os botões são os ORIGINAIS do play (áudio, vídeo, TODAS AS OPÇÕES, abrir no
//   YouTube, copiar link, criador). O fluxo "lista dentro de lista" NÃO mudou.
// - VEM DESLIGADO por padrão (tremia/travava). Para ligar: config.MUSICA.CARROSSEL = true.
// - Se o carrossel estiver desligado ou der erro, sai o card antigo.

function modoCarrosselPlay() {
    if (config.MUSICA?.CARROSSEL !== true) return null; // desligado por padrão (tremia/travava); ligar: MUSICA.CARROSSEL = true
    let modo = 'C';
    try {
        modo = JSON.parse(fs.readFileSync(path.join(__dirname, '../dados/menu-carrossel.json'), 'utf8')).modo || 'C';
    } catch {}
    modo = String(modo).toUpperCase();
    if (modo === 'OFF') return null;
    return ['A', 'B', 'C', 'D'].includes(modo) ? modo : 'C';
}

function registrarFontesCarrossel() {
    try {
        const { GlobalFonts } = require('@napi-rs/canvas');
        const F = path.join(__dirname, '../midias/assets/fonts');
        GlobalFonts.registerFromPath(path.join(F, 'Poppins-Bold.ttf'), 'NagaSans');
        GlobalFonts.registerFromPath(path.join(F, 'Poppins-Medium.ttf'), 'NagaSansM');
    } catch {}
}

// O carrossel do WhatsApp corta imagem fora da proporção, então a imagem vai
// pra uma tela 1280x784 (a mesma dos cards do menu).
// cobrir=false -> a imagem inteira cabe (card do player); true -> preenche (capa do vídeo).
async function imagemParaCarrossel(buffer, cobrir = false) {
    if (!Buffer.isBuffer(buffer) || !buffer.length) return null;
    const { createCanvas, loadImage } = require('@napi-rs/canvas');
    const W = 1280, H = 784;
    const img = await loadImage(buffer);
    const c = createCanvas(W, H), g = c.getContext('2d');
    g.fillStyle = '#0a0612'; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(157,77,255,0.06)'; g.lineWidth = 1;
    for (let x = 0; x < W; x += 40) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
    for (let y = 0; y < H; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    const k = cobrir
        ? Math.max(W / img.width, H / img.height)
        : Math.min(W / img.width, H / img.height);
    const w = img.width * k, h = img.height * k;
    g.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
    return c.toBuffer('image/jpeg', 90);
}

// Carrossel próprio do play: mesma estrutura do menu-carrossel.js, mas cada card pode
// levar o seu próprio messageParamsJson (é ele que faz o MAIS OPÇÕES abrir a "folha").
const _cacheMidiaPlay = new Map();
async function midiaDoCardPlay(sock, buf, chave) {
    const c = _cacheMidiaPlay.get(chave);
    if (c && Date.now() - c.em < 6 * 3600000) return c.media;
    const { prepareWAMessageMedia } = require('@whiskeysockets/baileys');
    const media = await prepareWAMessageMedia({ image: buf }, { upload: sock.waUploadToServer });
    if (_cacheMidiaPlay.size > 200) {
        for (const [k, v] of _cacheMidiaPlay) if (Date.now() - v.em > 6 * 3600000) _cacheMidiaPlay.delete(k);
    }
    _cacheMidiaPlay.set(chave, { media, em: Date.now() });
    return media;
}

async function enviarCarrosselPlay(sock, jid, { texto, rodape, cards, quoted, modo = 'C', contexto = null }) {
    const baileys = require('@whiskeysockets/baileys');
    const { generateWAMessageFromContent, generateMessageIDV2, generateMessageID } = baileys;
    const prontos = await Promise.all(cards.map(async cd => ({
        header: { title: '', hasMediaAttachment: true, ...(await midiaDoCardPlay(sock, cd.imagem, cd.chave)) },
        body: { text: cd.texto || '' },
        footer: { text: cd.rodape || '' },
        nativeFlowMessage: { buttons: cd.botoes || [], messageParamsJson: cd.messageParamsJson || '' }
    })));
    const interactive = {
        body: { text: texto || '' },
        footer: { text: rodape || '' },
        header: { hasMediaAttachment: false },
        carouselMessage: { cards: prontos, messageVersion: 1 }
    };
    if (contexto && typeof contexto === 'object') interactive.contextInfo = { ...contexto }; // 📢 encaminhada do canal
    let conteudo = { interactiveMessage: interactive };
    if (modo === 'B') conteudo = { viewOnceMessage: { message: { messageContextInfo: { deviceListMetadata: {}, deviceListMetadataVersion: 2 }, interactiveMessage: interactive } } };
    if (modo === 'D') conteudo = { documentWithCaptionMessage: { message: { interactiveMessage: interactive } } };
    const userJid = sock.authState?.creds?.me?.id || sock.user?.id;
    const makeId = generateMessageIDV2 || generateMessageID;
    const gerada = generateWAMessageFromContent(jid, conteudo, {
        logger: sock.logger,
        userJid,
        messageId: typeof makeId === 'function' ? makeId(userJid) : undefined,
        timestamp: new Date(),
        quoted
    });
    const nos = modo === 'C'
        ? [{ tag: 'biz', attrs: {}, content: [{ tag: 'interactive', attrs: { type: 'native_flow', v: '1' }, content: [{ tag: 'native_flow', attrs: { v: '9', name: 'mixed' } }] }] }]
        : [];
    await sock.relayMessage(jid, gerada.message, { messageId: gerada.key.id, additionalNodes: nos });
    return gerada;
}

// Monta os 2 cards com os MESMOS botões de antes:
//  card 1 = botão ÁUDIO · card 2 = botão VÍDEO + MAIS OPÇÕES, que abre a mesma folha: TODAS AS OPÇÕES (lista), ABRIR NO YOUTUBE,
//           COPIAR LINK e o link direto do criador (os botões são os originais, sem mudar nada).
// Retorna true se enviou; false se deve usar o card antigo.
async function enviarCardPlayCarrossel(sock, msg, from, { info, token, texto, imagemCard, capaBuffer, botaoAudio, botaoVideo, botoesExtras }) {
    const modo = modoCarrosselPlay();
    if (!modo) return false;
    try {
        const imgAudio = (await comTimeout(imagemParaCarrossel(imagemCard || capaBuffer, false), 10000, null)) || imagemCard || capaBuffer;
        if (!Buffer.isBuffer(imgAudio)) return false;
        const imgVideo = (await comTimeout(imagemParaCarrossel(capaBuffer || imagemCard, true), 10000, null)) || imgAudio;

        const dur = formatDuration(info.duration);
        const views = formatViews(info.view_count);
        // 👁 views no cantinho (rodapé) de cada card, junto da duração
        const base = (views ? `👁 ${views} · ` : '') + (dur && dur !== '—' ? `${dur} · ` : '');
        const partes = separarTituloArtista(info);
        const corta = (t, n) => { t = String(t || ''); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
        // mensagem de cima: só uma linha curtinha (a informação foi pra dentro dos cards)
        const textoTopo = `〔  ${sc('música encontrada')} 〕\nArrasta pro lado e escolhe, senpai~`;

        // Nomes dos botões (estilo debochado). Só troca o texto: o id/ação de cada botão é o original.
        const rotular = (b, texto) => {
            const p = JSON.parse(b.buttonParamsJson);
            p.display_text = texto;
            return { name: b.name, buttonParamsJson: JSON.stringify(p) };
        };
        const btAudio = rotular(botaoAudio, '🎧 ME DÁ O ÁUDIO');
        const btVideo = rotular(botaoVideo, '🎬 QUERO O VÍDEO');

        // Card 2: 🎬 QUERO O VÍDEO em cima e 😈 TEM MAIS AQUI~ embaixo. O "TEM MAIS AQUI~" abre
        // a mesma folha de antes (TODAS AS OPÇÕES, ABRIR NO YOUTUBE, COPIAR LINK, criador).
        // Igual ao card antigo: in_thread_buttons_limit 2 = 1 botão visível + o "mais opções".
        // Para mostrar todos os botões direto no card (sem folha): config.MUSICA.CARROSSEL_FOLHA = false
        const usarFolha = config.MUSICA?.CARROSSEL_FOLHA !== false;
        const botoesCard2 = [btVideo, ...botoesExtras];
        const divisores = [];
        for (let i = 1; i < botoesCard2.length; i++) divisores.push(i);
        divisores.push(999);
        const paramsFolha = usarFolha
            ? JSON.stringify({
                bottom_sheet: {
                    in_thread_buttons_limit: 2,
                    divider_indices: divisores,
                    list_title: '🎶 OPÇÕES DO PLAY',
                    button_title: '😈 TEM MAIS AQUI~'
                }
            })
            : '';

        const cards = [
            {
                imagem: imgAudio,
                chave: `play|${token}|audio`,
                texto: `*ÁUDIO*\n🎵 ${corta(partes.musica, 70)}\n👤 ${corta(partes.artista || info.uploader || info.channel || '—', 50)}\n_Toca e eu mando, senpai~_`,
                rodape: `${base}1/2`,
                botoes: [btAudio]
            },
            {
                imagem: imgVideo,
                chave: `play|${token}|video`,
                texto: `*VÍDEO E MAIS*\nBaixar o vídeo em MP4 ou ver todas as opções.\n_Cuidado com o tamanho, hein~_`,
                rodape: `${base}2/2`,
                botoes: botoesCard2,
                messageParamsJson: paramsFolha
            }
        ];

        let ctxCanal = null, fotoBot = null;
        try { ctxCanal = require('../canal/canal').contexto(); fotoBot = await require('../canal/canal').fotoMarcada(`🎶 ${config.BOT_NAME || 'NAGATORO'} • PLAY`, msg); } catch {}
        await enviarCarrosselPlay(sock, from, { texto: textoTopo, rodape: RODAPE_PLAY, cards, quoted: fotoBot || msg, modo, contexto: ctxCanal });
        return true;
    } catch (erro) {
        console.log('⚠️ carrossel do play falhou (vai o card antigo):', erro?.message || erro);
        return false;
    }
}

async function enviarCardPlay(sock, msg, from, info, candidatos) {
    const token = salvarResultadoPlay({
        jid: from,
        solicitante: msg?.key?.participant || msg?.key?.remoteJid,
        url: info.webpage_url,
        info,
        candidatos,
        lista: candidatos
    });

    const capaBuffer = await baixarCapaMusica(info);
    try { const v = await viewsRapido(info); if (v) info.view_count = v; } catch {}
    const pedidoPor = String(msg?.pushName || "").trim().slice(0, 40);
    const texto = textoCardPlay(info, pedidoPor);
    const partes = separarTituloArtista(info);

    // 🎵 card pequeno do play (capa do cantor + Nagatoro + barrinha). Se falhar, vai só a capa como antes.
    let imagemCard = capaBuffer;
    try {
        imagemCard = await require('../cards-nagatoro/cards-nagatoro').criarCardPlay({
            capaBuffer,
            titulo: partes.musica,
            artista: partes.artista,
            canal: partes.canal && partes.canal.toLowerCase() !== partes.artista.toLowerCase() ? partes.canal : "",
            pedidoPor,
            duracao: formatDuration(info.duration)
        }) || capaBuffer;
    } catch (erroCard) { console.log('⚠️ card do play falhou, usando só a capa:', erroCard.message); }

    // SÓ 2 BOTÕES: ÁUDIO (resposta rápida) + VER TUDO (single_select).
    // O VER TUDO abre a lista nativa do WhatsApp direto, sem outra mensagem.
    const corta = (t, n) => {
        t = String(t || "");
        return t.length > n ? t.slice(0, n - 1) + "…" : t;
    };

    // Outras versões / outros cantores (usado na lista "TODAS AS OPÇÕES").
    const versoes = [];
    candidatos.slice(0, 12).forEach((c, i) => {
        if (!c?.webpage_url || c.webpage_url === info.webpage_url) return;
        versoes.push({
            header: '',
            title: corta(c.title || 'Sem título', 24),
            description: corta(`${c.channel || c.uploader || '—'} • ${formatDuration(c.duration)}`, 72),
            id: `play_pick:${token}:${i}`
        });
    });

    // VER TUDO -> sub-lista igual ao print antigo:
    // baixar (vídeo/documento), youtube (abrir/copiar) e "TODAS AS OPÇÕES"
    // (outras versões e outros cantores).
    const secoes = [
        {
            title: '⬇️ BAIXAR',
            highlight_label: '',
            rows: [
                { header: '', title: '🎬 VÍDEO', description: 'Baixar o vídeo em MP4', id: `play_video:${token}` },
                { header: '', title: '📄 DOCUMENTO', description: 'Receber como arquivo', id: `play_doc:${token}` }
            ]
        },
        {
            title: '📂 MAIS',
            highlight_label: '',
            rows: [
                { header: '', title: '📂 TODAS AS OPÇÕES', description: 'Outras versões e outros cantores', id: `play_outras:${token}` }
            ]
        }
    ];

    const verTudo = {
        name: 'single_select',
        buttonParamsJson: JSON.stringify({ title: '🎵 ESCOLHER ÁUDIO OU VÍDEO', sections: secoes })
    };

    // Padrão: igual ao bot da LordeHost. Botões: ÁUDIO, VÍDEO, TODAS AS OPÇÕES
    // (botão de lista que abre a 2ª lista direto), ABRIR NO YOUTUBE, COPIAR LINK
    // e um link do criador. O WhatsApp junta isso em "ÁUDIO + VER TUDO".
    // 6 botões reais (áudio, vídeo, todas as opções, abrir YouTube, copiar link, criador)
    // + bottom_sheet: o WhatsApp mostra só ÁUDIO + VER TUDO e o resto vai pra folha.
    // Para o modelo simples: config.MUSICA.VER_TUDO_ANINHADO = false
    // 3 BOTÕES NA MENSAGEM: 🎵 ÁUDIO · 🎬 VÍDEO · 📂 MAIS OPÇÕES
    // O MAIS OPÇÕES é o "ver tudo" do próprio WhatsApp: tocou, abre a folha na hora
    // com TODAS AS OPÇÕES, ABRIR NO YOUTUBE, COPIAR LINK e o botão do criador.
    const link = info.webpage_url || info.url;
    const secoesTodas = [{
        title: '📥 BAIXAR',
        highlight_label: '',
        rows: [{ header: '', title: '📄 DOCUMENTO', description: 'Receber como arquivo', id: `play_doc:${token}` }]
    }];
    if (versoes.length) secoesTodas.push({ title: '🎤 OUTRAS VERSÕES E CANTORES', highlight_label: '', rows: versoes });
    const todasAsOpcoes = { name: 'single_select', buttonParamsJson: JSON.stringify({ title: '📂 TODAS AS OPÇÕES', sections: secoesTodas }) };
    // 🆕 VER LETRA (o bot busca a letra) e 🟢 SPOTIFY (link direto, não passa pelo bot)
    const consultaSpotify = `${limparArtistaParaLetra(partes.artista)} ${limparTituloParaLetra(partes.musica)}`.trim();
    const botoes = [
        botao("🎧 ME DÁ O ÁUDIO", `play_audio:${token}`),
        botao("🎬 QUERO O VÍDEO", `play_video:${token}`),
        botao("🎼 VER LETRA", `play_letra:${token}`),
        ...(consultaSpotify ? [botaoUrl("🟢 OUVIR NO SPOTIFY", `https://open.spotify.com/search/${encodeURIComponent(consultaSpotify)}`)] : []),
        todasAsOpcoes
    ];
    if (link) {
        botoes.push(botaoUrl("▶️ ABRIR NO YOUTUBE", link));
        botoes.push(botaoCopiarPlay("📋 COPIAR LINK", link));
    }
    const linkCriador = obterLinkCriadorMusica();
    if (linkCriador) botoes.push(botaoUrl("👑 DOCTOR VALEYARD", linkCriador));
    void verTudo;

    // 🎠 Primeiro tenta o carrossel (cards: ÁUDIO · VÍDEO · MAIS OPÇÕES), usando os
    // botões originais acima. Se não der, segue o card antigo logo abaixo, igualzinho.
    if (await enviarCardPlayCarrossel(sock, msg, from, {
        info, token, texto, imagemCard, capaBuffer,
        botaoAudio: botoes[0],
        botaoVideo: botoes[1],
        botoesExtras: botoes.slice(2)
    })) return;

    let contextoCanal = null, fotoBot = null;
    try { contextoCanal = require('../canal/canal').contexto(); } catch {}
    try { fotoBot = await require('../canal/canal').fotoMarcada(`🎶 ${config.BOT_NAME || 'NAGATORO'} • PLAY`, msg); } catch {}
    await enviarNativeFlow(sock, from, {
        text: texto,
        footer: RODAPE_PLAY,
        buttons: botoes,
        imageBuffer: imagemCard,
        quoted: fotoBot || msg, // 🖼️ fotinho do bot em cima do card (sem foto → responde quem pediu)
        contexto: contextoCanal, // 📢 sai "encaminhada do canal"
        // 3 botões na mensagem (ÁUDIO, VÍDEO e "TEM MAIS AQUI~"); o "TEM MAIS AQUI~" abre a folha com o resto
        messageParamsJson: JSON.stringify({
            bottom_sheet: {
                in_thread_buttons_limit: 3,
                divider_indices: [...Array(Math.max(0, botoes.length - 1)).keys()].map(i => i + 1).concat(999),
                list_title: '🎶 OPÇÕES DO PLAY',
                button_title: '😈 TEM MAIS AQUI~'
            }
        })
    });
}

// =================================================
// 🎼 LETRA DA MÚSICA (botão VER LETRA)
// =================================================
// Fonte: LRCLIB (https://lrclib.net) — API pública e gratuita, sem chave.
// 1) busca exata por artista + música + duração
// 2) busca por texto, escolhendo o resultado que mais se parece com a música
// Se não achar, o botão responde avisando (nunca fica mudo).

function limparTituloParaLetra(titulo) {
    return String(titulo || '')
        .replace(/[\(\[\{][^\)\]\}]*(official|oficial|video|vídeo|clipe|clip|lyric|lyrics|letra|audio|áudio|visuali[sz]er|hd|4k|dvd|remaster|ao vivo|live|prod\.?)[^\)\]\}]*[\)\]\}]/gi, ' ')
        .replace(/\s*[|｜]\s*.*$/, ' ')
        .replace(/\s+(official|oficial)\s+(music\s+)?(video|vídeo|clipe|audio|áudio)\b.*$/i, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function limparArtistaParaLetra(artista) {
    const primeiro = String(artista || '')
        .replace(/\s*-\s*topic\s*$/i, '')
        .replace(/vevo$/i, '')
        .replace(/\b(oficial|official)\b/gi, '')
        .split(/\s+(?:e|and|x|feat\.?|ft\.?|&)\s+|,|\s+com\s+/i)[0];
    return String(primeiro || '').replace(/\s+/g, ' ').trim();
}

function normalizarParaComparar(txt) {
    return String(txt || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
        .replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function similaridadeTexto(a, b) {
    const A = new Set(normalizarParaComparar(a).split(' ').filter(Boolean));
    const B = new Set(normalizarParaComparar(b).split(' ').filter(Boolean));
    if (!A.size || !B.size) return 0;
    let comum = 0;
    for (const p of A) if (B.has(p)) comum++;
    return comum / Math.max(A.size, B.size);
}

function escolherMelhorLetra(lista, titulo, artista, duracao) {
    let melhor = null, melhorNota = 0;
    for (const item of Array.isArray(lista) ? lista : []) {
        if (!item || item.instrumental) continue;
        if (!String(item.plainLyrics || '').trim()) continue;
        const nTitulo = similaridadeTexto(item.trackName || item.name, titulo);
        const nArtista = artista ? similaridadeTexto(item.artistName, artista) : 0.5;
        let nota = nTitulo * 2 + nArtista;
        const d = Number(item.duration || 0);
        if (duracao > 0 && d > 0) {
            const dif = Math.abs(d - duracao);
            if (dif <= 5) nota += 0.6; else if (dif <= 15) nota += 0.2; else if (dif > 40) nota -= 0.6;
        }
        // precisa parecer a mesma música: título razoavelmente parecido
        if (nTitulo >= 0.5 && nota > melhorNota) { melhor = item; melhorNota = nota; }
    }
    return melhor;
}

function limparTextoLetra(texto) {
    return String(texto || '')
        .replace(/\r\n?/g, '\n')
        .replace(/[ \t]+\n/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}

async function buscarLetraLrclib(titulo, artista, duracao) {
    const base = 'https://lrclib.net/api';
    const opcoes = { timeout: 9000, headers: { 'User-Agent': 'NagatoroBot (WhatsApp music bot)' }, validateStatus: s => s === 200 || s === 404 };
    let instrumental = false;

    // 1) busca exata
    if (artista && titulo) {
        try {
            const params = { track_name: titulo, artist_name: artista };
            if (duracao > 0 && duracao <= 3600) params.duration = Math.round(duracao);
            const r = await axios.get(`${base}/get`, { ...opcoes, params });
            if (r.status === 200 && r.data) {
                if (r.data.instrumental) instrumental = true;
                else if (String(r.data.plainLyrics || '').trim()) return { letra: limparTextoLetra(r.data.plainLyrics), titulo: r.data.trackName || titulo, artista: r.data.artistName || artista };
            }
        } catch {}
    }

    // 2) busca por texto (várias formas, da mais precisa pra mais aberta)
    const consultas = [];
    if (artista) consultas.push({ track_name: titulo, artist_name: artista });
    consultas.push({ q: `${artista || ''} ${titulo}`.trim() });
    consultas.push({ q: titulo });
    for (const params of consultas) {
        try {
            const r = await axios.get(`${base}/search`, { ...opcoes, params });
            const escolhido = escolherMelhorLetra(r.data, titulo, artista, duracao);
            if (escolhido) return { letra: limparTextoLetra(escolhido.plainLyrics), titulo: escolhido.trackName || titulo, artista: escolhido.artistName || artista };
            if (Array.isArray(r.data) && r.data.some(x => x?.instrumental && similaridadeTexto(x.trackName, titulo) >= 0.6)) instrumental = true;
        } catch {}
    }
    return instrumental ? { instrumental: true } : null;
}

// Quebra a letra em mensagens de até ~3000 caracteres, sempre entre estrofes
// (nunca corta uma estrofe no meio, a não ser que ela sozinha seja gigante).
function dividirLetraEmBlocos(letra, limite = 3000) {
    const estrofes = String(letra).split(/\n\s*\n/).map(e => e.trim()).filter(Boolean);
    const blocos = [];
    let atual = '';
    for (const estrofe of estrofes) {
        const partes = [];
        if (estrofe.length > limite) {
            let resto = estrofe;
            while (resto.length > limite) {
                let corte = resto.lastIndexOf('\n', limite);
                if (corte < limite * 0.5) corte = limite;
                partes.push(resto.slice(0, corte).trim());
                resto = resto.slice(corte).trim();
            }
            if (resto) partes.push(resto);
        } else partes.push(estrofe);
        for (const parte of partes) {
            if (atual && (atual.length + parte.length + 2) > limite) { blocos.push(atual); atual = parte; }
            else atual = atual ? `${atual}\n\n${parte}` : parte;
        }
    }
    if (atual) blocos.push(atual);
    return blocos;
}

async function enviarLetraPlay(sock, msg, token) {
    const resultado = obterResultadoPlayValido(sock, msg, token);
    if (!resultado) return;
    const from = msg.key.remoteJid;
    const info = resultado.info || {};

    // evita clique duplo gerar a letra duas vezes ao mesmo tempo
    if (resultado.letraEmAndamento) return;
    resultado.letraEmAndamento = true;

    try { await sock.sendPresenceUpdate('composing', from); } catch {}
    try {
        const partes = separarTituloArtista(info);
        const tituloBusca = limparTituloParaLetra(partes.musica) || limparTituloParaLetra(info.title);
        const artistaBusca = limparArtistaParaLetra(partes.artista || info.uploader || info.channel);
        const duracao = Number(info.duration || 0);

        // guarda no resultado: se clicar de novo, não busca outra vez
        // (só guarda quando achou; se a busca falhou por rede/lentidão, o próximo clique tenta de novo)
        let achou = resultado.letraCache;
        if (!achou) {
            achou = await comTimeout(buscarLetraLrclib(tituloBusca, artistaBusca, duracao), 25000, null);
            if (achou) resultado.letraCache = achou;
        }

        if (achou?.instrumental) {
            return enviarMensagemMusical(sock, from,
                `〔 🎼 ${sc('letra')} 〕\n\n🎵 *${tituloBusca || info.title || 'Essa música'}*\n\nEssa é instrumental, senpai. Não tem letra pra cantar, só escutar~ 😏`, msg);
        }

        if (!achou?.letra) {
            // Não achou na base: responde com botões de link (sempre funcionam) pra procurar na web
            const consulta = `${artistaBusca} ${tituloBusca}`.trim();
            const buscaLetra = encodeURIComponent(`${consulta} letra`.trim());
            return enviarNativeFlow(sock, from, {
                text: `〔 🎼 ${sc('letra')} 〕\n\n🎵 *${tituloBusca || info.title || 'Essa música'}*\n\nEssa eu não achei na minha base, senpai... nem eu sei tudo, tá? 🙄\nToca num botão que você procura direto.`,
                footer: ASSINATURA,
                buttons: [
                    botaoUrl('🔎 PROCURAR NO GOOGLE', `https://www.google.com/search?q=${buscaLetra}`),
                    botaoUrl('🎤 PROCURAR NO LETRAS', `https://www.letras.mus.br/?q=${encodeURIComponent(consulta)}`)
                ],
                quoted: msg
            });
        }

        const blocos = dividirLetraEmBlocos(achou.letra).slice(0, 5);
        const total = blocos.length;
        for (let i = 0; i < total; i++) {
            const cabecalho = i === 0
                ? `〔 🎼 ${sc('letra da música')} 〕\n\n🎵 *${achou.titulo || tituloBusca}*\n🎤 ${achou.artista || artistaBusca || '—'}\n${LINHA}\n\n`
                : `〔 🎼 ${sc('continuação')} ${i + 1}/${total} 〕\n\n`;
            const rodape = i === total - 1 ? `\n\n${LINHA}\n${ASSINATURA}` : '';
            const texto = `${cabecalho}${blocos[i]}${rodape}`;
            if (i === 0) await sock.sendMessage(from, { text: texto }, { quoted: msg });
            else await sock.sendMessage(from, { text: texto });
        }
    } catch (erro) {
        console.error('❌ letra do /play:', erro);
        await enviarMensagemMusical(sock, from,
            `〔 ❌ ${sc('letra')} 〕\n\nDeu ruim na hora de buscar a letra. Tenta de novo daqui a pouco, senpai~`, msg);
    } finally {
        resultado.letraEmAndamento = false;
        try { await sock.sendPresenceUpdate('paused', from); } catch {}
    }
}


function obterResultadoPlayValido(sock, msg, token) {
    const from = msg?.key?.remoteJid;
    const resultado = resultadosPlay.get(token);
    if (!from || !resultado) {
        enviarMensagemMusical(sock, from, "⚠️ Esse resultado do /play expirou. Faça a pesquisa novamente.", msg);
        return null;
    }
    const autor = msg?.key?.participant || msg?.key?.remoteJid;
    if (resultado.jid !== from || (resultado.solicitante && autor && resultado.solicitante !== autor)) {
        enviarMensagemMusical(sock, from, "⚠️ Esse resultado foi solicitado por outro usuário.", msg);
        return null;
    }
    return resultado;
}

// 📋 VER TUDO -> lista nativa do WhatsApp (personalizada)
async function enviarOpcoesPlay(sock, msg, token) {
    const resultado = obterResultadoPlayValido(sock, msg, token);
    if (!resultado) return;

    const { enviarListaWhatsApp } = require('../menuBotoes/menuBotoes');
    const info = resultado.info || {};

    const corta = (t, n) => {
        t = String(t || "");
        return t.length > n ? t.slice(0, n - 1) + "…" : t;
    };

    return enviarListaWhatsApp(sock, msg.key.remoteJid, {
        text:
`〔 🎶 ${sc('opções do play')} 〕

🎵 *${corta(info.title || "Resultado", 60)}*
🎤 ${info.uploader || info.channel || "—"}

✦ ${sc('escolha uma opção na lista')} ✦`,
        title: `🎶 ${sc('ver opções')}`,
        buttonText: `🎶 ${sc('abrir lista')}`,
        footer: ASSINATURA,
        quoted: msg,
        sections: [
            {
                title: `⬇️ ${sc('baixar')}`,
                rows: [
                    { id: `play_audio:${token}`, title: `🎧 ${sc('áudio')}`, description: 'Baixar só o áudio da música' },
                    { id: `play_video:${token}`, title: `🎬 ${sc('vídeo')}`, description: 'Baixar o vídeo em MP4' },
                    { id: `play_doc:${token}`,   title: `📄 ${sc('documento')}`, description: 'Receber como arquivo' }
                ]
            },
            {
                title: `🔗 ${sc('youtube')}`,
                rows: [
                    { id: `play_yt:${token}`,   title: `▶️ ${sc('abrir no youtube')}`, description: 'Abre essa música direto no YouTube' },
                    { id: `play_link:${token}`, title: `📋 ${sc('copiar link')}`, description: 'Copia o link da música' }
                ]
            },
            {
                title: `📂 ${sc('mais')}`,
                rows: [
                    { id: `play_outras:${token}`, title: `🎤 ${sc('todas as opções')}`, description: 'Outras versões e outros cantores' }
                ]
            }
        ]
    });
}

// ▶️ ABRIR NO YOUTUBE / 📋 COPIAR LINK
async function enviarLinkPlay(sock, msg, token, tipo) {
    const resultado = obterResultadoPlayValido(sock, msg, token);
    if (!resultado) return;

    const info = resultado.info || {};
    const link = info.webpage_url || resultado.url;
    if (!link) return;

    const botoes = tipo === 'yt'
        ? [botaoUrl(`▶️ ${sc('abrir no youtube')}`, link)]
        : [botaoCopiarPlay(`📋 ${sc('copiar link')}`, link)];

    await enviarNativeFlow(sock, msg.key.remoteJid, {
        text: `〔 ${tipo === 'yt' ? '▶️' : '🔗'} ${sc(tipo === 'yt' ? 'youtube' : 'link da música')} 〕\n\n🎵 *${info.title || "Resultado"}*\n\n${link}`,
        footer: ASSINATURA,
        buttons: botoes,
        quoted: msg
    });
}

// 📂 TODAS AS OPÇÕES: lista com as outras versões/cantores encontrados
async function enviarListaOutrasVersoes(sock, msg, token) {
    const resultado = obterResultadoPlayValido(sock, msg, token);
    if (!resultado) return;

    const { enviarListaWhatsApp } = require('../menuBotoes/menuBotoes');
    const lista = (resultado.lista || resultado.candidatos || []).slice(0, 10);

    if (lista.length < 2) {
        return enviarMensagemMusical(sock, msg.key.remoteJid, "⚠️ Não encontrei outras versões dessa música.", msg);
    }

    const corta = (t, n) => {
        t = String(t || "");
        return t.length > n ? t.slice(0, n - 1) + "…" : t;
    };

    const rows = lista.map((c, i) => ({
        id: `play_pick:${token}:${i}`,
        title: corta(c.title || "Sem título", 24),
        description: corta(
            `${c.channel || c.uploader || "—"} • ${formatDuration(c.duration)}`,
            72
        )
    }));

    return enviarListaWhatsApp(sock, msg.key.remoteJid, {
        text: `〔 📂 ${sc('todas as opções')} 〕\n\n🔍 ${sc('escolha a versão ou o cantor')}\n📚 ${lista.length} ${sc('resultados')}`,
        title: `📂 ${sc('escolher versão')}`,
        buttonText: `🎤 ${sc('ver versões')}`,
        footer: ASSINATURA,
        quoted: msg,
        sections: [{ title: `🎶 ${sc('resultados')}`, rows }]
    });
}

// Escolheu uma versão da lista -> manda o ÁUDIO dessa versão direto (sem card novo)
async function escolherVersaoPlay(sock, msg, token, indice) {
    const resultado = obterResultadoPlayValido(sock, msg, token);
    if (!resultado) return;

    const lista = resultado.lista || resultado.candidatos || [];
    const escolhido = lista[indice];
    if (!escolhido) {
        return enviarMensagemMusical(sock, msg.key.remoteJid, "⚠️ Opção inválida. Faça a pesquisa novamente.", msg);
    }

    // O escolhido vai primeiro (o download usa sempre o candidatos[0]).
    const candidatos = [escolhido, ...lista.filter(x => x !== escolhido)];

    // A pessoa JÁ escolheu a música dentro da lista, então NÃO manda o card/carrossel
    // de novo (Áudio · Vídeo · Mais opções): baixa e manda o áudio direto.
    const novoToken = salvarResultadoPlay({
        jid: msg.key.remoteJid,
        solicitante: msg?.key?.participant || msg?.key?.remoteJid,
        url: escolhido.webpage_url,
        info: { ...escolhido },
        candidatos,
        lista
    });
    await baixarResultadoPlay(sock, msg, novoToken, 'audio', { silencioso: true });
}

exports.baixarMusica = async function(sock, msg, args = []) {
    const from = msg?.key?.remoteJid;
    if (!from) return;

    let busca = [...args].join(" ").trim();

    // Compatibilidade: .play mp4 nome e .play video nome continuam
    // sendo aceitos, mas agora NÃO iniciam download automaticamente.
    busca = busca.replace(/^(mp4|video|vídeo|doc|documento)\s+/i, "").trim();

    if (!busca || busca.length < 2) {
        return enviarMensagemMusical(
            sock,
            from,
`〔 ❌ ${L.erroSemBusca} 〕\n\nUse:\n${config.PREFIX}play nome da música\n\nDepois escolha o formato:\n🎵 ÁUDIO\n🎬 VÍDEO\n📄 DOCUMENTO`,
            msg
        );
    }

    try {
        // Busca até 10 resultados: o 1º vira o card; os outros ficam
        // guardados para o botão VER TUDO -> OUTRAS VERSÕES.
        const info = await pesquisarResultado(busca, 10);
        await enviarCardPlay(sock, msg, from, info, info.candidatos || [info]);

    } catch (erro) {
        console.error("❌ /play pesquisa:", erro);
        await enviarMensagemMusical(
            sock,
            from,
`〔 ❌ ${L.erroDownload} 〕\n\nNão consegui pesquisar esse resultado.\n\n🔍 Busca: *${busca}*\n⚠️ ${erro.message || "Erro desconhecido."}`,
            msg
        );
    }
};

// =================================================
// 📥 DOWNLOAD APÓS ESCOLHA DO BOTÃO
// =================================================

// =================================================
// ⚡ CACHE DE MÚSICA (mesma música pedida de novo sai na hora)
// =================================================
const PASTA_CACHE_MUSICA = path.join(process.cwd(), 'tmp', 'cache-musica');
const CACHE_MUSICA_MS = 2 * 60 * 60 * 1000;   // guarda por 2 h
const CACHE_MUSICA_MAX = 25;                  // no máximo 25 arquivos
function chaveCacheMusica(info, resultado, modo) {
    const id = extrairIdYoutube(info?.webpage_url || info?.url || resultado?.url || '');
    return id ? `${id}_${modo}` : null;
}
function lerCacheMusica(chave) {
    if (!chave) return null;
    try {
        const nome = fs.readdirSync(PASTA_CACHE_MUSICA).find(n => n.startsWith(chave + '.'));
        if (!nome) return null;
        const arq = path.join(PASTA_CACHE_MUSICA, nome);
        const st = fs.statSync(arq);
        if (Date.now() - st.mtimeMs > CACHE_MUSICA_MS || st.size < 5000) { try { fs.unlinkSync(arq); } catch {} return null; }
        return arq;
    } catch { return null; }
}
function salvarCacheMusica(chave, arquivo) {
    if (!chave || !arquivo) return;
    try {
        if (fs.statSync(arquivo).size > 50 * 1024 * 1024) return;
        fs.mkdirSync(PASTA_CACHE_MUSICA, { recursive: true });
        fs.copyFileSync(arquivo, path.join(PASTA_CACHE_MUSICA, chave + path.extname(arquivo)));
        const lista = fs.readdirSync(PASTA_CACHE_MUSICA).map(n => ({ n, t: fs.statSync(path.join(PASTA_CACHE_MUSICA, n)).mtimeMs })).sort((a, b) => b.t - a.t);
        for (const { n, t } of lista.slice(CACHE_MUSICA_MAX)) { try { fs.unlinkSync(path.join(PASTA_CACHE_MUSICA, n)); } catch {} }
        for (const { n, t } of lista) if (Date.now() - t > CACHE_MUSICA_MS) { try { fs.unlinkSync(path.join(PASTA_CACHE_MUSICA, n)); } catch {} }
    } catch {}
}

async function baixarResultadoPlay(sock, msg, token, modo, opcoes = {}) {
    const silencioso = !!opcoes.silencioso;
    const from = msg?.key?.remoteJid;
    const resultado = resultadosPlay.get(token);

    if (!from || !resultado) {
        return enviarMensagemMusical(sock, from, "⚠️ Esse resultado do /play expirou. Faça a pesquisa novamente.", msg);
    }

    // Evita que outra pessoa use o callback de um resultado privado/grupo.
    const autor = msg?.key?.participant || msg?.key?.remoteJid;
    if (resultado.jid !== from || (resultado.solicitante && autor && resultado.solicitante !== autor)) {
        return enviarMensagemMusical(sock, from, "⚠️ Esse resultado foi solicitado por outro usuário.", msg);
    }

    const info = resultado.info || {};
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    const template = path.join(__dirname, id);

    const titulo = limparNomeArquivo(info.title || "resultado");
    const candidatos = Array.isArray(resultado.candidatos) && resultado.candidatos.length
        ? resultado.candidatos
        : [info];

    let arquivoReal = null;
    let vigiaPresenca = null;
    let veioDoCache = false;
    const chaveCache = chaveCacheMusica(info, resultado, modo);
    let barra = null;

    try {
        // 📊 barrinha de download (só quando vai baixar de verdade; do cache sai na hora)
        // (aparece também no clique do botão ÁUDIO, que é "silencioso": a barrinha
        // é a única coisa que aparece e some quando o áudio chega)
        if (config.MUSICA?.BARRINHA !== false && !(!resultado.randomMusic && lerCacheMusica(chaveCache))) {
            barra = criarBarraPlay(sock, from, msg, modo, info.title || "resultado");
            await barra.iniciar();
            if (!barra.ok) barra = null;
        }
        if (!silencioso && !barra) {
            {
                await enviarMensagemMusical(
                    sock,
                    from,
                    `〔 ⏳ PREPARANDO 〕\n\n🎵 *${info.title || "resultado"}*\n📦 ${modo === "audio" ? "ÁUDIO" : modo === "video" ? "VÍDEO" : "DOCUMENTO"}\n\nAguarde o envio...`,
                    msg
                );
            }
        }

        const ehAudio = modo === "audio";
        const formato = ehAudio
            ? `-f "bestaudio/best"`
            : `-f "best[ext=mp4]/best"`;

        let ultimoErro = null;

        // Mostra "gravando áudio..." / "digitando..." enquanto baixa — e renova a cada 8 s
        // (o WhatsApp apaga o aviso sozinho depois de uns segundos).
        const presenca = ehAudio ? "recording" : "composing";
        try { await sock.sendPresenceUpdate(presenca, from); } catch {}
        vigiaPresenca = setInterval(() => { sock.sendPresenceUpdate(presenca, from).catch(() => {}); }, 8000);

        // =========================================================
        // 🔒 CLIENTES DO yt-dlp
        // =========================================================
        // Nenhum dos fluxos converte o áudio para MP3/AAC/Opus: o arquivo
        // baixado é enviado no formato original.
        const clientes = resultado.randomMusic
            ? [
                '--extractor-args "youtube:player_client=android,ios"'
              ]
            : [
                '--extractor-args "youtube:player_client=android,ios"',
                '--extractor-args "youtube:player_client=android"',
                ''
              ];

        // /play: baixa SÓ o que apareceu no card (não troca por outra música).
        // Aleatória: pode usar as reservas se o sorteado estiver indisponível.
        const alvosYt = resultado.randomMusic ? candidatos.slice(0, 5) : [candidatos[0] || info];
        const TIMEOUT_YT = ehAudio ? 50000 : 120000;
        const dormir = ms => new Promise(r => setTimeout(r, ms));

        // Erros que são do VÍDEO (indisponível, privado, bloqueado...): trocar de
        // cliente não adianta, então pula direto pro próximo vídeo.
        const erroDoVideo = e => /unavailable|private video|has been removed|terminated|not available in your country|blocked it|copyright|confirm your age|members-only|live event|premiere/i
            .test(String(e?.message || ''));

        const matarFilho = ctl => { try { ctl?.filho?.kill('SIGKILL'); } catch {} };

        // ---------- yt-dlp ----------
        const rodarYtDlp = async (tmpl, ctl) => {
            try { await garantirYtDlp(); } catch (e) { ultimoErro = e; return null; }
            for (const candidato of alvosYt) {
                if (ctl?.cancelado) return null;
                const alvo = String(candidato.webpage_url || candidato.url || resultado.url || "").replace(/"/g, '\\"');
                if (!alvo) continue;

                for (const cliente of clientes) {
                    if (ctl?.cancelado) return null;
                    const filtroDuracao = resultado.randomMusic?.maxDuration
                        ? `--match-filter "duration <= ${Number(resultado.randomMusic.maxDuration)}" `
                        : '';
                    const comando =
                        `${comandoBase()} "${alvo}" ` +
                        `${formato} --no-playlist --no-warnings ` +
                        `${filtroDuracao}` +
                        `${cliente} --retries 1 --fragment-retries 1 --concurrent-fragments 8 ` +
                        `--socket-timeout 10 --extractor-retries 1 ` +
                        `--print-json -o "${tmpl}.%(ext)s"`;
                    try {
                        const { stdout } = await execPromise(comando, TIMEOUT_YT, ctl);
                        const achado = encontrarArquivo(tmpl, modo);
                        if (!achado) throw new Error("O download terminou, mas o arquivo não foi encontrado.");
                        const baixadoInfo = extrairJsonYtDlp(stdout);
                        return { arquivo: achado, titulo: baixadoInfo?.title || null, alvo: candidato, origem: 'yt-dlp' };
                    } catch (erro) {
                        if (ctl?.cancelado) return null;
                        ultimoErro = erro;
                        limparArquivos(tmpl);
                        if (erroDoVideo(erro)) break; // próximo vídeo
                        if (/429|too many requests/i.test(String(erro.message))) await dormir(1200);
                    }
                }
            }
            return null;
        };

        // ---------- API (áudio e vídeo) ----------
        // áudio E vídeo do YouTube pela API; links de outros sites seguem pelo yt-dlp
        const usarApi = config.MUSICA?.USAR_API !== false
            && !!extrairIdYoutube(info.webpage_url || info.url || resultado.url || '');

        let avisouLongo = false;
        const rodarApi = async (tmpl, ctl) => {
            const duracaoMax = Number(config.MUSICA?.API_MAX_DURACAO ?? 1200);
            // 🔁 Pesquisa por NOME: se o 1º vídeo falhar na API, tenta os próximos resultados
            // da mesma busca (outro upload da mesma música). Link direto continua só aquele vídeo.
            const principal = { ...info, webpage_url: info.webpage_url || info.url || resultado.url };
            const outrosDaBusca = candidatos
                .filter(c => c && (c.webpage_url || c.url) && extrairIdYoutube(c.webpage_url || c.url) !== extrairIdYoutube(principal.webpage_url || ''))
                .slice(0, 2);
            const alvosApi = resultado.randomMusic
                ? candidatos.slice(0, 3)
                : [principal, ...outrosDaBusca];

            for (const alvoApi of alvosApi) {
                if (ctl.cancelado) return null;
                const linkApi = alvoApi.webpage_url || alvoApi.url;
                const duracao = Number(alvoApi.duration || 0);
                if (!linkApi) continue;
                // ⏳ Áudio longo NÃO é bloqueado: o bot avisa que pode demorar e baixa mesmo assim.
                const longo = duracaoMax > 0 && duracao > duracaoMax;
                if (longo && !silencioso && !avisouLongo) {
                    avisouLongo = true;
                    const min = Math.round(duracao / 60);
                    try {
                        await enviarMensagemMusical(sock, from,
                            `⏳ Esse áudio é bem longo (${min} min). Pode demorar um pouco por causa do tamanho do arquivo, mas já estou baixando e te mando assim que terminar!`, msg);
                    } catch {}
                }
                try {
                    const via = ehAudio
                        ? await baixarAudioApi(linkApi, tmpl, { qualidade: config.MUSICA?.API_QUALIDADE || 128, longo, aoProgresso: f => barra?.progresso(f) })
                        : await baixarVideoApi(linkApi, tmpl, { qualidade: config.MUSICA?.API_QUALIDADE_VIDEO || 360, longo: true, aoProgresso: f => barra?.progresso(f) });
                    const achado = encontrarArquivo(tmpl, modo);
                    if (!achado) throw new Error("O download pela API terminou, mas o arquivo não foi encontrado.");
                    return { arquivo: achado, titulo: via.titulo || null, alvo: alvoApi, origem: 'api' };
                } catch (erroApi) {
                    console.log(`🎵 [API] Falhou: ${erroApi.message}`);
                    ultimoErro = erroApi; // o erro mostrado ao usuário passa a ser o da API
                    limparArquivos(tmpl);
                    if (/em pausa/i.test(String(erroApi.message))) break; // API toda fora: nem insiste
                }
            }
            return null;
        };

        // Aplica o resultado de quem GANHOU (título e, na aleatória, o vídeo certo no histórico).
        const aplicarVencedor = v => {
            arquivoReal = v.arquivo;
            if (v.titulo && (v.origem === 'yt-dlp' || !info.title)) info.title = v.titulo;
            if (v.alvo?.webpage_url && v.alvo.webpage_url !== info.webpage_url) {
                Object.assign(info, {
                    webpage_url: v.alvo.webpage_url,
                    url: v.alvo.url || v.alvo.webpage_url,
                    title: v.titulo || v.alvo.title || info.title
                });
            }
        };

        const doCache = !resultado.randomMusic ? lerCacheMusica(chaveCache) : null;
        if (doCache) {
            // ⚡ mesma música pedida há pouco: manda o arquivo que já está guardado (na hora)
            console.log(`⚡ [MÚSICA] Entregue pelo cache: ${path.basename(doCache)}`);
            arquivoReal = doCache; veioDoCache = true;
        } else if (usarApi) {
            // 🎵 ÁUDIO / VÍDEO / DOCUMENTO: primeiro pela API (provedores em paralelo, ver ytapi.js).
            const r = await rodarApi(template, { cancelado: false });
            if (r) {
                console.log(`⚡ [MÚSICA] Entregue por: ${r.origem}`);
                aplicarVencedor(r);
            } else if (config.MUSICA?.YTDLP_RESERVA !== false) {
                // 🛟 a API falhou: tenta o yt-dlp antes de desistir (antes dava erro direto)
                console.log('🎵 [MÚSICA] API falhou — tentando o yt-dlp como reserva...');
                barra?.semMedicao();
                const ctlReserva = { cancelado: false };
                const prazoReserva = setTimeout(() => { ctlReserva.cancelado = true; matarFilho(ctlReserva); }, 60000);
                const r2 = await rodarYtDlp(template, ctlReserva).finally(() => clearTimeout(prazoReserva));
                if (r2) { console.log('⚡ [MÚSICA] Entregue por: yt-dlp (reserva)'); aplicarVencedor(r2); }
            }
        } else {
            barra?.semMedicao();
            const r = await rodarYtDlp(template, null);
            if (r) aplicarVencedor(r);
        }

        if (!arquivoReal) {
            throw ultimoErro || new Error("Não foi possível baixar o resultado.");
        }

        if (ehAudio) {
            // NÃO converter, NÃO recodificar e NÃO extrair novamente.
            // O yt-dlp já baixou a faixa de áudio que será enviada.
            arquivoReal = await garantirSoAudio(arquivoReal);
        }
        if (!veioDoCache && !resultado.randomMusic) salvarCacheMusica(chaveCache, arquivoReal);

        const buffer = fs.readFileSync(arquivoReal);
        if (!buffer.length) throw new Error("O arquivo baixado está vazio.");

        const ext = path.extname(arquivoReal).toLowerCase();
        if (barra) await barra.completar();

        if (modo === "audio" && buffer.length > 90 * 1024 * 1024) {
            // arquivo gigante: o WhatsApp recusa como áudio, então vai como documento
            await sock.sendMessage(from, {
                document: buffer,
                mimetype: ext === ".mp3" ? "audio/mpeg" : "audio/mp4",
                fileName: `${titulo}${ext || ".mp3"}`
            }, { quoted: msg });

        } else if (modo === "audio") {
            const mimetype =
                ext === ".webm" ? "audio/ogg; codecs=opus" :
                ext === ".opus" ? "audio/ogg; codecs=opus" :
                ext === ".mp3" ? "audio/mpeg" :
                "audio/mp4";

            await sock.sendMessage(from, {
                audio: buffer,
                mimetype,
                fileName: `${titulo}${ext || ".m4a"}`,
                ptt: false
            }, { quoted: msg });

        } else if (modo === "video") {
            await sock.sendMessage(from, {
                video: buffer,
                mimetype: ext === ".webm" ? "video/webm" : "video/mp4",
                fileName: `${titulo}${ext || ".mp4"}`
            }, { quoted: msg });

        } else {
            await sock.sendMessage(from, {
                document: buffer,
                mimetype: ext === ".webm" ? "video/webm" : "video/mp4",
                fileName: `${titulo}${ext || ".mp4"}`
            }, { quoted: msg });
        }

        // 📊 a barrinha fica como "baixado ✅" e o áudio vem logo abaixo (não apaga mais)

        // Confirma o histórico SOMENTE depois que o arquivo foi entregue.
        // Assim um erro de download não "gasta" a música sorteada.
        if (resultado.randomMusic?.historicoChave) {
            const historico = lerHistoricoMusicaAleatoria();
            registrarMusicaAleatoriaBaixada(
                historico,
                resultado.randomMusic.historicoChave,
                info
            );
        }

        if (!silencioso && !barra) {
            await enviarMensagemMusical(
                sock,
                from,
`〔 ✅ CONCLUÍDO 〕\n\n🎵 *${info.title || titulo}*\n📦 ${modo === "audio" ? "Áudio" : modo === "video" ? "Vídeo" : "Documento"}\n\n✨ Enviado com sucesso!`,
                msg
            );
        }

    } catch (erro) {
        const RelErros = require("../relatorio-erros/relatorio-erros");
        RelErros.relatar(`download de ${modo === "video" ? "vídeo" : "música"} · ${info.title || "?"}`, erro);
        const tr = RelErros.traduzir(erro);
        const txtErro = `〔 ❌ ERRO NO DOWNLOAD 〕\n\n🎵 *${info.title || "Resultado"}*\n🧩 ${tr.oque}\n💡 ${tr.dica}`;
        if (barra && await barra.virarErro(txtErro)) return;
        await enviarMensagemMusical(
            sock,
            from,
txtErro,
            msg
        );
    } finally {
        if (barra) barra.parar();
        if (vigiaPresenca) clearInterval(vigiaPresenca);
        try { await sock.sendPresenceUpdate("paused", from); } catch {}
        limparArquivos(template);
        // Só a aleatória apaga o token; no /play ele continua valendo (10 min)
        // pra pessoa poder pedir também o vídeo, ver outras versões etc.
        if (resultado.randomMusic) resultadosPlay.delete(token);
    }
}

exports.processarEscolhaPlay = async function(sock, msg, idBotao) {
    const id = String(idBotao || "");

    // 📋 VER TUDO / 📂 TODAS AS OPÇÕES
    let m = id.match(/^play_(todos|outras|yt|link):(.+)$/);
    if (m) {
        if (m[1] === "todos") await enviarOpcoesPlay(sock, msg, m[2]);
        else if (m[1] === "outras") await enviarListaOutrasVersoes(sock, msg, m[2]);
        else await enviarLinkPlay(sock, msg, m[2], m[1]);
        return true;
    }

    // Escolheu uma versão na lista
    m = id.match(/^play_pick:([^:]+):(\d+)$/);
    if (m) {
        await escolherVersaoPlay(sock, msg, m[1], Number(m[2]));
        return true;
    }

    // 🎼 VER LETRA
    m = id.match(/^play_letra:(.+)$/);
    if (m) {
        await enviarLetraPlay(sock, msg, m[1]);
        return true;
    }

    const match = id.match(/^play_(audio|video|doc):(.+)$/);
    if (!match) return false;

    const modo = match[1];
    const token = match[2];

    // Silencioso: o único comentário do /play é o card do resultado (com a
    // capa). Depois do clique só chega a mídia — igual à música aleatória.
    await baixarResultadoPlay(sock, msg, token, modo, { silencioso: true });
    return true;
};
