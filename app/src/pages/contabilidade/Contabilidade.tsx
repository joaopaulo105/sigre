// Contabilidade: dashboard, lançamentos, conciliação, plano de contas, relatórios, encerramento e configuração.
import { useMemo, useState } from 'react';
import { BookOpen, CircleCheck, Clock, DollarSign, FileText, Lock, TrendingDown, TrendingUp, TriangleAlert } from 'lucide-react';
import { useAuth } from '../../context/auth';
import { useToast } from '../../context/toast';
import { db, useDB } from '../../lib/db';
import { useAba } from '../../lib/hooks';
import { brl, dataBR, hoje } from '../../lib/format';
import { balanceado, contaDoResultado, contasSemRelacionamento, encerrarExercicio, excluirEncerramento, foraDoFechamento, refazerEncerramento, resultadoPeriodo } from '../../lib/contabil';
import { Aviso, Badge, Button, Card, Field, Input, Progresso, Select, Tabs, cx } from '../../components/ui';
import { DataTable } from '../../components/DataTable';
import { useConfirmar } from '../../components/Modal';
import { BarraPagina } from '../../components/Layout';
import { AbaConciliacaoContabil, AbaLancamentos } from './Lancamentos';
import { AbaConfiguracao, AbaContas } from './PlanoContas';
import { AbaRelatorios } from './Relatorios';

type Aba = 'dashboard' | 'lancamentos' | 'conciliacao' | 'contas' | 'relatorios' | 'encerramento' | 'configuracao';
const ABAS: { id: Aba; label: string }[] = [
  { id: 'dashboard', label: 'Dashboard' }, { id: 'lancamentos', label: 'Lançamentos' }, { id: 'conciliacao', label: 'Conciliação Bancária' }, { id: 'contas', label: 'Contas' },
  { id: 'relatorios', label: 'Relatórios' }, { id: 'encerramento', label: 'Encerramento' }, { id: 'configuracao', label: 'Configuração' },
];

