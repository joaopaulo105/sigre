// Regras contábeis: lançamentos automáticos (partidas dobradas), saldos, relatórios e encerramento.
import { db } from './db';
import type { ContaContabil, Encerramento, ItemLanc, Lancamento } from './types';
import { agoraISO, round2, soma, uid } from './format';
import { ErroRegra } from './erros';
import { autorAtual } from './autor';

export const CONTAS_PADRAO = {
  caixa: '1.1.1.1.0001',
  bancos: '1.1.1.2.0001',
  recursosReceber: '1.2.1.1.0002',
  fornecedores: '2.1.1.1.0001',
  receitaRepasses: '4.1.1.0001',
  despesasGerais: '5.1.1.2.0001',
  jurosPagos: '5.1.2.1.0001',
  descontosObtidos: '4.2.1.0002',
  superavit: '2.3.1.1.0002',
};

export const contaPorCodigo = (codigo: string) => db.lista('contasContabeis').find((c) => c.codigo === codigo);
export const contaPorId = (id?: string) => db.achar('contasContabeis', id);
export const rotuloConta = (c?: ContaContabil) => (c ? `${c.codigo} - ${c.nome}` : '-');
export const contaPai = (codigo: string) => {
  const partes = codigo.split('.');
  return partes.length > 1 ? partes.slice(0, -1).join('.') : '';
};
/** Conta vinculada à entidade ou a conta padrão informada */
export function contaOu(idVinculada: string | undefined, codigoPadrao: string) {
  const c = idVinculada ? contaPorId(idVinculada) : undefined;
  return (c && c.ativo ? c : contaPorCodigo(codigoPadrao))?.id || '';
}

export const totalD = (l: { itens: ItemLanc[] }) => soma(l.itens.filter((i) => i.natureza === 'D'), (i) => i.valor);
export const totalC = (l: { itens: ItemLanc[] }) => soma(l.itens.filter((i) => i.natureza === 'C'), (i) => i.valor);
export const balanceado = (l: { itens: ItemLanc[] }) => Math.abs(totalD(l) - totalC(l)) < 0.005 && totalD(l) > 0;

/** Próximo número da escola. Conta também os excluídos: um número usado nunca volta a ser usado. */
const proximoNumero = (escolaId: string) =>
  [...db.lista('lancamentos'), ...db.lista('lancamentosExcluidos')].reduce((m, l) => (l.escolaId === escolaId ? Math.max(m, l.numero || 0) : m), 0) + 1;

/** O exercício (ano) da data já foi encerrado para a escola? */
export const anoEncerrado = (escolaId: string, data: string) => db.lista('encerramentos').some((e) => e.escolaId === escolaId && e.ano === +data.slice(0, 4));
/** Impede lançar, alterar ou excluir em exercício encerrado (o fechamento ficaria diferente da DRE e do Balanço) */
export function exigirAnoAberto(escolaId: string, ...datas: string[]) {
  const data = datas.find((d) => d && anoEncerrado(escolaId, d));
  if (data) throw new ErroRegra(`Exercício ${data.slice(0, 4)} encerrado`, 'Para mudar algo desse ano, exclua antes o encerramento em Contabilidade › Encerramento.');
}

const itensValidos = (itens: ItemLanc[]) => itens.filter((i) => i.contaId && i.valor > 0).map((i) => ({ ...i, id: i.id || uid(), valor: round2(i.valor) }));

