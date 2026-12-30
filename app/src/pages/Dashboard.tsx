import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Doughnut, Line } from 'react-chartjs-2';
import { ChartPie, CircleDollarSign, DollarSign, FileText, Package, PackagePlus, TrendingDown, TrendingUp, Upload } from 'lucide-react';
import { COR_ENTRADA, COR_SAIDA, PALETA, moedaEixo } from '../components/charts';
import { useAuth } from '../context/auth';
import { useDB } from '../lib/db';
import { addMeses, brl, hoje, mesAno, nomeMes, soma } from '../lib/format';
import { contratoIncompleto } from '../lib/planejamento';
import { cx } from '../components/ui';

function Atalho({ icone, titulo, sub, onClick }: { icone: React.ReactNode; titulo: string; sub: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="group flex items-center gap-3 rounded-xl border border-linha bg-painel px-4 py-3.5 text-left transition-colors hover:border-linha-forte hover:bg-painel-2">
      <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-green-300 bg-green-50 text-agua transition-colors group-hover:border-agua">{icone}</span>
      <span><span className="block text-sm font-semibold text-texto">{titulo}</span><span className="block text-[11px] text-texto-3">{sub}</span></span>
    </button>
  );
}
const TOM_BLOCO = {
  tinta: { valor: 'text-texto', chip: 'border-linha-forte bg-painel-2 text-texto-2' },
  azul: { valor: 'text-positivo', chip: 'border-blue-300 bg-blue-50 text-blue-700' },
  vermelho: { valor: 'text-danger', chip: 'border-red-300 bg-red-50 text-red-700' },
};
function Bloco({ titulo, valor, sub, icone, tom = 'tinta' }: { titulo: string; valor: React.ReactNode; sub: React.ReactNode; icone: React.ReactNode; tom?: keyof typeof TOM_BLOCO }) {
  return (
    <div className="rounded-xl border border-linha bg-painel p-5">
      <div className="flex items-start justify-between">
        <p className="text-sm font-semibold text-texto-2">{titulo}</p>
        <span className={cx('flex h-9 w-9 items-center justify-center rounded-lg border', TOM_BLOCO[tom].chip)}>{icone}</span>
      </div>
      <p className={cx('fonte-titulo mt-1 text-[28px] font-bold tabular-nums', TOM_BLOCO[tom].valor)}>{valor}</p>
      <p className="mt-1 text-[11px] text-texto-3">{sub}</p>
    </div>
  );
}

