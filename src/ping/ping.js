/* =================================================
   🏓 PING DA NAGATORO — card + texto com dados REAIS
   📁 Arquivo: src/ping/ping.js   (card: src/ping/ping-card.js)

   O que é medido de verdade, na hora:
   • Resposta    → quanto o WhatsApp levou pra confirmar a reação 🏓
   • Chegada     → quanto a sua mensagem levou pra chegar no bot
   • RAM / CPU   → o LIMITE do servidor (Pterodactyl/Docker) quando existir,
                   senão a máquina inteira
   • Disco       → espaço usado onde o bot está
   • Online há   → tempo desde que o bot ligou
   • Grupos / comandos
   Se o card der erro, vai só o texto. Se tudo der erro, vai o aviso de falha.
================================================= */
const fs = require("fs");
const os = require("os");
const config = require("../../config");

// ═════════════ 📏 leitura dos limites do servidor (cgroup v2 e v1) ═════════════
function lerNum(arq) {
    try {
        const t = fs.readFileSync(arq, "utf8").trim();
        if (!t || t === "max") return null;
        const n = Number(t.split(/\s+/)[0]);
        return Number.isFinite(n) ? n : null;
    } catch { return null; }
}

function memoria() {
    const total = os.totalmem();
    // limite do container (se for maior que a máquina = sem limite)
    let limite = lerNum("/sys/fs/cgroup/memory.max") ?? lerNum("/sys/fs/cgroup/memory/memory.limit_in_bytes");
    if (limite && limite > total) limite = null;
    if (limite) {
        let usado = lerNum("/sys/fs/cgroup/memory.current") ?? lerNum("/sys/fs/cgroup/memory/memory.usage_in_bytes") ?? process.memoryUsage().rss;
        // tira o cache de arquivo (não é memória presa de verdade)
        try {
            const st = fs.readFileSync("/sys/fs/cgroup/memory.stat", "utf8");
            const cache = Number((st.match(/^inactive_file (\d+)/m) || [])[1] || 0);
            if (cache && cache < usado) usado -= cache;
        } catch {}
        return { usado, total: limite, servidor: true };
    }
    return { usado: total - os.freemem(), total, servidor: false };
}

function nucleosPermitidos() {
    try {
        const [q, p] = fs.readFileSync("/sys/fs/cgroup/cpu.max", "utf8").trim().split(/\s+/);
        if (q !== "max" && Number(q) > 0 && Number(p) > 0) return Number(q) / Number(p);
    } catch {}
    const q = lerNum("/sys/fs/cgroup/cpu/cpu.cfs_quota_us"), p = lerNum("/sys/fs/cgroup/cpu/cpu.cfs_period_us");
    if (q && q > 0 && p) return q / p;
    return null;
}

// uso de CPU medido numa janela de ~600 ms
function lerUsoCgroup() {
    try {
        const n = Number((fs.readFileSync("/sys/fs/cgroup/cpu.stat", "utf8").match(/^usage_usec (\d+)/m) || [])[1]);
        if (n) return n * 1000; // → nanossegundos
    } catch {}
    return lerNum("/sys/fs/cgroup/cpuacct/cpuacct.usage"); // já em nanossegundos
}
function lerProcStat() {
    try {
        const l = fs.readFileSync("/proc/stat", "utf8").split("\n")[0].trim().split(/\s+/).slice(1).map(Number);
        const ocioso = l[3] + (l[4] || 0), total = l.reduce((a, b) => a + b, 0);
        return { ocioso, total };
    } catch { return null; }
}
async function cpu() {
    const cotas = nucleosPermitidos();
    const nucleosMaquina = os.cpus()?.length || 1;
    const a = lerUsoCgroup(), s1 = lerProcStat(), t0 = process.hrtime.bigint();
    await new Promise(r => setTimeout(r, 600));
    const b = lerUsoCgroup(), s2 = lerProcStat(), dt = Number(process.hrtime.bigint() - t0); // ns
    if (cotas && a != null && b != null && b >= a) {
        return { pct: Math.min(100, ((b - a) / dt) / cotas * 100), nucleos: cotas, servidor: true };
    }
    if (s1 && s2 && s2.total > s1.total) {
        return { pct: Math.max(0, Math.min(100, (1 - (s2.ocioso - s1.ocioso) / (s2.total - s1.total)) * 100)), nucleos: nucleosMaquina, servidor: false };
    }
    return { pct: Math.min(100, (os.loadavg()[0] / nucleosMaquina) * 100), nucleos: nucleosMaquina, servidor: false };
}

