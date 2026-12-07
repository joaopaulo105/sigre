// Aba "Movimentações" (produtos em estoque, saídas) e aba "Histórico" do Controle de Estoque.
import { useMemo, useState } from 'react';
import { ArrowRightLeft, Boxes, FileDown, Info, LogOut, Package, PackageMinus, Pencil } from 'lucide-react';
import { useAuth } from '../../context/auth';
import { useToast } from '../../context/toast';
import { useDB } from '../../lib/db';
import { brl, contem, dataBR, dataHoraBR, dentro, hoje, num, round2, soma } from '../../lib/format';
import { editarMovimentacao, excluirMovimentacao, registrarSaida, saidaEmLote } from '../../lib/estoque';
import { exportarCSV, exportarPDF } from '../../lib/arquivos';
import type { HistoricoEstoque, Lote, MovEstoque } from '../../lib/types';
import { Acoes, Aviso, Button, Card, Field, Filtros, Input, Select, cx } from '../../components/ui';
import { DataTable } from '../../components/DataTable';
import { BlocoDetalhes, Detalhe, Modal, RodapeForm, useConfirmar } from '../../components/Modal';

export function AbaMovimentacoes() {
  const { doEscopo, usuario, pode } = useAuth();
  const toast = useToast();
  const confirmar = useConfirmar();
  const lotes = useDB((s) => s.lotes);
  const movs = useDB((s) => s.movEstoque);
  const [fl, setFl] = useState({ prod: '', un: '', min: '', max: '' });
  const [fm, setFm] = useState({ de: '', ate: '', prod: '', un: '', motivo: '', tipo: '' });
  const [modal, setModal] = useState<'individual' | 'lote' | null>(null);
  const [verMov, setVerMov] = useState<MovEstoque | null>(null);
  const [editMov, setEditMov] = useState<MovEstoque | null>(null);

  const disponiveis = useMemo(() => doEscopo(lotes).filter((l) => l.saldo > 0).sort((a, b) => a.nome.localeCompare(b.nome)), [lotes, doEscopo]);
  const listaLotes = disponiveis.filter((l) => (contem(l.nome, fl.prod) || contem(l.codigo, fl.prod)) && contem(l.unidade, fl.un) && (!fl.min || l.saldo >= +fl.min) && (!fl.max || l.saldo <= +fl.max));
  const listaMovs = useMemo(() => doEscopo(movs).filter((m) => dentro(m.data, fm.de, fm.ate) && (contem(m.produto, fm.prod) || contem(m.codigo, fm.prod)) && contem(m.unidade, fm.un) && contem(m.motivo, fm.motivo) && (!fm.tipo || m.tipo === fm.tipo))
    .sort((a, b) => b.data.localeCompare(a.data)), [movs, fm, doEscopo]);

  async function excluir(m: MovEstoque) {
    if (!(await confirmar({ titulo: 'Excluir movimentação', mensagem: `A saída de ${num(m.quantidade)} ${m.unidade} de ${m.produto} será excluída e a quantidade voltará para o estoque.`, confirmar: 'Excluir' }))) return;
    excluirMovimentacao(m, usuario?.nome || '-');
    toast('Movimentação excluída e estoque atualizado');
  }

  return (
    <div className="space-y-5">
      <Card title={<>Produtos em Entradas <span className="font-normal text-gray-500">({disponiveis.length} produtos)</span></>} icon={<Boxes size={16} />}
        actions={pode('estoque', 'cadastrar') && <>
          <Button variant="success" size="sm" icon={<LogOut size={13} />} onClick={() => setModal('individual')}>Saída Individual</Button>
          <Button variant="blue" size="sm" icon={<PackageMinus size={13} />} onClick={() => setModal('lote')}>Saída em Lote</Button>
        </>}>
        <Filtros>
          <Input placeholder="Produto ou código" value={fl.prod} onChange={(e) => setFl({ ...fl, prod: e.target.value })} />
          <Input placeholder="Unidade" value={fl.un} onChange={(e) => setFl({ ...fl, un: e.target.value })} />
          <Input type="number" placeholder="Qtd. mín." value={fl.min} onChange={(e) => setFl({ ...fl, min: e.target.value })} />
          <Input type="number" placeholder="Qtd. máx." value={fl.max} onChange={(e) => setFl({ ...fl, max: e.target.value })} />
          <Button variant="ghost" onClick={() => setFl({ prod: '', un: '', min: '', max: '' })}>Limpar</Button>
        </Filtros>
        <DataTable dados={listaLotes} vazio="Nenhum produto com saldo em estoque" colunas={[
          { chave: 'codigo', titulo: 'Código', ordenavel: true },
          { chave: 'nome', titulo: 'Nome do Produto', ordenavel: true },
          { chave: 'unidade', titulo: 'Unidade', alinhar: 'center' },
          { chave: 'saldo', titulo: 'Quantidade', alinhar: 'center', ordenavel: true, valor: (l) => l.saldo, render: (l) => <b>{num(l.saldo)}</b> },
          { chave: 'vu', titulo: 'Valor Unit.', alinhar: 'right', render: (l) => brl(l.valorUnitario) },
          { chave: 'vt', titulo: 'Valor Total', alinhar: 'right', render: (l) => <b>{brl(l.saldo * l.valorUnitario)}</b> },
          { chave: 'fornecedor', titulo: 'Fornecedor' },
          { chave: 'notaFiscal', titulo: 'Nota Fiscal', alinhar: 'center' },
          { chave: 'data', titulo: 'Data', alinhar: 'center', ordenavel: true, render: (l) => dataBR(l.data) },
        ]} />
      </Card>

      <Card title={<>Movimentações de Estoque <span className="font-normal text-gray-500">({listaMovs.length})</span></>} icon={<ArrowRightLeft size={16} />}>
        <Filtros>
          <Input type="date" value={fm.de} onChange={(e) => setFm({ ...fm, de: e.target.value })} aria-label="Data inicial" />
          <Input type="date" value={fm.ate} onChange={(e) => setFm({ ...fm, ate: e.target.value })} aria-label="Data final" />
          <Input placeholder="Produto ou código" value={fm.prod} onChange={(e) => setFm({ ...fm, prod: e.target.value })} />
          <Input placeholder="Unidade" value={fm.un} onChange={(e) => setFm({ ...fm, un: e.target.value })} />
          <Input placeholder="Motivo" value={fm.motivo} onChange={(e) => setFm({ ...fm, motivo: e.target.value })} />
          <Select value={fm.tipo} onChange={(e) => setFm({ ...fm, tipo: e.target.value })} placeholder="Todos os tipos"><option>Saída</option><option>Entrada</option></Select>
          <Button variant="ghost" onClick={() => setFm({ de: '', ate: '', prod: '', un: '', motivo: '', tipo: '' })}>Limpar Filtros</Button>
        </Filtros>
        <DataTable dados={listaMovs} vazio="Nenhuma movimentação encontrada" colunas={[
          { chave: 'data', titulo: 'Data', ordenavel: true, render: (m) => dataBR(m.data) },
          { chave: 'produto', titulo: 'Produto', ordenavel: true },
          { chave: 'codigo', titulo: 'Código', alinhar: 'center' },
          { chave: 'unidade', titulo: 'Unidade', alinhar: 'center' },
          { chave: 'quantidade', titulo: 'Quantidade', alinhar: 'center', render: (m) => <b>{num(m.quantidade)}</b> },
          { chave: 'motivo', titulo: 'Motivo' },
          { chave: 'tipo', titulo: 'Tipo', alinhar: 'center', render: (m) => <span className={cx('font-semibold', m.tipo === 'Saída' ? 'text-danger' : 'text-positivo')}>{m.tipo}</span> },
          { chave: 'acoes', titulo: 'Ações', alinhar: 'center', render: (m) => <Acoes onVer={() => setVerMov(m)} onEditar={pode('estoque', 'editar') ? () => setEditMov(m) : undefined} onExcluir={pode('estoque', 'excluir') ? () => excluir(m) : undefined} /> },
        ]} />
      </Card>

      <SaidaIndividual aberto={modal === 'individual'} onFechar={() => setModal(null)} lotes={disponiveis} />
      <SaidaLote aberto={modal === 'lote'} onFechar={() => setModal(null)} lotes={disponiveis} />
      <Modal aberto={!!verMov} onFechar={() => setVerMov(null)} titulo="Detalhes da Movimentação" icone={<Info size={16} />} rodape={<Button variant="light" onClick={() => setVerMov(null)}>Fechar</Button>}>
        {verMov && <>
          <BlocoDetalhes titulo="Informações do Produto">
            <Detalhe rotulo="Nome do Produto">{verMov.produto}</Detalhe><Detalhe rotulo="Código">{verMov.codigo}</Detalhe>
            <Detalhe rotulo="Unidade">{verMov.unidade}</Detalhe><Detalhe rotulo="Quantidade">{num(verMov.quantidade)}</Detalhe>
            <Detalhe rotulo="Valor Unitário">{brl(verMov.valorUnitario)}</Detalhe><Detalhe rotulo="Valor Total">{brl(verMov.quantidade * verMov.valorUnitario)}</Detalhe>
          </BlocoDetalhes>
          <BlocoDetalhes titulo="Detalhes da Movimentação">
            <Detalhe rotulo="Tipo">{verMov.tipo}{verMov.lote ? ' (em lote)' : ''}</Detalhe><Detalhe rotulo="Data">{dataBR(verMov.data)}</Detalhe>
            <Detalhe rotulo="Motivo">{verMov.motivo}</Detalhe><Detalhe rotulo="Responsável">{verMov.responsavel}</Detalhe>
            <Detalhe rotulo="Registrado em">{dataHoraBR(verMov.criadoEm)}</Detalhe>
          </BlocoDetalhes>
        </>}
      </Modal>
      {editMov && <EditarMov mov={editMov} lote={lotes.find((l) => l.id === editMov.loteId)} onFechar={() => setEditMov(null)} />}
    </div>
  );
}

