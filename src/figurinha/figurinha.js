/* =================================================
   🎴 CRIADOR DE FIGURINHAS — ESTÁTICA / ANIMADA ✅ CORRIGIDO
   📁 Arquivo: figurinha.js
   🤖 ${config.BOT_NAME} • ${config.OWNER_NAME}
   🔊 FIGURINHA COM SOM: tenta enviar com áudio; se qualquer
      etapa falhar, sai a figurinha NORMAL e o motivo aparece
      SÓ NO CONSOLE (nunca no WhatsApp).
   🧹 Arquivos temporários: ficam numa pasta temporária do
      sistema e são APAGADOS no fim de cada figurinha.
   ================================================= */

const { exec, execFile, spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const https = require('https');
const crypto = require('crypto');
const baileys = require('@whiskeysockets/baileys');
const { downloadContentFromMessage } = baileys;
const config = require('../../config');
const { semSincroniaTexto } = require('../ffmpeg-compat/ffmpeg-compat');

/* =================================================
   🧪 MODO TESTE DO SOM  (troque aqui, nesta linha)
   -------------------------------------------------
   true  = SEMPRE sai a figurinha normal (rápido, garantida) e, logo
           depois, o bot tenta mandar também a versão COM SOM.
           Se a versão com som aparecer (com o ícone de alto-falante),
           o som funciona no seu bot.
   false = sai SÓ a versão com som; a normal só aparece se o som falhar.
           Só deixe false depois de ver a versão com som aparecer no
           seu WhatsApp, porque o WhatsApp pode aceitar a mensagem de
           som e simplesmente não mostrar, sem avisar o bot.
   ================================================= */
const ENVIAR_NORMAL_JUNTO = true;

/* =================================================
   ⚙️ AJUSTES (todos opcionais — no config.js)
   -------------------------------------------------
   FIGURINHA_SOM_ATIVO  = false  → desliga o som (sempre figurinha normal)
   FIGURINHA_ENVIAR_NORMAL_JUNTO = true/false → manda no lugar da linha acima
   FIGURINHA_SOM_FONTES = link do YouTube, URL de áudio, caminho de arquivo,
        ou uma lista misturando os três (sorteia um a cada figurinha).
        Usada como som das figurinhas feitas a partir de IMAGEM.
        Link do YouTube é baixado com o ytdl que já está instalado no bot
        (tenta @distube/ytdl-core, ytdl-core e @ybd-project/ytdl-core).
        Sem isso, ou se o download falhar, o bot gera um som curto sozinho
        (ding, pop, acorde...).
   FIGURINHA_YTDL_PACOTE = nome do pacote ytdl do seu bot, se for outro
        diferente dos três acima.
   ================================================= */
const DURACAO_VIDEO_SEG = 3;            // mesmo limite (-t 3) da figurinha animada
const DURACAO_SOM_IMAGEM_MAX = 9.8;     // figurinha de imagem aceita até 10s de som
const DURACAO_SOM_VIDEO_MAX = 9.8;      // figurinha de vídeo: a imagem continua com 3s, mas o ÁUDIO do vídeo vai até quase 10s (como as nativas)
const TEMPO_MAX_FFMPEG_MS = 90000;      // conversão da figurinha
const TEMPO_MAX_SOM_MS = 40000;         // tudo que é do som (se passar, desiste do som)
const TEMPO_MAX_YTDL_MS = 15000;        // download do som no YouTube (se passar, usa som gerado)
const TEMPO_VIGIA_REJEICAO_MS = 10000;  // quanto tempo espera o servidor recusar a mensagem de som
const TAMANHO_MAX_SOM_BAIXADO = 5 * 1024 * 1024;
const PACOTES_YTDL = ['@distube/ytdl-core', 'ytdl-core', '@ybd-project/ytdl-core'];
const PREFIXO_TMP = 'bot-figurinha-tmp-';
const IDADE_MAX_SOBRA_MS = 10 * 60 * 1000;
const MIMETYPE_SOM = 'audio/ogg; codecs=opus';
// ⚠️ A marca do som é uma chave de TEXTO (não Symbol) de propósito: o estilo-texto.js refaz toda
// mensagem que passa pelo sock.relayMessage (Object.entries) e isso APAGA chaves Symbol, o que
// fazia o som sumir e sair figurinha comum. Chave de texto com Buffer sobrevive a essa cópia, e o
// protobuf ignora chaves que ele não conhece.
const SIMBOLO_SOM = '__figurinhaSomBytes';

const somAtivo = () => config.FIGURINHA_SOM_ATIVO !== false;
const enviarNormalJunto = () =>
    config.FIGURINHA_ENVIAR_NORMAL_JUNTO !== undefined ? !!config.FIGURINHA_ENVIAR_NORMAL_JUNTO : ENVIAR_NORMAL_JUNTO;

// 📝 Trilha no CONSOLE (nunca no WhatsApp): mostra até onde o comando chegou
const trilha = (texto) => console.log('🎴 [FIGURINHA] ' + texto);
function passo(estado, texto) {
    estado.etapa = texto;
    console.log('🔊 [FIGURINHA COM SOM] ' + texto);
}

// 🎵 Sons gerados pelo próprio ffmpeg (sem internet, sem API, sem arquivo)
const SONS_GERADOS = [
    // ding
    'aevalsrc=0.5*sin(2*PI*880*t)*exp(-5*t)+0.3*sin(2*PI*1320*t)*exp(-6*t):d=1.2:s=48000',
    // pop
    'aevalsrc=0.6*sin(2*PI*(220+1200*exp(-25*t))*t)*exp(-10*t):d=0.6:s=48000',
    // acorde
    'aevalsrc=0.4*sin(2*PI*523*t)*exp(-4*t)+0.3*sin(2*PI*659*t)*exp(-4*t)+0.3*sin(2*PI*784*t)*exp(-4*t):d=1.4:s=48000',
    // subida
    'aevalsrc=0.5*sin(2*PI*(400+800*t)*t)*exp(-3*t):d=0.9:s=48000'
];

/* =================================================
   🧹 PASTA TEMPORÁRIA + LIMPEZA
   ================================================= */
const BASES_TMP = () => [os.tmpdir(), path.join(__dirname, '.tmp-figurinha')];

function criarPastaTemporaria() {
    let ultimoErro = null;
    for (const base of BASES_TMP()) {
        try {
            fs.mkdirSync(base, { recursive: true });
            return fs.mkdtempSync(path.join(base, PREFIXO_TMP));
        } catch (e) {
            ultimoErro = e;
        }
    }
    throw new Error('sem pasta temporária gravável: ' + (ultimoErro && ultimoErro.message));
}

function apagarPasta(pasta) {
    try {
        if (fs.rmSync) fs.rmSync(pasta, { recursive: true, force: true });
        else fs.rmdirSync(pasta, { recursive: true });
    } catch (e) {
        console.error('⚠️ Não consegui apagar a pasta temporária:', pasta, '-', e.message);
    }
}

// Apaga sobras antigas (queda do bot no meio de uma conversão, versões antigas deste arquivo...)
let ultimaLimpeza = 0;
function limparSobrasSeNecessario() {
    const agora = Date.now();
    if (agora - ultimaLimpeza < IDADE_MAX_SOBRA_MS) return;
    ultimaLimpeza = agora;

    for (const base of BASES_TMP()) {
        let itens = [];
        try { itens = fs.readdirSync(base); } catch { continue; }
        for (const nome of itens) {
            if (!nome.startsWith(PREFIXO_TMP)) continue;
            const caminho = path.join(base, nome);
            try {
                if (agora - fs.statSync(caminho).mtimeMs > IDADE_MAX_SOBRA_MS) apagarPasta(caminho);
            } catch {}
        }
    }

    // arquivos que as versões anteriores deixavam ao lado deste arquivo
    try {
        for (const nome of fs.readdirSync(__dirname)) {
            if (!/^(entrada|saida)_\d+_\d+\.(tmp|webp)$/.test(nome)) continue;
            const caminho = path.join(__dirname, nome);
            try {
                if (agora - fs.statSync(caminho).mtimeMs > IDADE_MAX_SOBRA_MS) fs.unlinkSync(caminho);
            } catch {}
        }
    } catch {}
}

/* =================================================
   🔧 FERRAMENTAS (ffmpeg / download / tempo limite)
   ================================================= */
function rodar(comando, tempoMax = TEMPO_MAX_FFMPEG_MS) {
    return new Promise((resolve, reject) => {
        exec(comando, { timeout: tempoMax, maxBuffer: 20 * 1024 * 1024 }, (erro, stdout, stderr) => {
            if (erro) { erro.stderr = stderr; return reject(erro); }
            resolve({ stdout, stderr });
        });
    });
}

function rodarFFmpeg(args, tempoMax = 30000) {
    return new Promise((resolve, reject) => {
        execFile('ffmpeg', ['-nostdin', ...args], { timeout: tempoMax, maxBuffer: 20 * 1024 * 1024 }, (erro, stdout, stderr) => {
            if (erro) { erro.stderr = stderr; return reject(erro); }
            resolve({ stdout, stderr });
        });
    });
}

// Lê o que o ffmpeg diz sobre o arquivo (tem áudio? quanto dura?) sem precisar do ffprobe
function infoMidia(arquivo) {
    return new Promise((resolve, reject) => {
        execFile('ffmpeg', ['-nostdin', '-hide_banner', '-i', arquivo], { timeout: 20000, maxBuffer: 5 * 1024 * 1024 }, (erro, stdout, stderr) => {
            // "ffmpeg -i" sem saída SEMPRE termina com erro; o que importa é o texto
            const texto = String(stderr || '');
            if (!/Input #0/.test(texto)) {
                return reject(new Error('ffmpeg não conseguiu ler a mídia: ' + ((erro && erro.message) || texto.slice(-300))));
            }
            const temAudio = /Stream #\d+:\d+[^\n]*: Audio:/.test(texto);
            const m = texto.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
            const duracao = m ? (+m[1]) * 3600 + (+m[2]) * 60 + parseFloat(m[3]) : null;
            resolve({ temAudio, duracao });
        });
    });
}

function baixarArquivo(url, destino, redirecionamentos = 0) {
    return new Promise((resolve, reject) => {
        const cliente = url.startsWith('https') ? https : http;
        const req = cliente.get(url, { timeout: 10000, headers: { 'User-Agent': 'Mozilla/5.0' } }, (res) => {
            if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
                res.resume();
                if (redirecionamentos >= 3) return reject(new Error('redirecionamentos demais'));
                return baixarArquivo(new URL(res.headers.location, url).toString(), destino, redirecionamentos + 1).then(resolve, reject);
            }
            if (res.statusCode !== 200) { res.resume(); return reject(new Error('HTTP ' + res.statusCode)); }
            const partes = [];
            let total = 0;
            res.on('data', (c) => {
                total += c.length;
                if (total > TAMANHO_MAX_SOM_BAIXADO) return req.destroy(new Error('arquivo de som grande demais'));
                partes.push(c);
            });
            res.on('end', () => {
                try { fs.writeFileSync(destino, Buffer.concat(partes)); resolve(); } catch (e) { reject(e); }
            });
            res.on('error', reject);
        });
        req.on('timeout', () => req.destroy(new Error('tempo esgotado ao baixar o som')));
        req.on('error', reject);
    });
}

