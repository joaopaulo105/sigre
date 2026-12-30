// Relatórios contábeis: Balancete, Balanço Patrimonial (ITG 2002), DRE e Livro Razão — com exportação PDF/Excel.
import { useMemo, useState } from 'react';
import { FileSpreadsheet, FileText } from 'lucide-react';
import { useAuth } from '../../context/auth';
import { useToast } from '../../context/toast';
import { db, useDB } from '../../lib/db';
import { brl, dataBR, hoje, round2, soma } from '../../lib/format';
import { balancete, livroRazao, type LinhaSaldo } from '../../lib/contabil';
import { exportarExcel, exportarPDF } from '../../lib/arquivos';
import { Button, Card, Checkbox, Field, Input, Select, cx } from '../../components/ui';

type Rel = 'balancete' | 'balanco' | 'dre' | 'razao';
const NOMES: Record<Rel, string> = { balancete: 'Balancete por Período', balanco: 'Balanço Patrimonial (ITG 2002)', dre: 'DRE (Contas de Resultado)', razao: 'Livro Razão' };
const VAZIO: Record<Rel, string> = {
  balancete: 'Defina o período e clique em Gerar Relatório para exibir o balancete.',
  balanco: 'Defina o período e clique em Gerar Relatório para exibir o Balanço Patrimonial.',
  dre: 'Defina o período e clique em Gerar Relatório para exibir a DRE (Contas de Resultado).',
  razao: 'Selecione uma conta (ou Todas as contas), defina o período e clique em Gerar Relatório para exibir o Livro Razão.',
};
const zerada = (l: LinhaSaldo) => !l.anterior && !l.debitos && !l.creditos && !l.atual;
const inicioAno = () => `${hoje().slice(0, 4)}-01-01`;
const inicioMes = () => `${hoje().slice(0, 7)}-01`;
const fimMes = () => { const d = new Date(+hoje().slice(0, 4), +hoje().slice(5, 7), 0); return `${hoje().slice(0, 7)}-${String(d.getDate()).padStart(2, '0')}`; };

/** Coluna com o número do lançamento: é um número de controle, nunca um valor em reais */
const NUMERO_LANC = 'Nº. do Lanç.';

type Resultado =
  | { tipo: 'balancete'; linhas: LinhaSaldo[] }
  | { tipo: 'balanco'; ativo: LinhaSaldo[]; passivo: LinhaSaldo[]; totalAtivo: number; totalPassivo: number; abertos: { rotulo: string; valor: number }[] }
  | { tipo: 'dre'; receitas: LinhaSaldo[]; despesas: LinhaSaldo[]; totalRec: number; totalDesp: number }
  | { tipo: 'razao'; contas: ReturnType<typeof livroRazao> };

