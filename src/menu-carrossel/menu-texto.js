/* =================================================
   📜 NAGATORO — TODOS OS MENUS (um formato só pro bot inteiro)
   📁 Arquivo: menu-texto.js

   Todos os menus saem DAQUI, com a mesma cara:
   • $menu → carrossel de 2 cards (MENU + ZOAÇÃO). ABRIR MENU → INÍCIO
   • INÍCIO → cabeçalho (bot, dono, prefixo, grupo, membros, quem pediu,
     cargo, comandos) + lista dos menus, com o botão ESCOLHER MENU
   • $menumembros · $menumidias · $menuvoz · $menubrincadeiras · $menujogos
     $menugold · $menuadm · $menudono · $menucompleto → o mesmo cabeçalho
     + as seções com cada comando explicado
   • ADM  → só administrador do grupo · DONO → só o dono do bot
   • Com ou sem prefixo, é o MESMO menu.
================================================= */

const config = require("../../config");

// ✍️ [o que mandar junto, o que faz]
const D = {
    // 🎶 música e vídeo
    play: ["nome", "Baixa música ou vídeo"], video: ["nome", "Baixa o vídeo direto"],
    "musica-aleatoria": ["", "Eu escolho a música"], "dvcl-yt": ["nome ou link", "Áudio do YouTube em MP3"],
    letra: ["nome", "Mostra a letra da música"], tomp3: ["responde vídeo", "Tira o áudio do vídeo"],
    tiktok: ["link", "TikTok sem marca d'água"], instagram: ["link", "Reels, foto e vídeo"],
    kwai: ["link", "Vídeo do Kwai"], pinterest: ["link ou nome", "Foto e vídeo do Pinterest"], mediafire: ["link", "Baixa arquivo do MediaFire"],
    spotifyinfo: ["nome ou link", "Informações de uma música"], spotifybaixar: ["link ou nome", "Baixa música do Spotify"],
    soundbaixar: ["link ou nome", "Baixa do SoundCloud"], buscarimagem: ["assunto", "Pesquisa e envia imagens"],
    animebuscar: ["nome", "Pesquisa anime (nota e sinopse)"], hospedar: ["responde arquivo", "Hospeda e gera o link"],
    // 🖼️ figurinhas e arte
    s: ["responde foto/vídeo", "Vira figurinha"], sf: ["responde foto", "Figurinha sem fundo"], toimg: ["responde figurinha", "Figurinha vira imagem"],
    gif: ["responde figurinha", "Figurinha animada vira GIF"], attp: ["texto", "Texto piscando colorido"], attp2: ["texto", "Texto arco-íris"],
    attp3: ["texto", "Texto neon pulsante"], attp4: ["texto", "Texto digitando"], attp5: ["texto", "Texto em onda"],
    addfigurinha: ["nome", "Salva figurinha c/ nome"], gerarimagem: ["descrição", "A IA desenha pra você"],
    logos: ["texto", "Cria um logo com seu nome"], artenome: ["nome", "Seu nome em arte"], artenomegif: ["nome", "Seu nome em arte animada"],
    efeitos: ["responde foto", "Efeitos na foto"], meme: ["assunto", "Manda um meme"],
    // 🎙️ voz
    gtts: ["texto", "Texto vira áudio"], voz: ["texto", "Texto vira voz escolhida"],
    // 🛠️ ferramentas
    calc: ["conta", "Calculadora · ex.: 5*3+2"], traduzir: ["idioma texto", "Tradutor · ex.: en bom dia"], wiki: ["assunto", "Resumo da Wikipédia"],
    tempo: ["cidade", "Clima agora e previsão"], noticias: ["assunto", "Plantão de notícias"], esporte_noticias: ["", "Notícias de esporte"],
    celular: ["modelo", "Ficha técnica do celular"], encurtar: ["link", "Encurta um link"], qrcode: ["texto ou link", "Gera um QR Code"],
    base64: ["texto", "Codifica/decodifica Base64"], md5: ["texto", "Gera o hash MD5"], spoiler: ["texto", "Esconde o texto em spoiler"],
    meuid: ["", "Mostra seu ID e o do grupo"], info: ["", "Informações do grupo"], reagir: ["emoji", "Reage na mensagem marcada"], ping: ["", "Velocidade da Nagatoro"],
    // 👤 perfil e ranking
    perfil: ["@pessoa", "Card do seu perfil"], registrar: ["nome/idade", "Faz seu registro"], delregistro: ["", "Apaga seu registro"],
    inforegistrar: ["", "Como funciona o registro"], infoperfil: ["", "O que aparece no perfil"], conquistas: ["", "Suas conquistas"],
    rank: ["", "Ranking de quem mais fala"], top10: ["", "Top 10 do grupo"], rankativo: ["", "Os mais ativos"], rankinativos: ["", "Quem só observa"],
    tabela: ["", "Tabela de pontos do grupo"], atividades: ["", "Sua atividade no grupo"], resumo: ["", "Resumo do grupo"],
    historico: ["", "Histórico do grupo"], membros: ["", "Lista de membros"], botstatus: ["", "Status da Nagatoro"], infobot: ["", "Informações do bot"],
    // 💰 economia
    gold: ["", "Seu ouro"], saldo: ["", "Seu saldo"], moedas: ["", "Suas moedas"], daily: ["", "Prêmio diário"], checkin: ["", "Check-in do dia"],
    checkinauto: ["", "Check-in automático"], caca: ["", "Sai pra caçar e ganhar"], trabalhar: ["", "Trabalha e ganha ouro"],
    roubar: ["@pessoa", "Tenta roubar alguém"], transferir: ["@pessoa valor", "Manda ouro pra alguém"], depositar: ["valor", "Guarda no banco"],
    sacar: ["valor", "Tira do banco"], extrato: ["", "Seu extrato"], inventario: ["", "Seus itens"], loja: ["", "Loja de itens"],
    gastar: ["", "Ostenta e gasta tudo"], bonus: ["", "Pega o bônus"], premio: ["", "Pega o prêmio"], resgatar: ["código", "Resgata um código"],
    token: ["código", "Resgata um token"], presente: ["@pessoa", "Dá um presente"], presentes: ["", "Presentes que você ganhou"],
    missoes: ["", "Missões do dia"], missao: ["", "Sua missão atual"], xp: ["", "Seu XP"], nivel: ["", "Seu nível"],
    duelo: ["@pessoa valor", "Duelo valendo ouro"], topgold: ["", "Os mais ricos"], topxp: ["", "Os de maior XP"],
    // 💞 social
    amizade: ["@pessoa", "Nível da amizade"], compatibilidade: ["@pessoa", "Compatibilidade de vocês"], dupla: ["", "Sorteia uma dupla"],
    casal: ["", "Sorteia um casal do grupo"], casamento: ["@pessoa", "Pede em casamento"], meucasal: ["", "Seu casal"], divorcio: ["", "Pede o divórcio"],
    familia: ["@pessoa", "Adota na família"], familias: ["", "Famílias do grupo"], topcasais: ["", "Ranking de casais"], topamizade: ["", "Ranking de amizades"],
    // 🕹️ jogos
    crush: ["", "Gemas no espaço"], rankcrush: ["", "Ranking do Espaço Crush"], jogodavelha: ["@pessoa", "Jogo da velha"],
    forca: ["", "Jogo da forca"], quiz: ["", "Quiz de perguntas"], adivinha: ["", "Adivinhe a palavra"], roleta: ["", "Roleta da sorte"],
    // 🎮 brincadeiras
    brincadeiras: ["on/off", "Menu · ADM liga/desliga"], pixel: ["@pessoa", "Boneco pixel de alguém"], cutucar: ["@pessoa", "Cutuca alguém"],
    aleatory: ["opções", "Escolhe entre opções"], sortear: ["", "Sorteia alguém do grupo"], signo: ["signo", "Horóscopo do signo"],
    signos: ["", "Horóscopo dos 12 signos"], simi: ["texto", "Conversa com a Simi"], enquete: ["pergunta | opções", "Cria uma enquete"],
    tapa: ["@pessoa", "Dá um tapa"], matar: ["@pessoa", "Elimina (de brincadeira)"], beijar: ["@pessoa", "Dá um beijo"],
    abracar: ["@pessoa", "Dá um abraço"], chute: ["@pessoa", "Dá um chute"],
    belezura: ["[@pessoa]", "Nível de beleza (GIF)"], petometro: ["[@pessoa]", "% de petismo, de zoeira (GIF)"],
    heterometro: ["[@pessoa]", "% fictícia de hétero (GIF)"], bafo: ["[@pessoa]", "Nível de bafo (GIF)"],
    radar: ["", "Radar de solteiros do grupo (GIF)"], patriotometro: ["[@pessoa]", "Nível de patriotismo (GIF)"],
    chifrometro: ["[@pessoa]", "Nível de chifre (GIF)"], gadoalerta: ["[@pessoa]", "Nível de gado (GIF)"],
    qibaixo: ["[@pessoa]", "QI de zoeira (GIF)"], tomate: ["@pessoa", "Tomatada em alguém (GIF)"],
    "cabaçometro": ["[@pessoa]", "Nível de cabaço (GIF)"], zumbido: ["[@pessoa]", "Muriçoca no ouvido (GIF)"],
    comunometro: ["[@pessoa]", "% de comunismo, de zoeira (GIF)"], saldometro: ["[@pessoa]", "Nível de pobreza, humor (GIF)"],
    chadscore: ["[@pessoa]", "Nível de Gigachad (GIF)"], realidade: ["[@pessoa]", "Realidade x sonhos (GIF)"],
    ovada: ["@pessoa", "Ovada em alguém (GIF)"], parasita: ["[@pessoa]", "Nível de parasita (GIF)"],
    // 💬 fale com a gente
    dono: ["", "Contato do meu criador"], bot: ["", "Chama a Nagatoro"], avalie: ["nota", "Avalia o bot"], sugestao: ["texto", "Manda uma sugestão"], bug: ["texto", "Avisa de um erro"],
    // 🛡️ admin
    ban: ["@pessoa", "Remove do grupo"], kick: ["@pessoa", "Remove do grupo"], add: ["número", "Adiciona no grupo"],
    promover: ["@pessoa", "Dá ADM"], rebaixar: ["@pessoa", "Tira o ADM"], mute: ["@pessoa tempo", "Silencia alguém"], unmute: ["@pessoa", "Tira o silêncio"],
    warn: ["@pessoa", "Dá advertência"], unwarn: ["@pessoa", "Tira advertência"], advertidos: ["", "Lista de advertidos"], mutados: ["", "Lista de mutados"],
    infoadv: ["", "Como funciona a advertência"], infomute: ["", "Como funciona o mute"], marcar: ["texto", "Marca todo mundo"], hidetag: ["texto", "Marca todos escondido"],
    citar: ["texto", "Marca todos citando"], aviso: ["texto", "Aviso oficial no grupo"], fixar: ["responde msg", "Fixa a mensagem"],
    abrir: ["ou 06:00", "Abre o grupo (ou todo dia)"], fechar: ["ou 00:00", "Fecha o grupo (ou todo dia)"], horario: ["", "Abrir/fechar no horário"],
    somenteadm: ["", "Só ADM mexe nos dados"], statusadm: ["", "Status das proteções"], regras: ["", "Regras do grupo"], grupo: ["", "Configurações do grupo"],
    convite: ["", "Link de convite"], adms: ["", "Chama os ADMs"], limpar: ["responde msg", "Apaga a mensagem"],
    // 🛡️ segurança
    antilink: ["on/off", "Apaga link de grupo"], antinota: ["on/off", "Bloqueia nota/status"], antiloc: ["on/off", "Bloqueia localização"],
    antidoc: ["on/off", "Bloqueia documento"], antinudes: ["on/off", "Bloqueia nudes"], antinsfw: ["on/off", "Anti-pornografia"],
    antifake: ["on/off", "Bloqueia número de fora"], antipalavrao: ["on/off", "Apaga palavrão"], antispam: ["on/off", "Anti-spam"],
    antiflood: ["on/off", "Anti-flood"], antip: ["on/off", "Anti-pornografia avançado"], antib: ["on/off", "Anti-trava"],
    antir: ["on/off", "Anti-repetição"], antig: ["on/off", "Anti mensagem em massa"], autoban: ["on/off", "Remove a lista negra"],
    lista: ["@pessoa", "Põe na lista negra"], tirarlista: ["@pessoa", "Tira da lista negra"], logban: ["", "Histórico de banidos"], mencao: ["on/off", "Anti-marcação em massa"],
    // 🛡️ automáticos
    bemvindo: ["on/off", "Boas-vindas com card"], sair: ["on/off", "Aviso de quem saiu"], saudacao: ["on/off", "Responde bom dia/boa noite"],
    antiamor: ["on/off", "Corta o grude no grupo"], aceitar: ["on/off", "Aceita pedidos de entrada"], cagueta: ["on/off", "Avisa mudança de ADM"],
    x9: ["on/off", "Mostra o que apagarem"], ia: ["on/off", "IA da Nagatoro no chat"], "dvcl-auto": ["on/off", "Auto-resposta sem prefixo"],
    dvcl1: ["", "Liga a auto-resposta"], dvcl0: ["", "Desliga a auto-resposta"], level: ["on/off", "Sistema de level"], reacao: ["on/off", "Reação automática"],
    saidas: ["", "Quem saiu do grupo"], plantao: ["on/off", "Alerta de notícia urgente"], relatoriodiario: ["", "Relatório do dia ao fechar"],
    manutencao: ["on/off", "Modo manutenção"], modulos: ["", "Módulos ligados no grupo"], limparbot: ["", "Limpa as mensagens do bot"],
    // 👑 dono
    alugar: ["dias", "Aluga o bot pro grupo"], desalugar: ["nº", "Tira o aluguel"], aluguel: ["", "Dias que faltam"], gruposalugados: ["", "Grupos alugados"],
    listagrupos: ["", "Todos os grupos do bot"], diasgrupo: ["nº dias", "Acerta o prazo"], alugartodos: ["dias", "Dias pra todos sem aluguel"],
    modoaluguel: ["1/0", "Liga/desliga o aluguel"], modonatal: ["1/0/auto", "Clima de Natal"], ativar: ["", "Painel de xingamentos"],
    "configurar-bot": ["", "Painel de configuração"], ligar: ["", "Liga o bot"], desligar: ["", "Desliga o bot"], restart: ["", "Reinicia o bot"],
    broadcast: ["texto", "Manda pra todos os grupos"], backup: ["", "Backup dos dados"], configaniversario: ["", "Configura aniversários"],
    "configaniversario-reset": ["", "Zera os aniversários"],
    // 🆕 comandos novos
    afk: ["motivo", "Fica ausente (avisa quem te marcar)"], voltei: ["", "Sai do AFK"],
    cep: ["número", "Rua, bairro e cidade do CEP"], ddd: ["número", "Estado e cidades do DDD"],
    nick: ["nome", "Seu nome em 16 estilos"], notas: ["", "Anotações do grupo"], nota: ["título", "Mostra uma anotação"],
    versiculo: ["", "Um versículo da Bíblia"], frase: ["", "Frase motivacional"],
    rename: ["pacote | autor", "Renomeia a figurinha marcada"], take: ["responde figurinha", "Põe seu nome na figurinha"],
    videolento: ["responde vídeo", "Câmera lenta"], videorapido: ["responde vídeo", "Acelerado 2x"], videoreverso: ["responde vídeo", "De trás pra frente"],
    ppt: ["", "Pedra, papel e tesoura (botões)"], cassino: ["", "Caça-níquel (só diversão)"],
    chance: ["algo", "Qual a chance de..."], sorteionumero: ["1 100", "Número aleatório"],
    anotar: ["titulo | texto", "Salva anotação do grupo"], tirarnota: ["título", "Apaga anotação"],
    blockcmd: ["comando", "Bloqueia comando no grupo"], unblockcmd: ["comando", "Libera comando"], listablock: ["", "Comandos bloqueados"],
    antimidia: ["", "Painel do anti-mídia"], antiimg: ["on/off", "Apaga foto de membro"], antivideo: ["on/off", "Apaga vídeo de membro"],
    antiaudio: ["on/off", "Apaga áudio de membro"], antisticker: ["on/off", "Apaga figurinha de membro"], anticontato: ["on/off", "Apaga contato compartilhado"],
    antiligar: ["on/off", "Recusa ligação pro bot"],
    idcanal: ["link", "ID do canal (encaminhado)"],
    jogos: ["", "Lista dos jogos pra escolher"],
    cometa: ["", "Jogo de cartas (tudo por botão)"],
    regrascometa: ["", "Regras do Cometa"],
    topcometa: ["", "Ranking do Cometa"],
    pescaria: ["", "Pesca um peixe"],
    meuaquario: ["", "Seus peixes"],
    venderpeixes: ["", "Vende e ganha Gold"],
    toppescadores: ["", "Ranking da pesca"],
    rolardado: ["[lados] [qtd]", "Rola dado"],
    desfocar: ["responde foto", "Embaça"],
    espelho: ["responde foto", "Espelha"],
    pretobranco: ["responde foto", "Preto e branco"],
    negativo: ["responde foto", "Cores invertidas"],
    realcar: ["responde foto", "Mais cor"],
    sepia: ["responde foto", "Foto antiga"],
    girarfoto: ["responde foto", "Gira 90°"],
    preso: ["responde foto", "Atrás das grades"],
    programar: ["texto / tempo", "Mensagem programada"],
    programadas: ["", "Lista as programadas"],
    cancelarprog: ["número", "Cancela programada"],
    addgatilho: ["palavra | resposta", "Resposta automática"],
    gatilhos: ["", "Lista os gatilhos"],
    delgatilho: ["palavra", "Apaga gatilho"],
    antipix: ["on/off", "Apaga cobrança/pagamento"],
    antiproduto: ["on/off", "Apaga produto do catálogo"],
    antievento: ["on/off", "Apaga convite de evento"],
};
const VOZES = "esquilo grave demonio robo eco nightcore rapido lento radio masculino feminino crianca bebe idoso gigante caverna banheiro igreja estadio tunel agua megafone walkie telefone alien fantasma bebado 8bit distorcao reverso coral dueto vaporwave".split(" ");