function comLimite(promessa, ms, descricao) {
    let timer;
    const limite = new Promise((_, rej) => {
        timer = setTimeout(() => rej(new Error(`tempo esgotado (${ms / 1000}s) em: ${descricao()}`)), ms);
    });
    return Promise.race([promessa, limite]).finally(() => clearTimeout(timer));
}

/* =================================================
   🔊 SOM DA FIGURINHA
   -------------------------------------------------
   O áudio é feito em DOIS PASSOS (o WhatsApp às vezes responde
   "Couldn't play sticker sound" quando o Opus sai direto da fonte):
     1) fonte → Ogg/Opus estéreo 64k   2) Ogg → Ogg/Opus mono 32k
   ================================================= */
const ARGS_PASSO1 = ['-ac', '2', '-ar', '48000', '-c:a', 'libopus', '-b:a', '64k', '-f', 'ogg'];
const ARGS_PASSO2 = ['-vn', '-ac', '1', '-ar', '48000', '-c:a', 'libopus', '-b:a', '32k', '-f', 'ogg'];

function segundos(n) { return String(Math.max(0.3, Math.round(n * 100) / 100)); }

function passo2(entrada, destino) {
    return rodarFFmpeg(['-y', '-hide_banner', '-loglevel', 'error', '-i', entrada, ...ARGS_PASSO2, destino]);
}

