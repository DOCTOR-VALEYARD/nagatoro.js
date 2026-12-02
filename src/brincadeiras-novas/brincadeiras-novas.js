/* =================================================
   🎭 NAGATORO — BRINCADEIRAS NOVAS (com GIF automático)
   📁 src/brincadeiras-novas/brincadeiras-novas.js

   .belezura .petometro .heterometro .bafo .radar .patriotometro
   .chifrometro .gadoalerta .qibaixo .tomate .cabaçometro .zumbido
   .comunometro .saldometro .chadscore .realidade .ovada .parasita

   🎬 GIF: mesmo método do tapa/matar/beijar (apis-publicas → gifAnime):
      nekos.best  →  baixa o GIF  →  ffmpeg vira MP4  →  manda com gifPlayback.
      Cada brincadeira tem categorias candidatas; se uma não existir ou
      falhar, tenta a próxima. Reserva: waifu.pics e, por último, os GIFs
      que você subiu em src/midias/gifs/<comando>/ (igual às outras).
   ⚠️ Tudo é zoeira com número sorteado. Sem ofensa a ninguém.
================================================= */

const axios = require("axios");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");
const config = require("../../config");

const UA = { "User-Agent": "NagatoroBot/5.0 (bot de WhatsApp)" };
const sortear = (l) => l[Math.floor(Math.random() * l.length)];
const inteiro = (min, max) => min + Math.floor(Math.random() * (max - min + 1));

function numeroDe(jid) {
    try { return require("../grupo/grupo").normalize(jid); } catch { return String(jid || "").split(":")[0].split("@")[0]; }
}

/* ───────────────────────── 🎬 GIF (mesmo método do gifAnime) ───────────────────────── */

function ffmpeg(args) {
    return new Promise((resolve, reject) => {
        const p = spawn("ffmpeg", args, { stdio: ["ignore", "ignore", "pipe"] });
        let e = "";
        p.stderr.on("data", d => { e += d; });
        p.once("error", reject);
        p.once("close", c => c === 0 ? resolve() : reject(new Error(e.slice(-300))));
        setTimeout(() => { try { p.kill("SIGKILL"); } catch {} }, 20000);
    });
}

// qualquer GIF/WebP em Buffer → MP4 (único formato que o WhatsApp anima com gifPlayback)
async function gifParaMp4(buffer, ext = "gif") {
    const tmp = path.join(os.tmpdir(), `nbr_${Date.now()}_${Math.random().toString(36).slice(2)}`);
    try {
        fs.writeFileSync(`${tmp}.${ext}`, buffer);
        await ffmpeg(["-y", "-i", `${tmp}.${ext}`, "-movflags", "faststart", "-pix_fmt", "yuv420p",
            "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2", "-an", "-t", "8", `${tmp}.mp4`]);
        const mp4 = fs.readFileSync(`${tmp}.mp4`);
        return mp4.length > 1000 ? mp4 : null;
    } catch { return null; }
    finally { for (const x of [`.${ext}`, ".mp4"]) { try { fs.unlinkSync(tmp + x); } catch {} } }
}

async function baixarBuffer(url, ms = 9000) {
    const r = await axios.get(url, { timeout: ms, headers: UA, responseType: "arraybuffer", maxContentLength: 12 * 1024 * 1024 });
    return Buffer.from(r.data);
}

// 1) nekos.best — o mesmo serviço que o tapa/matar/beijar já usam
async function gifNekos(categorias) {
    for (const cat of categorias) {
        try {
            const r = await axios.get(`https://nekos.best/api/v2/${cat}`, { timeout: 5000, headers: UA });
            const item = r.data?.results?.[0];
            if (!item?.url) continue;
            const mp4 = await gifParaMp4(await baixarBuffer(item.url), "gif");
            if (mp4) return { video: mp4, anime: item.anime_name || "" };
        } catch { /* categoria inexistente/instável → próxima */ }
    }
    return null;
}

