// Usuários do sistema: filtros, detalhes e cadastro com perfil e vínculo (escola ou central).
import { useMemo, useState } from 'react';
import { Eye, Info, Link2, Pencil, Plus, ShieldCheck, UserCircle, UserPlus } from 'lucide-react';
import { useAuth } from '../../context/auth';
import { useToast } from '../../context/toast';
import { db, useDB } from '../../lib/db';
import { contem, dataBR, dataHoraBR } from '../../lib/format';
import { matrizCompleta } from '../../lib/perms';
import type { PermModulo, Usuario } from '../../lib/types';
import { Acoes, Badge, Button, Card, Checkbox, Field, Input, Select } from '../../components/ui';
import { DataTable } from '../../components/DataTable';
import { Modal, RodapeForm, useConfirmar } from '../../components/Modal';
import { MatrizAcessos } from './MatrizAcessos';

export function AbaUsuarios() {
  const { perfil, usuario, escolasIds } = useAuth();
  const toast = useToast();
  const confirmar = useConfirmar();
  const usuarios = useDB((s) => s.usuarios);
  const escolas = useDB((s) => s.escolas);
  const [f, setF] = useState({ nome: '', email: '', matricula: '', status: '' });
  const [form, setForm] = useState<{ u?: Usuario } | null>(null);
  const [ver, setVer] = useState<Usuario | null>(null);
  const master = perfil?.chave === 'administrador_master';
  const gerencia = master || !!perfil?.criarUsuarios;
  const visiveis = useMemo(() => {
    if (perfil?.escopo === 'global') return usuarios;
    const centrais = new Set(escolas.filter((e) => escolasIds.includes(e.id)).map((e) => e.centralId));
    return usuarios.filter((u) => (u.escolaId && escolasIds.includes(u.escolaId)) || (u.centralId && (u.centralId === usuario?.centralId || (perfil?.escopo === 'purchasing_center' && centrais.has(u.centralId)))) || u.id === usuario?.id);
  }, [usuarios, escolas, escolasIds, perfil, usuario]);
  const lista = useMemo(() => visiveis.filter((u) => contem(u.nome, f.nome) && contem(u.email, f.email) && contem(u.matricula, f.matricula) && (!f.status || (f.status === 'Ativo') === u.ativo))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')), [visiveis, f]);
  async function excluir(u: Usuario) {
    if (u.id === usuario?.id) { toast('Não é possível excluir o próprio usuário', 'erro'); return; }
    if (!(await confirmar({ titulo: 'Excluir usuário', mensagem: <>Deseja excluir o usuário <b>{u.nome}</b> ({u.email})?</>, confirmar: 'Excluir' }))) return;
    db.remover('usuarios', u.id);
    toast('Usuário excluído');
  }
  return (
    <Card title="Usuários do Sistema" subtitle={`Gerencie usuários de escolas e centrais de compras. Total: ${lista.length}`} actions={gerencia && <Button icon={<Plus size={15} />} onClick={() => setForm({})}>Novo Usuário</Button>}>
      <div className="mb-4 rounded-lg bg-gray-50 p-4">
        <h3 className="mb-2 text-sm font-bold text-navy-900">Filtros de Busca</h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Field label="Nome"><Input placeholder="Buscar por nome..." value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} /></Field>
          <Field label="Email"><Input placeholder="Buscar por email..." value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
          <Field label="Matrícula"><Input placeholder="Buscar por matrícula..." value={f.matricula} onChange={(e) => setF({ ...f, matricula: e.target.value })} /></Field>
          <Field label="Status"><Select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}><option value="">Todos</option><option>Ativo</option><option>Inativo</option></Select></Field>
          <div className="flex items-end"><Button variant="gray" className="w-full" onClick={() => setF({ nome: '', email: '', matricula: '', status: '' })}>Limpar Filtros</Button></div>
        </div>
      </div>
      <DataTable dados={lista} cabecalhoMaiusculo vazio="Nenhum usuário encontrado" colunas={[
        { chave: 'nome', titulo: 'Nome', ordenavel: true, render: (u) => <span className="font-medium text-gray-800">{u.nome}{u.id === usuario?.id && <Badge tone="blue" className="ml-2">você</Badge>}</span> },
        { chave: 'matricula', titulo: 'Matrícula', render: (u) => u.matricula || 'N/A' },
        { chave: 'email', titulo: 'E-mail', ordenavel: true },
        { chave: 'escola', titulo: 'Escola / Central', render: (u) => <span className="text-xs">{u.escolaId ? escolas.find((e) => e.id === u.escolaId)?.nome || '-' : u.centralId ? db.achar('centrais', u.centralId)?.nome || '-' : 'Todas as escolas'}</span> },
        { chave: 'perfil', titulo: 'Perfil', render: (u) => <span className="inline-flex flex-wrap gap-1"><Badge tone="gray">{u.perfil}</Badge>{u.permissoes && <Badge tone="purple">Acessos próprios</Badge>}</span> },
        { chave: 'ativo', titulo: 'Status', render: (u) => <Badge tone={u.ativo ? 'green' : 'red'}>{u.ativo ? 'Ativo' : 'Inativo'}</Badge> },
        { chave: 'acoes', titulo: 'Ações', alinhar: 'center', render: (u) => <Acoes onVer={() => setVer(u)} onEditar={gerencia || u.id === usuario?.id ? () => setForm({ u }) : undefined} onExcluir={gerencia ? () => excluir(u) : undefined} /> },
      ]} />
      {form && <FormUsuario u={form.u} onFechar={() => setForm(null)} />}
      {ver && <DetalhesUsuario u={usuarios.find((x) => x.id === ver.id) || ver} onFechar={() => setVer(null)} onEditar={gerencia || ver.id === usuario?.id ? () => { setForm({ u: ver }); setVer(null); } : undefined} />}
    </Card>
  );
}