// 🎥 VÍDEO: usa o áudio do próprio vídeo (um pouco mais curto que a figurinha, por causa do enchimento do Opus)
function extrairAudioDoVideo(entrada, destinoPasso1, maxSeg) {
    return rodarFFmpeg(['-y', '-hide_banner', '-loglevel', 'error', '-i', entrada, '-vn', '-t', segundos(maxSeg), ...ARGS_PASSO1, destinoPasso1]);
}

// 🎵 YTDL: pega o ytdl que já está instalado no bot (o mesmo dos comandos de música)
function carregarYtdl() {
    const nomes = [config.FIGURINHA_YTDL_PACOTE, ...PACOTES_YTDL].filter(Boolean);
    for (const nome of nomes) {
        try {
            const modulo = require(nome);
            const ytdl = typeof modulo === 'function' ? modulo : modulo && (modulo.default || modulo.ytdl);
            if (typeof ytdl === 'function') return ytdl;
        } catch {}
    }
    throw new Error('nenhum pacote ytdl instalado (tentei: ' + nomes.join(', ') + ')');
}

const ehLinkYoutube = (url) => /^https?:\/\/(www\.|m\.|music\.)?(youtube\.com|youtu\.be)\//i.test(url);

// Baixa só o começo do áudio: o stream do ytdl vai direto pro ffmpeg, que para ao chegar
// em maxSeg segundos. Nada é gravado em disco além do .ogg, na pasta temporária.
function baixarSomYoutube(url, destinoPasso1, maxSeg) {
    return new Promise((resolve, reject) => {
        let origem;
        let ff;
        let terminou = false;
        let stderr = '';
        const finalizar = (erro) => {
            if (terminou) return;
            terminou = true;
            clearTimeout(timer);
            try { if (origem) origem.destroy(); } catch {}
            try { if (ff) ff.kill('SIGKILL'); } catch {}
            if (erro) { if (stderr) erro.stderr = stderr; reject(erro); } else resolve();
        };
        const timer = setTimeout(() => finalizar(new Error('tempo esgotado baixando o som do YouTube')), TEMPO_MAX_YTDL_MS);

        try {
            const ytdl = carregarYtdl();
            origem = ytdl(url, { filter: 'audioonly', quality: 'lowestaudio', highWaterMark: 1 << 24 });
        } catch (e) { return finalizar(e); }

        ff = spawn('ffmpeg', ['-nostdin', '-y', '-hide_banner', '-loglevel', 'error', '-i', 'pipe:0', '-vn', '-t', segundos(maxSeg), ...ARGS_PASSO1, destinoPasso1], { stdio: ['pipe', 'ignore', 'pipe'] });
        ff.stdin.on('error', () => {}); // quebra de pipe: o ffmpeg já pegou o que precisava
        ff.stderr.on('data', (d) => { stderr += d; });
        ff.on('error', (e) => finalizar(e));
        ff.on('close', (codigo) => {
            if (codigo === 0 && fs.existsSync(destinoPasso1) && fs.statSync(destinoPasso1).size > 100) finalizar();
            else finalizar(new Error('ffmpeg não conseguiu usar o áudio do YouTube (código ' + codigo + ')'));
        });
        origem.on('error', (e) => finalizar(e || new Error('erro no ytdl')));
        origem.pipe(ff.stdin);
    });
}