// 2) waifu.pics — reserva, caso o nekos.best esteja fora do ar
async function gifWaifu(categorias) {
    for (const cat of categorias) {
        try {
            const r = await axios.get(`https://api.waifu.pics/sfw/${cat}`, { timeout: 5000, headers: UA });
            const url = r.data?.url;
            if (!url || !/\.(gif|webp)$/i.test(url)) continue;
            const mp4 = await gifParaMp4(await baixarBuffer(url), /\.webp$/i.test(url) ? "webp" : "gif");
            if (mp4) return { video: mp4, anime: "" };
        } catch {}
    }
    return null;
}

// 3) GIFs que o dono subiu em src/midias/gifs/<comando>/ (mesma pasta do .configurar-bot subirgif)
async function gifLocal(comando) {
    try {
        const pasta = path.join(__dirname, "../midias/gifs", comando);
        const arquivos = fs.readdirSync(pasta).filter(f => /\.(mp4|gif)$/i.test(f));
        if (!arquivos.length) return null;
        const escolhido = path.join(pasta, sortear(arquivos));
        if (/\.mp4$/i.test(escolhido)) return { video: fs.readFileSync(escolhido), anime: "" };
        const mp4 = await gifParaMp4(fs.readFileSync(escolhido), "gif");
        return mp4 ? { video: mp4, anime: "" } : null;
    } catch { return null; }
}

async function buscarGif(comando, def) {
    return (await gifNekos(def.nekos)) || (await gifWaifu(def.waifu || [])) || (await gifLocal(comando)) || null;
}

async function enviarComGif(sock, from, msg, comando, def, texto, mentions = []) {
    let g = null;
    try { g = await buscarGif(comando, def); } catch (e) { console.error(`⚠️ GIF de ${comando}:`, e?.message || e); }
    if (g) {
        try {
            return await sock.sendMessage(from, {
                video: g.video, gifPlayback: true,
                caption: texto + (g.anime ? `\n\n🎬 _${g.anime}_` : ""),
                mentions
            }, { quoted: msg });
        } catch (e) { console.error(`❌ envio do GIF de ${comando}:`, e?.message || e); }
    }
    // GIF indisponível agora (API fora + ffmpeg/local sem nada): a brincadeira não morre
    return sock.sendMessage(from, { text: texto, mentions }, { quoted: msg });
}

/* ───────────────────────── 👤 ALVO ───────────────────────── */

function pegarAlvo(msg) {
    const ctx = msg.message?.extendedTextMessage?.contextInfo || {};
    const remetente = msg.key.participant || msg.key.participantAlt || msg.key.remoteJid;
    const alvo = ctx.mentionedJid?.[0] || ctx.participant || null;
    return { remetente, alvo, alvoOuEu: alvo || remetente };
}

const barra = (p) => { const c = Math.round(p / 10); return "█".repeat(c) + "░".repeat(10 - c); };