export function AbaRelatorios({ escolaId }: { escolaId: string }) {
  const { escola } = useAuth();
  const toast = useToast();
  const contas = useDB((s) => s.contasContabeis);
  const [rel, setRel] = useState<Rel>('balancete');
  const [de, setDe] = useState(inicioMes());
  const [ate, setAte] = useState(fimMes());
  const [ocultar, setOcultar] = useState(false);
  const [conta, setConta] = useState('');
  const [res, setRes] = useState<{ r: Resultado; de: string; ate: string; ocultar: boolean } | null>(null);
  const ordenadas = useMemo(() => [...contas].sort((a, b) => a.codigo.localeCompare(b.codigo, 'pt-BR', { numeric: true })), [contas]);
  const nomeEscola = db.achar('escolas', escolaId)?.nome || escola?.nome || '';

  /** DRE e Balanço abrem no exercício inteiro (o resultado dos dois precisa bater); os outros, no mês atual */
  function trocarRelatorio(novo: Rel) {
    setRel(novo); setRes(null);
    setDe(novo === 'dre' || novo === 'balanco' ? inicioAno() : inicioMes());
    setAte(fimMes());
  }
  function gerar() {
    if (de && ate && de > ate) { toast('Período inválido', 'erro', 'A data inicial é maior que a final.'); return; }
    if (rel === 'razao' && !conta) { toast('Selecione a conta', 'erro', 'Escolha uma conta ou "Todas as contas".'); return; }
    let r: Resultado;
    if (rel === 'balancete') r = { tipo: 'balancete', linhas: balancete(escolaId, de, ate) };
    else if (rel === 'balanco') {
      const linhas = balancete(escolaId, undefined, ate);
      const ativo = linhas.filter((l) => l.conta.classe === '1');
      const passivo = linhas.filter((l) => ['2', '3'].includes(l.conta.classe));
      const raiz = (ls: LinhaSaldo[]) => soma(ls.filter((l) => l.nivel === 0), (l) => l.atual);
      // Receitas e despesas ainda não encerradas entram no patrimônio social como resultado do exercício
      const semFechamento = (ls: LinhaSaldo[]) => soma(ls.filter((l) => l.conta.tipo === 'Analítica' && ['4', '5', '6'].includes(l.conta.classe)), (l) => l.creditos - l.debitos);
      const ano = (ate || hoje()).slice(0, 4);
      const total = semFechamento(linhas), doAno = semFechamento(balancete(escolaId, `${ano}-01-01`, ate));
      const abertos = [{ rotulo: `Resultado de anos anteriores a ${ano} não encerrado`, valor: round2(total - doAno) }, { rotulo: `Resultado do exercício ${ano} não encerrado`, valor: doAno }].filter((x) => Math.abs(x.valor) >= 0.005);
      r = { tipo: 'balanco', ativo, passivo, totalAtivo: raiz(ativo), totalPassivo: round2(raiz(passivo) + total), abertos };
    } else if (rel === 'dre') {
      const linhas = balancete(escolaId, de, ate, { ignorarEncerramento: true });
      const receitas = linhas.filter((l) => l.conta.classe === '4').map((l) => ({ ...l, atual: round2(l.creditos - l.debitos) }));
      const despesas = linhas.filter((l) => ['5', '6'].includes(l.conta.classe)).map((l) => ({ ...l, atual: round2(l.debitos - l.creditos) }));
      r = { tipo: 'dre', receitas, despesas, totalRec: soma(receitas.filter((l) => l.conta.tipo === 'Analítica'), (l) => l.atual), totalDesp: soma(despesas.filter((l) => l.conta.tipo === 'Analítica'), (l) => l.atual) };
    } else r = { tipo: 'razao', contas: livroRazao(escolaId, conta as string, de, ate) };
    setRes({ r, de, ate, ocultar });
  }

  const periodo = res ? `${res.de ? dataBR(res.de) : 'início'} a ${res.ate ? dataBR(res.ate) : 'hoje'}` : '';
  function exportar(formato: 'pdf' | 'xlsx') {
    if (!res) return;
    const r = res.r;
    const titulo = NOMES[r.tipo];
    const arquivo = `${r.tipo}_${(res.de || 'inicio').replace(/-/g, '')}_${(res.ate || 'hoje').replace(/-/g, '')}`;
    const vis = (ls: LinhaSaldo[]) => (res.ocultar ? ls.filter((l) => !zerada(l)) : ls);
    let colunas: string[] = []; let linhas: (string | number)[][] = []; let rodape: string[] = [];
    if (r.tipo === 'balancete') {
      colunas = ['Código', 'Conta', 'Saldo Anterior', 'Débitos', 'Créditos', 'Saldo Atual'];
      linhas = vis(r.linhas).map((l) => [l.conta.codigo, `${'  '.repeat(l.nivel)}${l.conta.nome}`, l.anterior, l.debitos, l.creditos, l.atual]);
      const an = r.linhas.filter((l) => l.conta.tipo === 'Analítica');
      rodape = [`Totais: Débitos ${brl(soma(an, (l) => l.debitos))} • Créditos ${brl(soma(an, (l) => l.creditos))}`];
    } else if (r.tipo === 'balanco') {
      colunas = ['Código', 'Conta', 'Saldo'];
      linhas = [['', 'ATIVO', ''], ...vis(r.ativo).map((l) => [l.conta.codigo, `${'  '.repeat(l.nivel)}${l.conta.nome}`, l.atual]), ['', 'Total do Ativo', r.totalAtivo], ['', '', ''],
        ['', 'PASSIVO E PATRIMÔNIO SOCIAL', ''], ...vis(r.passivo).map((l) => [l.conta.codigo, `${'  '.repeat(l.nivel)}${l.conta.nome}`, l.atual]),
        ...r.abertos.map((x) => ['', `${x.rotulo} (${x.valor >= 0 ? 'superávit' : 'déficit'})`, x.valor] as (string | number)[]),
        ['', 'Total do Passivo + Patrimônio Social', r.totalPassivo]];
      rodape = [Math.abs(r.totalAtivo - r.totalPassivo) < 0.005 ? 'Ativo = Passivo + Patrimônio Social' : `Diferença: ${brl(r.totalAtivo - r.totalPassivo)}`];
    } else if (r.tipo === 'dre') {
      colunas = ['Código', 'Conta', 'Valor'];
      const v2 = (ls: LinhaSaldo[]) => (res.ocultar ? ls.filter((l) => l.atual) : ls);
      linhas = [['', 'RECEITAS', ''], ...v2(r.receitas).map((l) => [l.conta.codigo, `${'  '.repeat(l.nivel)}${l.conta.nome}`, l.atual]), ['', 'Total das Receitas', r.totalRec], ['', '', ''],
        ['', 'DESPESAS E CUSTOS', ''], ...v2(r.despesas).map((l) => [l.conta.codigo, `${'  '.repeat(l.nivel)}${l.conta.nome}`, l.atual]), ['', 'Total das Despesas', r.totalDesp], ['', '', ''],
        ['', `RESULTADO DO PERÍODO (${r.totalRec - r.totalDesp >= 0 ? 'Superávit' : 'Déficit'})`, round2(r.totalRec - r.totalDesp)]];
    } else {
      colunas = ['Conta', 'Data', NUMERO_LANC, 'Histórico', 'Débito', 'Crédito', 'Saldo'];
      linhas = r.contas.flatMap((c) => [[`${c.conta.codigo} - ${c.conta.nome}`, '', '', 'Saldo anterior', '', '', c.anterior] as (string | number)[],
        ...c.linhas.map((l) => ['', dataBR(l.data), l.numero, l.historico, l.debito || '', l.credito || '', l.saldo]), ['', '', '', 'Saldo final', '', '', c.final]]);
    }
    if (formato === 'xlsx') {
      exportarExcel(arquivo, [{ nome: titulo.slice(0, 30), linhas: linhas.map((l) => Object.fromEntries(colunas.map((c, i) => [c, l[i]]))) }]);
    } else {
      exportarPDF({ titulo, arquivo, subtitulo: `${nomeEscola} • Período: ${periodo}`, colunas, linhas: linhas.map((l) => l.map((x, i) => (typeof x === 'number' && colunas[i] !== NUMERO_LANC ? brl(x) : x))), rodape, minimos: r.tipo === 'razao' ? { 2: 60 } : undefined, paisagem: r.tipo === 'razao' || r.tipo === 'balancete' });
    }
    toast(`${titulo} exportado`);
  }

  return (
    <Card title="Relatórios Contábeis">
      <div className="mb-4 flex flex-wrap items-end gap-3 rounded-lg border border-gray-200 bg-gray-50/60 p-4">
        <Field label="Relatório" className="w-60"><Select value={rel} onChange={(e) => trocarRelatorio(e.target.value as Rel)}>{(Object.keys(NOMES) as Rel[]).map((k) => <option key={k} value={k}>{NOMES[k]}</option>)}</Select></Field>
        {rel === 'razao' && (
          <Field label="Conta" className="w-72"><Select value={conta} onChange={(e) => setConta(e.target.value)} placeholder="Selecione a conta"><option value="todas">Todas as contas</option>{ordenadas.map((c) => <option key={c.id} value={c.id} disabled={c.tipo === 'Sintética'}>{' '.repeat((c.codigo.split('.').length - 1) * 2)}{c.codigo} — {c.nome}</option>)}</Select></Field>
        )}
        <Field label={rel === 'balanco' ? 'Data inicial (informativa)' : 'Data inicial'} className="w-40"><Input type="date" value={de} onChange={(e) => setDe(e.target.value)} /></Field>
        <Field label={rel === 'balanco' ? 'Posição em' : 'Data final'} className="w-40"><Input type="date" value={ate} onChange={(e) => setAte(e.target.value)} /></Field>
        {rel !== 'razao' && <Checkbox label="Ocultar contas com saldo zero" checked={ocultar} onChange={setOcultar} />}
        <Button className="ml-auto" icon={<FileText size={15} />} onClick={gerar}>Gerar Relatório</Button>
      </div>
      {!res ? (
        <div className="rounded-lg border border-dashed border-gray-300 py-10 text-center text-sm text-gray-500">{VAZIO[rel]}</div>
      ) : (
        <>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div><h3 className="text-[15px] font-bold text-navy-900">{NOMES[res.r.tipo]}</h3><p className="text-xs text-gray-500">{nomeEscola} • {res.r.tipo === 'balanco' ? `Posição em ${res.ate ? dataBR(res.ate) : 'hoje'}` : `Período: ${periodo}`}</p></div>
            <div className="flex gap-2"><Button variant="outline" icon={<FileText size={14} />} onClick={() => exportar('pdf')}>Exportar PDF</Button><Button variant="success" icon={<FileSpreadsheet size={14} />} onClick={() => exportar('xlsx')}>Exportar Excel</Button></div>
          </div>
          {res.r.tipo === 'balancete' && <TabelaBalancete linhas={res.ocultar ? res.r.linhas.filter((l) => !zerada(l)) : res.r.linhas} todas={res.r.linhas} />}
          {res.r.tipo === 'balanco' && <Balanco r={res.r} ocultar={res.ocultar} />}
          {res.r.tipo === 'dre' && <Dre r={res.r} ocultar={res.ocultar} />}
          {res.r.tipo === 'razao' && <Razao contas={res.r.contas} />}
        </>
      )}
    </Card>
  );
}

