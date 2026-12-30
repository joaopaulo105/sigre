// Regras financeiras: contas a pagar/receber, pagamentos, transações bancárias, transferências e conciliação.
import { db } from './db';
import type { ContaPagar, OfxImportacao, OfxTransacao, Pagamento, RecursoReceber, Transacao } from './types';
import { addDias, addMeses, agoraISO, dataBR, diasEntre, round2, soma, uid } from './format';
import { C, CONTAS_PADRAO, D, atualizarLancamento, contaOu, criarLancamento, removerLancamentosDaOrigem, sincronizarLancamento } from './contabil';

export const totalPago = (c: { pagamentos?: Pagamento[]; recebimentos?: Pagamento[] }) =>
  soma(c.pagamentos || c.recebimentos || [], (p) => p.valor);
export const saldoRestante = (c: ContaPagar | RecursoReceber) => round2(c.valor - totalPago(c));
export const statusConta = (c: ContaPagar | RecursoReceber): 'Pendente' | 'Pago' | 'Recebido' =>
  saldoRestante(c) <= 0.004 ? ('pagamentos' in c ? 'Pago' : 'Recebido') : 'Pendente';
export const vencida = (c: ContaPagar) => statusConta(c) === 'Pendente' && c.vencimento < new Date().toISOString().slice(0, 10);

export const nomeConta = (id?: string) => {
  const c = db.achar('contasBancarias', id);
  if (!c) return '-';
  const b = db.achar('bancos', c.bancoId);
  return `${b?.nome || 'Banco'} - ${c.tipoConta}`;
};
export const nomeContaCompleto = (id?: string) => {
  const c = db.achar('contasBancarias', id);
  if (!c) return '-';
  const b = db.achar('bancos', c.bancoId);
  return `${b?.nome || 'Banco'} - ${c.agencia} - ${c.conta} - ${c.descricao || c.tipoConta}`;
};

export const PERIODICIDADES: Record<string, (iso: string, n: number) => string> = {
  Mensal: (d, n) => addMeses(d, n), Quinzenal: (d, n) => addDias(d, 15 * n), Semanal: (d, n) => addDias(d, 7 * n),
  Bimestral: (d, n) => addMeses(d, 2 * n), Trimestral: (d, n) => addMeses(d, 3 * n), Semestral: (d, n) => addMeses(d, 6 * n), Anual: (d, n) => addMeses(d, 12 * n),
};

// ---------- histórico dos lançamentos contábeis ----------
const juntar = (...partes: (string | false | undefined)[]) => partes.map((p) => (p || '').trim()).filter(Boolean).join(' - ');
/** Nota fiscal: NF, emitente, contrato, tipo de despesa e de aplicação. Conta manual: descrição, fornecedor, documento e tipos. */
export function historicoPagar(c: ContaPagar) {
  const forn = db.achar('fornecedores', c.fornecedorId)?.razaoSocial;
  const tipos = [db.achar('tiposDespesa', c.tipoDespesaId)?.nome, db.achar('tiposAplicacao', c.tipoAplicacaoId)?.nome];
  const nota = db.achar('notasFiscais', c.notaId);
  if (nota) {
    const contrato = db.achar('contratos', nota.contratoId);
    return juntar(`NF ${nota.numero}`, forn, contrato && `Contrato ${contrato.numero}`, ...tipos);
  }
  return juntar(c.descricao, forn, !!c.numeroDocumento && `Doc. ${c.numeroDocumento}`, ...tipos);
}
/** Recurso a receber: descrição, fonte pagadora, documento e tipo de recurso */
export function historicoReceber(r: RecursoReceber) {
  return juntar(r.descricao, db.achar('fontesPagadoras', r.fontePagadoraId)?.nome, !!r.numeroDocumento && `Doc. ${r.numeroDocumento}`, db.achar('tiposRecurso', r.tipoRecursoId)?.nome);
}

