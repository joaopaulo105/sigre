// Bancos, Contas Bancárias, Conciliação Bancária e Importação OFX.
import { useMemo, useState } from 'react';
import {
  ArrowLeftRight, CircleCheck, CircleX, CreditCard, Database, Download, Eye, FileText, History, Landmark, Link2, Pencil, Plus, Trash2,
  TriangleAlert, Unlink, WandSparkles,
} from 'lucide-react';
import { useAuth } from '../../context/auth';
import { useToast } from '../../context/toast';
import { db, useDB } from '../../lib/db';
import { brl, contem, dataBR, dentro, diasEntre, digitos, hoje, lerArquivoTexto, round2, soma } from '../../lib/format';
import {
  conciliacaoAutomatica, conciliar, criarTransacaoAvulsa, desfazerConciliacao, editarTransacao, excluirImportacaoOfx, excluirTransacao,
  importarOfx, nomeConta, nomeContaCompleto, registrarErroOfx, saldoConta, sugestaoOfx, transferirEntreContas, valorAssinado,
} from '../../lib/financeiro';
import { exportarCSV, lerOFX } from '../../lib/arquivos';
import type { ContaBancaria, OfxImportacao, OfxTransacao, Transacao } from '../../lib/types';
import { Acoes, Aviso, Badge, Button, Card, Field, Filtros, IconBtn, Input, MiniStat, Select, SubTabs, Textarea, Vazio, cx, tomStatus } from '../../components/ui';
import { DataTable } from '../../components/DataTable';
import { BlocoDetalhes, Detalhe, Modal, RodapeForm, useConfirmar } from '../../components/Modal';
import { FileDrop } from '../../components/FileDrop';

export const TIPOS_CONTA = ['Conta Movimento', 'Conta Aplicação', 'Conta Poupança'];
const corValor = (tipo: string) => (tipo === 'Crédito' ? 'text-positivo' : 'text-danger');

// =====================================================================================
// Bancos
// =====================================================================================
export function AbaBancos() {
  const { pode } = useAuth();
  const toast = useToast();
  const confirmar = useConfirmar();
  const bancos = useDB((s) => s.bancos);
  const contas = useDB((s) => s.contasBancarias);
  const [f, setF] = useState({ nome: '', codigo: '' });
  const [novo, setNovo] = useState(false);
  const lista = useMemo(() => bancos.filter((b) => contem(b.nome, f.nome) && b.codigo.includes(f.codigo.trim())).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')), [bancos, f]);
  async function excluir(id: string, nome: string) {
    const uso = contas.filter((c) => c.bancoId === id).length;
    if (uso) { toast('Banco em uso', 'erro', `${uso} conta(s) bancária(s) usam este banco.`); return; }
    if (!(await confirmar({ titulo: 'Excluir banco', mensagem: <>Deseja excluir o banco <b>{nome}</b>?</>, confirmar: 'Excluir' }))) return;
    db.remover('bancos', id);
    toast('Banco excluído com sucesso!');
  }
  return (
    <>
      <div className="mb-3 flex justify-end">{pode('financeiro', 'cadastrar') && <Button icon={<Plus size={15} />} onClick={() => setNovo(true)}>Novo Banco</Button>}</div>
      <Filtros>
        <Field label="Nome do Banco"><Input placeholder="Buscar por nome..." value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} /></Field>
        <Field label="Código"><Input placeholder="Buscar por código..." value={f.codigo} onChange={(e) => setF({ ...f, codigo: e.target.value })} /></Field>
      </Filtros>
      <Card>
        <DataTable dados={lista} porPagina={0} vazio="Nenhum banco encontrado" colunas={[
          { chave: 'nome', titulo: 'Nome do Banco', ordenavel: true },
          { chave: 'codigo', titulo: 'Código', ordenavel: true, largura: '120px', render: (b) => <span className="font-mono text-xs">{b.codigo}</span> },
          { chave: 'criadoEm', titulo: 'Data de Cadastro', largura: '160px', render: (b) => <span className="text-gray-500">{dataBR(b.criadoEm)}</span> },
          { chave: 'acoes', titulo: 'Ações', alinhar: 'center', largura: '90px', render: (b) => <Acoes onExcluir={pode('financeiro', 'excluir') ? () => excluir(b.id, b.nome) : undefined} /> },
        ]} />
      </Card>
      {novo && <NovoBanco onFechar={() => setNovo(false)} />}
    </>
  );
}
function NovoBanco({ onFechar }: { onFechar: () => void }) {
  const toast = useToast();
  const [v, setV] = useState({ nome: '', codigo: '' });
  const [erros, setErros] = useState<Record<string, string>>({});
  function salvar() {
    const e: Record<string, string> = {};
    const codigo = digitos(v.codigo).padStart(3, '0');
    if (!v.nome.trim()) e.nome = 'Informe o nome do banco';
    if (!digitos(v.codigo)) e.codigo = 'Informe o código do banco';
    else if (db.lista('bancos').some((b) => b.codigo === codigo)) e.codigo = 'Já existe um banco com este código';
    setErros(e);
    if (Object.keys(e).length) return;
    db.inserir('bancos', { nome: v.nome.trim(), codigo });
    toast('Banco cadastrado com sucesso!');
    onFechar();
  }
  return (
    <Modal aberto onFechar={onFechar} titulo="Novo Banco" icone={<Landmark size={16} />} tamanho="sm" rodape={<RodapeForm onCancelar={onFechar} onSalvar={salvar} />}>
      <div className="space-y-3">
        <Field label="Nome do Banco" required error={erros.nome}><Input value={v.nome} onChange={(e) => setV({ ...v, nome: e.target.value })} placeholder="Ex: Banco do Brasil S.A." autoFocus /></Field>
        <Field label="Código" required error={erros.codigo} hint="Código de compensação (3 dígitos)"><Input value={v.codigo} maxLength={3} onChange={(e) => setV({ ...v, codigo: digitos(e.target.value) })} placeholder="001" /></Field>
      </div>
    </Modal>
  );
}