const th = 'p-2 text-left text-xs font-semibold text-gray-600';
const linhaConta = (l: LinhaSaldo) => cx('border-t border-gray-100', l.conta.tipo === 'Sintética' && 'bg-gray-50/80 font-semibold', l.nivel === 0 && 'bg-navy-100/60 font-bold text-navy-900');
const NomeConta = ({ l }: { l: LinhaSaldo }) => <span style={{ paddingLeft: `${l.nivel * 14}px` }}>{l.conta.nome}</span>;
const Valor = ({ v, cor }: { v: number; cor?: boolean }) => <span className={cx('whitespace-nowrap', cor && (v < 0 ? 'text-danger' : v > 0 ? 'text-gray-900' : 'text-gray-400'))}>{brl(v)}</span>;

function TabelaBalancete({ linhas, todas }: { linhas: LinhaSaldo[]; todas: LinhaSaldo[] }) {
  const an = todas.filter((l) => l.conta.tipo === 'Analítica');
  const d = soma(an, (l) => l.debitos), c = soma(an, (l) => l.creditos);
  return (
    <div className="overflow-x-auto rounded-lg border border-gray-200">
      <table className="w-full text-sm">
        <thead className="bg-gray-50"><tr><th className={th}>Código</th><th className={th}>Conta</th><th className={cx(th, 'text-right')}>Saldo Anterior</th><th className={cx(th, 'text-right')}>Débitos</th><th className={cx(th, 'text-right')}>Créditos</th><th className={cx(th, 'text-right')}>Saldo Atual</th></tr></thead>
        <tbody>{linhas.map((l) => (
          <tr key={l.conta.id} className={linhaConta(l)}>
            <td className="p-2 font-mono text-xs">{l.conta.codigo}</td><td className="p-2"><NomeConta l={l} /></td>
            <td className="p-2 text-right"><Valor v={l.anterior} cor /></td><td className="p-2 text-right text-danger">{brl(l.debitos)}</td><td className="p-2 text-right text-positivo">{brl(l.creditos)}</td><td className="p-2 text-right font-semibold"><Valor v={l.atual} cor /></td>
          </tr>
        ))}</tbody>
        <tfoot className="border-t-2 border-gray-300 bg-gray-50 font-bold"><tr><td className="p-2" colSpan={3}>Totais (contas analíticas)</td><td className="p-2 text-right text-danger">{brl(d)}</td><td className="p-2 text-right text-positivo">{brl(c)}</td>
          <td className={cx('p-2 text-right text-xs', Math.abs(d - c) < 0.005 ? 'text-ok' : 'text-danger')}>{Math.abs(d - c) < 0.005 ? 'Débitos = Créditos' : `Diferença ${brl(d - c)}`}</td></tr></tfoot>
      </table>
    </div>
  );
}
function Bloco({ titulo, linhas, total, rotuloTotal, extra }: { titulo: string; linhas: LinhaSaldo[]; total: number; rotuloTotal: string; extra?: React.ReactNode }) {
  return (
    <div className="overflow-hidden rounded-lg border border-gray-200">
      <div className="border-b border-linha bg-painel-2 px-3 py-2 text-sm font-semibold text-texto">{titulo}</div>
      <table className="w-full text-sm">
        <tbody>{linhas.map((l) => <tr key={l.conta.id} className={linhaConta(l)}><td className="w-36 p-2 font-mono text-xs">{l.conta.codigo}</td><td className="p-2"><NomeConta l={l} /></td><td className="p-2 text-right"><Valor v={l.atual} cor /></td></tr>)}
          {extra}</tbody>
        <tfoot className="border-t-2 border-gray-300 bg-gray-50 font-bold"><tr><td className="p-2" colSpan={2}>{rotuloTotal}</td><td className="p-2 text-right">{brl(total)}</td></tr></tfoot>
      </table>
    </div>
  );
}
function Balanco({ r, ocultar }: { r: Extract<Resultado, { tipo: 'balanco' }>; ocultar: boolean }) {
  const vis = (ls: LinhaSaldo[]) => (ocultar ? ls.filter((l) => !zerada(l)) : ls);
  const ok = Math.abs(r.totalAtivo - r.totalPassivo) < 0.005;
  return (
    <>
      <div className="grid gap-4 xl:grid-cols-2">
        <Bloco titulo="ATIVO" linhas={vis(r.ativo)} total={r.totalAtivo} rotuloTotal="Total do Ativo" />
        <Bloco titulo="PASSIVO E PATRIMÔNIO SOCIAL" linhas={vis(r.passivo)} total={r.totalPassivo} rotuloTotal="Total do Passivo + Patrimônio Social"
          extra={r.abertos.map((x) => <tr key={x.rotulo} className="border-t border-gray-100 bg-yellow-50/70"><td className="p-2" /><td className="p-2 italic">{x.rotulo} ({x.valor >= 0 ? 'superávit' : 'déficit'})</td><td className="p-2 text-right"><Valor v={x.valor} cor /></td></tr>)} />
      </div>
      <p className={cx('mt-3 text-center text-xs font-semibold', ok ? 'text-ok' : 'text-danger')}>{ok ? 'Ativo = Passivo + Patrimônio Social' : `Diferença entre Ativo e Passivo + PS: ${brl(r.totalAtivo - r.totalPassivo)}`}</p>
      <p className="mt-1 text-center text-[11px] text-gray-500">Estrutura conforme a ITG 2002 – Entidade sem Finalidade de Lucros.</p>
    </>
  );
}
function Dre({ r, ocultar }: { r: Extract<Resultado, { tipo: 'dre' }>; ocultar: boolean }) {
  const vis = (ls: LinhaSaldo[]) => (ocultar ? ls.filter((l) => l.atual) : ls);
  const res = round2(r.totalRec - r.totalDesp);
  return (
    <div className="space-y-4">
      <Bloco titulo="RECEITAS" linhas={vis(r.receitas)} total={r.totalRec} rotuloTotal="Total das Receitas" />
      <Bloco titulo="DESPESAS E CUSTOS" linhas={vis(r.despesas)} total={r.totalDesp} rotuloTotal="Total das Despesas e Custos" />
      <div className={cx('flex items-center justify-between rounded-lg border-2 px-4 py-3 text-base font-bold', res >= 0 ? 'border-blue-300 bg-blue-50 text-positivo' : 'border-red-300 bg-red-50 text-danger')}>
        <span>Resultado do Período ({res >= 0 ? 'Superávit' : 'Déficit'})</span><span>{brl(res)}</span>
      </div>
    </div>
  );
}
function Razao({ contas }: { contas: ReturnType<typeof livroRazao> }) {
  if (!contas.length) return <div className="rounded-lg border border-dashed border-gray-300 py-10 text-center text-sm text-gray-500">Nenhuma movimentação no período.</div>;
  return (
    <div className="space-y-4">
      {contas.map((c) => (
        <div key={c.conta.id} className="overflow-hidden rounded-lg border border-gray-200">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-linha bg-painel-2 px-3 py-2 text-sm text-texto"><b>{c.conta.codigo} — {c.conta.nome}</b><span className="text-xs opacity-80">Natureza {c.conta.natureza}</span></div>
          <table className="w-full text-sm">
            <thead className="bg-gray-50"><tr><th className={th}>Data</th><th className={cx(th, 'whitespace-nowrap')}>{NUMERO_LANC}</th><th className={th}>Histórico</th><th className={cx(th, 'text-right')}>Débito</th><th className={cx(th, 'text-right')}>Crédito</th><th className={cx(th, 'text-right')}>Saldo</th></tr></thead>
            <tbody>
              <tr className="border-t border-gray-100 bg-gray-50/60 italic"><td className="p-2" colSpan={5}>Saldo anterior</td><td className="p-2 text-right"><Valor v={c.anterior} cor /></td></tr>
              {c.linhas.map((l, i) => <tr key={i} className="border-t border-gray-100"><td className="p-2">{dataBR(l.data)}</td><td className="p-2 text-gray-500">{l.numero}</td><td className="p-2">{l.historico}</td><td className="p-2 text-right text-danger">{l.debito ? brl(l.debito) : ''}</td><td className="p-2 text-right text-positivo">{l.credito ? brl(l.credito) : ''}</td><td className="p-2 text-right font-semibold"><Valor v={l.saldo} cor /></td></tr>)}
            </tbody>
            <tfoot className="border-t-2 border-gray-300 bg-gray-50 font-bold"><tr><td className="p-2" colSpan={3}>Saldo final</td><td className="p-2 text-right text-danger">{brl(soma(c.linhas, (l) => l.debito))}</td><td className="p-2 text-right text-positivo">{brl(soma(c.linhas, (l) => l.credito))}</td><td className="p-2 text-right"><Valor v={c.final} cor /></td></tr></tfoot>
          </table>
        </div>
      ))}
    </div>
  );
}
