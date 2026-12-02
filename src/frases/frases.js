/* =================================================
   📖 NAGATORO — VERSÍCULO E FRASE DO DIA
   📁 Arquivo: src/frases/frases.js

   <prefixo>versiculo (ou biblia)  → um versículo aleatório com a referência
   <prefixo>frase (ou motivacao)   → uma frase motivacional aleatória

   Tudo fica aqui dentro (não depende de internet).
   Versículos na tradução de João Ferreira de Almeida (domínio público).
================================================= */

const U = require("../comandos-base/comandos-base");

const VERSICULOS = [
    ["Filipenses 4:13", "Posso todas as coisas naquele que me fortalece."],
    ["Salmos 23:1", "O Senhor é o meu pastor; nada me faltará."],
    ["Salmos 37:5", "Entrega o teu caminho ao Senhor; confia nele, e ele tudo fará."],
    ["Salmos 46:1", "Deus é o nosso refúgio e fortaleza, socorro bem presente na angústia."],
    ["Isaías 41:10", "Não temas, porque eu sou contigo; não te assombres, porque eu sou o teu Deus."],
    ["Neemias 8:10", "A alegria do Senhor é a vossa força."],
    ["Mateus 6:33", "Buscai primeiro o reino de Deus, e a sua justiça, e todas estas coisas vos serão acrescentadas."],
    ["1 Coríntios 13:7", "Tudo sofre, tudo crê, tudo espera, tudo suporta."],
    ["Mateus 5:9", "Bem-aventurados os pacificadores, porque eles serão chamados filhos de Deus."],
    ["Êxodo 14:14", "O Senhor pelejará por vós, e vós vos calareis."],
    ["Salmos 30:5", "O choro pode durar uma noite, mas a alegria vem pela manhã."],
    ["Josué 1:9", "Esforça-te, e tem bom ânimo; não temas, nem te espantes, porque o Senhor teu Deus é contigo."],
    ["Jeremias 29:11", "Eu bem sei os pensamentos que penso de vós, pensamentos de paz, e não de mal."],
    ["Provérbios 3:5", "Confia no Senhor de todo o teu coração, e não te estribes no teu próprio entendimento."],
    ["Romanos 8:28", "Todas as coisas contribuem juntamente para o bem daqueles que amam a Deus."],
    ["Mateus 11:28", "Vinde a mim, todos os que estais cansados e oprimidos, e eu vos aliviarei."],
    ["João 3:16", "Deus amou o mundo de tal maneira que deu o seu Filho unigênito."],
    ["Salmos 118:24", "Este é o dia que fez o Senhor; regozijemo-nos, e alegremo-nos nele."],
    ["Provérbios 16:3", "Confia ao Senhor as tuas obras, e teus pensamentos serão estabelecidos."],
    ["Salmos 121:2", "O meu socorro vem do Senhor, que fez o céu e a terra."],
    ["Lamentações 3:22-23", "As misericórdias do Senhor são a causa de não sermos consumidos; renovam-se cada manhã."],
    ["Isaías 40:31", "Os que esperam no Senhor renovarão as forças, subirão com asas como águias."],
    ["Romanos 12:12", "Alegrai-vos na esperança, sede pacientes na tribulação, perseverai na oração."],
    ["1 Pedro 5:7", "Lançando sobre ele toda a vossa ansiedade, porque ele tem cuidado de vós."],
    ["Salmos 27:1", "O Senhor é a minha luz e a minha salvação; a quem temerei?"],
    ["Hebreus 11:1", "A fé é o firme fundamento das coisas que se esperam, e a prova das coisas que se não veem."],
    ["Gálatas 6:9", "Não nos cansemos de fazer o bem, porque a seu tempo ceifaremos, se não houvermos desfalecido."],
    ["Provérbios 17:17", "Em todo o tempo ama o amigo, e na angústia nasce o irmão."],
    ["Salmos 55:22", "Lança o teu cuidado sobre o Senhor, e ele te susterá."],
    ["Mateus 7:7", "Pedi, e dar-se-vos-á; buscai, e encontrareis; batei, e abrir-se-vos-á."]
];

const FRASES = [
    "Feito é melhor que perfeito. Começa hoje.",
    "Disciplina é lembrar o que você quer de verdade.",
    "Ninguém vê o treino, todo mundo vê o resultado.",
    "Devagar também é caminho. Parado é que não.",
    "Seu único concorrente é quem você foi ontem.",
    "Se cansar, descansa. Mas não desiste.",
    "Sorte é o nome que dão pro esforço que ninguém viu.",
    "Grandes coisas começam pequenas e bagunçadas.",
    "Não espera a motivação chegar, ela vem depois que você começa.",
    "O medo de errar trava mais que o próprio erro.",
    "Um passo por dia ainda é um passo.",
    "Quem planta todo dia colhe quando menos espera.",
    "Errar faz parte. Ficar no chão é opcional.",
    "Seu ritmo, suas regras, seu tempo.",
    "Hoje difícil, amanhã costume.",
    "Foco no que dá pra controlar, solta o resto.",
    "Você já sobreviveu a 100% dos seus piores dias.",
    "Confia no processo, mesmo quando ele demora.",
    "Pequenas vitórias também contam. Comemora.",
    "Ou você encontra um jeito, ou encontra uma desculpa."
];

const sortear = l => l[Math.floor(Math.random() * l.length)];

async function cmdVersiculo(sock, msg) {
    const [ref, txt] = sortear(VERSICULOS);
    return U.responder(sock, msg, `📖 *${ref}*\n\n“${txt}”`);
}

async function cmdFrase(sock, msg) {
    return U.responder(sock, msg, `💪 *FRASE DO DIA*\n\n“${sortear(FRASES)}”`);
}

module.exports = { cmdVersiculo, cmdFrase };