function SaidaIndividual({ aberto, onFechar, lotes }: { aberto: boolean; onFechar: () => void; lotes: Lote[] }) {
  const { usuario } = useAuth();
  const toast = useToast();
  const [v, setV] = useState({ loteId: '', qtd: '', data: hoje(), motivo: '' });
  const [erro, setErro] = useState('');
  const lote = lotes.find((l) => l.id === v.loteId);
  const fechar = () => { setV({ loteId: '', qtd: '', data: hoje(), motivo: '' }); setErro(''); onFechar(); };
  function salvar() {
    if (!lote || !(+v.qtd > 0) || !v.data || !v.motivo.trim()) { setErro('Preencha todos os campos obrigatórios.'); return; }
    if (+v.qtd > lote.saldo) { setErro(`Quantidade maior que o disponível (${num(lote.saldo)} ${lote.unidade}).`); return; }
    registrarSaida(lote, +v.qtd, v.data, v.motivo.trim(), usuario?.nome || '-');
    toast('Saída registrada com sucesso!');
    fechar();
  }
  return (
    <Modal aberto={aberto} onFechar={fechar} titulo="Saída Individual do Estoque" icone={<LogOut size={16} />} rodape={<RodapeForm onCancelar={fechar} onSalvar={salvar} salvarTexto="Registrar Saída" />}>
      <div className="space-y-3">
        <Field label="Produto" required>
          <Select value={v.loteId} onChange={(e) => setV({ ...v, loteId: e.target.value })} placeholder="Selecione o produto">
            {lotes.map((l) => <option key={l.id} value={l.id}>{l.nome} ({l.codigo}) - Qtd: {num(l.saldo)} {l.unidade}</option>)}
          </Select>
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Quantidade" required hint={lote ? `Disponível: ${num(lote.saldo)} ${lote.unidade}` : undefined}><Input type="number" min="0" step="0.01" value={v.qtd} onChange={(e) => setV({ ...v, qtd: e.target.value })} /></Field>
          <Field label="Data da Saída" required><Input type="date" value={v.data} onChange={(e) => setV({ ...v, data: e.target.value })} /></Field>
        </div>
        <Field label="Motivo da Saída" required><Input value={v.motivo} onChange={(e) => setV({ ...v, motivo: e.target.value })} placeholder="Ex: Preparo da merenda" /></Field>
        {erro && <p className="text-xs text-danger">{erro}</p>}
      </div>
    </Modal>
  );
}

