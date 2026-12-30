// Regras de estoque: entrada por nota fiscal (manual ou XML NF-e), saídas e histórico.
import { db } from './db';
import type { Contrato, ItemContrato, ItemNF, Lote, MovEstoque, NotaFiscal } from './types';
import { agoraISO, digitos, hoje, mascaraCNPJ, round2, semAcento, soma } from './format';
import { criarContaPagar, excluirContaPagar } from './financeiro';
import { contratosParaNota } from './planejamento';
import { ErroRegra } from './erros';

export const proximoCodigoProduto = () =>
  String(db.lista('produtos').reduce((m, p) => Math.max(m, parseInt(p.codigo) || 0), 0) + 1).padStart(4, '0');

/** Garante que o produto da nota exista no cadastro e devolve o id */
function garantirProduto(escolaId: string, it: ItemNF) {
  if (it.produtoId && db.achar('produtos', it.produtoId)) return it.produtoId;
  const existente = db.lista('produtos').find((p) => p.escolaId === escolaId && p.nome.toLowerCase() === it.nome.toLowerCase());
  if (existente) return existente.id;
  return db.inserir('produtos', {
    escolaId, codigo: it.codigo || proximoCodigoProduto(), nome: it.nome, descricao: it.nome, unidade: it.unidade || 'UN',
    agricFamiliar: false, indicacao: '', restricao: '',
  }).id;
}

// ---------- nota fiscal x contrato ----------
/** A escola aceita nota sem contrato vigente ou com itens fora da ATA/contrato? (Configurações › Escolas) */
export const permiteNFSemContrato = (escolaId: string) => !!db.achar('escolas', escolaId)?.permitirNFSemContrato;
/** Por que o item não pode entrar pela nota: precisa estar no contrato e na ATA dele */
export function motivoItemFora(contrato: Contrato, produtoId?: string): string | undefined {
  if (!produtoId || !contrato.itens.some((i) => i.produtoId === produtoId)) return 'não está no contrato';
  const ata = db.achar('atas', contrato.ataId);
  if (!ata) return 'o contrato não tem ATA';
  if (!ata.itens.some((i) => i.produtoId === produtoId)) return 'não está na ATA';
  return undefined;
}
function validarContratoDaNota(nf: Pick<NotaFiscal, 'escolaId' | 'contratoId' | 'itens'>) {
  if (permiteNFSemContrato(nf.escolaId)) return;
  const contrato = contratosParaNota(db.lista('contratos'), nf.escolaId).find((c) => c.id === nf.contratoId);
  if (!contrato) throw new ErroRegra('Nota fiscal sem contrato vigente', 'Esta escola não permite lançar nota sem contrato (Configurações › Escolas).');
  const fora = nf.itens.filter((i) => motivoItemFora(contrato, i.produtoId));
  if (fora.length) throw new ErroRegra('Itens fora da ATA e do contrato', fora.map((i) => i.nome).join(', '));
}
/** Palavras que identificam o produto (sem unidade, embalagem e números) */
const palavras = (nome: string) => new Set(semAcento(nome).replace(/[^a-z ]+/g, ' ').split(/\s+/).filter((p) => p.length > 2 && !['kgs', 'und', 'pct', 'cxs', 'com', 'para', 'tipo', 'emb'].includes(p)));
/** Sugere o item do contrato para um item do XML: primeiro o que já foi ligado antes para este fornecedor, depois pelo nome */
export function sugerirItemContrato(escolaId: string, cnpj: string, item: { codigo: string; nome: string }, itens: ItemContrato[]): ItemContrato | undefined {
  const v = db.lista('vinculosItemNF').find((x) => x.escolaId === escolaId && digitos(x.cnpj) === digitos(cnpj) && x.codigo === item.codigo && semAcento(x.nome) === semAcento(item.nome));
  const salvo = v && itens.find((i) => i.produtoId === v.produtoId);
  if (salvo) return salvo;
  const a = palavras(item.nome);
  const notas = itens.map((i) => {
    const b = palavras(i.nome);
    const comuns = [...b].filter((p) => a.has(p)).length;
    const contido = comuns > 0 && (comuns === a.size || comuns === b.size);
    return { i, nota: contido ? comuns / (a.size + b.size - comuns) : 0 };
  }).filter((x) => x.nota > 0).sort((x, y) => y.nota - x.nota);
  return notas.length && (notas.length === 1 || notas[0].nota > notas[1].nota) ? notas[0].i : undefined;
}
/** Guarda a ligação feita pelo usuário para a próxima nota do mesmo fornecedor */
export function salvarVinculosItens(escolaId: string, cnpj: string, itens: { codigo: string; nome: string; produtoId?: string }[]) {
  for (const i of itens) {
    const atual = db.lista('vinculosItemNF').find((x) => x.escolaId === escolaId && digitos(x.cnpj) === digitos(cnpj) && x.codigo === i.codigo && semAcento(x.nome) === semAcento(i.nome));
    if (!i.produtoId) continue;
    if (atual) { if (atual.produtoId !== i.produtoId) db.atualizar('vinculosItemNF', atual.id, { produtoId: i.produtoId }); }
    else db.inserir('vinculosItemNF', { escolaId, cnpj, codigo: i.codigo, nome: i.nome, produtoId: i.produtoId });
  }
}

