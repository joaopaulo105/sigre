// Lançamentos contábeis (partidas dobradas) e conciliação bancária da contabilidade.
import { useMemo, useState } from 'react';
import { Archive, CircleCheck, CircleX, Download, Eye, FileText, List, Pencil, Plus, Trash2, TriangleAlert, Undo2, WandSparkles } from 'lucide-react';
import { useAuth } from '../../context/auth';
import { useToast } from '../../context/toast';
import { db, useDB } from '../../lib/db';
import { brl, contem, dataBR, dataHoraBR, dentro, hoje, round2, uid } from '../../lib/format';
import { anoEncerrado, atualizarLancamento, balanceado, contasSemRelacionamento, criarLancamento, excluirLancamento, relacionamentoDaConta, totalC, totalD } from '../../lib/contabil';
import { exportarExcel, exportarPDF } from '../../lib/arquivos';
import type { ItemLanc, Lancamento, LancamentoExcluido } from '../../lib/types';
import { Aviso, Badge, Button, Card, Field, IconBtn, Input, Select, SubTabs, cx, tomStatus } from '../../components/ui';
import { InputMoeda } from '../../components/InputMoeda';
import { DataTable } from '../../components/DataTable';
import { BlocoDetalhes, Detalhe, Modal, RodapeForm, useConfirmar } from '../../components/Modal';

export const codigoConta = (id: string) => db.achar('contasContabeis', id)?.codigo || '?';
const contasDoLanc = (l: Lancamento, nat: 'D' | 'C') => [...new Set(l.itens.filter((i) => i.natureza === nat).map((i) => codigoConta(i.contaId)))].join(', ');

export function pdfLancamento(l: Lancamento, escola?: string) {
  const contas = db.lista('contasContabeis');
  const nome = (id: string) => { const c = contas.find((x) => x.id === id); return c ? `${c.codigo} - ${c.nome}` : '-'; };
  exportarPDF({
    titulo: `Lançamento Contábil Nº ${l.numero}`, arquivo: `lancamento_${l.numero}`,
    subtitulo: `${escola ? `${escola} • ` : ''}Data: ${dataBR(l.data)} • ${l.tipo} • ${l.status} • Origem: ${l.origem?.rotulo || 'Sem origem'}  —  Histórico: ${l.historico}`,
    colunas: ['Conta', 'Natureza', 'Débito', 'Crédito'],
    linhas: [...l.itens.filter((i) => i.natureza === 'D'), ...l.itens.filter((i) => i.natureza === 'C')].map((i) => [nome(i.contaId), i.natureza === 'D' ? 'Débito' : 'Crédito', i.natureza === 'D' ? brl(i.valor) : '', i.natureza === 'C' ? brl(i.valor) : '']),
    rodape: [`Total Débitos: ${brl(totalD(l))}    Total Créditos: ${brl(totalC(l))}    ${balanceado(l) ? 'Balanceado' : 'DESBALANCEADO'}`],
  });
}

