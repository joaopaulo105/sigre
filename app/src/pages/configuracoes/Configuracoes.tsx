// Configurações: escolas, centrais de compras, usuários, fontes pagadoras e permissões.
import { useMemo, useState } from 'react';
import { Building2, Eye, Info, Landmark, Plus, School, Upload, X } from 'lucide-react';
import { useAuth } from '../../context/auth';
import { useToast } from '../../context/toast';
import { db, useDB } from '../../lib/db';
import { useAba } from '../../lib/hooks';
import { digitos, lerArquivoDataURL, mascaraCNPJ, mascaraCPF, mascaraTelefone, validaCNPJ, validaCPF } from '../../lib/format';
import type { Central, Escola, FontePagadora } from '../../lib/types';
import { Acoes, Badge, Button, Card, Checkbox, Field, Input, Select, Tabs, Textarea, Vazio, cx } from '../../components/ui';
import { DataTable } from '../../components/DataTable';
import { BlocoDetalhes, Detalhe, Modal, RodapeForm, useConfirmar } from '../../components/Modal';
import { AbaUsuarios } from './Usuarios';
import { AbaPermissoes } from './Permissoes';

type Aba = 'escolas' | 'central' | 'usuarios' | 'fontes' | 'permissoes';

export default function Configuracoes() {
  const { podeSub } = useAuth();
  const abas = ([
    { id: 'escolas', label: 'Escolas', sub: 'escolas' }, { id: 'central', label: 'Central de Compras', sub: 'central' }, { id: 'usuarios', label: 'Usuários do Sistema', sub: 'usuarios' },
    { id: 'fontes', label: 'Fonte Pagadora' }, { id: 'permissoes', label: 'Permissões do Sistema', sub: 'permissoes' },
  ] as { id: Aba; label: string; sub?: string }[]).filter((a) => !a.sub || podeSub('configuracoes', a.sub));
  const [aba, setAba] = useAba<Aba>(abas[0]?.id || 'fontes');
  const atual = abas.some((a) => a.id === aba) ? aba : abas[0]?.id;
  return (
    <div className="pt-1">
      <Tabs<Aba> className="mb-4 mt-2" ativa={atual} onChange={setAba} abas={abas} />
      {atual === 'escolas' && <AbaEscolas />}
      {atual === 'central' && <AbaCentrais />}
      {atual === 'usuarios' && <AbaUsuarios />}
      {atual === 'fontes' && <AbaFontes />}
      {atual === 'permissoes' && <AbaPermissoes />}
    </div>
  );
}

/** Mostra um valor só leitura com aparência de campo (telas "Visualizar") */
export const CampoLeitura = ({ rotulo, valor, className, destaque }: { rotulo: string; valor?: string; className?: string; destaque?: boolean }) => (
  <div className={className}>
    <p className="mb-1 text-xs text-gray-600">{rotulo}</p>
    <div className={cx('min-h-[38px] rounded-md border px-3 py-2 text-sm', destaque ? 'border-green-200 bg-green-50 text-ok' : 'border-gray-200 bg-gray-50 text-gray-800')}>{valor || '-'}</div>
  </div>
);