// 𝗡𝗘𝗚𝗥𝗜𝗧𝗢 em unicode (mantém o acento)
function negrito(t) {
    return String(t).normalize("NFD").replace(/[A-Za-z0-9]/g, (c) => {
        const n = c.charCodeAt(0);
        if (n >= 65 && n <= 90) return String.fromCodePoint(0x1D5D4 + n - 65);
        if (n >= 97 && n <= 122) return String.fromCodePoint(0x1D5EE + n - 97);
        return String.fromCodePoint(0x1D7EC + n - 48);
    });
}

const SECOES = {
    MIDIAS: [
        ["🎶", "MÚSICA & VÍDEO", ["play", "video", "musica-aleatoria", "dvcl-yt", "letra", "tomp3"]],
        ["📲", "DOWNLOADS", ["tiktok", "instagram", "kwai", "pinterest", "mediafire", "spotifyinfo", "spotifybaixar", "soundbaixar", "buscarimagem", "animebuscar", "hospedar"]],
        ["🖼️", "FIGURINHAS", ["s", "sf", "toimg", "gif", "attp", "attp2", "attp3", "attp4", "attp5", "addfigurinha", "rename", "take"]],
        ["🎨", "ARTE & IA", ["gerarimagem", "logos", "artenome", "artenomegif", "efeitos", "meme"]],
        ["🖌️", "FILTROS DE FOTO", ["desfocar", "espelho", "pretobranco", "negativo", "realcar", "sepia", "girarfoto", "preso"]],
        ["🎬", "EFEITOS DE VÍDEO", ["videolento", "videorapido", "videoreverso"]],
    ],
    VOZ: [
        ["🎙️", "VOZ", ["gtts", "voz"]],
        ["🎚️", "EFEITOS DE ÁUDIO", VOZES, "responde um áudio"],
    ],
    MEMBROS: [
        ["🛠️", "FERRAMENTAS", ["calc", "traduzir", "wiki", "tempo", "noticias", "esporte_noticias", "celular", "encurtar", "qrcode", "base64", "md5", "spoiler", "cep", "ddd", "nick", "meuid", "info", "reagir", "ping"]],
        ["💤", "AFK & ANOTAÇÕES", ["afk", "voltei", "notas", "nota"]],
        ["👤", "PERFIL & RANKING", ["perfil", "registrar", "delregistro", "inforegistrar", "infoperfil", "conquistas", "rank", "top10", "rankativo", "rankinativos", "tabela", "atividades", "resumo", "historico", "membros", "botstatus", "infobot"]],
        ["💬", "FALE COM A GENTE", ["dono", "bot", "avalie", "sugestao", "bug"]],
    ],
    GOLD: [
        ["💰", "CARTEIRA", ["gold", "saldo", "moedas", "extrato", "inventario"]],
        ["⛏️", "GANHAR OURO", ["daily", "checkin", "checkinauto", "trabalhar", "caca", "bonus", "premio", "missoes", "missao"]],
        ["🏦", "BANCO", ["depositar", "sacar", "transferir", "roubar", "duelo"]],
        ["🛍️", "LOJA & PRESENTES", ["loja", "gastar", "presente", "presentes", "resgatar", "token"]],
        ["🏆", "RANKING & NÍVEL", ["xp", "nivel", "topgold", "topxp"]],
    ],
    ZOEIRA: [
        ["🎭", "BRINCADEIRAS", ["brincadeiras", "pixel", "cutucar", "aleatory", "sortear", "sorteionumero", "chance", "signo", "signos", "simi", "enquete", "versiculo", "frase"]],
        ["👊", "INTERAÇÃO", ["tapa", "matar", "beijar", "abracar", "chute"]],
        ["📊", "MEDIDORES", ["belezura", "petometro", "heterometro", "bafo", "patriotometro", "chifrometro", "gadoalerta", "qibaixo", "cabaçometro", "comunometro", "saldometro", "chadscore", "parasita"]],
        ["🎯", "ZOEIRA EXTRA", ["radar", "tomate", "ovada", "zumbido", "realidade"]],
        ["💞", "SOCIAL", ["amizade", "compatibilidade", "dupla", "casal", "casamento", "meucasal", "divorcio", "familia", "familias", "topcasais", "topamizade"]],
    ],
    JOGOS: [
        ["🕹️", "JOGOS", ["jogos", "crush", "rankcrush", "jogodavelha", "forca", "quiz", "adivinha", "roleta", "ppt", "cassino", "rolardado"]],
        ["☄️", "COMETA (CARTAS)", ["cometa", "regrascometa", "topcometa"]],
        ["🎣", "PESCARIA", ["pescaria", "meuaquario", "venderpeixes", "toppescadores"]],
    ],
    ADM: [
        ["👮", "MEMBROS", ["ban", "kick", "add", "promover", "rebaixar", "mute", "unmute", "warn", "unwarn", "advertidos", "mutados", "infoadv", "infomute"]],
        ["📢", "AVISOS & MARCAÇÃO", ["marcar", "hidetag", "citar", "aviso", "fixar", "adms", "limpar"]],
        ["📝", "ANOTAÇÕES & PROGRAMADAS", ["anotar", "tirarnota", "programar", "programadas", "cancelarprog"]],
        ["💬", "GATILHOS", ["addgatilho", "gatilhos", "delgatilho"]],
        ["🔐", "GRUPO", ["abrir", "fechar", "horario", "somenteadm", "statusadm", "regras", "grupo", "convite", "blockcmd", "unblockcmd", "listablock"]],
        ["🛡️", "PROTEÇÕES", ["antilink", "antinota", "antiloc", "antidoc", "antinudes", "antinsfw", "antifake", "antipalavrao", "antispam", "antiflood", "antip", "antib", "antir", "antig", "mencao"]],
        ["🚫", "ANTI-MÍDIA", ["antimidia", "antiimg", "antivideo", "antiaudio", "antisticker", "anticontato", "antipix", "antiproduto", "antievento"]],
        ["🚷", "LISTA NEGRA", ["autoban", "lista", "tirarlista", "logban"]],
        ["⚙️", "AUTOMÁTICOS", ["bemvindo", "sair", "saudacao", "antiamor", "aceitar", "cagueta", "x9", "ia", "dvcl-auto", "dvcl1", "dvcl0", "level", "reacao", "saidas", "plantao", "relatoriodiario", "manutencao", "modulos", "limparbot"]],
    ],
    DONO: [
        ["🏠", "ALUGUEL", ["alugar", "desalugar", "aluguel", "gruposalugados", "listagrupos", "diasgrupo", "alugartodos", "modoaluguel"]],
        ["🔧", "CONTROLE DO BOT", ["ligar", "desligar", "restart", "configurar-bot", "ativar", "modonatal", "broadcast", "backup", "configaniversario", "configaniversario-reset", "antiligar", "idcanal"]],
    ],
};
// 📜 menu completo = TODOS os menus, um depois do outro (cada um com o título dele)
const ORDEM_COMPLETO = ["MEMBROS", "MIDIAS", "VOZ", "ZOEIRA", "JOGOS", "GOLD", "ADM", "DONO"];
SECOES.PRINCIPAL = ORDEM_COMPLETO.flatMap(k => SECOES[k]);

