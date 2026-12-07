// Permissões do sistema multi-tenant: perfis, matriz de acesso por módulo e regras de hierarquia.
import { useEffect, useMemo, useState } from 'react';
import { Building, ChartColumn, Check, CircleCheck, Info, Lock, Pencil, Plus, School, Tag, Trash2, UserPlus, Users } from 'lucide-react';
import { useAuth } from '../../context/auth';
import { useToast } from '../../context/toast';
import { db, useDB } from '../../lib/db';
import { MODULOS, permNenhuma } from '../../lib/perms';
import { semAcento } from '../../lib/format';
import type { Acao, Perfil, PermModulo } from '../../lib/types';
import { Aviso, Button, Card, Field, IconBtn, Input, Select, Toggle, cx } from '../../components/ui';
import { Modal, RodapeForm, useConfirmar } from '../../components/Modal';
import { ICONES } from '../../components/Layout';

const ESCOPOS: Record<string, string> = { global: 'global', school: 'school', purchasing_center: 'purchasing_center', default: 'default' };
const modulosAtivos = (p: Perfil) => (p.chave === 'administrador_master' ? MODULOS.length : MODULOS.filter((m) => p.modulos?.[m.chave]?.sidebar).length);

export function AbaPermissoes() {
  const { pode, perfil: meu } = useAuth();
  const toast = useToast();
  const confirmar = useConfirmar();
  const perfis = useDB((s) => s.perfis);
  const usuarios = useDB((s) => s.usuarios);
  const ordenados = useMemo(() => [...perfis].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')), [perfis]);
  const [sel, setSel] = useState(() => ordenados.find((p) => p.chave === 'central_compras')?.id || ordenados[0]?.id || '');
  const [matriz, setMatriz] = useState<Record<string, PermModulo>>({});
  const [novo, setNovo] = useState(false);
  const [editar, setEditar] = useState<Perfil | null>(null);
  const perfil = perfis.find((p) => p.id === sel);
  const travado = perfil?.chave === 'administrador_master';
  const podeEditar = pode('configuracoes', 'editar') && !travado;
  // Permissões salvas do perfil escolhido, completadas com "sem acesso" nos módulos que faltarem
  const salva = useMemo<Record<string, PermModulo>>(() => (perfil ? Object.fromEntries(MODULOS.map((m) => [m.chave, {
    ...permNenhuma(m.subs), ...(perfil.modulos?.[m.chave] || {}), subs: { ...permNenhuma(m.subs).subs, ...(perfil.modulos?.[m.chave]?.subs || {}) },
  }])) : {}), [perfil]);
  useEffect(() => setMatriz(salva), [salva]);
  const alterado = !!perfil && JSON.stringify(matriz) !== JSON.stringify(salva);
  async function trocarPerfil(id: string) {
    if (alterado && !(await confirmar({ titulo: 'Alterações não salvas', mensagem: `As mudanças no perfil ${perfil?.nome} serão descartadas.`, confirmar: 'Descartar' }))) return;
    setSel(id);
  }

  function alternar(mod: string, acao: Acao | `sub:${string}`, valor: boolean) {
    setMatriz((m) => {
      const atual = { ...m[mod] };
      if (acao.startsWith('sub:')) atual.subs = { ...atual.subs, [acao.slice(4)]: valor };
      else {
        atual[acao as Acao] = valor;
        // Coerência: editar/excluir/cadastrar exigem visualizar; sem sidebar o módulo some do menu
        if (valor && acao !== 'sidebar' && acao !== 'visualizar') atual.visualizar = true;
        if (!valor && acao === 'visualizar') { atual.cadastrar = false; atual.editar = false; atual.excluir = false; }
      }
      return { ...m, [mod]: atual };
    });
  }
  function salvar() {
    if (!perfil) return;
    db.atualizar('perfis', perfil.id, { modulos: matriz });
    toast('Permissões salvas com sucesso!', 'sucesso', `Perfil ${perfil.nome}: ${MODULOS.filter((m) => matriz[m.chave]?.sidebar).length} módulos ativos. Aplicado imediatamente.`);
  }
  async function excluirPerfil(p: Perfil) {
    const n = usuarios.filter((u) => u.perfil === p.chave).length;
    if (n) { toast('Perfil em uso', 'erro', `${n} usuário(s) usam este perfil.`); return; }
    if (!(await confirmar({ titulo: 'Excluir perfil', mensagem: <>Deseja excluir o perfil <b>{p.nome}</b>?</>, confirmar: 'Excluir' }))) return;
    db.remover('perfis', p.id);
    if (sel === p.id) setSel(ordenados.find((x) => x.id !== p.id)?.id || '');
    toast('Perfil excluído');
  }

  return (
    <Card title="Permissões do Sistema Multi-Tenant" subtitle="Configure a hierarquia de usuários e permissões do sistema e centrais de compras.">
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {ordenados.map((p) => (
          <div key={p.id} className={cx('group relative rounded-lg border p-3 text-[11px]', p.ativo ? 'border-green-200 bg-green-50/70' : 'border-gray-200 bg-gray-50', sel === p.id && 'ring-2 ring-navy-600/40')}>
            <button type="button" className="block w-full text-left" onClick={() => trocarPerfil(p.id)} title="Abrir na matriz de acesso">
              <p className="text-sm font-bold text-navy-900">{p.nome}</p>
              <p className="mb-1 text-gray-500">Nível {p.nivel}</p>
              <ul className="space-y-0.5">
                <li className={p.criarUsuarios ? 'text-green-700' : 'text-danger'}>{p.criarUsuarios ? '✅ Pode criar usuários' : '❌ Não pode criar usuários'}</li>
                {p.criarEscolas && <li className="text-green-700">✅ Pode criar escolas</li>}
                {p.criarCentrais && <li className="text-green-700">✅ Pode criar centrais de compras</li>}
                <li className="text-blue-700">🔒 Escopo: {ESCOPOS[p.escopo] || p.escopo}</li>
                <li className="text-purple-700">📊 {modulosAtivos(p)} módulos ativos</li>
                <li className="text-gray-700">📄 Acesso a contratos: {p.acessoContratos || '-'}</li>
                <li className="text-gray-700">💰 {p.acessoContabil || '-'}</li>
              </ul>
              <p className="mt-1.5 flex items-center gap-1 text-gray-600">Status: <span className={cx('h-2 w-2 rounded-full', p.ativo ? 'bg-ok' : 'bg-gray-400')} />{p.ativo ? 'Ativo' : 'Inativo'} • {usuarios.filter((u) => u.perfil === p.chave).length} usuário(s)</p>
            </button>
            {pode('configuracoes', 'editar') && p.chave !== 'administrador_master' && (
              <div className="absolute right-2 top-2 flex gap-1 opacity-0 transition group-hover:opacity-100">
                <IconBtn tone="edit" title="Editar perfil" onClick={() => setEditar(p)}><Pencil size={12} /></IconBtn>
                {pode('configuracoes', 'excluir') && p.chave !== meu?.chave && <IconBtn tone="delete" title="Excluir perfil" onClick={() => excluirPerfil(p)}><Trash2 size={12} /></IconBtn>}
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="mb-3 mt-8 flex items-center justify-between">
        <h3 className="text-[15px] font-bold text-navy-900">Painel de Controle</h3>
        {pode('configuracoes', 'cadastrar') && <Button icon={<Plus size={15} />} onClick={() => setNovo(true)}>Novo Perfil</Button>}
      </div>
      <div className="rounded-lg border border-gray-200 p-5">
        <h4 className="text-[15px] font-bold text-navy-900">Matriz de Acesso ao Sistema</h4>
        <p className="mb-3 text-[11px] text-gray-500">Defina quais ações cada perfil de usuário pode realizar em cada módulo</p>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-gray-700">Perfil:</span>
          <Select className="w-64" value={sel} onChange={(e) => trocarPerfil(e.target.value)}>{ordenados.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</Select>
          {alterado && <span className="rounded bg-yellow-100 px-2 py-1 text-[11px] font-semibold text-yellow-800">Alterações não salvas</span>}
        </div>
        {travado && <Aviso className="mb-3" tipo="info" titulo="Administrador Master">Este perfil tem acesso total ao sistema e suas permissões não podem ser alteradas.</Aviso>}
        <div className="overflow-x-auto">
          <div className="min-w-[720px]">
            <div className="grid grid-cols-[1fr_220px_180px] border-b border-gray-200 px-3 pb-2 text-sm font-semibold text-gray-700"><span>Módulo</span><span className="text-center">Funcionalidades</span><span className="text-center">Ações</span></div>
            {MODULOS.map((m, i) => {
              const Icone = ICONES[m.chave] || ChartColumn;
              const pm = travado ? { sidebar: true, visualizar: true, cadastrar: true, editar: true, excluir: true, subs: Object.fromEntries((m.subs || []).map((s) => [s.chave, true])) } : matriz[m.chave];
              if (!pm) return null;
              return (
                <div key={m.chave} className={cx('grid grid-cols-[1fr_220px_180px] items-center gap-2 border-b border-gray-100 px-3 py-3', i % 2 === 0 && 'bg-gray-50/50')}>
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-md border border-gray-200 bg-painel text-gray-600"><Icone size={16} /></span>
                    <span><span className="block text-sm font-semibold text-navy-900">{m.nome}</span><span className="text-[11px] text-gray-500">{m.descricao}</span></span>
                  </div>
                  <div className="flex flex-col items-end gap-1.5 pr-6">
                    <Toggle label="Sidebar" checked={pm.sidebar} disabled={!podeEditar} onChange={(v) => alternar(m.chave, 'sidebar', v)} />
                    <Toggle label="Cadastrar" checked={pm.cadastrar} disabled={!podeEditar} onChange={(v) => alternar(m.chave, 'cadastrar', v)} />
                    {m.subs?.map((s) => <Toggle key={s.chave} label={s.nome} checked={pm.subs?.[s.chave] !== false} disabled={!podeEditar} onChange={(v) => alternar(m.chave, `sub:${s.chave}`, v)} />)}
                  </div>
                  <div className="flex flex-col items-end gap-1.5 pr-6">
                    <Toggle label="Visualizar" checked={pm.visualizar} disabled={!podeEditar} onChange={(v) => alternar(m.chave, 'visualizar', v)} />
                    <Toggle label="Editar" checked={pm.editar} disabled={!podeEditar} onChange={(v) => alternar(m.chave, 'editar', v)} />
                    <Toggle label="Excluir" checked={pm.excluir} disabled={!podeEditar} onChange={(v) => alternar(m.chave, 'excluir', v)} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        {podeEditar && <div className="mt-4 flex justify-end gap-2">
          {alterado && <Button variant="light" onClick={() => setMatriz(salva)}>Descartar</Button>}
          <Button icon={<Check size={15} />} onClick={salvar} disabled={!alterado}>Salvar Permissões</Button>
        </div>}
      </div>

      <h3 className="mb-2 mt-6 text-sm font-bold text-navy-900">Regras de Hierarquia</h3>
      <div className="rounded-lg border border-blue-100 bg-blue-50/60 p-4 text-xs text-blue-900">
        <p className="mb-2 flex items-center gap-1.5 text-sm font-bold"><Lock size={14} />Regras de Acesso</p>
        <ul className="list-disc space-y-0.5 pl-5">
          <li><b>Master:</b> Acesso total ao sistema, pode criar qualquer tipo de usuário</li>
          <li><b>Diretor Escolar:</b> Gerencia sua escola, cria secretários e funcionários</li>
          <li><b>Secretário:</b> Operações administrativas, não cria usuários</li>
          <li><b>Central de Compras:</b> Acesso a múltiplas escolas vinculadas</li>
          <li><b>Funcionário:</b> Operações básicas limitadas à sua escola</li>
          <li><b>Contador:</b> Operações contábeis e financeiras da escola</li>
        </ul>
      </div>
      <div className="mt-3 rounded-lg border border-green-200 bg-green-50/70 p-4 text-xs text-green-800">
        <p className="mb-1 flex items-center gap-1.5 text-sm font-bold"><CircleCheck size={14} />Sistema Ativo</p>
        As configurações de permissão estão sendo aplicadas em tempo real. Qualquer alteração feita aqui será imediatamente refletida no sistema.
      </div>
      {novo && <PerfilModal onFechar={() => setNovo(false)} onCriado={(id) => setSel(id)} />}
      {editar && <PerfilModal perfil={editar} onFechar={() => setEditar(null)} />}
    </Card>
  );
}

function PerfilModal({ perfil, onFechar, onCriado }: { perfil?: Perfil; onFechar: () => void; onCriado?: (id: string) => void }) {
  const toast = useToast();
  const [v, setV] = useState({
    nome: perfil?.nome || '', nivel: perfil ? String(perfil.nivel) : '0', escopo: perfil?.escopo || 'default', criarUsuarios: !!perfil?.criarUsuarios, criarEscolas: !!perfil?.criarEscolas,
    criarCentrais: !!perfil?.criarCentrais, acessoContratos: perfil?.acessoContratos || 'Acesso padrão aos contratos', acessoContabil: perfil?.acessoContabil || 'Acesso padrão às operações contábeis', ativo: perfil ? perfil.ativo : true,
  });
  const [erro, setErro] = useState('');
  const chave = semAcento(v.nome).trim().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  function salvar() {
    if (!v.nome.trim()) { setErro('Informe o nome do perfil'); return; }
    if (!perfil && db.lista('perfis').some((p) => p.chave === chave)) { setErro('Já existe um perfil com este nome'); return; }
    const dados = { ...v, nome: v.nome.trim(), nivel: Math.max(0, Math.min(9, +v.nivel || 0)), escopo: v.escopo as Perfil['escopo'] };
    if (perfil) {
      db.atualizar('perfis', perfil.id, dados);
      toast('Perfil atualizado!');
    } else {
      const modulos = Object.fromEntries(MODULOS.map((m) => [m.chave, m.chave === 'painel' ? { ...permNenhuma(m.subs), sidebar: true, visualizar: true } : permNenhuma(m.subs)]));
      const p = db.inserir('perfis', { ...dados, chave, modulos });
      toast('Perfil criado com sucesso!', 'sucesso', 'Configure as permissões de módulos na Matriz de Acesso.');
      onCriado?.(p.id);
    }
    onFechar();
  }
  const Opcao = ({ k, titulo, desc, icone, cor }: { k: 'criarUsuarios' | 'criarEscolas' | 'criarCentrais'; titulo: string; desc: string; icone: React.ReactNode; cor: string }) => (
    <div className={cx('flex items-center gap-3 rounded-lg border p-3', cor)}>
      <span className="flex h-8 w-8 items-center justify-center rounded-md bg-white/70">{icone}</span>
      <span className="flex-1"><span className="block text-sm font-medium text-gray-800">{titulo}</span><span className="text-[11px] text-gray-500">{desc}</span></span>
      <Toggle checked={v[k]} onChange={(c) => setV({ ...v, [k]: c })} />
    </div>
  );
  return (
    <Modal aberto onFechar={onFechar} titulo={<span><span className="block text-base">{perfil ? 'Editar Perfil de Usuário' : 'Novo Perfil de Usuário'}</span><span className="block text-xs font-normal opacity-80">{perfil ? 'Altere os dados e as permissões de criação' : 'Configure as permissões do novo perfil'}</span></span>}
      icone={<UserPlus size={18} />} tamanho="sm" rodape={<RodapeForm onCancelar={onFechar} onSalvar={salvar} salvarTexto={perfil ? 'Salvar' : 'Criar Perfil'} />}>
      <Field label={<span className="inline-flex items-center gap-1"><Tag size={12} />Nome do Perfil</span>} required error={erro} hint={!perfil ? `Use nomes descritivos e em minúsculas${chave ? ` • chave: ${chave}` : ''}` : `Chave: ${perfil.chave}`}>
        <Input placeholder="Ex: coordenador, supervisor, gerente..." value={v.nome} autoFocus onChange={(e) => { setV({ ...v, nome: e.target.value }); setErro(''); }} />
      </Field>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <Field label="Nível" hint="1 = mais alto"><Input type="number" min="0" max="9" value={v.nivel} onChange={(e) => setV({ ...v, nivel: e.target.value })} /></Field>
        <Field label="Escopo"><Select value={v.escopo} onChange={(e) => setV({ ...v, escopo: e.target.value as Perfil['escopo'] })}><option value="school">school (uma escola)</option><option value="purchasing_center">purchasing_center (central)</option><option value="global">global (todas)</option><option value="default">default</option></Select></Field>
      </div>
      <p className="mb-2 mt-4 flex items-center gap-1.5 text-xs font-bold text-gray-700"><Lock size={12} />Permissões de Criação</p>
      <div className="space-y-2">
        <Opcao k="criarUsuarios" titulo="Criar Usuários" desc="Permite criar novos usuários no sistema" icone={<Users size={15} className="text-blue-600" />} cor="border-blue-100 bg-blue-50/60" />
        <Opcao k="criarEscolas" titulo="Criar Escola" desc="Permite criar novas escolas no sistema" icone={<School size={15} className="text-green-600" />} cor="border-green-100 bg-green-50/60" />
        <Opcao k="criarCentrais" titulo="Criar Central de Compras" desc="Permite criar novas centrais de compras" icone={<Building size={15} className="text-purple-600" />} cor="border-purple-100 bg-purple-50/60" />
      </div>
      {perfil && (
        <div className="mt-3 grid gap-3">
          <Field label="Acesso a contratos"><Input value={v.acessoContratos} onChange={(e) => setV({ ...v, acessoContratos: e.target.value })} /></Field>
          <Field label="Acesso contábil"><Input value={v.acessoContabil} onChange={(e) => setV({ ...v, acessoContabil: e.target.value })} /></Field>
          <label className="flex items-center justify-between text-sm"><span>Perfil ativo</span><Toggle checked={v.ativo} onChange={(c) => setV({ ...v, ativo: c })} /></label>
        </div>
      )}
      {!perfil && <p className="mt-3 flex items-start gap-1.5 rounded-md border border-gray-200 p-3 text-xs text-gray-600"><Info size={13} className="mt-0.5 shrink-0" />As permissões de módulos podem ser configuradas após a criação do perfil</p>}
    </Modal>
  );
}