// ---------- contas a pagar ----------
function provisaoPagar(c: ContaPagar) {
  const forn = db.achar('fornecedores', c.fornecedorId);
  const tipo = db.achar('tiposDespesa', c.tipoDespesaId);
  sincronizarLancamento({
    escolaId: c.escolaId, data: c.dataLancamento, historico: historicoPagar(c), tipo: 'Automático',
    origem: { tipo: 'Contas a Pagar', id: c.id, rotulo: `contas_a_pagar #${c.numeroDocumento || c.id.slice(0, 4)}` },
    itens: [D(contaOu(tipo?.contaContabilId, CONTAS_PADRAO.despesasGerais), c.valor), C(contaOu(forn?.contaContabilId, CONTAS_PADRAO.fornecedores), c.valor)],
  });
}
export type NovaContaPagar = Omit<ContaPagar, 'id' | 'pagamentos'>;
export function criarContaPagar(dados: NovaContaPagar, parcelamento?: { qtd: number; periodicidade: string; primeira: string }) {
  return db.transacao(() => {
    if (!parcelamento || parcelamento.qtd <= 1) {
      const c = db.inserir('contasPagar', { ...dados, pagamentos: [] });
      provisaoPagar(c);
      return [c];
    }
    const grupo = uid();
    const valorParcela = round2(dados.valor / parcelamento.qtd);
    const criadas: ContaPagar[] = [];
    for (let i = 0; i < parcelamento.qtd; i++) {
      const valor = i === parcelamento.qtd - 1 ? round2(dados.valor - valorParcela * (parcelamento.qtd - 1)) : valorParcela;
      const c = db.inserir('contasPagar', {
        ...dados, valor, descricao: `${dados.descricao} (${i + 1}/${parcelamento.qtd})`,
        vencimento: PERIODICIDADES[parcelamento.periodicidade](parcelamento.primeira, i),
        parcela: { numero: i + 1, total: parcelamento.qtd, grupo }, pagamentos: [],
      });
      provisaoPagar(c);
      criadas.push(c);
    }
    return criadas;
  });
}
export function editarContaPagar(id: string, dados: Partial<ContaPagar>) {
  db.transacao(() => {
    db.atualizar('contasPagar', id, dados);
    const c = db.achar('contasPagar', id)!;
    provisaoPagar(c);
  });
}
export function excluirContaPagar(id: string) {
  const c = db.achar('contasPagar', id);
  if (!c) return;
  db.transacao(() => {
    c.pagamentos.forEach((p) => excluirPagamento(id, p.id));
    removerLancamentosDaOrigem('Contas a Pagar', id, `Conta a pagar excluída: ${c.descricao}`);
    db.remover('contasPagar', id);
  });
}
export function registrarPagamento(contaId: string, p: Omit<Pagamento, 'id'>) {
  return db.transacao(() => {
    const c = db.achar('contasPagar', contaId)!;
    const pag: Pagamento = { ...p, id: uid() };
    db.atualizar('contasPagar', contaId, { pagamentos: [...c.pagamentos, pag] });
    const forn = db.achar('fornecedores', c.fornecedorId);
    const cb = db.achar('contasBancarias', p.contaBancariaId);
    const liquido = round2(p.valor + (p.juros || 0) - (p.desconto || 0));
    db.inserir('transacoes', {
      escolaId: c.escolaId, contaBancariaId: p.contaBancariaId, data: p.data, descricao: c.descricao, valor: liquido, tipo: 'Débito',
      tipoRecursoId: cb?.tipoRecursoId, tipoDespesaId: c.tipoDespesaId, pessoa: forn?.razaoSocial || '-', status: 'Pendente',
      origem: { tipo: 'pagamento', id: pag.id, pai: c.id },
    });
    const itens = [D(contaOu(forn?.contaContabilId, CONTAS_PADRAO.fornecedores), p.valor), C(contaOu(cb?.contaContabilId, CONTAS_PADRAO.bancos), liquido)];
    if (p.juros) itens.push(D(contaOu(undefined, CONTAS_PADRAO.jurosPagos), p.juros));
    if (p.desconto) itens.push(C(contaOu(undefined, CONTAS_PADRAO.descontosObtidos), p.desconto));
    criarLancamento({
      escolaId: c.escolaId, data: p.data, historico: `Pagamento: ${historicoPagar(c)}`, tipo: 'Automático',
      origem: { tipo: 'Pagamento', id: pag.id, rotulo: `Contas a Pagar #${c.numeroDocumento || c.id.slice(0, 4)}` }, itens,
    });
    return pag;
  });
}
export function excluirPagamento(contaId: string, pagId: string) {
  db.transacao(() => {
    const c = db.achar('contasPagar', contaId);
    if (c) db.atualizar('contasPagar', contaId, { pagamentos: c.pagamentos.filter((p) => p.id !== pagId) });
    removerTransacaoDaOrigem(pagId);
    removerLancamentosDaOrigem('Pagamento', pagId, `Pagamento excluído: ${c?.descricao || ''}`);
  });
}

