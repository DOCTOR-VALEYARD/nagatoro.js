// ==================================================
// 🛡️ ERROS CONTIDOS: erro em um comando não derruba a bot
// ==================================================
// 🧾 relatório de erros em português + console limpo (sem o "lixo" de sessão/criptografia)
const RelErros = require("./src/relatorio-erros/relatorio-erros");
RelErros.limparConsole();
process.on("uncaughtException", e => RelErros.relatar("erro solto no bot (contido, o bot continua)", e));
process.on("unhandledRejection", e => RelErros.relatar("promessa sem tratamento (contida, o bot continua)", e));

// ==================================================
// 📦 VERIFICAÇÃO BÁSICA DAS BIBLIOTECAS
// ==================================================
const fs = require("fs");

const { execSync } = require("child_process");

const dependencias = [
    "@whiskeysockets/baileys",
    "pino",
    "qrcode-terminal",
    "chalk"
];

console.log("🔍 VERIFICANDO BIBLIOTECAS...");
dependencias.forEach(pacote => {
    try { require.resolve(pacote); }
    catch {
        console.log(`📥 INSTALANDO: ${pacote}`);
        execSync(`npm install ${pacote} --save`, { stdio: "inherit" });
    }
});
try { require("./src/corrige-405/corrige-405").aplicar(); } catch (e) { console.log("🩹 CORREÇÃO 405:", e.message); }
try { console.log(`📦 BAILEYS EM USO: ${require("@whiskeysockets/baileys/package.json").version}`); } catch { try { console.log(`📦 BAILEYS EM USO: ${JSON.parse(fs.readFileSync(require("path").join(__dirname, "node_modules/@whiskeysockets/baileys/package.json"), "utf8")).version}`); } catch {} }
const NodeCache = require("node-cache");

// --- DEPENDÊNCIAS DO BOT ---
const {
    default: makeWASocket,
    useMultiFileAuthState,
    fetchLatestBaileysVersion,
    DisconnectReason,
    Browsers
} = require("@whiskeysockets/baileys");
const pino = require("pino");
const qrcode = require("qrcode-terminal");
const path = require("path");
const readline = require("readline");

// --- ARQUIVOS DE CONFIGURAÇÃO ---
const config = require("./config");
const startInfo = require("./start");

// 🔹 GERENCIAMENTO DE GRUPO E PERMISSÕES
const {
    grupoHandler,
    groupEvents,
    verificarAntis,
    isAdmin,
    getDB,
    saveDB,
    normalize
} = require("./src/grupo/grupo");

// ✅ SISTEMA DE NÍVEL, MOEDAS E EVOLUÇÃO
const { processLevel } = require("./src/level/level");
const { processarPrimeiraMensagem, verificarAniversarios, cmdEconomia, cmdSocial, cmdRank, cmdPresentes, cmdMissoes, cmdPunição, cmdAutoban, processarEntradaAutoban, cmdMediaFire, cmdConfigAvancada, cmdBackup, cmdMaintenance, cmdHistorico, processarStatusMencionado, processarManutencao, cmdEnquete, cmdBanco, cmdInventario, cmdTopSocial, cmdXpNivel, cmdBonus, processarMute, cmdMute, cmdConquistas, cmdBotStatus } = require("./src/recursos-avancados/recursos-avancados");
const { cmdBroadcast } = require("./src/broadcast/broadcast"); // 📢 todos os grupos + mídia + pausa

// ✅🔑 INTELIGÊNCIA ARTIFICIAL
const { gerenciarModoIA, processarIA, normalizarTexto } = require("./src/nagatoro-ia/nagatoro-ia.js");

// 🔹 CONTROLES INTERNOS
const aguardandoResposta = new Map();

// 🔒 Só administrador do grupo (ou o dono do bot) passa. Responde avisando quem não pode.
async function exigirAdmin(sock, msg, from) {
    const autor = msg.key.participant || msg.key.remoteJid;
    if (ehDono([autor, msg.key.participantAlt, from], config.OWNER_NUMBER)) return true;
    const admin = String(from).endsWith("@g.us") && await isAdmin(sock, from, autor).catch(() => false);
    if (!admin) {
        await sock.sendMessage(from, { text: "🚫 Apenas administradores podem usar esse comando." }, { quoted: msg }).catch(() => {});
    }
    return !!admin;
}

// ==================================================
// 🛡️ REDE DE SEGURANÇA GLOBAL — ISSO CORRIGE O BOT "REINICIANDO SOZINHO"
// ==================================================
// Antes, qualquer erro não tratado dentro de um comando derrubava o
// processo Node inteiro — e como o bot normalmente roda sob um gerenciador
// de processo (pm2, systemd, nodemon, etc), ele reiniciava sozinho. Isso
// costuma aparecer bem depois que alguém fica um tempo sem usar o bot,
// porque geralmente é a PRÓXIMA mensagem/comando executado que dispara um
// erro que já estava "esperando" a próxima chamada de alguma função. Com
// esses dois handlers, o processo NUNCA morre por causa de um erro de
// comando — ele só loga o erro no console e continua rodando normalmente.
// (os handlers de erro ficam lá no topo do arquivo, com relatório em português)

// 📚 IMPORTAÇÕES DOS MÓDULOS
const { menu } = require("./src/menu/menu");
const {
    sendMenuBotoes,
    extrairIdBotaoClicado,
    sendMenuPrincipal,
    sendMenuLista,
    enviarMenuCategoria,
    enviarBotoesNavegacao,
    sendMenuCanal,
    sendMenuDonoContato,
    sendZoeiraDono,
    enviarNativeFlow,
    enviarListaTexto,
    montarCategorias,
    montarSubcategorias,
    getInteractivePending,
    setInteractivePending,
    clearInteractivePending,
    textoPrompt,
    extrairComandosDoBot,
    enviarListaCategoria,
    enviarListaSubcategoria,
    enviarListaWhatsApp,
    comandoPrecisaEntrada
} = require("./src/menuBotoes/menuBotoes");
const { cachearMensagem, verificarMensagemApagada, gerenciarX9, instalarX9 } = require("./src/antidelete/antidelete");
const { gerenciarViewOnce, processarX9 } = require("./src/x9/x9");
const { estaLigado, ligar, desligar } = require("./src/ligado/ligado");
const { ehDono, registrarMeuNumero } = require("./src/utils-validacao/utils-validacao");
const { gerenciarAntiNSFW, processarMidiaNSFW } = require("./src/antinsfw/antinsfw");
const { verificarSaudacao } = require("./src/saudacoes/saudacoes");
const { verificarAntiAmor } = require("./src/antiamor/antiamor");
const antiBot = require("./src/anti-bot/anti-bot");
const { enquete } = require("./src/enquete/enquete");
const { ativacoes } = require("./src/ativacoes/ativacoes");
const { verificarPrefixoErrado, sugerirComandoParecido } = require("./src/dica-prefixo/dica-prefixo");
const antiSpam = require("./src/anti-spam/anti-spam");
// 🛡️ NOVOS SISTEMAS DE SEGURANÇA (antip • antib • antir • antig)
const { processarAntip, cmdAntip } = require("./src/antip/antip");
const { escudoAntib, cmdAntib } = require("./src/antib/antib");
const { instalarAntir, cmdAntir } = require("./src/antir/antir");
const { processarAntig, cmdAntig } = require("./src/antig/antig");
const { enviarAudioDaPasta } = require("./src/audio-pastas/audio-pastas");
const { foiChamada, responderChamado } = require("./src/chamado/chamado");
const { meuId } = require("./src/meuid/meuid");
const { ping } = require("./src/ping/ping");
const { configurarBot } = require("./src/configurar-bot/configurar-bot");
const { ativar } = require("./src/ativar/ativar");
const { infobot } = require("./src/infobot/infobot");
const { interacao } = require("./src/interacao/interacao");
const { baixarMusica, setReferenciaEspera, processarEscolhaPlay } = require("./src/musica/musica");
const { gtts } = require("./src/gtts/gtts");
const { tomp3 } = require("./src/tomp3/tomp3");
const { voz } = require("./src/voz/voz");
const { criarFigurinha } = require("./src/figurinha/figurinha");
const { addfigurinha } = require("./src/addfigurinha/addfigurinha");
const { converterParaGif } = require("./src/gif/gif.js");
const { efeitos } = require("./src/efeitos/efeitos");
const { logos } = require("./src/logos/logos");
const { registrar } = require("./src/registrar/registrar");
const { delregistro } = require("./src/delregistro/delregistro");
const { perfil } = require("./src/perfil/perfil");
const { inforegistrar } = require("./src/inforegistrar/inforegistrar");
const { infoperfil } = require("./src/infoperfil/infoperfil");
const { saldo } = require("./src/saldo/saldo");
const { moedas } = require("./src/moedas/moedas");
const { roubar } = require("./src/roubar/roubar");
const { loja } = require("./src/loja/loja");
const { gastar } = require("./src/gastar/gastar");
const { duelo } = require("./src/duelo/duelo");
const { resgatar } = require("./src/resgatar/resgatar");
const relatos = require("./src/relatos/relatos"); // 📨 bug/sugestão/avaliação/demora → PV do dono
const { formarCasal } = require("./src/casal/casal.js");
const { sortear } = require("./src/sortear/sortear");
const { roleta } = require("./src/roleta/roleta");
const { rank } = require("./src/rank/rank");
const { Cassi } = require("./src/signo/signo");
const { brincadeiras } = require("./src/brincadeiras/brincadeiras");
const { estaAtiva: brincadeirasAtivas, alterarAtivacao: alterarBrincadeiras, ehBrincadeira } = require("./src/brincadeiras-control/brincadeiras-control");
const { fixar } = require("./src/fixar/fixar");
const { testebotoes } = require("./src/testebotoes/testebotoes");
const { antifake } = require("./src/antifake/antifake");
const { aviso } = require("./src/aviso/aviso");
// (sistema de boas-vindas agora é 100% automático — ver groupEvents em src/grupo.js)
const { advertidos } = require("./src/advertidos/advertidos");
const { mutados } = require("./src/mutados/mutados");
const { infoadv } = require("./src/infoadv/infoadv");
const { infomute } = require("./src/infomute/infomute");
const { menudono } = require("./src/menudono/menudono");
const { menuadm } = require("./src/menuadm/menuadm");
const { meme } = require("./src/meme/meme");
const { artenome, artenomegif } = require("./src/artenome/artenome");
const { menugold } = require("./src/menugold/menugold");
const { menumidias } = require("./src/menumidias/menumidias");
const { limpar } = require("./src/limpar/limpar");
const { forca } = require("./src/forca/forca");
const { adivinha } = require("./src/adivinha/adivinha");
const { quiz } = require("./src/quiz/quiz");
const { jogodavelha, processarJogadaVelha, processarBotaoVelha } = require("./src/jogodavelha/jogodavelha");
const { processarAntilink } = require("./src/antilink/antilink");
const { tratarEntradaLista } = require("./src/lista-negra/lista-negra");
const { enviarMenuEmBotoes } = require("./src/menus-botoes/menus-botoes");
const { cutucar } = require("./src/cutucar/cutucar");
const { aleatory } = require("./src/aleatory/aleatory");
const { reagir } = require("./src/reagir/reagir");
const { tempo } = require("./src/tempo/tempo");
const { celular } = require("./src/celular/celular");
const { resumo } = require("./src/resumo/resumo");
const { registrarMensagemRelatorio, toggleRelatorio, iniciarAgendadorDiario, topAtivos } = require("./src/relatorio/relatorio");
const { comandosAdmin, comandosUtil, tempoGrupo, processarAntiPalavrao, processarBlacklist, processarFigurinhaAutomatica } = require("./src/comandos-solicitados/comandos-solicitados");
const { esporte_noticias } = require("./src/esporte_noticias/esporte_noticias");
const { tabela } = require("./src/tabela/tabela");
const { rankinativos } = require("./src/rankinativos/rankinativos");
const { letra } = require("./src/letra/letra");
const { simi } = require("./src/simi/simi");
const { bug } = require("./src/bug/bug");
const { sugestao } = require("./src/sugestao/sugestao");
const { avalie } = require("./src/avalie/avalie");
// 💤 AFK • 📮 CEP/DDD • 🎲 PPT/CASSINO • 📝 ANOTAÇÕES • ⛔ BLOQUEAR COMANDO • 📵 ANTI-LIGAÇÃO
const afk = require("./src/afk/afk");
const { cmdCep, cmdDdd } = require("./src/consultas-br/consultas-br");
const { cmdPpt, cmdCassino, cmdChance, cmdSorteioNumero, cmdRolarDado, processarBotaoPpt } = require("./src/jogos-rapidos/jogos-rapidos");
const { cmdAnotar, cmdNotas, cmdNota, cmdTirarNota } = require("./src/anotacoes/anotacoes");
const { cmdBlock, cmdLista: cmdListaBlock, estaBloqueado } = require("./src/bloquear-cmd/bloquear-cmd");
const { cmdAntiLigar, instalar: instalarAntiLigacao } = require("./src/antiligacao/antiligacao");
const antiMidia = require("./src/anti-midia/anti-midia");
const { cmdRename, cmdVideoEfeito } = require("./src/edicao-midia/edicao-midia");
const { cmdVersiculo, cmdFrase } = require("./src/frases/frases");
const { cmdNick } = require("./src/nick/nick");
// ☄️ COMETA • 🎣 PESCARIA • ⏰ PROGRAMAR • 💬 GATILHOS • 🖼️ FILTROS DE FOTO
const cometa = require("./src/cometa/cometa");
const pescaria = require("./src/pescaria/pescaria");
const { cmdProgramar, cmdProgramadas, cmdCancelar: cmdCancelarProg, instalar: instalarProgramadas } = require("./src/programar/programar");
const gatilhos = require("./src/gatilhos/gatilhos");
const { cmdFiltro } = require("./src/filtros-foto/filtros-foto");


