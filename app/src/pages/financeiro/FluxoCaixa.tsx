// Fluxo de Caixa: realizado e previsto por mês, com gráfico, movimentos de cada mês e exportação em PDF e Excel.
import { Fragment, useMemo, useState, type ReactNode } from 'react';
import { Bar, Line } from 'react-chartjs-2';
import { ArrowDownRight, ArrowUpRight, ChevronDown, ChevronRight, FileSpreadsheet, FileText, TriangleAlert, Wallet } from 'lucide-react';
import { useAuth } from '../../context/auth';
import { useToast } from '../../context/toast';
import { useDB } from '../../lib/db';
import { addMeses, brl, dataBR, hoje, nomeMes, soma } from '../../lib/format';
import { nomeConta } from '../../lib/financeiro';
import { fluxoDeCaixa, type PeriodoFluxo } from '../../lib/fluxo';
import { exportarExcel, exportarPDF } from '../../lib/arquivos';
import { Aviso, Badge, Button, Card, Field, Input, Select, StatCard, Vazio, cx, tomStatus } from '../../components/ui';
import { COR_ENTRADA, COR_SAIDA, moedaEixo } from '../../components/charts';

const primeiroDia = (meses: number) => addMeses(`${hoje().slice(0, 8)}01`, meses);
const ultimoDia = (meses: number) => { const [a, m] = primeiroDia(meses).split('-').map(Number); return `${primeiroDia(meses).slice(0, 8)}${String(new Date(a, m, 0).getDate()).padStart(2, '0')}`; };
/** Listras na cor da série: o previsto se distingue do realizado também sem depender da cor */
function listrado(cor: string) {
  const c = document.createElement('canvas');
  c.width = c.height = 8;
  const g = c.getContext('2d');
  if (!g) return cor;
  g.strokeStyle = cor; g.lineWidth = 2;
  g.beginPath(); g.moveTo(-2, 10); g.lineTo(10, -2); g.moveTo(-2, 2); g.lineTo(2, -2); g.moveTo(6, 10); g.lineTo(10, 6); g.stroke();
  return g.createPattern(c, 'repeat') || cor;
}
const COR_SALDO = '#eaf1f8';

/** Dois gráficos em vez de um: o saldo costuma ser muito maior que o movimento do mês e, no mesmo eixo, esconderia as barras */
function Graficos({ periodos }: { periodos: PeriodoFluxo[] }) {
  const mesAtual = hoje().slice(0, 7);
  const padroes = useMemo(() => ({ entrada: listrado(COR_ENTRADA), saida: listrado(COR_SAIDA) }), []);
  const labels = periodos.map((p) => nomeMes(p.mes));
  const barra = (label: string, data: number[], stack: string, cor: string, fundo: string | CanvasPattern) => ({ label, data, stack, backgroundColor: fundo, borderColor: cor, borderWidth: fundo === cor ? 0 : 1, borderRadius: 3, maxBarThickness: 24 });
  const Quadro = ({ titulo, sub, children }: { titulo: string; sub: string; children: ReactNode }) => (
    <div className="rounded-lg border border-linha p-4"><h3 className="text-sm font-semibold text-texto">{titulo}</h3><p className="mb-3 text-[11px] text-texto-3">{sub}</p><div className="h-60">{children}</div></div>
  );
  return (
    <div className="mb-4 grid gap-4 xl:grid-cols-2">
      {Quadro({ titulo: 'Entradas e saídas por mês', sub: 'Cor cheia: realizado. Listrado: previsto.', children: (
        <Bar data={{ labels, datasets: [
          barra('Entradas realizadas', periodos.map((p) => p.entradas), 'entrada', COR_ENTRADA, COR_ENTRADA), barra('Entradas previstas', periodos.map((p) => p.entradasPrev), 'entrada', COR_ENTRADA, padroes.entrada),
          barra('Saídas realizadas', periodos.map((p) => p.saidas), 'saida', COR_SAIDA, COR_SAIDA), barra('Saídas previstas', periodos.map((p) => p.saidasPrev), 'saida', COR_SAIDA, padroes.saida),
        ] }} options={{ responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, scales: { x: { grid: { display: false } }, y: { ticks: { callback: moedaEixo, maxTicksLimit: 6 } } },
          plugins: { legend: { position: 'bottom', labels: { boxWidth: 14, boxHeight: 10 } }, tooltip: { filter: (i) => Number(i.raw) !== 0, callbacks: { label: (c) => `${c.dataset.label}: ${brl(Number(c.raw))}` } } } }} />) })}
      {Quadro({ titulo: 'Saldo no fim de cada mês', sub: 'Linha tracejada: meses futuros, com o que está previsto.', children: (
        <Line data={{ labels, datasets: [{ label: 'Saldo final', data: periodos.map((p) => p.final), borderColor: COR_SALDO, backgroundColor: COR_SALDO, borderWidth: 2, pointRadius: 4, pointHoverRadius: 6, pointBorderColor: '#05253e', pointBorderWidth: 2,
          segment: { borderDash: (c) => (periodos[c.p1DataIndex]?.mes > mesAtual ? [5, 4] : undefined) } }] }}
          options={{ responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, scales: { x: { grid: { display: false } }, y: { beginAtZero: true, ticks: { callback: moedaEixo, maxTicksLimit: 6 } } },
            plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => `Saldo final: ${brl(Number(c.raw))}` } } } }} />) })}
    </div>
  );
}

