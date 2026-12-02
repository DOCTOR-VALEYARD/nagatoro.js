const config = require('../../config');

async function brincadeiras(sock, msg) {
  const from = msg.key.remoteJid;
  const p = config.PREFIX;
  const resp = `🌸┈┈┈┈┈┈┈┈┈┈🌸
      🎭 *BRINCADEIRAS*
🌸┈┈┈┈┈┈┈┈┈┈🌸

🎲 *INTERAÇÕES*
🌸 ${p}tapa @pessoa
🌸 ${p}matar @pessoa
🌸 ${p}beijar @pessoa
🌸 ${p}abracar @pessoa
🌸 ${p}amizade @pessoa
🌸 ${p}compatibilidade @pessoa
🌸 ${p}dupla @pessoa

📊 *MEDIDORES (com GIF)*
🌸 ${p}belezura [@pessoa] — nível de beleza
🌸 ${p}petometro [@pessoa] — % de petismo
🌸 ${p}heterometro [@pessoa] — % de hétero
🌸 ${p}bafo [@pessoa] — nível de bafo
🌸 ${p}patriotometro [@pessoa] — nível de patriotismo
🌸 ${p}chifrometro [@pessoa] — nível de chifre
🌸 ${p}gadoalerta [@pessoa] — nível de gado
🌸 ${p}qibaixo [@pessoa] — QI de zoeira
🌸 ${p}cabaçometro [@pessoa] — nível de cabaço
🌸 ${p}comunometro [@pessoa] — % de comunismo
🌸 ${p}saldometro [@pessoa] — nível de pobreza
🌸 ${p}chadscore [@pessoa] — nível de Gigachad
🌸 ${p}parasita [@pessoa] — nível de parasita

🎯 *ZOEIRA EXTRA (com GIF)*
🌸 ${p}radar — radar de solteiros do grupo
🌸 ${p}tomate @pessoa — tomatada
🌸 ${p}ovada @pessoa — ovada
🌸 ${p}zumbido [@pessoa] — muriçoca
🌸 ${p}realidade [@pessoa] — a realidade vs. sonhos

💞 *RELACIONAMENTOS*
🌸 ${p}familia [@pessoas] [data]
🌸 ${p}familias
🌸 ${p}casamento @pessoa [data]
🌸 ${p}meucasal
🌸 ${p}divorcio @pessoa
🌸 ${p}topcasais

🎲 *JOGOS RÁPIDOS*
🌸 ${p}ppt
🌸 ${p}cassino
🌸 ${p}chance <algo>
🌸 ${p}sorteionumero 1 100
🌸 ${p}rolardado
🌸 ${p}cometa (jogo de cartas)
🌸 ${p}pescaria
🌸 ${p}versiculo
🌸 ${p}frase

📊 *ENQUETES*
🌸 ${p}enquete
🌸 ${p}enquete <pergunta>

🎯 *MISSÕES & CONQUISTAS*
🌸 ${p}missao
🌸 ${p}missoes
🌸 ${p}conquistas
🌸 ${p}xp
🌸 ${p}nivel
🌸 ${p}topxp

💰 *GOLD*
🌸 ${p}checkin
🌸 ${p}trabalhar
🌸 ${p}roubar @pessoa
🌸 ${p}bonus
🌸 ${p}transferir @pessoa <gold>
🌸 ${p}presente @pessoa <presente>
🌸 ${p}inventario
🌸 ${p}topgold

🌷 ${config.BOT_NAME} • diversão, resenha e sistema social 🌷`;
  await sock.sendMessage(from, { text: resp }, { quoted: msg });
}
module.exports = { brincadeiras };