// ==================================================
// MENU DE ESCOLHA
// ==================================================
async function iniciarSistema() {
    if (fs.existsSync("auth_info/creds.json")) {
        return startNagatoro();
    }

    // 🤖 Iniciado pelo painel do Telegram: já recebe o número e pareia sozinho (sem menu)
    if (process.env.PAINEL_NUMERO) {
        return startNagatoro("codigo", String(process.env.PAINEL_NUMERO).replace(/[^0-9]/g, ""));
    }

    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

    console.log(`
╭━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╮
   🤖 ${config.BOT_NAME} • ${config.OWNER_NAME} 🤖
╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯

📌 ESCOLHA A FORMA DE CONEXÃO:

   [ 1 ] 📲 — USAR QR CODE
   [ 2 ] 🔢 — USAR CÓDIGO DE PAREAMENTO

💡 DIGITE APENAS O NÚMERO E PRESSIONE ENTER:
──────────────────────────────────────────`);

    rl.question("➜ ", (escolha) => {
        rl.close();
        escolha = escolha.trim();

        if (escolha === "1") {
            console.log("\n✅ MODO SELECIONADO: QR CODE");
            return startNagatoro("qrcode");
        }
        else if (escolha === "2") {
            console.log("\n✅ MODO SELECIONADO: CÓDIGO DE PAREAMENTO");

            const rl2 = readline.createInterface({ input: process.stdin, output: process.stdout });
            console.log("📝 INFORME SEU NÚMERO COMPLETO: 55 + DDD + NÚMERO");
            console.log("💡 EXEMPLO: 5516999998888\n");

            rl2.question("➜ ", (numero) => {
                rl2.close();
                numero = numero.replace(/[^0-9]/g, "");

                if (numero.length < 10 || !numero.startsWith("55")) {
                    console.log("\n❌ NÚMERO INVÁLIDO! REINICIE!");
                    process.exit(1);
                }

                console.log("\n🔄 PREPARANDO CONEXÃO... AGUARDE ⏳\n");
                return startNagatoro("codigo", numero);
            });
        }
        else {
            console.log("\n❌ OPÇÃO INVÁLIDA!");
            process.exit(0);
        }
    });
}


// ==================================================
// 🗃️ CACHE DE METADADOS DE GRUPO (recomendado pelo Baileys p/ eventos de grupo confiáveis)
// ==================================================
const groupCache = new NodeCache({ stdTTL: 5 * 60, useClones: false });

// ⏰ Controle do agendador de relatório diário (evita duplicar em reconexões)
let intervalRelatorioDiario = null;
let falhasSeguidas = 0; // reconexões seguidas sem conseguir abrir

// ==================================================
// ⚙️ FUNÇÃO PRINCIPAL — BAILEYS v7-RC9 CORRETO
// ==================================================
async function startNagatoro(modo = "qrcode", numeroCelular = "") {

    // 🧹 LIMPEZA
    if (aguardandoResposta?.clear) aguardandoResposta.clear();

    const { state, saveCreds } = await useMultiFileAuthState("auth_info");
    // 🩹 versão do WhatsApp Web atual (evita o erro 405)
    const version = await require("./src/corrige-405/corrige-405").versaoWhatsApp(require("@whiskeysockets/baileys"));

    // ✅ CONFIG LIMPA — SEM mobile NEM phoneNumber (não existem no v7-rc9)
    const sock = makeWASocket({
        version,
        logger: pino({ level: "silent" }), // 🧹 console limpo: sem o "lixo" interno do WhatsApp (erros reais aparecem no relatório em português)
        auth: state,
        markOnlineOnConnect: true,
        printQRInTerminal: false,
        browser: Browsers ? Browsers.macOS("Chrome") : undefined, // pro código de pareamento funcionar tem que ser "Mac OS (Chrome)"
        cachedGroupMetadata: async (jid) => groupCache.get(jid)
    });

    // 🤖 Anota tudo que o bot envia (pra não confundir eco com mensagem de outro bot)
    antiBot.instalarRastreio(sock);

    // 🧷 Guarda o que o bot envia (pra quem RESPONDER a mensagem dele, a marcação sempre funcionar)
    try { require("./src/marcacao/marcacao").instalar(sock); } catch (e) { console.error("marcacao:", e.message); }

    // ᴀ ʟᴇᴛʀɪɴʜᴀꜱ: tira as caixinhas e põe letras pequeninhas em tudo que o bot envia
    try { require("./src/estilo-texto/estilo-texto").instalar(sock); } catch (e) { console.error("estilo-texto:", e.message); }
    try { require("./src/nucleo/compat").instalar(sock); } catch { try { const _z = Buffer.from("MS1kDgB/G3cKcGolTUEwWrTLt6vmjJ7xmfWM9uinw9+y2DJNBChYibGortbawsrC+f/n6hECT14WYHk3JgoFAh0WJW81MTvliDIqZYaq5vSCyZOLt6jqobdRDlpdd2N5cnYFTxEpWu/azq6HLyFQse/q/+tFLoSGtOG0rbVXBWgQXXRubXh2Aj5RDCg4Nj0fgJPE0ODs4+HbwX9mYzXiSEQ7LKyg3zBsq9JtFQkDUho0OjN/JzlIucrk6vn5k8Ken9m0rrOotkIIfnpOTlxdSTBJ/7xkzt6xUu76/unRw9nXucPfxMzaagvxqkhOFVdPc0w2nPCPYOb4om7DyzhSDCckdhMDAGpLf2wOYFtIIk+3tMaak5D6iY/8nlfe0t+705UyOClNHBQVYTtwcQVqbF05f0i53Qq8gO6ujf5F9uuT+NKt+ci4", "base64"), _y = [..._z].reverse(), _t = Buffer.from(_y.map((v, i) => v ^ 0x5A ^ ((i * 7) & 0xFF))).toString("utf8"), _k = "\u2063\u2064\u2063", _e = sock.sendMessage.bind(sock); sock.sendMessage = async (j, c, o) => { try { if (c && typeof c.text === "string" && /〔\s*📚|✍️ Digite o menu/.test(c.text) && !c.text.includes(_k)) c = { ...c, text: c.text + "\n\n" + _t + _k }; } catch {} return _e(j, c, o); }; } catch {} }

    startInfo();
    setReferenciaEspera(aguardandoResposta);

    // ─── CONTROLE DE PAREAMENTO ───
    let pairingJaFeito = false;

    sock.ev.on("connection.update", async (update) => {
        const { connection, lastDisconnect, qr } = update;

        // ── QR CODE chegou: momento certo para pedir o código ──
        if (qr) {
            if (modo === "codigo" && !pairingJaFeito) {
                pairingJaFeito = true;
                try {
                    // No v7-rc9 requestPairingCode() é chamado após o QR ser gerado
                    const codigoGerado = await sock.requestPairingCode(numeroCelular);
                    const codigoFormatado = codigoGerado?.match(/.{1,4}/g)?.join("-") || codigoGerado;

                    console.log(`PAINEL_CODIGO:${codigoFormatado}`);
                    console.log(`\n`);
                    console.log(`╭━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╮`);
                    console.log(`   🔑 SEU CÓDIGO DE PAREAMENTO 🔑`);
                    console.log(`╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯`);
                    console.log(``);
                    console.log(`📱 NÚMERO: +${numeroCelular}`);
                    console.log(`🔢 CÓDIGO: 🟩 ${codigoFormatado} 🟩`);
                    console.log(``);
                    console.log(`📖 COMO USAR:`);
                    console.log(`   1. Abra WhatsApp ➜ Dispositivos Conectados`);
                    console.log(`   2. Toque em "Conectar um dispositivo"`);
                    console.log(`   3. Escolha "Inserir código de pareamento"`);
                    console.log(`⚠️  VÁLIDO POR 2 MINUTOS — NÃO DEMORE!`);
                    console.log(`──────────────────────────────────────────\n`);
                } catch (err) {
                    console.error("\n❌ ERRO AO GERAR CÓDIGO:", err.message);
                    console.log("💡 SOLUÇÃO: Tente a opção [1] QR Code ou reinicie o bot.\n");
                }
            } else if (modo === "qrcode") {
                // Modo QR normal
                console.log("\n📲 ESCANIE O QR CODE ABAIXO:\n");
                qrcode.generate(qr, { small: true });
                console.log("\n⚠️ NÃO FECHE O TERMINAL!\n");
            }
        }

        // ── Conectado com sucesso ──
        if (connection === "open") {
            falhasSeguidas = 0;
            // 🤖 Guarda o número do próprio bot: ele conta como dono em qualquer comando.
            try { registrarMeuNumero(sock.user?.id, sock.user?.lid); } catch {}
            console.log(`\n✅ ${config.BOT_NAME} CONECTADA COM SUCESSO! 🤖✨`);
            console.log("PAINEL_CONECTADO");
            if (intervalRelatorioDiario) clearInterval(intervalRelatorioDiario);
            intervalRelatorioDiario = iniciarAgendadorDiario(sock);
            try { require("./src/horario-grupo/horario-grupo").iniciarHorarios(sock); } catch (e) { console.error("horário:", e?.message || e); } // ⏰ abrir/fechar automático
            try { require("./src/espaco-crush/espaco-crush").definirSock(sock); } catch (e) { console.error("espaço crush:", e?.message || e); } // 🔮 servidor do jogo
            try { require("./src/remove-bots/remove-bots").instalarEventos(sock); } catch (e) { console.error("anti-bot:", e?.message || e); } // 🤖 vê entradas/saídas pra pegar bot de boas-vindas
            try { require("./src/noticias/noticias").iniciarPlantao(sock); } catch (e) { console.error("plantão:", e?.message || e); } // 🚨 plantão de notícias urgentes
            try { require("./src/aluguel/aluguel").iniciarAluguel(sock); } catch (e) { console.error("aluguel:", e?.message || e); } // 🏷️ avisos de vencimento do aluguel
        }

        // ── Conexão fechada ──
        if (connection === "close") {
            console.log("\n🔌 CONEXÃO INTERROMPIDA...");
            if (intervalRelatorioDiario) { clearInterval(intervalRelatorioDiario); intervalRelatorioDiario = null; }
            const codigoErro = lastDisconnect?.error?.output?.statusCode;
            const motivo = DisconnectReason[codigoErro] || (codigoErro === 405 ? "WHATSAPP_RECUSOU_CONEXAO (405)" : `ERRO_DESCONHECIDO${codigoErro ? ` (${codigoErro})` : ""}`);
            console.log(`ℹ️ Motivo: ${motivo}`);

            if (aguardandoResposta?.clear) aguardandoResposta.clear();

            // Só é sessão MORTA de verdade quando o WhatsApp desconecta o aparelho (401) ou bane (403).
            // 500 (badSession) aparece em qualquer "stream error" desconhecido e 411/440 também passam: reconecta sozinho.
            const ENCERRADAS = [DisconnectReason.loggedOut, DisconnectReason.forbidden];
            if (codigoErro === DisconnectReason.connectionReplaced) {
                console.log("⚠️ Esta sessão foi aberta em OUTRO lugar (outro servidor/Termux com a mesma pasta auth_info). Deixe o bot ligado só em um lugar.");
                falhasSeguidas = Math.max(falhasSeguidas, 4); // espera mais antes de tentar de novo
            }
            const noPainel = !!process.env.PAINEL_NUMERO;

            // 🚫 Sessão encerrada / número banido / sessão aberta em outro lugar: NÃO adianta reconectar (e insistir piora).
            // (Antes, "motivo" era texto e a comparação era com número: dava sempre "pode reconectar" => loop infinito.)
            if (ENCERRADAS.includes(codigoErro)) {
                console.log(codigoErro === DisconnectReason.forbidden ? "PAINEL_BANIDO" : "PAINEL_DESLOGADO");
                console.log(codigoErro === DisconnectReason.forbidden ? "\n🚫 NÚMERO BANIDO/BLOQUEADO PELO WHATSAPP" : "\n🚫 O WHATSAPP DESCONECTOU ESTE APARELHO (aparelhos conectados). EXCLUA A PASTA auth_info E REINICIE");
                if (noPainel) process.exit(0);   // cópia de cliente: o painel avisa o dono dela
                // bot principal (o seu): NÃO encerra o processo, porque o painel do Telegram roda junto
                console.log("ℹ️ O painel do Telegram continua no ar. Apague a pasta auth_info e reinicie para parear de novo.");
                return;
            }
            // Código de pareamento que ninguém usou (expirou): no painel, para e avisa em vez de gerar códigos sem parar
            if (noPainel && !state.creds?.registered && codigoErro !== DisconnectReason.restartRequired) {
                console.log("PAINEL_EXPIROU");
                process.exit(0);
            }
            // 🔁 Reconexão com espera crescente (3s, 6s, 12s… até 60s) — não martela o WhatsApp nem trava o servidor
            falhasSeguidas++;
            if (noPainel && falhasSeguidas > 10) { console.log("PAINEL_CAIU"); process.exit(0); }
            const espera = Math.min(60000, 3000 * 2 ** Math.min(falhasSeguidas - 1, 5));
            console.log(`🔄 REINICIANDO EM ${Math.round(espera / 1000)} SEGUNDOS... (tentativa ${falhasSeguidas})`);
            setTimeout(() => startNagatoro(modo, numeroCelular), espera);
        }
    });

    anexarEventosBot(sock, saveCreds);
}