export function lancarNotaFiscal(nf: Omit<NotaFiscal, 'id' | 'contaPagarId'>, opts: { criarConta: boolean }) {
  return db.transacao(() => {
    validarContratoDaNota(nf);
    const itens = nf.itens.map((it) => ({ ...it, produtoId: garantirProduto(nf.escolaId, it) }));
    const nota = db.inserir('notasFiscais', { ...nf, itens });
    const forn = db.achar('fornecedores', nf.fornecedorId);
    for (const it of itens) {
      const prod = db.achar('produtos', it.produtoId);
      db.inserir('lotes', {
        escolaId: nf.escolaId, notaId: nota.id, produtoId: it.produtoId, codigo: it.codigo || prod?.codigo || '', nome: (prod?.nome || it.nome).toUpperCase(),
        unidade: it.unidade, quantidadeInicial: it.quantidade, saldo: it.quantidade, valorUnitario: it.valorUnitario,
        fornecedor: forn?.razaoSocial || '-', notaFiscal: nf.numero, data: nf.dataLancamento,
      });
    }
    if (opts.criarConta && nf.programacaoFinanceira) {
      const [conta] = criarContaPagar({
        escolaId: nf.escolaId, descricao: `Nota Fiscal ${nf.numero} - Nota Fiscal`, fornecedorId: nf.fornecedorId,
        vencimento: nf.programacaoFinanceira, dataLancamento: nf.dataLancamento, valor: nf.valorTotal, numeroDocumento: nf.numero,
        tipoDespesaId: nf.tipoDespesaId || '', tipoAplicacaoId: nf.tipoAplicacaoId || '', observacoes: nf.observacoes, notaId: nota.id,
      });
      db.atualizar('notasFiscais', nota.id, { contaPagarId: conta.id });
    }
    return nota;
  });
}
export function excluirNotaFiscal(id: string, responsavel: string) {
  const nf = db.achar('notasFiscais', id);
  if (!nf) return;
  db.transacao(() => {
    const lotes = db.lista('lotes').filter((l) => l.notaId === id);
    db.remover('movEstoque', (m) => lotes.some((l) => l.id === m.loteId));
    db.remover('lotes', (l) => l.notaId === id);
    if (nf.contaPagarId) excluirContaPagar(nf.contaPagarId);
    db.remover('notasFiscais', id);
    db.inserir('historicoEstoque', {
      escolaId: nf.escolaId, categoria: 'exclusao', dataHora: agoraISO(), produto: `NF ${nf.numero} (${nf.itens.length} itens)`,
      quantidade: soma(nf.itens, (i) => i.quantidade), unidade: '-', valorTotal: nf.valorTotal, motivo: 'Exclusão de nota fiscal', responsavel,
    });
  });
}

