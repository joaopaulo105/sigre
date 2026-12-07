// Regras de ATAs, transferências de saldo e contratos.
import { db } from './db';
import type { Ata, Contrato } from './types';
import { addDias, agoraISO, hoje, soma } from './format';

export const contratoDaAta = (ataId: string) => db.lista('contratos').find((c) => c.ataId === ataId);
export const ataVinculada = (ataId: string) => !!contratoDaAta(ataId);

/** Quantidade ainda disponível de um item da ATA (quantidade − transferências já feitas) */
export function saldoItemAta(ata: Ata, itemId: string) {
  const item = ata.itens.find((i) => i.id === itemId);
  if (!item) return 0;
  const transferido = soma(db.lista('transferenciasSaldo').filter((t) => t.ataId === ata.id && t.itemId === itemId), (t) => t.quantidade);
  return Math.max(0, item.quantidade - transferido);
}

export function aprovarAta(id: string, usuario: string) {
  db.transacao(() => {
    const a = db.achar('atas', id);
    if (!a) return;
    const data = agoraISO();
    db.atualizar('atas', id, { aprovado: true, aprovadoPor: usuario, dataAprovacao: data });
    db.inserir('historicoAtas', { ataId: id, ata: a.nome, escolaId: a.escolaId, acao: 'Aprovação', status: 'Aprovado', usuario, data });
  });
}
export function reverterAprovacao(id: string, usuario: string) {
  db.transacao(() => {
    const a = db.achar('atas', id);
    if (!a) return;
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
