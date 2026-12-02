/* =================================================
   🎲 NAGATORO — JOGOS RÁPIDOS
   📁 Arquivo: src/jogos-rapidos/jogos-rapidos.js

   <prefixo>ppt                      → pedra, papel e tesoura contra a Nagatoro (escolhe no botão)
   <prefixo>cassino                  → caça-níquel (só diversão, não mexe nas moedas)
   <prefixo>chance <algo>            → "qual a chance de..." em %
   <prefixo>sorteionumero 1 100      → número aleatório entre dois valores
   <prefixo>rolardado [lados] [qtd]  → rola dado (padrão 1 dado de 6 lados)
================================================= */

const config = require("../../config");
const U = require("../comandos-base/comandos-base");

const sortear = lista => lista[Math.floor(Math.random() * lista.length)];

const PPT = { pedra: "🪨", papel: "📄", tesoura: "✂️" };
const GANHA_DE = { pedra: "tesoura", papel: "pedra", tesoura: "papel" };

async function cmdPpt(sock, msg, args) {
    let escolha = String((args || [])[0] || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    if (["🪨", "pedra"].includes(escolha)) escolha = "pedra";
    else if (["📄", "papel"].includes(escolha)) escolha = "papel";
    else if (["✂️", "tesoura", "tesora"].includes(escolha)) escolha = "tesoura";
    else return U.responderBotoes(sock, msg, "✊ *PEDRA, PAPEL E TESOURA*\n\nEscolhe aí, senpai:", [["🪨 PEDRA", "ppt:pedra"], ["📄 PAPEL", "ppt:papel"], ["✂️ TESOURA", "ppt:tesoura"]]);

    const minha = sortear(Object.keys(PPT));
    const autor = U.autorDe(msg);
    let resultado;
    if (minha === escolha) resultado = sortear(["🤝 *EMPATE!* Pensamos igual... que medo.", "🤝 *EMPATE!* Copiou de mim, né?"]);
    else if (GANHA_DE[escolha] === minha) resultado = sortear(["🎉 *VOCÊ GANHOU!* Foi sorte, não se acha.", "🎉 *VOCÊ GANHOU!* Tá, dessa vez passa. Hmph."]);
    else resultado = sortear(["😏 *EU GANHEI!* Fraquinho, senpai~", "😏 *EU GANHEI!* Hehe~ tenta de novo, se tiver coragem."]);

    return U.responderBotoes(sock, msg,
        `✊ *PEDRA, PAPEL E TESOURA*\n\n@${U.num(autor)}: ${PPT[escolha]} ${escolha}\n${config.BOT_NAME}: ${PPT[minha]} ${minha}\n\n${resultado}\n\nDe novo? Escolhe:`,
        [["🪨 PEDRA", "ppt:pedra"], ["📄 PAPEL", "ppt:papel"], ["✂️ TESOURA", "ppt:tesoura"]],
        { mentions: [autor] });
}

const SIMBOLOS = ["🍒", "🍋", "🍇", "🍉", "🔔", "⭐", "💎", "7️⃣"];

async function cmdCassino(sock, msg) {
    const autor = U.autorDe(msg);
    const rolo = () => sortear(SIMBOLOS);
    const linhas = [[rolo(), rolo(), rolo()], [rolo(), rolo(), rolo()], [rolo(), rolo(), rolo()]];
    // a linha do meio é a que vale
    const meio = linhas[1];
    let frase;
    if (meio[0] === meio[1] && meio[1] === meio[2]) {
        frase = meio[0] === "7️⃣" ? "💰💰 *JACKPOT 777!* Tá roubando, só pode!" : "🎉 *TRÊS IGUAIS! VOCÊ GANHOU!*";
    } else if (meio[0] === meio[1] || meio[1] === meio[2] || meio[0] === meio[2]) {
        frase = "😮 *Dois iguais!* Quase, senpai~";
    } else {
        frase = sortear(["💸 *Perdeu tudo!* Hehe~", "💸 *Nada!* A casa sempre ganha.", "💸 *Perdeu!* Vai trabalhar, vai."]);
    }
    const quadro = linhas.map((l, i) => `${i === 1 ? "▶️" : "   "} ${l.join(" | ")} ${i === 1 ? "◀️" : ""}`).join("\n");
    return U.responderBotoes(sock, msg, `🎰 *CASSINO DA ${String(config.BOT_NAME).toUpperCase()}*\n\n${quadro}\n\n@${U.num(autor)} ${frase}`, [["🎰 GIRAR DE NOVO", "cmd:cassino"]], { mentions: [autor] });
}

async function cmdChance(sock, msg, args) {
    const pergunta = (args || []).join(" ").trim();
    if (!pergunta) return U.responder(sock, msg, `🔮 Pergunta alguma coisa.\nEx.: *${config.PREFIX}chance de eu ficar rico*`);
    const p = Math.floor(Math.random() * 101);
    const comentario = p >= 90 ? "Pode comemorar!" : p >= 60 ? "Até que tem futuro." : p >= 30 ? "Hmm... sei não, senpai." : p >= 10 ? "Vai sonhando~" : "Esquece. Hehe~";
    const barra = "█".repeat(Math.round(p / 10)) + "░".repeat(10 - Math.round(p / 10));
    return U.responder(sock, msg, `🔮 *CHANCE*\n\n❓ ${pergunta}\n\n${barra} *${p}%*\n${comentario}`);
}

async function cmdSorteioNumero(sock, msg, args) {
    const nums = (args || []).join(" ").match(/-?\d+/g) || [];
    let min = 1, max = 100;
    if (nums.length === 1) max = parseInt(nums[0], 10);
    if (nums.length >= 2) { min = parseInt(nums[0], 10); max = parseInt(nums[1], 10); }
    if (min > max) [min, max] = [max, min];
    if (Math.abs(max - min) > 1e9) return U.responder(sock, msg, "🙄 Número grande demais, calma.");
    const n = min + Math.floor(Math.random() * (max - min + 1));
    return U.responder(sock, msg, `🎲 *SORTEIO DE NÚMERO*\n\nEntre *${min}* e *${max}* saiu:\n\n✨ *${n}* ✨`);
}

const FACES = ["⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];
async function cmdRolarDado(sock, msg, args) {
    const lados = Math.min(1000, Math.max(2, parseInt((args || [])[0], 10) || 6));
    const qtd = Math.min(10, Math.max(1, parseInt((args || [])[1], 10) || 1));
    const tiros = Array.from({ length: qtd }, () => 1 + Math.floor(Math.random() * lados));
    const mostrar = tiros.map(n => lados === 6 ? `${FACES[n - 1]} *${n}*` : `🎲 *${n}*`).join("   ");
    const autor = U.autorDe(msg);
    return U.responderBotoes(sock, msg, `🎲 *ROLANDO ${qtd > 1 ? qtd + " DADOS" : "O DADO"}* (d${lados})\n\n@${U.num(autor)} tirou:\n\n${mostrar}${qtd > 1 ? `\n\n➕ Total: *${tiros.reduce((a, b) => a + b, 0)}*` : ""}`, [["🎲 ROLAR DE NOVO", "cmd:rolardado"]], { mentions: [autor] });
}

// Botões do ppt (id "ppt:pedra" / "ppt:papel" / "ppt:tesoura")
async function processarBotaoPpt(sock, msg, idBotao) {
    const escolha = String(idBotao).split(":")[1];
    if (!["pedra", "papel", "tesoura"].includes(escolha)) return false;
    await cmdPpt(sock, msg, [escolha]);
    return true;
}

module.exports = { cmdPpt, cmdCassino, cmdChance, cmdSorteioNumero, cmdRolarDado, processarBotaoPpt };