const Secao = ({ icone, titulo, children }: { icone: React.ReactNode; titulo: string; children: React.ReactNode }) => (
  <div className="mb-3 rounded-lg border border-gray-200 p-3">
    <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold text-gray-700">{icone}{titulo}</h4>
    <div className="grid gap-3 sm:grid-cols-2">{children}</div>
  </div>
);
const Valor = ({ rotulo, children }: { rotulo: string; children: React.ReactNode }) => (
  <div><p className="mb-1 text-[11px] text-gray-500">{rotulo}</p><div className="min-h-[34px] rounded-md border border-gray-200 bg-painel px-3 py-1.5 text-sm text-gray-800">{children || '-'}</div></div>
);
function DetalhesUsuario({ u, onFechar, onEditar }: { u: Usuario; onFechar: () => void; onEditar?: () => void }) {
  const perfis = useDB((s) => s.perfis);
  const p = perfis.find((x) => x.chave === u.perfil);
  return (
    <Modal aberto onFechar={onFechar} titulo="Detalhes do Usuário" icone={<Eye size={16} />} rodape={<><Button variant="light" onClick={onFechar}>Fechar</Button>{onEditar && <Button variant="orange" className="!bg-warn !text-gray-900" icon={<Pencil size={13} />} onClick={onEditar}>Editar Usuário</Button>}</>}>
      <Secao icone={<UserCircle size={14} />} titulo="Informações Básicas">
        <Valor rotulo="Nome Completo">{u.nome}</Valor><Valor rotulo="E-mail">{u.email}</Valor>
        <Valor rotulo="Matrícula">{u.matricula}</Valor><div><p className="mb-1 text-[11px] text-gray-500">Status</p><Badge tone={u.ativo ? 'green' : 'red'}>{u.ativo ? 'Ativo' : 'Inativo'}</Badge></div>
      </Secao>
      <Secao icone={<ShieldCheck size={14} />} titulo="Perfil e Permissões">
        <div><p className="mb-1 text-[11px] text-gray-500">Perfil</p><Badge tone="gray">{u.perfil}</Badge>{p && <p className="mt-1 text-[11px] text-gray-500">{p.nome} • Nível {p.nivel} • Escopo: {p.escopo}</p>}</div>
        <Valor rotulo="Acessos">{u.permissoes ? 'Próprios deste usuário' : 'Os do perfil'}</Valor>
        <Valor rotulo="Data de Criação">{dataBR(u.criadoEm?.slice(0, 10))}</Valor>
      </Secao>
      <Secao icone={<Link2 size={14} />} titulo="Vinculações">
        {u.escolaId && <Valor rotulo="Escola Vinculada">{db.achar('escolas', u.escolaId)?.nome}</Valor>}
        {u.centralId && <Valor rotulo="Central de Compras">{db.achar('centrais', u.centralId)?.nome}</Valor>}
        {!u.escolaId && !u.centralId && <Valor rotulo="Abrangência">Todas as escolas (acesso global)</Valor>}
      </Secao>
      <Secao icone={<Info size={14} />} titulo="Informações Técnicas">
        <Valor rotulo="ID do Usuário"><span className="font-mono text-xs">{u.id}</span></Valor><Valor rotulo="Última Atualização">{dataHoraBR(u.atualizadoEm)}</Valor>
      </Secao>
    </Modal>
  );
}