// [emoji, nome do menu, fala da Nagatoro, comando, resumo, quem pode]
const CAB = {
    HOME: ["📋", "MENU PRINCIPAL", "Escolhe um menu, senpai~", "menu", "", "todos"],
    MEMBROS: ["👥", "MENU MEMBROS", "Coisa útil, pra variar~", "menumembros", "Ferramentas e perfil", "todos"],
    MIDIAS: ["🎵", "MENU MÍDIAS", "Baixa logo, senpai~", "menumidias", "Música e figurinhas", "todos"],
    VOZ: ["🎙️", "MENU VOZ", "Manda o áudio que eu mexo~", "menuvoz", "Efeitos de voz", "todos"],
    ZOEIRA: ["🎭", "MENU BRINCADEIRAS", "Pra quem não tem o que fazer~", "menubrincadeiras", "Zoeira e social", "todos"],
    JOGOS: ["🕹️", "MENU JOGOS", "Perde com estilo~", "menujogos", "Cometa, pesca e mais", "todos"],
    GOLD: ["💰", "MENU GOLD", "Enfim tem dinheiro, hehe~", "menugold", "Economia e loja", "todos"],
    ADM: ["🛡️", "MENU ADM", "Não bane todo mundo~", "menuadm", "Só ADM 🔒", "adm"],
    DONO: ["👑", "MENU DONO", "Só o meu criador~", "menudono", "Só o dono 🔒", "dono"],
    PRINCIPAL: ["📜", "MENU COMPLETO", "Tudo de uma vez~", "menucompleto", "Todos os menus", "todos"],
};
const ORDEM_HOME = ["MEMBROS", "MIDIAS", "VOZ", "ZOEIRA", "JOGOS", "GOLD", "ADM", "DONO", "PRINCIPAL"];
// cada comando de menu → a chave dele (com e sem prefixo)
const COMANDOS_MENU = {
    menumembros: "MEMBROS", menumidias: "MIDIAS", menuvoz: "VOZ", menubrincadeiras: "ZOEIRA", brincadeiras: "ZOEIRA", menubrinquedos: "ZOEIRA",
    menujogos: "JOGOS", jogos: "JOGOS", games: "JOGOS", menugames: "JOGOS", menugold: "GOLD", menuadm: "ADM", menudono: "DONO", menucompleto: "PRINCIPAL"
};