// 🖼️ IMAGEM: só tem som se houver um configurado (YouTube/URL/arquivo); senão sai figurinha normal
function escolherFonteDeSom() {
    let fontes = config.FIGURINHA_SOM_FONTES;
    if (!fontes) return null;
    if (!Array.isArray(fontes)) fontes = [fontes];
    fontes = fontes.filter((f) => typeof f === 'string' && f.trim());
    if (!fontes.length) return null;
    return fontes[Math.floor(Math.random() * fontes.length)].trim();
}

async function gerarSomParaImagem(pasta, destinoFinal, estado) {
    const p1 = path.join(pasta, 'som-passo1.ogg');
    let pronto = false;
    try {
        const fonte = escolherFonteDeSom();
        if (fonte) {
            if (ehLinkYoutube(fonte)) {
                passo(estado, 'baixando o som do YouTube (ytdl)');
                await baixarSomYoutube(fonte, p1, DURACAO_SOM_IMAGEM_MAX);
            } else {
                passo(estado, 'buscando o som configurado');
                let origem = fonte; // arquivo do próprio usuário: só leitura, nunca é apagado
                if (/^https?:\/\//i.test(fonte)) {
                    origem = path.join(pasta, 'fonte-som.bin');
                    await baixarArquivo(fonte, origem);
                } else if (!fs.existsSync(fonte)) {
                    throw new Error('arquivo de som não existe: ' + fonte);
                }
                passo(estado, 'convertendo o som configurado');
                await rodarFFmpeg(['-y', '-hide_banner', '-loglevel', 'error', '-i', origem, '-vn', '-t', segundos(DURACAO_SOM_IMAGEM_MAX), ...ARGS_PASSO1, p1]);
            }
            pronto = true;
        }
    } catch (e) {
        console.error('🔇 [FIGURINHA COM SOM] som configurado falhou, vou usar um som gerado. Motivo:', e && e.message);
        if (e && e.stderr) console.error('   ffmpeg disse:', String(e.stderr).trim().slice(-300));
    }
    // sem som configurado (ou a fonte falhou): NÃO inventa bip, quem chamou manda figurinha normal
    if (!pronto) return false;
    passo(estado, 'ajustando o áudio para o formato da figurinha');
    await passo2(p1, destinoFinal);
    return true;
}

/* =================================================
   📦 MENSAGEM "FIGURINHA COM ÁUDIO" (formato novo do WhatsApp)
   -------------------------------------------------
   audioStickerMessage (campo 134)
     └─ FutureProofMessage.message (campo 1)
          └─ Message.stickerMessage (campo 26)
               └─ StickerMessage.audioMessage (campo 26)
   O Baileys ainda não conhece esse formato, então os bytes são
   montados aqui e o encoder do protocolo recebe um "desvio" só
   para essa mensagem. Todas as outras mensagens passam intactas.
   A mensagem leva também o campo stickerMessage "à vista" para o
   Baileys classificá-la como figurinha (mediatype=sticker); sem
   isso o WhatsApp pode aceitar e não mostrar nada.
   ================================================= */
function varint(n) {
    const bytes = [];
    while (n > 127) { bytes.push((n & 0x7f) | 0x80); n = Math.floor(n / 128); }
    bytes.push(n);
    return Buffer.from(bytes);
}

// campo "bloco de bytes": etiqueta + tamanho + conteúdo
function campo(numero, conteudo) {
    return Buffer.concat([varint(numero * 8 + 2), varint(conteudo.length), conteudo]);
}

// 🔎 diagnóstico: quantas vezes o desvio do som foi usado de verdade no envio
let usosEncoderSom = 0;

function instalarEncoderSom(proto) {
    const original = proto.Message.encode;
    if (original.__figurinhaSom) return;
    const novo = function encode(message, writer) {
        if (message && message[SIMBOLO_SOM]) {
            usosEncoderSom++;
            const w = writer || original.call(proto.Message, {});
            w.uint32(134 * 8 + 2).bytes(message[SIMBOLO_SOM]);
            return w;
        }
        return original.apply(this, arguments);
    };
    novo.__figurinhaSom = true;
    proto.Message.encode = novo;
}

function ehWebpAnimado(buffer) {
    if (buffer.slice(0, 120).includes('ANIM')) return true;
    // reforço: o cabeçalho VP8X tem um bit de "animação" (a etiqueta ANIM pode ficar além dos 120 bytes)
    return buffer.length > 21 && buffer.toString('ascii', 12, 16) === 'VP8X' && (buffer[20] & 0x02) !== 0;
}

/* =================================================
   🔊 STREAMING SIDECAR DO ÁUDIO
   -------------------------------------------------
   Sem ele o WhatsApp pode aceitar a mensagem e mostrar a figurinha
   SEM tocar o som. É um HMAC-SHA256 (10 bytes) de cada bloco de
   64 KiB do áudio cifrado, encadeado com os 16 bytes anteriores
   (no primeiro bloco, o IV). Antes de usar, confere o hash com o
   que foi enviado ao servidor.
   ================================================= */
const BLOCO_SIDECAR = 64 * 1024;