export function criarLancamento(d: Omit<Lancamento, 'id' | 'numero' | 'status'> & { status?: Lancamento['status'] }) {
  const itens = itensValidos(d.itens);
  if (!itens.length) return undefined;
  exigirAnoAberto(d.escolaId, d.data);
  return db.inserir('lancamentos', { ...d, itens, numero: proximoNumero(d.escolaId), status: d.status || 'Pendente' });
}
/** Altera um lançamento mantendo o número dele */
export function atualizarLancamento(id: string, patch: Partial<Pick<Lancamento, 'data' | 'historico' | 'itens' | 'status'>>) {
  const l = db.achar('lancamentos', id);
  if (!l) return;
  exigirAnoAberto(l.escolaId, l.data, patch.data || l.data);
  db.atualizar('lancamentos', id, patch);
}
/** Tira o lançamento da contabilidade e guarda em "Excluídos", com quem excluiu, quando e por quê */
export function excluirLancamento(id: string, motivo: string) {
  const l = db.achar('lancamentos', id);
  if (!l) return;
  exigirAnoAberto(l.escolaId, l.data);
  db.transacao(() => {
    db.inserir('lancamentosExcluidos', { ...l, excluidoEm: agoraISO(), excluidoPor: autorAtual(), motivo });
    db.remover('lancamentos', id);
  });
}
const daOrigem = (tipo: string, id: string) => db.lista('lancamentos').filter((l) => l.origem?.tipo === tipo && l.origem.id === id);
export function removerLancamentosDaOrigem(tipo: string, id: string, motivo: string) {
  daOrigem(tipo, id).forEach((l) => excluirLancamento(l.id, motivo));
}
const assinatura = (itens: ItemLanc[]) => itens.map((i) => `${i.contaId}|${i.natureza}|${round2(i.valor)}`).sort().join(';');
/** Cria o lançamento automático de um documento ou, se já existir, atualiza o mesmo lançamento (o número não muda) */
export function sincronizarLancamento(d: Omit<Lancamento, 'id' | 'numero' | 'status'> & { origem: NonNullable<Lancamento['origem']> }) {
  const atual = daOrigem(d.origem.tipo, d.origem.id)[0];
  if (!atual) return criarLancamento(d);
  const itens = itensValidos(d.itens);
  const mesmosValores = assinatura(itens) === assinatura(atual.itens);
  if (mesmosValores && atual.data === d.data && atual.historico === d.historico && atual.origem?.rotulo === d.origem.rotulo) return atual;
  exigirAnoAberto(d.escolaId, atual.data, d.data);
  db.atualizar('lancamentos', atual.id, { data: d.data, historico: d.historico, origem: d.origem, itens: mesmosValores ? atual.itens : itens, status: mesmosValores ? atual.status : 'Pendente' });
  return db.achar('lancamentos', atual.id);
}
export const D = (contaId: string, valor: number): ItemLanc => ({ id: uid(), contaId, natureza: 'D', valor });
export const C = (contaId: string, valor: number): ItemLanc => ({ id: uid(), contaId, natureza: 'C', valor });

/** Entidade vinculada à conta (Conta Bancária, Fonte Pagadora, Fornecedor, Tipo de Despesa, Tipo de Recurso) */
export function relacionamentoDaConta(contaId: string): { tipo: string; nome: string } | undefined {
  const s = db.estado;
  const cb = s.contasBancarias.find((x) => x.contaContabilId === contaId);
  if (cb) {
    const banco = s.bancos.find((b) => b.id === cb.bancoId);
    return { tipo: 'Conta Bancária', nome: `${banco?.nome || ''} - ${cb.tipoConta}` };
  }
  const fp = s.fontesPagadoras.find((x) => x.contaContabilId === contaId);
  if (fp) return { tipo: 'Fonte Pagadora', nome: fp.nome };
  const fo = s.fornecedores.find((x) => x.contaContabilId === contaId);
  if (fo) return { tipo: 'Fornecedor', nome: fo.razaoSocial };
  const td = s.tiposDespesa.find((x) => x.contaContabilId === contaId);
  if (td) return { tipo: 'Tipo de Despesa', nome: td.nome };
  const tr = s.tiposRecurso.find((x) => x.contaContabilId === contaId);
  if (tr) return { tipo: 'Tipo de Recurso', nome: tr.nome };
  return undefined;
}
/** Contas analíticas de ativo/passivo/receita/despesa que exigem vínculo e não têm */
export function contasSemRelacionamento() {
  return db.lista('contasContabeis').filter((c) =>
    c.tipo === 'Analítica' && c.ativo && ['1', '2', '4', '5'].includes(c.classe) && !c.codigo.startsWith('2.3') && !relacionamentoDaConta(c.id));
}