// =====================================================================================
// Lançamentos
// =====================================================================================
export function AbaLancamentos({ escolaId }: { escolaId: string }) {
  const { pode, escola } = useAuth();
  const toast = useToast();
  const confirmar = useConfirmar();
  const lancamentos = useDB((s) => s.lancamentos);
  const contas = useDB((s) => s.contasContabeis);
  useDB((s) => s.fornecedores); useDB((s) => s.contasBancarias); useDB((s) => s.fontesPagadoras); useDB((s) => s.tiposDespesa); useDB((s) => s.tiposRecurso);
  const excluidos = useDB((s) => s.lancamentosExcluidos);
  useDB((s) => s.encerramentos);
  const [sub, setSub] = useState<'todos' | 'sem' | 'excluidos'>('todos');
  const vazioF = { busca: '', status: '', tipo: '', conta: '', de: '', ate: '' };
  const [f, setF] = useState(vazioF);
  const [form, setForm] = useState<{ l?: Lancamento } | null>(null);
  const [ver, setVer] = useState<Lancamento | null>(null);
  const semRel = useMemo(() => new Set(contasSemRelacionamento().map((c) => c.id)), [contas]); // eslint-disable-line react-hooks/exhaustive-deps
  const daEscola = useMemo(() => lancamentos.filter((l) => l.escolaId === escolaId), [lancamentos, escolaId]);
  const lista = useMemo(() => daEscola.filter((l) => {
    if (sub === 'sem' && !l.itens.some((i) => semRel.has(i.contaId))) return false;
    if (!contem(l.historico, f.busca) || (f.status && l.status !== f.status) || (f.tipo && l.tipo !== f.tipo) || !dentro(l.data, f.de, f.ate)) return false;
    if (f.conta) return l.itens.some((i) => { const c = contas.find((x) => x.id === i.contaId); return !!c && (c.codigo.startsWith(f.conta.trim()) || contem(c.nome, f.conta)); });
    return true;
  }).sort((a, b) => b.data.localeCompare(a.data) || b.numero - a.numero), [daEscola, sub, semRel, f, contas]);
  const listaExcluidos = useMemo(() => excluidos.filter((l) => l.escolaId === escolaId && (contem(l.historico, f.busca) || contem(l.motivo, f.busca)) && (!f.tipo || l.tipo === f.tipo) && dentro(l.data, f.de, f.ate))
    .sort((a, b) => b.excluidoEm.localeCompare(a.excluidoEm)), [excluidos, escolaId, f]);
  const qtdExcluidos = useMemo(() => excluidos.filter((l) => l.escolaId === escolaId).length, [excluidos, escolaId]);
  const qtdSem = useMemo(() => daEscola.filter((l) => l.itens.some((i) => semRel.has(i.contaId))).length, [daEscola, semRel]);

  const fechado = (l: Lancamento) => anoEncerrado(l.escolaId, l.data);

  async function excluir(l: Lancamento) {
    if (l.origem?.tipo === 'Encerramento') { toast('Lançamento de encerramento', 'erro', 'Exclua o encerramento na aba Encerramento.'); return; }
    if (!(await confirmar({ titulo: 'Excluir lançamento', mensagem: <><p>Excluir o lançamento <b>Nº {l.numero}</b> — {l.historico}?</p><p className="mt-2 text-xs text-gray-500">O número não será reaproveitado e o lançamento fica guardado na aba Excluídos, para auditoria.</p>{l.tipo === 'Automático' && <p className="mt-2 text-xs text-gray-500">Ele foi gerado automaticamente ({l.origem?.rotulo}). O documento de origem continua existindo e pode gerar o lançamento de novo se for alterado.</p>}</>, confirmar: 'Excluir' }))) return;
    excluirLancamento(l.id, 'Excluído em Lançamentos');
    toast('Lançamento excluído', 'sucesso', `O Nº ${l.numero} ficou guardado em Excluídos.`);
  }
  function exportar() {
    if (sub === 'excluidos') {
      exportarExcel('lancamentos_excluidos', [{ nome: 'Excluídos', linhas: listaExcluidos.map((l) => ({
        'Nº. do Lanç.': l.numero, Data: dataBR(l.data), Tipo: l.tipo, Histórico: l.historico, Origem: l.origem?.rotulo || 'Sem origem', Valor: totalD(l),
        'Excluído em': dataHoraBR(l.excluidoEm), 'Excluído por': l.excluidoPor, Motivo: l.motivo })) }]);
      toast(`${listaExcluidos.length} lançamento(s) exportado(s)`);
      return;
    }
    const linhas = lista.flatMap((l) => l.itens.map((i) => ({
      'Nº. do Lanç.': l.numero, Data: dataBR(l.data), Tipo: l.tipo, Status: l.status, Histórico: l.historico, Origem: l.origem?.rotulo || 'Sem origem',
      Conta: codigoConta(i.contaId), 'Nome da Conta': contas.find((c) => c.id === i.contaId)?.nome || '', Débito: i.natureza === 'D' ? i.valor : '', Crédito: i.natureza === 'C' ? i.valor : '',
    })));
    exportarExcel('lancamentos_contabeis', [{ nome: 'Lançamentos', linhas }]);
    toast(`${lista.length} lançamento(s) exportado(s)`);
  }
  return (
    <>
      <div className="mb-3 flex justify-end gap-2">
        <Button variant="success" icon={<Download size={15} />} onClick={exportar}>Exportar</Button>
        {pode('contabilidade', 'cadastrar') && <Button icon={<Plus size={15} />} onClick={() => setForm({})}>Novo Lançamento</Button>}
      </div>
      <Card title="Lançamentos Contábeis">
        <SubTabs ativa={sub} onChange={setSub} abas={[{ id: 'todos', label: 'Todos os lançamentos', icon: <List size={13} />, count: daEscola.length }, { id: 'sem', label: 'Sem relacionamento', icon: <TriangleAlert size={13} />, count: qtdSem }, { id: 'excluidos', label: 'Excluídos', icon: <Archive size={13} />, count: qtdExcluidos }]} />
        {sub === 'excluidos' && <Aviso className="mb-3">Lançamentos excluídos ficam guardados para auditoria. Eles não entram nos relatórios e o número deles não é usado de novo.</Aviso>}
        {sub === 'sem' && <Aviso className="mb-3" tipo="warn">Lançamentos que usam contas analíticas sem vínculo com Conta Bancária, Fonte Pagadora, Fornecedor, Tipo de Despesa ou Tipo de Recurso. Vincule as contas na aba Contas.</Aviso>}
        <div className="mb-4 rounded-lg border border-gray-200 bg-gray-50/60 p-4">
          <p className="mb-2 text-sm font-semibold text-gray-700">Filtros</p>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <Field label="Buscar por histórico"><Input placeholder="Digite o histórico..." value={f.busca} onChange={(e) => setF({ ...f, busca: e.target.value })} /></Field>
            <Field label="Status"><Select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}><option value="">Todos os status</option><option>Pendente</option><option>Conciliado</option></Select></Field>
            <Field label="Tipo"><Select value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value })}><option value="">Todos os tipos</option><option>Automático</option><option>Manual</option></Select></Field>
            <Field label="Conta Contábil"><Input placeholder="Digite o código ou nome da conta..." value={f.conta} onChange={(e) => setF({ ...f, conta: e.target.value })} /></Field>
          </div>
          <div className="mt-3 grid gap-3 md:grid-cols-[1fr_1fr_auto]">
            <Field label="Período"><Input type="date" value={f.de} onChange={(e) => setF({ ...f, de: e.target.value })} /></Field>
            <Field label="&nbsp;"><Input type="date" aria-label="Até" value={f.ate} onChange={(e) => setF({ ...f, ate: e.target.value })} /></Field>
            <div className="flex items-end"><Button variant="outline" icon={<CircleX size={14} />} onClick={() => setF(vazioF)}>Limpar</Button></div>
          </div>
        </div>
        {sub === 'excluidos' ? <TabelaExcluidos lista={listaExcluidos} /> : <DataTable dados={lista} porPagina={15} vazio="Nenhum lançamento registrado" colunas={[
          { chave: 'numero', titulo: 'Nº. do Lanç.', ordenavel: true, valor: (l) => l.numero, render: (l) => <span className="tabular-nums text-gray-600">{l.numero}</span> },
          { chave: 'data', titulo: 'Data', ordenavel: true, render: (l) => <b className="text-gray-800">{dataBR(l.data)}</b> },
          { chave: 'tipo', titulo: 'Tipo', render: (l) => <Badge tone={tomStatus(l.tipo)}>{l.tipo}</Badge> },
          { chave: 'status', titulo: 'Status', render: (l) => <Badge tone={tomStatus(l.status)}>{l.status}</Badge> },
          { chave: 'historico', titulo: 'Histórico', ordenavel: true, render: (l) => <span>{l.historico}{!balanceado(l) && <Badge tone="red" className="ml-2">Desbalanceado</Badge>}</span> },
          { chave: 'origem', titulo: 'Origem', render: (l) => (l.origem?.rotulo && l.origem.rotulo !== 'Sem origem' ? <span className="text-[11px] font-semibold text-gray-700">{l.origem.rotulo}</span> : l.tipo === 'Manual' ? <span className="text-gray-400">-</span> : <span className="text-[11px] font-semibold text-danger">Sem origem</span>) },
          { chave: 'd', titulo: 'Débito', alinhar: 'right', valor: (l) => totalD(l), ordenavel: true, render: (l) => <span className="font-semibold text-danger">{brl(totalD(l))}</span> },
          { chave: 'c', titulo: 'Crédito', alinhar: 'right', render: (l) => <span className="font-semibold text-positivo">{brl(totalC(l))}</span> },
          { chave: 'acoes', titulo: 'Ações', alinhar: 'center', render: (l) => (
            <div className="flex items-center justify-center gap-1.5">
              <IconBtn tone="view" title="Visualizar" onClick={() => setVer(l)}><Eye size={14} /></IconBtn>
              <IconBtn tone="pdf" title="Gerar PDF" onClick={() => pdfLancamento(l, escola?.nome)}><FileText size={13} /></IconBtn>
              {pode('contabilidade', 'editar') && <IconBtn tone="edit" title={fechado(l) ? `Exercício ${l.data.slice(0, 4)} encerrado` : 'Editar'} disabled={fechado(l)} onClick={() => setForm({ l })}><Pencil size={13} /></IconBtn>}
              {pode('contabilidade', 'excluir') && <IconBtn tone="delete" title={fechado(l) ? `Exercício ${l.data.slice(0, 4)} encerrado` : 'Excluir'} disabled={fechado(l)} onClick={() => excluir(l)}><Trash2 size={13} /></IconBtn>}
            </div>) },
        ]} />}
      </Card>
      {form && <FormLancamento l={form.l} escolaId={escolaId} onFechar={() => setForm(null)} />}
      {ver && <DetalhesLancamento l={lancamentos.find((x) => x.id === ver.id) || ver} onFechar={() => setVer(null)} />}
    </>
  );
}

