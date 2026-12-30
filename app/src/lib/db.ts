// Banco de dados local do SIGRE.
// Por enquanto os dados ficam no navegador (localStorage). Toda a leitura/escrita passa por aqui,
// então para ligar no back-end (NestJS + PostgreSQL) basta trocar estas funções por chamadas à API.
import { useSyncExternalStore } from 'react';
import type { Base, ColecaoLista, DB } from './types';
import { agoraISO, uid } from './format';

const CHAVE = 'sigre-db-v1';
/** Versão atual da estrutura dos dados. Ao mudar, acrescente o passo em migracao.ts. */
export const VERSAO_DADOS = 3;
let estado: DB;
let migrador: (versao: number) => void = () => {};
const ouvintes = new Set<() => void>();
let salvarTimer: ReturnType<typeof setTimeout> | undefined;
let lote = 0;
let mudou = false;

function notificar() {
  if (lote > 0) { mudou = true; return; }
  ouvintes.forEach((f) => f());
  clearTimeout(salvarTimer);
  salvarTimer = setTimeout(persistir, 150);
}
function persistir() {
  try { localStorage.setItem(CHAVE, JSON.stringify(estado)); } catch { window.dispatchEvent(new CustomEvent('sigre-armazenamento-cheio')); }
}

export function carregar(semear: () => DB, migrar: (versao: number) => void = () => {}) {
  migrador = migrar;
  let salvo: DB | null = null;
  try {
    const txt = localStorage.getItem(CHAVE);
    if (txt) salvo = JSON.parse(txt);
  } catch { salvo = null; }
  if (salvo && salvo.usuarios?.length) {
    estado = { ...semearVazio(), ...salvo, versao: salvo.versao || 1 };
    aplicarMigracao();
  } else {
    estado = semearVazio();
    estado = semear();
    persistir();
  }
}
/** Atualiza dados salvos por uma versão anterior do sistema */
function aplicarMigracao() {
  if (estado.versao >= VERSAO_DADOS) return;
  migrador(estado.versao);
  estado = { ...estado, versao: VERSAO_DADOS };
  persistir();
}
export function semearVazio(): DB {
  return {
    versao: VERSAO_DADOS,
    centrais: [], fontesPagadoras: [], escolas: [], perfis: [], usuarios: [], produtos: [], fornecedores: [], notasFiscais: [], vinculosItemNF: [],
    lotes: [], movEstoque: [], historicoEstoque: [], bancos: [], contasBancarias: [], transacoes: [], ofxImportacoes: [],
    contasPagar: [], recursosReceber: [], tiposRecurso: [], tiposAplicacao: [], tiposDespesa: [], atas: [], historicoAtas: [], transferenciasSaldo: [],
    contratos: [], contasContabeis: [], lancamentos: [], lancamentosExcluidos: [], encerramentos: [],
    configPlano: { classes: [], tipos: [], naturezas: [] }, patrimonio: [], patrCategorias: [], patrLocais: [], patrEstados: [],
    movPatrimonio: [], baixasPatrimonio: [], transfPatrimonio: [], termosDoacao: [], relatoriosPatrimonio: [],
  };
}
/** Usado pela semente: substitui o estado inteiro sem notificar */
export function definirEstado(novo: DB) { estado = novo; }

type Item<K extends ColecaoLista> = DB[K][number];

export const db = {
  get estado() { return estado; },
  lista<K extends ColecaoLista>(col: K): Item<K>[] { return estado[col] as Item<K>[]; },
  achar<K extends ColecaoLista>(col: K, id?: string): Item<K> | undefined {
    return id ? (estado[col] as Base[]).find((r) => r.id === id) as Item<K> | undefined : undefined;
  },
  inserir<K extends ColecaoLista>(col: K, dados: Omit<Item<K>, 'id'> & { id?: string }): Item<K> {
    const rec = { ...dados, id: dados.id || uid(), criadoEm: agoraISO(), atualizadoEm: agoraISO() } as Item<K>;
    estado = { ...estado, [col]: [...(estado[col] as Base[]), rec] };
    notificar();
    return rec;
  },
  atualizar<K extends ColecaoLista>(col: K, id: string, patch: Partial<Item<K>> | ((r: Item<K>) => Item<K>)) {
    estado = {
      ...estado,
      [col]: (estado[col] as Item<K>[]).map((r) =>
        r.id === id ? { ...(typeof patch === 'function' ? patch(r) : { ...r, ...patch }), atualizadoEm: agoraISO() } : r),
    };
    notificar();
  },
  remover<K extends ColecaoLista>(col: K, id: string | ((r: Item<K>) => boolean)) {
    const f = typeof id === 'function' ? id : (r: Item<K>) => r.id === id;
    estado = { ...estado, [col]: (estado[col] as Item<K>[]).filter((r) => !f(r)) };
    notificar();
  },
  definir<K extends keyof DB>(col: K, valor: DB[K]) {
    estado = { ...estado, [col]: valor };
    notificar();
  },
  /** Agrupa várias alterações e notifica a tela uma vez só. Se der erro no meio, desfaz tudo. */
  transacao<T>(fn: () => T): T {
    const antes = estado;
    lote++;
    try {
      const r = fn();
      lote--;
      if (lote === 0 && mudou) { mudou = false; notificar(); }
      return r;
    } catch (e) {
      lote--;
      estado = antes;
      if (lote === 0) mudou = false;
      throw e;
    }
  },
  restaurar(semear: () => DB) {
    estado = semear();
    persistir();
    notificar();
  },
  exportarJSON() { return JSON.stringify(estado, null, 2); },
  importarJSON(txt: string) {
    const novo = JSON.parse(txt) as DB;
    estado = { ...semearVazio(), ...novo, versao: novo.versao || 1 };
    aplicarMigracao();
    notificar();
  },
};

function assinar(f: () => void) { ouvintes.add(f); return () => { ouvintes.delete(f); }; }
/** Hook: devolve um pedaço do banco e redesenha a tela quando ele muda */
export function useDB<T>(seletor: (s: DB) => T): T {
  return useSyncExternalStore(assinar, () => seletor(estado));
}