function montarSecao([emoji, titulo, cmds, explicacaoCompacta], P) {
    // 📱 compacto: linha curta pra não quebrar em quem usa fonte grande
    const linhas = [`╭─〔 ${emoji} ${negrito(titulo)} 〕`];
    if (explicacaoCompacta) {
        for (let i = 0; i < cmds.length; i += 2) linhas.push(`│ ❖ ${cmds.slice(i, i + 2).map(c => P + c).join(" · ")}`);
        linhas.push(`│ 💡 ${explicacaoCompacta}`);
    } else {
        for (const c of cmds) {
            const [uso, desc] = D[c] || ["", "Comando da Nagatoro"];
            linhas.push(`│ ❖ ${P}${c}${uso ? ` › ${uso}` : ""}`, `│  ╰ ${desc}`);
        }
    }
    linhas.push("╰──────────");
    return linhas.join("\n");
}

function dataHora() {
    const d = new Date();
    const data = d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
    const hora = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
    return `${data} · ${hora}`;
}

const numDe = j => String(j || "").split("@")[0].split(":")[0];

function existentesDoBot() {
    try { return new Set(require("../menuBotoes/menuBotoes").extrairComandosDoBot()); } catch { return null; }
}

function secoesDe(chave, existentes) {
    return (SECOES[chave] || [])
        .map(([e, t, cmds, x]) => [e, t, existentes && !x ? cmds.filter(c => existentes.has(c)) : cmds, x])
        .filter(s => s[2].length);
}