async function chavesDoAudio(mediaKey) {
    if (typeof baileys.getMediaKeys === 'function') {
        const k = await baileys.getMediaKeys(Buffer.from(mediaKey), 'audio');
        if (k && k.iv && k.cipherKey && k.macKey) return k;
    }
    // plano B: mesma derivação do Baileys (HKDF-SHA256, 112 bytes)
    const exp = Buffer.from(crypto.hkdfSync('sha256', Buffer.from(mediaKey), Buffer.alloc(32), Buffer.from('WhatsApp Audio Keys'), 112));
    return { iv: exp.subarray(0, 16), cipherKey: exp.subarray(16, 48), macKey: exp.subarray(48, 80) };
}

async function criarStreamingSidecar(audioBuffer, mediaKey, fileEncSha256) {
    const { iv, cipherKey, macKey } = await chavesDoAudio(mediaKey);
    const cifra = crypto.createCipheriv('aes-256-cbc', cipherKey, iv);
    const cifrado = Buffer.concat([cifra.update(audioBuffer), cifra.final()]);
    const mac = crypto.createHmac('sha256', macKey).update(iv).update(cifrado).digest().subarray(0, 10);
    const hash = crypto.createHash('sha256').update(cifrado).update(mac).digest();
    if (!hash.equals(Buffer.from(fileEncSha256))) throw new Error('o áudio cifrado não confere com o que foi enviado ao servidor');

    const partes = [];
    for (let ini = 0; ini < cifrado.length; ini += BLOCO_SIDECAR) {
        const anterior = ini === 0 ? iv : cifrado.subarray(ini - 16, ini);
        partes.push(
            crypto.createHmac('sha256', macKey).update(anterior).update(cifrado.subarray(ini, ini + BLOCO_SIDECAR)).digest().subarray(0, 10)
        );
    }
    return Buffer.concat(partes);
}

// Cita a mensagem do usuário, igual ao { quoted: msg } do sendMessage
function montarCitacao(msg) {
    try {
        const { normalizeMessageContent, getContentType, jidNormalizedUser } = baileys;
        const citada = normalizeMessageContent(msg.message);
        const tipo = getContentType(citada);
        const miolo = citada[tipo];
        const copia = miolo && typeof miolo === 'object' ? { ...miolo } : miolo;
        if (copia && typeof copia === 'object') delete copia.contextInfo;
        return {
            stanzaId: msg.key.id,
            participant: jidNormalizedUser(msg.key.participant || msg.key.remoteJid),
            quotedMessage: { [tipo]: copia }
        };
    } catch (e) {
        console.error('🔇 [FIGURINHA COM SOM] não consegui montar a citação (envio sem citar). Motivo:', e && e.message);
        return null;
    }
}

function novoIdDeMensagem(sock) {
    try {
        if (typeof baileys.generateMessageIDV2 === 'function') return baileys.generateMessageIDV2(sock.user && sock.user.id);
        if (typeof baileys.generateMessageID === 'function') return baileys.generateMessageID();
    } catch {}
    return undefined;
}

// Se o servidor do WhatsApp RECUSAR a mensagem (status de erro), avisa. Não detecta quando o
// celular simplesmente não mostra — por isso existe o modo teste lá em cima.
function vigiarRejeicao(sock, idMensagem, aoRejeitar) {
    if (!idMensagem || !sock.ev || typeof sock.ev.on !== 'function') return () => {};
    let encerrado = false;
    let timer;
    const parar = () => {
        if (encerrado) return;
        encerrado = true;
        clearTimeout(timer);
        try { if (typeof sock.ev.off === 'function') sock.ev.off('messages.update', ouvinte); } catch {}
    };
    const ouvinte = (atualizacoes) => {
        try {
            for (const a of atualizacoes || []) {
                if (a && a.key && a.key.id === idMensagem && a.update && a.update.status === 0) {
                    parar();
                    return aoRejeitar('o servidor do WhatsApp recusou a mensagem com som');
                }
            }
        } catch {}
    };
    timer = setTimeout(parar, TEMPO_VIGIA_REJEICAO_MS);
    sock.ev.on('messages.update', ouvinte);
    return parar;
}

