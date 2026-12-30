// Fluxo de caixa gerencial: o que já passou pelo banco (realizado) e o que ainda está previsto.
import { db } from './db';
import type { ContaPagar, RecursoReceber } from './types';
import { addDias, addMeses, hoje, mesAno, round2, soma } from './format';
import { saldoConta, saldoRestante, statusConta } from './financeiro';

export interface MovFluxo {
  id: string; data: string; descricao: string; pessoa: string; categoria: string; valor: number;
  tipo: 'Entrada' | 'Saída'; situacao: 'Realizado' | 'Previsto';
  /** Data original, quando o previsto já venceu: ele entra no fluxo na data de hoje */
  venceuEm?: string;
  /** Saldo depois deste movimento */
  saldo: number;
}
export interface PeriodoFluxo {
  mes: string; inicial: number; entradas: number; entradasPrev: number; saidas: number; saidasPrev: number; resultado: number; final: number; movs: MovFluxo[];
}
export interface Fluxo { inicial: number; final: number; periodos: PeriodoFluxo[]; menor?: { saldo: number; data: string }; atrasados: number }

/**
 * Realizado: transações bancárias registradas. Previsto: saldo em aberto das contas a pagar (pelo vencimento) e dos recursos a receber (pela data prevista).
 * Transferências entre contas da escola se anulam no total, então só aparecem quando o relatório é de uma conta.
 * O que está em aberto ainda não tem conta bancária definida, por isso a projeção só existe no total das contas.
 */
export function fluxoDeCaixa(o: { escolaId: string; contaId?: string; de: string; ate: string }): Fluxo {
  const s = db.estado, H = hoje();
  const contas = s.contasBancarias.filter((c) => c.escolaId === o.escolaId && (!o.contaId || c.id === o.contaId));
  const ids = new Set(contas.map((c) => c.id));
  const movs: Omit<MovFluxo, 'saldo'>[] = [];
  for (const t of s.transacoes) {
    if (!ids.has(t.contaBancariaId) || t.data < o.de || t.data > o.ate) continue;
    const transf = t.origem.tipo === 'transferencia';
    if (transf && !o.contaId) continue;
    const categoria = transf ? 'Transferência entre contas' : t.tipo === 'Crédito' ? db.achar('tiposRecurso', t.tipoRecursoId)?.nome : db.achar('tiposDespesa', t.tipoDespesaId)?.nome;
    movs.push({ id: t.id, data: t.data, descricao: t.descricao, pessoa: t.pessoa === '-' ? '' : t.pessoa, categoria: categoria || 'Outros', valor: t.valor, tipo: t.tipo === 'Crédito' ? 'Entrada' : 'Saída', situacao: 'Realizado' });
  }
  let previstoAntes = 0; // em aberto antes do início do período (só quando o período começa no futuro)
  if (!o.contaId) {
    const prever = (r: ContaPagar | RecursoReceber, tipo: MovFluxo['tipo'], quando: string, pessoa?: string, categoria?: string) => {
      if (r.escolaId !== o.escolaId || statusConta(r) !== 'Pendente') return;
      const data = quando < H ? H : quando, valor = saldoRestante(r);
      if (data > o.ate) return;
      if (data < o.de) { previstoAntes = round2(previstoAntes + (tipo === 'Entrada' ? valor : -valor)); return; }
      movs.push({ id: r.id, data, descricao: r.descricao, pessoa: pessoa || '', categoria: categoria || 'Outros', valor, tipo, situacao: 'Previsto', venceuEm: quando < H ? quando : undefined });
    };
    s.contasPagar.forEach((c) => prever(c, 'Saída', c.vencimento, db.achar('fornecedores', c.fornecedorId)?.razaoSocial, db.achar('tiposDespesa', c.tipoDespesaId)?.nome));
    s.recursosReceber.forEach((r) => prever(r, 'Entrada', r.dataPrevista, db.achar('fontesPagadoras', r.fontePagadoraId)?.nome, db.achar('tiposRecurso', r.tipoRecursoId)?.nome));
  }
  // No mesmo dia: primeiro o realizado, depois as entradas e por último as saídas
  const ordem = (m: Omit<MovFluxo, 'saldo'>) => `${m.data}${m.situacao === 'Realizado' ? 0 : 1}${m.tipo === 'Entrada' ? 0 : 1}`;
  movs.sort((a, b) => ordem(a).localeCompare(ordem(b)));

  const inicial = round2(soma(contas, (c) => saldoConta(c.id, addDias(o.de, -1))) + previstoAntes);
  let saldo = inicial;
  let menor: Fluxo['menor'];
  const completos: MovFluxo[] = movs.map((m) => {
    saldo = round2(saldo + (m.tipo === 'Entrada' ? m.valor : -m.valor));
    return { ...m, saldo };
  });
  completos.forEach((m, i) => { // menor saldo no fim de cada dia
    if (completos[i + 1]?.data !== m.data && (!menor || m.saldo < menor.saldo)) menor = { saldo: m.saldo, data: m.data };
  });
  const periodos: PeriodoFluxo[] = [];
  let ini = inicial;
  for (let m = `${mesAno(o.de)}-01`; mesAno(m) <= mesAno(o.ate); m = addMeses(m, 1)) {
    const doMes = completos.filter((x) => mesAno(x.data) === mesAno(m));
    const total = (tipo: MovFluxo['tipo'], situacao: MovFluxo['situacao']) => soma(doMes.filter((x) => x.tipo === tipo && x.situacao === situacao), (x) => x.valor);
    const p = { entradas: total('Entrada', 'Realizado'), entradasPrev: total('Entrada', 'Previsto'), saidas: total('Saída', 'Realizado'), saidasPrev: total('Saída', 'Previsto') };
    const resultado = round2(p.entradas + p.entradasPrev - p.saidas - p.saidasPrev);
    periodos.push({ mes: mesAno(m), inicial: ini, ...p, resultado, final: round2(ini + resultado), movs: doMes });
    ini = round2(ini + resultado);
  }
  return { inicial, final: ini, periodos, menor, atrasados: completos.filter((m) => m.venceuEm).length };
}
