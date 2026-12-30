// Dashboard financeiro, tipos (recurso, aplicação, despesa) e relatório de prestação de contas.
import { useMemo, useState } from 'react';
import { CalendarDays, CircleCheck, Eye, FileSpreadsheet, Plus, Search, Tag, TrendingDown, TrendingUp } from 'lucide-react';
import { useAuth } from '../../context/auth';
import { useToast } from '../../context/toast';
import { db, useDB } from '../../lib/db';
import { addDias, brl, contem, dataBR, dataHoraBR, dentro, hoje, num, round2, semAcento, soma } from '../../lib/format';
import { nomeConta, saldoConta, saldoRestante, statusConta, valorAssinado } from '../../lib/financeiro';
import { dataArquivo, exportarExcel } from '../../lib/arquivos';
import type { TipoAplicacao, TipoDespesa, TipoRecurso } from '../../lib/types';
import { Acoes, Aviso, Badge, Button, Card, Checkbox, Field, Filtros, Input, Select, StatCard, Textarea, Vazio, cx } from '../../components/ui';
import { DataTable } from '../../components/DataTable';
import { BlocoDetalhes, Detalhe, Modal, RodapeForm, useConfirmar } from '../../components/Modal';

// =====================================================================================
// Dashboard
// =====================================================================================
export function DashboardFinanceiro({ irPara }: { irPara: (aba: 'pagar' | 'receber' | 'conciliacao' | 'contas') => void }) {
  const { doEscopo } = useAuth();
  const contas = useDB((s) => s.contasPagar);
  const recursos = useDB((s) => s.recursosReceber);
  const transacoes = useDB((s) => s.transacoes);
  const contasB = useDB((s) => s.contasBancarias);
  const H = hoje();
  const mes = H.slice(0, 7);
  const d = useMemo(() => {
    const pagarHoje = doEscopo(contas).filter((c) => statusConta(c) === 'Pendente' && c.vencimento === H);
    const receberHoje = doEscopo(recursos).filter((r) => statusConta(r) === 'Pendente' && r.dataPrevista === H);
    const doMes = doEscopo(transacoes).filter((t) => t.data.startsWith(mes) && t.origem.tipo !== 'transferencia');
    const proximas = doEscopo(contas).filter((c) => statusConta(c) === 'Pendente' && c.vencimento > H && c.vencimento <= addDias(H, 7)).sort((a, b) => a.vencimento.localeCompare(b.vencimento));
    const vencidas = doEscopo(contas).filter((c) => statusConta(c) === 'Pendente' && c.vencimento < H);
    return {
      pagarHoje, receberHoje, proximas, vencidas,
      despesas: soma(doMes.filter((t) => t.tipo === 'Débito'), (t) => t.valor),
      receitas: soma(doMes.filter((t) => t.tipo === 'Crédito'), (t) => t.valor),
    };
  }, [contas, recursos, transacoes, doEscopo, H, mes]);
  const saldos = doEscopo(contasB).map((c) => ({ id: c.id, nome: nomeConta(c.id), descricao: c.descricao, saldo: saldoConta(c.id) }));
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard cor="orange" titulo="Contas a Pagar Hoje" icon={<CalendarDays size={20} />} valor={brl(soma(d.pagarHoje, saldoRestante))} sub={`Vencimento hoje${d.pagarHoje.length ? ` • ${d.pagarHoje.length} conta(s)` : ''}`} onClick={() => irPara('pagar')} />
        <StatCard cor="white" titulo="Contas a Receber Hoje" icon={<TrendingUp size={20} />} valor={brl(soma(d.receberHoje, saldoRestante))} sub={`Previsão hoje${d.receberHoje.length ? ` • ${d.receberHoje.length} recurso(s)` : ''}`} onClick={() => irPara('receber')} />
        <StatCard cor="red" titulo="Despesas do Mês" icon={<TrendingDown size={20} />} valor={brl(d.despesas)} sub="Total gasto" onClick={() => irPara('conciliacao')} />
        <StatCard cor="blue" titulo="Receitas do Mês" icon={<TrendingUp size={20} />} valor={brl(d.receitas)} sub="Total recebido" onClick={() => irPara('conciliacao')} />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card title="Saldo das Contas Bancárias" actions={<Button size="sm" variant="ghost" onClick={() => irPara('contas')}>Ver contas</Button>}>
          {saldos.map((s) => (
            <div key={s.id} className="flex items-center justify-between border-b border-gray-100 py-2 text-sm last:border-0">
              <span><span className="font-medium text-gray-800">{s.nome}</span><span className="ml-2 text-xs text-gray-500">{s.descricao}</span></span>
              <b className={s.saldo < 0 ? 'text-danger' : 'text-navy-900'}>{brl(s.saldo)}</b>
            </div>
          ))}
          {!saldos.length && <Vazio texto="Nenhuma conta bancária cadastrada" />}
          {saldos.length > 1 && <div className="mt-2 flex justify-between border-t border-gray-200 pt-2 text-sm font-bold"><span>Total</span><span>{brl(soma(saldos, (s) => s.saldo))}</span></div>}
        </Card>
        <Card title="Próximos Vencimentos" subtitle="Contas a pagar nos próximos 7 dias" actions={<Button size="sm" variant="ghost" onClick={() => irPara('pagar')}>Ver todas</Button>}>
          {d.vencidas.length > 0 && <p className="mb-2 rounded bg-red-50 px-3 py-1.5 text-xs font-semibold text-danger">{d.vencidas.length} conta(s) vencida(s) • {brl(soma(d.vencidas, saldoRestante))}</p>}
          {d.proximas.slice(0, 6).map((c) => (
            <div key={c.id} className="flex items-center justify-between border-b border-gray-100 py-2 text-sm last:border-0">
              <span className="truncate"><span className="mr-2 text-xs text-gray-500">{dataBR(c.vencimento)}</span>{c.descricao}</span>
              <b className="shrink-0 text-gray-800">{brl(saldoRestante(c))}</b>
            </div>
          ))}
          {!d.proximas.length && <Vazio texto="Nenhuma conta vencendo nos próximos 7 dias" />}
        </Card>
      </div>
    </>
  );
}