function TabelaExcluidos({ lista }: { lista: LancamentoExcluido[] }) {
  return (
    <DataTable dados={lista} porPagina={15} vazio="Nenhum lançamento excluído" colunas={[
      { chave: 'numero', titulo: 'Nº. do Lanç.', ordenavel: true, valor: (l) => l.numero, render: (l) => <span className="tabular-nums">{l.numero}</span> },
      { chave: 'data', titulo: 'Data', ordenavel: true, render: (l) => dataBR(l.data) },
      { chave: 'historico', titulo: 'Histórico', render: (l) => l.historico },
      { chave: 'origem', titulo: 'Origem', render: (l) => <span className="text-[11px]">{l.origem?.rotulo || '-'}</span> },
      { chave: 'valor', titulo: 'Valor', alinhar: 'right', valor: (l) => totalD(l), ordenavel: true, render: (l) => brl(totalD(l)) },
      { chave: 'excluidoEm', titulo: 'Excluído em', ordenavel: true, render: (l) => dataHoraBR(l.excluidoEm) },
      { chave: 'excluidoPor', titulo: 'Excluído por' },
      { chave: 'motivo', titulo: 'Motivo', render: (l) => <span className="text-xs">{l.motivo}</span> },
    ]} />
  );
}

export function DetalhesLancamento({ l, onFechar }: { l: Lancamento; onFechar: () => void }) {
  const contas = useDB((s) => s.contasContabeis);
  const { escola } = useAuth();
  const conta = (id: string) => contas.find((c) => c.id === id);
  return (
    <Modal aberto onFechar={onFechar} titulo="Detalhes do Lançamento Contábil" icone={<Eye size={16} />} tamanho="lg"
      rodape={<><Button variant="outline" icon={<FileText size={14} />} onClick={() => pdfLancamento(l, escola?.nome)}>Gerar PDF</Button><Button variant="light" onClick={onFechar}>Fechar</Button></>}>
      <BlocoDetalhes titulo="Informações do Lançamento" cols={3}>
        <Detalhe rotulo="Número do Lançamento">{l.numero}</Detalhe>
        <Detalhe rotulo="Data do Lançamento">{dataBR(l.data)}</Detalhe>
        <Detalhe rotulo="Origem">{l.origem?.rotulo && l.origem.rotulo !== 'Sem origem' ? l.origem.rotulo : 'Sem origem vinculada'}</Detalhe>
        <Detalhe rotulo="Histórico" className="sm:col-span-3">{l.historico}</Detalhe>
        <Detalhe rotulo="Tipo"><Badge tone={tomStatus(l.tipo)}>{l.tipo}</Badge></Detalhe>
        <Detalhe rotulo="Status"><Badge tone={tomStatus(l.status)}>{l.status}</Badge></Detalhe>
        <Detalhe rotulo="Situação">{balanceado(l) ? <span className="text-ok">Balanceado</span> : <span className="text-danger">Desbalanceado</span>}</Detalhe>
      </BlocoDetalhes>
      <h3 className="mb-2 text-sm font-bold text-navy-900">Itens do Lançamento</h3>
      <div className="overflow-x-auto rounded-md border border-gray-200">
        <table className="w-full text-xs">
          <thead className="bg-gray-50 text-gray-600"><tr><th className="p-2 text-left">Conta</th><th className="p-2 text-left">Relacionamento</th><th className="p-2 text-right">Débito</th><th className="p-2 text-right">Crédito</th></tr></thead>
          <tbody>{[...l.itens].sort((a, b) => a.natureza.localeCompare(b.natureza) * -1).map((i) => { const c = conta(i.contaId); const r = c ? relacionamentoDaConta(c.id) : undefined; return (
            <tr key={i.id} className="border-t border-gray-100"><td className="p-2">{c ? `${c.codigo} - ${c.nome}` : 'Conta removida'}</td><td className="p-2 text-gray-500">{r ? `${r.tipo}: ${r.nome}` : '-'}</td>
              <td className="p-2 text-right font-semibold text-danger">{i.natureza === 'D' ? brl(i.valor) : ''}</td><td className="p-2 text-right font-semibold text-positivo">{i.natureza === 'C' ? brl(i.valor) : ''}</td></tr>
          ); })}</tbody>
          <tfoot className="border-t-2 border-gray-200 bg-gray-50 font-semibold"><tr><td className="p-2" colSpan={2}>Totais</td><td className="p-2 text-right text-danger">{brl(totalD(l))}</td><td className="p-2 text-right text-positivo">{brl(totalC(l))}</td></tr></tfoot>
        </table>
      </div>
    </Modal>
  );
}