function totalComandos(existentes) {
    const todos = new Set();
    for (const lista of Object.values(SECOES)) for (const [, , cmds, x] of lista) if (!x) for (const c of cmds) if (!existentes || existentes.has(c)) todos.add(c);
    return todos.size;
}

// 👤 quem pediu: Dono / ADM / Membro
async function cargoDe(sock, jid, msg) {
    try { if (msg.key.fromMe || require("../configurar-bot/configurar-bot").donoDeVerdade(msg)) return "👑 Dono do bot"; } catch {}
    if (!String(jid).endsWith("@g.us")) return "🙋 Membro";
    try {
        const autor = msg.key.participant || msg.key.participantAlt;
        if (await require("../seguranca-base/seguranca-base").ehAdminGrupo(sock, jid, [autor, msg.key.participantAlt].filter(Boolean))) return "🛡️ ADM";
    } catch {}
    return "🙋 Membro";
}

/** 🔝 o MESMO cabeçalho em todos os menus */
async function montarCabecalho(sock, jid, msg, chave, total) {
    const P = config.PREFIX || "$";
    const [emoji, nome, fala] = CAB[chave] || CAB.HOME;
    const autor = msg.key.participant || msg.key.participantAlt || msg.key.remoteJid;
    let grupo = "Conversa privada", membros = null;
    if (String(jid).endsWith("@g.us")) {
        try {
            const meta = await sock.groupMetadata(jid);
            grupo = String(meta?.subject || "Grupo");
            membros = meta?.participants?.length || null;
        } catch {}
    }
    const cargo = await cargoDe(sock, jid, msg);
    // 📱 linhas CURTAS: quem usa fonte grande não vê nada quebrado
    const curto = (t, n) => { t = String(t || "").trim(); return t.length > n ? t.slice(0, n - 1) + "…" : t; };
    const dono = curto(config.OWNER_NAME || "Doctor Valeyard", 34);
    // cada informação: o nome em cima e o valor embaixo (nome de grupo grande não bagunça)
    const item = (e, rotulo, valor) => [`┃ ${e} ${negrito(rotulo)}`, `┃ ╰ ${valor}`];
    const linhas = [
        `╭━〔 ${emoji} ${negrito(nome)} 〕`,
        ...item("🤖", "Bot", curto(config.BOT_NAME || "Nagatoro", 24)),
        ...item("👑", "Dono", dono),
        ...item("🔣", "Prefixo", P),
        ...item("👥", "Grupo", curto(grupo, 45)),
        ...(membros ? item("🫂", "Membros", `${membros} pessoas`) : []),
        ...item("🙋", "Pediu", `@${numDe(autor)}`),
        ...item("🎖️", "Cargo", cargo),
        ...item("📦", "Comandos", `${total}`),
        ...item("📅", "Data", dataHora()),
        "╰━━━━━━━━━━━━",
        `> 💜 ${fala}`,
    ];
    return { texto: linhas.join("\n"), autor };
}

