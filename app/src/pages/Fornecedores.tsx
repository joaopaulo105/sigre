// Fornecedores: cadastro por escola, validação de CNPJ/CPF e vínculo com a conta contábil.
import { useMemo, useState } from 'react';
import { ArrowLeftRight, BookOpen, CircleCheck, Download, Eye, Info, Plus, Tag, Truck } from 'lucide-react';
import { useAuth } from '../context/auth';
import { useToast } from '../context/toast';
import { db, useDB } from '../lib/db';
import { contem, digitos, mascaraDoc, validaDoc } from '../lib/format';
import { exportarExcel } from '../lib/arquivos';
import type { Fornecedor } from '../lib/types';
import { Acoes, Badge, Button, Card, Field, Input, Select } from '../components/ui';
import { DataTable } from '../components/DataTable';
import { BlocoDetalhes, Detalhe, Modal, RodapeForm, useConfirmar } from '../components/Modal';

function usoFornecedor(id: string) {
  const s = db.estado;
  return s.contasPagar.filter((c) => c.fornecedorId === id).length + s.notasFiscais.filter((n) => n.fornecedorId === id).length
    + s.contratos.filter((c) => c.itens.some((i) => i.fornecedorId === id)).length;
}

export default function Fornecedores() {
  const { doEscopo, pode } = useAuth();
  const toast = useToast();
  const confirmar = useConfirmar();
  const fornecedores = useDB((s) => s.fornecedores);
  const escolas = useDB((s) => s.escolas);
  const contas = useDB((s) => s.contasContabeis);
  const [f, setF] = useState({ nome: '', doc: '', agric: '' });
  const [form, setForm] = useState<{ fornecedor?: Fornecedor } | null>(null);
  const [ver, setVer] = useState<Fornecedor | null>(null);
  const lista = useMemo(() => doEscopo(fornecedores).filter((x) => (contem(x.razaoSocial, f.nome) || contem(x.nomeFantasia, f.nome)) && digitos(x.cnpj).includes(digitos(f.doc)) && (!f.agric || x.agricFamiliar === f.agric))
    .sort((a, b) => a.razaoSocial.localeCompare(b.razaoSocial, 'pt-BR')), [fornecedores, f, doEscopo]);
  const nomeEscola = (id: string) => escolas.find((e) => e.id === id)?.nome || '-';
  const conta = (id?: string) => contas.find((c) => c.id === id);

  async function excluir(x: Fornecedor) {
    const uso = usoFornecedor(x.id);
    if (uso) { toast('Fornecedor em uso', 'erro', `Vinculado a ${uso} registro(s) (contas a pagar, notas fiscais ou contratos).`); return; }
    if (!(await confirmar({ titulo: 'Excluir fornecedor', mensagem: <>Deseja excluir o fornecedor <b>{x.razaoSocial}</b>?</>, confirmar: 'Excluir' }))) return;
    db.remover('fornecedores', x.id);
    toast('Fornecedor excluído');
  }
  function exportar() {
    exportarExcel('fornecedores', [{ nome: 'Fornecedores', linhas: lista.map((x) => ({
      'Razão Social': x.razaoSocial, 'Nome Fantasia': x.nomeFantasia, 'CNPJ/CPF': x.cnpj, IE: x.ie, IM: x.im, 'Agric. Familiar': x.agricFamiliar || 'Não informado',
      Escola: nomeEscola(x.escolaId), 'Conta Contábil': conta(x.contaContabilId) ? `${conta(x.contaContabilId)!.codigo} - ${conta(x.contaContabilId)!.nome}` : '',
    })) }]);
    toast(`${lista.length} fornecedor(es) exportado(s)`);
  }
  return (
    <div className="pt-1">
      <div className="mb-3 mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-gray-200 pt-4">
        <h2 className="text-[15px] font-bold text-navy-900">Fornecedores Cadastrados</h2>
        <div className="flex gap-2">
          <Button variant="success" icon={<Download size={15} />} onClick={exportar}>Exportar</Button>
          {pode('fornecedores', 'cadastrar') && <Button icon={<Plus size={15} />} onClick={() => setForm({})}>Novo Fornecedor</Button>}
        </div>
      </div>
      <div className="mb-4 flex flex-wrap items-end gap-2">
        <Field label="Nome/Razão Social" className="w-56"><Input placeholder="Buscar por nome..." value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} /></Field>
        <Field label="CNPJ/CPF" className="w-52"><Input placeholder="Buscar por CNPJ/CPF..." value={f.doc} onChange={(e) => setF({ ...f, doc: e.target.value })} /></Field>
        <Field label="Agric. Familiar" className="w-32"><Select value={f.agric} onChange={(e) => setF({ ...f, agric: e.target.value })}><option value="">Todos</option><option>SIM</option><option>NÃO</option></Select></Field>
      </div>
      <Card>
        <DataTable dados={lista} vazio={fornecedores.length ? 'Nenhum fornecedor encontrado.' : 'Nenhum fornecedor cadastrado. Clique em "Novo Fornecedor" para cadastrar um fornecedor para sua escola.'} colunas={[
          { chave: 'razaoSocial', titulo: 'Razão Social', ordenavel: true },
          { chave: 'nomeFantasia', titulo: 'Nome Fantasia', ordenavel: true, render: (x) => x.nomeFantasia || '-' },
          { chave: 'cnpj', titulo: 'CNPJ/CPF', render: (x) => <span className="whitespace-nowrap">{x.cnpj}</span> },
          { chave: 'ie', titulo: 'IE', render: (x) => x.ie || '' },
          { chave: 'im', titulo: 'IM', render: (x) => x.im || '' },
          { chave: 'agricFamiliar', titulo: 'Agric. Familiar', alinhar: 'center', render: (x) => (x.agricFamiliar ? <Badge tone={x.agricFamiliar === 'SIM' ? 'green' : 'gray'}>{x.agricFamiliar}</Badge> : <span className="text-xs text-gray-400">-</span>) },
          { chave: 'escola', titulo: 'Escola', render: (x) => nomeEscola(x.escolaId) },
          { chave: 'conta', titulo: 'Conta Contábil', render: (x) => (conta(x.contaContabilId) ? <span className="text-xs text-blue-700" title={conta(x.contaContabilId)!.nome}>{conta(x.contaContabilId)!.codigo}</span> : <span className="text-xs text-gray-400">Padrão</span>) },
          { chave: 'acoes', titulo: 'Ações', alinhar: 'center', render: (x) => <Acoes onVer={() => setVer(x)} onEditar={pode('fornecedores', 'editar') ? () => setForm({ fornecedor: x }) : undefined} onExcluir={pode('fornecedores', 'excluir') ? () => excluir(x) : undefined} /> },
        ]} />
      </Card>
      {form && <FormFornecedor fornecedor={form.fornecedor} onFechar={() => setForm(null)} />}
      {ver && (
        <Modal aberto onFechar={() => setVer(null)} titulo="Detalhes do Fornecedor" icone={<Eye size={16} />} rodape={<Button variant="light" onClick={() => setVer(null)}>Fechar</Button>}>
          <BlocoDetalhes titulo="Informações do Fornecedor">
            <Detalhe rotulo="Razão Social">{ver.razaoSocial}</Detalhe><Detalhe rotulo="Nome Fantasia">{ver.nomeFantasia}</Detalhe>
            <Detalhe rotulo="CNPJ/CPF">{ver.cnpj}</Detalhe><Detalhe rotulo="Inscrição Estadual (IE)">{ver.ie}</Detalhe>
            <Detalhe rotulo="Inscrição Municipal (IM)">{ver.im}</Detalhe><Detalhe rotulo="Agricultura Familiar">{ver.agricFamiliar || 'Não informado'}</Detalhe>
            <Detalhe rotulo="Escola">{nomeEscola(ver.escolaId)}</Detalhe><Detalhe rotulo="Conta Contábil">{conta(ver.contaContabilId)?.codigo || 'Padrão (2.1.1.1.0001)'}</Detalhe>
          </BlocoDetalhes>
          <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-navy-900"><BookOpen size={15} />Contas Contábeis Vinculadas</h3>
          <div className="rounded-md border border-blue-100 bg-blue-50/60 p-3">
            {conta(ver.contaContabilId) ? (() => { const c = conta(ver.contaContabilId)!; return (
              <>
                <p className="mb-2 flex items-center gap-1 text-xs text-blue-700"><Info size={12} />Este fornecedor está vinculado às seguintes contas contábeis analíticas:</p>
                <div className="rounded-md border border-gray-200 bg-painel p-3">
                  <p className="flex flex-wrap items-center gap-2 text-sm"><span className="rounded bg-navy-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-navy-900">{c.codigo}</span>{c.nome}<Badge tone="green">{c.tipo}</Badge></p>
                  <p className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] text-gray-500"><span className="inline-flex items-center gap-1"><Tag size={11} />Classe: {c.classe}</span><span className="inline-flex items-center gap-1"><ArrowLeftRight size={11} />Natureza: {c.natureza}</span>
                    <span className={c.ativo ? 'inline-flex items-center gap-1 text-ok' : 'text-danger'}><CircleCheck size={11} />{c.ativo ? 'Ativo' : 'Inativo'}</span></p>
                </div>
              </>); })() : <p className="text-xs text-blue-700">Sem conta específica: os lançamentos usam a conta padrão de Fornecedores Nacionais (2.1.1.1.0001).</p>}
          </div>
        </Modal>
      )}
    </div>
  );
}