async function enviarFigurinhaComSom({ sock, from, msg, bufferWebp, arquivoSom, duracaoSom, estado, aoRejeitar }) {
    const { proto, prepareWAMessageMedia } = baileys;
    if (
        !proto || !proto.Message || typeof proto.Message.encode !== 'function' ||
        !proto.Message.StickerMessage || typeof proto.Message.StickerMessage.encode !== 'function' ||
        !proto.Message.AudioMessage || typeof proto.Message.AudioMessage.encode !== 'function' ||
        typeof prepareWAMessageMedia !== 'function'
    ) {
        throw new Error('esta versão do Baileys não expõe proto/prepareWAMessageMedia');
    }
    if (typeof sock.relayMessage !== 'function' || typeof sock.waUploadToServer !== 'function') {
        throw new Error('o socket não tem relayMessage/waUploadToServer');
    }

    passo(estado, 'enviando a figurinha aos servidores do WhatsApp');
    const figPrep = await prepareWAMessageMedia(
        { sticker: bufferWebp, mimetype: 'image/webp', width: 512, height: 512 },
        { upload: sock.waUploadToServer }
    );
    const sticker = figPrep && figPrep.stickerMessage;
    if (!sticker) throw new Error('upload da figurinha não devolveu stickerMessage');
    sticker.isAnimated = ehWebpAnimado(bufferWebp);

    passo(estado, 'enviando o áudio aos servidores do WhatsApp');
    const bufferSom = fs.readFileSync(arquivoSom);
    const somPrep = await prepareWAMessageMedia(
        { audio: bufferSom, mimetype: MIMETYPE_SOM, seconds: Math.max(1, Math.round(duracaoSom)), ptt: false },
        { upload: sock.waUploadToServer }
    );
    const audio = somPrep && somPrep.audioMessage;
    if (!audio) throw new Error('upload do áudio não devolveu audioMessage');

    // 🔊 sidecar: é ele que faz o alto-falante tocar. Se falhar, segue sem (como era antes).
    try {
        if (!audio.mediaKey || !audio.fileEncSha256) throw new Error('upload do áudio não devolveu mediaKey/fileEncSha256');
        passo(estado, 'gerando o sidecar do áudio');
        audio.streamingSidecar = await criarStreamingSidecar(bufferSom, audio.mediaKey, audio.fileEncSha256);
    } catch (e) {
        console.error('🔇 [FIGURINHA COM SOM] sidecar do áudio falhou (sigo sem ele). Motivo:', e && e.message);
    }

    passo(estado, 'montando a mensagem de figurinha com áudio');
    const citacao = montarCitacao(msg);
    if (citacao) sticker.contextInfo = citacao;

    const bytesSticker = Buffer.concat([
        Buffer.from(proto.Message.StickerMessage.encode(sticker).finish()),
        campo(26, Buffer.from(proto.Message.AudioMessage.encode(audio).finish()))
    ]);
    const futuro = campo(1, campo(26, bytesSticker));
    // stickerMessage à vista = só para o Baileys classificar (type=media, mediatype=sticker);
    // quem vai pro fio são os bytes do desvio (SIMBOLO_SOM).
    const mensagem = { stickerMessage: sticker, [SIMBOLO_SOM]: futuro };

    instalarEncoderSom(proto);
    const esperado = campo(134, futuro);
    const obtido = Buffer.from(proto.Message.encode(mensagem).finish());
    if (!obtido.equals(esperado)) {
        throw new Error('o encoder do protocolo não aceitou o desvio (bytes diferentes do esperado)');
    }

    if (estado.cancelado) throw new Error('cancelado antes do envio (passou do tempo limite)');
    passo(estado, 'enviando a figurinha com áudio');
    try {
        let versaoBaileys = 'desconhecida';
        try { versaoBaileys = require('@whiskeysockets/baileys/package.json').version; } catch {}
        console.log('🔎 [FIGURINHA COM SOM] Baileys versão: ' + versaoBaileys + ' | sidecar: ' + (audio.streamingSidecar ? 'sim (' + audio.streamingSidecar.length + ' bytes)' : 'NÃO'));
    } catch {}
    usosEncoderSom = 0;
    const messageId = novoIdDeMensagem(sock);
    const pararVigia = vigiarRejeicao(sock, messageId, aoRejeitar);
    try {
        const idFinal = await sock.relayMessage(from, mensagem, messageId ? { messageId } : {});
        console.log('🔊 [FIGURINHA COM SOM] mensagem com som entregue ao WhatsApp (id ' + (messageId || idFinal) + ')');
        console.log(usosEncoderSom > 0
            ? '🔎 [FIGURINHA COM SOM] desvio do som FOI usado no envio (' + usosEncoderSom + 'x)'
            : '🔎 [FIGURINHA COM SOM] ⚠️ desvio do som NÃO foi usado: esta versão do Baileys ignorou o encoder adaptado');
        if (!messageId && idFinal) vigiarRejeicao(sock, idFinal, aoRejeitar);
    } catch (e) {
        pararVigia();
        throw e;
    }
}

async function tentarFigurinhaComSom({ sock, from, msg, tipo, pasta, tempInput, bufferFinal, estado, aoRejeitar }) {
    const arquivoSom = path.join(pasta, 'som.ogg');

    if (tipo === 'video') {
        passo(estado, 'verificando se o vídeo tem áudio');
        const info = await infoMidia(tempInput);
        if (!info.temAudio) {
            console.log('🔇 [FIGURINHA COM SOM] vídeo sem áudio — saiu figurinha normal.');
            return false;
        }
        passo(estado, 'extraindo o áudio do vídeo');
        const maxSeg = Math.max(0.5, Math.min(info.duracao || DURACAO_VIDEO_SEG, DURACAO_SOM_VIDEO_MAX) - 0.1);
        const p1 = path.join(pasta, 'som-passo1.ogg');
        await extrairAudioDoVideo(tempInput, p1, maxSeg);
        passo(estado, 'ajustando o áudio para o formato da figurinha');
        await passo2(p1, arquivoSom);
    } else {
        const temSom = await gerarSomParaImagem(pasta, arquivoSom, estado);
        if (!temSom) {
            console.log('🔇 [FIGURINHA COM SOM] imagem sem som configurado — saiu figurinha normal.');
            return false;
        }
    }

    passo(estado, 'conferindo o áudio gerado');
    const infoSom = await infoMidia(arquivoSom);
    if (!infoSom.temAudio || !fs.existsSync(arquivoSom) || fs.statSync(arquivoSom).size < 100) {
        throw new Error('o áudio gerado veio vazio');
    }
    const duracaoSom = infoSom.duracao || (tipo === 'video' ? DURACAO_VIDEO_SEG : 1);

    await enviarFigurinhaComSom({ sock, from, msg, bufferWebp: bufferFinal, arquivoSom, duracaoSom, estado, aoRejeitar });
    return true;
}