// ---------- recursos a receber ----------
function provisaoReceber(r: RecursoReceber) {
  const fonte = db.achar('fontesPagadoras', r.fontePagadoraId);
  const tipo = db.achar('tiposRecurso', r.tipoRecursoId);
  sincronizarLancamento({
    escolaId: r.escolaId, data: r.dataLancamento, historico: historicoReceber(r), tipo: 'Automático',
    origem: { tipo: 'Contas a Receber', id: r.id, rotulo: `Contas a Receber #${r.numeroDocumento || r.id.slice(0, 4)}` },
    itens: [D(contaOu(fonte?.contaContabilId, CONTAS_PADRAO.recursosReceber), r.valor), C(contaOu(tipo?.contaContabilId, CONTAS_PADRAO.receitaRepasses), r.valor)],
  });
}
export function criarRecurso(dados: Omit<RecursoReceber, 'id' | 'recebimentos'>, parcelamento?: { qtd: number; periodicidade: string; primeira: string }) {
  return db.transacao(() => {
    const n = parcelamento && parcelamento.qtd > 1 ? parcelamento.qtd : 1;
    const grupo = uid();
    const vp = round2(dados.valor / n);
    const out: RecursoReceber[] = [];
    for (let i = 0; i < n; i++) {
      const r = db.inserir('recursosReceber', {
        ...dados, recebimentos: [],
        ...(n > 1 ? {
          valor: i === n - 1 ? round2(dados.valor - vp * (n - 1)) : vp, descricao: `${dados.descricao} (${i + 1}/${n})`,
          dataPrevista: PERIODICIDADES[parcelamento!.periodicidade](parcelamento!.primeira, i), parcela: { numero: i + 1, total: n, grupo },
        } : {}),
      });
      provisaoReceber(r);
      out.push(r);
    }
    return out;
  });
}
export function editarRecurso(id: string, dados: Partial<RecursoReceber>) {
  db.transacao(() => {
    db.atualizar('recursosReceber', id, dados);
    provisaoReceber(db.achar('recursosReceber', id)!);
  });
}
export function excluirRecurso(id: string) {
  const r = db.achar('recursosReceber', id);
  if (!r) return;
  db.transacao(() => {
    r.recebimentos.forEach((p) => excluirRecebimento(id, p.id));
    removerLancamentosDaOrigem('Contas a Receber', id, `Recurso a receber excluído: ${r.descricao}`);
    db.remover('recursosReceber', id);
  });
}
export function registrarRecebimento(id: string, p: Omit<Pagamento, 'id'>) {
  return db.transacao(() => {
    const r = db.achar('recursosReceber', id)!;
    const rec: Pagamento = { ...p, id: uid() };
    db.atualizar('recursosReceber', id, { recebimentos: [...r.recebimentos, rec] });
    const fonte = db.achar('fontesPagadoras', r.fontePagadoraId);
    const cb = db.achar('contasBancarias', p.contaBancariaId);
    const liquido = round2(p.valor + (p.juros || 0) - (p.desconto || 0));
    db.inserir('transacoes', {
      escolaId: r.escolaId, contaBancariaId: p.contaBancariaId, data: p.data, descricao: r.descricao, valor: liquido, tipo: 'Crédito',
      tipoRecursoId: r.tipoRecursoId, pessoa: fonte?.nome || '-', status: 'Pendente', origem: { tipo: 'recebimento', id: rec.id, pai: r.id },
    });
    const itens = [D(contaOu(cb?.contaContabilId, CONTAS_PADRAO.bancos), liquido), C(contaOu(fonte?.contaContabilId, CONTAS_PADRAO.recursosReceber), p.valor)];
    if (p.juros) itens.push(C(contaOu(undefined, '4.2.1.0001'), p.juros));
    if (p.desconto) itens.push(D(contaOu(undefined, CONTAS_PADRAO.despesasGerais), p.desconto));
    criarLancamento({
      escolaId: r.escolaId, data: p.data, historico: `Recebimento: ${historicoReceber(r)}`, tipo: 'Automático',
      origem: { tipo: 'Recebimento', id: rec.id, rotulo: `Contas a Receber #${r.numeroDocumento || r.id.slice(0, 4)}` }, itens,
    });
    return rec;
  });
}
export function excluirRecebimento(id: string, recId: string) {
  db.transacao(() => {
    const r = db.achar('recursosReceber', id);
    if (r) db.atualizar('recursosReceber', id, { recebimentos: r.recebimentos.filter((p) => p.id !== recId) });
    removerTransacaoDaOrigem(recId);
    removerLancamentosDaOrigem('Recebimento', recId, `Recebimento excluído: ${r?.descricao || ''}`);
  });
}

