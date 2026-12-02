<div align="center">

<img src="docs/banner.gif" alt="NAGATORO V5 — bot de WhatsApp gratuito" width="100%">

# 💜 NAGATORO V5

### *Se aguenta, fica. Se não aguenta, some.* 😏

**Bot de WhatsApp debochado, completo e feito pra grupos — com IA, música, jogos por botão, proteção pesada e economia própria.**

![Versão](https://img.shields.io/badge/versão-V5-9b5de5?style=for-the-badge)
![Comandos](https://img.shields.io/badge/comandos-293%2B-f72585?style=for-the-badge)
![Node](https://img.shields.io/badge/Node.js-20%2B-06d6a0?style=for-the-badge&logo=node.js&logoColor=white)
![Baileys](https://img.shields.io/badge/Baileys-v7-00b4d8?style=for-the-badge)
![Termux](https://img.shields.io/badge/Termux-pronto-ffd166?style=for-the-badge&logo=android&logoColor=black)
![Licença](https://img.shields.io/badge/licença-gratuita%20•%20não%20comercial-ff2e63?style=for-the-badge)
![Preço](https://img.shields.io/badge/preço-R%24%200%2C00-06d6a0?style=for-the-badge)

👑 Criado por **Doctor Valeyard C'rizz Lunático**

[📢 Canal oficial no WhatsApp](https://whatsapp.com/channel/0029VbEHp6CFHWpymLOJGZ28)

<br>

<img src="docs/demo.gif" alt="Demonstração da Nagatoro no WhatsApp" width="320">

</div>

---

> [!WARNING]
> ## 🚫 VERSÃO 100% GRATUITA — PROIBIDO ALUGAR OU VENDER
> Esta versão da Nagatoro é **de graça para todo mundo**. É **proibido alugar, vender ou cobrar** por ela (nem "taxa de instalação", nem "aluguel por grupo").
>
> 💬 **Alguém te cobrou por este bot? Você foi enganado.** Avise o criador pelo [canal oficial](https://whatsapp.com/channel/0029VbEHp6CFHWpymLOJGZ28).
>
> O menu do bot mostra esse aviso automaticamente. Veja a [licença completa](LICENSE).

---

## 📑 Sumário

- [✨ O que a Nagatoro faz](#-o-que-a-nagatoro-faz)
- [📲 Instalar no Termux (1 comando)](#-instalar-no-termux-1-comando)
- [🔄 Atualizar sem perder nada](#-atualizar-sem-perder-nada)
- [🔗 Conectar o WhatsApp](#-conectar-o-whatsapp)
- [⚙️ Configurar](#️-configurar)
- [☁️ Rodar em hospedagem (Pterodactyl)](#️-rodar-em-hospedagem-pterodactyl)
- [📋 Como funcionam os menus](#-como-funcionam-os-menus)
- [📚 Todos os comandos](#-todos-os-comandos)
- [🛡️ Proteções do grupo](#️-proteções-do-grupo)
- [🎮 Jogos por botão](#-jogos-por-botão)
- [📁 Estrutura do projeto](#-estrutura-do-projeto)
- [🧰 Problemas comuns](#-problemas-comuns)
- [🖼️ Galeria](#️-galeria)
- [⚖️ Uso responsável](#️-uso-responsável)
- [📜 Licença](#-licença)

---

## ✨ O que a Nagatoro faz

| | Recurso | Resumo |
|:-:|:--|:--|
| 🤖 | **IA com personalidade** | Conversa debochada e esperta, responde quando chamam o nome dela, bom dia/boa noite ou marcação. |
| 🎶 | **Música e vídeo** | `$play nome` com card próprio, áudio, vídeo, letra e Spotify — tudo por botão. |
| 📲 | **Downloads** | TikTok, Instagram, Kwai, Pinterest, Mediafire, Spotify, SoundCloud. |
| 🖼️ | **Figurinhas** | Figurinha de foto/vídeo (até com som), `$rename`, `$take`, ATTP. |
| 🖌️ | **Filtros e efeitos** | 8 filtros de foto, câmera lenta/rápida/reversa e 33 efeitos de voz. |
| 🕹️ | **Jogos por botão** | Cometa (cartas), Pescaria, jogo da velha, pedra-papel-tesoura, cassino, dado. |
| 💰 | **Economia (Gold)** | Daily, trabalho, banco, loja, missões, duelo e rankings. |
| 🛡️ | **Proteção pesada** | Anti-link, anti-trava, anti-mídia por tipo, anti-flood, anti-fake, lista negra e mais. |
| 📢 | **Visual de canal** | Menus e play saem como *“Encaminhada”* do canal, com a fotinho do bot marcada. |
| ⏰ | **Automação** | Mensagens programadas, gatilhos de resposta, boas-vindas, saída, relatórios. |

---

## 📲 Instalar no Termux (1 comando)

> 📌 Baixe o **Termux pelo F-Droid** (o da Play Store é antigo e dá erro).

Copie **tudo** e cole no Termux:

```bash
pkg update -y && pkg upgrade -y && pkg install -y nodejs-lts git ffmpeg python && git clone https://github.com/DOCTOR-VALEYARD/nagatoro.js nagatoro && cd nagatoro && npm start
```

**O que esse comando faz, passo a passo:**

1. 🔄 Atualiza o Termux.
2. 📦 Instala **Node.js**, **Git**, **FFmpeg** (figurinhas, voz, vídeo) e **Python** (download de música).
3. 📥 Baixa a Nagatoro na pasta **`nagatoro`**.
4. ▶️ Roda `npm start`, que **instala sozinho todos os módulos** e já liga o bot.

**Para ligar de novo depois** (ex.: fechou o Termux):

```bash
cd ~/nagatoro && npm start
```

---

## 🔄 Atualizar sem perder nada

Já tem a Nagatoro (mesmo uma versão antiga)? Cole este comando:

```bash
pkg install -y unzip curl >/dev/null 2>&1; cd ~/nagatoro && cp -f config.js $HOME/.config-nagatoro.bak 2>/dev/null; curl -L -o $HOME/.naga.zip https://github.com/DOCTOR-VALEYARD/nagatoro.js/archive/refs/heads/main.zip && rm -rf $HOME/.naga && unzip -oq $HOME/.naga.zip -d $HOME/.naga && cp -rf $HOME/.naga/nagatoro.js-main/. ~/nagatoro/ && cp -f $HOME/.config-nagatoro.bak config.js 2>/dev/null; rm -rf $HOME/.naga $HOME/.naga.zip && npm start
```

**✅ O que fica do jeito que está (não apaga):**

| Pasta / arquivo | O que guarda |
|:--|:--|
| `auth_info/` | 🔐 A sessão do WhatsApp (não precisa conectar de novo) |
| `database/` | ⚙️ Configurações feitas pelo bot (`$configurar-bot`, antis) |
| `src/dados/` | 💾 Dados dos grupos, ranking, Gold, histórico |
| `config.js` | 🔧 Seu prefixo, número de dono e chaves |

**🆕 O que é trocado:** só os arquivos do bot (comandos, menus, correções).

> 💡 Se você baixou pelo `git clone`, também pode usar: `cd ~/nagatoro && git pull && npm start`
> (se o `git pull` reclamar do `config.js`, use o comando de cima — ele guarda o seu).

---

## 🔗 Conectar o WhatsApp

Na primeira vez que liga, o bot pergunta:

```
[ 1 ] 📲 — USAR QR CODE
[ 2 ] 🔢 — USAR CÓDIGO DE PAREAMENTO
```

- **1 · QR Code:** aparece um QR no Termux. No celular do bot: *WhatsApp → Aparelhos conectados → Conectar aparelho* e escaneie.
- **2 · Código (recomendado no celular):** digite o número do bot com DDI e DDD (ex.: `5516999998888`). Aparece um código de 8 letras. No WhatsApp do bot: *Aparelhos conectados → Conectar aparelho → Conectar com número de telefone* e digite o código.

> 🔐 A sessão fica salva em `auth_info/`. **Nunca compartilhe essa pasta** — quem tiver ela controla o número.

---

## ⚙️ Configurar

Abra o arquivo de configuração:

```bash
cd ~/nagatoro && nano config.js
```

| Campo | Para que serve | Exemplo |
|:--|:--|:--|
| `PREFIX` | Símbolo antes dos comandos | `"$"` |
| `OWNER_NAME` | Seu nome (aparece nos menus) | `"Seu Nome"` |
| `OWNER_NUMBER` | **Seu número** (vira dono do bot) | `"5516999998888"` |
| `OWNER_LID` | Seu LID (descubra com `$meuid`) | `"2605..."` |
| `BOT_NAME` | Nome do bot | `"NAGATORO"` |
| `CANAL_LINK` / `CANAL_ID` | Canal das mensagens “Encaminhadas” | já vem preenchido |
| `AI_CHAVES` | Chaves grátis de IA (opcional, deixa mais rápida) | Groq · Gemini · OpenRouter · Mistral |

> No `nano`: edite, depois **CTRL + O**, **Enter** (salvar) e **CTRL + X** (sair).
> Muita coisa também dá pra mudar **pelo próprio bot**, sem mexer em arquivo: `$configurar-bot`.

**🔑 Chaves de IA (opcional, grátis):** sem chave a IA já funciona pelas IAs gratuitas. Com chave ela fica mais rápida:

| Serviço | Onde pegar |
|:--|:--|
| Groq | console.groq.com/keys |
| Gemini | aistudio.google.com/app/apikey |
| OpenRouter | openrouter.ai/keys |
| Mistral | console.mistral.ai/api-keys |
| YouTube (views no play) | console.cloud.google.com → YouTube Data API v3 |

---

## ☁️ Rodar em hospedagem (Pterodactyl)

1. Crie um servidor **Node.js 20+**.
2. Envie os arquivos do repositório (ou use o link do repositório, se o painel tiver “Git”).
3. Comando de inicialização: **`npm start`** — ele instala os módulos sozinho.
4. No primeiro start, escolha **2 (código)** no console e conecte pelo número.

> ✅ O bot roda 24h na hospedagem, sem depender do celular.

---

## 📋 Como funcionam os menus

```
$menu
 └─ 🎠 Carrossel com 2 cards
     ├─ 📋 MENU    → botão ABRIR MENU → início do menu
     └─ 😈 ZOAÇÃO  → botão ME ZOA     → a Nagatoro te zoa
```

O **início** mostra bot, dono, prefixo, grupo, membros, quem pediu, cargo e total de comandos — e a lista dos menus. A partir daí é só **digitar** o menu:

| Menu | Comando | Quem vê |
|:--|:--|:--|
| 👥 Menu Membros | `$menumembros` | Todo mundo |
| 🎵 Menu Mídias | `$menumidias` | Todo mundo |
| 🎙️ Menu Voz | `$menuvoz` | Todo mundo |
| 🎭 Menu Brincadeiras | `$menubrincadeiras` | Todo mundo |
| 🕹️ Menu Jogos | `$menujogos` | Todo mundo |
| 💰 Menu Gold | `$menugold` | Todo mundo |
| 🛡️ Menu ADM | `$menuadm` | 🔒 Só ADM |
| 👑 Menu Dono | `$menudono` | 👑 Só o dono |
| 📜 Menu Completo | `$menucompleto` | Todos os menus de uma vez |

> 📱 Os menus foram feitos pensando em quem usa **fonte grande**: um item embaixo do outro, linhas curtas, nada amontoado.
> ⌨️ Funciona **com ou sem prefixo** (`menu`, `menuadm`…) — é sempre o mesmo menu.

---

## 📚 Todos os comandos

> Toque em cada menu para abrir a lista completa. Todos usam o prefixo **`$`** (troque no `config.js`).
> **Como usar:** `›` é o que você manda junto · *responde* = marque a mensagem/mídia.

<details>
<summary><b>👥 Menu Membros</b> — <code>$menumembros</code> · Ferramentas do dia a dia, perfil, ranking e contato.</summary>


#### 🛠️ FERRAMENTAS

| Comando | Como usar | O que faz |
|:--|:--|:--|
| `$calc` | conta | Calculadora · ex.: 5*3+2 |
| `$traduzir` | idioma texto | Tradutor · ex.: en bom dia |
| `$wiki` | assunto | Resumo da Wikipédia |
| `$tempo` | cidade | Clima agora e previsão |
| `$noticias` | assunto | Plantão de notícias |
| `$esporte_noticias` | — | Notícias de esporte |
| `$celular` | modelo | Ficha técnica do celular |
| `$encurtar` | link | Encurta um link |
| `$qrcode` | texto ou link | Gera um QR Code |
| `$base64` | texto | Codifica/decodifica Base64 |
| `$md5` | texto | Gera o hash MD5 |
| `$spoiler` | texto | Esconde o texto em spoiler |
| `$cep` | número | Rua, bairro e cidade do CEP |
| `$ddd` | número | Estado e cidades do DDD |
| `$nick` | nome | Seu nome em 16 estilos |
| `$meuid` | — | Mostra seu ID e o do grupo |
| `$info` | — | Informações do grupo |
| `$reagir` | emoji | Reage na mensagem marcada |
| `$ping` | — | Velocidade da Nagatoro |

#### 💤 AFK & ANOTAÇÕES

| Comando | Como usar | O que faz |
|:--|:--|:--|
| `$afk` | motivo | Fica ausente (avisa quem te marcar) |
| `$voltei` | — | Sai do AFK |
| `$notas` | — | Anotações do grupo |
| `$nota` | título | Mostra uma anotação |

#### 👤 PERFIL & RANKING

| Comando | Como usar | O que faz |
|:--|:--|:--|
| `$perfil` | @pessoa | Card do seu perfil |
| `$registrar` | nome/idade | Faz seu registro |
| `$delregistro` | — | Apaga seu registro |
| `$inforegistrar` | — | Como funciona o registro |
| `$infoperfil` | — | O que aparece no perfil |
| `$conquistas` | — | Suas conquistas |
| `$rank` | — | Ranking de quem mais fala |
| `$top10` | — | Top 10 do grupo |
| `$rankativo` | — | Os mais ativos |
| `$rankinativos` | — | Quem só observa |
| `$tabela` | — | Tabela de pontos do grupo |
| `$atividades` | — | Sua atividade no grupo |
| `$resumo` | — | Resumo do grupo |
| `$historico` | — | Histórico do grupo |
| `$membros` | — | Lista de membros |
| `$botstatus` | — | Status da Nagatoro |
| `$infobot` | — | Informações do bot |

#### 💬 FALE COM A GENTE

| Comando | Como usar | O que faz |
|:--|:--|:--|
| `$dono` | — | Contato do meu criador |
| `$bot` | — | Chama a Nagatoro |
| `$avalie` | nota | Avalia o bot |
| `$sugestao` | texto | Manda uma sugestão |
| `$bug` | texto | Avisa de um erro |

</details>

<details>
<summary><b>🎵 Menu Mídias</b> — <code>$menumidias</code> · Música, vídeo, downloads, figurinhas, arte e filtros.</summary>


#### 🎶 MÚSICA & VÍDEO

| Comando | Como usar | O que faz |
|:--|:--|:--|
| `$play` | nome | Baixa música ou vídeo |
| `$video` | nome | Baixa o vídeo direto |
| `$musica-aleatoria` | — | Eu escolho a música |
| `$dvcl-yt` | nome ou link | Áudio do YouTube em MP3 |
| `$letra` | nome | Mostra a letra da música |
| `$tomp3` | responde vídeo | Tira o áudio do vídeo |

#### 📲 DOWNLOADS

| Comando | Como usar | O que faz |
|:--|:--|:--|
| `$tiktok` | link | TikTok sem marca d'água |
| `$instagram` | link | Reels, foto e vídeo |
| `$kwai` | link | Vídeo do Kwai |
| `$pinterest` | link ou nome | Foto e vídeo do Pinterest |
| `$mediafire` | link | Baixa arquivo do MediaFire |
| `$spotifyinfo` | nome ou link | Informações de uma música |
| `$spotifybaixar` | link ou nome | Baixa música do Spotify |
| `$soundbaixar` | link ou nome | Baixa do SoundCloud |
| `$buscarimagem` | assunto | Pesquisa e envia imagens |
| `$animebuscar` | nome | Pesquisa anime (nota e sinopse) |
| `$hospedar` | responde arquivo | Hospeda e gera o link |

#### 🖼️ FIGURINHAS

| Comando | Como usar | O que faz |
|:--|:--|:--|
| `$s` | responde foto/vídeo | Vira figurinha |
| `$sf` | responde foto | Figurinha sem fundo |
| `$toimg` | responde figurinha | Figurinha vira imagem |
| `$gif` | responde figurinha | Figurinha animada vira GIF |
| `$attp` | texto | Texto piscando colorido |
| `$attp2` | texto | Texto arco-íris |
| `$attp3` | texto | Texto neon pulsante |
| `$attp4` | texto | Texto digitando |
| `$attp5` | texto | Texto em onda |
| `$addfigurinha` | nome | Salva figurinha c/ nome |
| `$rename` | pacote \| autor | Renomeia a figurinha marcada |
| `$take` | responde figurinha | Põe seu nome na figurinha |

#### 🎨 ARTE & IA

| Comando | Como usar | O que faz |
|:--|:--|:--|
| `$gerarimagem` | descrição | A IA desenha pra você |
| `$logos` | texto | Cria um logo com seu nome |
| `$artenome` | nome | Seu nome em arte |
| `$artenomegif` | nome | Seu nome em arte animada |
| `$efeitos` | responde foto | Efeitos na foto |
| `$meme` | assunto | Manda um meme |

#### 🖌️ FILTROS DE FOTO

| Comando | Como usar | O que faz |
|:--|:--|:--|
| `$desfocar` | responde foto | Embaça |
| `$espelho` | responde foto | Espelha |
| `$pretobranco` | responde foto | Preto e branco |
| `$negativo` | responde foto | Cores invertidas |
| `$realcar` | responde foto | Mais cor |
| `$sepia` | responde foto | Foto antiga |
| `$girarfoto` | responde foto | Gira 90° |
| `$preso` | responde foto | Atrás das grades |

#### 🎬 EFEITOS DE VÍDEO

| Comando | Como usar | O que faz |
|:--|:--|:--|
| `$videolento` | responde vídeo | Câmera lenta |
| `$videorapido` | responde vídeo | Acelerado 2x |
| `$videoreverso` | responde vídeo | De trás pra frente |

</details>

<details>
<summary><b>🎙️ Menu Voz</b> — <code>$menuvoz</code> · Voz falada e efeitos de áudio (responda um áudio).</summary>


#### 🎙️ VOZ

| Comando | Como usar | O que faz |
|:--|:--|:--|
| `$gtts` | texto | Texto vira áudio |
| `$voz` | texto | Texto vira voz escolhida |

#### 🎚️ EFEITOS DE ÁUDIO

> responde um áudio → `$esquilo` · `$grave` · `$demonio` · `$robo` · `$eco` · `$nightcore` · `$rapido` · `$lento` · `$radio` · `$masculino` · `$feminino` · `$crianca` · `$bebe` · `$idoso` · `$gigante` · `$caverna` · `$banheiro` · `$igreja` · `$estadio` · `$tunel` · `$agua` · `$megafone` · `$walkie` · `$telefone` · `$alien` · `$fantasma` · `$bebado` · `$8bit` · `$distorcao` · `$reverso` · `$coral` · `$dueto` · `$vaporwave`


</details>

<details>
<summary><b>🎭 Menu Brincadeiras</b> — <code>$menubrincadeiras</code> · Brincadeiras, medidores, interação e social.</summary>


#### 🎭 BRINCADEIRAS

| Comando | Como usar | O que faz |
|:--|:--|:--|
| `$brincadeiras` | on/off | Menu · ADM liga/desliga |
| `$pixel` | @pessoa | Boneco pixel de alguém |
| `$cutucar` | @pessoa | Cutuca alguém |
| `$aleatory` | opções | Escolhe entre opções |
| `$sortear` | — | Sorteia alguém do grupo |
| `$sorteionumero` | 1 100 | Número aleatório |
| `$chance` | algo | Qual a chance de... |
| `$signo` | signo | Horóscopo do signo |
| `$signos` | — | Horóscopo dos 12 signos |
| `$simi` | texto | Conversa com a Simi |
| `$enquete` | pergunta \| opções | Cria uma enquete |
| `$versiculo` | — | Um versículo da Bíblia |
| `$frase` | — | Frase motivacional |

#### 👊 INTERAÇÃO

| Comando | Como usar | O que faz |
|:--|:--|:--|
| `$tapa` | @pessoa | Dá um tapa |
| `$matar` | @pessoa | Elimina (de brincadeira) |
| `$beijar` | @pessoa | Dá um beijo |
| `$abracar` | @pessoa | Dá um abraço |
| `$chute` | @pessoa | Dá um chute |

#### 📊 MEDIDORES

| Comando | Como usar | O que faz |
|:--|:--|:--|
| `$belezura` | [@pessoa] | Nível de beleza (GIF) |
| `$petometro` | [@pessoa] | % de petismo, de zoeira (GIF) |
| `$heterometro` | [@pessoa] | % fictícia de hétero (GIF) |
| `$bafo` | [@pessoa] | Nível de bafo (GIF) |
| `$patriotometro` | [@pessoa] | Nível de patriotismo (GIF) |
| `$chifrometro` | [@pessoa] | Nível de chifre (GIF) |
| `$gadoalerta` | [@pessoa] | Nível de gado (GIF) |
| `$qibaixo` | [@pessoa] | QI de zoeira (GIF) |
| `$cabaçometro` | [@pessoa] | Nível de cabaço (GIF) |
| `$comunometro` | [@pessoa] | % de comunismo, de zoeira (GIF) |
| `$saldometro` | [@pessoa] | Nível de pobreza, humor (GIF) |
| `$chadscore` | [@pessoa] | Nível de Gigachad (GIF) |
| `$parasita` | [@pessoa] | Nível de parasita (GIF) |

#### 🎯 ZOEIRA EXTRA

| Comando | Como usar | O que faz |
|:--|:--|:--|
| `$radar` | — | Radar de solteiros do grupo (GIF) |
| `$tomate` | @pessoa | Tomatada em alguém (GIF) |
| `$ovada` | @pessoa | Ovada em alguém (GIF) |
| `$zumbido` | [@pessoa] | Muriçoca no ouvido (GIF) |
| `$realidade` | [@pessoa] | Realidade x sonhos (GIF) |

#### 💞 SOCIAL

| Comando | Como usar | O que faz |
|:--|:--|:--|
| `$amizade` | @pessoa | Nível da amizade |
| `$compatibilidade` | @pessoa | Compatibilidade de vocês |
| `$dupla` | — | Sorteia uma dupla |
| `$casal` | — | Sorteia um casal do grupo |
| `$casamento` | @pessoa | Pede em casamento |
| `$meucasal` | — | Seu casal |
| `$divorcio` | — | Pede o divórcio |
| `$familia` | @pessoa | Adota na família |
| `$familias` | — | Famílias do grupo |
| `$topcasais` | — | Ranking de casais |
| `$topamizade` | — | Ranking de amizades |

</details>

<details>
<summary><b>🕹️ Menu Jogos</b> — <code>$menujogos</code> · Jogos com botões: Cometa, Pescaria, velha, quiz e mais.</summary>


#### 🕹️ JOGOS

| Comando | Como usar | O que faz |
|:--|:--|:--|
| `$jogos` | — | Lista dos jogos pra escolher |
| `$crush` | — | Gemas no espaço |
| `$rankcrush` | — | Ranking do Espaço Crush |
| `$jogodavelha` | @pessoa | Jogo da velha |
| `$forca` | — | Jogo da forca |
| `$quiz` | — | Quiz de perguntas |
| `$adivinha` | — | Adivinhe a palavra |
| `$roleta` | — | Roleta da sorte |
| `$ppt` | — | Pedra, papel e tesoura (botões) |
| `$cassino` | — | Caça-níquel (só diversão) |
| `$rolardado` | [lados] [qtd] | Rola dado |

#### ☄️ COMETA (CARTAS)

| Comando | Como usar | O que faz |
|:--|:--|:--|
| `$cometa` | — | Jogo de cartas (tudo por botão) |
| `$regrascometa` | — | Regras do Cometa |
| `$topcometa` | — | Ranking do Cometa |

#### 🎣 PESCARIA

| Comando | Como usar | O que faz |
|:--|:--|:--|
| `$pescaria` | — | Pesca um peixe |
| `$meuaquario` | — | Seus peixes |
| `$venderpeixes` | — | Vende e ganha Gold |
| `$toppescadores` | — | Ranking da pesca |

</details>

<details>
<summary><b>💰 Menu Gold</b> — <code>$menugold</code> · Economia: carteira, banco, loja, missões e ranking.</summary>


#### 💰 CARTEIRA

| Comando | Como usar | O que faz |
|:--|:--|:--|
| `$gold` | — | Seu ouro |
| `$saldo` | — | Seu saldo |
| `$moedas` | — | Suas moedas |
| `$extrato` | — | Seu extrato |
| `$inventario` | — | Seus itens |

#### ⛏️ GANHAR OURO

| Comando | Como usar | O que faz |
|:--|:--|:--|
| `$daily` | — | Prêmio diário |
| `$checkin` | — | Check-in do dia |
| `$checkinauto` | — | Check-in automático |
| `$trabalhar` | — | Trabalha e ganha ouro |
| `$caca` | — | Sai pra caçar e ganhar |
| `$bonus` | — | Pega o bônus |
| `$premio` | — | Pega o prêmio |
| `$missoes` | — | Missões do dia |
| `$missao` | — | Sua missão atual |

#### 🏦 BANCO

| Comando | Como usar | O que faz |
|:--|:--|:--|
| `$depositar` | valor | Guarda no banco |
| `$sacar` | valor | Tira do banco |
| `$transferir` | @pessoa valor | Manda ouro pra alguém |
| `$roubar` | @pessoa | Tenta roubar alguém |
| `$duelo` | @pessoa valor | Duelo valendo ouro |

#### 🛍️ LOJA & PRESENTES

| Comando | Como usar | O que faz |
|:--|:--|:--|
| `$loja` | — | Loja de itens |
| `$gastar` | — | Ostenta e gasta tudo |
| `$presente` | @pessoa | Dá um presente |
| `$presentes` | — | Presentes que você ganhou |
| `$resgatar` | código | Resgata um código |
| `$token` | código | Resgata um token |

#### 🏆 RANKING & NÍVEL

| Comando | Como usar | O que faz |
|:--|:--|:--|
| `$xp` | — | Seu XP |
| `$nivel` | — | Seu nível |
| `$topgold` | — | Os mais ricos |
| `$topxp` | — | Os de maior XP |

</details>

<details>
<summary><b>🛡️ Menu ADM</b> — <code>$menuadm</code> · Só administradores do grupo.</summary>


#### 👮 MEMBROS

| Comando | Como usar | O que faz |
|:--|:--|:--|
| `$ban` | @pessoa | Remove do grupo |
| `$kick` | @pessoa | Remove do grupo |
| `$add` | número | Adiciona no grupo |
| `$promover` | @pessoa | Dá ADM |
| `$rebaixar` | @pessoa | Tira o ADM |
| `$mute` | @pessoa tempo | Silencia alguém |
| `$unmute` | @pessoa | Tira o silêncio |
| `$warn` | @pessoa | Dá advertência |
| `$unwarn` | @pessoa | Tira advertência |
| `$advertidos` | — | Lista de advertidos |
| `$mutados` | — | Lista de mutados |
| `$infoadv` | — | Como funciona a advertência |
| `$infomute` | — | Como funciona o mute |

#### 📢 AVISOS & MARCAÇÃO

| Comando | Como usar | O que faz |
|:--|:--|:--|
| `$marcar` | texto | Marca todo mundo |
| `$hidetag` | texto | Marca todos escondido |
| `$citar` | texto | Marca todos citando |
| `$aviso` | texto | Aviso oficial no grupo |
| `$fixar` | responde msg | Fixa a mensagem |
| `$adms` | — | Chama os ADMs |
| `$limpar` | responde msg | Apaga a mensagem |

#### 📝 ANOTAÇÕES & PROGRAMADAS

| Comando | Como usar | O que faz |
|:--|:--|:--|
| `$anotar` | titulo \| texto | Salva anotação do grupo |
| `$tirarnota` | título | Apaga anotação |
| `$programar` | texto / tempo | Mensagem programada |
| `$programadas` | — | Lista as programadas |
| `$cancelarprog` | número | Cancela programada |

#### 💬 GATILHOS

| Comando | Como usar | O que faz |
|:--|:--|:--|
| `$addgatilho` | palavra \| resposta | Resposta automática |
| `$gatilhos` | — | Lista os gatilhos |
| `$delgatilho` | palavra | Apaga gatilho |

#### 🔐 GRUPO

| Comando | Como usar | O que faz |
|:--|:--|:--|
| `$abrir` | ou 06:00 | Abre o grupo (ou todo dia) |
| `$fechar` | ou 00:00 | Fecha o grupo (ou todo dia) |
| `$horario` | — | Abrir/fechar no horário |
| `$somenteadm` | — | Só ADM mexe nos dados |
| `$statusadm` | — | Status das proteções |
| `$regras` | — | Regras do grupo |
| `$grupo` | — | Configurações do grupo |
| `$convite` | — | Link de convite |
| `$blockcmd` | comando | Bloqueia comando no grupo |
| `$unblockcmd` | comando | Libera comando |
| `$listablock` | — | Comandos bloqueados |

#### 🛡️ PROTEÇÕES

| Comando | Como usar | O que faz |
|:--|:--|:--|
| `$antilink` | on/off | Apaga link de grupo |
| `$antinota` | on/off | Bloqueia nota/status |
| `$antiloc` | on/off | Bloqueia localização |
| `$antidoc` | on/off | Bloqueia documento |
| `$antinudes` | on/off | Bloqueia nudes |
| `$antinsfw` | on/off | Anti-pornografia |
| `$antifake` | on/off | Bloqueia número de fora |
| `$antipalavrao` | on/off | Apaga palavrão |
| `$antispam` | on/off | Anti-spam |
| `$antiflood` | on/off | Anti-flood |
| `$antip` | on/off | Anti-pornografia avançado |
| `$antib` | on/off | Anti-trava |
| `$antir` | on/off | Anti-repetição |
| `$antig` | on/off | Anti mensagem em massa |
| `$mencao` | on/off | Anti-marcação em massa |

#### 🚫 ANTI-MÍDIA

| Comando | Como usar | O que faz |
|:--|:--|:--|
| `$antimidia` | — | Painel do anti-mídia |
| `$antiimg` | on/off | Apaga foto de membro |
| `$antivideo` | on/off | Apaga vídeo de membro |
| `$antiaudio` | on/off | Apaga áudio de membro |
| `$antisticker` | on/off | Apaga figurinha de membro |
| `$anticontato` | on/off | Apaga contato compartilhado |
| `$antipix` | on/off | Apaga cobrança/pagamento |
| `$antiproduto` | on/off | Apaga produto do catálogo |
| `$antievento` | on/off | Apaga convite de evento |

#### 🚷 LISTA NEGRA

| Comando | Como usar | O que faz |
|:--|:--|:--|
| `$autoban` | on/off | Remove a lista negra |
| `$lista` | @pessoa | Põe na lista negra |
| `$tirarlista` | @pessoa | Tira da lista negra |
| `$logban` | — | Histórico de banidos |

#### ⚙️ AUTOMÁTICOS

| Comando | Como usar | O que faz |
|:--|:--|:--|
| `$bemvindo` | on/off | Boas-vindas com card |
| `$sair` | on/off | Aviso de quem saiu |
| `$saudacao` | on/off | Responde bom dia/boa noite |
| `$antiamor` | on/off | Corta o grude no grupo |
| `$aceitar` | on/off | Aceita pedidos de entrada |
| `$cagueta` | on/off | Avisa mudança de ADM |
| `$x9` | on/off | Mostra o que apagarem |
| `$ia` | on/off | IA da Nagatoro no chat |
| `$dvcl-auto` | on/off | Auto-resposta sem prefixo |
| `$dvcl1` | — | Liga a auto-resposta |
| `$dvcl0` | — | Desliga a auto-resposta |
| `$level` | on/off | Sistema de level |
| `$reacao` | on/off | Reação automática |
| `$saidas` | — | Quem saiu do grupo |
| `$plantao` | on/off | Alerta de notícia urgente |
| `$relatoriodiario` | — | Relatório do dia ao fechar |
| `$manutencao` | on/off | Modo manutenção |
| `$modulos` | — | Módulos ligados no grupo |
| `$limparbot` | — | Limpa as mensagens do bot |

</details>

<details>
<summary><b>👑 Menu Dono</b> — <code>$menudono</code> · Só o dono do bot.</summary>


#### 🚫 ALUGUEL

> Esta é a **versão gratuita**: aqui **não existe sistema de aluguel** e o bot funciona em todos os grupos. É proibido alugar ou vender esta versão ([LICENSE](LICENSE)).

| Comando | Como usar | O que faz |
|:--|:--|:--|
| `$listagrupos` | — | Todos os grupos do bot |

#### 🔧 CONTROLE DO BOT

| Comando | Como usar | O que faz |
|:--|:--|:--|
| `$ligar` | — | Liga o bot |
| `$desligar` | — | Desliga o bot |
| `$restart` | — | Reinicia o bot |
| `$configurar-bot` | — | Painel de configuração |
| `$ativar` | — | Painel de xingamentos |
| `$modonatal` | 1/0/auto | Clima de Natal |
| `$broadcast` | texto | Manda pra todos os grupos |
| `$backup` | — | Backup dos dados |
| `$configaniversario` | — | Configura aniversários |
| `$configaniversario-reset` | — | Zera os aniversários |
| `$antiligar` | on/off | Recusa ligação pro bot |
| `$idcanal` | link | ID do canal (encaminhado) |

</details>


---

## 🛡️ Proteções do grupo

Tudo liga e desliga **por grupo**, só ADM:

| Proteção | O que faz |
|:--|:--|
| 🔗 `$antilink` | Apaga link de outros grupos e pune quem mandou |
| 🧨 Anti-trava | Detecta e apaga mensagens que travam o WhatsApp (sempre ligado) |
| 🚫 `$antiimg` · `$antivideo` · `$antiaudio` · `$antisticker` · `$anticontato` | Apaga o tipo de mídia que você bloquear |
| 💸 `$antipix` · 🛍️ `$antiproduto` · 📅 `$antievento` | Apaga cobrança, catálogo e convite de evento |
| 🌊 `$antiflood` · `$antispam` | Segura quem manda mensagem demais |
| 🎭 `$antifake` | Remove números de fora do Brasil |
| 🔞 `$antinudes` · `$antinsfw` | Bloqueia conteúdo adulto |
| 🚷 `$autoban` · `$lista` | Lista negra: quem está nela é removido ao entrar |
| ⛔ `$blockcmd` | Bloqueia um comando só naquele grupo |
| 📵 `$antiligar` | (dono) Recusa ligação para o número do bot |

> ⚠️ Para apagar mensagens e remover pessoas, **o bot precisa ser ADM** do grupo.

---

## 🎮 Jogos por botão

Nos jogos de escolha você **não digita**: toca nos botões.

| Jogo | Como começa | Como joga |
|:--|:--|:--|
| ☄️ **Cometa** (cartas, 2–8 pessoas) | `$cometa` | ENTRAR · COMEÇAR no grupo; as cartas chegam no PV com **JOGAR CARTA**, **COMPRAR** e **PASSAR**. Curinga escolhe a cor no botão. Quem ganha leva Gold. |
| 🎣 **Pescaria** | `$pescaria` | PESCAR DE NOVO · MEU AQUÁRIO · VENDER PEIXES (vira Gold) |
| ⭕ **Jogo da velha** | `$jogodavelha @pessoa` | Escolhe a casa no botão |
| ✊ **Pedra, papel e tesoura** | `$ppt` | PEDRA · PAPEL · TESOURA |
| 🎰 **Cassino** · 🎲 **Dado** | `$cassino` · `$rolardado` | GIRAR / ROLAR DE NOVO |
| 🔤 Forca · ❓ Quiz · 🔢 Adivinha | `$forca` · `$quiz` · `$adivinha` | Esses você **digita** a resposta |

> 🎮 ADM liga/desliga brincadeiras e jogos com o botão que aparece embaixo do `$menubrincadeiras` e do `$menujogos` (ou `$brincadeiras on/off`).

---

## 🖼️ Galeria

<div align="center">

| Entrada no grupo | Saída do grupo | Subiu de nível |
|:--:|:--:|:--:|
| <img src="src/midias/cards/entrada.png" width="260"> | <img src="src/midias/cards/saida.png" width="260"> | <img src="src/midias/cards/levelup.png" width="260"> |
| **Menu de mídias** | **Casal do dia** | **Pedido recusado** |
| <img src="src/midias/cards/midias.png" width="260"> | <img src="src/midias/cards/casal.png" width="260"> | <img src="src/midias/cards/recusada.png" width="260"> |

*Os cards são montados na hora com a foto de perfil de quem entrou, saiu ou subiu de nível.*

</div>

---

## 📁 Estrutura do projeto

```
nagatoro/
├── nagatoro.js        → cérebro do bot (conexão + todos os comandos)
├── config.js          → suas configurações
├── start.js           → tela de início no console
├── LICENSE            → 📜 licença (grátis, proibido alugar/vender)
├── docs/              → 🎞️ banner e GIF do README
├── package.json       → módulos (o npm start instala sozinho)
├── auth_info/         → 🔐 sessão do WhatsApp (criada ao conectar)
├── database/          → ⚙️ configurações salvas pelo bot
└── src/
    ├── dados/         → 💾 dados dos grupos (criado sozinho)
    ├── midias/        → 🖼️ imagens, áudios e fontes do bot
    ├── menu-carrossel/→ 📋 todos os menus
    ├── musica/        → 🎶 play, áudio, vídeo e letra
    ├── cometa/        → ☄️ jogo de cartas
    ├── pescaria/      → 🎣 pescaria
    └── ...            → um módulo por recurso
```

---

## 🧰 Problemas comuns

| Problema | Solução |
|:--|:--|
| `npm: command not found` | Rode `pkg install -y nodejs-lts` |
| Figurinha / voz / vídeo não sai | Rode `pkg install -y ffmpeg` |
| Música não baixa | Rode `pkg install -y python` e tente de novo |
| QR/código não aparece e cai em `WHATSAPP_RECUSOU_CONEXAO (405)` | Já vem corrigido nesta versão. Se ainda acontecer: `cd ~/nagatoro && rm -rf auth_info node_modules && npm start` |
| Código de pareamento dá *"Não foi possível conectar"* | Gere um código novo e digite em até 2 minutos, no WhatsApp **do mesmo número** que aparece no console |
| Bot desconectou / pede QR de novo | Apague a sessão e conecte de novo: `cd ~/nagatoro && rm -rf auth_info && npm start` |
| Erro de módulo depois de atualizar | `cd ~/nagatoro && rm -rf node_modules package-lock.json && npm start` |
| Botões não aparecem | Alguns WhatsApp (Business antigo/modificado) não mostram botões — atualize o WhatsApp |
| Bot não apaga / não remove | Dê **ADM** ao número do bot no grupo |

---

## ⚖️ Uso responsável

- Use em grupos onde o bot foi **autorizado** pelos administradores.
- Não use para spam, golpe ou para incomodar pessoas — isso derruba o número e vai contra as regras do WhatsApp.
- A IA não ensina nada malicioso e corta assunto impróprio.
- Bot não oficial, sem ligação com o WhatsApp/Meta.

---

## 📜 Licença

Este projeto usa uma **licença própria de uso gratuito e não comercial** — leia o arquivo [LICENSE](LICENSE).

| ✅ Pode | ❌ Não pode |
|:--|:--|
| Usar de graça no seu número e nos seus grupos | **Alugar, vender ou cobrar** pelo bot (nem "por grupo", nem "instalação") |
| Modificar para uso próprio | Oferecer o bot como **serviço pago** |
| Compartilhar de graça, com os créditos | **Remover os créditos** ou o aviso de versão gratuita |
| | Dizer que o bot é criação sua |

Quer uma versão **personalizada ou licenciada** para uso comercial? Fale com o criador pelo [canal oficial](https://whatsapp.com/channel/0029VbEHp6CFHWpymLOJGZ28).

---

<div align="center">

### 💜 NAGATORO V5

**Feito com deboche e muito código por Doctor Valeyard C'rizz Lunático** 👑

[📢 Entrar no canal](https://whatsapp.com/channel/0029VbEHp6CFHWpymLOJGZ28)

*Se aguenta, fica. Se não aguenta, some.* 😏

</div>
