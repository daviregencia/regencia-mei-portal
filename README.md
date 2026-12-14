# SuperMEI - portal do MEI (protótipo)

Protótipo navegável do produto para MEI da Regência Contabilidade, com o layout do GeraNota e a identidade SuperMEI.
Dados **fictícios** e integrações **simuladas**. Data de referência fixa: 14/12/2026 (`HOJE_DEMO` em `js/dados.js`).

## Como abrir

Online (GitHub Pages): https://daviregencia.github.io/regencia-mei-portal/

Localmente:

```powershell
python -m http.server 8765 --bind 127.0.0.1 --directory "$HOME\Downloads\mei-regencia"
```

Depois abra http://127.0.0.1:8765 e entre com um dos acessos de teste abaixo. O botão "Restaurar dados" volta a demonstração ao início (os dados ficam no `localStorage` do navegador).

## Acessos de teste

| Perfil | Usuário | Senha |
|---|---|---|
| Empresa de teste (MEI): Estúdio Luz Fotografia | CNPJ `12.345.678/0001-90` | `yaczky-EynJyD` ou `12345678` |
| Equipe Regência (carteira de MEIs) | `equipe@regencia.teste` | `7pplYi-kaI95S` ou `12345678` |

O login deste protótipo roda só no navegador (hash SHA-256 com sal em `js/auth.js`) e **não protege dados reais**.
A sessão dura 8 horas ou até fechar a aba; 5 senhas erradas bloqueiam por 30 segundos.
Na versão real, o login vai para o backend (gov.br ou e-mail + senha com 2 fatores).

## Pacotes

| Pacote | O que inclui | Telas liberadas |
|---|---|---|
| SuperMEI Nota | Só a emissão de nota fiscal | Painel, Notas fiscais, Clientes, Perguntas frequentes, Integrações, Meu plano |
| SuperMEI Gestão | Nota + financeiro + DAS + declaração anual | Tudo do Nota + DAS, Financeiro, Declaração anual, Agenda |
| SuperMEI Completo | Tudo isso + conta bancária PJ | Tudo do Gestão + Conta PJ |

Preços a definir. Na demonstração a tela **Meu plano** troca o pacote na hora; o que não está no pacote aparece com cadeado e leva à oferta do plano seguinte. A empresa de teste começa no Completo. A regra fica em `PLANOS` (`js/app.js`).

## Operação manual (sem Serpro)

Enquanto o Serpro Integra Contador não é contratado, a equipe atualiza os MEIs à mão:

1. Na visão da equipe, tela **Atualizar MEIs**: lista da rotina do mês (quem já foi atualizado e quem falta) e pedidos feitos pelos clientes.
2. A pessoa copia o CNPJ, abre o PGMEI (CNPJ + captcha), gera a guia e confere o extrato/pendências.
3. Em **Lançar atualização**, informa competência, valor, vencimento, situação (em aberto ou pago) e anexa o PDF; também serve para o recibo da DASN-SIMEI.
4. O cliente vê na hora, na tela DAS: situação, PDF da guia, recado e "Atualizado pela Regência em ...". Pelo botão **Pedir atualização à Regência** ele avisa a equipe.

Na demonstração tudo fica no navegador (PDF até 400 KB). Para usar com clientes reais é preciso um backend com banco, login e armazenamento de arquivos, nunca este repositório público.

## O que já existe

| Tela | O que faz |
|---|---|
| Login | CNPJ ou e-mail e senha; o MEI vê só a empresa dele, a equipe vê a carteira e pode abrir a empresa |
| Painel | Faturado no ano, limite (barra 70/90/100/120% + projeção), DAS, resultado do mês, alertas, próximos vencimentos e gráfico mensal |
| DAS | Guias do ano, situação (pago, a vencer, vencido), cálculo de multa e juros, linha digitável e Pix, marcar como pago |
| Notas fiscais | Lista e filtros, emissão de NFS-e com impacto no limite e **bloqueio de serviço fora do CNAE**, DANFSe, cancelamento |
| Financeiro | Lançamentos do mês, despesas por categoria, lucro do ano, **relatório mensal das receitas brutas** |
| Clientes | Cadastro, faturado por cliente e alerta de concentração de receita |
| Declaração anual | DASN-SIMEI pré-preenchida, checklist e estimativa do IR da pessoa física (parcela isenta de 32%) |
| Agenda | Todos os prazos: DAS, DASN, certificado, CND e alvará |
| Conta PJ (plano Completo) | Saldo, extrato do mês ligado ao financeiro, Pix e boleto, DAS em débito automático (banco parceiro a definir) |
| Perguntas frequentes | Limite, DAS, atraso, declaração anual, notas, planos, conta e segurança |
| Meu plano | Os 3 pacotes lado a lado, tabela de comparação e troca de plano |
| Integrações | Status de Receita, NFS-e, banco, WhatsApp e marketplaces |
| Atualizar MEIs (visão Regência) | Rotina mensal manual: pedidos dos clientes, quem falta atualizar, lançamento de DAS e DASN com PDF, histórico |
| Carteira (visão Regência) | Todos os MEIs: DAS em atraso, uso do limite, certificado, último acesso, oportunidades de migração para ME |

## Estrutura

```
index.html
css/app.css        layout do GeraNota com as cores do SuperMEI (violeta #4B2BE0, amarelo #FFC633, Sora, modo escuro)
js/regras.js       regras do MEI: limite, valor e vencimento do DAS, multa/juros, alertas
js/dados.js        dados de demonstração + armazenamento local
js/servicos.js     camada de integrações (hoje simulada; mesmas assinaturas da versão real)
js/auth.js         login de demonstração e sessão
js/app.js          telas, ações e roteamento
assets/           logo e ícones do SuperMEI (kit oficial)
```

Valores legais (limite de R$ 81 mil, salário mínimo, ISS/ICMS fixos) ficam só em `js/regras.js`.

## Próximos passos para virar produto

1. **Backend + banco** (multiempresa, login gov.br ou e-mail, perfis MEI/Regência, LGPD e trilha de auditoria).
2. **Serpro Integra Contador**: contratar, cadastrar a procuração eletrônica da Regência e ligar `Servicos.receita` (PGMEI, DASN-SIMEI, situação fiscal).
3. **NFS-e Nacional**: API do Emissor Nacional (certificado da empresa) ou um intermediário (Focus NFe, PlugNotas, NFE.io) em `Servicos.nfse`.
4. **WhatsApp Business** para lembretes de DAS e envio de notas.
5. Fase 2: Open Finance/conciliação, cobrança (Pix/boleto), módulo do funcionário (eSocial/FGTS Digital).
6. Fase 3: marketplaces e maquininhas, app mobile/PWA com menu recolhível.

## Conferir antes de usar com clientes

- Limite do MEI e regras da Reforma Tributária para o MEI a partir de 2027.
- Salário mínimo do ano (valor do DAS) e feriados municipais no cálculo de vencimento.
- Juros do DAS em atraso são estimativa; vale sempre o valor da guia da Receita.