// =====================================================================================
// Tipos: recurso, aplicação e despesa
// =====================================================================================
type Especie = 'recurso' | 'aplicacao' | 'despesa';
type Tipo = TipoRecurso | TipoAplicacao | TipoDespesa;
const CONFIG: Record<Especie, { colecao: 'tiposRecurso' | 'tiposAplicacao' | 'tiposDespesa'; nome: string; placeholder: string; titulo: string }> = {
  recurso: { colecao: 'tiposRecurso', nome: 'Tipo do Recurso', placeholder: 'Ex: PDDE, Estadual, Municipal...', titulo: 'Tipos Existentes' },
  aplicacao: { colecao: 'tiposAplicacao', nome: 'Tipo de Aplicação', placeholder: 'Ex: Custeio, Capital, Merenda...', titulo: 'Tipos de Aplicação Existentes' },
  despesa: { colecao: 'tiposDespesa', nome: 'Tipo de Despesa', placeholder: 'Ex: Água, Energia, Material de limpeza...', titulo: 'Tipos de Despesa Existentes' },
};
function usoDoTipo(especie: Especie, id: string) {
  const s = db.estado;
  if (especie === 'recurso') return s.recursosReceber.filter((r) => r.tipoRecursoId === id).length + s.contasBancarias.filter((c) => c.tipoRecursoId === id).length + s.transacoes.filter((t) => t.tipoRecursoId === id).length;
  if (especie === 'aplicacao') return s.tiposRecurso.filter((t) => t.tipoAplicacaoId === id).length + s.contasPagar.filter((c) => c.tipoAplicacaoId === id).length;
  return s.contasPagar.filter((c) => c.tipoDespesaId === id).length + s.notasFiscais.filter((n) => n.tipoDespesaId === id).length + s.transacoes.filter((t) => t.tipoDespesaId === id).length;
}

