// Dados de demonstração (fictícios) e armazenamento local.
// Na versão real, tudo isto vem da API do produto (banco de dados + integrações).
const HOJE_DEMO = "2026-12-14"; // data fixa para a demonstração ficar coerente

const Store = (() => {
  const KEY = "regencia-mei-demo-v2";
  let state = null;

  function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
  const id = () => Math.random().toString(36).slice(2, 10);
  const chaveFake = r => Array.from({ length: 50 }, () => Math.floor(r() * 10)).join("");

  const SERVICOS = [
    { id: "ensaio", nome: "Ensaio fotográfico", cnae: "7420-0/01", cTribNac: "13.03.01", valorSugerido: 650 },
    { id: "evento", nome: "Cobertura fotográfica de evento", cnae: "7420-0/01", cTribNac: "13.03.01", valorSugerido: 1800 },
    { id: "filmagem", nome: "Filmagem de festa ou evento", cnae: "7420-0/04", cTribNac: "13.03.01", valorSugerido: 2200 },
    { id: "produto", nome: "Fotografia de produtos para e-commerce", cnae: "7420-0/01", cTribNac: "13.03.01", valorSugerido: 900 },
    // fora dos CNAEs da empresa: serve para mostrar o bloqueio na emissão
    { id: "consultoria", nome: "Consultoria em marketing digital", cnae: "7319-0/04", cTribNac: "17.06.01", valorSugerido: 1500 },
  ];

  function seed() {
    const r = rng(20261214);
    const empresa = {
      razao: "MARIANA LUZ 123456789", fantasia: "Estúdio Luz Fotografia", dono: "Mariana Luz",
      cnpj: "12.345.678/0001-90", abertura: "2023-03-10", municipio: "Joinville/SC",
      cnaes: [{ codigo: "7420-0/01", nome: "Atividades de produção de fotografias, exceto aérea e submarina", principal: true },
              { codigo: "7420-0/04", nome: "Filmagem de festas e eventos", principal: false }],
      atividades: { servico: true, comercio: false, industria: false },
      empregado: false,
      certificado: { tipo: "A1", vencimento: "2027-01-18" },
    };
    const clientes = [
      { id: "c1", nome: "Casa Bella Decorações Ltda", doc: "23.456.789/0001-01", email: "financeiro@casabella.exemplo", cidade: "Joinville/SC" },
      { id: "c2", nome: "Noivas & Cia Eventos ME", doc: "34.567.890/0001-12", email: "contato@noivasecia.exemplo", cidade: "Joinville/SC" },
      { id: "c3", nome: "Loja Verde Moda Sustentável", doc: "45.678.901/0001-23", email: "adm@lojaverde.exemplo", cidade: "Itajaí/SC" },
      { id: "c4", nome: "Paulo Henrique Martins", doc: "123.456.789-09", email: "paulo@email.exemplo", cidade: "Joinville/SC" },
      { id: "c5", nome: "Colégio Horizonte", doc: "56.789.012/0001-34", email: "secretaria@horizonte.exemplo", cidade: "São Francisco do Sul/SC" },
      { id: "c6", nome: "Clínica Sorriso Odontologia", doc: "67.890.123/0001-45", email: "gestao@sorriso.exemplo", cidade: "Joinville/SC" },
    ];

    // Faturamento por mês em 2026 (dezembro até o dia 12)
    const totais = [4200, 5100, 5800, 4900, 6300, 5200, 4700, 6100, 5900, 6800, 7400, 3900];
    const PERMITIDOS = SERVICOS.filter(v => empresa.cnaes.some(c => c.codigo === v.cnae));
    const notas = [];
    totais.forEach((total, i) => {
      const partes = r() > 0.5 ? 3 : 2;
      let resto = total;
      for (let k = 0; k < partes; k++) {
        const valor = k === partes - 1 ? resto : Math.round((total / partes) * (0.7 + r() * 0.6) / 50) * 50;
        resto -= valor;
        const ultimoDia = i === 11 ? 12 : 28;
        const dia = Math.min(ultimoDia, 2 + Math.floor((k + r()) * (ultimoDia - 2) / partes));
        const serv = PERMITIDOS[Math.floor(r() * PERMITIDOS.length)];
        const cli = clientes[Math.floor(r() * clientes.length)];
        notas.push({
          id: id(), chave: "42" + chaveFake(r).slice(2),
          data: `2026-${Regras.pad(i + 1)}-${Regras.pad(dia)}`, clienteId: cli.id,
          servicoId: serv.id, descricao: serv.nome, cTribNac: serv.cTribNac, valor, status: "Autorizada",
        });
      }
    });
    // uma nota cancelada, para mostrar o fluxo
    notas.push({ id: id(), chave: "42" + chaveFake(r).slice(2), data: "2026-09-15", clienteId: "c3", servicoId: "produto", descricao: "Fotografia de produtos para e-commerce", cTribNac: "13.03.01", valor: 900, status: "Cancelada", motivo: "Valor digitado errado" });
    notas.sort((a, b) => a.data.localeCompare(b.data));
    notas.forEach((n, i) => n.numero = 87 + i);

    const lancamentos = [
      { id: id(), tipo: "receita", data: "2026-05-24", categoria: "Receita sem nota", descricao: "Ensaio de gestante (pessoa física)", valor: 450 },
      { id: id(), tipo: "receita", data: "2026-10-11", categoria: "Receita sem nota", descricao: "Ensaio de família (pessoa física)", valor: 380 },
    ];
    for (let m = 1; m <= 12; m++) {
      const mm = Regras.pad(m);
      lancamentos.push({ id: id(), tipo: "despesa", data: `2026-${mm}-05`, categoria: "Aluguel", descricao: "Aluguel do estúdio", valor: 900 });
      lancamentos.push({ id: id(), tipo: "despesa", data: `2026-${mm}-10`, categoria: "Software", descricao: "Assinatura de edição de imagens", valor: 124 });
      lancamentos.push({ id: id(), tipo: "despesa", data: `2026-${mm}-12`, categoria: "Internet e telefone", descricao: "Internet fibra + celular", valor: 189.9 });
    }
    lancamentos.push({ id: id(), tipo: "despesa", data: "2026-03-18", categoria: "Equipamentos", descricao: "Lente 85mm f/1.8", valor: 2890 });
    lancamentos.push({ id: id(), tipo: "despesa", data: "2026-08-02", categoria: "Equipamentos", descricao: "Kit de iluminação LED", valor: 1240 });
    lancamentos.push({ id: id(), tipo: "despesa", data: "2026-11-21", categoria: "Marketing", descricao: "Anúncios em redes sociais", valor: 350 });
    lancamentos.push({ id: id(), tipo: "retirada", data: "2026-11-30", categoria: "Retirada do dono", descricao: "Pró-labore / retirada", valor: 3000 });
    // nada depois da data da demonstração
    for (let i = lancamentos.length - 1; i >= 0; i--) if (lancamentos[i].data > HOJE_DEMO) lancamentos.splice(i, 1);

    const valor = Regras.valorDAS(2026, empresa.atividades).total;
    const das = [];
    for (let m = 1; m <= 11; m++) {
      const comp = `2026-${Regras.pad(m)}`;
      const venc = Regras.vencimentoDAS(comp);
      const pago = m !== 7 && m !== 11;
      das.push({ competencia: comp, valor, vencimento: venc, status: pago ? "Pago" : "Em aberto", dataPagamento: pago ? venc : null, valorPago: pago ? valor : null });
    }

    const obrigacoes = [
      { id: "dasn2025", tipo: "DASN-SIMEI", titulo: "Declaração anual 2025 (DASN-SIMEI)", vencimento: "2026-05-31", status: "Entregue", entregueEm: "2026-04-15", recibo: "2026.04.15.0001234" },
      { id: "dasn2026", tipo: "DASN-SIMEI", titulo: "Declaração anual 2026 (DASN-SIMEI)", vencimento: "2027-05-31", status: "Pendente", liberaEm: "2027-01-01" },
      { id: "cert", tipo: "Certificado", titulo: "Certificado digital A1 vence", vencimento: "2027-01-18", status: "Pendente" },
      { id: "cnd", tipo: "Certidão", titulo: "Certidão negativa federal (CND) perde a validade", vencimento: "2027-01-05", status: "Pendente" },
      { id: "alvara", tipo: "Alvará", titulo: "Alvará de funcionamento - renovação", vencimento: "2027-03-31", status: "Pendente" },
    ];

    const carteira = [
      { nome: "Estúdio Luz Fotografia", cnpj: "12.345.678/0001-90", atividade: "Fotografia", cidade: "Joinville", faturado: 66300 + 830, limite: 81000, dasAtraso: 1, dasn: "Pendente", certificado: "2027-01-18", acesso: "2026-12-14", atual: true },
      { nome: "Doces da Vó Lurdes", cnpj: "21.111.222/0001-33", atividade: "Doceria", cidade: "Joinville", faturado: 77850, limite: 81000, dasAtraso: 0, dasn: "Pendente", certificado: null, acesso: "2026-12-10" },
      { nome: "JR Instalações Elétricas", cnpj: "22.333.444/0001-55", atividade: "Eletricista", cidade: "Itajaí", faturado: 89400, limite: 81000, dasAtraso: 0, dasn: "Pendente", certificado: "2027-06-02", acesso: "2026-12-12" },
      { nome: "Bella Unha Esmalteria", cnpj: "23.444.555/0001-66", atividade: "Manicure", cidade: "Joinville", faturado: 38200, limite: 81000, dasAtraso: 3, dasn: "Pendente", certificado: null, acesso: "2026-10-02" },
      { nome: "Pet Feliz Banho e Tosa", cnpj: "24.555.666/0001-77", atividade: "Banho e tosa", cidade: "São Francisco do Sul", faturado: 58900, limite: 81000, dasAtraso: 0, dasn: "Pendente", certificado: "2026-12-28", acesso: "2026-12-13" },
      { nome: "Costura Criativa Ateliê", cnpj: "25.666.777/0001-88", atividade: "Costureira", cidade: "Florianópolis", faturado: 22100, limite: 81000, dasAtraso: 0, dasn: "Pendente", certificado: null, acesso: "2026-12-01" },
      { nome: "Rota Sul Fretes", cnpj: "26.777.888/0001-99", atividade: "Transporte de cargas (MEI caminhoneiro)", cidade: "Joinville", faturado: 214000, limite: 251600, dasAtraso: 0, dasn: "Pendente", certificado: "2027-08-15", acesso: "2026-12-11" },
      { nome: "Café do Porto", cnpj: "27.888.999/0001-10", atividade: "Lanchonete", cidade: "São Francisco do Sul", faturado: 69300, limite: 81000, dasAtraso: 2, dasn: "Pendente", certificado: "2027-02-20", acesso: "2026-11-28" },
      { nome: "Studio Fit Personal", cnpj: "28.999.000/0001-21", atividade: "Personal trainer", cidade: "Itajaí", faturado: 31800, limite: 47250, dasAtraso: 0, dasn: "Pendente", certificado: null, acesso: "2026-12-09" },
      { nome: "Marido de Aluguel Reparos", cnpj: "29.000.111/0001-32", atividade: "Reparos gerais", cidade: "Joinville", faturado: 44600, limite: 81000, dasAtraso: 0, dasn: "Pendente", certificado: null, acesso: "2026-12-14" },
      { nome: "Flor de Lis Floricultura", cnpj: "30.111.222/0001-43", atividade: "Floricultura", cidade: "Florianópolis", faturado: 72500, limite: 81000, dasAtraso: 1, dasn: "Pendente", certificado: "2027-01-09", acesso: "2026-12-05" },
      { nome: "TecCell Assistência", cnpj: "31.222.333/0001-54", atividade: "Conserto de celulares", cidade: "Joinville", faturado: 51200, limite: 81000, dasAtraso: 0, dasn: "Pendente", certificado: "2027-04-30", acesso: "2026-12-12" },
    ];

    return { empresa, clientes, servicos: SERVICOS, notas, lancamentos, das, obrigacoes, carteira, perfil: "mei",
             integracoes: { receita: true, nfse: true, banco: false, whatsapp: false, marketplace: false } };
  }

  return {
    get s() { return state; },
    load() {
      try { state = JSON.parse(localStorage.getItem(KEY)); } catch { state = null; }
      if (!state) this.reset();
      return state;
    },
    save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* sem armazenamento: segue só na memória */ } },
    reset() { state = seed(); this.save(); },
    novoId: id,
  };
})();