function rodapeMenu() {
    let rodapeCriador = "";
    try { rodapeCriador = require("../boasvindas-mensagens/boasvindas-mensagens").RODAPE_CRIADOR || ""; } catch {}
    return [
        `╭━〔 💡 ${negrito("Dica")} 〕`,
        "┃ › o que mandar junto",
        "┃ responde = marca a msg",
        `┃ ${config.PREFIX || "$"}menu = voltar pro início`,
        "╰━━━━━━━━━━━━",
        rodapeCriador ? `> ${rodapeCriador}` : null,
    ].filter(Boolean).join("\n");
}

/** monta o texto de um menu (compatível com quem já chamava) */
function montarMenuTexto(chave, autorJid, existentes) {
    const P = config.PREFIX || "$";
    const [emoji, nome, fala] = CAB[chave] || CAB.PRINCIPAL;
    const secoes = secoesDe(SECOES[chave] ? chave : "PRINCIPAL", existentes);
    const total = secoes.reduce((n, s) => n + (s[3] ? 0 : s[2].length), 0);
    const topo = [
        `╭━━〔 💜 ${negrito(String(config.BOT_NAME || "NAGATORO").toUpperCase())} 〕━━`,
        `┃ ${emoji} ${negrito(nome)}`,
        `┃ 🙋 @${numDe(autorJid)}`,
        `┃ 🔣 ${negrito("Prefixo")} ${P}`,
        `┃ 📦 ${negrito("Comandos")} ${total}`,
        "╰━━━━━━━━━━━━━━",
        `> 💜 ${fala}`,
    ].join("\n");
    return [[topo, ...secoes.map(s => montarSecao(s, P)), rodapeMenu()].join("\n\n")];
}