/**
 * Função principal — COMANDO ou AUTOMÁTICO
 * @param {boolean} modoAutomatico — true = sem avisos / sem frases
 */
async function criarFigurinha(sock, msg, modoAutomatico = false) {
    const from = msg.key.remoteJid;
    const remetente = msg.key.participant || msg.key.remoteJid;
    const nomeUsuario = msg.pushName || remetente.split('@')[0];
    const ehGrupo = from.endsWith("@g.us");

    // 📍 Definição de local
    let localEnvio = "💬 CONVERSA PRIVADA";
    if (ehGrupo) {
        // Tenta pegar nome do grupo
        const grupoInfo = await sock.groupMetadata(from).catch(() => null);
        localEnvio = grupoInfo?.subject || "👥 GRUPO DESCONHECIDO";
    }

    // 📅 HORA E DATA PARA COLOCAR NA INFORMAÇÃO
    const agora = new Date();
    const dataHora = agora.toLocaleString("pt-BR", {
        day: "2-digit", month: "2-digit", year: "numeric",
        hour: "2-digit", minute: "2-digit", second: "2-digit"
    });

    // 📥 IDENTIFICA MÍDIA
    const midiaDireta = msg.message?.imageMessage || msg.message?.videoMessage;
    const midiaResposta = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;

    const mensagemComMidia = midiaDireta || midiaResposta?.imageMessage || midiaResposta?.videoMessage;
    const tipoDireto = msg.message?.imageMessage ? 'image' : msg.message?.videoMessage ? 'video' : null;
    const tipoResposta = midiaResposta?.imageMessage ? 'image' : midiaResposta?.videoMessage ? 'video' : null;
    const tipo = tipoDireto || tipoResposta;

    if (!tipo) {
        if (!modoAutomatico) {
            try { console.log("🔎 FIGURINHA SEM MÍDIA — mensagem que chegou:", JSON.stringify(msg.message, (k, v) => (v && v.type === "Buffer") || k === "jpegThumbnail" ? "[bin]" : v).slice(0, 1500)); } catch {}
            return sock.sendMessage(from, {
                text: `┅┄┅┄『 ✦ 』┄┅┄┅┄
 🖼️ *ERRO AO CRIAR!*
┅┄┅┄『 ✦ 』┄┅┄┅┄
Envie uma imagem ou vídeo E use o comando,
ou então RESPONDA em cima da mídia com:
┅┄┅┄『 ✦ 』┄┅┄┅┄
${config.PREFIX}s / ${config.PREFIX}sticker
┅┄┅┄『 ✦ 』┄┅┄┅┄`
            }, { quoted: msg });
        }
        return;
    }

    let pasta = null;
    let limpezaComOSom = false; // true = quem apaga a pasta é a tarefa do som (segundo plano)
    try {
        limparSobrasSeNecessario();
        trilha(`pedido recebido (${tipo}${modoAutomatico ? ', automático' : ''})`);

        // ⏳ MENSAGEM DE ESPERA — SÓ NO COMANDO (texto simples, sem enfeites)
        if (!modoAutomatico) {
            await sock.sendMessage(from, { text: "⏳ Convertendo..." }, { quoted: msg });
        }

        // ⬇️ BAIXA ARQUIVO
        const stream = await downloadContentFromMessage(mensagemComMidia, tipo);
        let buffer = Buffer.from([]);
        for await (const chunk of stream) {
            buffer = Buffer.concat([buffer, chunk]);
        }
        trilha(`mídia baixada (${Math.round(buffer.length / 1024)} KB)`);

        // 📁 ARQUIVOS TEMPORÁRIOS — numa pasta temporária do sistema, apagada no final
        pasta = criarPastaTemporaria();
        const tempInput = path.join(pasta, 'entrada.tmp');
        const tempOutput = path.join(pasta, 'saida.webp');

        fs.writeFileSync(tempInput, buffer);
        buffer = null;

        // ⚙️ ✅ CORREÇÃO PRINCIPAL: VÍDEO AGORA ANIMA DE VERDADE
        let comandoFFmpeg;

        if (tipo === "video") {
            // 🎥 VÍDEO ANIMADO — LIMITE 3s, LOOP CORRETO, QUALIDADE BOA
            // ⚡ compression_level mais baixo (0-6, padrão era 4) = codifica
            // bem mais rápido pro webp animado, com perda de qualidade quase
            // imperceptível numa figurinha. threads 0 deixa o ffmpeg usar
            // todos os núcleos disponíveis pra decodificar/escalar.
            comandoFFmpeg = `ffmpeg -y -threads 0 -i "${tempInput}"
                -t 3
                -vf "scale=512:512:force_original_aspect_ratio=increase,crop=512:512:(iw-512)/2:(ih-512)/2,fps=12:round=up"
                -c:v libwebp
                -preset default
                -compression_level 2
                -loop 1
                -lossless 0
                -quality 80
                -an ${semSincroniaTexto()}
                -f webp "${tempOutput}"`;
        } else {
            // 🖼️ IMAGEM ESTÁTICA
            // ⚡ Antes usava lossless 1 + qualidade 100, que é o modo mais
            // lento do encoder webp. Lossy com qualidade alta fica visualmente
            // idêntico numa figurinha e converte muito mais rápido.
            comandoFFmpeg = `ffmpeg -y -threads 0 -i "${tempInput}"
                -vcodec libwebp
                -vf "scale=512:512:force_original_aspect_ratio=increase,crop=512:512:(iw-512)/2:(ih-512)/2"
                -preset picture
                -compression_level 3
                -lossless 0
                -loop 0
                -an ${semSincroniaTexto()}
                -q:v 90 "${tempOutput}"`;
        }

        // ⚡ EXECUÇÃO
        try {
            await rodar(comandoFFmpeg.replace(/\s+/g, ' '));
        } catch (erroExec) {
            console.error("❌ ERRO CONVERSÃO:", erroExec.message);
            if (!modoAutomatico) {
                return sock.sendMessage(from, {
                    text: `┅┄┅┄『 ✦ 』┄┅┄┅┄
 ❌ *FALHA NA CRIAÇÃO!*
┅┄┅┄『 ✦ 』┄┅┄┅┄
Arquivo muito longo ou corrompido.
Tente novamente!
┅┄┅┄『 ✦ 』┄┅┄┅┄`
                }, { quoted: msg });
            }
            return;
        }

        // ✅ 📦 AQUI É ONDE COLOCAMOS TODAS AS INFORMAÇÕES QUE VOCÊ QUER
        const bufferSemEtiqueta = fs.readFileSync(tempOutput);

        // 📋 DADOS QUE APARECEM AO CLICAR NA FIGURINHA (nome do pacote + autor).
        // Eles precisam ser gravados DENTRO do arquivo .webp: mandar "packname" e
        // "author" no sendMessage não funciona (o Baileys ignora esses campos).
        let bufferFinal = bufferSemEtiqueta;
        try {
            const { adicionarMetadados } = require('../figurinha-meta/figurinha-meta');
            bufferFinal = adicionarMetadados(bufferSemEtiqueta, {
                packname: `🎴 ${config.BOT_NAME} • ${config.OWNER_NAME}`,
                author: `👑 CRIADOR: ${config.OWNER_NAME}
👤 FEITO POR: ${nomeUsuario}
📍 LOCAL: ${localEnvio}
⏰ DATA/HORA: ${dataHora}`
            });
        } catch (erroMeta) {
            console.error("⚠️ ERRO METADADOS (figurinha saiu sem nome/autor):", erroMeta && erroMeta.message);
        }
        trilha(`conversão pronta (${Math.round(bufferFinal.length / 1024)} KB)`);

        // 📤 FIGURINHA NORMAL (só manda uma vez, não importa quantos caminhos peçam)
        let normalEnviada = false;
        const enviarNormal = async () => {
            if (normalEnviada) return;
            normalEnviada = true;
            await sock.sendMessage(from, {
                sticker: bufferFinal,
                mimetype: "image/webp"
            }, { quoted: msg });
            trilha('figurinha normal enviada');
        };

        const estado = { etapa: 'início', cancelado: false };
        const tentarSom = (aoRejeitar) => comLimite(
            tentarFigurinhaComSom({ sock, from, msg, tipo, pasta, tempInput, bufferFinal, estado, aoRejeitar }),
            TEMPO_MAX_SOM_MS,
            () => estado.etapa
        );
        const logarFalhaSom = (erroSom) => {
            estado.cancelado = true;
            console.error(`🔇 [FIGURINHA COM SOM] falhou na etapa "${estado.etapa}" — ficou só a figurinha normal. Motivo:`, (erroSom && erroSom.message) || erroSom);
            if (erroSom && erroSom.stderr) console.error('   ffmpeg disse:', String(erroSom.stderr).trim().slice(-400));
        };

        if (!somAtivo()) {
            await enviarNormal();
        } else if (enviarNormalJunto()) {
            // 🧪 MODO TESTE: a normal sai já; o som é tentado em segundo plano (não trava o bot)
            await enviarNormal();
            limpezaComOSom = true;
            const pastaDoSom = pasta;
            tentarSom((motivo) => console.error('🔇 [FIGURINHA COM SOM] ' + motivo + '.'))
                .catch(logarFalhaSom)
                .finally(() => apagarPasta(pastaDoSom));
        } else {
            // ✅ MODO FINAL: só a versão com som; a normal entra se o som falhar ou for recusado
            let saiuComSom = false;
            try {
                saiuComSom = await tentarSom((motivo) => {
                    console.error('🔇 [FIGURINHA COM SOM] ' + motivo + ' — mandando a figurinha normal.');
                    enviarNormal().catch((e) => console.error('⚠️ ERRO ao mandar a figurinha normal:', e && e.message));
                });
            } catch (erroSom) {
                logarFalhaSom(erroSom);
            }
            if (!saiuComSom) await enviarNormal();
        }

    } catch (erroGeral) {
        console.error("⚠️ ERRO:", erroGeral);
        if (!modoAutomatico) {
            await sock.sendMessage(from, { text: `😵 *OPSSS!* Verifique a conexão e tente novamente!` }, { quoted: msg }).catch(() => {});
        }
    } finally {
        // 🧹 LIMPEZA FINAL — sempre, dando certo ou errado
        if (pasta && !limpezaComOSom) apagarPasta(pasta);
    }
}

module.exports = { criarFigurinha };