export function AbaFluxoCaixa() {
  const { escola, escolaId } = useAuth();
  const toast = useToast();
  const contasB = useDB((s) => s.contasBancarias);
  const transacoes = useDB((s) => s.transacoes);
  const contasPagar = useDB((s) => s.contasPagar);
  const recursos = useDB((s) => s.recursosReceber);
  const [v, setV] = useState({ de: primeiroDia(-3), ate: ultimoDia(3), conta: '' });
  const [abertos, setAbertos] = useState<string[]>([hoje().slice(0, 7)]);
  const invalido = !v.de || !v.ate || v.de > v.ate;
  const f = useMemo(() => (invalido ? undefined : fluxoDeCaixa({ escolaId, contaId: v.conta || undefined, de: v.de, ate: v.ate })),
    [invalido, v, escolaId, contasB, transacoes, contasPagar, recursos]); // eslint-disable-line react-hooks/exhaustive-deps
  const tot = (k: 'entradas' | 'entradasPrev' | 'saidas' | 'saidasPrev') => soma(f?.periodos || [], (p) => p[k]);
  const periodo = `${dataBR(v.de)} a ${dataBR(v.ate)}`;
  const nomeDaConta = v.conta ? nomeConta(v.conta) : 'Todas as contas';
  const arquivo = `fluxo_caixa_${v.de.replace(/-/g, '')}_${v.ate.replace(/-/g, '')}`;

  function excel() {
    if (!f) return;
    exportarExcel(arquivo, [
      { nome: 'Fluxo de Caixa', linhas: [...f.periodos.map((p) => ({ Mês: nomeMes(p.mes), 'Saldo Inicial': p.inicial, 'Entradas Realizadas': p.entradas, 'Entradas Previstas': p.entradasPrev, 'Saídas Realizadas': p.saidas, 'Saídas Previstas': p.saidasPrev, 'Resultado do Mês': p.resultado, 'Saldo Final': p.final })),
        { Mês: 'TOTAL', 'Saldo Inicial': f.inicial, 'Entradas Realizadas': tot('entradas'), 'Entradas Previstas': tot('entradasPrev'), 'Saídas Realizadas': tot('saidas'), 'Saídas Previstas': tot('saidasPrev'), 'Resultado do Mês': soma(f.periodos, (p) => p.resultado), 'Saldo Final': f.final }] },
      { nome: 'Movimentos', linhas: f.periodos.flatMap((p) => p.movs).map((m) => ({ Data: dataBR(m.data), Situação: m.situacao, Tipo: m.tipo, Descrição: m.descricao, 'Fornecedor / Fonte': m.pessoa, Categoria: m.categoria, 'Venceu em': m.venceuEm ? dataBR(m.venceuEm) : '', Valor: m.tipo === 'Entrada' ? m.valor : -m.valor, Saldo: m.saldo })) },
      { nome: 'Parâmetros', linhas: [{ Campo: 'Escola', Valor: escola?.nome || '' }, { Campo: 'CNPJ', Valor: escola?.cnpj || '' }, { Campo: 'Período', Valor: periodo }, { Campo: 'Conta', Valor: nomeDaConta }, { Campo: 'Gerado em', Valor: new Date().toLocaleString('pt-BR') }] },
    ]);
    toast('Fluxo de caixa exportado');
  }
  function pdf() {
    if (!f) return;
    exportarPDF({
      titulo: 'Fluxo de Caixa', arquivo, paisagem: true, subtitulo: `${escola?.nome || ''} • Período: ${periodo} • ${nomeDaConta}`,
      colunas: ['Mês', 'Saldo Inicial', 'Entradas Realizadas', 'Entradas Previstas', 'Saídas Realizadas', 'Saídas Previstas', 'Resultado do Mês', 'Saldo Final'],
      linhas: [...f.periodos.map((p) => [nomeMes(p.mes), brl(p.inicial), brl(p.entradas), brl(p.entradasPrev), brl(p.saidas), brl(p.saidasPrev), brl(p.resultado), brl(p.final)]),
        ['TOTAL', brl(f.inicial), brl(tot('entradas')), brl(tot('entradasPrev')), brl(tot('saidas')), brl(tot('saidasPrev')), brl(soma(f.periodos, (p) => p.resultado)), brl(f.final)]],
      rodape: [`Previsto: contas a pagar e recursos a receber em aberto. O que já venceu entra na data de hoje.`],
    });
    toast('Fluxo de caixa exportado');
  }
  const alternar = (m: string) => setAbertos((a) => (a.includes(m) ? a.filter((x) => x !== m) : [...a, m]));
  const th = 'whitespace-nowrap p-2.5 text-[11px] font-semibold text-texto-2';
  const valor = (n: number, cor: string) => <td className={cx('whitespace-nowrap p-2.5 text-right tabular-nums', n ? cor : 'text-texto-3')}>{n ? brl(n) : '-'}</td>;
  return (
    <Card title="Fluxo de Caixa" subtitle="O que já entrou e saiu das contas e o que está previsto para os próximos meses.">
      <div className="mb-4 flex flex-wrap items-start gap-3">
        <Field label="Data Inicial" className="w-40"><Input type="date" value={v.de} onChange={(e) => setV({ ...v, de: e.target.value })} /></Field>
        <Field label="Data Final" className="w-40" error={invalido ? 'Confira o período' : undefined}><Input type="date" value={v.ate} onChange={(e) => setV({ ...v, ate: e.target.value })} /></Field>
        <Field label="Conta Bancária" className="w-72"><Select value={v.conta} onChange={(e) => setV({ ...v, conta: e.target.value })} placeholder="Todas as contas">{contasB.filter((c) => c.escolaId === escolaId).map((c) => <option key={c.id} value={c.id}>{nomeConta(c.id)} ({c.descricao})</option>)}</Select></Field>
        <div className="ml-auto flex gap-2 pt-5">
          <Button variant="outline" icon={<FileText size={14} />} disabled={!f} onClick={pdf}>Exportar PDF</Button>
          <Button variant="success" icon={<FileSpreadsheet size={14} />} disabled={!f} onClick={excel}>Exportar Excel</Button>
        </div>
      </div>
      {!f ? <Vazio texto="A data inicial precisa ser anterior à final" /> : <>
        <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard titulo="Saldo Inicial" icon={<Wallet size={18} />} valor={brl(f.inicial)} sub={`Em ${dataBR(v.de)}`} />
          <StatCard cor="blue" titulo="Entradas" icon={<ArrowUpRight size={18} />} valor={brl(tot('entradas') + tot('entradasPrev'))} sub={`${brl(tot('entradasPrev'))} ainda previstos`} />
          <StatCard cor="red" titulo="Saídas" icon={<ArrowDownRight size={18} />} valor={brl(tot('saidas') + tot('saidasPrev'))} sub={`${brl(tot('saidasPrev'))} ainda previstos`} />
          <StatCard titulo="Saldo Final" icon={<Wallet size={18} />} valor={<span className={f.final < 0 ? 'text-danger' : undefined}>{brl(f.final)}</span>} sub={`Em ${dataBR(v.ate)}, com o previsto`} />
        </div>
        {f.menor && f.menor.saldo < 0 && <Aviso tipo="erro" className="mb-4" titulo="O saldo fica negativo">O menor saldo do período é {brl(f.menor.saldo)}, em {dataBR(f.menor.data)}.</Aviso>}
        {v.conta && <Aviso className="mb-4">Contas a pagar e recursos a receber ainda não têm conta bancária definida. Por isso, o previsto só aparece em Todas as contas.</Aviso>}
        {f.atrasados > 0 && <Aviso tipo="warn" className="mb-4">{f.atrasados === 1 ? '1 item em aberto já venceu e entrou' : `${f.atrasados} itens em aberto já venceram e entraram`} na data de hoje.</Aviso>}
        <Graficos periodos={f.periodos} />
        <div className="overflow-x-auto rounded-lg border border-linha">
          <table className="w-full text-[13px]">
            <thead className="bg-painel-2"><tr><th className={cx(th, 'text-left')}>Mês</th><th className={cx(th, 'text-right')}>Saldo Inicial</th><th className={cx(th, 'text-right')}>Entradas Realizadas</th><th className={cx(th, 'text-right')}>Entradas Previstas</th><th className={cx(th, 'text-right')}>Saídas Realizadas</th><th className={cx(th, 'text-right')}>Saídas Previstas</th><th className={cx(th, 'text-right')}>Resultado</th><th className={cx(th, 'text-right')}>Saldo Final</th></tr></thead>
            <tbody>
              {f.periodos.map((p) => {
                const aberto = abertos.includes(p.mes);
                return (
                  <Fragment key={p.mes}>
                    <tr className="border-t border-linha/70">
                      <td className="p-2.5"><button type="button" aria-expanded={aberto} disabled={!p.movs.length} onClick={() => alternar(p.mes)} className="inline-flex items-center gap-1 whitespace-nowrap font-semibold text-texto disabled:text-texto-3">
                        {aberto && p.movs.length ? <ChevronDown size={14} /> : <ChevronRight size={14} className={cx(!p.movs.length && 'invisible')} />}{nomeMes(p.mes)}{p.mes === hoje().slice(0, 7) && <Badge tone="green" className="ml-1">Mês atual</Badge>}</button></td>
                      <td className="whitespace-nowrap p-2.5 text-right tabular-nums text-texto-2">{brl(p.inicial)}</td>
                      {valor(p.entradas, 'text-positivo')}{valor(p.entradasPrev, 'text-positivo')}{valor(p.saidas, 'text-danger')}{valor(p.saidasPrev, 'text-danger')}
                      <td className={cx('whitespace-nowrap p-2.5 text-right tabular-nums', p.resultado < 0 ? 'text-danger' : 'text-texto-2')}>{brl(p.resultado)}</td>
                      <td className={cx('whitespace-nowrap p-2.5 text-right font-bold tabular-nums', p.final < 0 ? 'text-danger' : 'text-texto')}>{brl(p.final)}</td>
                    </tr>
                    {aberto && p.movs.length > 0 && (
                      <tr className="bg-fundo/50"><td colSpan={8} className="px-3 pb-3">
                        <table className="w-full text-xs">
                          <thead className="text-texto-3"><tr><th className="p-1.5 text-left font-semibold">Data</th><th className="p-1.5 text-left font-semibold">Descrição</th><th className="p-1.5 text-left font-semibold">Categoria</th><th className="p-1.5 text-left font-semibold">Situação</th><th className="p-1.5 text-right font-semibold">Valor</th><th className="p-1.5 text-right font-semibold">Saldo</th></tr></thead>
                          <tbody>{p.movs.map((m) => (
                            <tr key={`${m.situacao}${m.id}`} className="border-t border-linha/50 text-texto-2">
                              <td className="whitespace-nowrap p-1.5">{dataBR(m.data)}</td>
                              <td className="p-1.5"><span className="text-texto">{m.descricao}</span>{m.pessoa && <span className="text-texto-3"> • {m.pessoa}</span>}</td>
                              <td className="p-1.5">{m.categoria}</td>
                              <td className="p-1.5"><Badge tone={m.situacao === 'Realizado' ? 'green' : tomStatus('Pendente')} icon={m.venceuEm ? <TriangleAlert size={10} /> : undefined}>{m.venceuEm ? `Venceu em ${dataBR(m.venceuEm)}` : m.situacao}</Badge></td>
                              <td className={cx('whitespace-nowrap p-1.5 text-right font-semibold tabular-nums', m.tipo === 'Entrada' ? 'text-positivo' : 'text-danger')}>{m.tipo === 'Entrada' ? '+' : '−'} {brl(m.valor)}</td>
                              <td className={cx('whitespace-nowrap p-1.5 text-right tabular-nums', m.saldo < 0 && 'text-danger')}>{brl(m.saldo)}</td>
                            </tr>
                          ))}</tbody>
                        </table>
                      </td></tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[11px] text-texto-3">Relatório gerencial. O previsto usa as contas a pagar e os recursos a receber em aberto.</p>
      </>}
    </Card>
  );
}