/* ───────────────────────── 📊 MEDIDORES ───────────────────────── */
// cada faixa: [até quanto, frase]. Resultado sempre sorteado.
const MEDIDORES = {
    belezura: {
        emoji: "😍", titulo: "BELEZURA", rotulo: "Nível de beleza", sufixo: "de beleza",
        nekos: ["blush", "smile", "wink"], waifu: ["blush", "smile", "wink"],
        faixas: [
            [20, "O espelho pediu um tempinho pra se recompor 🪞"],
            [40, "Tem charme escondido aí, só falta achar o ângulo 📸"],
            [60, "Bonitinho(a), passa no teste da luz do banheiro 💡"],
            [80, "Beleza de capa de revista. Cuidado com o ego~ ✨"],
            [100, "O sol pediu licença pra você entrar na foto ☀️"]
        ]
    },
    petometro: {
        emoji: "🌹", titulo: "PETÔMETRO", rotulo: "Petômetro", sufixo: "no petômetro",
        nekos: ["smug", "laugh"], waifu: ["smug", "happy"],
        faixas: [
            [20, "Quase nada no radar. Resultado sorteado, hein 🎲"],
            [40, "Uma pitadinha, nada que mude a ceia de Natal 🍽️"],
            [60, "Meio a meio: a resenha do grupo vai render 🗣️"],
            [80, "Bandeira vermelha tremulando no perfil 🚩"],
            [100, "Nível máximo no medidor! (é só brincadeira, senpai) 🎉"]
        ]
    },
    heterometro: {
        emoji: "🧪", titulo: "HETERÔMETRO", rotulo: "Heterômetro", sufixo: "no heterômetro",
        nekos: ["stare", "think", "smug"], waifu: ["smug", "wink"],
        faixas: [
            [20, "O laboratório imaginário anotou e guardou segredo 🔬"],
            [40, "Resultado sorteado e sem validade científica nenhuma 🧫"],
            [60, "Equilibrado como café com leite ☕"],
            [80, "Os números do medidor falaram alto (e são aleatórios) 📊"],
            [100, "Gráfico estourou a escala. Pura zoeira de bot! 🎈"]
        ]
    },
    bafo: {
        emoji: "💨", titulo: "BAFÔMETRO", rotulo: "Nível de bafo", sufixo: "de bafo",
        nekos: ["nope", "facepalm"], waifu: ["cringe", "bonk"],
        faixas: [
            [20, "Hálito de menta fresquinha 🌿"],
            [40, "Normal. Só não fala muito de perto 😶"],
            [60, "Já deu pra sentir o aviso de longe 😬"],
            [80, "Mascou alho, cebola e a coragem junto 🧄"],
            [100, "Compra uma pastilha. Agora. Por favor. 🆘"]
        ]
    },
    patriotometro: {
        emoji: "🇧🇷", titulo: "PATRIOTÔMETRO", rotulo: "Patriotismo", sufixo: "de patriotismo",
        nekos: ["thumbsup", "nod", "happy"], waifu: ["happy", "smile"],
        faixas: [
            [20, "Só lembra do país em dia de jogo da Seleção ⚽"],
            [40, "Gosta do feriado, e isso já conta 🏖️"],
            [60, "Sabe a letra do hino até a segunda estrofe 🎶"],
            [80, "Cantou o hino com a mão no peito 🫡"],
            [100, "Acordou, tomou café com pão de queijo e saudou a bandeira ☕"]
        ]
    },
    chifrometro: {
        emoji: "🦌", titulo: "CHIFRÔMETRO", rotulo: "Nível de chifre", sufixo: "de chifre",
        nekos: ["pout", "cry", "facepalm"], waifu: ["cry", "bonk"],
        faixas: [
            [20, "Cabeça limpinha, nenhum galho à vista 🌱"],
            [40, "Uma pontinha apareceu, deve ser só o cabelo 💇"],
            [60, "Passando em portas com cuidado já 🚪"],
            [80, "Os alces do grupo pediram autógrafo 🦌"],
            [100, "Chifre tão grande que pega sinal de Wi-Fi 📡"]
        ]
    },
    gadoalerta: {
        emoji: "🐂", titulo: "GADO ALERTA", rotulo: "Nível de gado", sufixo: "de gado",
        nekos: ["nom", "baka", "stare"], waifu: ["nom", "happy"],
        faixas: [
            [20, "Pasto vazio. Zero muuu detectado 🌾"],
            [40, "Mugiu baixinho de vez em quando 🐄"],
            [60, "Já curtiu foto antiga às 3 da manhã 📱"],
            [80, "Manda bom dia de coração todo dia 🌅"],
            [100, "Boiada completa! Alguém chama o peão 🤠"]
        ]
    },
    qibaixo: {
        emoji: "🧠", titulo: "QI BAIXO", rotulo: "QI", sufixo: "",
        nekos: ["baka", "facepalm", "think"], waifu: ["bonk", "cringe"],
        qi: true,
        faixas: [
            [60, "O neurônio saiu pra comprar pão e não voltou 🍞"],
            [85, "Funciona, mas só no modo economia de energia 🔋"],
            [110, "Na média. O Wi-Fi do cérebro oscila às vezes 📶"],
            [135, "Pensa rápido, só às vezes esquece onde deixou a chave 🔑"],
            [200, "Cérebro de gênio, quase um Doctor Who 🧬"]
        ]
    },
    cabacometro: {
        emoji: "🎃", titulo: "CABAÇÔMETRO", rotulo: "Nível de cabaço", sufixo: "no cabaçômetro",
        nekos: ["blush", "pout", "shrug"], waifu: ["blush", "smile"],
        faixas: [
            [20, "Veterano(a) de guerra, cheio de histórias 🎖️"],
            [40, "Já tem alguma experiência, nada de pânico 😌"],
            [60, "Nem lá, nem cá. Mistério total 🕵️"],
            [80, "Ainda cora quando falam de qualquer coisa 😳"],
            [100, "Tão puro(a) que brilha no escuro ✨"]
        ]
    },
    comunometro: {
        emoji: "🚩", titulo: "COMUNÔMETRO", rotulo: "Comunômetro", sufixo: "no comunômetro",
        nekos: ["nod", "think", "smug"], waifu: ["smug", "wink"],
        faixas: [
            [20, "Nem sabe onde fica o Kremlin no mapa 🗺️"],
            [40, "Só divide o lanche, e olhe lá 🥪"],
            [60, "Meio termo: já dividiu a conta e a bronca 🧾"],
            [80, "Todo mundo na mesma panela, e ninguém reclama 🍲"],
            [100, "Medidor no máximo! (sorteio puro, é só piada) 🎲"]
        ]
    },
    saldometro: {
        emoji: "💸", titulo: "SALDÔMETRO", rotulo: "Nível de pobreza", sufixo: "de pobreza",
        nekos: ["cry", "shrug", "pout"], waifu: ["cry", "cringe"],
        saldo: true,
        faixas: [
            [20, "Conta gorda. Paga o lanche do grupo, né? 🤑"],
            [40, "Tá tranquilo, só não vacila no delivery 🛵"],
            [60, "Fim de mês chegando e o saldo já sentiu 📅"],
            [80, "Carteira em modo avião: só aceita pix de amor ✈️"],
            [100, "Saldo negativo até no cheque especial do vizinho 🫠"]
        ]
    },
    chadscore: {
        emoji: "🗿", titulo: "CHAD SCORE", rotulo: "Nível de Gigachad", sufixo: "de Gigachad",
        nekos: ["smug", "thumbsup", "wink"], waifu: ["smug", "wink"],
        faixas: [
            [20, "NPC de fundo. Falas limitadas a 'oi' e 'tchau' 🤖"],
            [40, "Tem potencial, falta postura e um bom perfil de foto 📷"],
            [60, "Respeitável. Dá bom dia sem medo 😎"],
            [80, "Sigma de respeito. O grupo se cala quando você chega 🐺"],
            [100, "GIGACHAD CONFIRMADO. A mandíbula tem CEP próprio 🗿"]
        ]
    },
    parasita: {
        emoji: "🪱", titulo: "PARASITA", rotulo: "Nível de parasita", sufixo: "de parasita",
        nekos: ["shrug", "nope", "yawn"], waifu: ["nom", "cringe"],
        faixas: [
            [20, "Independente, paga o próprio Wi-Fi 💪"],
            [40, "Só pega uma batatinha do prato dos outros de vez em quando 🍟"],
            [60, "Aparece sempre na hora do rodízio 🍕"],
            [80, "Vive de sobra de comida e de senha de streaming 📺"],
            [100, "Usa o Wi-Fi do vizinho, a Netflix do primo e o carregador do amigo 🔌"]
        ]
    }
};