function FormUsuario({ u, onFechar }: { u?: Usuario; onFechar: () => void }) {
  const { perfil: meuPerfil, usuario: eu, escolasIds } = useAuth();
  const toast = useToast();
  const perfis = useDB((s) => s.perfis);
  const escolas = useDB((s) => s.escolas);
  const centrais = useDB((s) => s.centrais);
  const master = meuPerfil?.chave === 'administrador_master';
  const gerencia = master || !!meuPerfil?.criarUsuarios;
  const proprio = u?.id === eu?.id;
  const [v, setV] = useState({ nome: u?.nome || '', email: u?.email || '', matricula: u?.matricula || '', senha: '', perfil: u?.perfil || '', escolaId: u?.escolaId || (meuPerfil?.escopo === 'school' ? escolasIds[0] : '') || '', centralId: u?.centralId || '', ativo: u ? u.ativo : true });
  const [permissoes, setPermissoes] = useState<Record<string, PermModulo> | undefined>(u?.permissoes && matrizCompleta(u.permissoes));
  const [erros, setErros] = useState<Record<string, string>>({});
  const doPerfil = (chave: string) => matrizCompleta(perfis.find((p) => p.chave === chave)?.modulos);
  const podePersonalizar = gerencia && !proprio && !!v.perfil && v.perfil !== 'administrador_master';
  // Só pode atribuir perfis do mesmo nível ou abaixo (o master atribui qualquer um)
  const atribuiveis = perfis.filter((p) => p.ativo && (master || (p.chave !== 'administrador_master' && p.nivel >= (meuPerfil?.nivel || 0))));
  const escopo = perfis.find((p) => p.chave === v.perfil)?.escopo;
  const escolasPermitidas = escolas.filter((e) => master || escolasIds.includes(e.id));
  function salvar() {
    const e: Record<string, string> = {};
    if (!v.nome.trim()) e.nome = 'Informe o nome';
    if (!/^\S+@\S+\.\S+$/.test(v.email.trim())) e.email = 'E-mail inválido';
    else if (db.lista('usuarios').some((x) => x.id !== u?.id && x.email.toLowerCase() === v.email.trim().toLowerCase())) e.email = 'Este e-mail já está em uso';
    if (!u && v.senha.length < 6) e.senha = 'A senha deve ter ao menos 6 caracteres';
    if (u && v.senha && v.senha.length < 6) e.senha = 'A senha deve ter ao menos 6 caracteres';
    if (!v.perfil) e.perfil = 'Selecione o perfil';
    if ((escopo === 'school' || escopo === 'default') && !v.escolaId) e.escolaId = 'Selecione a escola';
    if (escopo === 'purchasing_center' && !v.centralId) e.centralId = 'Selecione a central de compras';
    setErros(e);
    if (Object.keys(e).length) return;
    const dados: Partial<Usuario> = {
      nome: v.nome.trim(), email: v.email.trim().toLowerCase(), matricula: v.matricula.trim(), perfil: v.perfil, ativo: proprio ? true : v.ativo,
      escolaId: escopo === 'school' || escopo === 'default' ? v.escolaId : undefined, centralId: escopo === 'purchasing_center' ? v.centralId : undefined,
      permissoes: v.perfil === 'administrador_master' ? undefined : permissoes,
    };
    if (v.senha) dados.senha = v.senha;
    if (u) db.atualizar('usuarios', u.id, dados);
    else db.inserir('usuarios', dados as Usuario);
    toast(u ? 'Usuário atualizado com sucesso!' : 'Usuário criado com sucesso!', 'sucesso', u ? undefined : `Acesso: ${dados.email}`);
    onFechar();
  }
  return (
    <Modal aberto onFechar={onFechar} titulo={u ? 'Editar Usuário' : 'Novo Usuário'} icone={u ? <Pencil size={15} /> : <UserPlus size={16} />} tamanho={permissoes ? 'lg' : 'md'} rodape={<RodapeForm onCancelar={onFechar} onSalvar={salvar} salvarTexto={u ? 'Salvar' : 'Criar Usuário'} />}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Nome Completo" required error={erros.nome}><Input value={v.nome} onChange={(e) => setV({ ...v, nome: e.target.value })} /></Field>
        <Field label="E-mail" required error={erros.email}><Input type="email" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} /></Field>
        <Field label="Matrícula"><Input value={v.matricula} onChange={(e) => setV({ ...v, matricula: e.target.value })} /></Field>
        <Field label={u ? 'Nova senha' : 'Senha'} required={!u} error={erros.senha} hint={u ? 'Deixe em branco para manter a senha atual' : 'Mínimo de 6 caracteres'}><Input type="password" autoComplete="new-password" value={v.senha} onChange={(e) => setV({ ...v, senha: e.target.value })} /></Field>
        <Field label="Perfil" required error={erros.perfil} hint={!gerencia ? 'Somente perfis com permissão de criar usuários podem alterar o perfil' : undefined}>
          <Select value={v.perfil} disabled={!gerencia || proprio} onChange={(e) => { setV({ ...v, perfil: e.target.value }); if (permissoes) setPermissoes(doPerfil(e.target.value)); }} placeholder="Selecione o perfil">{(gerencia ? atribuiveis : perfis.filter((p) => p.chave === v.perfil)).map((p) => <option key={p.id} value={p.chave}>{p.nome} ({p.chave})</option>)}</Select>
        </Field>
        {(escopo === 'school' || escopo === 'default') && (
          <Field label="Escola" required error={erros.escolaId}><Select value={v.escolaId} disabled={!gerencia} onChange={(e) => setV({ ...v, escolaId: e.target.value })} placeholder="Selecione a escola">{escolasPermitidas.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</Select></Field>
        )}
        {escopo === 'purchasing_center' && (
          <Field label="Central de Compras" required error={erros.centralId}><Select value={v.centralId} disabled={!gerencia} onChange={(e) => setV({ ...v, centralId: e.target.value })} placeholder="Selecione a central">{centrais.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</Select></Field>
        )}
        {escopo === 'global' && <p className="flex items-center gap-1 self-end pb-2 text-xs text-gray-500"><Info size={12} />Perfil com acesso a todas as escolas</p>}
      </div>
      {podePersonalizar && (
        <div className="mt-4 border-t border-gray-200 pt-3">
          <Checkbox label="Definir acessos próprios para este usuário" hint="Desmarcado, valem os acessos do perfil. Marcado, só este login muda." checked={!!permissoes} onChange={(c) => setPermissoes(c ? doPerfil(v.perfil) : undefined)} />
          {permissoes && <div className="mt-3"><MatrizAcessos matriz={permissoes} onChange={setPermissoes} limite={master ? undefined : meuPerfil} /></div>}
        </div>
      )}
      {!proprio && gerencia && <div className="mt-3"><Checkbox label="Usuário ativo" hint="Usuários inativos não conseguem entrar no sistema" checked={v.ativo} onChange={(c) => setV({ ...v, ativo: c })} /></div>}
    </Modal>
  );
}