export function registrarSaida(lote: Lote, quantidade: number, data: string, motivo: string, responsavel: string, emLote = false) {
  db.atualizar('lotes', lote.id, { saldo: round2(lote.saldo - quantidade) });
  const mov = db.inserir('movEstoque', {
    escolaId: lote.escolaId, loteId: lote.id, data, produto: lote.nome, codigo: lote.codigo, unidade: lote.unidade, quantidade,
    valorUnitario: lote.valorUnitario, motivo, tipo: 'Saída', responsavel, lote: emLote,
  });
  db.inserir('historicoEstoque', {
    escolaId: lote.escolaId, categoria: 'saida', dataHora: agoraISO(), produto: lote.nome, quantidade, unidade: lote.unidade,
    valorTotal: round2(quantidade * lote.valorUnitario), motivo, responsavel,
  });
  return mov;
}
export function saidaEmLote(itens: { lote: Lote; quantidade: number }[], data: string, motivo: string, responsavel: string) {
  db.transacao(() => itens.forEach((i) => registrarSaida(i.lote, i.quantidade, data, motivo, responsavel, true)));
}
export function editarMovimentacao(mov: MovEstoque, novo: { quantidade: number; data: string; motivo: string }) {
  db.transacao(() => {
    const lote = db.achar('lotes', mov.loteId);
    if (lote) db.atualizar('lotes', lote.id, { saldo: round2(lote.saldo + mov.quantidade - novo.quantidade) });
    db.atualizar('movEstoque', mov.id, novo);
  });
}
export function excluirMovimentacao(mov: MovEstoque, responsavel: string) {
  db.transacao(() => {
    const lote = db.achar('lotes', mov.loteId);
    if (lote) db.atualizar('lotes', lote.id, { saldo: round2(lote.saldo + mov.quantidade) });
    db.remover('movEstoque', mov.id);
    db.inserir('historicoEstoque', {
      escolaId: mov.escolaId, categoria: 'exclusao', dataHora: agoraISO(), produto: mov.produto, quantidade: mov.quantidade, unidade: mov.unidade,
      valorTotal: round2(mov.quantidade * mov.valorUnitario), motivo: `Exclusão de movimentação: ${mov.motivo}`, responsavel,
    });
  });
}

// ---------- leitura de XML NF-e ----------
export interface NFeLida {
  chave: string; numero: string; serie: string; dataEmissao: string; valorTotal: number; valorProdutos: number;
  emitente: { cnpj: string; nome: string; fantasia: string; ie: string };
  itens: { codigo: string; nome: string; unidade: string; quantidade: number; valorUnitario: number }[];
  infCpl: string;
}
export function lerXmlNFe(xml: string): NFeLida {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new Error('Arquivo XML inválido.');
  const pega = (el: Element | Document | null | undefined, tag: string) => el?.getElementsByTagName(tag)[0]?.textContent?.trim() || '';
  const inf = doc.getElementsByTagName('infNFe')[0];
  if (!inf) throw new Error('O arquivo não parece ser uma NF-e (tag infNFe não encontrada).');
  const ide = inf.getElementsByTagName('ide')[0];
  const emit = inf.getElementsByTagName('emit')[0];
  const tot = inf.getElementsByTagName('ICMSTot')[0];
  const itens = Array.from(inf.getElementsByTagName('det')).map((det) => {
    const p = det.getElementsByTagName('prod')[0];
    return {
      codigo: pega(p, 'cProd'), nome: pega(p, 'xProd'), unidade: (pega(p, 'uCom') || 'UN').toUpperCase(),
      quantidade: parseFloat(pega(p, 'qCom')) || 0, valorUnitario: parseFloat(pega(p, 'vUnCom')) || 0,
    };
  });
  const dh = pega(ide, 'dhEmi') || pega(ide, 'dEmi');
  return {
    chave: (inf.getAttribute('Id') || '').replace(/^NFe/, ''), numero: pega(ide, 'nNF'), serie: pega(ide, 'serie'), dataEmissao: dh.slice(0, 10) || hoje(),
    valorTotal: parseFloat(pega(tot, 'vNF')) || soma(itens, (i) => i.quantidade * i.valorUnitario),
    valorProdutos: parseFloat(pega(tot, 'vProd')) || soma(itens, (i) => i.quantidade * i.valorUnitario),
    emitente: { cnpj: mascaraCNPJ(pega(emit, 'CNPJ') || pega(emit, 'CPF')), nome: pega(emit, 'xNome'), fantasia: pega(emit, 'xFant'), ie: pega(emit, 'IE') },
    itens, infCpl: pega(inf, 'infCpl'),
  };
}
/** Acha ou cadastra o fornecedor emitente da NF-e */
export function fornecedorDaNFe(escolaId: string, e: NFeLida['emitente']) {
  const f = db.lista('fornecedores').find((x) => x.escolaId === escolaId && digitos(x.cnpj) === digitos(e.cnpj));
  if (f) return f.id;
  return db.inserir('fornecedores', {
    escolaId, razaoSocial: e.nome || 'Fornecedor XML', nomeFantasia: e.fantasia, cnpj: e.cnpj, ie: e.ie, im: '', agricFamiliar: '',
  }).id;
}