function textoMedidor(def, alvo, pct, extra = "") {
    const frase = (def.faixas.find(([max]) => pct <= max) || def.faixas[def.faixas.length - 1])[1];
    const linha = def.qi ? `🧠 QI de @${numeroDe(alvo)}: *${pct}*` : `📊 @${numeroDe(alvo)}: *${pct}%* ${def.sufixo}\n${barra(pct)}`;
    return `${def.emoji} *${def.titulo}* ${def.emoji}\n\n${linha}${extra}\n\n${frase}\n\n🎲 _resultado sorteado, só zoeira_`;
}

async function medidor(sock, from, msg, comando) {
    const def = MEDIDORES[comando];
    const { alvoOuEu } = pegarAlvo(msg);
    let pct = def.qi ? inteiro(40, 160) : inteiro(0, 100);
    let extra = "";
    if (def.saldo) {
        const reais = Math.max(0, Math.round((100 - pct) * inteiro(1, 40) * 1.3 * 100) / 100);
        extra = `\n💰 Saldo estimado: *R$ ${reais.toFixed(2).replace(".", ",")}*`;
    }
    return enviarComGif(sock, from, msg, comando, def, textoMedidor(def, alvoOuEu, pct, extra), [alvoOuEu]);
}

/* ───────────────────────── 📡 RADAR ───────────────────────── */