function disco() {
    try {
        const st = fs.statfsSync(process.cwd());
        const total = st.blocks * st.bsize, livre = st.bavail * st.bsize;
        if (!total) return null;
        return { usado: total - livre, total };
    } catch { return null; }
}

async function totalGrupos(sock) {
    try {
        const r = await Promise.race([sock.groupFetchAllParticipating(), new Promise((_, rej) => setTimeout(() => rej(new Error("tempo")), 4000))]);
        return Object.keys(r || {}).length;
    } catch { return null; }
}
function totalComandos() {
    try { return require("../menuBotoes/menuBotoes").extrairComandosDoBot().length; } catch { return null; }
}

// ═════════════ 🧮 formatação ═════════════
const pctDe = (u, t) => (t ? Math.max(0, Math.min(100, (u / t) * 100)) : 0);
function tamanho(b) {
    if (b == null) return "?";
    const u = ["B", "KB", "MB", "GB", "TB"]; let i = 0, n = b;
    while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; }
    return `${n.toLocaleString("pt-BR", { maximumFractionDigits: n < 10 && i >= 3 ? 1 : 0 })} ${u[i]}`;
}
function tempoOnline(seg) {
    const d = Math.floor(seg / 86400), h = Math.floor(seg % 86400 / 3600), m = Math.floor(seg % 3600 / 60), s = Math.floor(seg % 60);
    if (d) return `${d}d ${h}h ${m}min`;
    if (h) return `${h}h ${m}min`;
    if (m) return `${m}min ${s}s`;
    return `${s}s`;
}
// barrinha da Nagatoro: ▰ cheio / ▱ vazio, 10 casas
const barra = (pct, n = 10) => { const c = Math.max(0, Math.min(n, Math.round(pct / 100 * n))); return "▰".repeat(c) + "▱".repeat(n - c); };
const corPct = p => p < 60 ? "#39d98a" : p < 85 ? "#f5c542" : "#ff4d7d";
const bolinhaPct = p => p < 60 ? "🟢" : p < 85 ? "🟡" : "🔴";
const num1 = n => Number(n).toLocaleString("pt-BR", { maximumFractionDigits: 1 });

function classificar(ms) {
    if (ms <= 300) return { rotulo: "ULTRA RÁPIDA", cor: "#39d98a", barras: 10, emoji: "⚡", frase: "Rápida assim e você ainda reclama, senpai~" };
    if (ms <= 600) return { rotulo: "RÁPIDA", cor: "#39d98a", barras: 8, emoji: "🚀", frase: "Respondendo antes de você piscar~" };
    if (ms <= 1000) return { rotulo: "ESTÁVEL", cor: "#f5c542", barras: 6, emoji: "✨", frase: "Tô de boa. Nem rápida, nem lerda~" };
    if (ms <= 2000) return { rotulo: "MODERADA", cor: "#ff9f43", barras: 4, emoji: "🐢", frase: "Calma, senpai, tô chegando~" };
    return { rotulo: "LENTA", cor: "#ff4d7d", barras: 2, emoji: "🔴", frase: "Tô meio lenta hoje… deixa a internet respirar, senpai~" };
}

const dataAgora = () => new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).replace(",", " ·");

