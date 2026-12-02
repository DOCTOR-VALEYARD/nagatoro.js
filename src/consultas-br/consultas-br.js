/* =================================================
   📮 NAGATORO — CONSULTAS DO BRASIL (CEP e DDD)
   📁 Arquivo: src/consultas-br/consultas-br.js

   <prefixo>cep 14400000   → rua, bairro, cidade e estado
   <prefixo>ddd 16         → estado e cidades daquele DDD

   APIs públicas e grátis, sem chave: ViaCEP e BrasilAPI.
   Se uma cair, tenta a outra.
================================================= */

const config = require("../../config");
const U = require("../comandos-base/comandos-base");

async function pegarJson(url) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 12000);
    try {
        const r = await fetch(url, { signal: ctrl.signal, headers: { "user-agent": "Mozilla/5.0" } });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return await r.json();
    } finally { clearTimeout(t); }
}

async function cmdCep(sock, msg, args) {
    const cep = String((args || []).join("")).replace(/\D/g, "");
    if (cep.length !== 8) {
        return U.responder(sock, msg, `📮 Manda o CEP com 8 números, senpai.\nEx.: *${config.PREFIX}cep 14400000*`);
    }
    let d = null;
    try {
        const v = await pegarJson(`https://viacep.com.br/ws/${cep}/json/`);
        if (!v.erro) d = { rua: v.logradouro, bairro: v.bairro, cidade: v.localidade, uf: v.uf, extra: v.complemento, ddd: v.ddd, ibge: v.ibge };
    } catch {}
    if (!d) {
        try {
            const b = await pegarJson(`https://brasilapi.com.br/api/cep/v1/${cep}`);
            d = { rua: b.street, bairro: b.neighborhood, cidade: b.city, uf: b.state };
        } catch {}
    }
    if (!d) return U.responder(sock, msg, `❌ Não achei o CEP *${cep}*. Confere se digitou certo.`);
    const linhas = [
        `📮 *CEP ${cep.replace(/(\d{5})(\d{3})/, "$1-$2")}*`, "",
        d.rua ? `🛣️ Rua: ${d.rua}` : null,
        d.extra ? `➕ Complemento: ${d.extra}` : null,
        d.bairro ? `🏘️ Bairro: ${d.bairro}` : null,
        `🏙️ Cidade: ${d.cidade || "?"} - ${d.uf || "?"}`,
        d.ddd ? `📞 DDD: ${d.ddd}` : null,
        d.ibge ? `🗂️ IBGE: ${d.ibge}` : null
    ].filter(Boolean);
    return U.responder(sock, msg, linhas.join("\n"));
}

async function cmdDdd(sock, msg, args) {
    const ddd = String((args || [])[0] || "").replace(/\D/g, "");
    if (ddd.length !== 2) return U.responder(sock, msg, `📞 Manda o DDD com 2 números.\nEx.: *${config.PREFIX}ddd 16*`);
    try {
        const d = await pegarJson(`https://brasilapi.com.br/api/ddd/v1/${ddd}`);
        const cidades = (d.cities || []).map(c => c.charAt(0) + c.slice(1).toLowerCase()).sort();
        const mostrar = cidades.slice(0, 40);
        return U.responder(sock, msg,
            `📞 *DDD ${ddd}* — ${d.state || "?"}\n🏙️ ${cidades.length} cidades\n\n${mostrar.join(", ")}${cidades.length > mostrar.length ? ` ... e mais ${cidades.length - mostrar.length}` : ""}`);
    } catch {
        return U.responder(sock, msg, `❌ Não achei o DDD *${ddd}* (ou a consulta tá fora do ar agora).`);
    }
}

module.exports = { cmdCep, cmdDdd };
