// Contas a Pagar e Recursos a Receber (mesma tela, modos diferentes).
import { useMemo, useState } from 'react';
import { Banknote, Download, Eye, HandCoins, Paperclip, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/auth';
import { useToast } from '../../context/toast';
import { useDB } from '../../lib/db';
import { brl, contem, dataBR, dentro, hoje, lerArquivoDataURL, round2 } from '../../lib/format';
import {
  PERIODICIDADES, criarContaPagar, criarRecurso, editarContaPagar, editarRecurso, excluirContaPagar, excluirPagamento, excluirRecebimento,
  excluirRecurso, nomeConta, registrarPagamento, registrarRecebimento, saldoRestante, statusConta, totalPago, vencida,
} from '../../lib/financeiro';
import { exportarExcel } from '../../lib/arquivos';
import type { ContaPagar, Pagamento, RecursoReceber } from '../../lib/types';
import { Acoes, Badge, Button, Card, Checkbox, Field, Filtros, IconBtn, Input, Progresso, Select, Textarea, tomStatus } from '../../components/ui';
import { DataTable } from '../../components/DataTable';
import { BlocoDetalhes, Detalhe, Modal, RodapeForm, useConfirmar } from '../../components/Modal';

type Modo = 'pagar' | 'receber';
type Registro = ContaPagar | RecursoReceber;
const ehPagar = (r: Registro): r is ContaPagar => 'pagamentos' in r;
const vencimentoDe = (r: Registro) => (ehPagar(r) ? r.vencimento : r.dataPrevista);
const pagamentosDe = (r: Registro): Pagamento[] => (ehPagar(r) ? r.pagamentos : r.recebimentos);

export function ContasFinanceiras({ modo }: { modo: Modo }) {
  const { doEscopo, pode } = useAuth();
  const toast = useToast();
  const confirmar = useConfirmar();
  const contas = useDB((s) => s.contasPagar);
  const recursos = useDB((s) => s.recursosReceber);
  const fornecedores = useDB((s) => s.fornecedores);
  const fontes = useDB((s) => s.fontesPagadoras);
  const tiposDespesa = useDB((s) => s.tiposDespesa);
  const tiposAplicacao = useDB((s) => s.tiposAplicacao);
  const tiposRecurso = useDB((s) => s.tiposRecurso);
  const vazioF = { pessoa: '', de: '', ate: '', despesa: '', aplicacao: '', recurso: '', min: '', max: '', status: 'Pendente', desc: '' };
  const [f, setF] = useState(vazioF);
  const [form, setForm] = useState<{ reg?: Registro } | null>(null);
  const [ver, setVer] = useState<Registro | null>(null);
  const [pagar, setPagar] = useState<Registro | null>(null);
  const P = modo === 'pagar';

  const registros: Registro[] = useMemo(() => (P ? doEscopo(contas) : doEscopo(recursos)), [P, contas, recursos, doEscopo]);
  const lista = useMemo(() => registros.filter((r) => {
    const st = statusConta(r);
    const okStatus = !f.status || (f.status === 'Pendente' ? st === 'Pendente' : f.status === 'Vencida' ? ehPagar(r) && vencida(r) : st !== 'Pendente');
    if (ehPagar(r)) return okStatus && (!f.pessoa || r.fornecedorId === f.pessoa) && dentro(r.vencimento, f.de, f.ate) && (!f.despesa || r.tipoDespesaId === f.despesa) && (!f.aplicacao || r.tipoAplicacaoId === f.aplicacao) && (!f.min || r.valor >= +f.min) && (!f.max || r.valor <= +f.max);
    return okStatus && dentro(r.dataPrevista, f.de, f.ate) && (!f.recurso || r.tipoRecursoId === f.recurso) && (!f.min || r.valor >= +f.min) && (!f.max || r.valor <= +f.max) && contem(r.descricao, f.desc);
  }).sort((a, b) => vencimentoDe(b).localeCompare(vencimentoDe(a))), [registros, f]);

  const nomeForn = (id: string) => fornecedores.find((x) => x.id === id)?.razaoSocial || '-';
  const nomeFonte = (id: string) => fontes.find((x) => x.id === id)?.nome || '-';
  const nomeTipo = (lista: { id: string; nome: string }[], id?: string) => lista.find((x) => x.id === id)?.nome || '-';

  async function excluir(r: Registro) {
    const n = pagamentosDe(r).length;
    if (!(await confirmar({ titulo: P ? 'Excluir conta a pagar' : 'Excluir recurso a receber', mensagem: <>Deseja excluir <b>{r.descricao}</b>?{n > 0 && <> Os {n} {P ? 'pagamento(s)' : 'recebimento(s)'} e os lançamentos contábeis vinculados também serão excluídos.</>}</>, confirmar: 'Excluir' }))) return;
    if (ehPagar(r)) excluirContaPagar(r.id); else excluirRecurso(r.id);
    toast(P ? 'Conta excluída' : 'Lançamento excluído');
  }
  function exportar() {
    const linhas = lista.map((r) => (ehPagar(r)
      ? { Fornecedor: nomeForn(r.fornecedorId), 'Nº Documento': r.numeroDocumento, Vencimento: dataBR(r.vencimento), 'Tipo de Despesa': nomeTipo(tiposDespesa, r.tipoDespesaId), 'Tipo de Aplicação': nomeTipo(tiposAplicacao, r.tipoAplicacaoId), Descrição: r.descricao, 'Valor Original': r.valor, 'Valor Pago': totalPago(r), Saldo: saldoRestante(r), Status: statusConta(r) }
      : { Descrição: r.descricao, 'Fonte Pagadora': nomeFonte(r.fontePagadoraId), 'Tipo de Recurso': nomeTipo(tiposRecurso, r.tipoRecursoId), 'Número do Documento': r.numeroDocumento, 'Data Prevista': dataBR(r.dataPrevista), 'Valor Original': r.valor, 'Valor Recebido': totalPago(r), 'Saldo Restante': saldoRestante(r), Status: statusConta(r) }));
    exportarExcel(P ? 'contas_a_pagar' : 'recursos_a_receber', [{ nome: P ? 'Contas a Pagar' : 'Recursos a Receber', linhas }]);
    toast(`${linhas.length} registro(s) exportado(s)`);
  }

  const colunas = P ? [
    { chave: 'forn', titulo: 'Fornecedor', ordenavel: true, valor: (r: Registro) => nomeForn((r as ContaPagar).fornecedorId), render: (r: Registro) => nomeForn((r as ContaPagar).fornecedorId) },
    { chave: 'numeroDocumento', titulo: 'Nº Documento', ordenavel: true },
    { chave: 'venc', titulo: 'Vencimento', ordenavel: true, valor: vencimentoDe, render: (r: Registro) => <span className={ehPagar(r) && vencida(r) ? 'font-semibold text-danger' : ''}>{dataBR(vencimentoDe(r))}</span> },
    { chave: 'td', titulo: 'Tipo de Despesa', ordenavel: true, valor: (r: Registro) => nomeTipo(tiposDespesa, (r as ContaPagar).tipoDespesaId), render: (r: Registro) => nomeTipo(tiposDespesa, (r as ContaPagar).tipoDespesaId) },
    { chave: 'ta', titulo: 'Tipo de Aplicação', render: (r: Registro) => nomeTipo(tiposAplicacao, (r as ContaPagar).tipoAplicacaoId) },
    { chave: 'descricao', titulo: 'Descrição', ordenavel: true },
    { chave: 'pago', titulo: 'Valor Pago', alinhar: 'right' as const, ordenavel: true, valor: totalPago, render: (r: Registro) => brl(totalPago(r)) },
    { chave: 'saldo', titulo: 'Saldo', alinhar: 'right' as const, ordenavel: true, valor: saldoRestante, render: (r: Registro) => brl(saldoRestante(r)) },
  ] : [
    { chave: 'descricao', titulo: 'Descrição', ordenavel: true },
    { chave: 'numeroDocumento', titulo: 'Número do Documento' },
    { chave: 'prev', titulo: 'Data Prevista', ordenavel: true, valor: vencimentoDe, render: (r: Registro) => dataBR(vencimentoDe(r)) },
    { chave: 'valor', titulo: 'Valor Original', alinhar: 'right' as const, ordenavel: true, valor: (r: Registro) => r.valor, render: (r: Registro) => brl(r.valor) },
    { chave: 'rec', titulo: 'Valor Recebido', alinhar: 'right' as const, render: (r: Registro) => brl(totalPago(r)) },
    { chave: 'saldo', titulo: 'Saldo Restante', alinhar: 'right' as const, render: (r: Registro) => brl(saldoRestante(r)) },
  ];

  return (
    <Card>
      <div className="mb-4 flex justify-end gap-2">
        <Button variant="success" icon={<Download size={15} />} onClick={exportar}>Exportar</Button>
        {pode('financeiro', 'cadastrar') && <Button icon={<Plus size={15} />} onClick={() => setForm({})}>{P ? 'Nova Conta' : 'Novo Lançamento'}</Button>}
      </div>
      <Filtros>
        {P && <Select value={f.pessoa} onChange={(e) => setF({ ...f, pessoa: e.target.value })} placeholder="Fornecedor">{doEscopo(fornecedores).map((x) => <option key={x.id} value={x.id}>{x.razaoSocial}</option>)}</Select>}
        <Input type="date" aria-label="Data inicial" value={f.de} onChange={(e) => setF({ ...f, de: e.target.value })} />
        <Input type="date" aria-label="Data final" value={f.ate} onChange={(e) => setF({ ...f, ate: e.target.value })} />
        {P ? <>
          <Select value={f.despesa} onChange={(e) => setF({ ...f, despesa: e.target.value })} placeholder="Tipo de Despesa">{tiposDespesa.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}</Select>
          <Select value={f.aplicacao} onChange={(e) => setF({ ...f, aplicacao: e.target.value })} placeholder="Tipo de Aplicação">{tiposAplicacao.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}</Select>
        </> : <Select value={f.recurso} onChange={(e) => setF({ ...f, recurso: e.target.value })} placeholder="Tipo de Recurso">{tiposRecurso.map((t) => <option key={t.id} value={t.id}>{t.nome}{t.recursoAplicacao ? ` (${nomeTipo(tiposAplicacao, t.tipoAplicacaoId)})` : ''}</option>)}</Select>}
        <Input type="number" placeholder="Valor mín." value={f.min} onChange={(e) => setF({ ...f, min: e.target.value })} />
        <Input type="number" placeholder="Valor máx." value={f.max} onChange={(e) => setF({ ...f, max: e.target.value })} />
        <Select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>
          <option value="Pendente">{P ? 'Pendente' : 'Pendentes'}</option>{P && <option value="Vencida">Vencidas</option>}<option value="Quitada">{P ? 'Pagas' : 'Recebidos'}</option><option value="">Todos</option>
        </Select>
        {!P && <Input placeholder="Descrição" value={f.desc} onChange={(e) => setF({ ...f, desc: e.target.value })} />}
        <Button variant="ghost" onClick={() => setF({ ...vazioF, status: '' })}>Limpar</Button>
      </Filtros>
      <DataTable dados={lista} vazio={P ? 'Nenhuma conta a pagar encontrada' : 'Nenhum recurso a receber encontrado'} colunas={[
        ...colunas,
        { chave: 'status', titulo: 'Status', alinhar: 'center', render: (r) => { const s = ehPagar(r) && vencida(r) ? 'Vencido' : statusConta(r); return <Badge tone={tomStatus(s)}>{s}</Badge>; } },
        { chave: 'acoes', titulo: 'Ações', alinhar: 'center', render: (r) => (
          <Acoes onVer={() => setVer(r)} onEditar={pode('financeiro', 'editar') ? () => setForm({ reg: r }) : undefined} onExcluir={pode('financeiro', 'excluir') ? () => excluir(r) : undefined}>
            {statusConta(r) === 'Pendente' && pode('financeiro', 'cadastrar') && <IconBtn tone="pay" title={P ? 'Registrar pagamento' : 'Registrar recebimento'} onClick={() => setPagar(r)}>{P ? <Banknote size={13} /> : <HandCoins size={13} />}</IconBtn>}
          </Acoes>) },
      ]} />
      {form && <FormConta modo={modo} reg={form.reg} onFechar={() => setForm(null)} />}
      {ver && <DetalhesConta reg={registros.find((r) => r.id === ver.id) || ver} onFechar={() => setVer(null)} />}
      {pagar && <RegistrarPagamento reg={pagar} onFechar={() => setPagar(null)} />}
    </Card>
  );
}

function FormConta({ modo, reg, onFechar }: { modo: Modo; reg?: Registro; onFechar: () => void }) {
  const { escolaId, doEscopo } = useAuth();
  const toast = useToast();
  const fornecedores = useDB((s) => s.fornecedores);
  const fontes = useDB((s) => s.fontesPagadoras);
  const tiposDespesa = useDB((s) => s.tiposDespesa);
  const tiposAplicacao = useDB((s) => s.tiposAplicacao);
  const tiposRecurso = useDB((s) => s.tiposRecurso);
  const P = modo === 'pagar';
  const [v, setV] = useState(() => ({
    descricao: reg?.descricao || '', pessoa: reg ? (ehPagar(reg) ? reg.fornecedorId : reg.fontePagadoraId) : '', venc: reg ? vencimentoDe(reg) : '',
    lancamento: reg?.dataLancamento || '', valor: reg ? String(reg.valor) : '', doc: reg?.numeroDocumento || '',
    despesa: reg && ehPagar(reg) ? reg.tipoDespesaId : '', aplicacao: reg && ehPagar(reg) ? reg.tipoAplicacaoId : '', recurso: reg && !ehPagar(reg) ? reg.tipoRecursoId : '',
    obs: reg?.observacoes || '', parcelada: false, qtd: '2', periodicidade: 'Mensal', primeira: '',
  }));
  const [erros, setErros] = useState<Record<string, string>>({});
  const set = (k: keyof typeof v, val: string | boolean) => setV((x) => ({ ...x, [k]: val }));
  const pago = reg ? totalPago(reg) : 0;
  function salvar() {
    const e: Record<string, string> = {};
    if (!v.descricao.trim()) e.descricao = 'Informe a descrição';
    if (!v.pessoa) e.pessoa = P ? 'Selecione o fornecedor' : 'Selecione a fonte pagadora';
    if (!v.parcelada && !v.venc) e.venc = 'Informe a data';
    if (!(+v.valor > 0)) e.valor = 'Informe o valor';
    else if (+v.valor < pago) e.valor = `O valor não pode ser menor que o já ${P ? 'pago' : 'recebido'} (${brl(pago)})`;
    if (P && !v.despesa) e.despesa = 'Selecione o tipo de despesa';
    if (P && !v.aplicacao) e.aplicacao = 'Selecione o tipo de aplicação';
    if (!P && !v.recurso) e.recurso = 'Selecione o tipo de recurso';
    if (v.parcelada && !(+v.qtd >= 2)) e.qtd = 'Mínimo de 2 parcelas';
    if (v.parcelada && !v.primeira) e.primeira = 'Informe a data da 1ª parcela';
    setErros(e);
    if (Object.keys(e).length) return;
    const parc = v.parcelada ? { qtd: +v.qtd, periodicidade: v.periodicidade, primeira: v.primeira } : undefined;
    const base = { escolaId, descricao: v.descricao.trim(), dataLancamento: v.lancamento || hoje(), valor: round2(+v.valor), numeroDocumento: v.doc.trim(), observacoes: v.obs };
    if (P) {
      const dados = { ...base, fornecedorId: v.pessoa, vencimento: v.parcelada ? v.primeira : v.venc, tipoDespesaId: v.despesa, tipoAplicacaoId: v.aplicacao };
      if (reg) editarContaPagar(reg.id, dados); else criarContaPagar(dados, parc);
    } else {
      const dados = { ...base, fontePagadoraId: v.pessoa, tipoRecursoId: v.recurso, dataPrevista: v.parcelada ? v.primeira : v.venc };
      if (reg) editarRecurso(reg.id, dados); else criarRecurso(dados, parc);
    }
    toast(reg ? 'Registro atualizado com sucesso!' : v.parcelada ? `${v.qtd} parcelas criadas com sucesso!` : P ? 'Conta a pagar criada com sucesso!' : 'Lançamento criado com sucesso!');
    onFechar();
  }
  const titulo = reg ? (P ? 'Editar Conta a Pagar' : 'Editar Recurso a Receber') : P ? 'Nova Conta a Pagar' : 'Novo Lançamento';
  return (
    <Modal aberto onFechar={onFechar} titulo={titulo} icone={P ? <Banknote size={16} /> : <HandCoins size={16} />}
      rodape={<RodapeForm onCancelar={onFechar} onSalvar={salvar} salvarTexto={reg ? 'Salvar' : 'Criar'} />}>
      <div className="space-y-3">
        <Field label="Descrição" required error={erros.descricao}><Input value={v.descricao} onChange={(e) => set('descricao', e.target.value)} placeholder="Informe a descrição" /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          {P ? (
            <Field label="Fornecedor" required error={erros.pessoa}><Select value={v.pessoa} onChange={(e) => set('pessoa', e.target.value)} placeholder="Selecione o fornecedor">{doEscopo(fornecedores).map((x) => <option key={x.id} value={x.id}>{x.razaoSocial}</option>)}</Select></Field>
          ) : (
            <Field label="Fonte Pagadora" required error={erros.pessoa}><Select value={v.pessoa} onChange={(e) => set('pessoa', e.target.value)} placeholder="Selecione a fonte pagadora">{fontes.filter((x) => x.ativo).map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</Select></Field>
          )}
          {!v.parcelada && <Field label={P ? 'Data de Vencimento' : 'Data Prevista'} required error={erros.venc}><Input type="date" value={v.venc} onChange={(e) => set('venc', e.target.value)} /></Field>}
        </div>
        <Field label="Data do Lançamento" hint={`Data em que a ${P ? 'conta' : 'receita'} foi lançada (opcional - padrão: data atual)`}><Input type="date" value={v.lancamento} onChange={(e) => set('lancamento', e.target.value)} /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Valor" required error={erros.valor}><Input type="number" min="0" step="0.01" value={v.valor} onChange={(e) => set('valor', e.target.value)} placeholder="0,00" /></Field>
          <Field label="Número do Documento"><Input value={v.doc} onChange={(e) => set('doc', e.target.value)} placeholder="Ex: 001/2025, NF-123456, etc" /></Field>
        </div>
        {P ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Tipo de Despesa" required error={erros.despesa}><Select value={v.despesa} onChange={(e) => set('despesa', e.target.value)} placeholder="Selecione o tipo de despesa">{tiposDespesa.filter((t) => t.ativo).map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}</Select></Field>
            <Field label="Tipo de Aplicação" required error={erros.aplicacao}><Select value={v.aplicacao} onChange={(e) => set('aplicacao', e.target.value)} placeholder="Selecione o tipo de aplicação">{tiposAplicacao.filter((t) => t.ativo).map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}</Select></Field>
          </div>
        ) : (
          <Field label="Tipo de Recurso" required error={erros.recurso}><Select value={v.recurso} onChange={(e) => set('recurso', e.target.value)} placeholder="Selecione o tipo">{tiposRecurso.filter((t) => t.ativo).map((t) => <option key={t.id} value={t.id}>{t.nome} ({tiposAplicacao.find((a) => a.id === t.tipoAplicacaoId)?.nome || '-'})</option>)}</Select></Field>
        )}
        <Field label="Observações"><Textarea value={v.obs} onChange={(e) => set('obs', e.target.value)} rows={2} /></Field>
        {!reg && <Checkbox label={P ? 'Conta parcelada?' : 'Recebimento parcelado?'} checked={v.parcelada} onChange={(c) => set('parcelada', c)} />}
        {v.parcelada && (
          <div className="rounded-md border border-blue-100 bg-blue-50/50 p-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Qtd. Parcelas" required error={erros.qtd}><Input type="number" min="2" value={v.qtd} onChange={(e) => set('qtd', e.target.value)} /></Field>
              <Field label="Periodicidade" required><Select value={v.periodicidade} onChange={(e) => set('periodicidade', e.target.value)}>{Object.keys(PERIODICIDADES).map((p) => <option key={p}>{p}</option>)}</Select></Field>
              <Field label="Data 1ª Parcela" required error={erros.primeira}><Input type="date" value={v.primeira} onChange={(e) => set('primeira', e.target.value)} /></Field>
            </div>
            {+v.valor > 0 && +v.qtd >= 2 && <p className="mt-2 text-xs text-blue-800">Valor de cada parcela: <b>{brl(+v.valor / +v.qtd)}</b></p>}
          </div>
        )}
      </div>
    </Modal>
  );
}

function DetalhesConta({ reg, onFechar }: { reg: Registro; onFechar: () => void }) {
  const toast = useToast();
  const confirmar = useConfirmar();
  const { pode } = useAuth();
  const fornecedores = useDB((s) => s.fornecedores);
  const fontes = useDB((s) => s.fontesPagadoras);
  const tiposDespesa = useDB((s) => s.tiposDespesa);
  const tiposAplicacao = useDB((s) => s.tiposAplicacao);
  const tiposRecurso = useDB((s) => s.tiposRecurso);
  const P = ehPagar(reg);
  const pags = pagamentosDe(reg);
  const pago = totalPago(reg);
  async function removerPag(p: Pagamento) {
    if (!(await confirmar({ titulo: 'Excluir pagamento', mensagem: `O ${P ? 'pagamento' : 'recebimento'} de ${brl(p.valor)} em ${dataBR(p.data)} será excluído, junto com a transação bancária e o lançamento contábil.`, confirmar: 'Excluir' }))) return;
    if (P) excluirPagamento(reg.id, p.id); else excluirRecebimento(reg.id, p.id);
    toast('Pagamento excluído');
  }
  return (
    <Modal aberto onFechar={onFechar} titulo={P ? 'Detalhes da Conta a Pagar' : 'Detalhes do Recurso a Receber'} icone={<Eye size={16} />} tamanho="lg" rodape={<Button variant="light" onClick={onFechar}>Fechar</Button>}>
      <BlocoDetalhes titulo={P ? 'Informações da Conta' : 'Informações do Recurso'} cols={3}>
        <Detalhe rotulo="Descrição">{reg.descricao}</Detalhe>
        <Detalhe rotulo={P ? 'Fornecedor' : 'Fonte Pagadora'}>{P ? fornecedores.find((f) => f.id === reg.fornecedorId)?.razaoSocial : fontes.find((f) => f.id === (reg as RecursoReceber).fontePagadoraId)?.nome}</Detalhe>
        <Detalhe rotulo="Valor Original"><b>{brl(reg.valor)}</b></Detalhe>
        <Detalhe rotulo="Status"><Badge tone={tomStatus(statusConta(reg))}>{statusConta(reg)}</Badge></Detalhe>
        <Detalhe rotulo="Número do Documento">{reg.numeroDocumento}</Detalhe>
        <Detalhe rotulo={P ? 'Data de Vencimento' : 'Data Prevista'}>{dataBR(vencimentoDe(reg))}</Detalhe>
        {P ? <>
          <Detalhe rotulo="Tipo de Despesa">{tiposDespesa.find((t) => t.id === reg.tipoDespesaId)?.nome}</Detalhe>
          <Detalhe rotulo="Tipo de Aplicação">{tiposAplicacao.find((t) => t.id === reg.tipoAplicacaoId)?.nome}</Detalhe>
        </> : <Detalhe rotulo="Tipo de Recurso">{tiposRecurso.find((t) => t.id === (reg as RecursoReceber).tipoRecursoId)?.nome}</Detalhe>}
        <Detalhe rotulo="Data do Lançamento">{dataBR(reg.dataLancamento)}</Detalhe>
        {reg.parcela && <Detalhe rotulo="Parcela">{reg.parcela.numero} de {reg.parcela.total}</Detalhe>}
        {reg.observacoes && <Detalhe rotulo="Observações" className="sm:col-span-3">{reg.observacoes}</Detalhe>}
      </BlocoDetalhes>
      <h3 className="mb-2 text-sm font-bold text-navy-900">Resumo Financeiro</h3>
      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-md border border-gray-200 p-3 text-center"><p className="text-[11px] text-gray-500">Valor Original</p><p className="font-bold">{brl(reg.valor)}</p></div>
        <div className="rounded-md border border-gray-200 p-3 text-center"><p className="text-[11px] text-gray-500">Total {P ? 'Pago' : 'Recebido'}</p><p className="font-bold text-ok">{brl(pago)}</p></div>
        <div className="rounded-md border border-gray-200 p-3 text-center"><p className="text-[11px] text-gray-500">Saldo Restante</p><p className="font-bold text-danger">{brl(saldoRestante(reg))}</p></div>
        <div className="rounded-md border border-gray-200 p-3 text-center"><p className="text-[11px] text-gray-500">Progresso</p><Progresso valor={(pago / reg.valor) * 100} /><p className="mt-1 text-xs font-semibold">{Math.round((pago / reg.valor) * 100)}%</p></div>
      </div>
      <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-navy-900">{P ? 'Pagamentos Efetuados' : 'Recebimentos Efetuados'} <Badge>{pags.length} {P ? 'pagamentos' : 'recebimentos'}</Badge></h3>
      <div className="overflow-x-auto rounded-md border border-gray-200">
        <table className="w-full text-xs">
          <thead className="bg-gray-50 text-gray-600"><tr><th className="p-2 text-left">Data</th><th className="p-2 text-right">Valor</th><th className="p-2 text-right">Juros</th><th className="p-2 text-right">Desconto</th><th className="p-2 text-left">Conta Bancária</th><th className="p-2">Comprovante</th><th className="p-2 text-left">Observação</th><th className="p-2">Ações</th></tr></thead>
          <tbody>
            {pags.map((p) => (
              <tr key={p.id} className="border-t border-gray-100">
                <td className="p-2">{dataBR(p.data)}</td><td className="p-2 text-right font-semibold">{brl(p.valor)}</td><td className="p-2 text-right">{brl(p.juros)}</td><td className="p-2 text-right">{brl(p.desconto)}</td>
                <td className="p-2">{nomeConta(p.contaBancariaId)}</td>
                <td className="p-2 text-center">{p.comprovante ? (p.comprovante.url ? <a href={p.comprovante.url} download={p.comprovante.nome} className="inline-flex items-center gap-1 text-blue-600 hover:underline"><Paperclip size={12} />{p.comprovante.nome}</a> : <span title="Arquivo grande: apenas o nome foi guardado">{p.comprovante.nome}</span>) : '-'}</td>
                <td className="p-2">{p.observacao || '-'}</td>
                <td className="p-2 text-center">{pode('financeiro', 'excluir') && <IconBtn tone="delete" title="Excluir pagamento" onClick={() => removerPag(p)}><Trash2 size={12} /></IconBtn>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!pags.length && <div className="py-8 text-center text-xs text-gray-400"><p>Nenhum {P ? 'pagamento efetuado' : 'recebimento efetuado'}</p><p className="text-[11px]">Este registro ainda não possui {P ? 'pagamentos' : 'recebimentos'} registrados.</p></div>}
      </div>
    </Modal>
  );
}

function RegistrarPagamento({ reg, onFechar }: { reg: Registro; onFechar: () => void }) {
  const { doEscopo } = useAuth();
  const toast = useToast();
  const contasB = useDB((s) => s.contasBancarias);
  const fornecedores = useDB((s) => s.fornecedores);
  const fontes = useDB((s) => s.fontesPagadoras);
  const P = ehPagar(reg);
  const restante = saldoRestante(reg);
  const [v, setV] = useState({ data: hoje(), conta: '', valor: String(restante), juros: '', desconto: '', obs: '' });
  const [arq, setArq] = useState<File | null>(null);
  const [erros, setErros] = useState<Record<string, string>>({});
  async function salvar() {
    const e: Record<string, string> = {};
    if (!v.data) e.data = 'Informe a data';
    if (!v.conta) e.conta = 'Selecione a conta bancária';
    if (!(+v.valor > 0)) e.valor = 'Informe o valor';
    else if (+v.valor > restante + 0.001) e.valor = `Valor maior que o saldo restante (${brl(restante)})`;
    if (arq && arq.size > 10 * 1024 * 1024) e.arq = 'Arquivo maior que 10MB';
    setErros(e);
    if (Object.keys(e).length) return;
    let comprovante;
    if (arq) comprovante = { nome: arq.name, url: arq.size <= 1.5 * 1024 * 1024 ? await lerArquivoDataURL(arq) : '' };
    const dados = { data: v.data, contaBancariaId: v.conta, valor: round2(+v.valor), juros: round2(+v.juros || 0), desconto: round2(+v.desconto || 0), comprovante, observacao: v.obs };
    if (P) registrarPagamento(reg.id, dados); else registrarRecebimento(reg.id, dados);
    toast(P ? 'Pagamento registrado com sucesso!' : 'Recebimento registrado com sucesso!', 'sucesso', 'Transação bancária e lançamento contábil gerados');
    onFechar();
  }
  return (
    <Modal aberto onFechar={onFechar} titulo={P ? 'Registrar Pagamento' : 'Registrar Recebimento'} icone={P ? <Banknote size={16} /> : <HandCoins size={16} />} tamanho="md"
      rodape={<RodapeForm onCancelar={onFechar} onSalvar={salvar} salvarTexto={P ? 'Confirmar Pagamento' : 'Confirmar Recebimento'} />}>
      <div className="mb-4 rounded-md border border-gray-200 bg-gray-50 p-3">
        <h3 className="mb-2 text-sm font-bold text-navy-900">Informações da Conta</h3>
        <div className="grid gap-2 sm:grid-cols-3">
          <Detalhe rotulo="Descrição">{reg.descricao}</Detalhe>
          <Detalhe rotulo={P ? 'Fornecedor' : 'Fonte Pagadora'}>{P ? fornecedores.find((f) => f.id === reg.fornecedorId)?.razaoSocial : fontes.find((f) => f.id === (reg as RecursoReceber).fontePagadoraId)?.nome}</Detalhe>
          <Detalhe rotulo="Valor Original"><b>{brl(reg.valor)}</b></Detalhe>
          <Detalhe rotulo={P ? 'Vencimento' : 'Data Prevista'}>{dataBR(vencimentoDe(reg))}</Detalhe>
          <Detalhe rotulo="Status"><Badge tone="yellow">Pendente</Badge></Detalhe>
          <Detalhe rotulo="Saldo Restante"><b className="text-danger">{brl(restante)}</b></Detalhe>
        </div>
      </div>
      <div className="rounded-md border border-blue-100 bg-blue-50/40 p-3">
        <h3 className="mb-2 text-sm font-bold text-navy-900">{P ? 'Dados do Pagamento' : 'Dados do Recebimento'}</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={P ? 'Data de Pagamento' : 'Data de Recebimento'} required error={erros.data}><Input type="date" value={v.data} onChange={(e) => setV({ ...v, data: e.target.value })} /></Field>
          <Field label="Conta Bancária" required error={erros.conta}><Select value={v.conta} onChange={(e) => setV({ ...v, conta: e.target.value })} placeholder="Selecione a conta bancária">{doEscopo(contasB).map((c) => <option key={c.id} value={c.id}>{nomeConta(c.id)} ({c.descricao})</option>)}</Select></Field>
          <Field label={P ? 'Valor do Pagamento' : 'Valor Recebido'} required error={erros.valor}><Input type="number" min="0" step="0.01" value={v.valor} onChange={(e) => setV({ ...v, valor: e.target.value })} /></Field>
          <Field label="Juros (opcional)"><Input type="number" min="0" step="0.01" value={v.juros} onChange={(e) => setV({ ...v, juros: e.target.value })} placeholder="0,00" /></Field>
          <Field label="Desconto (opcional)"><Input type="number" min="0" step="0.01" value={v.desconto} onChange={(e) => setV({ ...v, desconto: e.target.value })} placeholder="0,00" /></Field>
          <Field label="Observação"><Input value={v.obs} onChange={(e) => setV({ ...v, obs: e.target.value })} /></Field>
        </div>
        <Field className="mt-3" label="Comprovante (opcional)" error={erros.arq} hint="Formatos aceitos: PDF, JPG, PNG, DOC, DOCX (máx. 10MB)">
          <div className="flex items-center gap-3 rounded-md border border-gray-300 bg-painel px-3 py-2">
            <label className="cursor-pointer rounded bg-navy-100 px-3 py-1 text-xs font-semibold text-navy-900 hover:bg-navy-100/70">Escolher Arquivo
              <input type="file" hidden accept=".pdf,.jpg,.jpeg,.png,.doc,.docx" onChange={(e) => setArq(e.target.files?.[0] || null)} />
            </label>
            <span className="truncate text-xs text-gray-500">{arq?.name || 'Nenhum arquivo escolhido'}</span>
          </div>
        </Field>
        {(+v.juros || +v.desconto) ? <p className="mt-2 text-xs text-gray-600">Valor líquido movimentado na conta: <b>{brl(+v.valor + (+v.juros || 0) - (+v.desconto || 0))}</b></p> : null}
      </div>
    </Modal>
  );
}