export default function Contabilidade() {
  const [aba, setAba] = useAba<Aba>('dashboard');
  const { escolaId, escolasIds } = useAuth();
  const escolas = useDB((s) => s.escolas);
  const [escolaSel, setEscolaSel] = useState(escolaId);
  const [filtroContas, setFiltroContas] = useState<string | undefined>();
  const minhas = escolas.filter((e) => escolasIds.includes(e.id));
  const ativa = minhas.some((e) => e.id === escolaSel) ? escolaSel : minhas[0]?.id || escolaId;
  return (
    <div className="pt-1">
      <BarraPagina esquerda={<Tabs<Aba> ativa={aba} onChange={(a) => { setFiltroContas(undefined); setAba(a); }} abas={ABAS} />}
        direita={minhas.length > 1 && (
          <Select className="w-64" value={ativa} onChange={(e) => setEscolaSel(e.target.value)} title="Escola da contabilidade">{minhas.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</Select>
        )} />
      {aba === 'dashboard' && <DashboardContabil escolaId={ativa} irPara={(a, f) => { setFiltroContas(f); setAba(a); }} />}
      {aba === 'lancamentos' && <AbaLancamentos escolaId={ativa} />}
      {aba === 'conciliacao' && <AbaConciliacaoContabil escolaId={ativa} />}
      {aba === 'contas' && <AbaContas key={filtroContas || 'todas'} escolaId={ativa} filtroInicial={filtroContas} />}
      {aba === 'relatorios' && <AbaRelatorios escolaId={ativa} />}
      {aba === 'encerramento' && <AbaEncerramento escolaId={ativa} />}
      {aba === 'configuracao' && <AbaConfiguracao />}
    </div>
  );
}

// =====================================================================================
// Dashboard
// =====================================================================================
function DashboardContabil({ escolaId, irPara }: { escolaId: string; irPara: (a: Aba, filtro?: string) => void }) {
  const lancamentos = useDB((s) => s.lancamentos);
  const contas = useDB((s) => s.contasContabeis);
  useDB((s) => s.fornecedores); useDB((s) => s.contasBancarias); useDB((s) => s.fontesPagadoras); useDB((s) => s.tiposDespesa); useDB((s) => s.tiposRecurso);
  const H = hoje();
  const d = useMemo(() => {
    const ls = lancamentos.filter((l) => l.escolaId === escolaId);
    const mes = resultadoPeriodo(escolaId, `${H.slice(0, 7)}-01`, H);
    const conc = ls.filter((l) => l.status === 'Conciliado').length;
    return {
      total: ls.length, auto: ls.filter((l) => l.tipo === 'Automático').length, manuais: ls.filter((l) => l.tipo === 'Manual').length,
      comOrigem: ls.filter((l) => l.origem && l.origem.rotulo !== 'Sem origem').length, ...mes, conc, pend: ls.length - conc,
      desbal: ls.filter((l) => !balanceado(l)).length, semRel: contasSemRelacionamento().length,
    };
  }, [lancamentos, contas, escolaId, H]); // eslint-disable-line react-hooks/exhaustive-deps
  const taxa = d.total ? (d.conc / d.total) * 100 : 0;
  const Card4 = ({ titulo, icone, valor, cor, rodape }: { titulo: string; icone: React.ReactNode; valor: React.ReactNode; cor: string; rodape: React.ReactNode }) => (
    <div className="rounded-lg border border-gray-200 bg-painel p-5">
      <div className="flex items-start justify-between"><p className="text-sm font-semibold text-gray-800">{titulo}</p><span className={cor}>{icone}</span></div>
      <p className={cx('mt-2 text-2xl font-bold', cor)}>{valor}</p>
      <div className="mt-2">{rodape}</div>
    </div>
  );
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card4 titulo="Total de Lançamentos" icone={<FileText size={18} />} cor="text-gray-900" valor={d.total} rodape={
          <div className="flex gap-5 text-[10px] text-gray-500">
            <span>automáticos<b className="block text-sm text-gray-800">{d.auto}</b></span><span>manuais<b className="block text-sm text-gray-800">{d.manuais}</b></span>
            <span>com origem<b className="block text-sm text-ok">{d.comOrigem}</b></span><span>sem origem<b className="block text-sm text-danger">{d.total - d.comOrigem}</b></span>
          </div>} />
        <Card4 titulo="Receitas do Mês" icone={<DollarSign size={18} />} cor="text-positivo" valor={brl(d.receitas)} rodape={<span className="inline-flex items-center gap-1 text-[11px] text-positivo"><TrendingUp size={12} />Entrada</span>} />
        <Card4 titulo="Despesas do Mês" icone={<DollarSign size={18} />} cor="text-danger" valor={brl(d.despesas)} rodape={<span className="inline-flex items-center gap-1 text-[11px] text-danger"><TrendingDown size={12} />Saída</span>} />
        <Card4 titulo="Resultado do Mês" icone={<TrendingUp size={18} />} cor={d.resultado >= 0 ? 'text-positivo' : 'text-danger'} valor={brl(d.resultado)} rodape={<span className={cx('inline-flex items-center gap-1 text-[11px]', d.resultado >= 0 ? 'text-positivo' : 'text-danger')}>{d.resultado >= 0 ? <CircleCheck size={12} /> : <TriangleAlert size={12} />}{d.resultado >= 0 ? 'Superávit' : 'Déficit'}</span>} />
      </div>
      <div className="rounded-lg border border-gray-200 border-t-2 border-t-warn bg-painel p-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm font-semibold text-gray-800">Contas sem relacionamento</p>
            <p className="mt-2 text-2xl font-bold">{d.semRel}</p>
            <p className="text-[11px] text-gray-500">Contas analíticas sem vínculo (Fonte Pagadora, Fornecedor, Tipo de Recurso, etc.)</p>
            <button type="button" onClick={() => irPara('contas', 'sem')} className="mt-2 inline-flex items-center gap-1 rounded bg-yellow-100 px-2 py-1 text-[11px] font-medium text-yellow-800 hover:bg-yellow-200"><BookOpen size={11} />Plano de Contas</button>
          </div>
          <span className="rounded-md bg-yellow-100 p-2.5 text-yellow-600"><TriangleAlert size={18} /></span>
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Status da Conciliação">
          <div className="mb-1 flex justify-between text-xs text-gray-600"><span>Taxa de Conciliação</span><b className="text-gray-900">{taxa.toFixed(1)}%</b></div>
          <Progresso valor={taxa} />
          <div className="mt-4 flex gap-6 text-sm">
            <span className="inline-flex items-center gap-1 text-ok"><CircleCheck size={14} />Conciliados <b className="text-gray-900">{d.conc}</b></span>
            <span className="inline-flex items-center gap-1 text-orange-500"><Clock size={14} />Pendentes <b className="text-gray-900">{d.pend}</b></span>
          </div>
        </Card>
        <Card title="Alertas e Notificações">
          <div className="space-y-2">
            {d.pend > 0 && <button type="button" onClick={() => irPara('conciliacao')} className="flex w-full items-start gap-3 rounded-md bg-yellow-50 p-3 text-left hover:bg-yellow-100"><TriangleAlert size={18} className="mt-0.5 text-yellow-600" /><span><b className="block text-sm text-yellow-800">Lançamentos pendentes de conciliação</b><span className="text-[11px] text-yellow-700">{d.pend} lançamento(s) aguardando conciliação</span></span></button>}
            {d.desbal > 0 && <button type="button" onClick={() => irPara('lancamentos')} className="flex w-full items-start gap-3 rounded-md bg-red-50 p-3 text-left hover:bg-red-100"><TriangleAlert size={18} className="mt-0.5 text-danger" /><span><b className="block text-sm text-danger">Lançamentos desbalanceados</b><span className="text-[11px] text-red-700">{d.desbal} lançamento(s) com débito diferente do crédito</span></span></button>}
            {!d.pend && !d.desbal && <div className="flex items-start gap-3 rounded-md bg-green-50 p-3"><CircleCheck size={18} className="mt-0.5 text-ok" /><span><b className="block text-sm text-green-800">Sistema contábil em dia</b><span className="text-[11px] text-green-700">{d.total ? 'Todas as conciliações realizadas' : 'Nenhum lançamento registrado'}</span></span></div>}
          </div>
        </Card>
      </div>
    </div>
  );
}

