// SuperMEI - protótipo navegável (telas e fluxos)
const $ = s => document.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const brl = v => (v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const brl0 = v => (v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const pct = v => (v * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + "%";
const dataBR = s => s ? s.split("-").reverse().join("/") : "";
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const MESES_LONGOS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const compBR = c => { const [a, m] = c.split("-"); return `${MESES_LONGOS[+m - 1]}/${a}`; };
const ico = p => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${p}"/></svg>`;

const HOJE = Regras.parse(HOJE_DEMO);
const ANO = HOJE.getFullYear();
const ui = { mesFin: HOJE_DEMO.slice(0, 7), mesNotas: "todos", statusNotas: "todas", filtroCarteira: "todos" };

// ---------- Cálculos ----------
const S = () => Store.s;
const cliente = id => S().clientes.find(c => c.id === id) || { nome: "-" };
const diasAte = d => Regras.diasEntre(HOJE_DEMO, d);

function faturamento(ano = ANO) {
  const porMes = Array(12).fill(0), comNota = Array(12).fill(0), semNota = Array(12).fill(0);
  S().notas.filter(n => n.status === "Autorizada" && n.data.startsWith(ano)).forEach(n => { const m = +n.data.slice(5, 7) - 1; porMes[m] += n.valor; comNota[m] += n.valor; });
  S().lancamentos.filter(l => l.tipo === "receita" && l.data.startsWith(ano)).forEach(l => { const m = +l.data.slice(5, 7) - 1; porMes[m] += l.valor; semNota[m] += l.valor; });
  return { porMes, comNota, semNota, total: porMes.reduce((s, v) => s + v, 0) };
}
const limite = () => Regras.limiteDoAno(S().empresa.abertura, ANO);

function statusDAS(d) {
  if (d.status === "Pago") return { nivel: "ok", txt: "✓ Pago" };
  const dias = diasAte(d.vencimento);
  if (dias < 0) return { nivel: "urgente", txt: `! Vencido há ${-dias} dia${dias === -1 ? "" : "s"}`, vencido: true };
  if (dias <= 10) return { nivel: "atencao", txt: dias === 0 ? "Vence hoje" : `Vence em ${dias} dia${dias === 1 ? "" : "s"}` };
  return { nivel: "neutro", txt: "Em aberto" };
}

function movimentosDoMes(mes) {
  const s = S(), lista = [];
  s.notas.filter(n => n.status === "Autorizada" && n.data.startsWith(mes)).forEach(n => lista.push({ data: n.data, descricao: `${n.descricao} - ${cliente(n.clienteId).nome}`, categoria: "Serviço com nota", origem: `NFS-e nº ${n.numero}`, valor: n.valor }));
  s.lancamentos.filter(l => l.data.startsWith(mes)).forEach(l => lista.push({ data: l.data, descricao: l.descricao, categoria: l.categoria, origem: "Lançamento", valor: l.tipo === "receita" ? l.valor : -l.valor, tipo: l.tipo, id: l.id }));
  s.das.filter(d => d.dataPagamento && d.dataPagamento.startsWith(mes)).forEach(d => lista.push({ data: d.dataPagamento, descricao: `DAS ${compBR(d.competencia)}`, categoria: "Imposto (DAS)", origem: "Receita Federal", valor: -d.valorPago }));
  return lista.sort((a, b) => b.data.localeCompare(a.data));
}
function resumoMes(mes) {
  const mov = movimentosDoMes(mes);
  const receitas = mov.filter(m => m.valor > 0).reduce((s, m) => s + m.valor, 0);
  const retiradas = mov.filter(m => m.tipo === "retirada").reduce((s, m) => s - m.valor, 0);
  const despesas = mov.filter(m => m.valor < 0 && m.tipo !== "retirada").reduce((s, m) => s - m.valor, 0);
  return { mov, receitas, despesas, retiradas, resultado: receitas - despesas };
}
function despesasAno() {
  let total = 0;
  S().lancamentos.filter(l => l.tipo === "despesa" && l.data.startsWith(ANO)).forEach(l => total += l.valor);
  S().das.filter(d => d.dataPagamento && d.dataPagamento.startsWith(ANO)).forEach(d => total += d.valorPago);
  return total;
}

function agenda() {
  const s = S(), itens = [];
  s.das.filter(d => d.status !== "Pago").forEach(d => { const st = statusDAS(d); itens.push({ data: d.vencimento, titulo: `DAS de ${compBR(d.competencia)}`, detalhe: brl(d.valor), nivel: st.vencido ? "urgente" : st.nivel === "atencao" ? "atencao" : "info", rota: "das" }); });
  const prox = `${ANO}-12`;
  if (!s.das.some(d => d.competencia === prox)) itens.push({ data: Regras.vencimentoDAS(prox), titulo: `DAS de ${compBR(prox)}`, detalhe: "Guia liberada no início do mês", nivel: "info", rota: "das" });
  s.obrigacoes.filter(o => o.status === "Pendente").forEach(o => {
    const dias = diasAte(o.vencimento);
    const nivel = dias < 0 ? "urgente" : dias <= 15 ? "urgente" : dias <= 45 ? "atencao" : "info";
    itens.push({ data: o.vencimento, titulo: o.titulo, detalhe: o.tipo === "DASN-SIMEI" ? `Liberada a partir de ${dataBR(o.liberaEm)}` : o.tipo, nivel, rota: o.tipo === "DASN-SIMEI" ? "declaracao" : "agenda" });
  });
  return itens.sort((a, b) => a.data.localeCompare(b.data));
}

function alertas() {
  const s = S(), lista = [];
  const fat = faturamento(), lim = limite(), sit = Regras.situacaoLimite(fat.total, lim);
  const proj = Regras.projecaoAnual(fat.porMes, HOJE);
  s.das.filter(d => statusDAS(d).vencido).forEach(d => lista.push({ nivel: "urgente", titulo: `DAS de ${compBR(d.competencia)} em atraso`, texto: `Venceu em ${dataBR(d.vencimento)}. Pague logo para evitar mais juros e manter o MEI regular (benefícios do INSS contam só com o DAS pago).`, acao: "Gerar guia", rota: "das" }));
  if (sit.nivel !== "ok") lista.push({ nivel: sit.nivel, titulo: `Você usou ${pct(sit.p)} do limite do ano`, texto: `${sit.texto} No ritmo atual, ${ANO} fecha em cerca de ${brl0(proj.projecao)}.`, acao: "Ver limite", rota: "limite" });
  s.obrigacoes.filter(o => o.status === "Pendente" && o.tipo !== "DASN-SIMEI" && diasAte(o.vencimento) <= 45).forEach(o => lista.push({ nivel: diasAte(o.vencimento) <= 15 ? "urgente" : "atencao", titulo: `${o.titulo} em ${dataBR(o.vencimento)}`, texto: o.tipo === "Certificado" ? "O portal usa o certificado para emitir notas e falar com a Receita. A equipe SuperMEI renova para você." : "Renovar antes do vencimento evita bloqueio em licitações e bancos.", acao: o.tipo === "Certificado" ? "Renovar" : "Ver agenda", rota: "agenda" }));
  s.das.filter(d => { const st = statusDAS(d); return !st.vencido && st.nivel === "atencao"; }).forEach(d => lista.push({ nivel: "info", titulo: `DAS de ${compBR(d.competencia)} vence em ${dataBR(d.vencimento)}`, texto: `Valor ${brl(d.valor)}. A guia já está disponível.`, acao: "Pagar", rota: "das" }));
  return lista;
}

// ---------- Pacotes ----------
// Três pacotes: cada um libera um conjunto de telas. Os preços ainda serão definidos.
const BASE = ["painel", "notas", "clientes", "faq", "integracoes", "planos"];
const PLANOS = {
  nota: { nome: "Nota", titulo: "SuperMEI Nota", resumo: "Só a emissão de nota fiscal", rotas: [...BASE],
    itens: ["Emissão de NFS-e no Padrão Nacional", "Cadastro de clientes e serviços", "Bloqueio de serviço fora do CNAE", "Painel com o limite de faturamento", "Envio da nota ao cliente"] },
  gestao: { nome: "Gestão", titulo: "SuperMEI Gestão", resumo: "Nota + financeiro + DAS + declaração anual", rotas: [...BASE, "das", "financeiro", "declaracao", "agenda"],
    itens: ["Tudo do plano Nota", "DAS mensal: guia, Pix e comprovante", "Financeiro: entradas, saídas e relatório mensal", "Declaração anual (DASN-SIMEI) pronta para enviar", "Agenda de prazos e alertas"] },
  completo: { nome: "Completo", titulo: "SuperMEI Completo", resumo: "Tudo isso + conta bancária PJ", rotas: [...BASE, "das", "financeiro", "declaracao", "agenda", "conta"],
    itens: ["Tudo do plano Gestão", "Conta PJ com Pix e boleto", "Extrato que entra sozinho no financeiro", "DAS pago direto da conta", "Recebimento da nota já conciliado"] },
};
const ORDEM_PLANOS = ["nota", "gestao", "completo"];
const planoAtual = () => PLANOS[S().plano] ? S().plano : "completo";
const tem = rota => rota === "limite" || PLANOS[planoAtual()].rotas.includes(rota);
const planoMinimo = rota => ORDEM_PLANOS.find(k => PLANOS[k].rotas.includes(rota));
const ICO_CADEADO = "M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4";

// ---------- Interface base ----------
const MENU_MEI = [
  ["painel", "Painel", "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"],
  ["das", "DAS", "M6 2h12v20l-3-2-3 2-3-2-3 2zM9 7h6M9 11h6M9 15h4"],
  ["notas", "Notas fiscais", "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h5"],
  ["financeiro", "Financeiro", "M3 17l6-6 4 4 8-8M14 7h7v7"],
  ["conta", "Conta PJ", "M3 10h18M5 10V20M9 10v10M15 10v10M19 10v10M2 21h20M12 2 2 7h20z"],
  ["declaracao", "Declaração anual", "M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"],
  ["agenda", "Agenda", "M3 4h18v18H3zM16 2v4M8 2v4M3 10h18"],
  ["clientes", "Clientes", "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"],
  ["faq", "Perguntas frequentes", "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"],
  ["integracoes", "Integrações", "M9 2v6M15 2v6M6 8h12v4a6 6 0 0 1-12 0zM12 18v4"],
  ["planos", "Meu plano", "M12 2l3 6.5 7 .9-5.1 4.8 1.3 7-6.2-3.4-6.2 3.4 1.3-7L2 9.4l7-.9z"],
];
const MENU_EQ = [["carteira", "Carteira de MEIs", "M2 7h20v14H2zM16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"],
  ["atualizar", "Atualizar MEIs", "M21 12a9 9 0 0 1-15.5 6.2L3 16M3 12a9 9 0 0 1 15.5-6.2L21 8M21 3v5h-5M3 21v-5h5"]];

// ---------- Operação manual (sem Serpro) ----------
// A equipe consulta o PGMEI, lança a situação e anexa a guia; o cliente vê no portal.
const PGMEI_URL = "https://www8.receita.fazenda.gov.br/SimplesNacional/Aplicacoes/ATSPO/pgmei.app/Identificacao";
const COMP_ROTINA = (() => { const d = new Date(HOJE.getFullYear(), HOJE.getMonth() - 1, 1); return `${d.getFullYear()}-${Regras.pad(d.getMonth() + 1)}`; })();
function rotina() {
  const s = S();
  if (!s.rotina) {
    const reg = (cnpj, empresa, situacao, em, extra = {}) => ({ id: Store.novoId(), cnpj, empresa, tipo: "DAS", competencia: COMP_ROTINA, valor: 86.05, vencimento: Regras.vencimentoDAS(COMP_ROTINA), situacao, pagoEm: null, arquivo: { nome: `DAS-${cnpj.replace(/\D/g, "")}-${COMP_ROTINA}.pdf`, tamanho: 48211 }, obs: "", por: "Equipe SuperMEI", em, ...extra });
    s.rotina = { solicitacoes: [], registros: [
      reg("21.111.222/0001-33", "Doces da Vó Lurdes", "Em aberto", "2026-12-08T10:12", { valor: 82.05 }),
      reg("29.000.111/0001-32", "Marido de Aluguel Reparos", "Em aberto", "2026-12-09T14:30", { valor: 86.05 }),
      reg("12.345.678/0001-90", "Estúdio Luz Fotografia", "Em aberto", "2026-12-10T09:40", { obs: "Guia de novembro anexada. A de julho continua em aberto: se quiser, a equipe SuperMEI parcela." }),
    ] };
    s.das.forEach(d => { if (d.competencia === COMP_ROTINA) d.arquivo = s.rotina.registros[2].arquivo; });
  }
  return s.rotina;
}
const quando = iso => `${dataBR(iso.slice(0, 10))} às ${iso.slice(11, 16)}`;
const agoraDemo = () => `${HOJE_DEMO}T${Regras.pad(new Date().getHours())}:${Regras.pad(new Date().getMinutes())}`;
const ultimaDe = cnpj => rotina().registros.filter(r => r.cnpj === cnpj).sort((a, b) => b.em.localeCompare(a.em))[0];
const pedidosAbertos = () => rotina().solicitacoes.filter(x => !x.atendida);

const SECOES = { painel: "MEI", clientes: "Cadastros", faq: "Ajuda", integracoes: "Sistema", carteira: "Carteira" };
const ICO_RESTAURAR = "M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5", ICO_SAIR = "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9";
function renderLateral() {
  const s = S(), menu = s.perfil === "mei" ? MENU_MEI : MENU_EQ;
  const atraso = tem("das") ? s.das.filter(d => statusDAS(d).vencido).length : 0, pedidos = pedidosAbertos().length;
  const itens = menu.map(([r, t, p]) => { const livre = s.perfil !== "mei" || tem(r);
    return `${SECOES[r] ? `<p class="menu-secao">${SECOES[r]}</p>` : ""}<a href="#${r}" data-rota="${r}" class="${livre ? "" : "bloqueado"}" ${livre ? "" : `title="Disponível no plano ${PLANOS[planoMinimo(r)].nome}"`}>${ico(p)}<span>${t}</span>${r === "das" && atraso ? `<span class="contador">${atraso}</span>` : ""}${r === "atualizar" && pedidos ? `<span class="contador">${pedidos}</span>` : ""}${livre ? "" : `<span class="cadeado">${ico(ICO_CADEADO)}</span>`}</a>`; }).join("");
  $("#lateral").innerHTML = `
    <img class="logo so-claro" src="assets/supermei-logo.svg" alt="SuperMEI"><img class="logo so-escuro" src="assets/supermei-logo-claro.svg" alt="SuperMEI">
    <div class="produto"><span class="st atencao">Demonstração</span>${s.perfil === "mei" ? `<a class="st info" href="#planos">Plano ${PLANOS[planoAtual()].nome}</a>` : ""}</div>
    <nav class="menu">${itens}
      ${s.perfil === "mei" ? "" : `<p class="menu-secao">Sistema</p>`}
      <button data-acao="resetar">${ico(ICO_RESTAURAR)}<span>Restaurar dados</span></button>
      <button data-acao="sair">${ico(ICO_SAIR)}<span>Sair</span></button>
    </nav>
    <div class="perfil">
      ${s.perfil === "mei" ? `<b>${esc(s.empresa.fantasia)}</b><br>CNPJ ${s.empresa.cnpj}` : `<b>Equipe SuperMEI</b><br>Atendimento aos MEIs`}<br>
      ${esc(Auth.sessao?.nome || "")} · dados fictícios, referência ${dataBR(HOJE_DEMO)}
      ${Auth.sessao?.perfil === "equipe" ? `<div class="alternar"><button data-acao="perfil" data-v="mei" class="${s.perfil === "mei" ? "ativo" : ""}">Visão MEI</button><button data-acao="perfil" data-v="equipe" class="${s.perfil === "equipe" ? "ativo" : ""}">Equipe</button></div>` : ""}
    </div>`;
}

function topo(titulo, sub, acoes = "") {
  return `<div class="topo"><div><h1>${titulo}</h1>${sub ? `<div class="sub">${sub}</div>` : ""}</div><div class="acoes">${acoes}</div></div>`;
}
const cartaoAlerta = a => `<div class="alerta ${a.nivel}"><span class="ic">${a.nivel === "info" ? "i" : "!"}</span><div class="txt"><b>${esc(a.titulo)}</b>${esc(a.texto)}</div>${a.acao ? `<a class="btn sec peq" href="#${a.rota}">${a.acao}</a>` : ""}</div>`;
const kpi = (rot, val, det, destaque) => `<div class="card kpi ${destaque ? "destaque" : ""}"><div class="rot">${rot}</div><div class="val">${val}</div><div class="det">${det}</div></div>`;

function toast(msg) { const t = document.createElement("div"); t.className = "toast"; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 3500); }
function abrirModal(titulo, corpo, rodape = "", largura = 720) {
  fecharModal();
  const el = document.createElement("div");
  el.className = "modal-fundo";
  el.innerHTML = `<div class="modal" style="width:min(${largura}px,100%)"><header><h3>${titulo}</h3><button data-fechar aria-label="Fechar">×</button></header><div class="corpo">${corpo}</div>${rodape ? `<footer>${rodape}</footer>` : ""}</div>`;
  el.addEventListener("click", e => { if (e.target === el || e.target.closest("[data-fechar]")) fecharModal(); });
  document.body.appendChild(el);
  return el;
}
function fecharModal() { document.querySelectorAll(".modal-fundo").forEach(e => e.remove()); }
async function comCarregando(botao, fn) {
  const html = botao.innerHTML; botao.disabled = true; botao.innerHTML = `<span class="carregando"></span> Aguarde`;
  try { return await fn(); } finally { if (botao.isConnected) { botao.disabled = false; botao.innerHTML = html; } }
}

// ---------- Gráfico ----------
function graficoMensal(porMes) {
  const W = 1000, H = 240, base = 205, topoY = 20, x0 = 52, larg = (W - x0 - 10) / 12;
  const max = Math.max(...porMes, Regras.LIMITE_MENSAL) * 1.12;
  const y = v => base - (v / max) * (base - topoY);
  const mesAtual = HOJE.getMonth();
  let g = "";
  [0, 2500, 5000, 7500].forEach(v => { if (v <= max) g += `<line x1="${x0}" x2="${W}" y1="${y(v)}" y2="${y(v)}" style="stroke:var(--grade)"/><text x="${x0 - 6}" y="${y(v) + 4}" font-size="10" style="fill:var(--secao)" text-anchor="end">${v ? (v / 1000).toLocaleString("pt-BR") + " mil" : "0"}</text>`; });
  porMes.forEach((v, i) => {
    const bx = x0 + i * larg + larg * 0.18, bw = larg * 0.64, parcial = i === mesAtual, futuro = i > mesAtual;
    if (!futuro) g += `<rect x="${bx}" y="${y(v)}" width="${bw}" height="${base - y(v)}" rx="3" style="fill:var(--azul)" ${parcial ? 'opacity=".45"' : ""}><title>${MESES_LONGOS[i]}: ${brl(v)}</title></rect>`;
    if (!futuro && v) g += `<text x="${bx + bw / 2}" y="${y(v) - 5}" font-size="9.5" font-weight="700" style="fill:var(--titulo)" text-anchor="middle">${(v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}</text>`;
    g += `<text x="${bx + bw / 2}" y="${base + 16}" font-size="10.5" style="fill:var(--secao)" font-weight="600" text-anchor="middle">${MESES[i]}${parcial ? "*" : ""}</text>`;
  });
  const yl = y(Regras.LIMITE_MENSAL);
  g += `<line x1="${x0}" x2="${W}" y1="${yl}" y2="${yl}" style="stroke:var(--pendente)" stroke-width="1.5" stroke-dasharray="5 4"/>`;
  return `<div class="grafico"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Faturamento por mês">${g}</svg></div><div class="legenda"><span><i style="background:var(--azul)"></i>Faturado (em mil R$)</span><span><i style="background:var(--azul);opacity:.45"></i>* mês em andamento</span><span><i style="background:repeating-linear-gradient(90deg,var(--pendente) 0 4px,transparent 4px 7px);height:2px;vertical-align:3px"></i>Média mensal do limite: ${brl0(Regras.LIMITE_MENSAL)}</span></div>`;
}

function barraLimite(total, lim, projecao) {
  const esc120 = lim * 1.2, w = v => Math.min(v / esc120, 1) * 100;
  const marcas = [0.7, 0.9, 1, 1.2].map(f => `<div class="marca" style="left:${w(lim * f)}%"><span>${Math.round(f * 100)}%</span></div>`).join("");
  return `<div class="limite-barra">
    <div class="proj" style="width:${w(projecao)}%"></div>
    <div class="uso" style="width:${w(total)}%"></div>${marcas}
    <div class="seta" style="left:${w(total)}%">hoje ${pct(total / lim)}</div>
  </div>
  <div class="legenda"><span><i style="background:var(--azul)"></i>Faturado até hoje: ${brl(total)} (100% = ${brl0(lim)})</span><span><i style="background:repeating-linear-gradient(45deg,var(--borda-forte) 0 3px,var(--fundo-suave) 3px 6px)"></i>Projeção do ano: ${brl0(projecao)}</span></div>`;
}

// ---------- Telas do MEI ----------
const telas = {};

telas.painel = () => {
  const s = S(), fat = faturamento(), lim = limite(), sit = Regras.situacaoLimite(fat.total, lim);
  const proj = Regras.projecaoAnual(fat.porMes, HOJE), mes = resumoMes(HOJE_DEMO.slice(0, 7));
  const abertos = s.das.filter(d => d.status !== "Pago"), vencidos = abertos.filter(d => statusDAS(d).vencido);
  const prox = abertos.filter(d => !statusDAS(d).vencido).sort((a, b) => a.vencimento.localeCompare(b.vencimento))[0];
  const al = alertas().filter(a => tem(a.rota)), ag = agenda().slice(0, 6);
  const nivelSit = { ok: "ok", atencao: "atencao", urgente: "urgente" }[sit.nivel];
  return topo(`Olá, <b>${esc(s.empresa.dono.split(" ")[0])}</b>`, `${esc(s.empresa.fantasia)} · ${dataBR(HOJE_DEMO)}`,
      `<button class="btn" data-acao="emitirNota">+ Emitir nota</button>${tem("das") ? `<a class="btn sec" href="#das">Pagar DAS</a>` : ""}`) +
    `<div class="grade g4">
      ${kpi(`Faturado em ${ANO}`, brl0(fat.total), `${pct(fat.total / lim)} do limite de ${brl0(lim)}`, true)}
      ${kpi("Ainda pode faturar", brl0(Math.max(lim - fat.total, 0)), `até 31/12 sem passar do limite`)}
      ${!tem("das") ? kpi("Notas no ano", String(s.notas.filter(n => n.status === "Autorizada" && n.data.startsWith(ANO)).length), `${s.notas.filter(n => n.status === "Autorizada" && n.data.startsWith(HOJE_DEMO.slice(0, 7))).length} em ${MESES_LONGOS[HOJE.getMonth()]}`) : kpi("DAS", vencidos.length ? `<span style="color:var(--vermelho)">${vencidos.length} em atraso</span>` : "Em dia", prox ? `Próximo: ${brl(prox.valor)} em ${dataBR(prox.vencimento)}` : "Nenhuma guia em aberto")}
      ${tem("financeiro") ? kpi(`Resultado de ${MESES_LONGOS[HOJE.getMonth()]}`, brl0(mes.resultado), `Entrou ${brl0(mes.receitas)} · saiu ${brl0(mes.despesas)}`) : kpi(`Faturado em ${MESES_LONGOS[HOJE.getMonth()]}`, brl0(fat.porMes[HOJE.getMonth()]), "faturamento do mês até hoje")}
    </div>
    ${al.length ? `<div class="card mt"><h2>O que precisa da sua atenção <small>${al.length} ${al.length > 1 ? "itens" : "item"}</small></h2>${al.map(cartaoAlerta).join("")}</div>` : ""}
    <div class="grade g2 mt">
      <div class="card" id="limite"><h2>Limite de faturamento do MEI <span class="st ${nivelSit}">${sit.nivel === "ok" ? "✓ Tranquilo" : "! " + pct(sit.p)}</span></h2>
        ${barraLimite(fat.total, lim, proj.projecao)}
        <p style="margin:16px 0 0">${esc(sit.texto)} Sua média é de <b>${brl0(proj.media)}</b> por mês; o limite equivale a <b>${brl0(Regras.LIMITE_MENSAL)}</b>.</p>
        <div class="grade g3 mt" style="gap:10px">${[["Faturado", brl0(fat.total)], ["Disponível", brl0(Math.max(lim - fat.total, 0))], ["Projeção do ano", brl0(proj.projecao)]].map(([t, v]) => `<div class="caixa"><div class="muted" style="font-size:12px">${t}</div><b class="forte" style="font-size:17px">${v}</b></div>`).join("")}</div>
        ${proj.projecao > lim * 0.9 ? `<div class="caixa mt"><b>Planejamento para ${ANO + 1}:</b> se o faturamento crescer, vale simular a passagem para Microempresa no Simples Nacional. Com fator R, serviços de fotografia podem pagar a partir de 6% sobre a receita. <a href="#" data-acao="simularME">Simular com a equipe SuperMEI</a></div>` : ""}
      </div>
      ${!tem("agenda") ? cartaoUpgrade("agenda") : `<div class="card"><h2>Próximos vencimentos <a class="btn sec peq" href="#agenda">Ver agenda</a></h2>
        ${ag.map(i => { const d = Regras.parse(i.data); return `<div class="venc"><div class="dia"><b>${Regras.pad(d.getDate())}</b><small>${MESES[d.getMonth()]}${d.getFullYear() !== ANO ? "/" + String(d.getFullYear()).slice(2) : ""}</small></div><div class="o"><b>${esc(i.titulo)}</b><small>${esc(i.detalhe)}</small></div>${i.nivel !== "info" ? `<span class="st ${i.nivel}">${i.nivel === "urgente" ? "! Urgente" : "Atenção"}</span>` : ""}</div>`; }).join("")}
      </div>`}
    </div>
    <div class="card mt"><h2>Faturamento por mês em ${ANO} <small>notas autorizadas + receitas sem nota</small></h2>${graficoMensal(fat.porMes)}</div>`;
};

telas.das = () => {
  const s = S(), lista = [...s.das].sort((a, b) => b.competencia.localeCompare(a.competencia));
  const pagos = s.das.filter(d => d.status === "Pago"), abertos = s.das.filter(d => d.status !== "Pago");
  const v = Regras.valorDAS(ANO, s.empresa.atividades);
  const ult = ultimaDe(s.empresa.cnpj), pedido = pedidosAbertos().find(x => x.cnpj === s.empresa.cnpj);
  return topo("DAS <b>mensal</b>", `A equipe SuperMEI consulta o PGMEI e deixa as guias aqui para você${ult ? `<br><span class="st info" style="margin-top:.4rem">Atualizado pela equipe SuperMEI em ${quando(ult.em)}</span>` : ""}`,
      pedido ? `<span class="st atencao">Pedido de atualização enviado em ${quando(pedido.em)}</span>` : `<button class="btn sec" data-acao="pedirAtualizacao">↻ Pedir atualização à equipe SuperMEI</button>`) +
    (ult && ult.obs ? `<div class="alerta info"><span class="ic">i</span><div class="txt"><b>Recado da equipe SuperMEI</b>${esc(ult.obs)}</div></div>` : "") +
    `<div class="grade g3">
      ${kpi(`Valor do DAS em ${ANO}`, brl(v.total), `INSS ${brl(v.inss)}${v.icms ? ` + ICMS ${brl(v.icms)}` : ""}${v.iss ? ` + ISS ${brl(v.iss)}` : ""}`, true)}
      ${kpi("Pagas no ano", `${pagos.length} de ${s.das.length}`, `${brl(pagos.reduce((t, d) => t + d.valorPago, 0))} recolhidos`)}
      ${kpi("Em aberto", abertos.length, abertos.length ? brl(abertos.reduce((t, d) => t + d.valor, 0)) + " sem encargos" : "Tudo em dia")}
    </div>
    <div class="card mt"><h2>Guias de ${ANO}</h2><div class="tabela-rol"><table>
      <thead><tr><th>Competência</th><th>Vencimento</th><th class="num">Valor</th><th>Situação</th><th>Pago em</th><th></th></tr></thead>
      <tbody>${lista.map(d => { const st = statusDAS(d); return `<tr>
        <td><b>${compBR(d.competencia)}</b></td><td>${dataBR(d.vencimento)}</td><td class="num">${brl(d.valor)}</td>
        <td><span class="st ${st.nivel}">${st.txt}</span></td><td>${d.dataPagamento ? dataBR(d.dataPagamento) : "-"}</td>
        <td class="direita">${d.arquivo ? `<button class="btn sec peq" data-acao="verAnexo" data-c="${d.competencia}">PDF da guia</button> ` : ""}${d.status === "Pago" ? `<button class="btn sec peq" data-acao="comprovanteDAS" data-c="${d.competencia}">Comprovante</button>` : `<button class="btn peq" data-acao="gerarDAS" data-c="${d.competencia}">Gerar guia</button>`}</td></tr>`; }).join("")}
      </tbody></table></div></div>
    <div class="card mt caixa" style="border:0"><b>Por que pagar em dia:</b> o DAS garante aposentadoria, auxílio-doença e salário-maternidade, e o MEI com débito pode ser excluído do Simples. Guias atrasadas podem ser parceladas; fale com a equipe SuperMEI.</div>`;
};

telas.notas = () => {
  const s = S();
  const meses = [...new Set(s.notas.map(n => n.data.slice(0, 7)))].sort().reverse();
  let lista = s.notas.filter(n => n.data.startsWith(ANO));
  if (ui.mesNotas !== "todos") lista = lista.filter(n => n.data.startsWith(ui.mesNotas));
  if (ui.statusNotas !== "todas") lista = lista.filter(n => n.status === ui.statusNotas);
  lista.sort((a, b) => b.numero - a.numero);
  const aut = s.notas.filter(n => n.status === "Autorizada" && n.data.startsWith(ANO));
  const totalAno = aut.reduce((t, n) => t + n.valor, 0);
  const doMes = aut.filter(n => n.data.startsWith(HOJE_DEMO.slice(0, 7)));
  return topo("Notas <b>fiscais</b>", "NFS-e no Padrão Nacional (Emissor Nacional), obrigatório para o MEI",
      `<button class="btn" data-acao="emitirNota">+ Emitir NFS-e</button>`) +
    `<div class="grade g4">
      ${kpi(`Notas em ${ANO}`, aut.length, `${s.notas.filter(n => n.status === "Cancelada").length} cancelada(s)`, true)}
      ${kpi("Valor emitido no ano", brl0(totalAno), "notas autorizadas")}
      ${kpi("Ticket médio", brl0(totalAno / (aut.length || 1)), "por nota")}
      ${kpi(`Em ${MESES_LONGOS[HOJE.getMonth()]}`, doMes.length + " nota" + (doMes.length === 1 ? "" : "s"), brl0(doMes.reduce((t, n) => t + n.valor, 0)))}
    </div>
    <div class="card mt">
      <div class="chips">
        ${["todas", "Autorizada", "Cancelada"].map(v => `<button class="chip ${ui.statusNotas === v ? "ativo" : ""}" data-acao="filtroNotas" data-campo="statusNotas" data-v="${v}">${v === "todas" ? "Todas" : v + "s"}</button>`).join("")}
        <span style="flex:1"></span>
        <select data-acao-change="mesNotas" class="chip">${["todos", ...meses].map(m => `<option value="${m}" ${ui.mesNotas === m ? "selected" : ""}>${m === "todos" ? `Todo o ano de ${ANO}` : compBR(m)}</option>`).join("")}</select>
      </div>
      <div class="tabela-rol"><table>
        <thead><tr><th>Nº</th><th>Emissão</th><th>Tomador</th><th>Serviço</th><th class="num">Valor</th><th>Situação</th><th></th></tr></thead>
        <tbody>${lista.length ? lista.map(n => `<tr class="clicavel" data-acao="verNota" data-id="${n.id}">
          <td><b>${n.numero}</b></td><td>${dataBR(n.data)}</td><td>${esc(cliente(n.clienteId).nome)}</td><td>${esc(n.descricao)}</td>
          <td class="num">${brl(n.valor)}</td><td><span class="st ${n.status === "Autorizada" ? "ok" : "neutro"}">${n.status === "Autorizada" ? "✓ Autorizada" : "Cancelada"}</span></td>
          <td class="direita"><button class="btn sec peq" data-acao="verNota" data-id="${n.id}">Ver</button></td></tr>`).join("") : `<tr><td colspan="7" class="vazio">Nenhuma nota neste filtro.</td></tr>`}
        </tbody></table></div>
    </div>`;
};

telas.financeiro = () => {
  const r = resumoMes(ui.mesFin);
  const meses = Array.from({ length: HOJE.getMonth() + 1 }, (_, i) => `${ANO}-${Regras.pad(i + 1)}`).reverse();
  const porCat = {};
  S().lancamentos.filter(l => l.tipo === "despesa" && l.data.startsWith(ANO)).forEach(l => porCat[l.categoria] = (porCat[l.categoria] || 0) + l.valor);
  S().das.filter(d => d.dataPagamento?.startsWith(ANO)).forEach(d => porCat["Imposto (DAS)"] = (porCat["Imposto (DAS)"] || 0) + d.valorPago);
  const cats = Object.entries(porCat).sort((a, b) => b[1] - a[1]), maxCat = cats[0]?.[1] || 1;
  const fat = faturamento(), desp = despesasAno();
  return topo("Financeiro", "Entradas e saídas do negócio, separadas da sua conta pessoal",
      `<button class="btn" data-acao="novoLancamento">+ Lançamento</button><button class="btn sec" data-acao="relatorioMensal">Relatório mensal de receitas</button>`) +
    `<div class="chips"><select data-acao-change="mesFin" class="chip">${meses.map(m => `<option value="${m}" ${ui.mesFin === m ? "selected" : ""}>${compBR(m)}</option>`).join("")}</select></div>
    <div class="grade g4">
      ${kpi("Receitas", brl(r.receitas), "com e sem nota", true)}
      ${kpi("Despesas", brl(r.despesas), "inclui DAS pago no mês")}
      ${kpi("Resultado", `<span style="color:${r.resultado < 0 ? "var(--vermelho)" : "inherit"}">${brl(r.resultado)}</span>`, "receitas - despesas")}
      ${kpi("Retiradas do dono", brl(r.retiradas), "o que você levou para casa")}
    </div>
    <div class="grade g2 mt">
      <div class="card"><h2>Movimentos de ${compBR(ui.mesFin)} <small>${r.mov.length} lançamento(s)</small></h2><div class="tabela-rol"><table>
        <thead><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th class="num">Valor</th><th></th></tr></thead>
        <tbody>${r.mov.length ? r.mov.map(m => `<tr><td>${dataBR(m.data)}</td><td>${esc(m.descricao)}<br><small class="muted">${esc(m.origem)}</small></td><td>${esc(m.categoria)}</td>
          <td class="num" style="color:${m.valor < 0 ? "var(--vermelho)" : "var(--verde)"};font-weight:700">${m.valor < 0 ? "− " : "+ "}${brl(Math.abs(m.valor))}</td>
          <td>${m.id ? `<button class="btn sec peq" data-acao="excluirLancamento" data-id="${m.id}" title="Excluir">×</button>` : ""}</td></tr>`).join("") : `<tr><td colspan="5" class="vazio">Sem movimentos neste mês.</td></tr>`}</tbody></table></div></div>
      <div class="card"><h2>Para onde foi o dinheiro em ${ANO}</h2>
        ${cats.map(([c, v]) => `<div style="margin-bottom:10px"><div style="display:flex;justify-content:space-between;font-size:13px"><b>${esc(c)}</b><span>${brl0(v)}</span></div><div style="height:8px;background:var(--fundo-suave);border-radius:5px;margin-top:4px"><div style="height:100%;width:${v / maxCat * 100}%;background:var(--azul);border-radius:5px"></div></div></div>`).join("")}
        <div class="caixa mt"><div class="linhas-valor"><span>Receitas do ano</span><b>${brl0(fat.total)}</b><span>Despesas do ano</span><b>${brl0(desp)}</b><span class="t">Lucro do ano</span><span class="t">${brl0(fat.total - desp)}</span></div></div>
        <button class="btn sec mt" style="width:100%" data-acao="conectarBanco">Conectar conta bancária (Open Finance)</button>
      </div>
    </div>`;
};

telas.clientes = () => {
  const s = S();
  const dados = s.clientes.map(c => { const ns = s.notas.filter(n => n.clienteId === c.id && n.status === "Autorizada" && n.data.startsWith(ANO)); return { ...c, qtd: ns.length, total: ns.reduce((t, n) => t + n.valor, 0) }; }).sort((a, b) => b.total - a.total);
  const totalGeral = dados.reduce((t, c) => t + c.total, 0) || 1;
  return topo("Clientes", "Tomadores dos seus serviços", `<button class="btn" data-acao="novoCliente">+ Novo cliente</button>`) +
    `<div class="card"><div class="tabela-rol"><table>
      <thead><tr><th>Cliente</th><th>CPF/CNPJ</th><th>Cidade</th><th class="num">Notas ${ANO}</th><th class="num">Faturado ${ANO}</th><th class="num">Participação</th></tr></thead>
      <tbody>${dados.map(c => `<tr><td><b>${esc(c.nome)}</b><br><small class="muted">${esc(c.email)}</small></td><td>${esc(c.doc)}</td><td>${esc(c.cidade)}</td><td class="num">${c.qtd}</td><td class="num">${brl(c.total)}</td><td class="num">${pct(c.total / totalGeral)}</td></tr>`).join("")}</tbody>
    </table></div></div>
    ${dados[0] && dados[0].total / totalGeral > 0.4 ? cartaoAlerta({ nivel: "atencao", titulo: "Receita concentrada em um cliente", texto: `${dados[0].nome} responde por ${pct(dados[0].total / totalGeral)} do faturamento.` }) : ""}`;
};

telas.declaracao = () => {
  const s = S(), fat = faturamento(), desp = despesasAno();
  const atual = s.obrigacoes.find(o => o.id === `dasn${ANO}`), anterior = s.obrigacoes.find(o => o.id === `dasn${ANO - 1}`);
  const liberada = atual && HOJE_DEMO >= atual.liberaEm;
  const servico = fat.total, comNota = fat.comNota.reduce((a, b) => a + b, 0), semNota = fat.semNota.reduce((a, b) => a + b, 0);
  const isento = servico * 0.32, lucro = servico - desp, tributavel = Math.max(lucro - isento, 0);
  const dasAbertos = s.das.filter(d => d.status !== "Pago").length;
  const check = (ok, txt) => `<div style="display:flex;gap:8px;margin:6px 0"><span class="st ${ok ? "ok" : "atencao"}">${ok ? "✓" : "!"}</span>${txt}</div>`;
  return topo("Declaração <b>anual</b>", "DASN-SIMEI preenchida automaticamente com as suas notas e receitas") +
    `<div class="grade g2i">
      <div class="card"><h2>DASN-SIMEI ${ANO} <span class="st ${liberada ? "atencao" : "info"}">${liberada ? "Pronta para enviar" : "Liberada em " + dataBR(atual?.liberaEm)}</span></h2>
        <div class="linhas-valor">
          <span>Receita bruta total</span><b>${brl(fat.total)}</b>
          <span class="muted">· comércio e indústria</span><span>${brl(0)}</span>
          <span class="muted">· prestação de serviços</span><span>${brl(servico)}</span>
          <span>Teve empregado no ano?</span><b>${s.empresa.empregado ? "Sim" : "Não"}</b>
        </div>
        <div class="mt">${check(true, `${s.notas.filter(n => n.status === "Autorizada" && n.data.startsWith(ANO)).length} notas autorizadas somadas (${brl0(comNota)})`)}${check(true, `Receitas sem nota lançadas (${brl0(semNota)})`)}${check(!dasAbertos, dasAbertos ? `${dasAbertos} DAS de ${ANO} em aberto: a declaração pode ser enviada, mas regularize as guias` : "Todos os DAS do ano pagos")}${check(true, `Prazo final: ${dataBR(atual?.vencimento)}`)}</div>
        <button class="btn mt" data-acao="transmitirDASN" ${liberada ? "" : "disabled"}>Transmitir para a Receita</button>
        ${liberada ? "" : `<p class="muted" style="font-size:12px">A Receita abre a entrega em ${dataBR(atual?.liberaEm)}. Vamos te lembrar.</p>`}
      </div>
      <div class="card"><h2>Seu Imposto de Renda (pessoa física) <small>estimativa</small></h2>
        <p style="margin-top:0">Parte do lucro do MEI é isenta no IR da pessoa física. Para serviços, a parcela isenta é 32% da receita bruta.</p>
        <div class="linhas-valor">
          <span>Receita bruta do MEI</span><b>${brl0(servico)}</b><span>Despesas do negócio</span><b>− ${brl0(desp)}</b>
          <span>Lucro apurado</span><b>${brl0(lucro)}</b><span>Parcela isenta (32%)</span><b>${brl0(isento)}</b>
          <span class="t">Parcela tributável</span><span class="t">${brl0(tributavel)}</span>
        </div>
        <p class="muted" style="font-size:12px">O lucro acima da parcela isenta entra como rendimento tributável na declaração do titular. Sem controle das despesas, só a parcela isenta pode ser usada. A equipe SuperMEI confirma os valores na sua declaração de IR.</p>
      </div>
    </div>
    ${anterior ? `<div class="card mt"><h2>Declarações anteriores</h2><table><thead><tr><th>Ano</th><th>Situação</th><th>Entregue em</th><th>Recibo</th></tr></thead><tbody><tr><td>${ANO - 1}</td><td><span class="st ok">✓ Entregue</span></td><td>${dataBR(anterior.entregueEm)}</td><td>${anterior.recibo}</td></tr></tbody></table></div>` : ""}`;
};

telas.agenda = () => {
  const s = S(), itens = agenda();
  s.obrigacoes.filter(o => o.status === "Entregue").forEach(o => itens.push({ data: o.entregueEm, titulo: o.titulo, detalhe: "Entregue", nivel: "ok" }));
  s.das.filter(d => d.status === "Pago").forEach(d => itens.push({ data: d.dataPagamento, titulo: `DAS de ${compBR(d.competencia)}`, detalhe: `Pago ${brl(d.valorPago)}`, nivel: "ok" }));
  itens.sort((a, b) => b.data.localeCompare(a.data));
  const futuros = itens.filter(i => i.nivel !== "ok").sort((a, b) => a.data.localeCompare(b.data)), feitos = itens.filter(i => i.nivel === "ok").slice(0, 8);
  const linha = i => { const d = Regras.parse(i.data); return `<div class="venc"><div class="dia"><b>${Regras.pad(d.getDate())}</b><small>${MESES[d.getMonth()]}/${String(d.getFullYear()).slice(2)}</small></div><div class="o"><b>${esc(i.titulo)}</b><small>${esc(i.detalhe)}</small></div><span class="st ${i.nivel === "info" ? "neutro" : i.nivel}">${{ urgente: "! Urgente", atencao: "Atenção", info: "Agendado", ok: "✓ Feito" }[i.nivel]}</span></div>`; };
  return topo("Agenda", "Todos os prazos do seu MEI num lugar só", `<button class="btn sec" data-acao="exportarAgenda">Adicionar ao Google Agenda</button>`) +
    `<div class="grade g2i"><div class="card"><h2>Próximos</h2>${futuros.map(linha).join("")}</div><div class="card"><h2>Concluídos recentes</h2>${feitos.map(linha).join("")}</div></div>`;
};

telas.integracoes = () => {
  const s = S(), i = s.integracoes;
  const card = (sigla, nome, desc, on, acao) => `<div class="card integ"><div class="logo-i">${sigla}</div><div style="flex:1"><b>${nome}</b> <span class="st ${on ? "ok" : "neutro"}">${on ? "✓ Conectado (demonstração)" : "Não conectado"}</span><p>${desc}</p>${on ? "" : `<button class="btn sec peq" data-acao="${acao}">Conectar</button>`}</div></div>`;
  return topo("Integrações", "O que o portal conecta para você não digitar nada duas vezes") +
    `<div class="grade g2i">
      <div class="card integ"><div class="logo-i">RF</div><div style="flex:1"><b>Receita Federal (PGMEI e DASN-SIMEI)</b> <span class="st info">Manual pela equipe</span><p>Hoje a equipe SuperMEI consulta o PGMEI, lança a situação e anexa a guia; você recebe tudo aqui. Depois, a consulta passa a ser automática pelo Serpro Integra Contador, com procuração eletrônica.</p></div></div>
      ${card("NFS", "Emissor Nacional da NFS-e", "Emite, cancela e consulta notas de serviço no Padrão Nacional, com envio automático do PDF e do XML ao cliente.", i.nfse)}
      ${card("OF", "Banco (Open Finance)", "Importa o extrato da conta PJ e concilia com as notas e despesas automaticamente.", i.banco, "conectarBanco")}
      ${card("WA", "WhatsApp", "Lembrete de DAS, aviso de limite e envio da nota ao cliente pelo WhatsApp.", i.whatsapp, "conectarWhatsapp")}
      ${card("MKT", "Marketplaces e maquininhas", "Mercado Livre, Shopee, iFood, Mercado Pago, Stone: vendas entram no faturamento do mês.", i.marketplace, "conectarMarketplace")}
      ${card("CAL", "Google Agenda e Outlook", "Todos os vencimentos do MEI na sua agenda pessoal.", false, "exportarAgenda")}
    </div>`;
};

function cartaoUpgrade(rota) {
  const k = planoMinimo(rota), pl = PLANOS[k];
  return `<div class="card upgrade"><span class="st info">Plano ${pl.nome}</span><h2>DAS, prazos e financeiro no mesmo lugar</h2>
    <p class="muted">O seu plano cobre a emissão de notas. No ${pl.titulo} o portal também gera o DAS, avisa os vencimentos, organiza o financeiro e prepara a declaração anual.</p>
    <ul class="lista-ok">${pl.itens.slice(1, 5).map(i => `<li>${esc(i)}</li>`).join("")}</ul>
    <a class="btn" href="#planos">Conhecer os planos</a></div>`;
}

const NOMES_ROTA = Object.fromEntries(MENU_MEI.map(([r, t]) => [r, t]));
const DESCR_ROTA = {
  das: "Guia do DAS todo mês, com Pix e código de barras, aviso antes do vencimento e comprovante guardado.",
  financeiro: "Entradas e saídas do MEI, separadas das contas pessoais, com relatório mensal de receitas brutas.",
  declaracao: "Declaração anual (DASN-SIMEI) montada a partir das notas e lançamentos do ano, pronta para enviar.",
  agenda: "Todos os prazos do MEI num lugar só: DAS, declaração, certificado, certidões e alvará.",
  conta: "Conta bancária PJ com Pix e boleto. O extrato entra sozinho no financeiro e o DAS sai direto da conta.",
};
telas.bloqueado = rota => {
  const k = planoMinimo(rota), pl = PLANOS[k];
  return topo(NOMES_ROTA[rota], `Disponível a partir do plano ${pl.titulo}`) +
    `<div class="card upgrade" style="max-width:720px"><span class="st info">${ico(ICO_CADEADO)} Não incluído no seu plano</span>
      <h2>${esc(NOMES_ROTA[rota])}</h2><p>${esc(DESCR_ROTA[rota] || "")}</p>
      <ul class="lista-ok">${pl.itens.map(i => `<li>${esc(i)}</li>`).join("")}</ul>
      <div class="acoes"><a class="btn" href="#planos">Ver os planos</a><button class="btn sec" data-acao="mudarPlano" data-v="${k}">Mudar para o ${pl.titulo} (demonstração)</button></div></div>`;
};

telas.planos = () => {
  const atual = planoAtual();
  const recursos = [
    ["Emissão de NFS-e e cadastro de clientes", "nota"], ["Painel com limite de faturamento", "nota"], ["Perguntas frequentes e suporte", "nota"],
    ["DAS mensal com Pix e comprovante", "gestao"], ["Agenda de prazos e alertas", "gestao"], ["Financeiro e relatório mensal", "gestao"], ["Declaração anual (DASN-SIMEI)", "gestao"],
    ["Conta PJ com Pix e boleto", "completo"], ["Extrato conciliado automaticamente", "completo"], ["DAS pago direto da conta", "completo"],
  ];
  const nivel = k => ORDEM_PLANOS.indexOf(k);
  return topo("Planos do SuperMEI", "Três pacotes, do básico ao completo. Os preços ainda serão definidos.") +
    `<div class="grade g3 planos">${ORDEM_PLANOS.map(k => { const pl = PLANOS[k], eh = k === atual;
      return `<div class="card plano ${eh ? "atual" : ""} ${k === "gestao" ? "recomendado" : ""}">
        ${k === "gestao" ? `<span class="faixa-rec">Mais indicado</span>` : ""}
        <div class="rot">${pl.titulo}</div><h2>${esc(pl.resumo)}</h2>
        <div class="preco">R$ --<small>/mês</small></div><p class="muted" style="margin:0 0 1rem;font-size:.82rem">preço a definir</p>
        <ul class="lista-ok">${pl.itens.map(i => `<li>${esc(i)}</li>`).join("")}</ul>
        ${eh ? `<button class="btn sec" disabled>Seu plano atual</button>` : `<button class="btn ${nivel(k) > nivel(atual) ? "" : "sec"}" data-acao="mudarPlano" data-v="${k}">${nivel(k) > nivel(atual) ? "Assinar" : "Mudar para"} o ${pl.nome}</button>`}
      </div>`; }).join("")}</div>
    <div class="card mt"><h2>Compare os planos</h2><div class="tabela-rol"><table><thead><tr><th>Recurso</th>${ORDEM_PLANOS.map(k => `<th class="centro">${PLANOS[k].nome}</th>`).join("")}</tr></thead>
      <tbody>${recursos.map(([t, min]) => `<tr><td>${t}</td>${ORDEM_PLANOS.map(k => `<td class="centro">${nivel(k) >= nivel(min) ? `<span class="st ok">✓</span>` : `<span class="muted">-</span>`}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
      <p class="ajuda" style="margin-top:.8rem">Na demonstração a troca de plano é imediata e serve para ver o que cada pacote mostra. Contratação, cobrança e conta bancária dependem de parceiros ainda a definir.</p></div>`;
};

telas.conta = () => {
  const s = S(), mesAtual = HOJE_DEMO.slice(0, 7);
  const meses = [10, 11, 12].map(m => `${ANO}-${Regras.pad(m)}`);
  const saldo = 1850 + meses.reduce((t, m) => t + resumoMes(m).resultado, 0);
  const mov = resumoMes(mesAtual).mov.slice(0, 10), r = resumoMes(mesAtual);
  const das = s.das.find(d => d.status !== "Pago" && !statusDAS(d).vencido);
  return topo("Conta PJ", "Conta bancária do MEI, ligada às notas, ao DAS e ao financeiro",
      `<button class="btn" data-acao="contaPix">Pix</button><button class="btn sec" data-acao="contaBoleto">Cobrar com boleto</button>`) +
    `<div class="grade g4">
      ${kpi("Saldo disponível", brl(saldo), "conta de demonstração", true)}
      ${kpi(`Entrou em ${MESES_LONGOS[HOJE.getMonth()]}`, brl0(r.receitas), "Pix, boletos e transferências")}
      ${kpi(`Saiu em ${MESES_LONGOS[HOJE.getMonth()]}`, brl0(r.despesas + r.retiradas), "contas, compras e retiradas")}
      ${kpi("Próximo DAS", das ? brl(das.valor) : "-", das ? `débito em ${dataBR(das.vencimento)}` : "nenhum em aberto")}
    </div>
    <div class="grade g2 mt">
      <div class="card"><h2>Extrato de ${MESES_LONGOS[HOJE.getMonth()]} <small>cada linha já entra no financeiro</small></h2>
        <div class="tabela-rol"><table><thead><tr><th>Data</th><th>Descrição</th><th class="num">Valor</th></tr></thead><tbody>
        ${mov.map(m => `<tr><td>${dataBR(m.data)}</td><td><b>${esc(m.descricao)}</b><br><small class="muted">${esc(m.categoria)}</small></td><td class="num" style="color:${m.valor < 0 ? "var(--vermelho)" : "var(--verde)"}">${m.valor < 0 ? "- " : "+ "}${brl(Math.abs(m.valor))}</td></tr>`).join("") || `<tr><td colspan="3" class="vazio">Sem movimentos no mês</td></tr>`}
        </tbody></table></div></div>
      <div>
        <div class="card"><h2>Dados da conta</h2><div class="linhas-valor">
          <span>Titular</span><b>${esc(s.empresa.razao || s.empresa.fantasia)}</b>
          <span>Chave Pix (CNPJ)</span><b>${s.empresa.cnpj}</b>
          <span>Banco</span><b>Parceiro a definir</b>
          <span>Agência / conta</span><b>0001 / 000000-0</b></div></div>
        <div class="card mt"><h2>Automático</h2>
          <div class="alerta info"><span class="ic">✓</span><div class="txt"><b>DAS em débito automático</b>A guia do mês é paga no vencimento, com o saldo da conta.</div></div>
          <div class="alerta info"><span class="ic">✓</span><div class="txt"><b>Nota paga, nota baixada</b>Quando o cliente paga o Pix ou boleto da nota, ela aparece como recebida.</div></div>
          <div class="alerta info"><span class="ic">✓</span><div class="txt"><b>Separação do pessoal</b>Retiradas para a pessoa física ficam marcadas como retirada do dono.</div></div>
        </div>
      </div>
    </div>`;
};

const FAQ = [
  ["Sobre o MEI", [
    ["Quanto o MEI pode faturar por ano?", `Até ${brl0(Regras.LIMITE_ANUAL)} por ano. No ano em que o MEI foi aberto, o limite é proporcional: ${brl0(Regras.LIMITE_MENSAL)} por mês de atividade. O painel mostra quanto você já usou e quanto ainda pode faturar.`],
    ["E se eu passar do limite?", "Se passar até 20% (até R$ 97.200), você continua MEI até dezembro, paga um DAS complementar sobre o excesso e vira Microempresa a partir de janeiro. Se passar mais de 20%, o desenquadramento volta para janeiro do mesmo ano e os impostos são recalculados como Microempresa. Fale com a equipe SuperMEI antes de chegar lá."],
    ["Quanto custa o DAS?", `É um valor fixo por mês: 5% do salário mínimo para o INSS (${brl(Regras.valorDAS(2026, {}).inss)} em 2026), mais R$ 1 de ICMS para comércio e indústria e R$ 5 de ISS para serviços. Não depende de quanto você faturou.`],
    ["Quando vence o DAS e o que acontece se atrasar?", "Vence no dia 20 do mês seguinte. Em atraso, tem multa de 0,33% por dia (até 20%) e juros pela Selic. Com DAS em aberto, os meses não contam para aposentadoria e auxílios do INSS, e o MEI pode ser cobrado na dívida ativa."],
    ["O que é a declaração anual (DASN-SIMEI)?", "É a declaração do faturamento do ano anterior, entregue todo ano até 31 de maio, mesmo sem faturamento. Atrasar gera multa. O portal monta a declaração com as notas e receitas lançadas."],
    ["O MEI pode ter funcionário?", "Pode ter um empregado, que receba o salário mínimo ou o piso da categoria. Nesse caso também há FGTS, INSS do empregado e eSocial, que a equipe SuperMEI pode cuidar."],
  ]],
  ["Notas fiscais", [
    ["Preciso emitir nota para todo cliente?", "Para empresas (CNPJ), sim. Para pessoa física, a nota é opcional, mas emitir ajuda a comprovar o faturamento e a renda."],
    ["Que nota o MEI de serviço emite?", "A NFS-e no Padrão Nacional, que é obrigatória para o MEI. O portal emite direto no Emissor Nacional e envia o PDF e o XML ao cliente."],
    ["Por que o portal bloqueou um serviço?", "O MEI só pode emitir nota de atividades que estão no CNPJ (CNAE). Se precisar de outra atividade, a equipe SuperMEI ajuda a incluir, quando ela é permitida para MEI."],
    ["Como cancelo uma nota?", "Na tela de Notas fiscais, abra a nota e use Cancelar, informando o motivo. Depois do prazo do Emissor Nacional, o cancelamento passa a depender de análise do município."],
  ]],
  ["Planos e conta", [
    ["O que cada plano inclui?", "Nota: emissão de nota fiscal. Gestão: nota, financeiro, DAS e declaração anual. Completo: tudo isso e a conta bancária PJ. A tela Meu plano mostra a comparação completa."],
    ["Posso trocar de plano?", "Sim. Ao subir de plano, as telas novas aparecem na hora, com os dados que você já tem. Ao descer, os dados ficam guardados e voltam se você subir de novo."],
    ["A conta PJ é obrigatória?", "Não. Ela vem só no plano Completo. Quem já tem conta em outro banco pode usar o plano Gestão e lançar os movimentos, ou conectar o extrato quando a integração bancária estiver pronta."],
  ]],
  ["Segurança e atendimento", [
    ["Quem acessa meus dados?", "Você e a equipe SuperMEI que atende o seu MEI. Para falar com a Receita em seu nome, a equipe SuperMEI usa uma procuração eletrônica que você mesmo autoriza no e-CAC e pode cancelar quando quiser."],
    ["Como falo com um contador?", "Pelo WhatsApp do SuperMEI ou pelos alertas do portal, que já levam ao assunto certo. Em mudanças maiores, como passar para Microempresa, a equipe SuperMEI faz o planejamento com você."],
  ]],
];
telas.faq = () => topo("Perguntas frequentes", "Respostas rápidas sobre o MEI, as notas, os planos e o portal") +
  `<div class="faq">${FAQ.map(([grupo, qs]) => `<div class="card"><h2>${grupo}</h2>${qs.map(([q, r]) => `<details><summary>${esc(q)}</summary><p>${esc(r)}</p></details>`).join("")}</div>`).join("")}
  <div class="caixa">Não achou a resposta? Fale com a equipe SuperMEI pelo WhatsApp. As regras acima valem para 2026 e podem mudar.</div></div>`;

// ---------- Telas da equipe ----------
telas.carteira = () => {
  const s = S(), fat = faturamento().total;
  const linhas = s.carteira.map(c => ({ ...c, faturado: c.atual ? fat : c.faturado, dasAtraso: c.atual ? s.das.filter(d => statusDAS(d).vencido).length : c.dasAtraso }))
    .map(c => ({ ...c, p: c.faturado / c.limite, certDias: c.certificado ? diasAte(c.certificado) : null, semAcesso: diasAte(c.acesso) * -1 }));
  const filtros = {
    todos: ["Todos", () => true],
    atraso: ["DAS em atraso", c => c.dasAtraso > 0],
    limite: ["Acima de 80% do limite", c => c.p >= 0.8],
    cert: ["Certificado vence em 45 dias", c => c.certDias !== null && c.certDias <= 45],
    acesso: ["Sem acesso há 30 dias", c => c.semAcesso > 30],
  };
  const lista = linhas.filter(filtros[ui.filtroCarteira][1]).sort((a, b) => b.p - a.p);
  const n = k => linhas.filter(filtros[k][1]).length;
  const nivelP = p => p > 1 ? "urgente" : p >= 0.9 ? "urgente" : p >= 0.7 ? "atencao" : "ok";
  const oportunidades = linhas.filter(c => c.p >= 0.9);
  return topo("Carteira de <b>MEIs</b>", "Visão da equipe SuperMEI: quem precisa de ação hoje", `<button class="btn sec" data-acao="lembreteLote">Enviar lembrete de DAS em lote</button>`) +
    `<div class="grade g4">
      ${kpi("MEIs na carteira", linhas.length, "clientes ativos", true)}
      ${kpi("DAS em atraso", n("atraso"), `${linhas.reduce((t, c) => t + c.dasAtraso, 0)} guia(s) no total`)}
      ${kpi("Perto do limite", n("limite"), "acima de 80% em " + ANO)}
      ${kpi("DASN-SIMEI " + ANO, linhas.filter(c => c.dasn === "Pendente").length, "a entregar até 31/05/" + (ANO + 1))}
    </div>
    ${oportunidades.length ? `<div class="card mt">${cartaoAlerta({ nivel: "info", titulo: `${oportunidades.length} MEI(s) acima de 90% do limite: oportunidade de migração para ME`, texto: oportunidades.map(c => `${c.nome} (${pct(c.p)})`).join(" · ") + ". Ofereça planejamento tributário para " + (ANO + 1) + " antes do desenquadramento." })}</div>` : ""}
    <div class="card mt">
      <div class="chips">${Object.entries(filtros).map(([k, [t]]) => `<button class="chip ${ui.filtroCarteira === k ? "ativo" : ""}" data-acao="filtroCarteira" data-v="${k}">${t} (${n(k)})</button>`).join("")}</div>
      <div class="tabela-rol"><table>
        <thead><tr><th>Empresa</th><th>Cidade</th><th class="num">Faturado ${ANO}</th><th style="width:170px">Uso do limite</th><th class="num">DAS atraso</th><th>Certificado</th><th>Último acesso</th><th></th></tr></thead>
        <tbody>${lista.map(c => `<tr ${c.atual ? `class="clicavel" data-acao="abrirMEI"` : ""}>
          <td><b>${esc(c.nome)}</b><br><small class="muted">${esc(c.atividade)} · <span style="white-space:nowrap">${c.cnpj}</span></small></td><td>${esc(c.cidade)}</td><td class="num">${brl0(c.faturado)}</td>
          <td><div style="display:flex;align-items:center;gap:8px"><div style="flex:1;height:8px;background:var(--fundo-suave);border-radius:5px"><div style="height:100%;width:${Math.min(c.p, 1) * 100}%;border-radius:5px;background:${{ ok: "var(--azul)", atencao: "var(--pendente)", urgente: "var(--erro)" }[nivelP(c.p)]}"></div></div><span class="st ${nivelP(c.p)}" style="min-width:58px;justify-content:center">${pct(c.p)}</span></div></td>
          <td class="num">${c.dasAtraso ? `<span class="st urgente">! ${c.dasAtraso}</span>` : `<span class="st ok">✓</span>`}</td>
          <td>${c.certificado ? `<span class="st ${c.certDias <= 15 ? "urgente" : c.certDias <= 45 ? "atencao" : "neutro"}">${dataBR(c.certificado)}</span>` : `<span class="muted">não tem</span>`}</td>
          <td>${c.semAcesso > 30 ? `<span class="st atencao">${dataBR(c.acesso)}</span>` : dataBR(c.acesso)}</td>
          <td class="direita">${c.atual ? `<button class="btn sec peq" data-acao="abrirMEI">Abrir</button>` : `<button class="btn sec peq" data-acao="contatar" data-nome="${esc(c.nome)}">Contatar</button>`}</td></tr>`).join("")}
        </tbody></table></div>
    </div>`;
};

telas.atualizar = () => {
  const s = S(), r = rotina(), comp = COMP_ROTINA;
  const feitos = new Set(r.registros.filter(x => x.tipo === "DAS" && x.competencia === comp).map(x => x.cnpj));
  const pedidos = pedidosAbertos(), hist = [...r.registros].sort((a, b) => b.em.localeCompare(a.em)).slice(0, 10);
  const descr = x => x.tipo === "DAS" ? `DAS ${compBR(x.competencia)} · ${x.situacao}${x.pagoEm ? ` em ${dataBR(x.pagoEm)}` : ""} · ${brl(x.valor)}` : `Declaração anual ${x.ano} · recibo ${esc(x.recibo || "-")}`;
  return topo("Atualizar <b>MEIs</b>", "Sem integração com a Receita: a equipe consulta o PGMEI, lança aqui e o cliente vê no portal",
      `<a class="btn sec" href="${PGMEI_URL}" target="_blank" rel="noopener">Abrir o PGMEI</a><button class="btn" data-acao="novoRegistro">+ Lançar atualização</button>`) +
    `<div class="grade g4">
      ${kpi("Competência da rotina", `<span style="font-size:1.45rem">${compBR(comp)}</span>`, `DAS vence em ${dataBR(Regras.vencimentoDAS(comp))}`, true)}
      ${kpi("Atualizados", `${feitos.size} de ${s.carteira.length}`, "MEIs com o DAS do mês lançado")}
      ${kpi("Faltam", s.carteira.length - feitos.size, `cerca de ${Math.ceil((s.carteira.length - feitos.size) * 4)} min de trabalho`)}
      ${kpi("Pedidos dos clientes", pedidos.length, pedidos.length ? "aguardando atualização" : "nenhum pendente")}
    </div>
    ${pedidos.length ? `<div class="card mt"><h2>Pedidos de atualização <small>feitos pelos clientes no portal</small></h2>${pedidos.map(x => `<div class="alerta atencao"><span class="ic">!</span><div class="txt"><b>${esc(x.empresa)}</b>Pediu em ${quando(x.em)} · CNPJ ${x.cnpj}</div><button class="btn peq" data-acao="novoRegistro" data-cnpj="${x.cnpj}">Atualizar agora</button></div>`).join("")}</div>` : ""}
    <div class="grade g2 mt">
      <div class="card"><h2>Rotina de ${compBR(comp)} <small>${feitos.size} de ${s.carteira.length} feitos</small></h2>
        <div class="tabela-rol"><table><thead><tr><th>Empresa</th><th>Última atualização</th><th></th></tr></thead><tbody>
        ${[...s.carteira].sort((a, b) => feitos.has(a.cnpj) - feitos.has(b.cnpj) || a.nome.localeCompare(b.nome)).map(c => { const u = ultimaDe(c.cnpj), ok = feitos.has(c.cnpj);
          return `<tr><td><b>${esc(c.nome)}</b><br><small class="muted">${c.cnpj} <button class="link" style="font-size:.75rem" data-acao="copiar" data-t="${c.cnpj.replace(/\D/g, "")}">copiar</button></small></td>
          <td>${u ? `${quando(u.em)}<br><small class="muted">${descr(u)}</small>` : `<span class="muted">nunca</span>`}</td>
          <td class="direita">${ok ? `<span class="st ok">✓ Feito</span>` : `<button class="btn sec peq" data-acao="novoRegistro" data-cnpj="${c.cnpj}">Lançar</button>`}</td></tr>`; }).join("")}
        </tbody></table></div></div>
      <div>
        <div class="card"><h2>Como fazer</h2><ol class="passos">
          <li>Copie o CNPJ e abra o PGMEI (pede só o CNPJ e o captcha).</li>
          <li>Em <b>Emitir guia</b>, gere o DAS de ${compBR(comp)} e salve o PDF.</li>
          <li>Em <b>Consulta extrato/pendências</b>, veja o que está pago e o que está em aberto.</li>
          <li>Clique em <b>Lançar</b>, informe a situação e anexe o PDF. O cliente vê na hora.</li></ol>
          <p class="ajuda">O captcha é resolvido pela pessoa da equipe. Quando o Serpro for contratado, estes passos viram automáticos e a tela continua igual para o cliente.</p></div>
        <div class="card mt"><h2>Histórico</h2>${hist.map(x => `<div class="venc"><div class="o"><b>${esc(x.empresa)}</b><small>${descr(x)}${x.arquivo ? ` · ${esc(x.arquivo.nome)}` : ""}<br>${esc(x.por)} · ${quando(x.em)}</small></div></div>`).join("")}</div>
      </div>
    </div>`;
};

// ---------- Ações ----------
const acoes = {
  sair() { Auth.sair(); },
  mudarPlano(d) { S().plano = d.v; Store.save(); renderLateral(); toast(`Plano ${PLANOS[d.v].titulo} ativado (demonstração).`); if (!tem(location.hash.replace(/^#\/?/, ""))) location.hash = "#planos"; render(); },
  contaPix() { toast("Pix pela conta PJ: disponível quando o banco parceiro for definido (simulado)."); },
  contaBoleto() { toast("Boleto de cobrança ligado à nota: disponível com o banco parceiro (simulado)."); },
  perfil(d) { if (d.v === "equipe" && Auth.sessao?.perfil !== "equipe") return; S().perfil = d.v; Store.save(); renderLateral(); location.hash = d.v === "mei" ? "#painel" : "#carteira"; render(); },
  abrirMEI() { acoes.perfil({ v: "mei" }); },
  filtroNotas(d) { ui[d.campo] = d.v; render(); },
  filtroCarteira(d) { ui.filtroCarteira = d.v; render(); },
  resetar() { abrirModal("Restaurar dados", "<p>Voltar todos os dados de demonstração ao início? Notas, lançamentos e pagamentos feitos aqui serão apagados.</p>", `<button class="btn sec" data-fechar>Cancelar</button><button class="btn" data-acao="confirmarReset">Restaurar</button>`, 480); },
  confirmarReset() { Store.reset(); fecharModal(); renderLateral(); render(); toast("Dados de demonstração restaurados."); },

  async sincronizarDAS(d, b) { acoes.pedirAtualizacao(); },
  pedirAtualizacao() {
    const s = S(), r = rotina();
    if (pedidosAbertos().some(x => x.cnpj === s.empresa.cnpj)) return toast("Seu pedido já está com a equipe SuperMEI.");
    r.solicitacoes.push({ id: Store.novoId(), cnpj: s.empresa.cnpj, empresa: s.empresa.fantasia, em: agoraDemo(), por: Auth.sessao?.nome || "", atendida: false });
    Store.save(); render(); toast("Pedido enviado. A equipe SuperMEI atualiza seu DAS em até 1 dia útil.");
  },
  verAnexo(d) {
    const das = S().das.find(x => x.competencia === d.c), a = das.arquivo;
    abrirModal("PDF da guia", `<div class="linhas-valor"><span>Arquivo</span><b>${esc(a.nome)}</b><span>Tamanho</span><b>${(a.tamanho / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 0 })} KB</b><span>Competência</span><b>${compBR(das.competencia)}</b></div>
      ${a.dados ? "" : `<p class="ajuda mt">Arquivo de demonstração: na operação real, aqui abre o PDF que a equipe SuperMEI baixou do PGMEI.</p>`}`,
      `<button class="btn sec" data-fechar>Fechar</button>${a.dados ? `<a class="btn" href="${a.dados}" download="${esc(a.nome)}">Baixar PDF</a>` : ""}`, 480);
  },
  novoRegistro(d) {
    const s = S(), sel = d.cnpj || s.carteira[0].cnpj;
    abrirModal("Lançar atualização", `<div class="form">
      <div class="campo cheio"><label for="rEmp">Empresa</label><select id="rEmp">${s.carteira.map(c => `<option value="${c.cnpj}" ${c.cnpj === sel ? "selected" : ""}>${esc(c.nome)} · ${c.cnpj}</option>`).join("")}</select></div>
      <div class="campo cheio"><label for="rTipo">O que foi consultado</label><select id="rTipo"><option value="DAS">DAS mensal (PGMEI)</option><option value="DASN">Declaração anual entregue (DASN-SIMEI)</option></select></div>
      <div class="so-das campo"><label for="rComp">Competência</label><input id="rComp" type="month" value="${COMP_ROTINA}" max="${HOJE_DEMO.slice(0, 7)}"></div>
      <div class="so-das campo"><label for="rValor">Valor da guia (R$)</label><input id="rValor" type="number" step="0.01" value="86.05"></div>
      <div class="so-das campo"><label for="rVenc">Vencimento</label><input id="rVenc" type="date" value="${Regras.vencimentoDAS(COMP_ROTINA)}"></div>
      <div class="so-das campo"><label for="rSit">Situação no PGMEI</label><select id="rSit"><option>Em aberto</option><option>Pago</option></select></div>
      <div class="so-das so-pago campo cheio" hidden><label for="rPago">Pago em</label><input id="rPago" type="date" value="${HOJE_DEMO}" max="${HOJE_DEMO}"></div>
      <div class="so-dasn campo" hidden><label for="rAno">Ano declarado</label><input id="rAno" type="number" value="${ANO - 1}"></div>
      <div class="so-dasn campo" hidden><label for="rRecibo">Número do recibo</label><input id="rRecibo" placeholder="0000.00.00.0000000"></div>
      <div class="campo cheio"><label for="rArq">PDF da guia ou do recibo</label><input id="rArq" type="file" accept="application/pdf,.pdf"><p class="ajuda">Na demonstração o arquivo fica só neste navegador (até 400 KB).</p></div>
      <div class="campo cheio"><label for="rObs">Recado para o cliente (opcional)</label><textarea id="rObs" rows="2" placeholder="Ex.: guia de julho em aberto, podemos parcelar"></textarea></div></div>`,
      `<button class="btn sec" data-fechar>Cancelar</button><button class="btn" data-acao="salvarRegistro">Salvar e publicar para o cliente</button>`, 640);
    const tipo = () => { const das = $("#rTipo").value === "DAS"; document.querySelectorAll(".so-das").forEach(e => e.hidden = !das); document.querySelectorAll(".so-dasn").forEach(e => e.hidden = das); if (das) $(".so-pago").hidden = $("#rSit").value !== "Pago"; };
    $("#rTipo").addEventListener("change", tipo); $("#rSit").addEventListener("change", tipo);
    $("#rComp").addEventListener("change", () => { if ($("#rComp").value) $("#rVenc").value = Regras.vencimentoDAS($("#rComp").value); });
  },
  async salvarRegistro(d, b) {
    const s = S(), r = rotina(), cnpj = $("#rEmp").value, c = s.carteira.find(x => x.cnpj === cnpj), tipo = $("#rTipo").value;
    const f = $("#rArq").files[0];
    if (f && f.size > 400 * 1024) return toast("PDF maior que 400 KB: na demonstração, use um arquivo menor.");
    const dados = f ? await new Promise(ok => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.readAsDataURL(f); }) : null;
    const arquivo = f ? { nome: f.name, tamanho: f.size, dados } : null;
    const reg = { id: Store.novoId(), cnpj, empresa: c.nome, tipo, arquivo, obs: $("#rObs").value.trim(), por: Auth.sessao?.nome || "Equipe SuperMEI", em: agoraDemo() };
    if (tipo === "DAS") {
      const comp = $("#rComp").value, valor = Number($("#rValor").value), venc = $("#rVenc").value, sit = $("#rSit").value, pago = sit === "Pago" ? $("#rPago").value : null;
      if (!comp || !(valor > 0) || !venc || (sit === "Pago" && !pago)) return toast("Preencha competência, valor, vencimento e data do pagamento.");
      Object.assign(reg, { competencia: comp, valor, vencimento: venc, situacao: sit, pagoEm: pago });
      if (cnpj === s.empresa.cnpj) {
        let das = s.das.find(x => x.competencia === comp);
        if (!das) { das = { competencia: comp }; s.das.push(das); }
        Object.assign(das, { valor, vencimento: venc, status: sit === "Pago" ? "Pago" : "Em aberto", dataPagamento: pago, valorPago: pago ? Regras.encargosAtraso(valor, venc, pago).total : null, fonte: "manual" });
        if (arquivo) das.arquivo = arquivo;
      }
    } else {
      const ano = Number($("#rAno").value), recibo = $("#rRecibo").value.trim();
      if (!ano || !recibo) return toast("Informe o ano e o número do recibo.");
      Object.assign(reg, { ano, recibo });
      if (cnpj === s.empresa.cnpj) { const o = s.obrigacoes.find(x => x.id === "dasn" + ano); if (o) Object.assign(o, { status: "Entregue", entregueEm: HOJE_DEMO, recibo }); }
      else c.dasn = "Entregue";
    }
    r.registros.push(reg);
    r.solicitacoes.filter(x => x.cnpj === cnpj && !x.atendida).forEach(x => { x.atendida = true; x.atendidaEm = reg.em; });
    try { Store.save(); } catch { /* sem espaço */ }
    fecharModal(); renderLateral(); render(); toast(`Atualização de ${c.nome} publicada. O cliente já vê no portal.`);
  },

  gerarDAS(d) {
    const das = S().das.find(x => x.competencia === d.c);
    const venc = das.vencimento, dataPag = HOJE_DEMO > venc ? HOJE_DEMO : venc;
    const corpo = () => {
      const dp = $("#dataPag")?.value || dataPag, e = Regras.encargosAtraso(das.valor, venc, dp);
      return `<div class="linhas-valor"><span>Valor principal</span><b>${brl(das.valor)}</b>
        <span>Multa (${e.dias} dia${e.dias === 1 ? "" : "s"} de atraso)</span><b>${brl(e.multa)}</b>
        <span>Juros (estimativa Selic)</span><b>${brl(e.juros)}</b>
        <span class="t">Total a pagar</span><span class="t">${brl(e.total)}</span></div>`;
    };
    abrirModal(`DAS de ${compBR(das.competencia)}`,
      `<div class="form"><div class="campo"><label>Vencimento original</label><input value="${dataBR(venc)}" disabled></div>
       <div class="campo"><label for="dataPag">Data em que vai pagar</label><input type="date" id="dataPag" value="${dataPag}" min="${HOJE_DEMO}"></div></div>
       <div class="caixa mt" id="calcDAS">${corpo()}</div><div id="guiaDAS"></div>`,
      `<button class="btn sec" data-fechar>Fechar</button><button class="btn sec" data-acao="marcarPago" data-c="${das.competencia}">Já paguei</button><button class="btn" data-acao="emitirGuia" data-c="${das.competencia}">Gerar guia</button>`);
    $("#dataPag").addEventListener("change", () => { $("#calcDAS").innerHTML = corpo(); $("#guiaDAS").innerHTML = ""; });
  },
  async emitirGuia(d, b) {
    const das = S().das.find(x => x.competencia === d.c), dp = $("#dataPag").value;
    const e = Regras.encargosAtraso(das.valor, das.vencimento, dp);
    const g = await comCarregando(b, () => Servicos.receita.gerarDAS(S().empresa.cnpj, d.c, dp, e.total));
    $("#guiaDAS").innerHTML = `<div class="mt"><div class="campo"><label>Linha digitável (código de barras)</label><div class="codigo">${g.linhaDigitavel}</div></div>
      <div class="campo mt"><label>Pix copia e cola</label><div class="codigo">${g.pixCopiaECola}</div></div>
      <div class="acoes mt"><button class="btn sec peq" data-acao="copiar" data-t="${g.pixCopiaECola}">Copiar Pix</button><button class="btn sec peq" data-acao="copiar" data-t="${g.linhaDigitavel}">Copiar código de barras</button><button class="btn sec peq" data-acao="whatsDAS">Enviar no WhatsApp</button></div>
      <p class="muted" style="font-size:12px">Demonstração: estes códigos são fictícios e não pagam nada. Na operação real, vale a guia em PDF que a equipe SuperMEI anexou.</p></div>`;
  },
  marcarPago(d) {
    const das = S().das.find(x => x.competencia === d.c), dp = $("#dataPag")?.value || HOJE_DEMO;
    das.status = "Pago"; das.dataPagamento = dp; das.valorPago = Regras.encargosAtraso(das.valor, das.vencimento, dp).total;
    Store.save(); fecharModal(); renderLateral(); render(); toast(`DAS de ${compBR(d.c)} marcado como pago.`);
  },
  comprovanteDAS(d) {
    const das = S().das.find(x => x.competencia === d.c);
    abrirModal("Comprovante de pagamento", `<div class="linhas-valor"><span>Competência</span><b>${compBR(das.competencia)}</b><span>Pago em</span><b>${dataBR(das.dataPagamento)}</b><span>Valor pago</span><b>${brl(das.valorPago)}</b></div><p class="muted" style="font-size:12px">Na versão real, o comprovante é baixado da Receita pela integração.</p>`, `<button class="btn" data-fechar>OK</button>`, 460);
  },
  copiar(d) { navigator.clipboard?.writeText(d.t); toast("Copiado."); },
  whatsDAS() { toast("WhatsApp ainda não está conectado. Veja em Integrações."); },

  emitirNota() {
    const s = S();
    abrirModal("Emitir NFS-e", `<div class="form">
        <div class="campo cheio"><label for="nCli">Tomador (cliente)</label><select id="nCli">${s.clientes.map(c => `<option value="${c.id}">${esc(c.nome)} · ${esc(c.doc)}</option>`).join("")}</select><div class="ajuda">Não está na lista? <a href="#clientes" data-fechar>Cadastre o cliente</a>.</div></div>
        <div class="campo cheio"><label for="nServ">Serviço</label><select id="nServ">${s.servicos.map(v => `<option value="${v.id}">${esc(v.nome)} (CNAE ${v.cnae})</option>`).join("")}</select></div>
        <div class="campo"><label for="nValor">Valor do serviço (R$)</label><input id="nValor" type="number" min="0" step="0.01" value="${s.servicos[0].valorSugerido}"></div>
        <div class="campo"><label for="nData">Data da prestação</label><input id="nData" type="date" value="${HOJE_DEMO}" max="${HOJE_DEMO}"></div>
        <div class="campo cheio"><label for="nDesc">Descrição complementar (opcional)</label><textarea id="nDesc" rows="2" placeholder="Ex.: ensaio externo de 2 horas, 40 fotos tratadas"></textarea></div>
      </div><div id="nImpacto" class="mt"></div>`,
      `<button class="btn sec" data-fechar>Cancelar</button><button class="btn" id="btnEmitir" data-acao="confirmarNota">Emitir nota</button>`);
    const atualizar = () => {
      const serv = s.servicos.find(v => v.id === $("#nServ").value), valor = +$("#nValor").value || 0;
      const permitido = s.empresa.cnaes.some(c => c.codigo === serv.cnae);
      const fat = faturamento().total, lim = limite(), depois = fat + valor, sit = Regras.situacaoLimite(depois, lim);
      $("#btnEmitir").disabled = !permitido || valor <= 0;
      $("#nImpacto").innerHTML = !permitido
        ? cartaoAlerta({ nivel: "urgente", titulo: "Atividade fora do seu MEI", texto: `O CNAE ${serv.cnae} não está no cadastro da empresa e a nota não pode ser emitida. Fale com a equipe SuperMEI para ver se a atividade é permitida ao MEI e incluí-la.` })
        : `<div class="caixa"><div class="linhas-valor"><span>Faturado no ano antes desta nota</span><b>${brl(fat)}</b><span>Depois desta nota</span><b>${brl(depois)}</b><span class="t">Uso do limite</span><span class="t">${pct(depois / lim)}</span></div></div>${sit.nivel !== "ok" ? cartaoAlerta({ nivel: sit.nivel, titulo: `Com esta nota você chega a ${pct(sit.p)} do limite`, texto: sit.texto }) : ""}`;
    };
    $("#nServ").addEventListener("change", () => { $("#nValor").value = s.servicos.find(v => v.id === $("#nServ").value).valorSugerido; atualizar(); });
    $("#nValor").addEventListener("input", atualizar);
    atualizar();
  },
  async confirmarNota(d, b) {
    const s = S(), serv = s.servicos.find(v => v.id === $("#nServ").value);
    const dps = { prestador: s.empresa.cnpj, tomador: $("#nCli").value, servico: serv.id, cTribNac: serv.cTribNac, valor: +$("#nValor").value, data: $("#nData").value, descricao: $("#nDesc").value.trim() };
    const r = await comCarregando(b, () => Servicos.nfse.emitir(dps));
    if (!r.ok) return toast(r.erro);
    const nota = { id: Store.novoId(), numero: Math.max(...s.notas.map(n => n.numero)) + 1, chave: r.chave, data: dps.data, clienteId: dps.tomador, servicoId: serv.id, descricao: serv.nome + (dps.descricao ? ` - ${dps.descricao}` : ""), cTribNac: serv.cTribNac, valor: dps.valor, status: "Autorizada" };
    s.notas.push(nota); Store.save(); render(); toast(`NFS-e nº ${nota.numero} autorizada (simulado).`);
    acoes.verNota({ id: nota.id });
  },
  verNota(d) {
    const s = S(), n = s.notas.find(x => x.id === d.id), c = cliente(n.clienteId), e = s.empresa;
    abrirModal(`NFS-e nº ${n.numero}`, `<div class="doc">
        <div class="marca-dagua">DEMONSTRAÇÃO<br>SEM VALOR FISCAL${n.status === "Cancelada" ? "<br>CANCELADA" : ""}</div>
        <div class="sec" style="display:flex;justify-content:space-between;align-items:center"><div><div class="tit">DANFSe - Documento Auxiliar da NFS-e</div><b>Nº ${n.numero}</b> · emitida em ${dataBR(n.data)}</div><span class="st ${n.status === "Autorizada" ? "ok" : "neutro"}">${n.status}</span></div>
        <div class="sec"><div class="tit">Chave de acesso</div><span style="font-family:Consolas,monospace;font-size:11px;word-break:break-all">${n.chave}</span></div>
        <div class="sec"><div class="tit">Prestador</div><div class="dg"><span><b>${esc(e.razao)}</b></span><span>CNPJ ${e.cnpj}</span><span>${esc(e.fantasia)}</span><span>${esc(e.municipio)} · Simples Nacional - MEI</span></div></div>
        <div class="sec"><div class="tit">Tomador</div><div class="dg"><span><b>${esc(c.nome)}</b></span><span>${esc(c.doc)}</span><span>${esc(c.email || "")}</span><span>${esc(c.cidade || "")}</span></div></div>
        <div class="sec"><div class="tit">Serviço</div>${esc(n.descricao)}<br><small>Código de tributação nacional ${n.cTribNac} · local da prestação ${esc(e.municipio)}</small></div>
        <div class="sec"><div class="dg"><span>Valor do serviço</span><b class="direita">${brl(n.valor)}</b><span>ISS e tributos federais</span><span class="direita">recolhidos no DAS-MEI</span><span><b>Valor líquido</b></span><b class="direita" style="font-size:15px">${brl(n.valor)}</b></div></div>
      </div>${n.motivo ? `<p class="muted">Motivo do cancelamento: ${esc(n.motivo)}</p>` : ""}`,
      `${n.status === "Autorizada" ? `<button class="btn perigo" data-acao="cancelarNota" data-id="${n.id}">Cancelar nota</button><span style="flex:1"></span><button class="btn sec" data-acao="enviarNota">Enviar ao cliente</button>` : ""}<button class="btn" data-fechar>Fechar</button>`);
  },
  cancelarNota(d) {
    const n = S().notas.find(x => x.id === d.id);
    abrirModal(`Cancelar NFS-e nº ${n.numero}`, `<div class="campo"><label for="motivo">Motivo do cancelamento</label><textarea id="motivo" rows="3" placeholder="Ex.: valor digitado errado"></textarea></div>`,
      `<button class="btn sec" data-fechar>Voltar</button><button class="btn perigo" data-acao="confirmarCancelamento" data-id="${n.id}">Cancelar nota</button>`, 520);
  },
  async confirmarCancelamento(d, b) {
    const motivo = $("#motivo").value.trim();
    if (!motivo) return toast("Informe o motivo do cancelamento.");
    const n = S().notas.find(x => x.id === d.id);
    await comCarregando(b, () => Servicos.nfse.cancelar(n.chave, motivo));
    n.status = "Cancelada"; n.motivo = motivo; Store.save(); fecharModal(); render(); toast(`NFS-e nº ${n.numero} cancelada (simulado).`);
  },
  enviarNota() { toast("PDF e XML enviados para o e-mail do cliente (simulado)."); },

  novoLancamento() {
    abrirModal("Novo lançamento", `<div class="form">
        <div class="campo"><label for="lTipo">Tipo</label><select id="lTipo"><option value="despesa">Despesa</option><option value="receita">Receita sem nota</option><option value="retirada">Retirada do dono</option></select></div>
        <div class="campo"><label for="lData">Data</label><input id="lData" type="date" value="${HOJE_DEMO}"></div>
        <div class="campo"><label for="lCat">Categoria</label><select id="lCat">${["Aluguel", "Equipamentos", "Software", "Internet e telefone", "Marketing", "Transporte", "Material", "Outros"].map(c => `<option>${c}</option>`).join("")}</select></div>
        <div class="campo"><label for="lValor">Valor (R$)</label><input id="lValor" type="number" min="0" step="0.01"></div>
        <div class="campo cheio"><label for="lDesc">Descrição</label><input id="lDesc" placeholder="Ex.: combustível para evento em Itajaí"></div>
        <div class="campo cheio ajuda">Receita sem nota é a venda para pessoa física que não pediu nota. Ela também conta para o limite do MEI.</div>
      </div>`, `<button class="btn sec" data-fechar>Cancelar</button><button class="btn" data-acao="salvarLancamento">Salvar</button>`, 560);
  },
  salvarLancamento() {
    const tipo = $("#lTipo").value, valor = +$("#lValor").value, desc = $("#lDesc").value.trim();
    if (!valor || valor <= 0 || !desc) return toast("Preencha valor e descrição.");
    const categoria = tipo === "receita" ? "Receita sem nota" : tipo === "retirada" ? "Retirada do dono" : $("#lCat").value;
    S().lancamentos.push({ id: Store.novoId(), tipo, data: $("#lData").value, categoria, descricao: desc, valor });
    ui.mesFin = $("#lData").value.slice(0, 7);
    Store.save(); fecharModal(); render(); toast("Lançamento salvo.");
  },
  excluirLancamento(d) { const l = S().lancamentos; l.splice(l.findIndex(x => x.id === d.id), 1); Store.save(); render(); toast("Lançamento excluído."); },

  relatorioMensal() {
    const e = S().empresa, m = +ui.mesFin.slice(5) - 1, fat = faturamento(+ui.mesFin.slice(0, 4));
    const com = fat.comNota[m], sem = fat.semNota[m];
    const linha = (t, v, b) => `<tr><td${b ? ' style="font-weight:700"' : ""}>${t}</td><td class="num"${b ? ' style="font-weight:700"' : ""}>${brl(v)}</td></tr>`;
    abrirModal("Relatório mensal das receitas brutas", `<div class="doc"><div class="sec"><div class="tit">Relatório mensal das receitas brutas · ${compBR(ui.mesFin)}</div><b>${esc(e.razao)}</b> · CNPJ ${e.cnpj}</div>
      <div class="sec"><table><tbody>
        ${linha("I - Revenda de mercadorias (comércio) com documento fiscal", 0)}${linha("II - Revenda de mercadorias (comércio) sem documento fiscal", 0)}${linha("III - Total das receitas com revenda de mercadorias (I + II)", 0, true)}
        ${linha("IV - Venda de produtos industrializados com documento fiscal", 0)}${linha("V - Venda de produtos industrializados sem documento fiscal", 0)}${linha("VI - Total das receitas com produtos industrializados (IV + V)", 0, true)}
        ${linha("VII - Prestação de serviços com documento fiscal", com)}${linha("VIII - Prestação de serviços sem documento fiscal", sem)}${linha("IX - Total das receitas com prestação de serviços (VII + VIII)", com + sem, true)}
        ${linha("X - Total geral das receitas brutas no mês (III + VI + IX)", com + sem, true)}
      </tbody></table></div>
      <div class="sec">${esc(e.municipio.split("/")[0])}, ${dataBR(HOJE_DEMO)}<br><br>______________________________<br>${esc(e.dono)}</div></div>
      <p class="muted" style="font-size:12px">O MEI deve guardar este relatório com as notas de compra e de venda do mês. Na versão real, sai assinado digitalmente.</p>`,
      `<button class="btn" data-fechar>Fechar</button>`);
  },

  novoCliente() {
    abrirModal("Novo cliente", `<div class="form">
      <div class="campo cheio"><label for="cNome">Nome ou razão social</label><input id="cNome"></div>
      <div class="campo"><label for="cDoc">CPF ou CNPJ</label><input id="cDoc"></div>
      <div class="campo"><label for="cCid">Cidade/UF</label><input id="cCid" value="Joinville/SC"></div>
      <div class="campo cheio"><label for="cEmail">E-mail para envio da nota</label><input id="cEmail" type="email"></div>
      <div class="campo cheio ajuda">Na versão real, o CNPJ busca nome e endereço automaticamente na Receita.</div></div>`,
      `<button class="btn sec" data-fechar>Cancelar</button><button class="btn" data-acao="salvarCliente">Salvar</button>`, 560);
  },
  salvarCliente() {
    const nome = $("#cNome").value.trim(); if (!nome) return toast("Informe o nome do cliente.");
    S().clientes.push({ id: Store.novoId(), nome, doc: $("#cDoc").value.trim(), email: $("#cEmail").value.trim(), cidade: $("#cCid").value.trim() });
    Store.save(); fecharModal(); render(); toast("Cliente cadastrado.");
  },

  async transmitirDASN(d, b) { const r = await comCarregando(b, () => Servicos.receita.transmitirDASN(S().empresa.cnpj, ANO, faturamento())); toast(`Declaração transmitida. Recibo ${r.recibo} (simulado).`); },
  simularME(d, b, e) { e?.preventDefault(); toast("Pedido de simulação enviado para a equipe SuperMEI (simulado)."); },
  conectarBanco() { toast("Integração bancária (Open Finance) entra na fase 2 do produto."); },
  conectarWhatsapp() { toast("WhatsApp Business entra na fase 2 do produto."); },
  conectarMarketplace() { toast("Marketplaces entram na fase 3 do produto."); },
  exportarAgenda() { toast("Exportação para agenda entra na fase 2 do produto."); },
  lembreteLote() { const n = S().carteira.filter(c => c.dasAtraso > 0).length; toast(`Lembrete de DAS enviado para ${n} MEI(s) com guia em atraso (simulado).`); },
  contatar(d) { toast(`Abrindo conversa com ${d.nome} (simulado).`); },
};

// ---------- Roteamento ----------
function render() {
  const s = S();
  let rota = location.hash.replace(/^#\/?/, ""), ancora = null;
  if (rota === "limite") { rota = "painel"; ancora = "limite"; }
  const validas = s.perfil === "mei" ? MENU_MEI.map(m => m[0]) : MENU_EQ.map(m => m[0]);
  if (!validas.includes(rota)) rota = validas[0];
  $("#conteudo").innerHTML = s.perfil === "mei" && !tem(rota) ? telas.bloqueado(rota) : telas[rota]();
  document.querySelectorAll(".menu a").forEach(a => a.classList.toggle("ativo", a.dataset.rota === rota));
  if (ancora) document.getElementById(ancora)?.scrollIntoView({ behavior: "smooth" });
  else window.scrollTo(0, 0);
}

document.addEventListener("click", e => {
  const b = e.target.closest("[data-acao]");
  if (b && acoes[b.dataset.acao]) { if (b.tagName === "A") e.preventDefault(); e.stopPropagation(); acoes[b.dataset.acao](b.dataset, b, e); }
});
document.addEventListener("change", e => {
  const k = e.target.dataset.acaoChange;
  if (k) { ui[k] = e.target.value; render(); }
});
window.addEventListener("hashchange", () => { if (Auth.sessao) render(); });

Auth.iniciar(sessao => {
  Store.load();
  S().perfil = sessao.perfil;
  Store.save();
  renderLateral();
  render();
});