// ---------- saldos ----------
export interface LinhaSaldo { conta: ContaContabil; anterior: number; debitos: number; creditos: number; atual: number; nivel: number }
const sinal = (c: ContaContabil) => (c.natureza === 'Credora' ? -1 : 1);

/** Movimento por conta analítica em um período (D positivo, C negativo) */
function movimentos(escolaId: string | undefined, de?: string, ate?: string, ignorarEncerramento = false) {
  const ant = new Map<string, number>(), deb = new Map<string, number>(), cred = new Map<string, number>();
  for (const l of db.lista('lancamentos')) {
    if (escolaId && l.escolaId !== escolaId) continue;
    if (ignorarEncerramento && l.origem?.tipo === 'Encerramento') continue;
    for (const i of l.itens) {
      if (de && l.data < de) ant.set(i.contaId, (ant.get(i.contaId) || 0) + (i.natureza === 'D' ? i.valor : -i.valor));
      else if (!ate || l.data <= ate) {
        const m = i.natureza === 'D' ? deb : cred;
        m.set(i.contaId, (m.get(i.contaId) || 0) + i.valor);
      }
    }
  }
  return { ant, deb, cred };
}
/** Balancete: saldos de todas as contas (sintéticas somam as filhas pelo código) */
export function balancete(escolaId: string | undefined, de?: string, ate?: string, opts: { ignorarEncerramento?: boolean } = {}): LinhaSaldo[] {
  const contas = [...db.lista('contasContabeis')].sort((a, b) => a.codigo.localeCompare(b.codigo, 'pt-BR', { numeric: true }));
  const { ant, deb, cred } = movimentos(escolaId, de, ate, opts.ignorarEncerramento);
  const linhas = contas.map((conta) => {
    const filhas = conta.tipo === 'Sintética' ? contas.filter((c) => c.tipo === 'Analítica' && (c.codigo + '.').startsWith(conta.codigo + '.')) : [conta];
    const anterior = round2(sinal(conta) * filhas.reduce((a, c) => a + (ant.get(c.id) || 0), 0));
    const debitos = round2(filhas.reduce((a, c) => a + (deb.get(c.id) || 0), 0));
    const creditos = round2(filhas.reduce((a, c) => a + (cred.get(c.id) || 0), 0));
    const atual = round2(anterior + sinal(conta) * (debitos - creditos));
    return { conta, anterior, debitos, creditos, atual, nivel: conta.codigo.split('.').length - 1 };
  });
  return linhas;
}
export function resultadoPeriodo(escolaId: string | undefined, de?: string, ate?: string) {
  const linhas = balancete(escolaId, de, ate, { ignorarEncerramento: true }).filter((l) => l.conta.tipo === 'Analítica');
  const rec = soma(linhas.filter((l) => l.conta.classe === '4'), (l) => l.creditos - l.debitos);
  const desp = soma(linhas.filter((l) => ['5', '6'].includes(l.conta.classe)), (l) => l.debitos - l.creditos);
  return { receitas: rec, despesas: desp, resultado: round2(rec - desp) };
}
export function livroRazao(escolaId: string | undefined, contaId: string | 'todas', de?: string, ate?: string) {
  const contas = contaId === 'todas' ? db.lista('contasContabeis').filter((c) => c.tipo === 'Analítica') : [contaPorId(contaId)!].filter(Boolean);
  const lancs = db.lista('lancamentos').filter((l) => !escolaId || l.escolaId === escolaId).sort((a, b) => a.data.localeCompare(b.data) || a.numero - b.numero);
  return contas.map((conta) => {
    let saldo = 0;
    const linhas: { data: string; numero: number; historico: string; debito: number; credito: number; saldo: number }[] = [];
    let anterior = 0;
    for (const l of lancs) {
      for (const i of l.itens.filter((x) => x.contaId === conta.id)) {
        const v = sinal(conta) * (i.natureza === 'D' ? i.valor : -i.valor);
        if (de && l.data < de) { anterior += v; continue; }
        if (ate && l.data > ate) continue;
        saldo = round2((linhas.length ? saldo : anterior) + v);
        linhas.push({ data: l.data, numero: l.numero, historico: l.historico, debito: i.natureza === 'D' ? i.valor : 0, credito: i.natureza === 'C' ? i.valor : 0, saldo });
      }
    }
    return { conta, anterior: round2(anterior), linhas, final: linhas.length ? saldo : round2(anterior) };
  }).filter((r) => r.linhas.length || r.anterior !== 0 || contaId !== 'todas');
}