const NEGADO_ADM = [
    "🛡️ @{u} tocando no menu ADM sem ser ADM? Que ousadia fofa~ Volta pro seu lugar, senpai.",
    "🙄 @{u}, esse menu é só pra ADM. Pede o cargo primeiro, depois a gente conversa~",
];
const NEGADO_DONO = [
    "👑 @{u}, esse menu é só do meu criador. Você não é ele, hehe~",
    "😏 Achou mesmo que ia abrir o menu do dono, @{u}? Que fofo. Não vai~",
];

async function podeVer(sock, jid, msg, chave) {
    const autor = msg.key.participant || msg.key.participantAlt || msg.key.remoteJid;
    const u = numDe(autor);
    const sorteia = (l) => l[Math.floor(Math.random() * l.length)].replace("{u}", u);
    let dono = !!msg.key.fromMe;
    try { dono = dono || require("../configurar-bot/configurar-bot").donoDeVerdade(msg); } catch {}
    if (chave === "DONO" && !dono) {
        await sock.sendMessage(jid, { text: sorteia(NEGADO_DONO), mentions: [autor] }, { quoted: msg });
        return false;
    }
    if (chave === "ADM" && !dono) {
        if (!String(jid).endsWith("@g.us")) { await sock.sendMessage(jid, { text: "🛡️ O menu ADM só abre dentro de um grupo, senpai~" }, { quoted: msg }); return false; }
        let adm = false;
        try { adm = await require("../seguranca-base/seguranca-base").ehAdminGrupo(sock, jid, [autor, msg.key.participantAlt].filter(Boolean)); } catch {}
        if (!adm) { await sock.sendMessage(jid, { text: sorteia(NEGADO_ADM), mentions: [autor] }, { quoted: msg }); return false; }
    }
    return true;
}