export function AbaTipos({ especie }: { especie: Especie }) {
  const { pode } = useAuth();
  const toast = useToast();
  const confirmar = useConfirmar();
  const cfg = CONFIG[especie];
  const tipos = useDB((s) => s[cfg.colecao]) as Tipo[];
  const aplicacoes = useDB((s) => s.tiposAplicacao);
  const contasContabeis = useDB((s) => s.contasContabeis);
  const [rapido, setRapido] = useState('');
  const [f, setF] = useState({ nome: '', situacao: '' });
  const [form, setForm] = useState<{ tipo?: Tipo; nome?: string } | null>(null);
  const [ver, setVer] = useState<Tipo | null>(null);
  const lista = useMemo(() => tipos.filter((t) => contem(t.nome, f.nome) && (!f.situacao || (f.situacao === 'Ativo') === t.ativo)), [tipos, f]);
  const nomeAplicacao = (t: Tipo) => aplicacoes.find((a) => a.id === (t as TipoRecurso).tipoAplicacaoId)?.nome;
  const contaDe = (t: Tipo) => contasContabeis.find((c) => c.id === (t as TipoDespesa).contaContabilId);

  async function excluir(t: Tipo) {
    const uso = usoDoTipo(especie, t.id);
    if (uso) { toast('Tipo em uso', 'erro', `Usado em ${uso} registro(s). Inative-o em vez de excluir.`); return; }
    if (!(await confirmar({ titulo: `Excluir ${cfg.nome.toLowerCase()}`, mensagem: <>Deseja excluir <b>{t.nome}</b>?</>, confirmar: 'Excluir' }))) return;
    db.remover(cfg.colecao, t.id);
    toast('Tipo excluído com sucesso!');
  }
  const colunas = [
    { chave: 'nome', titulo: 'Nome', ordenavel: true },
    ...(especie === 'recurso' ? [
      { chave: 'ap', titulo: 'Tipo de Aplicação', render: (t: Tipo) => (nomeAplicacao(t) ? <Badge tone="blue">{nomeAplicacao(t)}</Badge> : '-') },
      { chave: 'ra', titulo: 'Recurso de Aplicação', render: (t: Tipo) => ((t as TipoRecurso).recursoAplicacao ? <Badge tone="green" icon={<CircleCheck size={11} />}>Sim</Badge> : <Badge>Não</Badge>) },
    ] : []),
    { chave: 'descricao', titulo: 'Descrição', render: (t: Tipo) => <span className="text-gray-600">{t.descricao || ''}</span> },
    ...(especie !== 'aplicacao' ? [{ chave: 'cc', titulo: 'Conta Contábil', render: (t: Tipo) => (contaDe(t) ? <span className="text-xs text-gray-600">{contaDe(t)!.codigo} - {contaDe(t)!.nome}</span> : <span className="text-xs text-gray-400">Padrão</span>) }] : []),
    { chave: 'ativo', titulo: 'Ativo', alinhar: 'center' as const, render: (t: Tipo) => <span className={t.ativo ? 'text-gray-700' : 'font-semibold text-danger'}>{t.ativo ? 'Sim' : 'Não'}</span> },
    { chave: 'acoes', titulo: 'Ações', alinhar: 'center' as const, render: (t: Tipo) => <Acoes onVer={() => setVer(t)} onEditar={pode('financeiro', 'editar') ? () => setForm({ tipo: t }) : undefined} onExcluir={pode('financeiro', 'excluir') ? () => excluir(t) : undefined} /> },
  ];
  return (
    <>
      {pode('financeiro', 'cadastrar') && (
        <form className="mb-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); setForm({ nome: rapido.trim() }); setRapido(''); }}>
          <Input className="flex-1" placeholder={cfg.placeholder} value={rapido} onChange={(e) => setRapido(e.target.value)} />
          <Button type="submit" icon={<Plus size={15} />}>Adicionar</Button>
        </form>
      )}
      <Filtros>
        <Field label="Nome"><Input placeholder="Buscar por nome..." value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} /></Field>
        <Field label="Situação"><Select value={f.situacao} onChange={(e) => setF({ ...f, situacao: e.target.value })}><option value="">Todos</option><option>Ativo</option><option>Inativo</option></Select></Field>
      </Filtros>
      <Card title={cfg.titulo}>
        <DataTable dados={lista} vazio="Nenhum tipo cadastrado" colunas={colunas} />
      </Card>
      {form && <FormTipo especie={especie} tipo={form.tipo} nomeInicial={form.nome} onFechar={() => setForm(null)} />}
      {ver && (
        <Modal aberto onFechar={() => setVer(null)} titulo={`Detalhes do ${cfg.nome}`} icone={<Eye size={16} />} rodape={<Button variant="light" onClick={() => setVer(null)}>Fechar</Button>}>
          <BlocoDetalhes titulo={`Informações do ${cfg.nome}`}>
            <Detalhe rotulo="Nome">{ver.nome}</Detalhe>
            <Detalhe rotulo="Situação"><Badge tone={ver.ativo ? 'green' : 'red'} icon={ver.ativo ? <CircleCheck size={11} /> : undefined}>{ver.ativo ? 'Ativo' : 'Inativo'}</Badge></Detalhe>
            {especie === 'recurso' && <><Detalhe rotulo="Tipo de Aplicação">{nomeAplicacao(ver)}</Detalhe><Detalhe rotulo="Recurso de Aplicação Financeira">{(ver as TipoRecurso).recursoAplicacao ? 'Sim' : 'Não'}</Detalhe></>}
            <Detalhe rotulo="Descrição" className="sm:col-span-2">{ver.descricao || 'Não informado'}</Detalhe>
            {especie !== 'aplicacao' && <Detalhe rotulo="Conta Contábil" className="sm:col-span-2">{contaDe(ver) ? `${contaDe(ver)!.codigo} - ${contaDe(ver)!.nome}` : 'Conta padrão'}</Detalhe>}
            <Detalhe rotulo="Data de Criação">{dataHoraBR(ver.criadoEm)}</Detalhe>
            <Detalhe rotulo="Última Atualização">{dataHoraBR(ver.atualizadoEm)}</Detalhe>
            <Detalhe rotulo="Registros vinculados">{usoDoTipo(especie, ver.id)}</Detalhe>
          </BlocoDetalhes>
        </Modal>
      )}
    </>
  );
}