// ---------- encerramento do exercício ----------
export function encerrarExercicio(escolaId: string, ano: number, data: string, contaFechamentoId: string) {
  return db.transacao(() => {
    exigirAnoAberto(escolaId, `${ano}-12-31`);
    const de = `${ano}-01-01`, ate = `${ano}-12-31`;
    const linhas = balancete(escolaId, de, ate, { ignorarEncerramento: true }).filter((l) => l.conta.tipo === 'Analítica' && ['4', '5', '6'].includes(l.conta.classe));
    const itens: ItemLanc[] = [];
    for (const l of linhas) {
      const mov = round2(l.debitos - l.creditos);
      if (Math.abs(mov) < 0.005) continue;
      itens.push(mov > 0 ? C(l.conta.id, mov) : D(l.conta.id, -mov));
    }
    const diff = round2(totalD({ itens }) - totalC({ itens }));
    if (Math.abs(diff) >= 0.005) itens.push(diff > 0 ? C(contaFechamentoId, diff) : D(contaFechamentoId, -diff));
    const lanc = itens.length
      ? criarLancamento({ escolaId, data, historico: `Fechamento do exercício ${ano}`, tipo: 'Automático', itens, origem: { tipo: 'Encerramento', id: String(ano), rotulo: 'Sem origem' } })
      : undefined;
    return db.inserir('encerramentos', { escolaId, ano, data, contaId: contaFechamentoId, lancamentoId: lanc?.id || '' });
  });
}
export function excluirEncerramento(id: string) {
  const e = db.achar('encerramentos', id);
  if (!e) return;
  db.transacao(() => {
    db.remover('encerramentos', id); // primeiro reabre o ano, depois exclui o lançamento de fechamento
    if (e.lancamentoId) excluirLancamento(e.lancamentoId, `Encerramento de ${e.ano} excluído`);
  });
}
/** Resultado do ano que ficou fora do fechamento (0 = fechamento em dia). Acontece em anos encerrados antes do bloqueio de lançamentos. */
export function foraDoFechamento(e: Encerramento) {
  const linhas = balancete(e.escolaId, `${e.ano}-01-01`, `${e.ano}-12-31`).filter((l) => l.conta.tipo === 'Analítica' && ['4', '5', '6'].includes(l.conta.classe));
  return soma(linhas, (l) => l.creditos - l.debitos);
}
/** Conta que recebe o resultado do ano: a de déficit quando o resultado é negativo, senão a de superávit */
export function contaDoResultado(resultado: number) {
  const analiticas = db.lista('contasContabeis').filter((c) => c.tipo === 'Analítica' && c.ativo);
  return (resultado < 0 && analiticas.find((c) => c.contaDeficit)) || analiticas.find((c) => c.codigo === CONTAS_PADRAO.superavit) || analiticas.find((c) => c.codigo.startsWith('2.3'));
}
/** Refaz o fechamento com os lançamentos atuais do ano. Se o superávit virou déficit (ou o contrário), troca a conta de fechamento. */
export function refazerEncerramento(id: string) {
  const e = db.achar('encerramentos', id);
  if (!e) return;
  db.transacao(() => {
    excluirEncerramento(id);
    const antes = contaPorId(e.contaId);
    const padrao = !!antes && (antes.contaDeficit || antes.codigo === CONTAS_PADRAO.superavit);
    const certa = padrao ? contaDoResultado(resultadoPeriodo(e.escolaId, `${e.ano}-01-01`, `${e.ano}-12-31`).resultado) : antes;
    encerrarExercicio(e.escolaId, e.ano, e.data, certa?.id || e.contaId);
  });
}