// ---------- transações bancárias ----------
function removerTransacaoDaOrigem(origemId: string) {
  const ts = db.lista('transacoes').filter((t) => t.origem.id === origemId);
  ts.forEach((t) => desfazerConciliacao(t.id));
  db.remover('transacoes', (t) => t.origem.id === origemId);
}
export function transferirEntreContas(escolaId: string, origemId: string, destinoId: string, valor: number, data: string, obs: string) {
  return db.transacao(() => {
    const id = uid();
    const no = nomeConta(origemId), nd = nomeConta(destinoId);
    const bo = db.achar('bancos', db.achar('contasBancarias', origemId)?.bancoId)?.nome || no;
    const bd = db.achar('bancos', db.achar('contasBancarias', destinoId)?.bancoId)?.nome || nd;
    const desc = obs || `Transferência para ${nd}`;
    db.inserir('transacoes', { escolaId, contaBancariaId: origemId, data, descricao: desc, valor, tipo: 'Débito', pessoa: '-', status: 'Pendente', origem: { tipo: 'transferencia', id } });
    db.inserir('transacoes', { escolaId, contaBancariaId: destinoId, data, descricao: obs || `Transferência de ${no}`, valor, tipo: 'Crédito', pessoa: '-', status: 'Pendente', origem: { tipo: 'transferencia', id } });
    const co = db.achar('contasBancarias', origemId), cd = db.achar('contasBancarias', destinoId);
    criarLancamento({
      escolaId, data, historico: `Transferência entre ${bo} e ${bd}`, tipo: 'Automático',
      origem: { tipo: 'Transferência', id, rotulo: 'Transferência Bancária' },
      itens: [D(contaOu(cd?.contaContabilId, CONTAS_PADRAO.bancos), valor), C(contaOu(co?.contaContabilId, CONTAS_PADRAO.bancos), valor)],
    });
  });
}
export function excluirTransacao(t: Transacao) {
  db.transacao(() => {
    if (t.origem.tipo === 'pagamento' && t.origem.pai) excluirPagamento(t.origem.pai, t.origem.id);
    else if (t.origem.tipo === 'recebimento' && t.origem.pai) excluirRecebimento(t.origem.pai, t.origem.id);
    else {
      db.lista('transacoes').filter((x) => x.origem.id === t.origem.id).forEach((x) => desfazerConciliacao(x.id));
      db.remover('transacoes', (x) => x.origem.id === t.origem.id);
      removerLancamentosDaOrigem('Transferência', t.origem.id, `Transferência excluída: ${t.descricao}`);
      removerLancamentosDaOrigem('Transação Bancária', t.origem.id, `Transação excluída: ${t.descricao}`);
    }
  });
}
export const valorAssinado = (t: { tipo: 'Débito' | 'Crédito'; valor: number }) => (t.tipo === 'Crédito' ? t.valor : -t.valor);

/** Saldo de uma conta bancária até a data (inclusive) */
export function saldoConta(contaId: string, ate?: string) {
  const c = db.achar('contasBancarias', contaId);
  if (!c) return 0;
  const ts = db.lista('transacoes').filter((t) => t.contaBancariaId === contaId && (!ate || t.data <= ate));
  return round2(c.saldoInicial + soma(ts, valorAssinado));
}