function FormTipo({ especie, tipo, nomeInicial, onFechar }: { especie: Especie; tipo?: Tipo; nomeInicial?: string; onFechar: () => void }) {
  const toast = useToast();
  const cfg = CONFIG[especie];
  const aplicacoes = useDB((s) => s.tiposAplicacao);
  const contasContabeis = useDB((s) => s.contasContabeis);
  const tr = tipo as TipoRecurso | undefined;
  const [v, setV] = useState({
    nome: tipo?.nome || nomeInicial || '', descricao: tipo?.descricao || '', ativo: tipo ? tipo.ativo : true,
    tipoAplicacaoId: tr?.tipoAplicacaoId || '', recursoAplicacao: !!tr?.recursoAplicacao, contaContabilId: (tipo as TipoDespesa | undefined)?.contaContabilId || '',
  });
  const [erros, setErros] = useState<Record<string, string>>({});
  const contas = useMemo(() => contasContabeis.filter((c) => c.tipo === 'Analítica' && c.ativo && (especie === 'recurso' ? c.classe === '4' : ['5', '6'].includes(c.classe))), [contasContabeis, especie]);
  function salvar() {
    const e: Record<string, string> = {};
    if (!v.nome.trim()) e.nome = 'Informe o nome do tipo';
    if (especie === 'recurso' && !v.tipoAplicacaoId) e.tipoAplicacaoId = 'Selecione o tipo de aplicação';
    const dup = (db.lista(cfg.colecao) as Tipo[]).find((t) => t.id !== tipo?.id && semAcento(t.nome) === semAcento(v.nome.trim()) && (especie !== 'recurso' || (t as TipoRecurso).tipoAplicacaoId === v.tipoAplicacaoId));
    if (dup) e.nome = 'Já existe um tipo com este nome';
    setErros(e);
    if (Object.keys(e).length) return;
    const base = { nome: v.nome.trim(), descricao: v.descricao.trim(), ativo: v.ativo };
    const dados = especie === 'recurso' ? { ...base, tipoAplicacaoId: v.tipoAplicacaoId, recursoAplicacao: v.recursoAplicacao, contaContabilId: v.contaContabilId || undefined }
      : especie === 'despesa' ? { ...base, contaContabilId: v.contaContabilId || undefined } : base;
    if (tipo) db.atualizar(cfg.colecao, tipo.id, dados as Partial<TipoRecurso>);
    else db.inserir(cfg.colecao, dados as TipoRecurso);
    toast(tipo ? 'Tipo atualizado com sucesso!' : 'Tipo cadastrado com sucesso!');
    onFechar();
  }
  return (
    <Modal aberto onFechar={onFechar} titulo={`${tipo ? 'Editar' : 'Novo'} ${cfg.nome}`} icone={<Tag size={15} />} rodape={<RodapeForm onCancelar={onFechar} onSalvar={salvar} />}>
      <div className="space-y-3">
        <Field label="Nome do Tipo" required error={erros.nome}><Input value={v.nome} autoFocus onChange={(e) => setV({ ...v, nome: e.target.value })} placeholder={cfg.placeholder} /></Field>
        {especie === 'recurso' && (
          <Field label="Tipo de Aplicação" required error={erros.tipoAplicacaoId}>
            <Select value={v.tipoAplicacaoId} onChange={(e) => setV({ ...v, tipoAplicacaoId: e.target.value })} placeholder="Selecione o tipo de aplicação">{aplicacoes.filter((a) => a.ativo || a.id === v.tipoAplicacaoId).map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}</Select>
          </Field>
        )}
        <Field label="Descrição"><Textarea rows={2} value={v.descricao} onChange={(e) => setV({ ...v, descricao: e.target.value })} /></Field>
        {especie !== 'aplicacao' && (
          <Field label="Conta Contábil (opcional)" hint={especie === 'recurso' ? 'Conta de receita usada na provisão dos recursos deste tipo' : 'Conta de despesa usada na provisão das contas a pagar deste tipo'}>
            <Select value={v.contaContabilId} onChange={(e) => setV({ ...v, contaContabilId: e.target.value })} placeholder="Conta padrão">{contas.map((c) => <option key={c.id} value={c.id}>{c.codigo} - {c.nome}</option>)}</Select>
          </Field>
        )}
        {especie === 'recurso' && <Checkbox label="É tipo de recurso de aplicação financeira" hint="Marque esta opção se este tipo de recurso representa rendimento de aplicação financeira" checked={v.recursoAplicacao} onChange={(c) => setV({ ...v, recursoAplicacao: c })} />}
        {tipo && <Checkbox label="Ativo" hint="Tipos inativos não aparecem nos cadastros novos" checked={v.ativo} onChange={(c) => setV({ ...v, ativo: c })} />}
      </div>
    </Modal>
  );
}