// =====================================================================================
// Encerramento do exercício
// =====================================================================================
function AbaEncerramento({ escolaId }: { escolaId: string }) {
  const { pode } = useAuth();
  const toast = useToast();
  const confirmar = useConfirmar();
  const lancamentos = useDB((s) => s.lancamentos);
  const encerramentos = useDB((s) => s.encerramentos);
  const contas = useDB((s) => s.contasContabeis);
  const daEscola = encerramentos.filter((e) => e.escolaId === escolaId).sort((a, b) => b.ano - a.ano);
  const encerrados = new Set(daEscola.map((e) => e.ano));
  const anoAtual = +hoje().slice(0, 4);
  const anos = useMemo(() => [...new Set([anoAtual, anoAtual - 1, ...lancamentos.filter((l) => l.escolaId === escolaId).map((l) => +l.data.slice(0, 4))])].filter((a) => !encerrados.has(a)).sort((a, b) => b - a),
    [lancamentos, escolaId, encerramentos]); // eslint-disable-line react-hooks/exhaustive-deps
  const [ano, setAno] = useState('');
  const [data, setData] = useState('');
  const [conta, setConta] = useState('');
  const analiticas = useMemo(() => contas.filter((c) => c.tipo === 'Analítica' && c.ativo).sort((a, b) => a.codigo.localeCompare(b.codigo, 'pt-BR', { numeric: true })), [contas]);
  const anoN = +ano;
  const res = ano ? resultadoPeriodo(escolaId, `${anoN}-01-01`, `${anoN}-12-31`) : undefined;
  function escolherAno(a: string) {
    setAno(a); setData(a ? `${a}-12-31` : '');
    if (a) {
      const r = resultadoPeriodo(escolaId, `${a}-01-01`, `${a}-12-31`);
      const sugerida = contaDoResultado(r.resultado);
      if (sugerida && !conta) setConta(sugerida.id);
    }
  }
  async function encerrar() {
    if (!ano || !data || !conta || !res) return;
    if (data.slice(0, 4) !== ano) { toast('Data fora do exercício', 'erro', `A data do encerramento deve ser em ${ano}.`); return; }
    const c = contas.find((x) => x.id === conta);
    if (!(await confirmar({
      titulo: `Encerrar exercício ${ano}`, confirmar: 'Encerrar Exercício',
      mensagem: <div className="space-y-2"><p>Receitas: <b className="text-positivo">{brl(res.receitas)}</b> • Despesas: <b className="text-danger">{brl(res.despesas)}</b></p>
        <p>Resultado: <b className={res.resultado >= 0 ? 'text-positivo' : 'text-danger'}>{brl(res.resultado)} ({res.resultado >= 0 ? 'superávit' : 'déficit'})</b>, transferido para <b>{c?.codigo} — {c?.nome}</b>.</p>
        <p className="text-xs text-gray-500">As contas de resultado do ano serão zeradas por um lançamento de fechamento em {dataBR(data)}. Para desfazer, exclua o encerramento nesta tela.</p></div>,
    }))) return;
    encerrarExercicio(escolaId, anoN, data, conta);
    toast(`Exercício ${ano} encerrado!`, 'sucesso', `Resultado de ${brl(res.resultado)} transferido para ${c?.codigo}`);
    setAno(''); setData(''); setConta('');
  }
  async function refazer(e: (typeof daEscola)[number]) {
    if (!(await confirmar({ titulo: `Refazer encerramento de ${e.ano}`, mensagem: 'O fechamento será refeito com os lançamentos atuais do ano, na mesma data. Se o resultado mudou de superávit para déficit, a conta de fechamento também muda.', confirmar: 'Refazer', perigo: false }))) return;
    refazerEncerramento(e.id);
    toast(`Encerramento de ${e.ano} refeito`);
  }
  async function excluir(id: string, a: number) {
    if (!(await confirmar({ titulo: 'Excluir encerramento', mensagem: <>O lançamento de fechamento de <b>{a}</b> será excluído e as contas de resultado voltam a mostrar os saldos do ano.</>, confirmar: 'Excluir' }))) return;
    excluirEncerramento(id);
    toast(`Encerramento de ${a} excluído`);
  }
  return (
    <Card title="Encerramento do Exercício">
      <Aviso tipo="warn" className="mb-4">O encerramento apura o resultado do ano e zera as contas de receitas e despesas. Depois dele, o sistema não aceita criar, alterar ou excluir lançamentos daquele ano. Confira antes se tudo foi registrado.</Aviso>
      {pode('contabilidade', 'editar') && <>
        <div className="grid gap-3 md:grid-cols-3">
          <Field label="Ano do Exercício" hint={daEscola.length ? `Anos já encerrados não aparecem na lista (${daEscola.map((e) => e.ano).join(', ')}).` : undefined}><Select value={ano} onChange={(e) => escolherAno(e.target.value)} placeholder="Selecione o ano">{anos.map((a) => <option key={a} value={a}>{a}</option>)}</Select></Field>
          <Field label="Data do encerramento"><Input type="date" value={data} onChange={(e) => setData(e.target.value)} /></Field>
          <Field label="Conta para fechamento"><Select value={conta} onChange={(e) => setConta(e.target.value)} placeholder="Selecione a conta">{analiticas.map((c) => <option key={c.id} value={c.id}>{c.codigo} – {c.nome}{c.codigo.startsWith('2.3') ? (c.contaDeficit ? ' (Déficit)' : ' (Superávit)') : ''}</option>)}</Select></Field>
        </div>
        {res && <p className="mt-3 text-sm">Resultado apurado em {ano}: <b className={res.resultado >= 0 ? 'text-positivo' : 'text-danger'}>{brl(res.resultado)}</b> <Badge tone={res.resultado >= 0 ? 'green' : 'red'}>{res.resultado >= 0 ? 'Superávit' : 'Déficit'}</Badge> <span className="text-xs text-gray-500">(receitas {brl(res.receitas)} − despesas {brl(res.despesas)})</span></p>}
        <Button className="mt-3" variant={ano && data && conta ? 'primary' : 'gray'} icon={<Lock size={14} />} disabled={!ano || !data || !conta} onClick={encerrar}>Encerrar Exercício</Button>
      </>}
      <div className="mt-6 rounded-lg bg-gray-50 p-4">
        <h3 className="mb-2 text-sm font-semibold text-gray-700">Exercícios já encerrados</h3>
        <DataTable dados={daEscola} compacta vazio="Nenhum exercício encerrado" colunas={[
          { chave: 'ano', titulo: 'Ano' },
          { chave: 'data', titulo: 'Data encerramento', render: (e) => dataBR(e.data) },
          { chave: 'conta', titulo: 'Conta para fechamento', render: (e) => { const c = contas.find((x) => x.id === e.contaId); return c ? `${c.codigo} – ${c.nome} (${c.contaDeficit ? 'Déficit' : 'Superávit'})` : '-'; } },
          { chave: 'lanc', titulo: 'Lançamento', render: (e) => { const l = db.achar('lancamentos', e.lancamentoId); return l ? `Nº ${l.numero}` : 'Sem movimento'; } },
          { chave: 'situacao', titulo: 'Situação', render: (e) => { const dif = foraDoFechamento(e); return Math.abs(dif) < 0.005 ? <Badge tone="green">Em dia</Badge> : <span title="Houve lançamentos no ano depois do encerramento"><Badge tone="yellow">Desatualizado: {brl(dif)}</Badge></span>; } },
          { chave: 'acoes', titulo: 'Ações', alinhar: 'right', render: (e) => (
            <div className="flex justify-end gap-2">
              {pode('contabilidade', 'editar') && Math.abs(foraDoFechamento(e)) >= 0.005 && <Button size="sm" onClick={() => refazer(e)}>Refazer</Button>}
              {pode('contabilidade', 'excluir') && <Button size="sm" variant="danger" onClick={() => excluir(e.id, e.ano)}>Excluir</Button>}
            </div>) },
        ]} />
      </div>
    </Card>
  );
}