// =====================================================================================
// Contas bancárias
// =====================================================================================
export function AbaContasBancarias() {
  const { doEscopo, pode } = useAuth();
  const toast = useToast();
  const confirmar = useConfirmar();
  const contas = useDB((s) => s.contasBancarias);
  const bancos = useDB((s) => s.bancos);
  const tiposRecurso = useDB((s) => s.tiposRecurso);
  const transacoes = useDB((s) => s.transacoes);
  const [f, setF] = useState({ banco: '', agencia: '', recurso: '' });
  const [form, setForm] = useState<{ conta?: ContaBancaria } | null>(null);
  const nomeBanco = (id: string) => bancos.find((b) => b.id === id)?.nome || '-';
  const lista = useMemo(() => doEscopo(contas).filter((c) => contem(nomeBanco(c.bancoId), f.banco) && c.agencia.includes(f.agencia.trim()) && (!f.recurso || c.tipoRecursoId === f.recurso)),
    [contas, f, bancos, doEscopo]); // eslint-disable-line react-hooks/exhaustive-deps
  async function excluir(c: ContaBancaria) {
    const n = transacoes.filter((t) => t.contaBancariaId === c.id).length;
    if (n) { toast('Conta com movimentação', 'erro', `Esta conta possui ${n} transação(ões) e não pode ser excluída.`); return; }
    if (!(await confirmar({ titulo: 'Excluir conta bancária', mensagem: <>Deseja excluir a conta <b>{nomeBanco(c.bancoId)} - {c.descricao || c.tipoConta}</b>?</>, confirmar: 'Excluir' }))) return;
    db.transacao(() => { db.remover('ofxImportacoes', (i) => i.contaBancariaId === c.id); db.remover('contasBancarias', c.id); });
    toast('Conta bancária excluída');
  }
  return (
    <>
      <div className="mb-3 flex justify-end">{pode('financeiro', 'cadastrar') && <Button icon={<Plus size={15} />} onClick={() => setForm({})}>Nova Conta</Button>}</div>
      <Filtros>
        <Field label="Banco"><Input placeholder="Buscar por banco..." value={f.banco} onChange={(e) => setF({ ...f, banco: e.target.value })} /></Field>
        <Field label="Agência"><Input placeholder="Buscar por agência..." value={f.agencia} onChange={(e) => setF({ ...f, agencia: e.target.value })} /></Field>
        <Field label="Tipo de Recurso"><Select value={f.recurso} onChange={(e) => setF({ ...f, recurso: e.target.value })} placeholder="Todos">{tiposRecurso.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}</Select></Field>
      </Filtros>
      <Card>
        <DataTable dados={lista} vazio="Nenhuma conta bancária encontrada" colunas={[
          { chave: 'banco', titulo: 'Banco', ordenavel: true, valor: (c) => nomeBanco(c.bancoId), render: (c) => nomeBanco(c.bancoId) },
          { chave: 'agencia', titulo: 'Agência' },
          { chave: 'conta', titulo: 'Conta' },
          { chave: 'tipoConta', titulo: 'Tipo da Conta', ordenavel: true },
          { chave: 'tr', titulo: 'Tipo de Recurso', render: (c) => tiposRecurso.find((t) => t.id === c.tipoRecursoId)?.nome || '-' },
          { chave: 'descricao', titulo: 'Descrição' },
          { chave: 'saldoInicial', titulo: 'Saldo Inicial', alinhar: 'right', ordenavel: true, valor: (c) => c.saldoInicial, render: (c) => <span className="text-positivo">{brl(c.saldoInicial)}</span> },
          { chave: 'atual', titulo: 'Saldo Atual', alinhar: 'right', render: (c) => { const s = saldoConta(c.id); return <b className={s < 0 ? 'text-danger' : 'text-navy-900'}>{brl(s)}</b>; } },
          { chave: 'acoes', titulo: 'Ações', alinhar: 'center', render: (c) => <Acoes onEditar={pode('financeiro', 'editar') ? () => setForm({ conta: c }) : undefined} onExcluir={pode('financeiro', 'excluir') ? () => excluir(c) : undefined} /> },
        ]} />
      </Card>
      {form && <FormContaBancaria conta={form.conta} onFechar={() => setForm(null)} />}
    </>
  );
}
function FormContaBancaria({ conta, onFechar }: { conta?: ContaBancaria; onFechar: () => void }) {
  const { escolaId } = useAuth();
  const toast = useToast();
  const bancos = useDB((s) => s.bancos);
  const tiposRecurso = useDB((s) => s.tiposRecurso);
  const contasContabeis = useDB((s) => s.contasContabeis);
  const [v, setV] = useState({
    bancoId: conta?.bancoId || '', agencia: conta?.agencia || '', conta: conta?.conta || '', tipoConta: conta?.tipoConta || 'Conta Movimento',
    tipoRecursoId: conta?.tipoRecursoId || '', descricao: conta?.descricao || '', saldoInicial: conta ? String(conta.saldoInicial) : '', dataSaldo: conta?.dataSaldo || hoje(),
    contaContabilId: conta?.contaContabilId || '',
  });
  const [erros, setErros] = useState<Record<string, string>>({});
  const set = (k: keyof typeof v, val: string) => setV((x) => ({ ...x, [k]: val }));
  const ordenados = useMemo(() => [...bancos].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')), [bancos]);
  const ativos = useMemo(() => contasContabeis.filter((c) => c.tipo === 'Analítica' && c.classe === '1' && c.codigo.startsWith('1.1.1') && c.ativo), [contasContabeis]);
  function salvar() {
    const e: Record<string, string> = {};
    if (!v.bancoId) e.bancoId = 'Selecione o banco';
    if (!v.agencia.trim()) e.agencia = 'Informe a agência';
    if (!v.conta.trim()) e.conta = 'Informe o número da conta';
    if (!v.tipoRecursoId) e.tipoRecursoId = 'Selecione o tipo do recurso';
    setErros(e);
    if (Object.keys(e).length) return;
    const dados = { ...v, agencia: v.agencia.trim(), conta: v.conta.trim(), descricao: v.descricao.trim(), saldoInicial: round2(+v.saldoInicial || 0), contaContabilId: v.contaContabilId || undefined };
    if (conta) db.atualizar('contasBancarias', conta.id, dados);
    else db.inserir('contasBancarias', { ...dados, escolaId });
    toast(conta ? 'Conta bancária atualizada!' : 'Conta bancária cadastrada!');
    onFechar();
  }
  return (
    <Modal aberto onFechar={onFechar} titulo={conta ? 'Editar Conta Bancária' : 'Nova Conta Bancária'} icone={<CreditCard size={16} />} rodape={<RodapeForm onCancelar={onFechar} onSalvar={salvar} />}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Banco" required error={erros.bancoId}><Select value={v.bancoId} onChange={(e) => set('bancoId', e.target.value)} placeholder="Selecione o banco">{ordenados.map((b) => <option key={b.id} value={b.id}>{b.nome} ({b.codigo})</option>)}</Select></Field>
        <Field label="Número da Agência" required error={erros.agencia}><Input value={v.agencia} onChange={(e) => set('agencia', e.target.value)} placeholder="0000" /></Field>
        <Field label="Número da Conta" required error={erros.conta}><Input value={v.conta} onChange={(e) => set('conta', e.target.value)} placeholder="00000-0" /></Field>
        <Field label="Tipo da Conta"><Select value={v.tipoConta} onChange={(e) => set('tipoConta', e.target.value)}>{TIPOS_CONTA.map((t) => <option key={t}>{t}</option>)}</Select></Field>
        <Field label="Tipo do Recurso" required error={erros.tipoRecursoId}><Select value={v.tipoRecursoId} onChange={(e) => set('tipoRecursoId', e.target.value)} placeholder="Selecione o tipo do recurso">{tiposRecurso.filter((t) => t.ativo || t.id === v.tipoRecursoId).map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}</Select></Field>
        <Field label="Descrição"><Input value={v.descricao} onChange={(e) => set('descricao', e.target.value)} placeholder="Ex: C/Movimento PDDE" /></Field>
        <Field label="Saldo Inicial"><Input type="number" step="0.01" value={v.saldoInicial} onChange={(e) => set('saldoInicial', e.target.value)} placeholder="R$ 0,00" /></Field>
        <Field label="Data do Saldo Inicial"><Input type="date" value={v.dataSaldo} onChange={(e) => set('dataSaldo', e.target.value)} /></Field>
        <Field className="sm:col-span-2" label="Conta Contábil (opcional)" hint="Conta usada nos lançamentos automáticos desta conta bancária. Se vazio, usa a conta padrão de Bancos.">
          <Select value={v.contaContabilId} onChange={(e) => set('contaContabilId', e.target.value)} placeholder="Conta padrão">{ativos.map((c) => <option key={c.id} value={c.id}>{c.codigo} - {c.nome}</option>)}</Select>
        </Field>
      </div>
    </Modal>
  );
}

// =====================================================================================
// Conciliação bancária
// =====================================================================================
type OfxLinha = OfxTransacao & { importacaoId: string; arquivo: string; saldo: number };
type TxLinha = Transacao & { saldo: number };
type Item = { origem: 'Sistema'; t: TxLinha } | { origem: 'OFX'; o: OfxLinha };

export function AbaConciliacao() {
  const { doEscopo, pode } = useAuth();
  const toast = useToast();
  const confirmar = useConfirmar();
  const contas = useDB((s) => s.contasBancarias);
  const transacoes = useDB((s) => s.transacoes);
  const importacoes = useDB((s) => s.ofxImportacoes);
  const tiposRecurso = useDB((s) => s.tiposRecurso);
  const tiposDespesa = useDB((s) => s.tiposDespesa);
  const vazioF = { conta: '', de: '', ate: '', status: '', tipoConta: '' };
  const [f, setF] = useState(vazioF);
  const [sub, setSub] = useState<'todas' | 'pendentes' | 'conciliadas'>('todas');
  const [transf, setTransf] = useState(false);
  const [conc, setConc] = useState<Item | null>(null);
  const [ver, setVer] = useState<Item | null>(null);
  const [editar, setEditar] = useState<Transacao | null>(null);

  const minhas = doEscopo(contas).filter((c) => !f.tipoConta || c.tipoConta === f.tipoConta);
  const conta = contas.find((c) => c.id === f.conta);

  const sistema: TxLinha[] = useMemo(() => {
    if (!conta) return [];
    let saldo = conta.saldoInicial;
    return transacoes.filter((t) => t.contaBancariaId === conta.id)
      .sort((a, b) => a.data.localeCompare(b.data) || (a.criadoEm || '').localeCompare(b.criadoEm || ''))
      .map((t) => { saldo = round2(saldo + valorAssinado(t)); return { ...t, saldo }; })
      .filter((t) => dentro(t.data, f.de, f.ate) && (!f.status || t.status === f.status))
      .reverse();
  }, [conta, transacoes, f]);
  const ofx: OfxLinha[] = useMemo(() => {
    if (!conta) return [];
    let saldo = 0;
    return importacoes.filter((i) => i.contaBancariaId === conta.id)
      .flatMap((i) => i.transacoes.map((t) => ({ ...t, importacaoId: i.id, arquivo: i.arquivo, saldo: 0 })))
      .sort((a, b) => a.data.localeCompare(b.data))
      .map((t) => { saldo = round2(saldo + valorAssinado(t)); return { ...t, saldo }; })
      .filter((t) => dentro(t.data, f.de, f.ate) && (!f.status || t.status === f.status))
      .reverse();
  }, [conta, importacoes, f]);

  const resumo = useMemo(() => {
    if (!conta) return null;
    const antes = transacoes.filter((t) => t.contaBancariaId === conta.id && f.de && t.data < f.de);
    const inicial = round2(conta.saldoInicial + soma(antes, valorAssinado));
    const creditos = soma(sistema.filter((t) => t.tipo === 'Crédito'), (t) => t.valor);
    const debitos = soma(sistema.filter((t) => t.tipo === 'Débito'), (t) => t.valor);
    const final = round2(inicial + creditos - debitos);
    const saldoOfx = soma(ofx, valorAssinado);
    const pend = sistema.filter((t) => t.status === 'Pendente').length + ofx.filter((o) => o.status === 'Pendente').length;
    const conciliados = sistema.filter((t) => t.status === 'Conciliado').length;
    return { inicial, creditos, debitos, final, saldoOfx, diferenca: round2(final - saldoOfx), pend, conciliados, pct: sistema.length ? Math.round((conciliados / sistema.length) * 100) : 0 };
  }, [conta, transacoes, sistema, ofx, f.de]);

  const itens = (st: 'Pendente' | 'Conciliado'): Item[] => [
    ...sistema.filter((t) => t.status === st).map((t) => ({ origem: 'Sistema' as const, t })),
    ...ofx.filter((o) => o.status === st).map((o) => ({ origem: 'OFX' as const, o })),
  ].sort((a, b) => (b.origem === 'Sistema' ? b.t.data : b.o.data).localeCompare(a.origem === 'Sistema' ? a.t.data : a.o.data));
  const pendentes = useMemo(() => itens('Pendente'), [sistema, ofx]); // eslint-disable-line react-hooks/exhaustive-deps
  const conciliadas = useMemo(() => itens('Conciliado'), [sistema, ofx]); // eslint-disable-line react-hooks/exhaustive-deps

  const nomeTR = (id?: string) => tiposRecurso.find((t) => t.id === id)?.nome;
  const nomeTD = (id?: string) => tiposDespesa.find((t) => t.id === id)?.nome;

  function exportar() {
    if (!conta) return;
    const linhas = [
      ...sistema.map((t) => ({ Origem: 'Sistema', Data: dataBR(t.data), Descrição: t.descricao, Valor: (t.tipo === 'Débito' ? -t.valor : t.valor).toFixed(2).replace('.', ','), Saldo: t.saldo.toFixed(2).replace('.', ','), Tipo: t.tipo, 'Tipo de Recurso': nomeTR(t.tipoRecursoId) || '', 'Tipo de Despesa': nomeTD(t.tipoDespesaId) || '', 'Fornecedor/Cliente': t.pessoa, Status: t.status, FITID: '' })),
      ...ofx.map((o) => ({ Origem: 'OFX', Data: dataBR(o.data), Descrição: o.descricao, Valor: (o.tipo === 'Débito' ? -o.valor : o.valor).toFixed(2).replace('.', ','), Saldo: o.saldo.toFixed(2).replace('.', ','), Tipo: o.tipo, 'Tipo de Recurso': '', 'Tipo de Despesa': '', 'Fornecedor/Cliente': '', Status: o.status, FITID: o.fitid })),
    ];
    if (!linhas.length) { toast('Nada para exportar', 'erro', 'Nenhuma transação no filtro atual.'); return; }
    exportarCSV(`Transacoes_${(conta.descricao || conta.tipoConta).replace(/[^\w]+/g, '_')}_${f.status || 'todos'}`, linhas);
    toast('CSV exportado com sucesso!', 'sucesso', `${linhas.length} transação(ões) incluída(s)`);
  }
  function automatica() {
    if (!conta) return;
    const n = conciliacaoAutomatica(conta.id);
    toast(n ? `${n} transação(ões) conciliada(s) automaticamente` : 'Nenhum par encontrado', n ? 'sucesso' : 'info', n ? undefined : 'Critério: mesmo valor e tipo, até 5 dias de diferença.');
  }
  async function excluir(t: Transacao) {
    const msg = t.origem.tipo === 'pagamento' ? 'Este débito veio de um pagamento em Contas a Pagar. O pagamento será excluído e a conta voltará a ficar pendente.'
      : t.origem.tipo === 'recebimento' ? 'Este crédito veio de um recebimento em Recursos a Receber. O recebimento será excluído e o recurso voltará a ficar pendente.'
        : t.origem.tipo === 'transferencia' ? 'As duas pontas da transferência (origem e destino) serão excluídas.' : 'A transação e o lançamento contábil serão excluídos.';
    if (!(await confirmar({ titulo: 'Excluir transação', mensagem: <><p className="mb-2">Excluir <b>{t.descricao}</b> ({brl(t.valor)})?</p><p className="text-xs text-gray-500">{msg}</p></>, confirmar: 'Excluir' }))) return;
    excluirTransacao(t);
    toast('Transação excluída');
  }
  function desfazer(t: Transacao) { desfazerConciliacao(t.id); toast('Conciliação desfeita', 'info'); }

  const acoesSistema = (t: TxLinha) => (
    <div className="flex items-center justify-center gap-1.5">
      {t.status === 'Pendente'
        ? <IconBtn tone="blue" title="Conciliar" onClick={() => setConc({ origem: 'Sistema', t })}><Link2 size={13} /></IconBtn>
        : <IconBtn tone="gray" title="Desfazer conciliação" onClick={() => desfazer(t)}><Unlink size={13} /></IconBtn>}
      {pode('financeiro', 'editar') && <IconBtn tone="edit" title="Editar" onClick={() => setEditar(t)}><Pencil size={13} /></IconBtn>}
      <IconBtn tone="pay" title="Visualizar" onClick={() => setVer({ origem: 'Sistema', t })}><Eye size={13} /></IconBtn>
      {pode('financeiro', 'excluir') && <IconBtn tone="delete" title="Excluir" onClick={() => excluir(t)}><Trash2 size={13} /></IconBtn>}
    </div>
  );
  const acoesOfx = (o: OfxLinha) => (
    <div className="flex items-center justify-center gap-1.5">
      {o.status === 'Pendente'
        ? <IconBtn tone="blue" title="Conciliar" onClick={() => setConc({ origem: 'OFX', o })}><Link2 size={13} /></IconBtn>
        : <IconBtn tone="gray" title="Desfazer conciliação" onClick={() => o.transacaoId && desfazer(db.achar('transacoes', o.transacaoId)!)}><Unlink size={13} /></IconBtn>}
      <IconBtn tone="pay" title="Visualizar" onClick={() => setVer({ origem: 'OFX', o })}><Eye size={13} /></IconBtn>
    </div>
  );

  return (
    <Card>
      <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Field label="Conta Bancária"><Select value={f.conta} onChange={(e) => setF({ ...f, conta: e.target.value })} placeholder="Selecione uma conta bancária">{minhas.map((c) => <option key={c.id} value={c.id}>{nomeConta(c.id)}{c.descricao ? ` (${c.descricao})` : ''}</option>)}</Select></Field>
        <Field label="Data Inicial"><Input type="date" value={f.de} onChange={(e) => setF({ ...f, de: e.target.value })} /></Field>
        <Field label="Data Final"><Input type="date" value={f.ate} onChange={(e) => setF({ ...f, ate: e.target.value })} /></Field>
        <Field label="Status"><Select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}><option value="">Todos</option><option>Pendente</option><option>Conciliado</option></Select></Field>
        <Field label="Tipo de Conta"><Select value={f.tipoConta} onChange={(e) => setF({ ...f, tipoConta: e.target.value, conta: '' })}><option value="">Todos</option>{TIPOS_CONTA.map((t) => <option key={t}>{t}</option>)}</Select></Field>
        <div className="flex flex-col justify-end gap-2">
          <Button variant="outline" icon={<CircleX size={14} />} onClick={() => setF(vazioF)}>Limpar</Button>
          <Button variant="success" icon={<Download size={15} />} disabled={!conta} onClick={exportar}>Exportar</Button>
        </div>
      </div>

      {!conta || !resumo ? (
        <>
          <Aviso className="mt-4" tipo="info">Selecione uma conta bancária para acessar as funcionalidades de transferência, relatórios e exportação.</Aviso>
          <Vazio texto="Selecione uma Conta Bancária" sub="Para visualizar as transações e realizar a conciliação, escolha uma conta bancária acima." icon={<Landmark size={30} strokeWidth={1.4} />} />
        </>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <MiniStat cor="gray" rotulo="Saldo Inicial" valor={brl(resumo.inicial)} />
            <MiniStat cor="blue" rotulo="Total Créditos" valor={brl(resumo.creditos)} />
            <MiniStat cor="red" rotulo="Total Débitos" valor={brl(resumo.debitos)} />
            <MiniStat cor="white" rotulo="Saldo Final" valor={brl(resumo.final)} />
            <MiniStat cor="gray" rotulo="Saldo OFX" valor={brl(resumo.saldoOfx)} />
            <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2.5 text-center"><p className="text-[11px] text-gray-700">Diferença</p><p className={cx('mt-0.5 text-sm font-bold', Math.abs(resumo.diferenca) < 0.005 ? 'text-ok' : 'text-danger')}>{brl(resumo.diferenca)}</p></div>
            <MiniStat cor="gray" rotulo="Sistema" valor={sistema.length} />
            <MiniStat cor="gray" rotulo="OFX" valor={ofx.length} />
            <MiniStat cor="yellow" rotulo="Pendentes" valor={resumo.pend} />
            <MiniStat cor="green" rotulo="Conciliados" valor={resumo.conciliados} />
            <MiniStat cor="orange" rotulo="Diferenças" valor={Math.abs(sistema.length - ofx.length)} />
            <MiniStat cor="gray" rotulo="Conciliado" valor={`${resumo.pct}%`} />
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-end gap-2 rounded-lg border border-gray-200 bg-gray-50/60 px-4 py-3">
            <Button variant="blue" icon={<WandSparkles size={14} />} onClick={automatica} disabled={!resumo.pend}>Conciliação Automática</Button>
            {pode('financeiro', 'cadastrar') && <Button variant="orange" icon={<ArrowLeftRight size={14} />} onClick={() => setTransf(true)}>Transferência entre Bancos</Button>}
          </div>

          <div className="mt-4">
            <SubTabs ativa={sub} onChange={setSub} abas={[
              { id: 'todas', label: 'Todas as Transações', count: sistema.length + ofx.length },
              { id: 'pendentes', label: 'Pendentes', count: pendentes.length },
              { id: 'conciliadas', label: 'Conciliadas', count: conciliadas.length },
            ]} />
            {sub === 'todas' && (
              <div className="space-y-5">
                <div className="rounded-lg border border-gray-200 p-4">
                  <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-navy-900"><Database size={15} className="text-blue-600" />Transações do Sistema <span className="text-xs font-normal text-gray-500">({sistema.length} transações)</span></h3>
                  <DataTable dados={sistema} cabecalhoMaiusculo compacta vazio="Nenhuma transação encontrada" colunas={[
                    { chave: 'data', titulo: 'Data', ordenavel: true, render: (t) => dataBR(t.data) },
                    { chave: 'descricao', titulo: 'Descrição', ordenavel: true },
                    { chave: 'valor', titulo: 'Valor', alinhar: 'right', ordenavel: true, valor: (t) => t.valor, render: (t) => <span className={corValor(t.tipo)}>{brl(t.valor)}</span> },
                    { chave: 'saldo', titulo: 'Saldo', alinhar: 'right', render: (t) => <b>{brl(t.saldo)}</b> },
                    { chave: 'tipo', titulo: 'Tipo', alinhar: 'center', render: (t) => <Badge tone={tomStatus(t.tipo)}>{t.tipo}</Badge> },
                    { chave: 'tr', titulo: 'Tipo de Recurso', render: (t) => (nomeTR(t.tipoRecursoId) ? <Badge tone="blue">{nomeTR(t.tipoRecursoId)}</Badge> : '-') },
                    { chave: 'td', titulo: 'Tipo de Despesa', render: (t) => (nomeTD(t.tipoDespesaId) ? <Badge tone="red">{nomeTD(t.tipoDespesaId)}</Badge> : '-') },
                    { chave: 'pessoa', titulo: 'Fornecedor/Cliente' },
                    { chave: 'status', titulo: 'Status', alinhar: 'center', render: (t) => <Badge tone={tomStatus(t.status)}>{t.status}</Badge> },
                    { chave: 'acoes', titulo: 'Ações', alinhar: 'center', render: acoesSistema },
                  ]} />
                </div>
                <div className="rounded-lg border border-gray-200 p-4">
                  <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-navy-900"><FileText size={15} className="text-orange-500" />Transações OFX Importadas <span className="text-xs font-normal text-gray-500">({ofx.length} transações)</span></h3>
                  <DataTable dados={ofx} cabecalhoMaiusculo compacta vazio="Nenhuma transação OFX importada para esta conta" colunas={[
                    { chave: 'data', titulo: 'Data', ordenavel: true, render: (o) => dataBR(o.data) },
                    { chave: 'descricao', titulo: 'Descrição', ordenavel: true },
                    { chave: 'valor', titulo: 'Valor', alinhar: 'right', ordenavel: true, valor: (o) => o.valor, render: (o) => <span className={corValor(o.tipo)}>{brl(o.valor)}</span> },
                    { chave: 'saldo', titulo: 'Saldo OFX', alinhar: 'right', render: (o) => <b>{brl(o.saldo)}</b> },
                    { chave: 'tipo', titulo: 'Tipo', alinhar: 'center', render: (o) => <Badge tone={tomStatus(o.tipo)}>{o.tipo}</Badge> },
                    { chave: 'status', titulo: 'Status', alinhar: 'center', render: (o) => <Badge tone={tomStatus(o.status)}>{o.status}</Badge> },
                    { chave: 'acoes', titulo: 'Ações', alinhar: 'center', render: acoesOfx },
                  ]} />
                </div>
              </div>
            )}
            {sub !== 'todas' && (
              <div className={cx('rounded-lg border p-4', sub === 'pendentes' ? 'border-yellow-200 bg-yellow-50/60' : 'border-green-200 bg-green-50/50')}>
                <h3 className={cx('flex items-center gap-2 text-sm font-bold', sub === 'pendentes' ? 'text-yellow-800' : 'text-green-800')}>
                  {sub === 'pendentes' ? <TriangleAlert size={16} /> : <CircleCheck size={16} />}
                  {sub === 'pendentes' ? 'Transações Pendentes de Conciliação' : 'Transações Conciliadas'}
                </h3>
                <p className={cx('mb-3 mt-1 text-xs', sub === 'pendentes' ? 'text-yellow-800' : 'text-green-800')}>
                  {sub === 'pendentes' ? 'Estas transações precisam ser conciliadas manualmente ou automaticamente.' : 'Estas transações foram conciliadas com sucesso entre o sistema e os extratos bancários.'}
                </p>
                <div className="rounded-md bg-painel">
                  <DataTable<Item & { id: string }> dados={(sub === 'pendentes' ? pendentes : conciliadas).map((i) => ({ ...i, id: i.origem === 'Sistema' ? i.t.id : i.o.id }))}
                    cabecalhoMaiusculo compacta vazio={sub === 'pendentes' ? 'Nenhuma transação pendente' : 'Nenhuma transação conciliada'} colunas={[
                      { chave: 'origem', titulo: 'Origem', render: (i) => <Badge tone={i.origem === 'Sistema' ? 'blue' : 'orange'}>{i.origem}</Badge> },
                      { chave: 'data', titulo: 'Data', render: (i) => dataBR(i.origem === 'Sistema' ? i.t.data : i.o.data) },
                      { chave: 'descricao', titulo: 'Descrição', render: (i) => (i.origem === 'Sistema' ? i.t.descricao : i.o.descricao) },
                      ...(sub === 'conciliadas' ? [{ chave: 'par', titulo: 'Conciliado com', render: (i: Item) => <ParConciliado item={i} /> }] : []),
                      { chave: 'valor', titulo: 'Valor', alinhar: 'right', render: (i) => { const x = i.origem === 'Sistema' ? i.t : i.o; return <span className={corValor(x.tipo)}>{brl(x.valor)}</span>; } },
                      { chave: 'tipo', titulo: 'Tipo', alinhar: 'center', render: (i) => { const x = i.origem === 'Sistema' ? i.t : i.o; return <Badge tone={tomStatus(x.tipo)}>{x.tipo}</Badge>; } },
                      { chave: 'acoes', titulo: 'Ações', alinhar: 'center', render: (i) => (
                        <div className="flex items-center justify-center gap-1.5">
                          {sub === 'pendentes'
                            ? <IconBtn tone="blue" title="Conciliar" onClick={() => setConc(i)}><Link2 size={13} /></IconBtn>
                            : <IconBtn tone="gray" title="Desfazer conciliação" onClick={() => { const id = i.origem === 'Sistema' ? i.t.id : i.o.transacaoId; if (id) desfazer(db.achar('transacoes', id)!); }}><Unlink size={13} /></IconBtn>}
                          <IconBtn tone="pay" title="Visualizar" onClick={() => setVer(i)}><Eye size={13} /></IconBtn>
                        </div>) },
                    ]} />
                </div>
              </div>
            )}
          </div>
        </>
      )}
      {transf && conta && <TransferenciaModal origemPadrao={conta.id} onFechar={() => setTransf(false)} />}
      {conc && conta && <ConciliarModal item={conc} conta={conta} onFechar={() => setConc(null)} />}
      {ver && <VerItemModal item={ver} onFechar={() => setVer(null)} />}
      {editar && <EditarTransacaoModal t={editar} onFechar={() => setEditar(null)} />}
    </Card>
  );
}

