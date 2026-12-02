/* =================================================
   🎵 MENU DE MÍDIAS — card personalizado por solicitação
   O nome do solicitante fica somente dentro da imagem.
   Nenhum telefone, JID, LID ou identificador é exibido no texto.
================================================= */

const fs = require("fs");
const path = require("path");
const config = require("../../config");
const { criarCardMenuMidias } = require("../cardGenerator/cardGenerator");
const { enviarCardOuAnimado } = require("../card-envio/card-envio");
const { buscarFotoContexto } = require("../foto-contexto/foto-contexto");

function nomeSeguro(msg, metadata) {
    const autor = msg?.key?.participantAlt || msg?.key?.participant || msg?.key?.remoteJid;
    const participante = metadata?.participants?.find(p =>
        [p.id, p.lid, p.jid, p.participantAlt].filter(Boolean).some(id => String(id) === String(autor))
    );
    const nome = String(msg?.pushName || participante?.name || participante?.notify || "Usuário").trim();
    // Remove identificadores acidentais caso o WhatsApp não forneça um nome real.
    const limpo = nome.replace(/[+]?\d{6,}/g, "").replace(/[@]/g, "").trim();
    return limpo || "Usuário";
}

async function menumidias(sock, msg) {
    const from = msg?.key?.remoteJid;
    if (!from) return;

    const caminhoImagem = path.join(__dirname, "../../media_menu_card.png");
    let metadata = null;
    try { if (from.endsWith("@g.us")) metadata = await sock.groupMetadata(from); } catch {}
    const nome = nomeSeguro(msg, metadata);

    const legenda = `🧣┈┈┈┈┈┈┈┈┈┈┈┈┈┈🧣
✨ 『 ${config.BOT_NAME} 』✨
🧣┈┈┈┈┈┈┈┈┈┈┈┈┈┈🧣

🎵 ᶜᵉⁿᵗʳᵃˡ ᵈᵉ ᴹíᵈⁱᵃˢ
ᵉˢᶜᵒˡʰᵃ ᵘᵐᵃ ᵒᵖᶜ̧ᵃ̃ᵒ ᵒᵘ ᵈⁱᵍⁱᵗᵉ ᵒ ᶜᵒᵐᵃⁿᵈᵒ ᵐᵃⁿᵘᵃˡᵐᵉⁿᵗᵉ

🖤┈┈┈┈┈┈┈┈┈┈┈┈┈┈🖤
🎶 ᴍᴜ́sɪᴄᴀ & ᴀ́ᴜᴅɪᴏ
🖤┈┈┈┈┈┈┈┈┈┈┈┈┈┈🖤
🧣 ${config.PREFIX}ᵖˡᵃʸ ᵑᵒᵐᵉ ᵒᵘ ˡⁱⁿᵏ
🧣 ${config.PREFIX}ᵖˡᵃʸ ᵐᵖ⁴ ᵑᵒᵐᵉ ᵒᵘ ˡⁱⁿᵏ
🧣 ${config.PREFIX}ᵈᵛᶜˡ-ʸᵗ ˡⁱⁿᵏ — ˢᵒᵐᵉⁿᵗᵉ ᵃ́ᵘᵈⁱᵒ

🖤┈┈┈┈┈┈┈┈┈┈┈┈┈┈🖤
🎬 ᴠɪ́ᴅᴇᴏs ᴘᴏʀ ʟɪɴᴋ
🖤┈┈┈┈┈┈┈┈┈┈┈┈┈┈🖤
🧣 ${config.PREFIX}ᵛⁱᵈᵉᵒ ˡⁱⁿᵏ
🧣 ${config.PREFIX}ᵗⁱᵏᵗᵒᵏ ˡⁱⁿᵏ
🧣 ${config.PREFIX}ⁱⁿˢᵗᵃᵍʳᵃᵐ ˡⁱⁿᵏ
🧣 ${config.PREFIX}ᵏʷᵃⁱ ˡⁱⁿᵏ

🖤┈┈┈┈┈┈┈┈┈┈┈┈┈┈🖤
🖼️ ꜰɪɢᴜʀɪɴʜᴀ & ᴄᴏɴᴠᴇʀsᴀ̃ᴏ
🖤┈┈┈┈┈┈┈┈┈┈┈┈┈┈🖤
🧣 ${config.PREFIX}ˢ ᵒᵘ ${config.PREFIX}ˢᵗⁱᶜᵏᵉʳ
🧣 ${config.PREFIX}ᶠ ᵒᵘ ${config.PREFIX}ᵍⁱᶠ
🧣 ${config.PREFIX}ᵗᵒⁱᵐᵍ
🧣 ${config.PREFIX}ᵈᵛᶜˡ-ᵃᵘᵗᵒ — ᵃᵘᵗᵒᵐᵃ́ᵗⁱᶜᵃ (ᵃᵈᵐⁱⁿ ᵃᵗⁱᵛᵃ)
🧣 ${config.PREFIX}ʳᵉⁿᵃᵐᵉ pacote | autor
🧣 ${config.PREFIX}ᵗᵃᵏᵉ

🖤┈┈┈┈┈┈┈┈┈┈┈┈┈┈🖤
🎬 ᴇꜰᴇɪᴛᴏs ᴅᴇ ᴠɪ́ᴅᴇᴏ
🖤┈┈┈┈┈┈┈┈┈┈┈┈┈┈🖤
🧣 ${config.PREFIX}ᵛⁱᵈᵉᵒˡᵉⁿᵗᵒ — responda o vídeo
🧣 ${config.PREFIX}ᵛⁱᵈᵉᵒʳᵃᵖⁱᵈᵒ — responda o vídeo
🧣 ${config.PREFIX}ᵛⁱᵈᵉᵒʳᵉᵛᵉʳˢᵒ — responda o vídeo

🖤┈┈┈┈┈┈┈┈┈┈┈┈┈┈🖤
🖼️ ꜰɪʟᴛʀᴏs ᴅᴇ ꜰᴏᴛᴏ
🖤┈┈┈┈┈┈┈┈┈┈┈┈┈┈🖤
🧣 ${config.PREFIX}ᵈᵉˢᶠᵒᶜᵃʳ — responda a foto
🧣 ${config.PREFIX}ᵉˢᵖᵉˡʰᵒ — responda a foto
🧣 ${config.PREFIX}ᵖʳᵉᵗᵒᵇʳᵃⁿᶜᵒ — responda a foto
🧣 ${config.PREFIX}ⁿᵉᵍᵃᵗⁱᵛᵒ — responda a foto
🧣 ${config.PREFIX}ʳᵉᵃˡᶜᵃʳ — responda a foto
🧣 ${config.PREFIX}ˢᵉᵖⁱᵃ — responda a foto
🧣 ${config.PREFIX}ᵍⁱʳᵃʳᶠᵒᵗᵒ — responda a foto
🧣 ${config.PREFIX}ᵖʳᵉˢᵒ — responda a foto

🖤┈┈┈┈┈┈┈┈┈┈┈┈┈┈🖤
📂 ᴀʀǫᴜɪᴠᴏs & ᴄᴏʟᴇᴄ̧ᴀ̃ᴏ
🖤┈┈┈┈┈┈┈┈┈┈┈┈┈┈🖤
🧣 ${config.PREFIX}ᵈᵛᶜˡ
🧣 ${config.PREFIX}ᵈᵛᶜˡ-ᴾʳᵗ ˡⁱⁿᵏ — ᴾⁱⁿᵗᵉʳᵉˢᵗ
🧣 ${config.PREFIX}ʰⁱˢᵗᵒʳⁱᶜᵒ-ᵈᵛᶜˡ
🧣 ${config.PREFIX}ʰᵒˢᵖᵉᵈᵃʳ — responda o arquivo e gere o link

🖤┈┈┈┈┈┈┈┈┈┈┈┈┈┈🖤
🎧 sᴘᴏᴛɪғʏ, sᴏᴜɴᴅᴄʟᴏᴜᴅ & ʙᴜsᴄᴀs
🖤┈┈┈┈┈┈┈┈┈┈┈┈┈┈🖤
🧣 ${config.PREFIX}spotifyinfo nome ou link — informações da música
🧣 ${config.PREFIX}spotifybaixar link ou nome — baixa a música
🧣 ${config.PREFIX}soundbaixar link ou nome — baixa do SoundCloud
🧣 ${config.PREFIX}buscarimagem assunto — pesquisa imagens
🧣 ${config.PREFIX}animebuscar nome — pesquisa anime

🖤┈┈┈┈┈┈┈┈┈┈┈┈┈┈🖤
🖤 ${config.BOT_NAME} • ${config.OWNER_NAME}
🖤┈┈┈┈┈┈┈┈┈┈┈┈┈┈🖤`.trim();

    try {
        const fotoBuffer = fs.existsSync(caminhoImagem) ? fs.readFileSync(caminhoImagem) : null;
        const fotoContextoBuffer = await buscarFotoContexto(sock, from);
        // O caption contém somente o menu. Nome e solicitação ficam na imagem, com a marca do bot sempre presente no card.
        return await enviarCardOuAnimado(sock, from, (fundoBuffer) => criarCardMenuMidias({ fotoBuffer, botName: config.BOT_NAME, nomeSolicitante: nome, fotoContextoBuffer, fundoBuffer }), { caption: legenda, mentions: [] }, msg);
    } catch (erro) {
        console.error("❌ Erro ao gerar menu de mídias:", erro.message);
        return sock.sendMessage(from, { text: legenda }, { quoted: msg });
    }
}

module.exports = { menumidias };