// =====================================================================================
// Escolas
// =====================================================================================
function usoEscola(id: string) {
  const s = db.estado;
  return s.usuarios.filter((u) => u.escolaId === id).length + s.produtos.filter((p) => p.escolaId === id).length + s.contasBancarias.filter((c) => c.escolaId === id).length
    + s.contasPagar.filter((c) => c.escolaId === id).length + s.atas.filter((a) => a.escolaId === id).length + s.fornecedores.filter((f) => f.escolaId === id).length;
}
function AbaEscolas() {
  const { escolasIds, perfil, pode } = useAuth();
  const toast = useToast();
  const confirmar = useConfirmar();
  const escolas = useDB((s) => s.escolas);
  const centrais = useDB((s) => s.centrais);
  const fontes = useDB((s) => s.fontesPagadoras);
  const [form, setForm] = useState<{ escola?: Escola } | null>(null);
  const [ver, setVer] = useState<Escola | null>(null);
  const lista = useMemo(() => escolas.filter((e) => escolasIds.includes(e.id)), [escolas, escolasIds]);
  const podeCriar = !!perfil?.criarEscolas || perfil?.chave === 'administrador_master';
  async function excluir(e: Escola) {
    const uso = usoEscola(e.id);
    if (uso) { toast('Escola com dados vinculados', 'erro', `${uso} registro(s) pertencem a esta escola. Inative-a em vez de excluir.`); return; }
    if (!(await confirmar({ titulo: 'Excluir escola', mensagem: <>Deseja excluir a escola <b>{e.nome}</b>?</>, confirmar: 'Excluir' }))) return;
    db.remover('escolas', e.id);
    toast('Escola excluída');
  }
  return (
    <Card title="Escolas" subtitle={`Gerencie as escolas cadastradas no sistema. Total: ${lista.length}`} actions={podeCriar && <Button icon={<Plus size={15} />} onClick={() => setForm({})}>Nova Escola</Button>}>
      <DataTable dados={lista} vazio='Nenhuma escola cadastrada. Clique em "Nova Escola" para começar.' colunas={[
        { chave: 'nome', titulo: 'Nome', ordenavel: true, render: (e) => <span className="flex items-center gap-2">{e.logo ? <img src={e.logo} alt="" className="h-6 w-6 rounded object-cover" /> : <School size={16} className="text-gray-400" />}{e.nome}</span> },
        { chave: 'cnpj', titulo: 'CNPJ', render: (e) => <span className="whitespace-nowrap">{e.cnpj}</span> },
        { chave: 'diretor', titulo: 'Diretor(a)' },
        { chave: 'responsavel', titulo: 'Responsável' },
        { chave: 'central', titulo: 'Centrais de Compras', render: (e) => centrais.find((c) => c.id === e.centralId)?.nome || '-' },
        { chave: 'fonte', titulo: 'Fonte Pagadora', render: (e) => fontes.find((f) => f.id === e.fontePagadoraId)?.nome || '-' },
        { chave: 'ativo', titulo: 'Status', render: (e) => <Badge tone={e.ativo ? 'green' : 'red'}>{e.ativo ? 'Ativo' : 'Inativo'}</Badge> },
        { chave: 'acoes', titulo: 'Ações', alinhar: 'center', render: (e) => <Acoes onVer={() => setVer(e)} onEditar={pode('configuracoes', 'editar') ? () => setForm({ escola: e }) : undefined} onExcluir={pode('configuracoes', 'excluir') ? () => excluir(e) : undefined} /> },
      ]} />
      {form && <FormEscola escola={form.escola} onFechar={() => setForm(null)} />}
      {ver && (
        <Modal aberto onFechar={() => setVer(null)} titulo="Visualizar Escola" icone={<Eye size={16} />} tamanho="lg" rodape={<Button variant="light" icon={<X size={14} />} onClick={() => setVer(null)}>Fechar</Button>}>
          <p className="mb-3 text-xs font-semibold text-gray-500">Dados completos da escola</p>
          <div className="mb-3"><p className="mb-1 text-xs text-gray-600">Logotipo</p>{ver.logo ? <img src={ver.logo} alt="Logotipo" className="h-16 rounded border border-gray-200 object-contain p-1" /> : <p className="text-sm text-gray-500">Nenhum arquivo selecionado</p>}</div>
          <div className="grid gap-3 sm:grid-cols-2">
            <CampoLeitura rotulo="Nome da Instituição" valor={ver.nome} /><CampoLeitura rotulo="Nome Fantasia" valor={ver.nomeFantasia} />
            <CampoLeitura rotulo="CNPJ" valor={ver.cnpj} /><CampoLeitura rotulo="Diretor(a)" valor={ver.diretor} />
            <CampoLeitura rotulo="CPF do diretor(a)" valor={ver.cpfDiretor} /><CampoLeitura rotulo="CPF do responsável" valor={ver.cpfResponsavel} />
            <CampoLeitura rotulo="Responsável" valor={ver.responsavel} /><CampoLeitura rotulo="E-mail" valor={ver.email} />
            <CampoLeitura rotulo="Telefone" valor={ver.telefone} /><CampoLeitura rotulo="Endereço" valor={ver.endereco} />
            <CampoLeitura rotulo="Cidade/Estado" valor={ver.cidade} /><CampoLeitura rotulo="Central de Compras" valor={centrais.find((c) => c.id === ver.centralId)?.nome} />
            <CampoLeitura rotulo="Fonte Pagadora" valor={fontes.find((f) => f.id === ver.fontePagadoraId)?.nome} />
            <CampoLeitura rotulo="Nota fiscal sem contrato ou com itens fora da ATA" valor={ver.permitirNFSemContrato ? 'Permitir' : 'Não permitir'} />
          </div>
          <h3 className="mb-2 mt-4 border-t border-gray-200 pt-3 text-sm font-bold text-navy-900">Dados do Contador / Escritório</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <CampoLeitura rotulo="Contador" valor={ver.contador} /><CampoLeitura rotulo="CRC do contador" valor={ver.crcContador} />
            <CampoLeitura rotulo="CRC da organização" valor={ver.crcOrganizacao} /><CampoLeitura rotulo="CNPJ da empresa do contador" valor={ver.cnpjContador} />
            <CampoLeitura className="sm:col-span-2" rotulo="Status" valor={ver.ativo ? 'Ativo' : 'Inativo'} destaque={ver.ativo} />
          </div>
        </Modal>
      )}
    </Card>
  );
}
function FormEscola({ escola, onFechar }: { escola?: Escola; onFechar: () => void }) {
  const toast = useToast();
  const { perfil } = useAuth();
  const centrais = useDB((s) => s.centrais);
  const fontes = useDB((s) => s.fontesPagadoras);
  const [v, setV] = useState<Omit<Escola, 'id'>>(() => escola ? { ...escola } : {
    nome: '', nomeFantasia: '', cnpj: '', diretor: '', cpfDiretor: '', responsavel: '', cpfResponsavel: '', email: '', telefone: '', endereco: '', cidade: '',
    centralId: '', fontePagadoraId: '', logo: '', contador: '', crcContador: '', crcOrganizacao: '', cnpjContador: '', ativo: true,
  });
  const [erros, setErros] = useState<Record<string, string>>({});
  const set = <K extends keyof typeof v>(k: K, val: (typeof v)[K]) => setV((x) => ({ ...x, [k]: val }));
  async function logo(f?: File) {
    if (!f) return;
    if (f.size > 600 * 1024) { toast('Imagem muito grande', 'erro', 'Use um logotipo de até 600 KB.'); return; }
    set('logo', await lerArquivoDataURL(f));
  }
  function salvar() {
    const e: Record<string, string> = {};
    if (!v.nome.trim()) e.nome = 'Informe o nome da instituição';
    if (!digitos(v.cnpj)) e.cnpj = 'Informe o CNPJ';
    else if (!validaCNPJ(v.cnpj)) e.cnpj = 'CNPJ inválido';
    else if (db.lista('escolas').some((x) => x.id !== escola?.id && digitos(x.cnpj) === digitos(v.cnpj))) e.cnpj = 'Já existe uma escola com este CNPJ';
    if (v.cpfDiretor && !validaCPF(v.cpfDiretor)) e.cpfDiretor = 'CPF inválido';
    if (v.cpfResponsavel && !validaCPF(v.cpfResponsavel)) e.cpfResponsavel = 'CPF inválido';
    if (!v.email.trim()) e.email = 'Informe o e-mail';
    else if (!/^\S+@\S+\.\S+$/.test(v.email)) e.email = 'E-mail inválido';
    if (v.cnpjContador && !validaCNPJ(v.cnpjContador)) e.cnpjContador = 'CNPJ inválido';
    setErros(e);
    if (Object.keys(e).length) return;
    const dados = { ...v, nome: v.nome.trim(), centralId: v.centralId || undefined, fontePagadoraId: v.fontePagadoraId || undefined };
    if (escola) db.atualizar('escolas', escola.id, dados);
    else db.inserir('escolas', dados);
    toast(escola ? 'Escola atualizada com sucesso!' : 'Escola cadastrada com sucesso!', 'sucesso', !escola && perfil?.escopo !== 'global' ? 'Vincule usuários a ela na aba Usuários do Sistema.' : undefined);
    onFechar();
  }
  return (
    <Modal aberto onFechar={onFechar} titulo={escola ? 'Editar Escola' : 'Nova Escola'} icone={<School size={16} />} tamanho="lg" rodape={<RodapeForm onCancelar={onFechar} onSalvar={salvar} salvarTexto={escola ? 'Salvar' : 'Cadastrar'} />}>
      <div className="mb-3 flex items-center gap-3">
        {v.logo ? <img src={v.logo} alt="Logotipo" className="h-14 w-14 rounded border border-gray-200 object-contain p-1" /> : <div className="flex h-14 w-14 items-center justify-center rounded border border-dashed border-gray-300 text-gray-400"><School size={20} /></div>}
        <div>
          <p className="text-xs font-semibold text-gray-700">Logotipo</p>
          <label className="mt-1 inline-flex cursor-pointer items-center gap-1 rounded-md border border-gray-300 bg-painel px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"><Upload size={13} />Escolher imagem
            <input type="file" accept="image/*" hidden onChange={(e) => logo(e.target.files?.[0])} /></label>
          {v.logo && <button type="button" className="ml-2 text-xs text-danger hover:underline" onClick={() => set('logo', '')}>Remover</button>}
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Nome da Instituição" required error={erros.nome}><Input placeholder="Nome completo da instituição" value={v.nome} onChange={(e) => set('nome', e.target.value)} /></Field>
        <Field label="Nome Fantasia"><Input value={v.nomeFantasia} onChange={(e) => set('nomeFantasia', e.target.value)} /></Field>
        <Field label="CNPJ" required error={erros.cnpj}><Input placeholder="XX.XXX.XXX/XXXX-XX" value={v.cnpj} onChange={(e) => set('cnpj', mascaraCNPJ(e.target.value))} /></Field>
        <Field label="Diretor(a)"><Input value={v.diretor} onChange={(e) => set('diretor', e.target.value)} /></Field>
        <Field label="CPF do diretor(a)" error={erros.cpfDiretor}><Input placeholder="XXX.XXX.XXX-XX" value={v.cpfDiretor} onChange={(e) => set('cpfDiretor', mascaraCPF(e.target.value))} /></Field>
        <Field label="Responsável"><Input value={v.responsavel} onChange={(e) => set('responsavel', e.target.value)} /></Field>
        <Field label="CPF do responsável" error={erros.cpfResponsavel}><Input placeholder="XXX.XXX.XXX-XX" value={v.cpfResponsavel} onChange={(e) => set('cpfResponsavel', mascaraCPF(e.target.value))} /></Field>
        <Field label="E-mail" required error={erros.email}><Input type="email" value={v.email} onChange={(e) => set('email', e.target.value)} /></Field>
        <Field label="Telefone"><Input placeholder="(00) 00000-0000" value={v.telefone} onChange={(e) => set('telefone', mascaraTelefone(e.target.value))} /></Field>
        <Field label="Endereço"><Input value={v.endereco} onChange={(e) => set('endereco', e.target.value)} /></Field>
        <Field label="Cidade/Estado"><Input value={v.cidade} onChange={(e) => set('cidade', e.target.value)} /></Field>
        <Field label="Central de Compras"><Select value={v.centralId || ''} onChange={(e) => set('centralId', e.target.value)} placeholder="Selecione uma central">{centrais.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</Select></Field>
        <Field label="Fonte Pagadora" hint="Entidade responsável pelo pagamento de recursos à escola"><Select value={v.fontePagadoraId || ''} onChange={(e) => set('fontePagadoraId', e.target.value)} placeholder="Selecione uma fonte pagadora">{fontes.filter((f) => f.ativo || f.id === v.fontePagadoraId).map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}</Select></Field>
      </div>
      <h3 className="mb-2 mt-4 border-t border-gray-200 pt-3 text-sm font-bold text-navy-900">Dados do Contador / Escritório</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Contador"><Input value={v.contador} onChange={(e) => set('contador', e.target.value)} /></Field>
        <Field label="CRC do contador"><Input value={v.crcContador} onChange={(e) => set('crcContador', e.target.value)} /></Field>
        <Field label="CRC da organização"><Input value={v.crcOrganizacao} onChange={(e) => set('crcOrganizacao', e.target.value)} /></Field>
        <Field label="CNPJ da empresa do contador" error={erros.cnpjContador}><Input placeholder="XX.XXX.XXX/XXXX-XX" value={v.cnpjContador} onChange={(e) => set('cnpjContador', mascaraCNPJ(e.target.value))} /></Field>
      </div>
      <h3 className="mb-2 mt-4 border-t border-gray-200 pt-3 text-sm font-bold text-navy-900">Regras de Nota Fiscal</h3>
      <Field label="Nota fiscal sem contrato vigente ou com itens fora da ATA e do contrato" hint="Vale para a importação de XML e para o lançamento manual no Estoque" className="sm:max-w-md">
        <Select value={v.permitirNFSemContrato ? 'sim' : 'nao'} onChange={(e) => set('permitirNFSemContrato', e.target.value === 'sim')}><option value="nao">Não permitir</option><option value="sim">Permitir</option></Select>
      </Field>
      <div className="mt-4"><Checkbox label="Escola ativa" checked={v.ativo} onChange={(c) => set('ativo', c)} /></div>
    </Modal>
  );
}

// =====================================================================================
// Centrais de compras
// =====================================================================================
function AbaCentrais() {
  const { perfil, usuario, escola, pode } = useAuth();
  const toast = useToast();
  const confirmar = useConfirmar();
  const centrais = useDB((s) => s.centrais);
  const escolas = useDB((s) => s.escolas);
  const [form, setForm] = useState<{ central?: Central } | null>(null);
  const [ver, setVer] = useState<Central | null>(null);
  const lista = useMemo(() => (perfil?.escopo === 'global' ? centrais
    : centrais.filter((c) => c.id === usuario?.centralId || c.id === escola?.centralId)), [centrais, perfil, usuario, escola]);
  const podeCriar = !!perfil?.criarCentrais || perfil?.chave === 'administrador_master';
  async function excluir(c: Central) {
    const n = escolas.filter((e) => e.centralId === c.id).length + db.lista('usuarios').filter((u) => u.centralId === c.id).length;
    if (n) { toast('Central em uso', 'erro', `${n} escola(s)/usuário(s) vinculados a esta central.`); return; }
    if (!(await confirmar({ titulo: 'Excluir central', mensagem: <>Deseja excluir a central <b>{c.nome}</b>?</>, confirmar: 'Excluir' }))) return;
    db.remover('centrais', c.id);
    toast('Central excluída');
  }
  return (
    <Card title="Centrais de Compras" subtitle={`Gerencie as centrais de compras do sistema. Total: ${lista.length}`} actions={podeCriar && <Button icon={<Plus size={15} />} onClick={() => setForm({})}>Nova Central</Button>}>
      <DataTable dados={lista} vazio="Nenhuma central de compras vinculada ao seu perfil." colunas={[
        { chave: 'nome', titulo: 'Nome', ordenavel: true },
        { chave: 'cnpj', titulo: 'CNPJ', render: (c) => <span className="whitespace-nowrap">{c.cnpj}</span> },
        { chave: 'responsavel', titulo: 'Responsável' },
        { chave: 'endereco', titulo: 'Endereço' },
        { chave: 'cidade', titulo: 'Cidade' },
        { chave: 'escolas', titulo: 'Escolas', alinhar: 'center', render: (c) => escolas.filter((e) => e.centralId === c.id).length },
        { chave: 'acoes', titulo: 'Ações', alinhar: 'center', render: (c) => <Acoes onVer={() => setVer(c)} onEditar={pode('configuracoes', 'editar') && podeCriar ? () => setForm({ central: c }) : undefined} onExcluir={pode('configuracoes', 'excluir') && podeCriar ? () => excluir(c) : undefined} /> },
      ]} />
      {form && <FormCentral central={form.central} onFechar={() => setForm(null)} />}
      {ver && (
        <Modal aberto onFechar={() => setVer(null)} titulo="Detalhes da Central de Compras" icone={<Eye size={16} />} rodape={<Button variant="light" icon={<X size={14} />} onClick={() => setVer(null)}>Fechar</Button>}>
          <BlocoDetalhes titulo="Informações da Central">
            <Detalhe rotulo="Nome da Central">{ver.nome}</Detalhe><Detalhe rotulo="CNPJ">{ver.cnpj}</Detalhe>
            <Detalhe rotulo="Responsável">{ver.responsavel}</Detalhe><Detalhe rotulo="Cidade">{ver.cidade}</Detalhe>
            <Detalhe rotulo="Endereço" className="sm:col-span-2">{ver.endereco}</Detalhe>
            <Detalhe rotulo="Descrição" className="sm:col-span-2">{ver.descricao}</Detalhe>
          </BlocoDetalhes>
          <h3 className="mb-2 text-sm font-bold text-navy-900">Escolas vinculadas</h3>
          {escolas.filter((e) => e.centralId === ver.id).map((e) => <p key={e.id} className="flex items-center gap-2 border-b border-gray-100 py-1.5 text-sm"><Building2 size={14} className="text-gray-400" />{e.nome}<span className="text-xs text-gray-500">{e.cidade}</span></p>)}
          {!escolas.some((e) => e.centralId === ver.id) && <Vazio texto="Nenhuma escola vinculada" />}
        </Modal>
      )}
    </Card>
  );
}
function FormCentral({ central, onFechar }: { central?: Central; onFechar: () => void }) {
  const toast = useToast();
  const [v, setV] = useState({ nome: central?.nome || '', cnpj: central?.cnpj || '', responsavel: central?.responsavel || '', endereco: central?.endereco || '', cidade: central?.cidade || '', descricao: central?.descricao || '' });
  const [erros, setErros] = useState<Record<string, string>>({});
  function salvar() {
    const e: Record<string, string> = {};
    if (!v.nome.trim()) e.nome = 'Informe o nome da central';
    if (v.cnpj && !validaCNPJ(v.cnpj)) e.cnpj = 'CNPJ inválido';
    setErros(e);
    if (Object.keys(e).length) return;
    if (central) db.atualizar('centrais', central.id, { ...v, nome: v.nome.trim() });
    else db.inserir('centrais', { ...v, nome: v.nome.trim() });
    toast(central ? 'Central atualizada!' : 'Central cadastrada!');
    onFechar();
  }
  return (
    <Modal aberto onFechar={onFechar} titulo={central ? 'Editar Central de Compras' : 'Nova Central de Compras'} icone={<Building2 size={16} />} rodape={<RodapeForm onCancelar={onFechar} onSalvar={salvar} />}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field className="sm:col-span-2" label="Nome da Central" required error={erros.nome}><Input value={v.nome} onChange={(e) => setV({ ...v, nome: e.target.value })} /></Field>
        <Field label="CNPJ" error={erros.cnpj}><Input placeholder="XX.XXX.XXX/XXXX-XX" value={v.cnpj} onChange={(e) => setV({ ...v, cnpj: mascaraCNPJ(e.target.value) })} /></Field>
        <Field label="Responsável"><Input value={v.responsavel} onChange={(e) => setV({ ...v, responsavel: e.target.value })} /></Field>
        <Field label="Endereço"><Input value={v.endereco} onChange={(e) => setV({ ...v, endereco: e.target.value })} /></Field>
        <Field label="Cidade"><Input value={v.cidade} onChange={(e) => setV({ ...v, cidade: e.target.value })} /></Field>
        <Field className="sm:col-span-2" label="Descrição"><Textarea rows={2} value={v.descricao} onChange={(e) => setV({ ...v, descricao: e.target.value })} /></Field>
      </div>
    </Modal>
  );
}

// =====================================================================================
// Fontes pagadoras
// =====================================================================================
function AbaFontes() {
  const { pode } = useAuth();
  const toast = useToast();
  const confirmar = useConfirmar();
  const fontes = useDB((s) => s.fontesPagadoras);
  const contas = useDB((s) => s.contasContabeis);
  const [form, setForm] = useState<{ fonte?: FontePagadora } | null>(null);
  const [ver, setVer] = useState<FontePagadora | null>(null);
  const conta = (id?: string) => contas.find((c) => c.id === id);
  async function excluir(f: FontePagadora) {
    const n = db.lista('escolas').filter((e) => e.fontePagadoraId === f.id).length + db.lista('recursosReceber').filter((r) => r.fontePagadoraId === f.id).length;
    if (n) { toast('Fonte pagadora em uso', 'erro', `Vinculada a ${n} escola(s)/recurso(s). Inative-a em vez de excluir.`); return; }
    if (!(await confirmar({ titulo: 'Excluir fonte pagadora', mensagem: <>Deseja excluir <b>{f.nome}</b>?</>, confirmar: 'Excluir' }))) return;
    db.remover('fontesPagadoras', f.id);
    toast('Fonte pagadora excluída');
  }
  return (
    <Card title="Fontes Pagadoras" subtitle={`Entidades que repassam recursos às escolas. Total: ${fontes.length}`} actions={pode('configuracoes', 'cadastrar') && <Button icon={<Plus size={15} />} onClick={() => setForm({})}>Nova Fonte Pagadora</Button>}>
      <DataTable dados={fontes} vazio="Nenhuma fonte pagadora cadastrada." colunas={[
        { chave: 'nome', titulo: 'Nome', ordenavel: true },
        { chave: 'cnpj', titulo: 'CNPJ', render: (f) => <span className="whitespace-nowrap">{f.cnpj || '-'}</span> },
        { chave: 'descricao', titulo: 'Descrição', render: (f) => <span className="text-gray-600">{f.descricao}</span> },
        { chave: 'conta', titulo: 'Conta Contábil', render: (f) => (conta(f.contaContabilId) ? <span className="text-xs text-blue-700">{conta(f.contaContabilId)!.codigo} - {conta(f.contaContabilId)!.nome}</span> : <span className="text-xs text-gray-400">Padrão</span>) },
        { chave: 'ativo', titulo: 'Status', render: (f) => <Badge tone={f.ativo ? 'green' : 'red'}>{f.ativo ? 'Ativo' : 'Inativo'}</Badge> },
        { chave: 'acoes', titulo: 'Ações', alinhar: 'center', render: (f) => <Acoes onVer={() => setVer(f)} onEditar={pode('configuracoes', 'editar') ? () => setForm({ fonte: f }) : undefined} onExcluir={pode('configuracoes', 'excluir') ? () => excluir(f) : undefined} /> },
      ]} />
      {form && <FormFonte fonte={form.fonte} onFechar={() => setForm(null)} />}
      {ver && (
        <Modal aberto onFechar={() => setVer(null)} titulo="Detalhes da Fonte Pagadora" icone={<Eye size={16} />} rodape={<Button variant="light" onClick={() => setVer(null)}>Fechar</Button>}>
          <BlocoDetalhes titulo="Informações da Fonte Pagadora">
            <Detalhe rotulo="Nome">{ver.nome}</Detalhe><Detalhe rotulo="CNPJ">{ver.cnpj}</Detalhe>
            <Detalhe rotulo="Descrição" className="sm:col-span-2">{ver.descricao}</Detalhe>
            <Detalhe rotulo="Conta Contábil">{conta(ver.contaContabilId) ? `${conta(ver.contaContabilId)!.codigo} - ${conta(ver.contaContabilId)!.nome}` : 'Padrão (Recursos a Receber)'}</Detalhe>
            <Detalhe rotulo="Status"><Badge tone={ver.ativo ? 'green' : 'red'}>{ver.ativo ? 'Ativo' : 'Inativo'}</Badge></Detalhe>
            <Detalhe rotulo="Escolas atendidas" className="sm:col-span-2">{db.lista('escolas').filter((e) => e.fontePagadoraId === ver.id).map((e) => e.nome).join(', ') || 'Nenhuma'}</Detalhe>
          </BlocoDetalhes>
        </Modal>
      )}
    </Card>
  );
}
function FormFonte({ fonte, onFechar }: { fonte?: FontePagadora; onFechar: () => void }) {
  const toast = useToast();
  const contas = useDB((s) => s.contasContabeis);
  const [v, setV] = useState({ nome: fonte?.nome || '', cnpj: fonte?.cnpj || '', descricao: fonte?.descricao || '', ativo: fonte ? fonte.ativo : true, contaContabilId: fonte?.contaContabilId || '' });
  const [erros, setErros] = useState<Record<string, string>>({});
  const ativos = contas.filter((c) => c.tipo === 'Analítica' && c.ativo && c.classe === '1');
  function salvar() {
    const e: Record<string, string> = {};
    if (!v.nome.trim()) e.nome = 'Informe o nome';
    if (v.cnpj && !validaCNPJ(v.cnpj)) e.cnpj = 'CNPJ inválido';
    setErros(e);
    if (Object.keys(e).length) return;
    const dados = { ...v, nome: v.nome.trim(), contaContabilId: v.contaContabilId || undefined };
    if (fonte) db.atualizar('fontesPagadoras', fonte.id, dados); else db.inserir('fontesPagadoras', dados);
    toast(fonte ? 'Fonte pagadora atualizada!' : 'Fonte pagadora cadastrada!');
    onFechar();
  }
  return (
    <Modal aberto onFechar={onFechar} titulo={fonte ? 'Editar Fonte Pagadora' : 'Nova Fonte Pagadora'} icone={<Landmark size={16} />} rodape={<RodapeForm onCancelar={onFechar} onSalvar={salvar} />}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Nome" required error={erros.nome}><Input placeholder="Ex: Governo Federal" value={v.nome} onChange={(e) => setV({ ...v, nome: e.target.value })} /></Field>
        <Field label="CNPJ" error={erros.cnpj}><Input placeholder="XX.XXX.XXX/XXXX-XX" value={v.cnpj} onChange={(e) => setV({ ...v, cnpj: mascaraCNPJ(e.target.value) })} /></Field>
        <Field className="sm:col-span-2" label="Descrição"><Textarea rows={2} value={v.descricao} onChange={(e) => setV({ ...v, descricao: e.target.value })} /></Field>
        <Field className="sm:col-span-2" label="Conta Contábil (opcional)" hint={<span className="inline-flex items-center gap-1"><Info size={11} />Conta do ativo usada na provisão dos recursos a receber desta fonte</span>}>
          <Select value={v.contaContabilId} onChange={(e) => setV({ ...v, contaContabilId: e.target.value })} placeholder="Conta padrão (Recursos a Receber)">{ativos.map((c) => <option key={c.id} value={c.id}>{c.codigo} - {c.nome}</option>)}</Select>
        </Field>
        <Checkbox label="Ativa" checked={v.ativo} onChange={(c) => setV({ ...v, ativo: c })} />
      </div>
    </Modal>
  );
}