// ---------- OFX e conciliação ----------
export const todasOfx = () => db.lista('ofxImportacoes').flatMap((i) => i.transacoes.map((t) => ({ ...t, importacaoId: i.id, contaBancariaId: i.contaBancariaId })));
function atualizarOfx(ofxId: string, patch: Partial<OfxTransacao>) {
  const imp = db.lista('ofxImportacoes').find((i) => i.transacoes.some((t) => t.id === ofxId));
  if (!imp) return;
  db.atualizar('ofxImportacoes', imp.id, { transacoes: imp.transacoes.map((t) => (t.id === ofxId ? { ...t, ...patch } : t)) });
}
export function conciliar(transacaoId: string, ofxId?: string) {
  db.transacao(() => {
    db.atualizar('transacoes', transacaoId, { status: 'Conciliado', ofxId });
    if (ofxId) atualizarOfx(ofxId, { status: 'Conciliado', transacaoId });
  });
}
export function desfazerConciliacao(transacaoId: string) {
  const t = db.achar('transacoes', transacaoId);
  if (!t) return;
  db.transacao(() => {
    if (t.ofxId) atualizarOfx(t.ofxId, { status: 'Pendente', transacaoId: undefined });
    db.atualizar('transacoes', transacaoId, { status: 'Pendente', ofxId: undefined });
  });
}
/** Procura par OFX com mesmo valor e tipo até 5 dias de diferença */
export function sugestaoOfx(t: Transacao) {
  return todasOfx().find((o) => o.contaBancariaId === t.contaBancariaId && o.status === 'Pendente' && o.tipo === t.tipo &&
    Math.abs(o.valor - t.valor) < 0.005 && Math.abs(diasEntre(o.data, t.data)) <= 5);
}
export function conciliacaoAutomatica(contaId?: string) {
  let n = 0;
  db.transacao(() => {
    for (const t of db.lista('transacoes').filter((x) => x.status === 'Pendente' && (!contaId || x.contaBancariaId === contaId))) {
      const o = sugestaoOfx(t);
      if (o) { conciliar(t.id, o.id); n++; }
    }
  });
  return n;
}
export const descricaoPagamento = (p: Pagamento) => `${dataBR(p.data)} • ${nomeConta(p.contaBancariaId)}`;

