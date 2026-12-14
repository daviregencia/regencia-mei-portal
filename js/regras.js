// Regras do MEI: limites, DAS, vencimentos e alertas.
// Valores legais ficam todos aqui, para revisar num lugar só quando a lei mudar.
const Regras = (() => {
  const LIMITE_ANUAL = 81000;          // LC 123, art. 18-A §1º (acompanhar PLPs que elevam o teto)
  const LIMITE_MENSAL = LIMITE_ANUAL / 12; // proporcional no ano de abertura
  const SALARIO_MINIMO = { 2025: 1518, 2026: 1621 }; // conferir o decreto de cada ano
  const ICMS_FIXO = 1, ISS_FIXO = 5;
  const SELIC_MENSAL_ESTIMADA = 0.0115; // só para estimar juros de DAS em atraso; a guia oficial traz o valor exato
  const FERIADOS_FIXOS = ["01-01", "04-21", "05-01", "09-07", "10-12", "11-02", "11-15", "11-20", "12-25"];

  const pad = n => String(n).padStart(2, "0");
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d || 1); };
  const diasEntre = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);

  function ehDiaUtil(d) {
    const w = d.getDay();
    if (w === 0 || w === 6) return false;
    return !FERIADOS_FIXOS.includes(`${pad(d.getMonth() + 1)}-${pad(d.getDate())}`);
  }
  function proximoDiaUtil(d) { const x = new Date(d); while (!ehDiaUtil(x)) x.setDate(x.getDate() + 1); return x; }
  function ultimoDiaUtilDoMes(d) { const x = new Date(d.getFullYear(), d.getMonth() + 1, 0); while (!ehDiaUtil(x)) x.setDate(x.getDate() - 1); return x; }

  // DAS: dia 20 do mês seguinte à competência; se não for dia útil, vai para o próximo dia útil.
  function vencimentoDAS(competencia /* "AAAA-MM" */) {
    const [a, m] = competencia.split("-").map(Number);
    return iso(proximoDiaUtil(new Date(a, m, 20)));
  }

  function valorDAS(ano, atividades) {
    const sm = SALARIO_MINIMO[ano] || SALARIO_MINIMO[2026];
    const inss = Math.round(sm * 0.05 * 100) / 100;
    const icms = atividades.comercio || atividades.industria ? ICMS_FIXO : 0;
    const iss = atividades.servico ? ISS_FIXO : 0;
    return { inss, icms, iss, total: Math.round((inss + icms + iss) * 100) / 100 };
  }

  // Multa de 0,33% ao dia (máx. 20%) + juros Selic estimados. A guia gerada pela Receita é que vale.
  function encargosAtraso(valor, vencimento, dataPagamento) {
    const dias = diasEntre(vencimento, dataPagamento);
    if (dias <= 0) return { dias: 0, multa: 0, juros: 0, total: valor };
    const multa = Math.round(valor * Math.min(0.0033 * dias, 0.2) * 100) / 100;
    const v = parse(vencimento), p = parse(dataPagamento);
    const meses = (p.getFullYear() - v.getFullYear()) * 12 + p.getMonth() - v.getMonth();
    const juros = Math.round(valor * (Math.max(meses - 1, 0) * SELIC_MENSAL_ESTIMADA + 0.01) * 100) / 100;
    return { dias, multa, juros, total: Math.round((valor + multa + juros) * 100) / 100 };
  }

  function limiteDoAno(abertura, ano) {
    const a = parse(abertura);
    if (a.getFullYear() < ano) return LIMITE_ANUAL;
    if (a.getFullYear() > ano) return 0;
    return LIMITE_MENSAL * (12 - a.getMonth());
  }

  // Média dos meses fechados aplicada aos meses que faltam.
  function projecaoAnual(porMes /* 12 valores */, hoje) {
    const fechados = hoje.getMonth();
    const somaFechados = porMes.slice(0, fechados).reduce((s, v) => s + v, 0);
    const media = fechados ? somaFechados / fechados : porMes[0];
    const mesAtual = porMes[fechados] || 0;
    const restantes = 11 - fechados;
    return { media, projecao: somaFechados + Math.max(mesAtual, media) + media * restantes };
  }

  function situacaoLimite(faturado, limite) {
    const p = limite ? faturado / limite : 0;
    if (p > 1.2) return { nivel: "urgente", p, texto: "Passou mais de 20% do limite: desenquadramento retroativo a 1º de janeiro, com impostos do Simples sobre todo o ano." };
    if (p > 1) return { nivel: "urgente", p, texto: "Passou do limite (até 20%): DAS complementar sobre o excesso e passagem para ME a partir de janeiro." };
    if (p >= 0.9) return { nivel: "urgente", p, texto: "Acima de 90% do limite. Hora de planejar a passagem para ME com a equipe SuperMEI." };
    if (p >= 0.7) return { nivel: "atencao", p, texto: "Acima de 70% do limite. Acompanhe as próximas notas." };
    return { nivel: "ok", p, texto: "Faturamento dentro do limite com folga." };
  }

  return { LIMITE_ANUAL, LIMITE_MENSAL, SALARIO_MINIMO, pad, iso, parse, diasEntre, ehDiaUtil, proximoDiaUtil, ultimoDiaUtilDoMes, vencimentoDAS, valorDAS, encargosAtraso, limiteDoAno, projecaoAnual, situacaoLimite };
})();