// ═════════════ 🏓 comando ═════════════
async function ping(sock, msg) {
    const from = msg?.key?.remoteJid;
    if (!from) return;
    try {
        // ⏱️ chegada: do envio da mensagem até o bot receber
        const ts = Number(msg.messageTimestamp?.low ?? msg.messageTimestamp ?? 0);
        const chegada = ts ? Math.max(0, Date.now() - ts * 1000) : null;

        // ⚡ resposta: ida e volta ao WhatsApp (reação 🏓 na sua mensagem)
        const t0 = Date.now();
        try { await sock.sendMessage(from, { react: { text: "🏓", key: msg.key } }); } catch {}
        const ms = Date.now() - t0;

        const [proc, grupos] = await Promise.all([cpu(), totalGrupos(sock)]);
        const mem = memoria(), dsk = disco();
        const pRam = pctDe(mem.usado, mem.total), pDisk = dsk ? pctDe(dsk.usado, dsk.total) : null, pCpu = proc.pct;
        const comandos = totalComandos();
        const nivel = classificar(ms);
        const online = tempoOnline(process.uptime());
        const nomeBot = config.BOT_NAME || "NAGATORO";

        // 📝 texto (vai como legenda do card ou sozinho se o card falhar)
        const texto = [
            `『 ✦ 』 PING DA ${String(nomeBot).toUpperCase()} 『 ✦ 』`,
            "",
            `> ${nivel.emoji} Resposta: *${ms} ms* · ${nivel.rotulo}`,
            `> 📶 Sinal  ${barra(nivel.barras * 10)}`,
            chegada != null ? `> 📨 Sua mensagem chegou em *${num1(chegada / 1000)} s*` : null,
            ">",
            `> 🧠 RAM    ${barra(pRam)} *${Math.round(pRam)}%* ${bolinhaPct(pRam)}`,
            `>      ${tamanho(mem.usado)} de ${tamanho(mem.total)}`,
            `> ⚙️ CPU    ${barra(pCpu)} *${Math.round(pCpu)}%* ${bolinhaPct(pCpu)}`,
            `>      ${num1(proc.nucleos)} núcleo(s)`,
            pDisk != null ? `> 💾 Disco  ${barra(pDisk)} *${Math.round(pDisk)}%* ${bolinhaPct(pDisk)}` : null,
            pDisk != null ? `>      ${tamanho(dsk.usado)} de ${tamanho(dsk.total)}` : null,
            ">",
            `> ⏱️ Online há *${online}*`,
            `> 👥 *${grupos ?? "?"}* grupos · *${comandos ?? "?"}* comandos`,
            "",
            `『 ✦ 』 ${nomeBot} 『 ✦ 』`
        ].filter(l => l !== null).join("\n");

        // 🎨 card
        let img = null;
        try {
            const { criarCardPing } = require("./ping-card");
            const out = await criarCardPing({
                ms, nivel, nomeBot, data: dataAgora(), rodape: nivel.frase,
                linhas: [
                    { rotulo: "Memória RAM", detalhe: `${tamanho(mem.usado)} de ${tamanho(mem.total)}`, pct: pRam, cor: corPct(pRam) },
                    { rotulo: "Processador", detalhe: `${num1(proc.nucleos)} núcleo(s)`, pct: pCpu, cor: corPct(pCpu) },
                    pDisk != null ? { rotulo: "Disco", detalhe: `${tamanho(dsk.usado)} de ${tamanho(dsk.total)}`, pct: pDisk, cor: corPct(pDisk) } : null,
                    { rotulo: "Online há", valor: online },
                    { rotulo: "Grupos e comandos", valor: `${grupos ?? "?"} grupos · ${comandos ?? "?"} comandos` }
                ].filter(Boolean)
            });
            img = Buffer.isBuffer(out) ? out : Buffer.from(out);
        } catch (e) { console.warn("⚠️ card do ping:", e?.message || e); }

        if (img) return await sock.sendMessage(from, { image: img, caption: texto }, { quoted: msg });
        return await sock.sendMessage(from, { text: texto }, { quoted: msg });
    } catch (erro) {
        console.error("❌ Erro no comando ping:", erro);
        try {
            await sock.sendMessage(from, { text: `『 ✦ 』 PING FALHOU 『 ✦ 』\n\n> ⚠️ Não consegui medir agora. Tenta de novo em alguns segundos.\n\n『 ✦ 』 ${config.BOT_NAME} 『 ✦ 』` }, { quoted: msg });
        } catch {}
    }
}

module.exports = { ping, _medir: { memoria, cpu, disco } };