// =====================================================================================
// Relatório: Prestação de Contas
// =====================================================================================
export function AbaRelatorio() {
  const { escola, escolaId, doEscopo } = useAuth();
  const toast = useToast();
  const tiposRecurso = useDB((s) => s.tiposRecurso);
  const aplicacoes = useDB((s) => s.tiposAplicacao);
  const [v, setV] = useState({ de: '', ate: '', custeio: '', capital: '' });
  const [pct, setPct] = useState({ custeio: '', capital: '' }); // texto digitado nos campos de %
  const [sel, setSel] = useState<string[]>([]);
  const [escolher, setEscolher] = useState(false);
  const nomeAp = (id?: string) => aplicacoes.find((a) => a.id === id)?.nome || '';
  const contasB = useDB((s) => s.contasBancarias);
  const transacoes = useDB((s) => s.transacoes);
  /** Rendimento de aplicação recebido no período, nos tipos de recurso do relatório */
  const rendimento = useMemo(() => {
    const ids = new Set(doEscopo(contasB).filter((c) => !escolaId || c.escolaId === escolaId).map((c) => c.id));
    const deRendimento = new Set(tiposRecurso.filter((t) => t.recursoAplicacao && (!sel.length || sel.includes(t.id))).map((t) => t.id));
    return soma(transacoes.filter((t) => t.tipo === 'Crédito' && ids.has(t.contaBancariaId) && deRendimento.has(t.tipoRecursoId || '') && dentro(t.data, v.de, v.ate)), (t) => t.valor);
  }, [contasB, transacoes, tiposRecurso, sel, v.de, v.ate, escolaId, doEscopo]);
  const temRateio = v.custeio !== '' && v.capital !== '';
  const parteCusteio = temRateio ? round2((rendimento * +v.custeio) / 100) : 0;
  const parteCapital = temRateio ? round2(rendimento - parteCusteio) : 0;
  /** Os dois percentuais dividem o mesmo rendimento: ao preencher um, o outro recebe o que falta para 100 */
  function mudarPct(campo: 'custeio' | 'capital', texto: string) {
    const limpo = texto.replace('.', ',').replace(/[^\d,]/g, '').replace(/^(\d*,?\d{0,2}).*$/, '$1');
    if (limpo === '') { setV({ ...v, custeio: '', capital: '' }); setPct({ custeio: '', capital: '' }); return; }
    const n = Math.min(100, parseFloat(limpo.replace(',', '.')) || 0);
    const outro = campo === 'custeio' ? 'capital' : 'custeio';
    const resto = round2(100 - n);
    setV({ ...v, [campo]: String(n), [outro]: String(resto) });
    setPct({ [campo]: parseFloat(limpo.replace(',', '.')) > 100 ? '100' : limpo, [outro]: num(resto) } as typeof pct);
  }

  function exportar() {
    if (v.de && v.ate && v.de > v.ate) { toast('Período inválido', 'erro', 'A data inicial é maior que a data final.'); return; }
    const s = db.estado;
    const tipos = (sel.length ? tiposRecurso.filter((t) => sel.includes(t.id)) : tiposRecurso);
    const contas = doEscopo(s.contasBancarias).filter((c) => !escolaId || c.escolaId === escolaId);
    const ids = new Set(contas.map((c) => c.id));
    const ts = s.transacoes.filter((t) => ids.has(t.contaBancariaId) && t.origem.tipo !== 'transferencia');
    const nomeTD = (id?: string) => s.tiposDespesa.find((x) => x.id === id)?.nome || '';
    const pessoa = (t: typeof ts[number]) => t.pessoa === '-' ? '' : t.pessoa;
    const resumo = tipos.map((tipo) => {
      const doTipo = ts.filter((t) => t.tipoRecursoId === tipo.id);
      const anterior = round2(soma(contas.filter((c) => c.tipoRecursoId === tipo.id), (c) => c.saldoInicial) + soma(doTipo.filter((t) => v.de && t.data < v.de), valorAssinado));
      const periodo = doTipo.filter((t) => dentro(t.data, v.de, v.ate));
      const receitas = soma(periodo.filter((t) => t.tipo === 'Crédito'), (t) => t.valor);
      const despesas = soma(periodo.filter((t) => t.tipo === 'Débito'), (t) => t.valor);
      const saldo = round2(anterior + receitas - despesas);
      return { tipo, anterior, receitas, despesas, saldo, periodo };
    });
    const linhasResumo = resumo.map((r) => ({
      'Tipo de Recurso': r.tipo.nome, 'Tipo de Aplicação': nomeAp(r.tipo.tipoAplicacaoId), 'Saldo Anterior': r.anterior, 'Receitas do Período': r.receitas,
      'Despesas do Período': r.despesas, 'Saldo Final': r.saldo,
    }));
    linhasResumo.push({
      'Tipo de Recurso': 'TOTAL', 'Tipo de Aplicação': '', 'Saldo Anterior': soma(resumo, (r) => r.anterior), 'Receitas do Período': soma(resumo, (r) => r.receitas),
      'Despesas do Período': soma(resumo, (r) => r.despesas), 'Saldo Final': soma(resumo, (r) => r.saldo),
    });
    const detalhe = (tipo: 'Crédito' | 'Débito') => resumo.flatMap((r) => r.periodo.filter((t) => t.tipo === tipo).map((t) => ({ ...t, tipoNome: r.tipo.nome })))
      .sort((a, b) => a.data.localeCompare(b.data));
    const receitas = detalhe('Crédito').map((t) => ({ Data: dataBR(t.data), Descrição: t.descricao, 'Fonte Pagadora / Origem': pessoa(t), 'Tipo de Recurso': t.tipoNome, 'Conta Bancária': nomeConta(t.contaBancariaId), Valor: t.valor }));
    const despesas = detalhe('Débito').map((t) => ({ Data: dataBR(t.data), Descrição: t.descricao, Fornecedor: pessoa(t), 'Tipo de Despesa': nomeTD(t.tipoDespesaId), 'Tipo de Recurso': t.tipoNome, 'Conta Bancária': nomeConta(t.contaBancariaId), Valor: t.valor }));
    const cab = [
      { Campo: 'Relatório', Valor: 'Prestação de Contas' }, { Campo: 'Escola', Valor: escola?.nome || '' }, { Campo: 'CNPJ', Valor: escola?.cnpj || '' },
      { Campo: 'Período', Valor: v.de || v.ate ? `${v.de ? dataBR(v.de) : 'início'} a ${v.ate ? dataBR(v.ate) : 'hoje'}` : 'Todo o período' },
      { Campo: 'Tipos de Recurso', Valor: sel.length ? tipos.map((t) => `${t.nome} (${nomeAp(t.tipoAplicacaoId)})`).join(', ') : 'Todos' },
      { Campo: 'Rendimento Custeio %', Valor: temRateio ? `${num(+v.custeio)}%` : '-' }, { Campo: 'Rendimento Capital %', Valor: temRateio ? `${num(+v.capital)}%` : '-' },
      { Campo: 'Gerado em', Valor: new Date().toLocaleString('pt-BR') },
    ];
    const nomeArq = (t: string) => semAcento(t).replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '');
    const nomeEscola = (escola?.nome || 'Escola').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w]+/g, '_');
    const tiposArq = sel.length ? tipos.map((t) => nomeArq(semAcento(t.nome).includes(semAcento(nomeAp(t.tipoAplicacaoId))) ? t.nome : `${t.nome} ${nomeAp(t.tipoAplicacaoId)}`).toUpperCase()).join('_') : 'TODOS';
    const rateio = temRateio ? [
      { 'Tipo de Aplicação': 'Custeio', '% do Rendimento': +v.custeio, 'Rendimento do Período': parteCusteio },
      { 'Tipo de Aplicação': 'Capital', '% do Rendimento': +v.capital, 'Rendimento do Período': parteCapital },
      { 'Tipo de Aplicação': 'TOTAL', '% do Rendimento': 100, 'Rendimento do Período': rendimento },
    ] : [];
    exportarExcel(`Prestacao_Contas_${nomeEscola}_${tiposArq}_${dataArquivo()}.xlsx`, [
      { nome: 'Resumo', linhas: linhasResumo }, ...(temRateio ? [{ nome: 'Rateio do Rendimento', linhas: rateio }] : []), { nome: 'Receitas', linhas: receitas }, { nome: 'Despesas', linhas: despesas }, { nome: 'Parâmetros', linhas: cab },
    ]);
    toast('Relatório gerado com sucesso!', 'sucesso', `${receitas.length} receita(s) e ${despesas.length} despesa(s) no período`);
  }
  return (
    <Card title="Relatórios Financeiros">
      <div className="rounded-lg border border-gray-200 p-5">
        <h3 className="flex items-center gap-2 text-sm font-bold text-navy-900"><FileSpreadsheet size={16} className="text-ok" />Prestação de Contas</h3>
        <p className="mb-4 mt-1 text-xs text-gray-500">Relatório detalhado de receitas e despesas por tipo de recurso, incluindo saldos anteriores e do período.</p>
        <div className="grid items-start gap-3 md:grid-cols-3 xl:grid-cols-6">
          <Field label="Data Inicial" hint="Opcional: deixe em branco para exportar todos"><Input type="date" value={v.de} onChange={(e) => setV({ ...v, de: e.target.value })} /></Field>
          <Field label="Data Final" hint="Opcional: deixe em branco para exportar todos"><Input type="date" value={v.ate} onChange={(e) => setV({ ...v, ate: e.target.value })} /></Field>
          <Field label="Tipo de Recurso" hint="Clique para selecionar tipos. Deixe vazio para todos">
            <button type="button" onClick={() => setEscolher(true)} className="w-full truncate rounded-md border border-gray-300 bg-painel px-3 py-2 text-left text-sm text-gray-800 hover:border-navy-600">
              {sel.length ? `${sel.length} tipo(s) selecionado(s)` : <span className="text-gray-400">Selecione os tipos de recurso...</span>}
            </button>
          </Field>
          <Field label="Rendimento Custeio %" hint="Opcional: os dois somam 100%"><Input inputMode="decimal" placeholder="Ex: 80" value={pct.custeio} onChange={(e) => mudarPct('custeio', e.target.value)} /></Field>
          <Field label="Rendimento Capital %" hint="Calculado pela diferença"><Input inputMode="decimal" placeholder="Ex: 20" value={pct.capital} onChange={(e) => mudarPct('capital', e.target.value)} /></Field>
          <div className="pt-5"><Button variant="success" className="w-full" icon={<FileSpreadsheet size={15} />} onClick={exportar}>Exportar Excel</Button></div>
        </div>
        {temRateio && (
          <Aviso className="mt-3">
            Rendimento de aplicação recebido no período: <b>{brl(rendimento)}</b>. Custeio ({num(+v.custeio)}%): <b>{brl(parteCusteio)}</b> • Capital ({num(+v.capital)}%): <b>{brl(parteCapital)}</b>.
            {!rendimento && ' Não há recebimento em tipo de recurso marcado como aplicação financeira com esses filtros.'}
          </Aviso>
        )}
        {sel.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {tiposRecurso.filter((t) => sel.includes(t.id)).map((t) => <Badge key={t.id} tone="blue">{t.nome} ({nomeAp(t.tipoAplicacaoId)})</Badge>)}
          </div>
        )}
      </div>
      {escolher && <SelecionarTipos inicial={sel} onAplicar={(ids) => { setSel(ids); setEscolher(false); }} onFechar={() => setEscolher(false)} />}
    </Card>
  );
}
function SelecionarTipos({ inicial, onAplicar, onFechar }: { inicial: string[]; onAplicar: (ids: string[]) => void; onFechar: () => void }) {
  const tipos = useDB((s) => s.tiposRecurso);
  const aplicacoes = useDB((s) => s.tiposAplicacao);
  const [busca, setBusca] = useState('');
  const [sel, setSel] = useState<string[]>(inicial);
  const lista = tipos.filter((t) => contem(t.nome, busca) || contem(t.descricao, busca));
  const alternar = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  return (
    <Modal aberto onFechar={onFechar} titulo="Selecionar Tipos de Recurso" tamanho="md"
      rodape={<>
        <span className="mr-auto text-xs text-gray-600">{sel.length ? `${sel.length} tipo(s) selecionado(s)` : 'Nenhum tipo selecionado'}</span>
        <Button variant="light" onClick={() => setSel([])}>Limpar</Button>
        <Button onClick={() => onAplicar(sel)}>Aplicar</Button>
      </>}>
      <div className="relative mb-3">
        <Search size={14} className="absolute left-3 top-3 text-gray-400" />
        <Input className="pl-8" placeholder="Buscar tipo de recurso..." value={busca} onChange={(e) => setBusca(e.target.value)} autoFocus />
      </div>
      <div className="max-h-80 overflow-y-auto rounded-md border border-gray-200">
        {lista.map((t) => (
          <label key={t.id} className={cx('flex cursor-pointer items-start gap-3 border-b border-gray-100 px-4 py-3 last:border-0 hover:bg-gray-50', sel.includes(t.id) && 'bg-blue-50/60')}>
            <input type="checkbox" className="mt-1 h-4 w-4 accent-agua" checked={sel.includes(t.id)} onChange={() => alternar(t.id)} />
            <span>
              <span className="text-sm text-gray-800">{t.nome} <span className="text-[11px] text-gray-500">({aplicacoes.find((a) => a.id === t.tipoAplicacaoId)?.nome || '-'})</span></span>
              {t.descricao && <span className="block text-[11px] text-gray-500">{t.descricao}</span>}
            </span>
          </label>
        ))}
        {!lista.length && <Vazio texto="Nenhum tipo encontrado" />}
      </div>
    </Modal>
  );
}