const DEF_RADAR = { nekos: ["stare", "lurk", "think"], waifu: ["wink", "smile"] };

async function radar(sock, from, msg) {
    const { remetente } = pegarAlvo(msg);
    if (!String(from).endsWith("@g.us")) {
        return sock.sendMessage(from, { text: `📡 *RADAR DE SOLTEIROS*\n\nO radar só funciona em grupo, senpai. Use *${config.PREFIX}radar* num grupo!` }, { quoted: msg });
    }
    let membros = [];
    try {
        const meta = await sock.groupMetadata(from);
        const eu = new Set([numeroDe(sock.user?.id), numeroDe(sock.user?.lid)].filter(Boolean));
        membros = (meta.participants || []).map(p => p.id).filter(id => id && !eu.has(numeroDe(id)));
    } catch {}
    if (membros.length < 2) {
        return sock.sendMessage(from, { text: "📡 O radar não achou ninguém por aqui. Tenta de novo daqui a pouco." }, { quoted: msg });
    }
    const quantos = Math.min(membros.length, inteiro(2, 5));
    const escolhidos = [...membros].sort(() => Math.random() - 0.5).slice(0, quantos);
    const linhas = escolhidos.map(id => `📍 @${numeroDe(id)} — a ${inteiro(5, 900)} m · ${sortear(["🟢 disponível", "🟡 sinal fraco", "🔴 só se pagar o jantar", "🟣 em dúvida"])}`);
    const texto = `📡 *RADAR DE SOLTEIROS* 📡\n\n🔎 Varredura feita por @${numeroDe(remetente)}\n\n${linhas.join("\n")}\n\n🎲 _tudo sorteado, o radar é de mentirinha_`;
    return enviarComGif(sock, from, msg, "radar", DEF_RADAR, texto, [remetente, ...escolhidos]);
}

/* ───────────────────────── 🍅 TOMATE / 🥚 OVADA ───────────────────────── */

const ARREMESSOS = {
    tomate: {
        emoji: "🍅", titulo: "TOMATADA", nekos: ["yeet", "punch", "shoot"], waifu: ["yeet", "bonk"],
        acerto: ["acertou o tomate em cheio na testa de", "mandou um tomate maduro direto em", "fez um molho de tomate na cara de"],
        erro: ["errou a mira, mas o tomate espirrou em", "jogou o tomate e ele quicou até"],
        final: ["Delícia de bruschetta, hein 🥖", "Agora só falta o macarrão 🍝", "Tomate voando é arte 🎨"]
    },
    ovada: {
        emoji: "🥚", titulo: "OVADA", nekos: ["yeet", "punch", "slap"], waifu: ["yeet", "bonk"],
        acerto: ["acertou um ovo cru na cabeça de", "quebrou um ovo inteirinho em", "fez omelete no cabelo de"],
        erro: ["errou o ovo, mas respingou em", "lançou o ovo e ele estourou perto de"],
        final: ["Gema pra todo lado 🍳", "Ovo nunca foi tão bem usado 🐔", "Cuidado com a salmonela, senpai 🧼"]
    }
};

async function arremesso(sock, from, msg, comando) {
    const def = ARREMESSOS[comando];
    const { remetente, alvo } = pegarAlvo(msg);
    if (!alvo) {
        return sock.sendMessage(from, { text: `${def.emoji} Marque ou responda a mensagem de quem vai levar! Ex.: *${config.PREFIX}${comando} @pessoa*` }, { quoted: msg });
    }
    const acertou = Math.random() < 0.75;
    const acao = sortear(acertou ? def.acerto : def.erro);
    const texto = `${def.emoji} *${def.titulo}* ${def.emoji}\n\n@${numeroDe(remetente)} ${acao} @${numeroDe(alvo)}!\n\n${acertou ? "🎯 Acertou!" : "💨 Quase!"} ${sortear(def.final)}`;
    return enviarComGif(sock, from, msg, comando, def, texto, [remetente, alvo]);
}

/* ───────────────────────── 🦟 ZUMBIDO ───────────────────────── */