function SaidaLote({ aberto, onFechar, lotes }: { aberto: boolean; onFechar: () => void; lotes: Lote[] }) {
  const { usuario } = useAuth();
  const toast = useToast();
  const [data, setData] = useState(hoje());
  const [motivo, setMotivo] = useState('');
  const [qtds, setQtds] = useState<Record<string, number>>({});
  const [erro, setErro] = useState('');
  const sel = Object.keys(qtds);
  const fechar = () => { setQtds({}); setMotivo(''); setData(hoje()); setErro(''); onFechar(); };
  const alternar = (l: Lote) => setQtds((q) => { const n = { ...q }; if (l.id in n) delete n[l.id]; else n[l.id] = l.saldo; return n; });
  function confirmar() {
    if (!data || !motivo.trim()) { setErro('Informe a data e o motivo da saída.'); return; }
    if (!sel.length) { setErro('Selecione ao menos um produto.'); return; }
    const itens = sel.map((id) => ({ lote: lotes.find((l) => l.id === id)!, quantidade: qtds[id] }));
    const inval = itens.find((i) => !(i.quantidade > 0) || i.quantidade > i.lote.saldo);
    if (inval) { setErro(`Quantidade inválida para ${inval.lote.nome} (disponível: ${num(inval.lote.saldo)}).`); return; }
    saidaEmLote(itens, data, motivo.trim(), usuario?.nome || '-');
    toast(`Saída em lote registrada (${itens.length} produtos)`);
    fechar();
  }
  return (
    <Modal aberto={aberto} onFechar={fechar} titulo="Saída em Lote do Estoque" icone={<PackageMinus size={16} />} tamanho="lg" cabecalhoClaro
      rodape={<><Button variant="outline" onClick={fechar}>Cancelar</Button><Button variant="blue" onClick={confirmar}>Confirmar Saída em Lote ({sel.length})</Button></>}>
      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <Field label="Data da Saída" required><Input type="date" value={data} onChange={(e) => setData(e.target.value)} /></Field>
        <Field label="Motivo da Saída" required><Input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ex: Distribuição para escolas" /></Field>
      </div>
      <h3 className="mb-1 text-sm font-bold text-navy-900">Selecione os Produtos e Quantidades</h3>
      <Aviso className="mb-3">Ao selecionar um produto, a quantidade será automaticamente definida como o total disponível no estoque. Você pode ajustar conforme necessário.</Aviso>
      <div className="overflow-x-auto rounded-md border border-gray-200">
        <table className="w-full text-xs">
          <thead className="bg-gray-50 text-gray-600"><tr><th className="p-2"><input type="checkbox" className="accent-agua" aria-label="Selecionar todos" checked={sel.length === lotes.length && lotes.length > 0} onChange={(e) => setQtds(e.target.checked ? Object.fromEntries(lotes.map((l) => [l.id, l.saldo])) : {})} /></th>
            <th className="p-2 text-left">Código</th><th className="p-2 text-left">Nome do Produto</th><th className="p-2">Unidade</th><th className="p-2">Disponível</th><th className="p-2">Quantidade de Saída</th><th className="p-2 text-right">Valor Unit.</th></tr></thead>
          <tbody>
            {lotes.map((l) => (
              <tr key={l.id} className={cx('border-t border-gray-100', l.id in qtds && 'bg-blue-50/60')}>
                <td className="p-2 text-center"><input type="checkbox" className="accent-agua" aria-label={`Selecionar ${l.nome}`} checked={l.id in qtds} onChange={() => alternar(l)} /></td>
                <td className="p-2">{l.codigo}</td><td className="p-2">{l.nome}</td><td className="p-2 text-center">{l.unidade}</td><td className="p-2 text-center font-bold">{num(l.saldo)}</td>
                <td className="p-2 text-center">{l.id in qtds ? <Input className="mx-auto w-24 py-1 text-xs" type="number" min="0" max={l.saldo} step="0.01" value={qtds[l.id]} onChange={(e) => setQtds({ ...qtds, [l.id]: +e.target.value })} /> : '-'}</td>
                <td className="p-2 text-right">{brl(l.valorUnitario)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!lotes.length && <p className="py-6 text-center text-xs text-gray-400">Nenhum produto disponível no estoque</p>}
      </div>
      {sel.length > 0 && <p className="mt-2 text-right text-xs text-gray-600">Valor total da saída: <b>{brl(soma(sel, (id) => (qtds[id] || 0) * (lotes.find((l) => l.id === id)?.valorUnitario || 0)))}</b></p>}
      {erro && <p className="mt-2 text-xs text-danger">{erro}</p>}
    </Modal>
  );
}

function EditarMov({ mov, lote, onFechar }: { mov: MovEstoque; lote?: Lote; onFechar: () => void }) {
  const toast = useToast();
  const [v, setV] = useState({ quantidade: String(mov.quantidade), data: mov.data, motivo: mov.motivo });
  const [erro, setErro] = useState('');
  const max = round2((lote?.saldo || 0) + mov.quantidade);
  function salvar() {
    if (!(+v.quantidade > 0) || !v.data || !v.motivo.trim()) { setErro('Preencha todos os campos.'); return; }
    if (+v.quantidade > max) { setErro(`Quantidade máxima disponível: ${num(max)}`); return; }
    editarMovimentacao(mov, { quantidade: +v.quantidade, data: v.data, motivo: v.motivo.trim() });
    toast('Movimentação atualizada');
    onFechar();
  }
  return (
    <Modal aberto onFechar={onFechar} titulo="Editar Movimentação de Estoque" icone={<Pencil size={15} />} rodape={<RodapeForm onCancelar={onFechar} onSalvar={salvar} />}>
      <p className="mb-3 text-sm text-gray-700"><Package size={14} className="mr-1 inline" />{mov.produto} ({mov.codigo})</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Quantidade" required hint={`Máximo: ${num(max)} ${mov.unidade}`}><Input type="number" min="0" step="0.01" value={v.quantidade} onChange={(e) => setV({ ...v, quantidade: e.target.value })} /></Field>
        <Field label="Data" required><Input type="date" value={v.data} onChange={(e) => setV({ ...v, data: e.target.value })} /></Field>
      </div>
      <Field className="mt-3" label="Motivo" required><Input value={v.motivo} onChange={(e) => setV({ ...v, motivo: e.target.value })} /></Field>
      {erro && <p className="mt-2 text-xs text-danger">{erro}</p>}
    </Modal>
  );
}

export function AbaHistorico() {
  const { doEscopo } = useAuth();
  const toast = useToast();
  const hist = useDB((s) => s.historicoEstoque);
  const [cat, setCat] = useState<'saida' | 'exclusao'>('saida');
  const [busca, setBusca] = useState('');
  const [ver, setVer] = useState<HistoricoEstoque | null>(null);
  const lista = useMemo(() => doEscopo(hist).filter((h) => h.categoria === cat && (contem(h.produto, busca) || contem(h.motivo, busca) || contem(h.responsavel, busca)))
    .sort((a, b) => b.dataHora.localeCompare(a.dataHora)), [hist, cat, busca, doEscopo]);
  const linhas = lista.map((h) => ({ 'Data e Hora': dataHoraBR(h.dataHora), Produto: h.produto, Quantidade: num(h.quantidade), Unidade: h.unidade, 'Valor Total': brl(h.valorTotal), Motivo: h.motivo, 'Responsável': h.responsavel }));
  const titulo = cat === 'saida' ? 'Saídas de Itens' : 'Exclusões';
  return (
    <Card title="Histórico do Sistema">
      <div className="mb-3 flex gap-2">
        {(['saida', 'exclusao'] as const).map((c) => (
          <button key={c} type="button" onClick={() => setCat(c)} className={cx('rounded-md border px-3 py-1.5 text-xs font-semibold', cat === c ? 'border-gelo bg-gelo text-fundo' : 'border-gray-200 bg-painel text-gray-700 hover:bg-gray-50')}>
            {c === 'saida' ? 'Saídas de Itens' : 'Exclusões'}
          </button>
        ))}
      </div>
      <div className="mb-3 flex flex-wrap gap-2">
        <Input className="min-w-[240px] flex-1" placeholder="Buscar por produto, motivo ou responsável..." value={busca} onChange={(e) => setBusca(e.target.value)} />
        <Button variant="outline" icon={<FileDown size={14} />} onClick={() => { if (!linhas.length) return toast('Nada para exportar', 'info'); exportarCSV(`historico_${cat}`, linhas); toast('CSV exportado com sucesso!', 'sucesso', `${linhas.length} registro(s)`); }}>CSV</Button>
        <Button variant="outline" icon={<FileDown size={14} />} onClick={() => { if (!linhas.length) return toast('Nada para exportar', 'info'); exportarPDF({ titulo: `Histórico - ${titulo}`, colunas: Object.keys(linhas[0]), linhas: linhas.map((l) => Object.values(l)), arquivo: `historico_${cat}`, paisagem: true }); }}>PDF</Button>
      </div>
      <DataTable dados={lista} vazio={cat === 'saida' ? 'Nenhuma saída de item encontrada' : 'Nenhuma exclusão encontrada'} colunas={[
        { chave: 'dataHora', titulo: 'Data e Hora', alinhar: 'center', render: (h) => dataHoraBR(h.dataHora) },
        { chave: 'produto', titulo: 'Produto', alinhar: 'center' },
        { chave: 'quantidade', titulo: 'Quantidade', alinhar: 'center', render: (h) => num(h.quantidade) },
        { chave: 'unidade', titulo: 'Unidade', alinhar: 'center' },
        { chave: 'valorTotal', titulo: 'Valor Total', alinhar: 'center', render: (h) => brl(h.valorTotal) },
        { chave: 'motivo', titulo: 'Motivo', alinhar: 'center' },
        { chave: 'responsavel', titulo: 'Responsável', alinhar: 'center' },
        { chave: 'acoes', titulo: 'Ações', alinhar: 'center', render: (h) => <Acoes onVer={() => setVer(h)} /> },
      ]} />
      <Modal aberto={!!ver} onFechar={() => setVer(null)} titulo="Detalhes do Registro" icone={<Info size={16} />} rodape={<Button variant="light" onClick={() => setVer(null)}>Fechar</Button>}>
        {ver && <BlocoDetalhes titulo={titulo}>
          <Detalhe rotulo="Data e Hora">{dataHoraBR(ver.dataHora)}</Detalhe><Detalhe rotulo="Produto">{ver.produto}</Detalhe>
          <Detalhe rotulo="Quantidade">{num(ver.quantidade)} {ver.unidade}</Detalhe><Detalhe rotulo="Valor Total">{brl(ver.valorTotal)}</Detalhe>
          <Detalhe rotulo="Motivo">{ver.motivo}</Detalhe><Detalhe rotulo="Responsável">{ver.responsavel}</Detalhe>
        </BlocoDetalhes>}
      </Modal>
    </Card>
  );
}