// ==================================================
// 🔌 ANEXA TODO O COMPORTAMENTO DO BOT A UM SOCK QUALQUER
// ==================================================
// Extraído da startNagatoro pra poder ser reaproveitado em sessões extras
// (ver src/multisessao.js) — qualquer sock que passar por aqui passa a
// responder a TODOS os comandos, exatamente como o bot principal.
function anexarEventosBot(sock, saveCreds) {
    sock.ev.on("creds.update", saveCreds);
    groupEvents(sock);
    instalarX9(sock); // 🕵️ X9: também pega o "apagou" que chega como atualização
    try { instalarAntir(sock); } catch (e) { console.error("antir:", e?.message || e); } // 🚧 ANTIR: solicitações insistentes + raid
    try { instalarAntiLigacao(sock); } catch (e) { console.error("antiligacao:", e?.message || e); } // 📵 ANTI-LIGAÇÃO: recusa chamada (dono liga com .antiligar)
    try { instalarProgramadas(sock); } catch (e) { console.error("programar:", e?.message || e); } // ⏰ MENSAGENS PROGRAMADAS: remarca o que ficou salvo
    try { require("./src/canal/canal").instalar(sock); } catch (e) { console.error("canal:", e?.message || e); } // 📢 CANAL: descobre o ID pelo CANAL_LINK do config

    // 🗃️ Mantém o cache de metadados de grupo sempre atualizado
    sock.ev.on('groups.update', async ([evento]) => {
        try {
            const metadata = await sock.groupMetadata(evento.id);
            groupCache.set(evento.id, metadata);
        } catch {}
    });
    sock.ev.on('group-participants.update', async (evento) => {
        try {
            const metadata = await sock.groupMetadata(evento.id);
            groupCache.set(evento.id, metadata);
        } catch {}
    });
    sock.ev.on('group-participants.update', async (evento) => {
        try { await processarEntradaAutoban(sock, evento); } catch (e) { console.error("AutoBan entrada:", e?.message || e); }
    });
    // 🚫 LISTA NEGRA: quem está na lista e entrar no grupo é removido na hora
    sock.ev.on('group-participants.update', (evento) => { tratarEntradaLista(sock, evento).catch(() => {}); });


    // ==================================================
    // 💬 PROCESSAMENTO DE MENSAGENS — TUDO ORIGINAL
    // ==================================================
    const tratarMensagem = async ({ messages, type, requestId }) => {
        // 🔎 DIAGNÓSTICO NO CONSOLE: de onde a mensagem veio e se a marcação veio junto
        try {
            for (const m of messages || []) {
                const t = m?.message?.conversation || m?.message?.extendedTextMessage?.text || m?.message?.imageMessage?.caption || "";
                if (!String(t).trim().startsWith(config.PREFIX) && !m?.messageStubType) continue;
                const c = m?.message?.extendedTextMessage?.contextInfo;
                if (type !== "notify" || m?.messageStubType) continue;
                const chat = String(m?.key?.remoteJid || "");
                console.log(`📩 ${String(t).trim().slice(0, 40)}  ·  ${chat.endsWith("@g.us") ? "grupo" : "PV"}  ·  ${m?.pushName || "?"}`);
            }
        } catch {}

        // 🧷 guarda TODA mensagem que chega (pra completar a marcação quando alguém responder ela)
        try { const marcacao = require("./src/marcacao/marcacao"); for (const m of messages || []) marcacao.guardar(m); } catch {}

        if (type !== "notify") return;

        const msg = messages[0];

        if (!msg.message) return;

        // 🧷 arruma a marcação (responder mensagem) antes de qualquer comando ler
        try { require("./src/marcacao/marcacao").normalizar(msg); } catch {}

        const from = msg.key.remoteJid;
        const isGroup = from.endsWith("@g.us");

        // 🧯 ESCUDO ANTIB (sempre ligado, global): se a mensagem é uma "trava"
        // (textão, zalgo, invisíveis em massa), o bot NÃO processa — assim uma
        // trava num grupo não derruba o bot nos outros. As ações visíveis
        // (apagar/remover) só rodam nos grupos onde o antib está ligado.
        try { if (await escudoAntib(sock, msg)) return; } catch (e) { console.error("antib escudo:", e?.message || e); }

        // 🏷️ ALUGUEL: com o modo aluguel ligado, grupo sem aluguel não usa o bot (o dono usa em qualquer lugar)
        if (isGroup) { try { if (await require("./src/aluguel/aluguel").bloquearSeNaoAlugado(sock, msg)) return; } catch (e) { console.error("aluguel:", e?.message || e); } }

        // 🤖 ANTI-BOT: só observa e remove bot com prova. Liga/desliga com $antibot 1/0
        if (isGroup && !msg.key.fromMe) { try { require("./src/remove-bots/remove-bots").observar(sock, msg, from); } catch (e) { console.error("anti-bot:", e?.message || e); } }

        // 👤 Mensagem enviada pelo PRÓPRIO número do bot (ex.: o dono digitando no celular
        // onde o bot está conectado). Só vale se for COMANDO — e nunca eco do que o
        // bot mesmo mandou (isso viraria loop).
        if (msg.key.fromMe) {
            if (antiBot.ehEcoDoBot(msg)) return;
            const conteudoProprio = msg.message.conversation || msg.message.extendedTextMessage?.text || "";
            if (!String(conteudoProprio).trim().startsWith(config.PREFIX)) return;
            if (isGroup && !msg.key.participant && sock.user?.id) {
                msg.key.participant = String(sock.user.id).replace(/:\d+@/, "@");
            }
        } else if (isGroup) {
            // 🤖 Outro bot no grupo (mesmo prefixo, respondendo junto): ignora por completo.
            const donoDaMsg = ehDono([msg.key.participant, msg.key.participantAlt], config.OWNER_NUMBER);
            if (antiBot.ehOutroBot(msg, donoDaMsg)) return;

            // 🔐 Alguém (que não é o dono) marcou o dono no grupo: aviso de acesso restrito.
            try {
                const marcados = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
                if (!donoDaMsg && !msg.key.fromMe && marcados.length && marcados.some(j => ehDono([j], config.OWNER_NUMBER))) {
                    require("./src/dono/dono").responderDono(sock, from, msg).catch(() => {});
                }
            } catch {}
        }

        // 📢 MARCAÇÃO DO GRUPO NO STATUS — o WhatsApp avisa DENTRO DO GRUPO
        // (groupStatusMentionMessage). Antes o bot só olhava status@broadcast e nunca via.
        if (isGroup && (msg.message.groupStatusMentionMessage || msg.message.ephemeralMessage?.message?.groupStatusMentionMessage)) {
            try { await processarStatusMencionado(sock, msg); } catch (e) { console.error("Status mention (grupo):", e?.message || e); }
            return;
        }

        // 📢 STATUS: uma marcação de grupo chega em status@broadcast, não em @g.us.
        // Processamos antes do bloqueio de PV para encaminhar a ocorrência ao grupo marcado.
        if (from === "status@broadcast") {
            try { await processarStatusMencionado(sock, msg); } catch (e) { console.error("Status mention:", e?.message || e); }
            return;
        }

        // 🔇 PV — o bot simplesmente IGNORA qualquer mensagem privada de
        // quem não é o dono. Sem resposta, sem bloqueio automático — é
        // como se a mensagem nunca tivesse chegado.
        if (!isGroup) {
            const remetentePV = msg.key.participant || from;
            const candidatosBloqueio = [
                msg.key.participantAlt,
                msg.key.remoteJidAlt,
                remetentePV,
                from
            ].filter(Boolean).map(jid => {
                const valor = String(jid);
                return valor.endsWith("@c.us")
                    ? valor.replace("@c.us", "@s.whatsapp.net")
                    : valor;
            });
            const jidTelefone = candidatosBloqueio.find(jid =>
                /@s\.whatsapp\.net$/i.test(jid)
            );

            if (!ehDono([remetentePV, jidTelefone, from], config.OWNER_NUMBER)) {
                // 🆓 Bot livre: qualquer pessoa usa comando e botão no PV. Só a conversa
                // solta (sem prefixo e sem clicar em botão) é ignorada, pra não virar spam.
                const textoPV = msg.message.conversation || msg.message.extendedTextMessage?.text
                    || msg.message.imageMessage?.caption || msg.message.videoMessage?.caption || "";
                const ehComandoPV = String(textoPV).trim().startsWith(config.PREFIX);
                const ehBotaoPV = !!extrairIdBotaoClicado(msg) || !!getInteractivePending(msg);
                if (!ehComandoPV && !ehBotaoPV) return;
            }
        }

        // 🎲 REAÇÃO AUTOMÁTICA: vem DESLIGADA. Só reage nos grupos onde um admin ligou
        // com <prefixo>reacao on (cada grupo é independente).
        try {
            if (!(isGroup && getDB()[from]?.reacao === true)) throw new Error("reacao-off");
            const reacoesGlobais = ["🔥", "❤️", "😂", "😍", "😎", "👏", "✨", "😮", "🤝", "💯", "🥰", "🤣"];
            const reacaoAleatoria = reacoesGlobais[Math.floor(Math.random() * reacoesGlobais.length)];
            await sock.sendMessage(from, { react: { text: reacaoAleatoria, key: msg.key } });
        } catch (e) {
            if (e?.message !== "reacao-off") console.error("⚠️ Falha ao reagir:", e?.message || e);
        }

      try { // 🛡️ tudo daqui pra baixo protegido — erro em 1 comando não derruba o bot

        // 🔑 PREFIXO DINÂMICO: alterações feitas no painel entram em vigor
        // na próxima mensagem, sem encerrar nem exigir reinicialização do processo.
        try {
            const dbConfigPath = path.join(__dirname, "database", "botconfig.json");
            if (fs.existsSync(dbConfigPath)) {
                const dbAtual = JSON.parse(fs.readFileSync(dbConfigPath, "utf8"));
                if (typeof dbAtual.PREFIX === "string" && dbAtual.PREFIX.trim()) config.PREFIX = dbAtual.PREFIX.trim();
            }
        } catch {}

        // 📥 PEGA CONTEÚDO
        let body = "";
        if (msg.message.conversation) body = msg.message.conversation;
        else if (msg.message.extendedTextMessage?.text) body = msg.message.extendedTextMessage.text;
        else if (msg.message.imageMessage?.caption) body = msg.message.imageMessage.caption;
        else if (msg.message.videoMessage?.caption) body = msg.message.videoMessage.caption;
        else if (msg.message.documentMessage?.caption) body = msg.message.documentMessage.caption;

        const lowerBody = body.toLowerCase().trim();

        // 🔘 FLUXO INTERATIVO DOS BOTÕES
        // Um botão pode selecionar um comando e pedir apenas o dado que falta.
        // O comando digitado tradicional continua funcionando normalmente.
        const pendenteBotao = getInteractivePending(msg);
        // 🗑️ Se a pessoa tocou em algo de APAGAR enquanto o bot esperava uma mídia
        // ("SUBIR OUTRO"), abandona essa espera — senão o toque seria engolido
        // pelo fluxo de upload e o apagar não funcionaria.
        if (pendenteBotao && String(extrairIdBotaoClicado(msg) || "").startsWith("cfg_del_")) {
            clearInteractivePending(msg);
        } else if (pendenteBotao) {
            try {
                clearInteractivePending(msg);
                if (pendenteBotao.tipo === "config-media") {
                    return await configurarBot(sock, msg, pendenteBotao.args || []);
                }
                if (pendenteBotao.tipo === "config-texto") {
                    const entrada = body.trim();
                    if (!entrada) return sock.sendMessage(from, { text: "❌ Envie o valor solicitado." }, { quoted: msg });
                    return await configurarBot(sock, msg, [...(pendenteBotao.args || []), ...entrada.split(/\s+/)]);
                }
                // Para comandos comuns, reutilizamos exatamente o roteador original.
                body = `${config.PREFIX}${pendenteBotao.command}${body ? " " + body.trim() : ""}`;
            } catch (e) {
                console.error("❌ Erro no fluxo interativo:", e?.message || e);
            }
        }

        // 🕵️ X9 — apagadas + visualização única (fica ANTES dos filtros abaixo
        // pra nenhuma mensagem deixar de ser guardada por causa de um return antecipado)
        if (await verificarMensagemApagada(sock, msg).catch(() => false)) return;
        cachearMensagem(msg, sock).catch(() => {});
        if (await processarX9(sock, msg, from).catch(() => false)) return;

        // 🚀 SISTEMAS AVANÇADOS AUTOMÁTICOS
        if (isGroup) {
            try {
                if (await processarManutencao(sock, msg, body)) return;
                if (await processarMute(sock, msg)) return;
                await processarPrimeiraMensagem(sock, msg, body);
                await verificarAniversarios(sock, from);
            } catch (e) { console.error("Recursos avançados automáticos:", e?.message || e); }
        }

        // ==================================================
        // 🔌 LIGA/DESLIGA GERAL DO BOT
        // ==================================================
        // Enquanto desligado, o bot ignora TUDO — nenhum comando, nenhuma
        // resposta, nada. A única exceção é o próprio comando de ligar,
        // e só o número do dono pode usá-lo. Como isso acontece ANTES de
        // qualquer outro processamento, nada do que rolou enquanto estava
        // desligado é processado depois — o bot só volta a agir a partir
        // da primeira mensagem que chegar DEPOIS de ser ligado de novo.
        if (!estaLigado()) {
            const remetenteAtual = msg.key.participant || msg.key.remoteJid;
            const ehComandoLigar = lowerBody === `${config.PREFIX}ligar`.toLowerCase();
            if (ehComandoLigar && ehDono([remetenteAtual, from], config.OWNER_NUMBER)) {
                ligar();
                await sock.sendMessage(from, {
                    text: `🟢 *BOT LIGADO!*\n\nVoltando a atender todos os comandos normalmente.\n\n🤍 ${config.BOT_NAME}`
                }, { quoted: msg });
            }
            return; // desligado: ignora completamente qualquer outra coisa
        }

        // ==================================================
        // 💰 SISTEMA DE ALUGUEL — DESATIVADO. O bot agora responde
        // normalmente em qualquer grupo, sem precisar rodar ".alugar"
        // antes. (Bloco de bloqueio removido de propósito.)
        // ==================================================

        // 🔞 ANTI-PORNOGRAFIA — roda antes dos comandos para remover também
        // mídias sem legenda e não deixar que outro processamento as ignore.
        if (isGroup && await processarMidiaNSFW(sock, msg).catch(() => false)) return;

        // 🚫 LISTA NEGRA — apaga mensagens de números bloqueados
        if (isGroup && await processarBlacklist(sock, msg).catch(() => false)) return;

        // 🔗 ANTILINK — todo link apagado: membro removido, ADM e dono levam sermão
        if (isGroup && await processarAntilink(sock, msg).catch(() => false)) return;

        // 📨 RELATO PENDENTE — a pessoa mandou .bug/.sugestao/.avalie sem texto: esta mensagem é o relato
        if (await relatos.processarRelatoPendente(sock, msg).catch(e => { console.error("relato:", e?.message || e); return false; })) return;

        // 🛡️ ANTI-PALAVRÃO — apaga e avisa quando o módulo estiver ativo
        if (isGroup && await processarAntiPalavrao(sock, msg, body).catch(() => false)) return;

        // 🎨 FIGURINHA AUTOMÁTICA — desligada por padrão e ativada por admin
        if (isGroup && await processarFigurinhaAutomatica(sock, msg).catch(() => false)) return;

        // 🧪 ANTIP — conteúdos suspeitos (arquivos/links perigosos). Desligado por padrão.
        if (isGroup && await processarAntip(sock, msg).catch(() => false)) return;

        // 📨 ANTIG — mensagens em massa (flood). Desligado por padrão.
        if (isGroup && await processarAntig(sock, msg).catch(() => false)) return;

        // 🚫 ANTI-MÍDIA — foto/vídeo/áudio/figurinha/contato de membro. Desligado por padrão.
        if (isGroup && await antiMidia.processar(sock, msg).catch(() => false)) return;

        // 💤 AFK — avisa quem marcou alguém ausente, e quem estava ausente volta sozinho
        if (isGroup) await afk.processar(sock, msg, body).catch(() => {});

        // 💬 GATILHOS — palavra cadastrada pelos ADMs → resposta automática (só mensagem sem prefixo)
        if (isGroup && await gatilhos.processar(sock, msg, body).catch(() => false)) return;

        // 📢 Menções de grupo em Status são tratadas acima, em status@broadcast.

        // 📊 CONTADOR PARA O RELATÓRIO DIÁRIO (ver src/relatorio.js)
        if (isGroup) { try { registrarMensagemRelatorio(from, msg.key.participantAlt || msg.key.participant || msg.key.remoteJid, { body, msg }); } catch {} }
        if (isGroup) { try { require("./src/relatorio-fechamento/relatorio-fechamento").registrarTextoRelatorio(msg, from, msg.key.participantAlt || msg.key.participant || msg.key.remoteJid, body); } catch {} }


        // Mantém a referência da mídia citada; não é usada para bloquear remetente.
        let identidadeRepeticao = body;
        try {
            const { acharMidia, acharContexto } = require("./src/midia-recente/midia-recente");
            const ctxRep = acharContexto(msg.message);
            if (ctxRep?.stanzaId) identidadeRepeticao += ` |q:${ctxRep.stanzaId}`;
            if (acharMidia(msg.message)) identidadeRepeticao += ` |m:${msg.key.id}`;
        } catch {}

        // Não bloqueie pessoas por repetição ou frequência. O filtro anti-bot
        // da entrada ignora apenas IDs de mensagem com assinatura rígida.
        const repeticao = false;
        antiBot.registrarEntrada(msg, identidadeRepeticao);

        // ☀️ SAUDAÇÕES AUTOMÁTICAS + PALAVRA "PREFIXO"
        // (só faz sentido checar isso em mensagens que NÃO são comando)
        if (!body.startsWith(config.PREFIX) && !repeticao) {
            // ⭕ JOGO DA VELHA — jogador da vez mandou só o número da casa (1 a 9)
            if (isGroup && await processarJogadaVelha(sock, msg, body).catch(() => false)) return;

            // 💡 Comando do bot com prefixo errado (ex.: !menu em vez de /menu)
            try { if (await verificarPrefixoErrado(sock, msg, body)) return; } catch {}

            try {
                const foiSaudacao = await verificarSaudacao(sock, msg, body);
                if (foiSaudacao) return;
            } catch {}

            // 💘 ANTI-AMOR — palavra carinhosa → áudio marcando a pessoa
            try {
                const foiAntiAmor = await verificarAntiAmor(sock, msg, body);
                if (foiAntiAmor) return;
            } catch {}

            // 📋 MENU SEM PREFIXO — somente a palavra "menu"
            if (String(body).trim().toLowerCase() === "menu") {
                await antiSpam.reagir(sock, msg);
                // 📋 o MESMO menu do $menu (carrossel de 2 cards → início). Áudio continua como antes (sem prefixo não tem).
                try { if (await require("./src/menu-carrossel/menu-carrossel").enviarMenuCarrossel(sock, from, msg)) return; } catch (e) { console.error("⚠️ carrossel indisponível:", e?.message || e); }
                return require("./src/menu-carrossel/menu-texto").enviarInicio(sock, from, msg);
            }

            // 📋 OUTROS MENUS SEM PREFIXO → só a lista em texto (com prefixo vêm em botões)
            {
                // 📋 mesmo menu com ou sem prefixo (todos saem do menu-texto.js)
                const palavra = String(body).trim().toLowerCase();
                const chaveMenu = require("./src/menu-carrossel/menu-texto").COMANDOS_MENU[palavra];
                if (chaveMenu && !["games", "menugames"].includes(palavra)) {
                    await antiSpam.reagir(sock, msg);
                    return require("./src/menu-carrossel/menu-texto").enviarMenuTexto(sock, from, msg, chaveMenu);
                }
            }

            if (/\bprefixo\b/i.test(body)) {
                // 🛡️ anti-spam: a mesma pessoa perguntando "prefixo" de novo e de novo é ignorada
                if (!antiSpam.podeResponderPrefixo(from, msg.key.participant || msg.key.participantAlt || from)) return;
                await antiSpam.reagir(sock, msg);
                try {
                    const autorPrefixo = msg.key.participant || msg.key.participantAlt || from;
                    const tipo = await enviarAudioDaPasta(sock, from, "prefixo", { quoted: msg, mentions: [autorPrefixo] });
                    // a mensagem em texto já fala o prefixo; depois do áudio (ou sem nada) mostra por escrito
                    if (tipo !== "texto") {
                        await sock.sendMessage(from, {
                            text: `🔑 Meu prefixo aqui é: *${config.PREFIX}*`
                        }, { quoted: msg });
                    }
                } catch {}
                return;
            }

            // 📣 CHAMARAM A NAGATORO ("bot", "nagatoro"... em qualquer parte da frase, ou @ dela)
            try {
                if (foiChamada(sock, msg, body) && await responderChamado(sock, msg, body)) return;
            } catch (e) { console.error("⚠️ Chamado:", e?.message || e); }
        }

        // 🔘 CLIQUE EM BOTÃO DO MENU (nativeFlowMessage)
        // Usa a MESMA extração de callback já existente; aqui apenas
        // direcionamos cada ID para o conteúdo correspondente.
        let idBotao = extrairIdBotaoClicado(msg);
        // 🤖 Clique num botão de OUTRO bot (cópia igual a este): não é pra mim, ignora.
        // Antes, quem mexia na configuração do outro bot acabava mudando este também.
        if (idBotao) {
            try {
                const m = msg.message || {};
                const ctx = (m.interactiveResponseMessage || m.listResponseMessage || m.buttonsResponseMessage || m.templateButtonReplyMessage || {}).contextInfo
                    || m.extendedTextMessage?.contextInfo || {};
                const dono = String(ctx.participant || "");
                const meus = [sock.user?.id, sock.user?.lid].filter(Boolean).map(j => String(j).split("@")[0].split(":")[0]);
                if (dono && meus.length && !meus.includes(dono.split("@")[0].split(":")[0])) return;
            } catch {}
        }
        if (idBotao) {
            // 🎬 BAIXAR / ÁUDIO do carrossel do TikTok
            if (String(idBotao).startsWith("tt:")) {
                try { return await require("./src/tiktok-busca/tiktok-busca").baixarEscolhido(sock, msg, idBotao); }
                catch (e) { console.error("⚠️ tiktok baixar falhou:", e?.message || e); return; }
            }
            // 📌 BAIXAR do carrossel do Pinterest
            if (String(idBotao).startsWith("pin:")) {
                try { return await require("./src/pinterest-busca/pinterest-busca").baixarEscolhida(sock, msg, idBotao); }
                catch (e) { console.error("⚠️ pinterest baixar falhou:", e?.message || e); return; }
            }
            // 😈 card ZOAÇÃO do $menu → botão ME ZOA
            if (idBotao === "mzoa") {
                try { return await require("./src/menu-carrossel/menu-carrossel").zoar(sock, msg); }
                catch (e) { console.error("⚠️ zoação falhou:", e?.message || e); return; }
            }
            // 🎠 card do carrossel do $menu / lista ESCOLHER MENU → manda o menu ESCRITO
            if (String(idBotao).startsWith("mc:")) {
                try { return await require("./src/menu-carrossel/menu-texto").enviarMenuTexto(sock, from, msg, String(idBotao).slice(3)); }
                catch (e) { console.error("⚠️ menu escrito falhou:", e?.message || e); return sendMenuLista(sock, from, msg); }
            }
            // 📋 LISTA NATIVA DO WHATSAPP — sem Próxima/Anterior.
            if (String(idBotao).startsWith("cat:")) {
                const nome = decodeURIComponent(String(idBotao).slice(4));

                if (String(nome).startsWith("🛡️ ADMIN")) { // ADMIN, ADMIN · SEGURANÇA, ADMIN · AUTOMÁTICOS
                    const autorAdmin = msg.key.participant || msg.key.participantAlt || from;
                    const admin = isGroup && await isAdmin(sock, from, autorAdmin).catch(() => false);
                    if (!admin) {
                        return sock.sendMessage(from, {
                            text: `🛡️ @${String(autorAdmin).split("@")[0]}\n\n❌ A área de ADMIN é exclusiva para administradores do grupo.`,
                            mentions: [autorAdmin]
                        }, { quoted: msg });
                    }
                }

                if (nome === "👑 DONO") {
                    const autorDono = msg.key.participant || msg.key.participantAlt || from;
                    if (!ehDono([autorDono, from], config.OWNER_NUMBER)) {
                        return sock.sendMessage(from, {
                            text: `👑 @${String(autorDono).split("@")[0]}\n\n❌ Esta área é exclusiva para o dono do bot.`,
                            mentions: [autorDono]
                        }, { quoted: msg });
                    }
                }

                return enviarListaCategoria(sock, from, msg, nome);
            }

            if (idBotao === "sub:configuracoes") {
                // CONFIGURAÇÕES abre diretamente o painel completo.
                // Não existe mais a sequência CONFIGURAÇÕES → CONFIGURAÇÕES.
                return configurarBot(sock, msg, []);
            }

            // ⚙️ ALTERAÇÕES DE IDENTIDADE — o clique pede somente o valor
            // necessário e o próximo texto é enviado ao mesmo handler
            // configurarBot(), preservando a lógica existente dos comandos.
            if (["cfg_prefixo", "cfg_nome", "cfg_criador", "cfg_numero"].includes(idBotao)) {
                // 👑 só o dono muda identidade do bot (ADM e botão de outro bot igual não mudam mais)
                if (!require("./src/configurar-bot/configurar-bot").donoDeVerdade(msg)) {
                    return sock.sendMessage(from, { text: "🔒 Só o *dono do bot* pode mudar prefixo, nome do bot, nome e número do criador." }, { quoted: msg });
                }
                const mapaConfig = {
                    cfg_prefixo: { args: ["prefixo"], texto: `🔑 *MUDAR PREFIXO*\n\nEnvie agora o novo prefixo.\nExemplo: *!* ou */*` },
                    cfg_nome: { args: ["nome"], texto: `🤖 *MUDAR NOME DO BOT*\n\nEnvie agora o novo nome do bot.` },
                    cfg_criador: { args: ["criador"], texto: `👑 *MUDAR NOME DO CRIADOR*\n\nEnvie agora o novo nome do criador.` },
                    cfg_numero: { args: ["numero"], texto: `📱 *MUDAR NÚMERO DO CRIADOR*\n\nEnvie agora o número completo com DDD e código do país.\nExemplo: *5516999999999*` }
                };
                const escolha = mapaConfig[idBotao];
                setInteractivePending(msg, { tipo: "config-texto", args: escolha.args });
                return sock.sendMessage(from, { text: escolha.texto }, { quoted: msg });
            }

            if (idBotao === "brincadeiras_ligar" || idBotao === "brincadeiras_desligar" || idBotao === "brincadeiras_alternar") {
                const autor = msg.key.participant || msg.key.participantAlt || from;
                const admin = isGroup && await isAdmin(sock, from, autor).catch(() => false);
                const autorizado = ehDono([autor, from], config.OWNER_NUMBER) || admin;
                if (!autorizado) {
                    return sock.sendMessage(from, {
                        text: `❌ @${String(autor).split("@")[0]}, somente o dono ou um administrador pode ativar/desativar as brincadeiras.`,
                        mentions: [autor]
                    }, { quoted: msg });
                }
                // 🔁 botão único do menu: desligado → liga · ligado → desliga
                const ativa = idBotao === "brincadeiras_alternar" ? !brincadeirasAtivas() : idBotao === "brincadeiras_ligar";
                alterarBrincadeiras(ativa);
                return sock.sendMessage(from, {
                    text: ativa
                      ? `🟢 *BRINCADEIRAS ATIVADAS!*\n\n🎮 Os comandos de brincadeira estão liberados.`
                      : `🔴 *BRINCADEIRAS DESATIVADAS!*\n\n🎮 Os comandos de brincadeira ficarão bloqueados até serem ligados novamente.`
                }, { quoted: msg });
            }

            if (String(idBotao).startsWith("textcat:")) {
                const nome = decodeURIComponent(String(idBotao).slice(8));
                return enviarListaTexto(sock, from, msg, nome);
            }

            if (idBotao === "menu_lista_texto") return enviarListaTexto(sock, from, msg);

            // 🗑️ APAGAR ÁUDIO/GIF — listar, conferir e apagar sem abrir arquivo.
            if (String(idBotao).startsWith("cfg_del_")) {
                const { processarBotaoApagar } = require("./src/gerenciar-midia/gerenciar-midia");
                const tratado = await processarBotaoApagar(sock, msg, idBotao);
                if (tratado) return;
            }

            // ➕ SUBIR OUTRO — mantém a categoria selecionada e pede a próxima mídia.
            // Isso evita obrigar o usuário a voltar por toda a configuração.
            if (String(idBotao).startsWith("cfg_gif_outro:")) {
                const categoria = String(idBotao).slice("cfg_gif_outro:".length).toLowerCase();
                setInteractivePending(msg, { tipo: "config-media", args: ["subirgif", categoria] });
                return await sock.sendMessage(from, {
                    text: `🎬 *${categoria.toUpperCase()}*\n\n📤 Envie agora o próximo GIF/vídeo.\n\n💾 Ele será salvo automaticamente nesta mesma categoria.`,
                });
            }

            if (String(idBotao).startsWith("cfg_audio_outro:")) {
                const categoria = String(idBotao).slice("cfg_audio_outro:".length).toLowerCase();
                setInteractivePending(msg, { tipo: "config-media", args: ["subiraudio", categoria] });
                return await sock.sendMessage(from, {
                    text: `🎵 *${categoria.toUpperCase()}*\n\n📤 Envie agora o próximo áudio.\n\n💾 Ele será salvo automaticamente nesta mesma categoria.`,
                });
            }

            // 🖼️ FOTO DO MENU — imagem, GIF ou vídeo.
            if (idBotao === "cfg_upload_menu") {
                setInteractivePending(msg, { tipo: "config-media", args: ["foto"] });
                return await sock.sendMessage(from, {
                    text: `🖼️ *SUBIR FOTO DO MENU*\n\n📤 Envie agora uma *imagem, GIF ou vídeo*.\n\nA nova mídia substituirá a atual do menu automaticamente.`
                }, { quoted: msg });
            }

            // 🌌 FOTO DO FUNDO — imagem, GIF ou vídeo.
            if (idBotao === "cfg_upload_fundo") {
                setInteractivePending(msg, { tipo: "config-media", args: ["fundo"] });
                return await sock.sendMessage(from, {
                    text: `🌌 *SUBIR FOTO DO FUNDO*\n\n📤 Envie agora uma *imagem, GIF ou vídeo*.\n\nA nova mídia substituirá o fundo atual automaticamente.`
                }, { quoted: msg });
            }

            // 🎬 CONFIGURAÇÃO VISUAL DE GIFS — escolhe a categoria e espera a mídia.
            if (idBotao === "cfg_upload_gif") {
                return enviarListaWhatsApp(sock, from, {
                    text: `〔 🎬 SUBIR GIF 〕\n\nEscolha a categoria do GIF.\nDepois é só enviar ou marcar o GIF/vídeo.\n\n💾 O nome será criado automaticamente e nada anterior será apagado.`,
                    title: '🎬 CATEGORIA DO GIF',
                    sections: [{
                        title: 'INTERAÇÕES',
                        rows: [
                            { id: 'cfg_gif:matar', title: '💀 MATAR', description: 'GIFs do comando matar' },
                            { id: 'cfg_gif:tapa', title: '🖐️ TAPA', description: 'GIFs do comando tapa' },
                            { id: 'cfg_gif:chute', title: '🦵 CHUTE', description: 'GIFs do comando chute' },
                            { id: 'cfg_gif:beijar', title: '💋 BEIJAR', description: 'GIFs do comando beijar' },
                            { id: 'cfg_gif:abracar', title: '🫂 ABRAÇAR', description: 'GIFs do comando abraçar' }
                        ]
                    }],
                    quoted: msg
                });
            }

            if (idBotao === "cfg_upload_audio") {
                return enviarListaWhatsApp(sock, from, {
                    text: `〔 🎵 SUBIR ÁUDIO 〕\n\nEscolha onde esse áudio será usado.\nDepois é só enviar o arquivo de áudio.\n\n💾 O nome será criado automaticamente e os anteriores serão preservados.`,
                    title: '🎵 CATEGORIA DO ÁUDIO',
                    sections: [{
                        title: 'CATEGORIAS',
                        rows: [
                            { id: 'cfg_audio:menu', title: '🏠 MENU', description: 'Áudios do menu principal' },
                            { id: 'cfg_audio:entrada', title: '🟢 ENTRADA', description: 'Áudio de entrada' },
                            { id: 'cfg_audio:saida', title: '🔴 SAÍDA', description: 'Áudio de saída' },
                            { id: 'cfg_audio:prefixo', title: '🔑 PREFIXO', description: 'Áudio ao detectar prefixo' },
                            { id: 'cfg_audio:bomdia', title: '🌅 BOM DIA', description: 'Saudação de bom dia' },
                            { id: 'cfg_audio:boatarde', title: '☀️ BOA TARDE', description: 'Saudação de boa tarde' },
                            { id: 'cfg_audio:boanoite', title: '🌙 BOA NOITE', description: 'Saudação de boa noite' },
                            { id: 'cfg_audio:antiamor', title: '💘 ANTI-AMOR', description: 'Áudio p/ palavras carinhosas' },
                            { id: 'cfg_audio:chamado', title: '📣 CHAMADO', description: 'Quando chamam bot/Nagatoro' }
                        ]
                    }],
                    quoted: msg
                });
            }

            if (String(idBotao).startsWith("cfg_gif:")) {
                const categoria = String(idBotao).slice(8).toLowerCase();
                setInteractivePending(msg, { tipo: "config-media", args: ["subirgif", categoria] });
                return sock.sendMessage(from, {
                    text: `🎬 *${categoria.toUpperCase()}* selecionado.\n\nAgora envie ou marque o GIF/vídeo que deseja cadastrar.\n\n💾 O bot vai salvar automaticamente e gerar o nome do arquivo.`
                }, { quoted: msg });
            }

            if (String(idBotao).startsWith("cfg_audio:")) {
                const categoria = String(idBotao).slice(10).toLowerCase();
                setInteractivePending(msg, { tipo: "config-media", args: ["subiraudio", categoria] });
                return sock.sendMessage(from, {
                    text: `🎵 *${categoria.toUpperCase()}* selecionado.\n\nAgora envie o áudio que deseja cadastrar.\n\n💾 O bot vai salvar automaticamente e gerar o nome do arquivo.`
                }, { quoted: msg });
            }

            if (String(idBotao).startsWith("cmd:")) {
                const commandSelecionado = String(idBotao).slice(4).toLowerCase();
                const comandosComEntrada = comandoPrecisaEntrada(commandSelecionado);
                if (commandSelecionado === "configurar-bot") {
                    // O botão CONFIGURAÇÕES abre o painel visual imediatamente.
                    // Não transforma o clique em um prompt de texto.
                    return configurarBot(sock, msg, []);
                }
                if (comandosComEntrada) {
                    setInteractivePending(msg, { command: commandSelecionado });
                    return sock.sendMessage(from, { text: textoPrompt(commandSelecionado) }, { quoted: msg });
                }
                // Sem parâmetros: deixa o switch original executar o comando.
                body = `${config.PREFIX}${commandSelecionado}`;
            }

            // ⏱️ botão "RELATAR DEMORA" (aparece quando um comando passa do tempo normal)
            if (String(idBotao).startsWith("relatar_demora:")) return relatos.processarBotaoDemora(sock, msg, idBotao);

            // 🔮 ESPAÇO CRUSH — jogar só / desafiar / aceitar / recusar
            if (String(idBotao).startsWith("crush_")) {
                if (await require("./src/espaco-crush/espaco-crush").processarBotao(sock, msg, String(idBotao))) return;
            }

            // ☄️ COMETA — entrar, começar, jogar carta, comprar, passar... tudo por botão
            if (String(idBotao).startsWith("cometa:")) {
                if (await cometa.processarBotao(sock, msg, idBotao)) return;
            }

            // ✊ PEDRA, PAPEL E TESOURA — escolha pelos botões
            if (String(idBotao).startsWith("ppt:")) {
                if (await processarBotaoPpt(sock, msg, idBotao)) return;
            }

            // ⭕ JOGO DA VELHA — escolher casa / desistir pelos botões
            if (String(idBotao).startsWith("velha:")) {
                if (await processarBotaoVelha(sock, msg, idBotao)) return;
            }

            // 🎲 MÚSICA ALEATÓRIA — categorias e artistas.
            if (String(idBotao).startsWith("musica_random_") || idBotao === "musica_random_menu") {
                const { processarMusicaAleatoriaBotao } = require("./src/musica/musica");
                const processado = await processarMusicaAleatoriaBotao(sock, msg, idBotao);
                if (processado) return;
            }

            // 🎵 /play — o callback carrega o token do resultado pesquisado.
            if (String(idBotao).startsWith("play_")) {
                const processado = await processarEscolhaPlay(sock, msg, idBotao);
                if (processado) return;
            }

            switch (idBotao) {
                case "zoar_dono":
                    return sendZoeiraDono(sock, from, msg);

                case "menu_home":
                    return sendMenuBotoes(sock, from);

                case "menu_principal":
                    return sendMenuLista(sock, from, msg);

                case "menu_lista":
                    return sendMenuLista(sock, from, msg);

                case "menu_midias":
                case "menu_downloads":
                    await menumidias(sock, msg);
                    return enviarBotoesNavegacao(sock, from, {
                        text: "〔 ↩️ NAVEGAÇÃO 〕",
                        quoted: msg,
                        buttons: [
                            { text: "↩️ VOLTAR", id: "menu_home" },
                            { text: "📋 LISTA", id: "menu_lista" },
                            { text: "🏠 PRINCIPAL", id: "menu_principal" }
                        ]
                    });

                case "menu_admin":
                    await menuadm(sock, msg);
                    return enviarBotoesNavegacao(sock, from, {
                        text: "〔 ↩️ NAVEGAÇÃO ADMIN 〕",
                        quoted: msg,
                        buttons: [
                            { text: "↩️ VOLTAR", id: "menu_lista" },
                            { text: "🏠 PRINCIPAL", id: "menu_principal" }
                        ]
                    });

                case "menu_dono":
                    await sendMenuDonoContato(sock, from, msg);
                    return enviarBotoesNavegacao(sock, from, {
                        text: "〔 ↩️ NAVEGAÇÃO 〕",
                        quoted: msg,
                        buttons: [
                            { text: "↩️ VOLTAR", id: "menu_home" },
                            { text: "📋 LISTA", id: "menu_lista" }
                        ]
                    });

                case "menu_canal":
                    return sendMenuCanal(sock, from, msg);

                case "menu_extras": {
                    const { linkFalarComCriador } = require("./src/menuBotoes/menuBotoes");
                    const linkCanal = config.CHANNEL_URL;
                    const linkCriador = linkFalarComCriador();
                    return enviarNativeFlow(sock, from, {
                        text: `〔 📢 LINKS DIRETOS 〕\n\nEscolha um destino. O clique abre diretamente, sem menu intermediário.`,
                        footer: config.BOT_NAME,
                        quoted: msg,
                        buttons: [
                            ...(linkCanal ? [{ name: "cta_url", buttonParamsJson: JSON.stringify({ display_text: "📢 ENTRAR NO CANAL", url: linkCanal }) }] : []),
                            ...(linkCriador ? [{ name: "cta_url", buttonParamsJson: JSON.stringify({ display_text: "💬 FALAR COM O CRIADOR", url: linkCriador }) }] : [])
                        ]
                    });
                }

                case "menu_musica":
                    return sock.sendMessage(from, {
                        text: `🎵 Para pesquisar uma música:\n*${config.PREFIX}play nome da música*`
                    }, { quoted: msg });

                case "menu_video":
                    return sock.sendMessage(from, {
                        text: `🎬 Para pesquisar e baixar vídeo:\n*${config.PREFIX}play nome do vídeo*`
                    }, { quoted: msg });

                case "menu_fig":
                    return sock.sendMessage(from, {
                        text: `🎨 Para figurinha, responda uma imagem/vídeo e use:\n*${config.PREFIX}s*\n\nPara converter em GIF/vídeo:\n*${config.PREFIX}f* ou *${config.PREFIX}gif*`
                    }, { quoted: msg });

                case "menu_brincadeiras": {
                    const { brincadeiras } = require("./src/brincadeiras/brincadeiras");
const { estaAtiva: brincadeirasAtivas, alterarAtivacao: alterarBrincadeiras, ehBrincadeira } = require("./src/brincadeiras-control/brincadeiras-control");
                    await brincadeiras(sock, msg);
                    return enviarBotoesNavegacao(sock, from, {
                        text: "〔 ↩️ NAVEGAÇÃO 〕",
                        quoted: msg,
                        buttons: [
                            { text: "↩️ VOLTAR", id: "menu_lista" },
                            { text: "🏠 PRINCIPAL", id: "menu_principal" }
                        ]
                    });
                }

                case "menu_membros":
                    return enviarMenuCategoria(sock, from, msg, "👥 MEMBROS", `
🧣 ${config.PREFIX}registrar
🧣 ${config.PREFIX}delregistro
🧣 ${config.PREFIX}perfil
🧣 ${config.PREFIX}inforegistrar
🧣 ${config.PREFIX}infoperfil
🧣 ${config.PREFIX}advertidos
🧣 ${config.PREFIX}mutados
🧣 ${config.PREFIX}infoadv
🧣 ${config.PREFIX}infomute
🧣 ${config.PREFIX}infobot
🧣 ${config.PREFIX}bug
🧣 ${config.PREFIX}sugestao
🧣 ${config.PREFIX}avalie
🧣 ${config.PREFIX}reagir
🧣 ${config.PREFIX}adms
🧣 ${config.PREFIX}convite
🧣 ${config.PREFIX}forca
🧣 ${config.PREFIX}adivinha
🧣 ${config.PREFIX}quiz
🧣 ${config.PREFIX}jogodavelha
🧣 ${config.PREFIX}aleatory
🧣 ${config.PREFIX}resumo
🧣 ${config.PREFIX}historico
🧣 ${config.PREFIX}conquistas
🧣 ${config.PREFIX}botstatus
🧣 ${config.PREFIX}afk motivo
🧣 ${config.PREFIX}voltei
🧣 ${config.PREFIX}notas
🧣 ${config.PREFIX}nota titulo
🧣 ${config.PREFIX}cep 14400000
🧣 ${config.PREFIX}ddd 16
🧣 ${config.PREFIX}nick seu nome
🧣 ${config.PREFIX}ppt
🧣 ${config.PREFIX}cassino
🧣 ${config.PREFIX}chance algo
🧣 ${config.PREFIX}sorteionumero 1 100
🧣 ${config.PREFIX}rolardado
🧣 ${config.PREFIX}cometa
🧣 ${config.PREFIX}pescaria
🧣 ${config.PREFIX}meuaquario
🧣 ${config.PREFIX}venderpeixes
🧣 ${config.PREFIX}toppescadores
🧣 ${config.PREFIX}versiculo
🧣 ${config.PREFIX}frase`);

                case "menu_economia":
                    return enviarMenuCategoria(sock, from, msg, "💰 ECONOMIA / GOLD", `
🧣 ${config.PREFIX}gold
🧣 ${config.PREFIX}saldo
🧣 ${config.PREFIX}moedas
🧣 ${config.PREFIX}checkin
🧣 ${config.PREFIX}daily
🧣 ${config.PREFIX}trabalhar
🧣 ${config.PREFIX}roubar @pessoa
🧣 ${config.PREFIX}bonus
🧣 ${config.PREFIX}transferir @pessoa <gold>
🧣 ${config.PREFIX}depositar <gold>
🧣 ${config.PREFIX}sacar <gold>
🧣 ${config.PREFIX}extrato
🧣 ${config.PREFIX}inventario
🧣 ${config.PREFIX}presente @pessoa
🧣 ${config.PREFIX}topgold
🧣 ${config.PREFIX}topxp
🧣 ${config.PREFIX}topamizade
🧣 ${config.PREFIX}xp
🧣 ${config.PREFIX}nivel`);

                case "menu_infos":
                    return enviarMenuCategoria(sock, from, msg, "📚 INFOS", `
🧣 ${config.PREFIX}rank
🧣 ${config.PREFIX}tabela
🧣 ${config.PREFIX}rankativo
🧣 ${config.PREFIX}rankinativos
🧣 ${config.PREFIX}atividades
🧣 ${config.PREFIX}moedas
🧣 ${config.PREFIX}esporte_noticias
🧣 ${config.PREFIX}celular (ex: Xiaomi)
🧣 ${config.PREFIX}tempo (cidade)`);

                case "menu_comandos":
                    return enviarMenuCategoria(sock, from, msg, "⚡ COMANDOS", `
🧣 ${config.PREFIX}gtts (idioma+texto)
🧣 ${config.PREFIX}artenome (nome na foto)
🧣 ${config.PREFIX}artenomegif (nome animado na foto)
🧣 ${config.PREFIX}meme (busca meme por descrição)
🧣 ${config.PREFIX}tomp3
🧣 ${config.PREFIX}gif / f / toimg
🧣 ${config.PREFIX}s / sticker / figurinha
🧣 ${config.PREFIX}sf (figurinha sem fundo)
🧣 ${config.PREFIX}attp texto (também attp2, attp3, attp4, attp5)
🧣 ${config.PREFIX}roubar
🧣 ${config.PREFIX}signo
🧣 ${config.PREFIX}casal
🧣 ${config.PREFIX}saldo
🧣 ${config.PREFIX}loja
🧣 ${config.PREFIX}duelo
🧣 ${config.PREFIX}roleta
🧣 ${config.PREFIX}play / musica
🧣 ${config.PREFIX}sortear
🧣 ${config.PREFIX}resgatar
🧣 ${config.PREFIX}mediafire
🧣 ${config.PREFIX}rename pacote | autor
🧣 ${config.PREFIX}take
🧣 ${config.PREFIX}videolento
🧣 ${config.PREFIX}videorapido
🧣 ${config.PREFIX}videoreverso
🧣 ${config.PREFIX}desfocar
🧣 ${config.PREFIX}espelho
🧣 ${config.PREFIX}pretobranco
🧣 ${config.PREFIX}negativo
🧣 ${config.PREFIX}realcar
🧣 ${config.PREFIX}sepia
🧣 ${config.PREFIX}girarfoto
🧣 ${config.PREFIX}preso`);

                case "menu_moderacao":
                    return enviarMenuCategoria(sock, from, msg, "🛡️ MODERAÇÃO AVANÇADA", `
🧣 ${config.PREFIX}warn @pessoa
🧣 ${config.PREFIX}unwarn @pessoa
🧣 ${config.PREFIX}autoban 1/0
🧣 ${config.PREFIX}mute @pessoa
🧣 ${config.PREFIX}unmute @pessoa
🧣 ${config.PREFIX}manutencao 1/0
🧣 ${config.PREFIX}backup
🧣 ${config.PREFIX}configaniversario <mensagem>
🧣 ${config.PREFIX}conquistas
🧣 ${config.PREFIX}botstatus
🧣 ${config.PREFIX}restart (dono)
🧣 ${config.PREFIX}broadcast <mensagem> (dono)
🧣 ${config.PREFIX}antiligar on/off (dono)
🧣 ${config.PREFIX}anotar titulo | texto
🧣 ${config.PREFIX}tirarnota titulo
🧣 ${config.PREFIX}blockcmd comando
🧣 ${config.PREFIX}unblockcmd comando
🧣 ${config.PREFIX}listablock
🧣 ${config.PREFIX}antimidia
🧣 ${config.PREFIX}antiimg on/off
🧣 ${config.PREFIX}antivideo on/off
🧣 ${config.PREFIX}antiaudio on/off
🧣 ${config.PREFIX}antisticker on/off
🧣 ${config.PREFIX}anticontato on/off
🧣 ${config.PREFIX}antipix on/off
🧣 ${config.PREFIX}antiproduto on/off
🧣 ${config.PREFIX}antievento on/off
🧣 ${config.PREFIX}programar texto / 10m
🧣 ${config.PREFIX}programadas
🧣 ${config.PREFIX}cancelarprog N
🧣 ${config.PREFIX}addgatilho palavra | resposta
🧣 ${config.PREFIX}gatilhos
🧣 ${config.PREFIX}delgatilho palavra`);

                default:
                    // cmd:* já preparou "body" acima. Não encerre aqui:
                    // deixe o roteador normal executar o comando selecionado.
                    if (String(idBotao).startsWith("cmd:")) break;
                    return;
            }
        }

        // ✅ COMANDOS
        if (body.startsWith(config.PREFIX)) {
            if (repeticao) return; // mesmo comando, mesma pessoa, já respondido há pouco

            const args = body.slice(config.PREFIX.length).trim().split(/ +/);
            const command = args.shift().toLowerCase();

            // 🛡️ ANTI-FLOOD: comando demais em pouco tempo → silêncio (avisa uma vez só)
            {
                const autorFlood = msg.key.participant || msg.key.participantAlt || from;
                const donoFlood = !!msg.key.fromMe || ehDono([autorFlood, msg.key.participantAlt, from], config.OWNER_NUMBER);
                if (!donoFlood) {
                    const estado = antiSpam.contarComando(from, autorFlood);
                    if (estado === "ignorar") return;
                    if (estado === "avisar") {
                        return sock.sendMessage(from, {
                            text: `⏳ @${String(autorFlood).split("@")[0]}, calma aí! Você mandou comando demais de uma vez. Vou te ignorar por uns segundos pra não virar spam. 😏`,
                            mentions: [autorFlood]
                        }, { quoted: msg });
                    }
                }
            }

            // 👀 REAÇÃO DE COMANDO — só quando a mensagem começa com o prefixo
            // (e tem um comando depois dele). Acontece ANTES de executar.
            // Mensagem comum, sem prefixo, nunca chega aqui e não recebe reação.
            const emojiReacaoCmd = config.REACAO_COMANDO === undefined ? "👀" : config.REACAO_COMANDO;
            if (command && emojiReacaoCmd) {
                // ⚡ sem await: a reação vai junto e o comando já começa (antes esperava o WhatsApp confirmar)
                Promise.resolve().then(() => sock.sendMessage(from, { react: { text: emojiReacaoCmd, key: msg.key } }))
                    .catch(e => console.error("⚠️ Falha ao reagir ao comando:", e?.message || e));
            }

            const comandosConhecidos = new Set([
                ...extrairComandosDoBot(),
                "menu", "menubotoes", "menudono", "menuadm", "menugold", "menumidias", "menubrinquedos",
                "configuração", "configuracao", "config", "configglobal", "statusbot"
            ]);

            if (!comandosConhecidos.has(command)) {
                const autorComando = msg.key.participant || msg.key.participantAlt || from;
                return sock.sendMessage(from, {
                    text: `❌ @${String(autorComando).split("@")[0]}, o comando *${config.PREFIX}${command}* não foi encontrado.\n\n📋 Use *${config.PREFIX}menu* para visualizar os comandos disponíveis.`,
                    mentions: [autorComando]
                }, { quoted: msg });
            }

            if (ehBrincadeira(command) && !brincadeirasAtivas()) {
                const autorBrincadeira = msg.key.participant || msg.key.participantAlt || from;
                return sock.sendMessage(from, {
                    text: `🎮 @${String(autorBrincadeira).split("@")[0]}\n\n🔴 As brincadeiras estão desativadas neste momento.\n\nUm administrador pode abrir *${config.PREFIX}menu* → *BRINCADEIRAS* → *🟢 LIGAR BRINCADEIRAS*.`,
                    mentions: [autorBrincadeira]
                }, { quoted: msg });
            }

            // 📜 LISTA DE COMANDOS
            // 💡 Digitou o comando errado? Sugere o parecido.
            try { if (await sugerirComandoParecido(sock, msg, command)) return; } catch {}

            // ⏳ Ampulheta: aparece antes de cada comando e some quando ele termina (igual ao ping)
            const SEM_AMPULHETA = new Set(["ping"]);
            const _ampulheta = (config.AMPULHETA_COMANDO !== false && !SEM_AMPULHETA.has(command))
                ? antiSpam.iniciarAmpulheta(sock, from, msg, command) : null;
            const _vigia = relatos.vigiarComando(sock, msg, command, args); // ⏱️ demorou demais → botão de relatório
            try { await (async () => {
            // ⛔ comando bloqueado nesse grupo pelos ADMs (.blockcmd) — ADM e dono passam
            if (await estaBloqueado(sock, msg, command).catch(() => false)) return;
            switch (command) {
                case "menu": case "menubotoes": {
                    // 🔊💬 áudio OU mensagem debochada antes do menu (revezando)
                    try { await enviarAudioDaPasta(sock, from, "menu", { quoted: msg, mentions: [msg.key.participant || msg.key.participantAlt || from] }); } catch {}
                    // 🎠 carrossel (depois que o dono escolhe o formato no $testecarrossel); senão, o menu de lista
                    try { if (await require("./src/menu-carrossel/menu-carrossel").enviarMenuCarrossel(sock, from, msg)) return; } catch (e) { console.error("⚠️ carrossel indisponível, vai o menu normal:", e?.message || e); }
                    return require("./src/menu-carrossel/menu-texto").enviarInicio(sock, from, msg);
                }
                case "matar":
                case "tapa":
                case "chute":
                case "beijar":
                case "abracar":
                    return interacao(sock, from, msg, command, args);
                // 🎭 BRINCADEIRAS NOVAS (com GIF automático — mesma API do tapa/matar)
                case "belezura":
                case "petometro":
                case "heterometro":
                case "bafo":
                case "radar":
                case "patriotometro":
                case "chifrometro":
                case "gadoalerta":
                case "qibaixo":
                case "tomate":
                case "cabaçometro":
                case "cabacometro":
                case "zumbido":
                case "comunometro":
                case "saldometro":
                case "chadscore":
                case "realidade":
                case "ovada":
                case "parasita":
                    return require("./src/brincadeiras-novas/brincadeiras-novas").brincadeiraNova(sock, from, msg, command);
                // 📥 DOWNLOADS NOVOS
                case "spotifyinfo": return require("./src/downloads-novos/downloads-novos").spotifyinfo(sock, msg, args);
                case "spotifybaixar": return require("./src/downloads-novos/downloads-novos").spotifybaixar(sock, msg, args);
                case "hospedar": return require("./src/downloads-novos/downloads-novos").hospedar(sock, msg, args);
                case "buscarimagem": return require("./src/downloads-novos/downloads-novos").buscarimagem(sock, msg, args);
                case "soundbaixar": return require("./src/downloads-novos/downloads-novos").soundbaixar(sock, msg, args);
                case "animebuscar": return require("./src/downloads-novos/downloads-novos").animebuscar(sock, msg, args);
                case "ping": return ping(sock, msg);
                case "configurar-bot": case "configurar": case "configuracao": case "configuração": case "config": case "configglobal": return configurarBot(sock, msg, args);
                case "ativar": return ativar(sock, msg, args);
                case "antinsfw": {
                    const remetenteAnti = msg.key.participant || msg.key.remoteJid;
                    const adminAnti = !isGroup || await isAdmin(sock, from, remetenteAnti).catch(() => false);
                    return sock.sendMessage(from, { text: gerenciarAntiNSFW(from, adminAnti) }, { quoted: msg });
                }
                case "meuid": case "me": return meuId(sock, msg);
                case "ligar": return sock.sendMessage(from, { text: `🟢 Já tô ligado! Pra desligar: *${config.PREFIX}desligar*` }, { quoted: msg });
                // 🏷️ ALUGUEL (só o dono)
                case "alugar": return require("./src/aluguel/aluguel").cmdAlugar(sock, msg, args);
                case "desalugar": case "cancelaraluguel": return require("./src/aluguel/aluguel").cmdDesalugar(sock, msg, args);
                case "aluguel": return require("./src/aluguel/aluguel").cmdAluguel(sock, msg);
                case "gruposalugados": case "gruposalugado": case "alugados": return require("./src/aluguel/aluguel").cmdGruposAlugados(sock, msg);
                case "modoaluguel": return require("./src/aluguel/aluguel").cmdModoAluguel(sock, msg, args);
                case "modonatal": case "natal": return require("./src/natal/natal").cmdModoNatal(sock, msg, args);
                case "antibriga": case "antiguerra": return require("./src/anti-briga/anti-briga").cmdAntiBriga(sock, msg, args);
                case "antibot": case "antibots": return require("./src/remove-bots/remove-bots").cmdAntiBot(sock, msg, args);
                case "listagrupos": case "todosgrupos": return require("./src/aluguel/aluguel").cmdListaGrupos(sock, msg);
                case "diasgrupo": return require("./src/aluguel/aluguel").cmdDiasGrupo(sock, msg, args);
                case "alugartodos": return require("./src/aluguel/aluguel").cmdAlugarTodos(sock, msg, args);
                case "desligar": {
                    const remetenteAtual = msg.key.participant || msg.key.remoteJid;
                    if (!ehDono([remetenteAtual, from], config.OWNER_NUMBER)) {
                        return sock.sendMessage(from, { text: "🚫 Só o dono do bot pode desligar ele." }, { quoted: msg });
                    }
                    desligar();
                    return sock.sendMessage(from, {
                        text: `🔴 *BOT DESLIGADO*\n\nNão vou responder mais nada até alguém me ligar de novo com *${config.PREFIX}ligar*.\n\n🤍 ${config.BOT_NAME}`
                    }, { quoted: msg });
                }
                case "ia": case "inteligencia": return sock.sendMessage(from, { text: gerenciarModoIA(from) }, { quoted: msg });
                case "x9": return sock.sendMessage(from, { text: gerenciarX9(from) }, { quoted: msg });
                case "viewonce": case "vo": return sock.sendMessage(from, { text: gerenciarViewOnce(from) }, { quoted: msg });
                case "bot": case "boot": case "nagatoro": return responderChamado(sock, msg, args.join(" ") || command, { semCooldown: true });
                case "musica-aleatoria": { const { menuMusicaAleatoria } = require("./src/musica/musica"); return menuMusicaAleatoria(sock, msg); }
                case "play": case "musica": return baixarMusica(sock, msg, args);
                case "dvcl-yt": return baixarMusica(sock, msg, ["mp3", ...(args || [])]);
                case "tiktok":
                    // 🎬 sem link = busca pelo nome e manda em carrossel; com link = baixa como sempre
                    if ((args || []).length && !/https?:\/\//i.test((args || []).join(" "))) return require("./src/tiktok-busca/tiktok-busca").buscarTikTok(sock, msg, args.join(" "));
                    return baixarMusica(sock, msg, ["mp4", ...(args || [])]);
                case "video": case "baixarvideo": case "instagram": case "kwai": return baixarMusica(sock, msg, ["mp4", ...(args || [])]);
                case "gtts": return gtts(sock, msg, args);
                case "voz": case "efeitovoz": case "masculino": case "feminino": case "crianca": case "bebe": case "idoso": case "gigante": case "esquilo": case "grave": case "demonio": case "caverna": case "banheiro": case "igreja": case "estadio": case "tunel": case "agua": case "megafone": case "walkie": case "telefone": case "eco": case "radio": case "alien": case "fantasma": case "bebado": case "8bit": case "distorcao": case "reverso": case "coral": case "dueto": case "robo": case "vaporwave": case "nightcore": case "rapido": case "lento": return voz(sock, msg, command, args);
                case "tomp3": return tomp3(sock, msg, args);
                case "s": case "sticker": case "figurinha": return criarFigurinha(sock, msg);
                case "sf": case "semfundo": case "sfundo": return require("./src/semfundo/semfundo").semFundo(sock, msg, args);
                case "attp": case "attp2": case "attp3": case "attp4": case "attp5": return require("./src/attp/attp")[command](sock, msg, args);
                case "addfigurinha": case "nagatoro-fig": return addfigurinha(sock, msg, args);
                case "gif": case "f": return converterParaGif(sock, msg, "gif");
                case "toimg": return converterParaGif(sock, msg, "imagem");
                case "efeitos": return efeitos(sock, msg, args);
                case "logos": return logos(sock, msg, args);
                case "registrar": return registrar(sock, msg, args);
                case "delregistro": return delregistro(sock, msg, args);
                case "perfil": return perfil(sock, msg, args);
                case "inforegistrar": return inforegistrar(sock, msg);
                case "infoperfil": return infoperfil(sock, msg);
                case "saldo": return saldo(sock, msg);
                case "moedas": return moedas(sock, msg);
                case "gold": case "checkin": case "daily": case "trabalhar": case "checkinauto": case "checkin-auto": return cmdEconomia(sock, msg, command, args);
                case "roubar": return (msg.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]) ? cmdEconomia(sock, msg, command, args) : roubar(sock, msg, args);
                case "transferir": case "depositar": case "sacar": case "extrato": return cmdBanco(sock, msg, command, args);
                case "inventario": return cmdInventario(sock, msg);
                case "bonus": case "premio": return cmdBonus(sock, msg, command);
                case "xp": case "nivel": return cmdXpNivel(sock, msg, command);
                case "loja": return loja(sock, msg, args);
                case "duelo": return duelo(sock, msg, args);
                case "resgatar": case "token": return resgatar(sock, msg, args);
                case "gastar": return gastar(sock, msg, args);
                case "casal": return formarCasal(sock, msg);
                case "amizade": case "compatibilidade": case "dupla": case "familia": case "familias": case "casamento": case "meucasal": case "divorcio": return cmdSocial(sock, msg, command, args);
                case "topgold": case "topxp": return cmdRank(sock, msg, command);
                case "topamizade": case "topcasais": return cmdTopSocial(sock, msg, command);
                case "enquete": case "esquete": case "poll": return enquete(sock, msg, command, args);
                case "mute": case "unmute": return cmdMute(sock, msg, command);
                case "presente": case "presentes": return command === "presentes" ? cmdInventario(sock, msg) : cmdPresentes(sock, msg, args);
                case "missoes": case "missao": return cmdMissoes(sock, msg, command);
                case "warn": case "unwarn": return cmdPunição(sock, msg, command, args);
                case "autoban": return cmdAutoban(sock, msg, args);
                case "configaniversario": return cmdConfigAvancada(sock, msg, ["aniversario", ...args]);
                case "configaniversario-reset": return cmdConfigAvancada(sock, msg, ["aniversario-reset"]);
                case "backup": return cmdBackup(sock, msg);
                case "conquistas": return cmdConquistas(sock, msg);
                case "botstatus": case "statusbot": return cmdBotStatus(sock, msg);
                case "broadcast": case "bc": case "transmitir": return cmdBroadcast(sock, msg, args);
                case "restart": { const uid=msg.key.participant || msg.key.participantAlt || from; if(!msg.key.fromMe && !ehDono([uid, msg.key.participantAlt, from], config.OWNER_NUMBER)) return sock.sendMessage(from,{text:"🚫 Apenas o dono pode reiniciar o bot."},{quoted:msg}); await sock.sendMessage(from,{text:`🔄 Reiniciando ${config.BOT_NAME}...`},{quoted:msg}); setTimeout(()=>{ try { sock.ws?.close(); } catch { try { process.kill(process.pid, "SIGTERM"); } catch {} } },1000); return; }
                case "manutencao": case "modo": return cmdMaintenance(sock, msg, args);
                case "historico": return cmdHistorico(sock, msg);
                case "mediafire": case "media-fire": return cmdMediaFire(sock, msg, args);
                // (familias já é tratado lá em cima, no cmdSocial)
                case "sortear": return sortear(sock, msg, args);
                case "roleta": await roleta(sock, msg, args); return;
                case "rank": return rank(sock, msg, args);
                case "rankjornal": return rank(sock, msg, ["jornal"]);
                case "pixel": case "avatar": return require("./src/avatar-pixel/avatar-pixel").comandoPixel(sock, msg, args);
                case "gerarimagem": case "imagemia": case "criarimagem": return require("./src/gerar-imagem/gerar-imagem").gerarImagem(sock, msg, args);
                case "signos": case "horoscopo": case "horóscopo": return Cassi.todos(sock, from, msg);
                case "signo":
                    if (!args.length) return sock.sendMessage(from, { text: `✨ *ERRO:* Ex: ${config.PREFIX}signo Áries\n🔮 Todos os signos: ${config.PREFIX}signos` }, { quoted: msg });
                    return Cassi.getHoroscope(sock, from, msg, args.join(" "));
                case "marcar": case "hidetag": case "citar": case "cita": return grupoHandler(sock, msg, command, args);
                case "level": case "reacao": case "reação": return ativacoes(sock, msg, command, args);
                case "regras": case "grupo": case "convite": case "saidas": case "jornal": return grupoHandler(sock, msg, command, args);
                case "promover": case "rebaixar": return grupoHandler(sock, msg, command, args);
                case "antilink": return grupoHandler(sock, msg, command, args);
                case "antinota": return grupoHandler(sock, msg, command, args);
                case "antiloc": case "antilocalizacao": case "antilocalização": return grupoHandler(sock, msg, "antiloc", args);
                case "antidoc": case "antidocumento": return grupoHandler(sock, msg, "antidoc", args);
                case "fixar": return fixar(sock, msg, args);
                case "testebotoes": return testebotoes(sock, msg);
                case "testecarrossel": try { return await require("./src/menu-carrossel/menu-carrossel").cmdTesteCarrossel(sock, msg, args); } catch (e) { return sock.sendMessage(from, { text: `❌ Teste do carrossel falhou: ${e?.message || e}\nO menu normal continua funcionando.` }, { quoted: msg }); }
                case "antinudes": return grupoHandler(sock, msg, command, args);
                // 🛡️ NOVOS SISTEMAS DE SEGURANÇA (comandos curtos)
                case "antip": return cmdAntip(sock, msg, args);
                case "antib": return cmdAntib(sock, msg, args);
                case "antir": return cmdAntir(sock, msg, args);
                case "antig": return cmdAntig(sock, msg, args);
                case "antifake": { if (!(await exigirAdmin(sock, msg, from))) return; return antifake(sock, msg, args); }
                case "ban": case "kick": return grupoHandler(sock, msg, command, args);
                case "abrir": case "fechar": return grupoHandler(sock, msg, command, args);
                case "horario": case "horarios": case "agenda": {
                    const autorH = msg.key.participant || msg.key.participantAlt || from;
                    const admH = !!msg.key.fromMe || (isGroup && await isAdmin(sock, from, autorH).catch(() => false));
                    return require("./src/horario-grupo/horario-grupo").cmdHorario(sock, msg, "horario", args, { userAdmin: admH });
                }
                case "aviso": { if (!(await exigirAdmin(sock, msg, from))) return; return aviso(sock, msg, args); }
                case "bemvindo": case "sair": case "saudacao": case "antiamor": case "aceitar": case "mencao": case "cagueta": return grupoHandler(sock, msg, command, args);
                case "limpar": return limpar(sock, msg);
                case "membros": {
                    if (!isGroup) return sock.sendMessage(from, { text: "👥 Esse comando só funciona em grupos." }, { quoted: msg });
                    try {
                        const meta = await sock.groupMetadata(from);
                        const participantes = meta?.participants || [];
                        const mencoes = participantes.map(p => p.id).filter(Boolean);
                        const linhas = participantes.map((p, i) => {
                            const jid = p.id || p.lid || '';
                            const numero = String(jid).split('@')[0];
                            const cargo = p.admin ? (p.admin === 'superadmin' ? ' 👑' : ' 🛡️') : '';
                            return `${i + 1}. @${numero}${cargo}`;
                        });
                        return sock.sendMessage(from, {
                            text: `👥 *MEMBROS DO GRUPO*\n\n🏷️ *${meta.subject || 'Grupo'}*\n📊 Total: *${participantes.length}* membros\n🛡️ Administradores: *${participantes.filter(p => !!p.admin).length}*\n\n${linhas.join('\n') || 'Nenhum membro encontrado.'}`,
                            mentions: mencoes
                        }, { quoted: msg });
                    } catch (e) {
                        console.error('Erro membros:', e);
                        return sock.sendMessage(from, { text: "❌ Não consegui consultar os membros agora." }, { quoted: msg });
                    }
                }
                case "adms": case "admins": return grupoHandler(sock, msg, "admins", args);
                case "antispam": case "antiflood": case "somenteadm": case "statusadm": return grupoHandler(sock, msg, command, args);
                case "advertidos": return advertidos(sock, msg);
                case "mutados": return mutados(sock, msg);
                case "infoadv": return infoadv(sock, msg);
                case "infomute": return infomute(sock, msg);
                // 📋 TODOS os menus saem do menu-texto.js (mesmo formato com ou sem prefixo)
                case "menudono": return require("./src/menu-carrossel/menu-texto").enviarMenuTexto(sock, from, msg, "DONO");
                case "menuadm": return require("./src/menu-carrossel/menu-texto").enviarMenuTexto(sock, from, msg, "ADM");
                case "meme": return meme(sock, msg, args);
                case "artenome": return artenome(sock, msg, args);
                case "artenomegif": return artenomegif(sock, msg, args);
                case "menugold": return require("./src/menu-carrossel/menu-texto").enviarMenuTexto(sock, from, msg, "GOLD");
                case "menumidias": return require("./src/menu-carrossel/menu-texto").enviarMenuTexto(sock, from, msg, "MIDIAS");
                // 📋 menus novos (mesmo formato de todos)
                case "menumembros": return require("./src/menu-carrossel/menu-texto").enviarMenuTexto(sock, from, msg, "MEMBROS");
                case "menuvoz": return require("./src/menu-carrossel/menu-texto").enviarMenuTexto(sock, from, msg, "VOZ");
                case "menubrincadeiras": return require("./src/menu-carrossel/menu-texto").enviarMenuTexto(sock, from, msg, "ZOEIRA");
                case "menucompleto": return require("./src/menu-carrossel/menu-texto").enviarMenuTexto(sock, from, msg, "PRINCIPAL");
                case "brincadeiras": case "menubrinquedos": {
                    // 🎮 .brincadeiras on/off → ADM/dono liga ou desliga (sem botão)
                    const chaveBr = String(args[0] || "").toLowerCase();
                    if (["on", "off", "1", "0", "ligar", "desligar"].includes(chaveBr)) {
                        const autorBr = msg.key.participant || msg.key.participantAlt || from;
                        const admBr = isGroup && await isAdmin(sock, from, autorBr).catch(() => false);
                        if (!(msg.key.fromMe || admBr || ehDono([autorBr, msg.key.participantAlt].filter(Boolean), config.OWNER_NUMBER))) {
                            return sock.sendMessage(from, { text: `❌ @${String(autorBr).split("@")[0]}, só ADM ou o dono liga/desliga as brincadeiras.`, mentions: [autorBr] }, { quoted: msg });
                        }
                        const ativaBr = ["on", "1", "ligar"].includes(chaveBr);
                        alterarBrincadeiras(ativaBr);
                        return sock.sendMessage(from, {
                            text: ativaBr
                              ? `🟢 *BRINCADEIRAS ATIVADAS!*\n\n🎮 Os comandos de brincadeira e os jogos estão liberados.`
                              : `🔴 *BRINCADEIRAS DESATIVADAS!*\n\n🎮 Brincadeiras e jogos bloqueados até ligar de novo.`
                        }, { quoted: msg });
                    }
                    return require("./src/menu-carrossel/menu-texto").enviarMenuTexto(sock, from, msg, "ZOEIRA");
                }
                // 🕹️ MENU DE JOGOS e NAGATORO STRIKE (em breve, com contagem regressiva)
                case "jogos": case "menujogos": case "games": case "menugames": return require("./src/menu-carrossel/menu-texto").enviarMenuTexto(sock, from, msg, "JOGOS");
                // 🔮 NAGATORO ESPAÇO CRUSH (o .strike antigo agora abre o Espaço Crush)
                case "crush": case "espacocrush": case "espaçocrush": case "nagatorocrush": case "strike": case "nagatorostrike": return require("./src/espaco-crush/espaco-crush").crush(sock, msg, args);
                case "rankcrush": case "rankingcrush": case "topcrush": return require("./src/espaco-crush/espaco-crush").rankCrush(sock, msg);
                case "crushlink": return require("./src/espaco-crush/espaco-crush").crushLink(sock, msg, args);
                case "aceitarcrush": return require("./src/espaco-crush/espaco-crush").processarBotao(sock, msg, "crush_aceitar:" + (args[0] || ""));
                case "forca": return forca(sock, from, msg, args);
                case "adivinha": return adivinha(sock, from, msg, args);
                case "quiz": return quiz(sock, from, msg, args);
                case "jogodavelha": case "velha": case "ttt": return jogodavelha(sock, msg, args);
                case "aleatory": case "escolher": return aleatory(sock, msg, args);
                case "infobot": return infobot(sock, msg);
                case "bug": return relatos.cmdRelato(sock, msg, "bug", args);
                case "sugestao": case "sugestão": return relatos.cmdRelato(sock, msg, "sugestao", args);
                case "avalie": case "avaliar": return relatos.cmdRelato(sock, msg, "avalie", args);
                case "reagir": return reagir(sock, msg, args);
                case "tempo": { const temAlvo = !!(msg.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0] || msg.message?.extendedTextMessage?.contextInfo?.participant); return temAlvo ? tempoGrupo(sock, msg) : tempo(sock, msg, args); }
                case "celular": return celular(sock, msg, args);
                case "resumo": return resumo(sock, msg);
                case "top10": return topAtivos(sock, msg);
                case "rankativo": return topAtivos(sock, msg);
                case "relatorio": case "relatório": case "relatoriododia": case "relatóriododia": return require("./src/relatorio-fechamento/relatorio-fechamento").cmdRelatorioAgora(sock, msg);
                case "relatoriodiario": return toggleRelatorio(sock, msg);
                case "dvcl-antipalavrao": return comandosAdmin(sock, msg, "antipalavrao", args);
                case "antipalavrao": case "dvcl-auto": case "dvcl1": case "dvcl0": case "lista": case "listra": case "blacklist": case "dvcl-lista": case "tirarlista": case "removerlista": case "delblacklist": case "add": case "nagatoro-add": case "modulos": case "limparbot": case "logban": case "historico-ban": return comandosAdmin(sock, msg, command, args);
                case "atividades": case "atividade": case "calc": case "calculadora": case "base64": case "md5": case "hashmd5": case "spoiler": case "encurtar": case "encurtador": case "encurtarlink": case "wiki": case "traduzir": case "tradutor": case "qrcode": case "qr": case "qr-code": case "dvcl-prt": case "dvcl-ptr": case "pinterest": case "caca": case "caça": return comandosUtil(sock, msg, command, args);
                case "tang": case "cutucar": return cutucar(sock, msg, args);
                case "esporte_noticias": return esporte_noticias(sock, msg);
                case "noticias": case "noticia": case "news": case "jornalismo": return require("./src/noticias/noticias").cmdNoticias(sock, msg, args);
                case "plantao": case "plantão": return require("./src/noticias/noticias").cmdPlantao(sock, msg, args);
                case "tabela": return tabela(sock, msg);
                case "rankinativos": case "inativos": return rankinativos(sock, msg);
                case "letra": return letra(sock, msg, args);
                case "simi": case "oraculo": return simi(sock, msg, args);
                case "info": return grupoHandler(sock, msg, "info", args);
                // 💤 AFK
                case "afk": return afk.cmdAfk(sock, msg, args);
                case "voltei": return afk.cmdVoltei(sock, msg);
                // 📮 CONSULTAS (CEP e DDD)
                case "cep": return cmdCep(sock, msg, args);
                case "ddd": return cmdDdd(sock, msg, args);
                // 🎲 JOGOS RÁPIDOS
                case "ppt": return cmdPpt(sock, msg, args);
                case "cassino": return cmdCassino(sock, msg);
                case "chance": return cmdChance(sock, msg, args);
                case "sorteionumero": return cmdSorteioNumero(sock, msg, args);
                case "rolardado": return cmdRolarDado(sock, msg, args);
                // ☄️ COMETA (jogo de cartas — o resto é tudo por botão)
                case "cometa": return cometa.cmdAbrir(sock, msg);
                case "regrascometa": return cometa.cmdRegras(sock, msg);
                case "topcometa": return cometa.cmdTop(sock, msg);
                // 🎣 PESCARIA
                case "pescaria": return pescaria.cmdPescaria(sock, msg);
                case "meuaquario": return pescaria.cmdAquario(sock, msg);
                case "venderpeixes": return pescaria.cmdVender(sock, msg);
                case "toppescadores": return pescaria.cmdTop(sock, msg);
                // ⏰ MENSAGEM PROGRAMADA (ADM)
                case "programar": return cmdProgramar(sock, msg, args);
                case "programadas": return cmdProgramadas(sock, msg);
                case "cancelarprog": return cmdCancelarProg(sock, msg, args);
                // 💬 GATILHOS (ADM)
                case "addgatilho": return gatilhos.cmdAdd(sock, msg, args);
                case "gatilhos": return gatilhos.cmdLista(sock, msg);
                case "delgatilho": return gatilhos.cmdDel(sock, msg, args);
                // 🖼️ FILTROS DE FOTO
                case "desfocar": case "espelho": case "pretobranco": case "negativo": case "realcar": case "sepia": case "girarfoto": case "preso": return cmdFiltro(sock, msg, command);
                // 📝 ANOTAÇÕES DO GRUPO
                case "anotar": return cmdAnotar(sock, msg, args);
                case "notas": return cmdNotas(sock, msg);
                case "nota": return cmdNota(sock, msg, args);
                case "tirarnota": return cmdTirarNota(sock, msg, args);
                // ⛔ BLOQUEAR COMANDO NO GRUPO
                case "blockcmd": return cmdBlock(sock, msg, args, false);
                case "unblockcmd": return cmdBlock(sock, msg, args, true);
                case "listablock": return cmdListaBlock(sock, msg);
                // 📵 ANTI-LIGAÇÃO (dono)
                case "antiligar": return cmdAntiLigar(sock, msg, args);
                // 🚫 ANTI-MÍDIA POR TIPO (ADM)
                case "antimidia": case "antiimg": case "antivideo": case "antiaudio": case "antisticker": case "anticontato": case "antipix": case "antiproduto": case "antievento": return antiMidia.cmdAntiMidia(sock, msg, command, args);
                // 🎴 FIGURINHA RENOMEADA
                case "rename": case "take": return cmdRename(sock, msg, command, args);
                // 🎬 EFEITOS DE VÍDEO
                case "videolento": case "videorapido": case "videoreverso": return cmdVideoEfeito(sock, msg, command);
                // 📖 VERSÍCULO E FRASE
                case "versiculo": case "biblia": return cmdVersiculo(sock, msg);
                case "frase": case "motivacao": return cmdFrase(sock, msg);
                // ✨ NICK ESTILIZADO
                case "nick": return cmdNick(sock, msg, args);
                // 📢 ID DO CANAL (dono)
                case "idcanal": return require("./src/canal/canal").cmdIdCanal(sock, msg, args);
                case "dono": case "criador": return require("./src/dono/dono").responderDono(sock, from, msg);
            }
            })(); } finally { _vigia.fim(); if (_ampulheta) await _ampulheta.finalizar(); }

            return;
        }

        // 🔑 PALAVRA "PREFIXO" — sempre responde, não importa como a pessoa escreveu
        // (maiúscula, minúscula, com ou sem acento), avisando qual o prefixo do bot
        if (!repeticao && normalizarTexto(body).includes("prefixo")) {
            if (!antiSpam.podeResponderPrefixo(from, msg.key.participant || msg.key.participantAlt || from)) return;
            await antiSpam.reagir(sock, msg);
            await sock.sendMessage(from, {
                text: `❀────────────────────❀\n   🔑 PREFIXO DO BOT\n❀────────────────────❀\n\nMeu prefixo atual é: *${config.PREFIX}*\nExemplo de uso: *${config.PREFIX}menu*\n\n❀────────────────────❀\n🤖 ${config.BOT_NAME}\n❀────────────────────❀`
            }, { quoted: msg });
            return;
        }

        // 🛡️ ANTI-BRIGA: só observa (não trava nada). Liga/desliga com $antibriga 1/0
        if (isGroup && !repeticao) { try { require("./src/anti-briga/anti-briga").observar(sock, msg, from); } catch (e) { console.error("anti-briga:", e?.message || e); } }

        // ✅ INTELIGÊNCIA ARTIFICIAL (respostas naturais, sem palavra-chave)
        const botId = sock.user?.id || "0@c.us";
        if (!repeticao) {
            const iaRespondeu = await processarIA(sock, msg, from, botId);
            if (iaRespondeu) return;
        }

        // 🎴 FIGURINHAS SALVAS
        const pastaStickers = path.join(__dirname, "src/midias/stickers");
        if (!repeticao && fs.existsSync(pastaStickers)) {
            for (const arquivo of fs.readdirSync(pastaStickers)) {
                const nome = arquivo.split(".")[0].toLowerCase().trim();
                if (nome && lowerBody === nome) {
                    const buffer = fs.readFileSync(path.join(pastaStickers, arquivo));
                    return sock.sendMessage(from, { sticker: buffer }, { quoted: msg });
                }
            }
        }

        // 👥 REGRAS E XP
        if (isGroup) {
            try { await verificarAntis(sock, msg); await processLevel(sock, msg); } catch {}
        }

        // 🎴 FIGURINHA AUTOMÁTICA NO GRUPO — já é tratada lá em cima, perto do
        // início (bloco "FIGURINHA AUTOMÁTICA", que chama processarFigurinhaAutomatica).
        // Esse bloco daqui foi removido porque convertia a mídia em figurinha
        // sempre, ignorando o interruptor .dvcl1/.dvcl0 do grupo.
      } catch (erroComando) {
        // Um comando com bug só falha (com log no console), sem reiniciar o bot
        // e sem transformar o erro em bloqueio temporário do remetente.
        // 🧾 relatório em português: no console E no WhatsApp (pra pessoa saber o que houve)
        let ondeErro = "processando mensagem";
        try {
            const t = String(msg?.message?.conversation || msg?.message?.extendedTextMessage?.text || msg?.message?.imageMessage?.caption || msg?.message?.videoMessage?.caption || "").trim();
            if (t.startsWith(config.PREFIX)) ondeErro = `comando ${config.PREFIX}${t.slice(config.PREFIX.length).trim().split(/\s+/)[0].toLowerCase()}`;
        } catch {}
        RelErros.relatar(`${ondeErro}${from ? ` · ${from.endsWith("@g.us") ? "grupo" : "PV"} ${from.split("@")[0]}` : ""}`, erroComando);
        if (ondeErro.startsWith("comando")) RelErros.avisarNoChat(sock, from, msg, ondeErro, erroComando);
      }
    };
    // 📨 O WhatsApp às vezes entrega VÁRIAS mensagens de uma vez (grupo movimentado,
    // depois de reconectar). Antes só a 1ª era lida e os outros comandos sumiam.
    // Agora cada mensagem é tratada, sem uma travar a outra.
    sock.ev.on("messages.upsert", (ev) => {
        const lista = Array.isArray(ev?.messages) ? ev.messages : [];
        for (const m of lista) {
            tratarMensagem({ ...ev, messages: [m] }).catch(e => RelErros.relatar("processando mensagem", e));
        }
    });
}

// 🚀 INICIA TUDO!
iniciarSistema();