const DEF_ZUMBIDO = { nekos: ["bite", "poke", "angry"], waifu: ["bite", "poke"] };

async function zumbido(sock, from, msg) {
    const { alvoOuEu } = pegarAlvo(msg);
    const picadas = inteiro(1, 30);
    const nivel = inteiro(0, 100);
    const frase = nivel <= 33 ? "Só um zumbidinho no ouvido, dá pra dormir 😴"
        : nivel <= 66 ? "Ela deu a volta na casa toda e voltou pra você 🏠"
        : "A muriçoca montou acampamento e chamou a família 🏕️";
    const texto = `🦟 *ZUMBIDO DA MURIÇOCA* 🦟\n\n🎯 Alvo: @${numeroDe(alvoOuEu)}\n💉 Picadas: *${picadas}*\n🔊 Zumbido: *${nivel}%*\n${barra(nivel)}\n\n${frase}\n\n🎲 _sorteio de brincadeira_`;
    return enviarComGif(sock, from, msg, "zumbido", DEF_ZUMBIDO, texto, [alvoOuEu]);
}

/* ───────────────────────── 🌧️ REALIDADE ───────────────────────── */

const DEF_REALIDADE = { nekos: ["facepalm", "cry", "shrug"], waifu: ["cry", "cringe"] };
const SONHOS = ["ficar milionário(a) sem trabalhar", "acordar cedo todo dia", "emagrecer comendo pizza", "ser influencer", "terminar a série em um dia", "viajar o mundo com R$ 20", "juntar dinheiro até o fim do mês", "ser aprovado(a) sem estudar"];

async function realidade(sock, from, msg) {
    const { alvoOuEu } = pegarAlvo(msg);
    const pct = inteiro(0, 100);
    const frase = pct <= 30 ? "Os sonhos sobreviveram, por pouco 🌈" : pct <= 70 ? "A realidade deu um empurrãozinho e uns sonhos caíram 🍂" : "Esmagado(a) pelo boleto, pelo despertador e pela segunda-feira 📅";
    const texto = `🌧️ *REALIDADE* 🌧️\n\n💭 A realidade destruiu *${pct}%* dos sonhos de @${numeroDe(alvoOuEu)}\n${barra(pct)}\n\n🪦 Sonho derrubado: _${sortear(SONHOS)}_\n\n${frase}\n\n🎲 _tudo sorteado, só zoeira_`;
    return enviarComGif(sock, from, msg, "realidade", DEF_REALIDADE, texto, [alvoOuEu]);
}

/* ───────────────────────── 🚪 ENTRADA ÚNICA ───────────────────────── */

const MAPA = {
    belezura: "belezura", petometro: "petometro", "petômetro": "petometro",
    heterometro: "heterometro", "heterômetro": "heterometro",
    bafo: "bafo", patriotometro: "patriotometro", "patriotômetro": "patriotometro",
    chifrometro: "chifrometro", "chifrômetro": "chifrometro",
    gadoalerta: "gadoalerta", qibaixo: "qibaixo",
    "cabaçometro": "cabacometro", cabacometro: "cabacometro", "cabaçômetro": "cabacometro",
    comunometro: "comunometro", "comunômetro": "comunometro",
    saldometro: "saldometro", "saldômetro": "saldometro",
    chadscore: "chadscore", parasita: "parasita"
};

async function brincadeiraNova(sock, from, msg, command) {
    const c = MAPA[command] || command;
    if (MEDIDORES[c]) return medidor(sock, from, msg, c);
    if (c === "radar") return radar(sock, from, msg);
    if (ARREMESSOS[c]) return arremesso(sock, from, msg, c);
    if (c === "zumbido") return zumbido(sock, from, msg);
    if (c === "realidade") return realidade(sock, from, msg);
}

const COMANDOS_NOVOS = [
    "belezura", "petometro", "heterometro", "bafo", "radar", "patriotometro", "chifrometro", "gadoalerta", "qibaixo",
    "tomate", "cabaçometro", "cabacometro", "zumbido", "comunometro", "saldometro", "chadscore", "realidade", "ovada", "parasita"
];

module.exports = { brincadeiraNova, COMANDOS_NOVOS, MEDIDORES, buscarGif, gifParaMp4 };