function ParConciliado({ item }: { item: Item }) {
  if (item.origem === 'Sistema') {
    if (!item.t.ofxId) return <span className="text-xs text-gray-500">Conciliação manual (sem extrato)</span>;
    const o = db.lista('ofxImportacoes').flatMap((i) => i.transacoes).find((x) => x.id === item.t.ofxId);
    return <span className="text-xs text-gray-600">OFX: {o ? `${dataBR(o.data)} • ${o.descricao}` : '-'}</span>;
  }
  const t = db.achar('transacoes', item.o.transacaoId);
  return <span className="text-xs text-gray-600">Sistema: {t ? `${dataBR(t.data)} • ${t.descricao}` : '-'}</span>;
}

export function TransferenciaModal({ origemPadrao, onFechar }: { origemPadrao?: string; onFechar: () => void }) {
  const { doEscopo, escolaId } = useAuth();
  const toast = useToast();
  const contas = useDB((s) => s.contasBancarias);
  const [v, setV] = useState({ origem: origemPadrao || '', destino: '', valor: '', data: hoje(), obs: '' });
  const [erros, setErros] = useState<Record<string, string>>({});
  const minhas = doEscopo(contas);
  const saldoOrigem = v.origem ? saldoConta(v.origem, v.data) : 0;
  function salvar() {
    const e: Record<string, string> = {};
    if (!v.origem) e.origem = 'Selecione a conta de origem';
    if (!v.destino) e.destino = 'Selecione a conta de destino';
    else if (v.destino === v.origem) e.destino = 'A conta de destino deve ser diferente da origem';
    if (!(+v.valor > 0)) e.valor = 'Informe o valor';
    else if (v.origem && +v.valor > saldoOrigem + 0.001) e.valor = `Saldo insuficiente na conta de origem em ${dataBR(v.data)} (${brl(saldoOrigem)})`;
    if (!v.data) e.data = 'Informe a data';
    setErros(e);
    if (Object.keys(e).length) return;
    const escola = contas.find((c) => c.id === v.origem)?.escolaId || escolaId;
    transferirEntreContas(escola, v.origem, v.destino, round2(+v.valor), v.data, v.obs.trim());
    toast('Transferência realizada com sucesso!', 'sucesso', `${brl(+v.valor)} de ${nomeConta(v.origem)} para ${nomeConta(v.destino)}`);
    onFechar();
  }
  return (
    <Modal aberto onFechar={onFechar} titulo="Transferência entre Bancos" icone={<ArrowLeftRight size={16} />} rodape={<RodapeForm onCancelar={onFechar} onSalvar={salvar} salvarTexto="Realizar Transferência" />}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Conta de Origem" required error={erros.origem} hint={v.origem ? `Saldo em ${dataBR(v.data)}: ${brl(saldoOrigem)}` : undefined}>
          <Select value={v.origem} onChange={(e) => setV({ ...v, origem: e.target.value })} placeholder="Selecione a conta de origem">{minhas.map((c) => <option key={c.id} value={c.id}>{nomeConta(c.id)}</option>)}</Select>
        </Field>
        <Field label="Conta de Destino" required error={erros.destino}>
          <Select value={v.destino} onChange={(e) => setV({ ...v, destino: e.target.value })} placeholder="Selecione a conta de destino">{minhas.filter((c) => c.id !== v.origem).map((c) => <option key={c.id} value={c.id}>{nomeConta(c.id)}</option>)}</Select>
        </Field>
        <Field label="Valor" required error={erros.valor}><Input type="number" min="0" step="0.01" placeholder="0.00" value={v.valor} onChange={(e) => setV({ ...v, valor: e.target.value })} /></Field>
        <Field label="Data da Transferência" required error={erros.data}><Input type="date" value={v.data} onChange={(e) => setV({ ...v, data: e.target.value })} /></Field>
        <Field className="sm:col-span-2" label="Observação"><Textarea placeholder="Descrição da transferência..." value={v.obs} onChange={(e) => setV({ ...v, obs: e.target.value })} /></Field>
      </div>
    </Modal>
  );
}