type ItemForm = { id: string; contaId: string; valor: string };
export function FormLancamento({ l, escolaId, onFechar }: { l?: Lancamento; escolaId: string; onFechar: () => void }) {
  const toast = useToast();
  const contas = useDB((s) => s.contasContabeis);
  const ativas = useMemo(() => contas.filter((c) => c.tipo === 'Analítica' && c.aceitaLancamento && c.ativo).sort((a, b) => a.codigo.localeCompare(b.codigo, 'pt-BR', { numeric: true })), [contas]);
  const doLanc = (nat: 'D' | 'C'): ItemForm[] => {
    const itens = l?.itens.filter((i) => i.natureza === nat).map((i) => ({ id: i.id, contaId: i.contaId, valor: String(i.valor) })) || [];
    return itens.length ? itens : [{ id: uid(), contaId: '', valor: '' }];
  };
  const [data, setData] = useState(l?.data || hoje());
  const [historico, setHistorico] = useState(l?.historico || '');
  const [deb, setDeb] = useState<ItemForm[]>(doLanc('D'));
  const [cred, setCred] = useState<ItemForm[]>(doLanc('C'));
  const [erro, setErro] = useState('');
  const tD = round2(deb.reduce((a, i) => a + (+i.valor || 0), 0));
  const tC = round2(cred.reduce((a, i) => a + (+i.valor || 0), 0));
  const ok = Math.abs(tD - tC) < 0.005 && tD > 0;
  function salvar() {
    if (!data || !historico.trim()) { setErro('Informe a data e o histórico'); return; }
    const itens: ItemLanc[] = [...deb.map((i) => ({ ...i, natureza: 'D' as const })), ...cred.map((i) => ({ ...i, natureza: 'C' as const }))]
      .filter((i) => i.contaId || +i.valor).map((i) => ({ id: i.id, contaId: i.contaId, natureza: i.natureza, valor: round2(+i.valor) }));
    if (itens.some((i) => !i.contaId)) { setErro('Selecione a conta de todos os itens'); return; }
    if (itens.some((i) => !(i.valor > 0))) { setErro('Informe o valor de todos os itens'); return; }
    if (!itens.some((i) => i.natureza === 'D') || !itens.some((i) => i.natureza === 'C')) { setErro('O lançamento precisa de ao menos um débito e um crédito'); return; }
    if (!ok) { setErro(`Lançamento desbalanceado: diferença de ${brl(Math.abs(tD - tC))}`); return; }
    if (anoEncerrado(escolaId, data) || (l && anoEncerrado(escolaId, l.data))) { setErro(`O exercício ${data.slice(0, 4)} está encerrado. Para lançar nesse ano, exclua antes o encerramento.`); return; }
    if (l) atualizarLancamento(l.id, { data, historico: historico.trim(), itens });
    else criarLancamento({ escolaId, data, historico: historico.trim(), tipo: 'Manual', itens });
    toast(l ? 'Lançamento atualizado!' : 'Lançamento criado com sucesso!', 'sucesso', `Débito ${brl(tD)} = Crédito ${brl(tC)}`);
    onFechar();
  }
  const Bloco = ({ nat, itens, setItens }: { nat: 'D' | 'C'; itens: ItemForm[]; setItens: (x: ItemForm[]) => void }) => {
    const nome = nat === 'D' ? 'Débito' : 'Crédito';
    return (
      <div className={cx('rounded-lg border p-3', nat === 'D' ? 'border-red-200 bg-red-50/50' : 'border-green-200 bg-green-50/50')}>
        <div className="mb-2 flex items-center justify-between">
          <h4 className={cx('text-sm font-bold', nat === 'D' ? 'text-danger' : 'text-positivo')}>{nome}s</h4>
          <Button size="sm" variant={nat === 'D' ? 'danger' : 'success'} icon={<Plus size={12} />} onClick={() => setItens([...itens, { id: uid(), contaId: '', valor: '' }])}>Adicionar {nome}</Button>
        </div>
        <div className="space-y-2">
          {itens.map((i, n) => {
            const c = ativas.find((x) => x.id === i.contaId) || contas.find((x) => x.id === i.contaId);
            const rel = c ? relacionamentoDaConta(c.id) : undefined;
            return (
              <div key={i.id} className="rounded-md border border-gray-200 bg-painel p-3">
                <div className="mb-1 flex items-center justify-between"><span className={cx('text-[11px] font-semibold', nat === 'D' ? 'text-danger' : 'text-positivo')}>{nome} {n + 1}</span>
                  {itens.length > 1 && <IconBtn tone="delete" title={`Remover ${nome.toLowerCase()}`} onClick={() => setItens(itens.filter((x) => x.id !== i.id))}><Trash2 size={12} /></IconBtn>}</div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <Field label="Código da Conta" required>
                    <Select value={i.contaId} onChange={(e) => setItens(itens.map((x) => (x.id === i.id ? { ...x, contaId: e.target.value } : x)))} placeholder="Selecione o código">
                      {c && !ativas.some((x) => x.id === c.id) && <option value={c.id}>{c.codigo} - {c.nome} (inativa)</option>}
                      {ativas.map((x) => <option key={x.id} value={x.id}>{x.codigo} - {x.nome}</option>)}
                    </Select>
                  </Field>
                  <Field label={rel ? rel.tipo : 'Descrição da Conta'}><Input readOnly className="bg-gray-50" value={rel ? rel.nome : c?.nome || ''} /></Field>
                  <Field label="Valor" required><InputMoeda value={i.valor} onValor={(valor) => setItens(itens.map((x) => (x.id === i.id ? { ...x, valor } : x)))} /></Field>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };
  return (
    <Modal aberto onFechar={onFechar} titulo={l ? 'Editar Lançamento' : 'Novo Lançamento Contábil'} icone={<Pencil size={15} />} tamanho="lg"
      rodape={<RodapeForm onCancelar={onFechar} onSalvar={salvar} salvarTexto={l ? 'Atualizar' : 'Salvar'} extra={
        <div className="mr-auto flex flex-wrap items-center gap-3 text-xs">
          <span>Débito: <b className="text-danger">{brl(tD)}</b></span>
          <Badge tone={ok ? 'green' : 'red'} icon={ok ? <CircleCheck size={11} /> : <TriangleAlert size={11} />}>{ok ? 'Balanceado' : 'Desbalanceado'}</Badge>
          <span>Crédito: <b className="text-positivo">{brl(tC)}</b></span>
          <span>Diferença: <b>{brl(Math.abs(tD - tC))}</b></span>
        </div>} />}>
      {l?.tipo === 'Automático' && <Aviso className="mb-3" tipo="warn">Lançamento gerado automaticamente ({l.origem?.rotulo || 'sem origem'}). Se o documento de origem for alterado, o lançamento pode ser gerado de novo.</Aviso>}
      <div className="grid gap-3 sm:grid-cols-[180px_1fr]">
        <Field label="Data do Lançamento" required><Input type="date" value={data} onChange={(e) => setData(e.target.value)} /></Field>
        <Field label="Histórico" required><Input value={historico} placeholder="Descrição do fato contábil" onChange={(e) => setHistorico(e.target.value)} /></Field>
      </div>
      <div className="mt-3 space-y-3">
        {Bloco({ nat: 'D', itens: deb, setItens: setDeb })}
        {Bloco({ nat: 'C', itens: cred, setItens: setCred })}
      </div>
      {erro && <Aviso className="mt-3" tipo="erro">{erro}</Aviso>}
    </Modal>
  );
}

// =====================================================================================
// Conciliação bancária (contabilidade)
// =====================================================================================
export function AbaConciliacaoContabil({ escolaId }: { escolaId: string }) {
  const { pode, escola } = useAuth();
  const toast = useToast();
  const lancamentos = useDB((s) => s.lancamentos);
  const contas = useDB((s) => s.contasContabeis);
  const transacoes = useDB((s) => s.transacoes);
  const [f, setF] = useState({ conta: '', de: '', ate: '', busca: '' });
  const [sel, setSel] = useState<string[]>([]);
  const [editar, setEditar] = useState<Lancamento | null>(null);
  const comMov = useMemo(() => contas.filter((c) => c.tipo === 'Analítica' && lancamentos.some((l) => l.escolaId === escolaId && l.itens.some((i) => i.contaId === c.id))), [contas, lancamentos, escolaId]);
  const lista = useMemo(() => lancamentos.filter((l) => l.escolaId === escolaId && (!f.conta || l.itens.some((i) => i.contaId === f.conta)) && dentro(l.data, f.de, f.ate) && contem(`${l.historico} ${l.origem?.rotulo || ''}`, f.busca))
    .sort((a, b) => b.data.localeCompare(a.data) || b.numero - a.numero), [lancamentos, escolaId, f]);
  const conciliados = lista.filter((l) => l.status === 'Conciliado').length;
  function marcar(ids: string[], status: Lancamento['status']) {
    db.transacao(() => ids.forEach((id) => db.atualizar('lancamentos', id, { status })));
  }
  function automatica() {
    // Concilia os lançamentos cuja movimentação bancária já foi conciliada com o extrato no Financeiro
    const ok = new Set(transacoes.filter((t) => t.status === 'Conciliado').map((t) => t.origem.id));
    const ids = lista.filter((l) => l.status === 'Pendente' && l.origem && ok.has(l.origem.id)).map((l) => l.id);
    marcar(ids, 'Conciliado');
    toast(ids.length ? `${ids.length} lançamento(s) conciliado(s) automaticamente` : 'Nenhum lançamento para conciliar', ids.length ? 'sucesso' : 'info', ids.length ? 'Movimentações já conciliadas com o extrato no Financeiro' : 'Concilie primeiro as transações com o extrato OFX em Financeiro › Conciliação Bancária.');
  }
  function relatorio() {
    exportarPDF({
      titulo: 'Conciliação Contábil', arquivo: 'conciliacao_contabil', paisagem: true, minimos: { 0: 60 },
      subtitulo: `${escola?.nome || ''} • ${f.de || f.ate ? `Período: ${f.de ? dataBR(f.de) : 'início'} a ${f.ate ? dataBR(f.ate) : 'hoje'}` : 'Todo o período'}${f.conta ? ` • Conta ${codigoConta(f.conta)}` : ''}`,
      colunas: ['Nº. do Lanç.', 'Data', 'Histórico', 'Tipo', 'Valor', 'Débitos', 'Créditos', 'Status'],
      linhas: lista.map((l) => [l.numero, dataBR(l.data), l.historico, l.tipo, brl(totalD(l)), contasDoLanc(l, 'D'), contasDoLanc(l, 'C'), l.status]),
      rodape: [`Total: ${lista.length} lançamento(s) • Conciliados: ${conciliados} • Pendentes: ${lista.length - conciliados} • Taxa de conciliação: ${lista.length ? ((conciliados / lista.length) * 100).toFixed(1) : '0.0'}%`],
    });
  }
  return (
    <Card title="Conciliação Bancária (Contabilidade)">
      <div className="mb-4 rounded-lg bg-purple-50/50 p-3">
        <div className="grid gap-2 md:grid-cols-4">
          <Select value={f.conta} onChange={(e) => setF({ ...f, conta: e.target.value })} placeholder="Todas as contas">{comMov.map((c) => <option key={c.id} value={c.id}>{c.codigo} - {c.nome}</option>)}</Select>
          <Input type="date" aria-label="Data inicial" value={f.de} onChange={(e) => setF({ ...f, de: e.target.value })} />
          <Input type="date" aria-label="Data final" value={f.ate} onChange={(e) => setF({ ...f, ate: e.target.value })} />
          <Input placeholder="Buscar..." value={f.busca} onChange={(e) => setF({ ...f, busca: e.target.value })} />
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {pode('contabilidade', 'editar') && <>
            <Button variant="blue" icon={<WandSparkles size={14} />} onClick={automatica}>Conciliação Automática</Button>
            <Button variant="success" icon={<CircleCheck size={14} />} disabled={!sel.length} onClick={() => { marcar(sel, 'Conciliado'); toast(`${sel.length} lançamento(s) conciliado(s)`); setSel([]); }}>Conciliar Selecionados ({sel.length})</Button>
          </>}
          <Button variant="gray" icon={<FileText size={14} />} onClick={relatorio}>Gerar Relatório</Button>
          <span className="ml-auto self-center text-xs text-gray-600">{conciliados} de {lista.length} conciliados</span>
        </div>
      </div>
      <DataTable dados={lista} porPagina={15} selecionavel={pode('contabilidade', 'editar')} selecionados={sel} onSelecionar={setSel} cabecalhoMaiusculo vazio="Nenhum lançamento no período" colunas={[
        { chave: 'data', titulo: 'Data', ordenavel: true, render: (l) => dataBR(l.data) },
        { chave: 'historico', titulo: 'Histórico', ordenavel: true },
        { chave: 'tipo', titulo: 'Tipo', render: (l) => <Badge tone={tomStatus(l.tipo)}>{l.tipo}</Badge> },
        { chave: 'valor', titulo: 'Valor', alinhar: 'right', valor: (l) => totalD(l), ordenavel: true, render: (l) => brl(totalD(l)) },
        { chave: 'contas', titulo: 'Conta Contábil', render: (l) => <span className="text-[11px] text-gray-600">D: {contasDoLanc(l, 'D')} | C: {contasDoLanc(l, 'C')}</span> },
        { chave: 'status', titulo: 'Status', render: (l) => <Badge tone={tomStatus(l.status)}>{l.status}</Badge> },
        { chave: 'acoes', titulo: 'Ações', alinhar: 'center', render: (l) => (pode('contabilidade', 'editar') ? (
          <div className="flex items-center justify-center gap-1.5">
            <IconBtn tone="edit" title="Editar lançamento" onClick={() => setEditar(l)}><Pencil size={13} /></IconBtn>
            {l.status === 'Pendente'
              ? <IconBtn tone="pay" title="Conciliar" onClick={() => { marcar([l.id], 'Conciliado'); toast('Lançamento conciliado'); }}><CircleCheck size={13} /></IconBtn>
              : <IconBtn tone="gray" title="Desfazer conciliação" onClick={() => { marcar([l.id], 'Pendente'); toast('Conciliação desfeita', 'info'); }}><Undo2 size={13} /></IconBtn>}
          </div>) : null) },
      ]} />
      {editar && <FormLancamento l={editar} escolaId={escolaId} onFechar={() => setEditar(null)} />}
    </Card>
  );
}
