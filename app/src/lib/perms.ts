// Módulos do sistema e regras de permissão (matriz de acesso por perfil).
import type { Acao, Perfil, PermModulo, Usuario } from './types';

export interface ModuloDef { chave: string; nome: string; descricao: string; rota: string; titulo: string; subs?: { chave: string; nome: string }[] }

export const MODULOS: ModuloDef[] = [
  { chave: 'painel', nome: 'Painel', descricao: 'Painel de controle', rota: '/dashboard', titulo: 'Painel de Controle' },
  { chave: 'produtos', nome: 'Produtos', descricao: 'Cadastro de produtos', rota: '/produtos', titulo: 'Gestão de Produtos' },
  { chave: 'estoque', nome: 'Estoque', descricao: 'Controle de estoque', rota: '/estoque', titulo: 'Controle de Estoque',
    subs: [{ chave: 'lancarNF', nome: 'Lançar NF' }, { chave: 'importarXML', nome: 'Importar XML' }] },
  { chave: 'financeiro', nome: 'Financeiro', descricao: 'Gestão financeira', rota: '/financeiro', titulo: 'Gestão Financeira' },
  { chave: 'planejamento', nome: 'Planejamento', descricao: 'ATAs e transferências', rota: '/planejamento', titulo: 'Planejamento' },
  { chave: 'contratos', nome: 'Contratos', descricao: 'Gestão de contratos', rota: '/contratos', titulo: 'Gestão de Contratos' },
  { chave: 'fornecedores', nome: 'Fornecedores', descricao: 'Gestão de fornecedores', rota: '/fornecedores', titulo: 'Fornecedores' },
  { chave: 'configuracoes', nome: 'Configurações', descricao: 'Configurações do sistema', rota: '/configuracoes', titulo: 'Configurações',
    subs: [{ chave: 'escolas', nome: 'Escolas' }, { chave: 'central', nome: 'Central' }, { chave: 'usuarios', nome: 'Usuários' }, { chave: 'permissoes', nome: 'Permissões' }] },
  { chave: 'contabilidade', nome: 'Contabilidade', descricao: 'Contabilidade e lançamentos', rota: '/contabilidade', titulo: 'Contabilidade' },
  { chave: 'patrimonio', nome: 'Patrimônio', descricao: 'Bens patrimoniais', rota: '/patrimonio', titulo: 'Gestão de Patrimônio' },
  { chave: 'relatorios', nome: 'Relatórios', descricao: 'Relatórios e análises', rota: '', titulo: 'Relatórios' },
];

export const permCheia = (subs?: { chave: string }[]): PermModulo => ({
  sidebar: true, visualizar: true, cadastrar: true, editar: true, excluir: true,
  subs: subs ? Object.fromEntries(subs.map((s) => [s.chave, true])) : undefined,
});
export const permLeitura = (subs?: { chave: string }[]): PermModulo => ({
  sidebar: true, visualizar: true, cadastrar: false, editar: false, excluir: false,
  subs: subs ? Object.fromEntries(subs.map((s) => [s.chave, true])) : undefined,
});
export const permNenhuma = (subs?: { chave: string }[]): PermModulo => ({
  sidebar: false, visualizar: false, cadastrar: false, editar: false, excluir: false,
  subs: subs ? Object.fromEntries(subs.map((s) => [s.chave, false])) : undefined,
});
export const matriz = (f: (m: ModuloDef) => PermModulo) => Object.fromEntries(MODULOS.map((m) => [m.chave, f(m)]));

export function pode(perfil: Perfil | undefined, modulo: string, acao: Acao = 'visualizar'): boolean {
  if (!perfil) return false;
  if (perfil.chave === 'administrador_master') return true;
  const p = perfil.modulos?.[modulo];
  return !!p && !!p[acao];
}
export function podeSub(perfil: Perfil | undefined, modulo: string, sub: string): boolean {
  if (!perfil) return false;
  if (perfil.chave === 'administrador_master') return true;
  const p = perfil.modulos?.[modulo];
  return !!p && p.sidebar && p.subs?.[sub] !== false;
}
/** Escolas que o usuário enxerga (multi-tenant) */
export function escolasDoUsuario(u: Usuario | undefined, perfil: Perfil | undefined, escolas: { id: string; centralId?: string }[]) {
  if (!u || !perfil) return [];
  if (perfil.escopo === 'global') return escolas.map((e) => e.id);
  if (perfil.escopo === 'purchasing_center') return escolas.filter((e) => e.centralId === u.centralId).map((e) => e.id);
  return u.escolaId ? [u.escolaId] : [];
}