function FormFornecedor({ fornecedor, onFechar }: { fornecedor?: Fornecedor; onFechar: () => void }) {
  const { escolaId, escolasIds } = useAuth();
  const toast = useToast();
  const escolas = useDB((s) => s.escolas);
  const contas = useDB((s) => s.contasContabeis);
  const [v, setV] = useState({
    escolaId: fornecedor?.escolaId || escolaId, razaoSocial: fornecedor?.razaoSocial || '', nomeFantasia: fornecedor?.nomeFantasia || '', cnpj: fornecedor?.cnpj || '',
    ie: fornecedor?.ie || '', im: fornecedor?.im || '', agricFamiliar: (fornecedor?.agricFamiliar || '') as Fornecedor['agricFamiliar'], contaContabilId: fornecedor?.contaContabilId || '',
  });
  const [erros, setErros] = useState<Record<string, string>>({});
  const minhas = escolas.filter((e) => escolasIds.includes(e.id));
  const passivo = contas.filter((c) => c.tipo === 'Analítica' && c.ativo && c.classe === '2');
  const docOk = digitos(v.cnpj).length >= 11 && validaDoc(v.cnpj);
  function salvar() {
    const e: Record<string, string> = {};
    if (!v.razaoSocial.trim()) e.razaoSocial = 'Informe a razão social';
    if (!digitos(v.cnpj)) e.cnpj = 'Informe o CNPJ ou CPF';
    else if (![11, 14].includes(digitos(v.cnpj).length)) e.cnpj = 'CNPJ deve ter 14 dígitos e CPF 11';
    else if (!validaDoc(v.cnpj)) e.cnpj = digitos(v.cnpj).length === 11 ? 'CPF inválido' : 'CNPJ inválido';
    else if (db.lista('fornecedores').some((x) => x.id !== fornecedor?.id && x.escolaId === v.escolaId && digitos(x.cnpj) === digitos(v.cnpj))) e.cnpj = 'Este CNPJ/CPF já está cadastrado nesta escola';
    setErros(e);
    if (Object.keys(e).length) return;
    const dados = { ...v, razaoSocial: v.razaoSocial.trim(), nomeFantasia: v.nomeFantasia.trim(), cnpj: mascaraDoc(v.cnpj), ie: v.ie.trim().toUpperCase() === 'ISENTO' ? 'ISENTO' : v.ie.trim(), im: v.im.trim(), contaContabilId: v.contaContabilId || undefined };
    if (fornecedor) db.atualizar('fornecedores', fornecedor.id, dados);
    else db.inserir('fornecedores', dados);
    toast(fornecedor ? 'Fornecedor atualizado com sucesso!' : 'Fornecedor cadastrado com sucesso!');
    onFechar();
  }
  return (
    <Modal aberto onFechar={onFechar} titulo={fornecedor ? 'Editar Fornecedor' : 'Novo Fornecedor'} icone={<Truck size={16} />} rodape={<RodapeForm onCancelar={onFechar} onSalvar={salvar} salvarTexto={fornecedor ? 'Salvar' : 'Cadastrar'} />}>
      <div className="mb-3 rounded-md border border-gray-200 bg-gray-50 px-3 py-2">
        <p className="text-[11px] text-gray-500">Escola Vinculada</p>
        {minhas.length > 1 && !fornecedor
          ? <Select className="mt-1" value={v.escolaId} onChange={(e) => setV({ ...v, escolaId: e.target.value })}>{minhas.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</Select>
          : <p className="text-sm font-medium text-gray-800">{escolas.find((x) => x.id === v.escolaId)?.nome}</p>}
        <p className="mt-0.5 flex items-center gap-1 text-[11px] text-gray-500"><Info size={11} />O mesmo fornecedor pode ser cadastrado em diferentes escolas</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Razão Social" required error={erros.razaoSocial}><Input placeholder="Razão social da empresa" value={v.razaoSocial} onChange={(e) => setV({ ...v, razaoSocial: e.target.value })} /></Field>
        <Field label={<>Nome Fantasia <span className="font-normal text-gray-400">(Opcional)</span></>}><Input placeholder="Nome fantasia da empresa (se houver)" value={v.nomeFantasia} onChange={(e) => setV({ ...v, nomeFantasia: e.target.value })} /></Field>
        <Field label="CNPJ/CPF" required error={erros.cnpj} hint={docOk ? <span className="inline-flex items-center gap-1 text-ok"><CircleCheck size={11} />{digitos(v.cnpj).length === 11 ? 'CPF válido' : 'CNPJ válido'}</span> : undefined}>
          <Input placeholder="XX.XXX.XXX/XXXX-XX ou XXX.XXX.XXX-XX" value={v.cnpj} onChange={(e) => setV({ ...v, cnpj: mascaraDoc(e.target.value) })} />
        </Field>
        <Field label={<>Inscrição Estadual (IE) <span className="font-normal text-gray-400">(Opcional)</span></>}><Input placeholder="Digite 'ISENTO' se não houver IE" value={v.ie} onChange={(e) => setV({ ...v, ie: e.target.value })} /></Field>
        <Field label={<>Inscrição Municipal (IM) <span className="font-normal text-gray-400">(Opcional)</span></>}><Input placeholder="Apenas se aplicável" value={v.im} onChange={(e) => setV({ ...v, im: e.target.value })} /></Field>
        <Field label={<>Agricultura Familiar <span className="font-normal text-gray-400">(Opcional)</span></>}>
          <Select value={v.agricFamiliar} onChange={(e) => setV({ ...v, agricFamiliar: e.target.value as Fornecedor['agricFamiliar'] })}><option value="">Não informado</option><option>SIM</option><option>NÃO</option></Select>
        </Field>
        <Field className="sm:col-span-2" label="Conta Contábil" hint="Conta do passivo usada nos lançamentos das contas a pagar deste fornecedor">
          <Select value={v.contaContabilId} onChange={(e) => setV({ ...v, contaContabilId: e.target.value })} placeholder="Selecione uma conta contábil">{passivo.map((c) => <option key={c.id} value={c.id}>{c.codigo} - {c.nome}</option>)}</Select>
        </Field>
      </div>
    </Modal>
  );
}