// ---------- transações avulsas (tarifas, rendimentos) e edição ----------
export interface DadosAvulsa { data: string; descricao: string; valor: number; tipo: 'Débito' | 'Crédito'; tipoRecursoId?: string; tipoDespesaId?: string; pessoa?: string; contaContabilId?: string }
/** Conta de contrapartida padrão: tarifas bancárias (débito) ou rendimentos de aplicação (crédito) */
const contrapartidaAvulsa = (d: DadosAvulsa) => {
  if (d.contaContabilId) return d.contaContabilId;
  if (d.tipo === 'Débito') return contaOu(db.achar('tiposDespesa', d.tipoDespesaId)?.contaContabilId, '5.1.2.1.0002');
  return contaOu(db.achar('tiposRecurso', d.tipoRecursoId)?.contaContabilId, '4.2.1.0003');
};
function lancamentoAvulsa(t: Transacao, contraId: string) {
  const cb = db.achar('contasBancarias', t.contaBancariaId);
  const banco = contaOu(cb?.contaContabilId, cb?.tipoConta === 'Conta Aplicação' ? '1.1.1.2.0002' : CONTAS_PADRAO.bancos);
  sincronizarLancamento({
    escolaId: t.escolaId, data: t.data, historico: t.descricao, tipo: 'Automático',
    origem: { tipo: 'Transação Bancária', id: t.origem.id, rotulo: 'Transação Bancária' },
    itens: t.tipo === 'Débito' ? [D(contraId, t.valor), C(banco, t.valor)] : [D(banco, t.valor), C(contraId, t.valor)],
  });
}
/** Lança no sistema uma movimentação que só existe no extrato (tarifa, rendimento...) e, se informado, já concilia com o OFX */
export function criarTransacaoAvulsa(escolaId: string, contaBancariaId: string, d: DadosAvulsa, ofxId?: string) {
  return db.transacao(() => {
    const cb = db.achar('contasBancarias', contaBancariaId);
    const t = db.inserir('transacoes', {
      escolaId, contaBancariaId, data: d.data, descricao: d.descricao, valor: round2(d.valor), tipo: d.tipo,
      tipoRecursoId: d.tipoRecursoId || cb?.tipoRecursoId, tipoDespesaId: d.tipo === 'Débito' ? d.tipoDespesaId : undefined,
      pessoa: d.pessoa || '-', status: 'Pendente', origem: { tipo: 'manual', id: uid() },
    });
    lancamentoAvulsa(t, contrapartidaAvulsa(d));
    if (ofxId) conciliar(t.id, ofxId);
    return t;
  });
}
/** Edita uma transação bancária. Valores de pagamentos/recebimentos vêm da conta de origem; aqui só mudam data e descrição. */
export function editarTransacao(id: string, patch: Partial<DadosAvulsa>) {
  db.transacao(() => {
    const t = db.achar('transacoes', id);
    if (!t) return;
    const manual = t.origem.tipo === 'manual';
    const p: Partial<Transacao> = manual
      ? { data: patch.data, descricao: patch.descricao, valor: patch.valor !== undefined ? round2(patch.valor) : undefined, tipo: patch.tipo, tipoRecursoId: patch.tipoRecursoId, tipoDespesaId: patch.tipoDespesaId, pessoa: patch.pessoa }
      : { data: patch.data, descricao: patch.descricao };
    Object.keys(p).forEach((k) => p[k as keyof Transacao] === undefined && delete p[k as keyof Transacao]);
    db.atualizar('transacoes', id, p);
    const novaData = p.data && p.data !== t.data ? p.data : undefined;
    if (novaData) {
      if (t.origem.tipo === 'pagamento' && t.origem.pai) {
        const c = db.achar('contasPagar', t.origem.pai);
        if (c) db.atualizar('contasPagar', c.id, { pagamentos: c.pagamentos.map((x) => (x.id === t.origem.id ? { ...x, data: novaData } : x)) });
      } else if (t.origem.tipo === 'recebimento' && t.origem.pai) {
        const r = db.achar('recursosReceber', t.origem.pai);
        if (r) db.atualizar('recursosReceber', r.id, { recebimentos: r.recebimentos.map((x) => (x.id === t.origem.id ? { ...x, data: novaData } : x)) });
      } else if (t.origem.tipo === 'transferencia') {
        db.lista('transacoes').filter((x) => x.origem.id === t.origem.id && x.id !== id).forEach((x) => db.atualizar('transacoes', x.id, { data: novaData }));
      }
      db.lista('lancamentos').filter((l) => l.origem?.id === t.origem.id).forEach((l) => atualizarLancamento(l.id, { data: novaData }));
    }
    if (manual) {
      const nova = db.achar('transacoes', id)!;
      lancamentoAvulsa(nova, contrapartidaAvulsa({ ...nova, contaContabilId: patch.contaContabilId }));
    }
  });
}

// ---------- importação de extrato OFX ----------
/** Grava a importação ignorando transações (FITID) já importadas para a mesma conta */
export function importarOfx(escolaId: string, contaBancariaId: string, arquivo: string, lidas: OfxTransacao[]) {
  const existentes = new Set(db.lista('ofxImportacoes').filter((i) => i.contaBancariaId === contaBancariaId).flatMap((i) => i.transacoes.map((t) => t.fitid)));
  const novas = lidas.filter((t) => !existentes.has(t.fitid));
  const imp: OfxImportacao | undefined = novas.length
    ? db.inserir('ofxImportacoes', { escolaId, contaBancariaId, arquivo, data: agoraISO(), status: 'Processado', transacoes: novas, lidas: lidas.length })
    : undefined;
  return { importacao: imp, novas: novas.length, duplicadas: lidas.length - novas.length };
}
export function registrarErroOfx(escolaId: string, contaBancariaId: string, arquivo: string, erro: string) {
  return db.inserir('ofxImportacoes', { escolaId, contaBancariaId, arquivo, data: agoraISO(), status: 'Erro', transacoes: [], lidas: 0, erro });
}
export function excluirImportacaoOfx(id: string) {
  const imp = db.achar('ofxImportacoes', id);
  if (!imp) return;
  db.transacao(() => {
    imp.transacoes.filter((o) => o.transacaoId).forEach((o) => desfazerConciliacao(o.transacaoId!));
    db.remover('ofxImportacoes', id);
  });
}