function ConciliarModal({ item, conta, onFechar }: { item: Item; conta: ContaBancaria; onFechar: () => void }) {
  const toast = useToast();
  const transacoes = useDB((s) => s.transacoes);
  const importacoes = useDB((s) => s.ofxImportacoes);
  const tiposDespesa = useDB((s) => s.tiposDespesa);
  const tiposRecurso = useDB((s) => s.tiposRecurso);
  const base = item.origem === 'Sistema' ? item.t : item.o;
  const proximidade = (x: { valor: number; data: string }) => Math.abs(x.valor - base.valor) * 1000 + Math.abs(diasEntre(x.data, base.data));
  const candidatos = useMemo(() => (item.origem === 'Sistema'
    ? importacoes.filter((i) => i.contaBancariaId === conta.id).flatMap((i) => i.transacoes).filter((o) => o.status === 'Pendente' && o.tipo === base.tipo)
    : transacoes.filter((t) => t.contaBancariaId === conta.id && t.status === 'Pendente' && t.tipo === base.tipo)
  ).map((x) => ({ id: x.id, data: x.data, descricao: x.descricao, valor: x.valor })).sort((a, b) => proximidade(a) - proximidade(b)), [item, transacoes, importacoes]); // eslint-disable-line react-hooks/exhaustive-deps
  const sugerido = item.origem === 'Sistema' ? sugestaoOfx(item.t)?.id : candidatos.find((c) => Math.abs(c.valor - base.valor) < 0.005 && Math.abs(diasEntre(c.data, base.data)) <= 5)?.id;
  const [sel, setSel] = useState<string>(sugerido || '');
  const [criar, setCriar] = useState(false);
  const [despesa, setDespesa] = useState('');
  const [recurso, setRecurso] = useState(conta.tipoRecursoId || '');

  function confirmar() {
    if (item.origem === 'Sistema') {
      if (!sel) return;
      conciliar(item.t.id, sel);
    } else if (criar) {
      criarTransacaoAvulsa(conta.escolaId, conta.id, { data: item.o.data, descricao: item.o.descricao, valor: item.o.valor, tipo: item.o.tipo, tipoDespesaId: despesa || undefined, tipoRecursoId: recurso || undefined }, item.o.id);
      toast('Transação criada e conciliada!', 'sucesso', 'Lançamento contábil gerado automaticamente');
      onFechar();
      return;
    } else {
      if (!sel) return;
      conciliar(sel, item.o.id);
    }
    toast('Transação conciliada com sucesso!');
    onFechar();
  }
  function semExtrato() {
    if (item.origem !== 'Sistema') return;
    conciliar(item.t.id);
    toast('Transação conciliada manualmente', 'sucesso', 'Marcada como conferida sem extrato vinculado');
    onFechar();
  }
  return (
    <Modal aberto onFechar={onFechar} titulo="Conciliar Transação" icone={<Link2 size={16} />} tamanho="lg"
      rodape={<RodapeForm onCancelar={onFechar} onSalvar={confirmar} salvarTexto={criar ? 'Criar e Conciliar' : 'Conciliar'} desabilitado={!criar && !sel}
        extra={item.origem === 'Sistema' && <Button variant="outline" className="mr-auto" onClick={semExtrato}>Conciliar sem extrato</Button>} />}>
      <BlocoDetalhes titulo={item.origem === 'Sistema' ? 'Transação do Sistema' : 'Transação do Extrato (OFX)'} cols={4}>
        <Detalhe rotulo="Data">{dataBR(base.data)}</Detalhe>
        <Detalhe rotulo="Descrição">{base.descricao}</Detalhe>
        <Detalhe rotulo="Valor"><span className={corValor(base.tipo)}>{brl(base.valor)}</span></Detalhe>
        <Detalhe rotulo="Tipo"><Badge tone={tomStatus(base.tipo)}>{base.tipo}</Badge></Detalhe>
      </BlocoDetalhes>
      {!criar && (
        <>
          <h3 className="mb-2 text-sm font-bold text-navy-900">{item.origem === 'Sistema' ? 'Selecione a transação correspondente no extrato' : 'Selecione a transação correspondente no sistema'}</h3>
          <div className="max-h-72 overflow-y-auto rounded-md border border-gray-200">
            {candidatos.map((c) => (
              <label key={c.id} className={cx('flex cursor-pointer items-center gap-3 border-b border-gray-100 px-3 py-2 text-sm last:border-0 hover:bg-gray-50', sel === c.id && 'bg-blue-50')}>
                <input type="radio" name="par" className="accent-agua" checked={sel === c.id} onChange={() => setSel(c.id)} />
                <span className="w-24 shrink-0 text-gray-600">{dataBR(c.data)}</span>
                <span className="flex-1 truncate">{c.descricao}</span>
                {c.id === sugerido && <Badge tone="green" icon={<WandSparkles size={11} />}>Sugerido</Badge>}
                <span className={cx('w-28 shrink-0 text-right font-semibold', corValor(base.tipo))}>{brl(c.valor)}</span>
              </label>
            ))}
            {!candidatos.length && <Vazio texto={`Nenhuma transação ${item.origem === 'Sistema' ? 'do extrato' : 'do sistema'} pendente do mesmo tipo nesta conta`} />}
          </div>
          {sel && Math.abs((candidatos.find((c) => c.id === sel)?.valor || 0) - base.valor) >= 0.005 && <Aviso className="mt-2" tipo="warn">Os valores são diferentes. Confira antes de conciliar.</Aviso>}
        </>
      )}
      {item.origem === 'OFX' && (
        <div className="mt-4 rounded-md border border-orange-200 bg-orange-50/60 p-3">
          <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-orange-800">
            <input type="checkbox" className="accent-agua" checked={criar} onChange={(e) => setCriar(e.target.checked)} />
            Não existe no sistema? Criar a transação a partir do extrato
          </label>
          <p className="mt-1 text-[11px] text-orange-700">Use para tarifas bancárias, rendimentos de aplicação e outros lançamentos que só aparecem no extrato. O lançamento contábil é gerado automaticamente.</p>
          {criar && (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {item.o.tipo === 'Débito'
                ? <Field label="Tipo de Despesa" hint="Vazio: Tarifas Bancárias"><Select value={despesa} onChange={(e) => setDespesa(e.target.value)} placeholder="Tarifa bancária (padrão)">{tiposDespesa.filter((t) => t.ativo).map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}</Select></Field>
                : <Field label="Tipo de Recurso"><Select value={recurso} onChange={(e) => setRecurso(e.target.value)} placeholder="Selecione">{tiposRecurso.filter((t) => t.ativo).map((t) => <option key={t.id} value={t.id}>{t.nome}{t.recursoAplicacao ? ' (aplicação)' : ''}</option>)}</Select></Field>}
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}

function VerItemModal({ item, onFechar }: { item: Item; onFechar: () => void }) {
  const tiposRecurso = useDB((s) => s.tiposRecurso);
  const tiposDespesa = useDB((s) => s.tiposDespesa);
  const contas = useDB((s) => s.contasPagar);
  const recursos = useDB((s) => s.recursosReceber);
  if (item.origem === 'OFX') {
    const o = item.o;
    const t = db.achar('transacoes', o.transacaoId);
    return (
      <Modal aberto onFechar={onFechar} titulo="Detalhes da Transação OFX" icone={<Eye size={16} />} rodape={<Button variant="light" onClick={onFechar}>Fechar</Button>}>
        <BlocoDetalhes titulo="Informações do Extrato" cols={3}>
          <Detalhe rotulo="Data">{dataBR(o.data)}</Detalhe><Detalhe rotulo="Valor"><span className={corValor(o.tipo)}>{brl(o.valor)}</span></Detalhe><Detalhe rotulo="Tipo">{o.tipo}</Detalhe>
          <Detalhe rotulo="Descrição" className="sm:col-span-2">{o.descricao}</Detalhe><Detalhe rotulo="FITID"><span className="font-mono text-xs">{o.fitid}</span></Detalhe>
          <Detalhe rotulo="Arquivo">{item.o.arquivo}</Detalhe><Detalhe rotulo="Status"><Badge tone={tomStatus(o.status)}>{o.status}</Badge></Detalhe>
          <Detalhe rotulo="Transação vinculada">{t ? `${dataBR(t.data)} • ${t.descricao}` : '-'}</Detalhe>
        </BlocoDetalhes>
      </Modal>
    );
  }
  const t = item.t;
  const origem = t.origem.tipo === 'pagamento' ? `Pagamento de "${contas.find((c) => c.id === t.origem.pai)?.descricao || '-'}" (Contas a Pagar)`
    : t.origem.tipo === 'recebimento' ? `Recebimento de "${recursos.find((r) => r.id === t.origem.pai)?.descricao || '-'}" (Recursos a Receber)`
      : t.origem.tipo === 'transferencia' ? 'Transferência entre contas' : 'Lançamento avulso (extrato)';
  const o = t.ofxId ? db.lista('ofxImportacoes').flatMap((i) => i.transacoes).find((x) => x.id === t.ofxId) : undefined;
  return (
    <Modal aberto onFechar={onFechar} titulo="Detalhes da Transação" icone={<Eye size={16} />} rodape={<Button variant="light" onClick={onFechar}>Fechar</Button>}>
      <BlocoDetalhes titulo="Informações da Transação" cols={3}>
        <Detalhe rotulo="Data">{dataBR(t.data)}</Detalhe><Detalhe rotulo="Valor"><span className={corValor(t.tipo)}>{brl(t.valor)}</span></Detalhe><Detalhe rotulo="Tipo">{t.tipo}</Detalhe>
        <Detalhe rotulo="Descrição" className="sm:col-span-2">{t.descricao}</Detalhe><Detalhe rotulo="Status"><Badge tone={tomStatus(t.status)}>{t.status}</Badge></Detalhe>
        <Detalhe rotulo="Conta Bancária">{nomeContaCompleto(t.contaBancariaId)}</Detalhe>
        <Detalhe rotulo="Tipo de Recurso">{tiposRecurso.find((x) => x.id === t.tipoRecursoId)?.nome}</Detalhe>
        <Detalhe rotulo="Tipo de Despesa">{tiposDespesa.find((x) => x.id === t.tipoDespesaId)?.nome}</Detalhe>
        <Detalhe rotulo="Fornecedor/Cliente">{t.pessoa}</Detalhe>
        <Detalhe rotulo="Origem" className="sm:col-span-2">{origem}</Detalhe>
      </BlocoDetalhes>
      {t.status === 'Conciliado' && (
        <Aviso tipo="ok" titulo="Conciliada">{o ? <>Com o extrato: {dataBR(o.data)} • {o.descricao} • {brl(o.valor)} <span className="font-mono">(FITID {o.fitid})</span></> : 'Conferida manualmente, sem extrato vinculado.'}</Aviso>
      )}
    </Modal>
  );
}

function EditarTransacaoModal({ t, onFechar }: { t: Transacao; onFechar: () => void }) {
  const toast = useToast();
  const tiposRecurso = useDB((s) => s.tiposRecurso);
  const tiposDespesa = useDB((s) => s.tiposDespesa);
  const manual = t.origem.tipo === 'manual';
  const [v, setV] = useState({ data: t.data, descricao: t.descricao, valor: String(t.valor), tipo: t.tipo, tipoRecursoId: t.tipoRecursoId || '', tipoDespesaId: t.tipoDespesaId || '', pessoa: t.pessoa === '-' ? '' : t.pessoa });
  const [erros, setErros] = useState<Record<string, string>>({});
  function salvar() {
    const e: Record<string, string> = {};
    if (!v.data) e.data = 'Informe a data';
    if (!v.descricao.trim()) e.descricao = 'Informe a descrição';
    if (manual && !(+v.valor > 0)) e.valor = 'Informe o valor';
    setErros(e);
    if (Object.keys(e).length) return;
    editarTransacao(t.id, manual
      ? { data: v.data, descricao: v.descricao.trim(), valor: +v.valor, tipo: v.tipo, tipoRecursoId: v.tipoRecursoId || undefined, tipoDespesaId: v.tipo === 'Débito' ? v.tipoDespesaId || undefined : undefined, pessoa: v.pessoa.trim() || '-' }
      : { data: v.data, descricao: v.descricao.trim() });
    toast('Transação atualizada!');
    onFechar();
  }
  return (
    <Modal aberto onFechar={onFechar} titulo="Editar Transação" icone={<Pencil size={15} />} rodape={<RodapeForm onCancelar={onFechar} onSalvar={salvar} />}>
      {!manual && <Aviso className="mb-3" tipo="info">{t.origem.tipo === 'transferencia' ? 'Transferência: a data é alterada nas duas contas.' : `Valor e classificação vêm do ${t.origem.tipo === 'pagamento' ? 'pagamento em Contas a Pagar' : 'recebimento em Recursos a Receber'}. Aqui é possível ajustar a data e a descrição.`}</Aviso>}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Data" required error={erros.data}><Input type="date" value={v.data} onChange={(e) => setV({ ...v, data: e.target.value })} /></Field>
        <Field label="Valor" required error={erros.valor}><Input type="number" step="0.01" min="0" disabled={!manual} value={v.valor} onChange={(e) => setV({ ...v, valor: e.target.value })} /></Field>
        <Field className="sm:col-span-2" label="Descrição" required error={erros.descricao}><Input value={v.descricao} onChange={(e) => setV({ ...v, descricao: e.target.value })} /></Field>
        {manual && <>
          <Field label="Tipo"><Select value={v.tipo} onChange={(e) => setV({ ...v, tipo: e.target.value as Transacao['tipo'] })}><option>Débito</option><option>Crédito</option></Select></Field>
          <Field label="Fornecedor/Cliente"><Input value={v.pessoa} onChange={(e) => setV({ ...v, pessoa: e.target.value })} /></Field>
          <Field label="Tipo de Recurso"><Select value={v.tipoRecursoId} onChange={(e) => setV({ ...v, tipoRecursoId: e.target.value })} placeholder="-">{tiposRecurso.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</Select></Field>
          {v.tipo === 'Débito' && <Field label="Tipo de Despesa"><Select value={v.tipoDespesaId} onChange={(e) => setV({ ...v, tipoDespesaId: e.target.value })} placeholder="Tarifa bancária (padrão)">{tiposDespesa.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</Select></Field>}
        </>}
      </div>
    </Modal>
  );
}

// =====================================================================================
// Importação OFX
// =====================================================================================
export function AbaOfx() {
  const { doEscopo, escolaId, pode } = useAuth();
  const toast = useToast();
  const confirmar = useConfirmar();
  const contas = useDB((s) => s.contasBancarias);
  const importacoes = useDB((s) => s.ofxImportacoes);
  const [conta, setConta] = useState('');
  const [ver, setVer] = useState<OfxImportacao | null>(null);
  const minhas = doEscopo(contas);
  const historico = useMemo(() => doEscopo(importacoes).sort((a, b) => b.data.localeCompare(a.data)), [importacoes, doEscopo]);

  async function receber(arq: File) {
    if (!conta) { toast('Selecione uma conta bancária', 'erro', 'Escolha a conta do extrato antes de importar o arquivo.'); return; }
    const escola = contas.find((c) => c.id === conta)?.escolaId || escolaId;
    try {
      const lido = lerOFX(await lerArquivoTexto(arq));
      const r = importarOfx(escola, conta, arq.name, lido.transacoes);
      if (!r.novas) toast('Nenhuma transação nova', 'info', `As ${r.duplicadas} transações deste arquivo já foram importadas para esta conta.`);
      else toast('Arquivo importado com sucesso!', 'sucesso', `${r.novas} transação(ões) importada(s)${r.duplicadas ? `, ${r.duplicadas} já existia(m)` : ''}. Concilie na aba Conciliação Bancária.`);
    } catch (e) {
      registrarErroOfx(escola, conta, arq.name, (e as Error).message);
      toast('Não foi possível ler o arquivo', 'erro', (e as Error).message);
    }
  }
  async function excluir(i: OfxImportacao) {
    const conc = i.transacoes.filter((t) => t.status === 'Conciliado').length;
    if (!(await confirmar({ titulo: 'Excluir importação', mensagem: <>Excluir a importação <b>{i.arquivo}</b> e suas {i.transacoes.length} transações?{conc > 0 && <> As {conc} conciliações feitas com este extrato serão desfeitas.</>}</>, confirmar: 'Excluir' }))) return;
    excluirImportacaoOfx(i.id);
    toast('Importação excluída');
  }
  return (
    <Card>
      <div className="mb-4 rounded-lg bg-gray-50 p-4">
        <h3 className="mb-2 text-sm font-bold text-navy-900">Configuração da Importação</h3>
        <Field label="Conta Bancária" required><Select value={conta} onChange={(e) => setConta(e.target.value)} placeholder={minhas.length ? 'Selecione uma conta bancária' : 'Nenhuma conta bancária encontrada para sua escola'}>{minhas.map((c) => <option key={c.id} value={c.id}>{nomeContaCompleto(c.id)}</option>)}</Select></Field>
      </div>
      {pode('financeiro', 'cadastrar') && (
        <FileDrop aceitar=".ofx,.qfx,.bck,.txt" onArquivo={receber} corBotao="blue" texto={<b>Clique ou arraste o arquivo OFX aqui</b>} subtexto={<>Suporte para arquivos .ofx, .qfx, .bck e similares · <a className="text-blue-600 hover:underline" href="./exemplos/extrato-exemplo.ofx" download>baixar extrato de exemplo</a></>} />
      )}
      <h3 className="mb-3 mt-6 flex items-center gap-2 text-sm font-bold text-navy-900"><History size={16} className="text-gray-500" />Histórico de Importações</h3>
      <DataTable dados={historico} cabecalhoMaiusculo vazio="Nenhuma importação realizada" colunas={[
        { chave: 'arquivo', titulo: 'Arquivo', render: (i) => <span className="inline-flex items-center gap-1.5"><FileText size={14} className="text-gray-400" />{i.arquivo}</span> },
        { chave: 'data', titulo: 'Data', ordenavel: true, render: (i) => <span className="text-gray-500">{dataBR(i.data)}</span> },
        { chave: 'conta', titulo: 'Conta', render: (i) => nomeConta(i.contaBancariaId).replace(` - ${db.achar('contasBancarias', i.contaBancariaId)?.tipoConta}`, ` - ${db.achar('contasBancarias', i.contaBancariaId)?.descricao || ''}`) },
        { chave: 'status', titulo: 'Status', render: (i) => <Badge tone={tomStatus(i.status)}>{i.status}</Badge> },
        { chave: 'qtd', titulo: 'Transações', render: (i) => <span className="text-gray-600">{i.transacoes.length} / {i.lidas ?? i.transacoes.length}</span> },
        { chave: 'acoes', titulo: 'Ações', alinhar: 'center', render: (i) => <Acoes onVer={() => setVer(i)} onExcluir={pode('financeiro', 'excluir') ? () => excluir(i) : undefined} /> },
      ]} />
      {ver && <DetalhesImportacao imp={importacoes.find((x) => x.id === ver.id) || ver} onFechar={() => setVer(null)} />}
    </Card>
  );
}
function DetalhesImportacao({ imp, onFechar }: { imp: OfxImportacao; onFechar: () => void }) {
  const ts = imp.transacoes;
  return (
    <Modal aberto onFechar={onFechar} titulo="Detalhes da Importação" icone={<Eye size={16} />} tamanho="xl" rodape={<Button variant="light" onClick={onFechar}>Fechar</Button>}>
      <BlocoDetalhes titulo="Informações da Importação" cols={3}>
        <Detalhe rotulo="Arquivo">{imp.arquivo}</Detalhe>
        <Detalhe rotulo="Data de Importação">{dataBR(imp.data)}</Detalhe>
        <Detalhe rotulo="Total de Transações">{ts.length} registros</Detalhe>
      </BlocoDetalhes>
      {imp.erro && <Aviso className="mb-4" tipo="erro" titulo="Erro na importação">{imp.erro}</Aviso>}
      <h3 className="mb-2 text-sm font-bold text-navy-900">Estatísticas</h3>
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <MiniStat rotulo="Créditos" valor={ts.filter((t) => t.tipo === 'Crédito').length} />
        <MiniStat rotulo="Débitos" valor={ts.filter((t) => t.tipo === 'Débito').length} />
        <MiniStat rotulo="Pendentes" valor={ts.filter((t) => t.status === 'Pendente').length} />
        <MiniStat rotulo="Conciliados" valor={ts.filter((t) => t.status === 'Conciliado').length} />
      </div>
      <h3 className="mb-2 text-sm font-bold text-navy-900">Transações Importadas</h3>
      <DataTable dados={[...ts].sort((a, b) => b.data.localeCompare(a.data))} cabecalhoMaiusculo porPagina={8} colunas={[
        { chave: 'tipo', titulo: 'Tipo', render: (t) => <Badge tone={tomStatus(t.tipo)}>{t.tipo}</Badge> },
        { chave: 'data', titulo: 'Data', render: (t) => dataBR(t.data) },
        { chave: 'valor', titulo: 'Valor', render: (t) => <b className={corValor(t.tipo)}>{brl(t.valor)}</b> },
        { chave: 'descricao', titulo: 'Descrição' },
        { chave: 'fitid', titulo: 'FITID', render: (t) => <span className="font-mono text-[11px] text-gray-500">{t.fitid}</span> },
        { chave: 'status', titulo: 'Status', render: (t) => <Badge tone={tomStatus(t.status)}>{t.status}</Badge> },
      ]} />
    </Modal>
  );
}