export default function Dashboard() {
  const nav = useNavigate();
  const { doEscopo } = useAuth();
  const contratos = useDB((s) => s.contratos);
  const lotes = useDB((s) => s.lotes);
  const transacoes = useDB((s) => s.transacoes);
  const tiposDespesa = useDB((s) => s.tiposDespesa);
  const H = hoje();

  const dados = useMemo(() => {
    const meses = Array.from({ length: 6 }, (_, i) => mesAno(addMeses(H.slice(0, 7) + '-01', i - 5)));
    const ts = doEscopo(transacoes).filter((t) => t.origem.tipo !== 'transferencia');
    const porMes = meses.map((m) => {
      const doMes = ts.filter((t) => mesAno(t.data) === m);
      return { m, rec: soma(doMes.filter((t) => t.tipo === 'Crédito'), (t) => t.valor), desp: soma(doMes.filter((t) => t.tipo === 'Débito'), (t) => t.valor) };
    });
    const resultado = porMes.map((x) => x.rec - x.desp);
    const pagos = ts.filter((t) => t.tipo === 'Débito' && meses.includes(mesAno(t.data)));
    const porTipo = new Map<string, number>();
    pagos.forEach((t) => {
      const nome = tiposDespesa.find((d) => d.id === t.tipoDespesaId)?.nome || 'Outros';
      porTipo.set(nome, (porTipo.get(nome) || 0) + t.valor);
    });
    return {
      meses, porMes, porTipo: [...porTipo.entries()],
      superavit: soma(resultado.filter((r) => r > 0), (r) => r), deficit: Math.abs(soma(resultado.filter((r) => r < 0), (r) => r)),
      pagosPeriodo: soma(pagos, (t) => t.valor),
      ativos: doEscopo(contratos).filter((c) => c.inicioVigencia <= H && c.fimVigencia >= H && !contratoIncompleto(c)).length,
      produtos: new Set(doEscopo(lotes).filter((l) => l.saldo > 0).map((l) => l.produtoId || l.codigo)).size,
    };
  }, [contratos, lotes, transacoes, tiposDespesa, doEscopo, H]);

  return (
    <div className="space-y-5 pt-2">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Atalho icone={<FileText size={17} />} titulo="Novo Contrato" sub="Cadastrar novo contrato" onClick={() => nav('/contratos?novo=1')} />
        <Atalho icone={<PackagePlus size={17} />} titulo="Registrar Produto" sub="Adicionar novo produto" onClick={() => nav('/produtos?novo=1')} />
        <Atalho icone={<Upload size={17} />} titulo="Importar Nota" sub="Importar Nota XML" onClick={() => nav('/estoque?xml=1')} />
        <Atalho icone={<DollarSign size={17} />} titulo="Financeiro" sub="Gestão financeira" onClick={() => nav('/financeiro')} />
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Bloco titulo="Contratos Ativos" valor={dados.ativos} sub="Contratos vigentes cadastrados no sistema" icone={<FileText size={17} />} />
        <Bloco titulo="Produtos em Estoque" valor={dados.produtos} sub="Produtos com saldo no estoque" icone={<Package size={17} />} />
        <Bloco titulo="Total Superávit" valor={brl(dados.superavit)} sub={<span className="flex items-center gap-1 text-positivo"><TrendingUp size={12} />Últimos 6 meses</span>} icone={<CircleDollarSign size={17} />} tom="azul" />
        <Bloco titulo="Total Déficit" valor={brl(dados.deficit)} sub={<span className="flex items-center gap-1 text-danger"><TrendingDown size={12} />Últimos 6 meses</span>} icone={<CircleDollarSign size={17} />} tom="vermelho" />
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <section className="rounded-xl border border-linha bg-painel p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-texto"><TrendingUp size={16} className="text-agua" />Receitas vs Despesas</h2>
          <p className="mb-3 text-[11px] text-texto-3">Pagamentos feitos no período: <b className="text-texto-2">{brl(dados.pagosPeriodo)}</b></p>
          <div className="h-64">
            <Line options={{ responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, scales: { y: { ticks: { callback: moedaEixo } } }, plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: (c) => `${c.dataset.label}: ${brl(Number(c.raw))}` } } } }}
              data={{ labels: dados.meses.map(nomeMes), datasets: [
                { label: 'Receitas', data: dados.porMes.map((x) => x.rec), borderColor: COR_ENTRADA, backgroundColor: 'rgba(125,182,254,.12)', pointBackgroundColor: COR_ENTRADA, fill: true, tension: 0.35 },
                { label: 'Despesas', data: dados.porMes.map((x) => x.desp), borderColor: COR_SAIDA, backgroundColor: 'rgba(255,141,135,.08)', pointBackgroundColor: COR_SAIDA, fill: true, tension: 0.35 },
              ] }} />
          </div>
        </section>
        <section className="rounded-xl border border-linha bg-painel p-5">
          <h2 className="mb-1 flex items-center gap-2 text-sm font-semibold text-texto"><ChartPie size={16} className="text-agua" />Distribuição Financeira</h2>
          <p className="mb-3 text-[11px] text-texto-3">Despesas pagas por tipo nos últimos 6 meses</p>
          <div className="h-64">
            {dados.porTipo.length ? (
              <Doughnut options={{ responsive: true, maintainAspectRatio: false, cutout: '58%', plugins: { legend: { position: 'right' }, tooltip: { callbacks: { label: (c) => `${c.label}: ${brl(Number(c.raw))}` } } } }}
                data={{ labels: dados.porTipo.map(([n]) => n), datasets: [{ data: dados.porTipo.map(([, v]) => v), backgroundColor: PALETA, borderColor: '#05253e', borderWidth: 3 }] }} />
            ) : <p className="pt-20 text-center text-xs text-texto-3">Nenhum pagamento no período</p>}
          </div>
        </section>
      </div>
    </div>
  );
}
