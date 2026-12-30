// Regras de ATAs, transferências de saldo e contratos.
import { db } from './db';
import type { Ata, Contrato } from './types';
import { addDias, agoraISO, hoje, soma, uid } from './format';
import { ErroRegra } from './erros';

export const contratoDaAta = (ataId: string) => db.lista('contratos').find((c) => c.ataId === ataId);
export const ataVinculada = (ataId: string) => !!contratoDaAta(ataId);

/** Quantidade ainda disponível de um item da ATA (quantidade − transferências já feitas) */
export function saldoItemAta(ata: Ata, itemId: string) {
  const item = ata.itens.find((i) => i.id === itemId);
  if (!item) return 0;
  const transferido = soma(db.lista('transferenciasSaldo').filter((t) => t.ataId === ata.id && t.itemId === itemId), (t) => t.quantidade);
  return Math.max(0, item.quantidade - transferido);
}

// ---------- contrato gerado pela ATA ----------
/** O que falta para o contrato poder ser usado nas notas fiscais. A ATA não informa fornecedor, preço nem número. */
export function pendenciasContrato(c: Pick<Contrato, 'numero' | 'itens'>) {
  const falta: string[] = [];
  if (!c.numero.trim()) falta.push('número');
  if (!c.itens.length) falta.push('produtos');
  if (c.itens.some((i) => !i.fornecedorId)) falta.push('fornecedor');
  if (c.itens.some((i) => !(i.valorUnitario > 0))) falta.push('valor unitário');
  return falta;
}
export const contratoIncompleto = (c: Pick<Contrato, 'numero' | 'itens'>) => pendenciasContrato(c).length > 0;
export const rotuloContrato = (c?: Pick<Contrato, 'numero'>) => (c ? c.numero || 'em elaboração' : '-');
/** Contratos que podem receber nota fiscal hoje: da escola, completos e dentro da vigência */
export function contratosParaNota(contratos: Contrato[], escolaId: string) {
  const H = hoje();
  return contratos.filter((c) => c.escolaId === escolaId && c.inicioVigencia <= H && c.fimVigencia >= H && !contratoIncompleto(c));
}
/** Leva a ATA aprovada para o módulo Contratos, com itens e vigência, para ser completada lá */
export function criarContratoDaAta(a: Ata) {
  if (contratoDaAta(a.id)) return undefined;
  const itens = a.itens.map((i) => {
    const p = db.achar('produtos', i.produtoId);
    return { id: uid(), produtoId: i.produtoId, nome: p?.nome || 'Produto', unidade: p?.unidade || 'UN', quantidade: saldoItemAta(a, i.id), valorUnitario: 0, observacoes: i.observacoes };
  }).filter((i) => i.quantidade > 0);
  if (!itens.length) return undefined;
  return db.inserir('contratos', {
    ataId: a.id, escolaId: a.escolaId, centralId: a.centralId, numero: '', data: hoje(), inicioVigencia: a.inicioVigencia, fimVigencia: a.fimVigencia,
    observacoes: '', numeroProcesso: '', itens,
  });
}
/** Contrato completo trava a ATA; o que ainda está em elaboração sai junto com ela */
export function liberarAta(ataId: string) {
  const c = contratoDaAta(ataId);
  if (!c) return;
  if (!contratoIncompleto(c)) throw new ErroRegra('ATA vinculada a contrato', `Exclua antes o contrato ${c.numero}.`);
  db.remover('contratos', c.id);
}

/** Aprova a ATA e cria o contrato em elaboração no módulo Contratos */
export function aprovarAta(id: string, usuario: string) {
  db.transacao(() => {
    const a = db.achar('atas', id);
    if (!a) return;
    const data = agoraISO();
    db.atualizar('atas', id, { aprovado: true, aprovadoPor: usuario, dataAprovacao: data });
    db.inserir('historicoAtas', { ataId: id, ata: a.nome, escolaId: a.escolaId, acao: 'Aprovação', status: 'Aprovado', usuario, data });
    criarContratoDaAta(a);
  });
}
export function reverterAprovacao(id: string, usuario: string) {
  db.transacao(() => {
    const a = db.achar('atas', id);
    if (!a) return;
    liberarAta(id);
    db.atualizar('atas', id, { aprovado: false, aprovadoPor: undefined, dataAprovacao: undefined });
    db.inserir('historicoAtas', { ataId: id, ata: a.nome, escolaId: a.escolaId, acao: 'Reversão', status: 'Pendente', usuario, data: agoraISO() });
  });
}

export type StatusVigencia = 'Vigente' | 'Expirando' | 'Expirado' | 'A iniciar';
/** Situação do contrato pela data de hoje (expirando = termina em até 15 dias) */
export function statusVigencia(c: Pick<Contrato, 'inicioVigencia' | 'fimVigencia'>): StatusVigencia {
  const H = hoje();
  if (c.fimVigencia < H) return 'Expirado';
  if (c.inicioVigencia > H) return 'A iniciar';
  if (c.fimVigencia <= addDias(H, 15)) return 'Expirando';
  return 'Vigente';
}
export const valorContrato = (c: Pick<Contrato, 'itens'>) => soma(c.itens, (i) => i.quantidade * i.valorUnitario);