// 📢 todo menu sai "Encaminhado do canal" e respondendo a fotinho do bot
// (sem canal configurado / sem foto → sai normal, respondendo quem pediu)
// __semEstilo: sai com as caixinhas (o estilo-texto.js tira caixinha de todo o resto do bot)
async function enviarComCanal(sock, jid, msg, texto, autor) {
    try { texto = require("../nucleo/compat").aplicar(texto); } catch {}
    let contextInfo = { mentionedJid: [autor] }, quoted = msg;
    try {
        const canal = require("../canal/canal");
        contextInfo = canal.contexto([autor]);
        quoted = (await canal.fotoMarcada(`📋 ${config.BOT_NAME || "Nagatoro"} • MENU`, msg)) || msg;
    } catch {}
    try {
        return await sock.sendMessage(jid, { text: texto, mentions: [autor], contextInfo, __semEstilo: true }, { quoted });
    } catch (e) {
        console.error("⚠️ menu com canal falhou, mandando normal:", e?.message || e);
        return sock.sendMessage(jid, { text: texto, mentions: [autor], __semEstilo: true }, { quoted: msg });
    }
}

/** 🏠 INÍCIO: cabeçalho + lista dos menus (só texto: a pessoa digita o menu que quer) */
async function enviarInicio(sock, jid, msg) {
    const P = config.PREFIX || "$";
    const existentes = existentesDoBot();
    const { texto: topo, autor } = await montarCabecalho(sock, jid, msg, "HOME", totalComandos(existentes));
    const lista = [`╭━〔 📚 ${negrito("MENUS")} 〕`];
    ORDEM_HOME.forEach((k, i) => {
        const [e, , , cmd, resumo] = CAB[k];
        if (i) lista.push("┃");
        lista.push(`┃ ${e} ${P}${cmd}`, `┃ ╰ ${resumo}`);
    });
    lista.push("╰━━━━━━━━━━━━");
    const texto = `${topo}\n\n${lista.join("\n")}\n\n> ✍️ Digite o menu que você quer~`;
    await enviarComCanal(sock, jid, msg, texto, autor);
}

/** chamado pelo $menuX, pela palavra sem prefixo e pelos botões (id "mc:CHAVE") */
async function enviarMenuTexto(sock, jid, msg, chave) {
    chave = String(chave || "HOME").toUpperCase();
    if (chave === "HOME" || chave === "LISTA") return enviarInicio(sock, jid, msg);
    if (!SECOES[chave]) chave = "PRINCIPAL";
    if (!(await podeVer(sock, jid, msg, chave))) return;
    const P = config.PREFIX || "$";
    const existentes = existentesDoBot();
    const secoes = secoesDe(chave, existentes);
    const total = secoes.reduce((n, s) => n + (s[3] ? 0 : s[2].length), 0);
    const { texto: topo, autor } = await montarCabecalho(sock, jid, msg, chave, total);
    let corpo;
    if (chave === "PRINCIPAL") {
        // cada menu com o título dele, e as categorias embaixo
        corpo = ORDEM_COMPLETO.map(k => {
            const sec = secoesDe(k, existentes);
            if (!sec.length) return null;
            const [e, nomeMenu, , cmd] = CAB[k];
            const aviso = k === "ADM" ? " (só ADM)" : k === "DONO" ? " (só dono)" : "";
            return [`┏━━━━━━━━━━━━━━┓\n  ${e} ${negrito(nomeMenu)}${aviso}\n  ✍️ ${P}${cmd}\n┗━━━━━━━━━━━━━━┛`, ...sec.map(s => montarSecao(s, P))].join("\n\n");
        }).filter(Boolean);
    } else {
        corpo = secoes.map(s => montarSecao(s, P));
    }
    const texto = [topo, ...corpo, rodapeMenu()].join("\n\n");
    await enviarComCanal(sock, jid, msg, texto, autor);

    // 🎮 brincadeiras/jogos: UM botão só embaixo do menu — desligado → liga · ligado → desliga
    // (quem não é ADM nem dono toca e recebe o aviso de que não pode)
    if (chave === "ZOEIRA" || chave === "JOGOS") await enviarBotaoBrincadeiras(sock, jid);
}

async function enviarBotaoBrincadeiras(sock, jid) {
    let ativa = false;
    try { ativa = require("../brincadeiras-control/brincadeiras-control").estaAtiva(); } catch {}
    try {
        const { enviarNativeFlow } = require("../menuBotoes/menuBotoes");
        await enviarNativeFlow(sock, jid, {
            text: ativa
                ? "🎮 *BRINCADEIRAS E JOGOS*\n\n🟢 Estão *LIGADAS*.\nADM toca no botão pra desligar."
                : "🎮 *BRINCADEIRAS E JOGOS*\n\n🔴 Estão *DESLIGADAS*.\nADM toca no botão pra ligar.",
            footer: `💜 ${config.BOT_NAME || "Nagatoro"}`,
            buttons: [{ name: "quick_reply", buttonParamsJson: JSON.stringify({ display_text: ativa ? "🔴 DESLIGAR BRINCADEIRAS" : "🟢 LIGAR BRINCADEIRAS", id: "brincadeiras_alternar" }) }]
        });
    } catch {}
}

module.exports = { enviarMenuTexto, enviarBotaoBrincadeiras, enviarInicio, montarMenuTexto, COMANDOS_MENU, SECOES, CAB, D };
