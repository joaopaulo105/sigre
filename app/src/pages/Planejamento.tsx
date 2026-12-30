// Planejamento: ATAs (registro, aprovação), transferência de saldos e histórico.
import { useMemo, useState } from 'react';
import { CircleCheck, Clock, Download, Eye, Inbox, Info, Pencil, Plus, RotateCcw, Save, Trash2, X } from 'lucide-react';
import { useAuth } from '../context/auth';
import { useToast } from '../context/toast';
import { db, useDB } from '../lib/db';
import { useAba } from '../lib/hooks';
import { contem, dataBR, dataHoraBR, hoje, num, uid } from '../lib/format';
import { aprovarAta, contratoDaAta, contratoIncompleto, liberarAta, reverterAprovacao, rotuloContrato, saldoItemAta } from '../lib/planejamento';
import { exportarExcel } from '../lib/arquivos';
import type { Ata, ItemAta, TransferenciaSaldo } from '../lib/types';
import { Badge, Button, Card, Field, IconBtn, Input, Select, Tabs, Textarea, Vazio, cx } from '../components/ui';
import { DataTable } from '../components/DataTable';
import { BlocoDetalhes, Detalhe, Modal, RodapeForm, useConfirmar } from '../components/Modal';

type Aba = 'atas' | 'transferencias' | 'historico';

export default function Planejamento() {
  const [aba, setAba] = useAba<Aba>('atas');
  return (
    <Card className="mt-3">
      <Tabs<Aba> className="mb-4 border-b border-gray-200 pb-4" ativa={aba} onChange={setAba} abas={[{ id: 'atas', label: 'Nova ATA' }, { id: 'transferencias', label: 'Transferência de Saldos' }, { id: 'historico', label: 'Histórico' }]} />
      {aba === 'atas' && <AbaAtas />}
      {aba === 'transferencias' && <AbaTransferencias />}
      {aba === 'historico' && <AbaHistorico />}
    </Card>
  );
}

// =====================================================================================
// ATAs
// =====================================================================================
const CHIPS = [
  { id: 'Pendente', grupo: 'ap', cor: 'bg-warn' }, { id: 'Aprovado', grupo: 'ap', cor: 'bg-ok' },
  { id: 'Livre', grupo: 'vin', cor: 'bg-blue-500', label: 'Livre (Sem Contrato)' }, { id: 'Vinculada', grupo: 'vin', cor: 'bg-purple-500', label: 'Vinculada a Contrato' },
] as const;

function AbaAtas() {
  const { doEscopo, escolasIds, pode, usuario } = useAuth();
  const toast = useToast();
  const confirmar = useConfirmar();
  const atas = useDB((s) => s.atas);
  const escolas = useDB((s) => s.escolas);
  const contratos = useDB((s) => s.contratos);
  const [f, setF] = useState({ busca: '', escola: '', data: '', inicio: '', fim: '' });
  const [chip, setChip] = useState<{ ap: string; vin: string }>({ ap: '', vin: '' });
  const [form, setForm] = useState<{ ata?: Ata } | null>(null);
  const [ver, setVer] = useState<Ata | null>(null);
  const minhasEscolas = escolas.filter((e) => escolasIds.includes(e.id));
  const vinculadas = useMemo(() => new Set(contratos.map((c) => c.ataId)), [contratos]);
  const lista = useMemo(() => doEscopo(atas).filter((a) => contem(a.nome, f.busca) && (!f.escola || a.escolaId === f.escola) && (!f.data || a.dataAta === f.data)
    && (!f.inicio || a.inicioVigencia >= f.inicio) && (!f.fim || a.fimVigencia <= f.fim)
    && (!chip.ap || (chip.ap === 'Aprovado') === a.aprovado) && (!chip.vin || (chip.vin === 'Vinculada') === vinculadas.has(a.id)))
    .sort((a, b) => b.dataAta.localeCompare(a.dataAta)), [atas, f, chip, vinculadas, doEscopo]);
  const nomeEscola = (id: string) => escolas.find((e) => e.id === id)?.nome || '-';

  async function alternarAprovacao(a: Ata) {
    if (a.aprovado) {
      const c = contratoDaAta(a.id);
      if (c && !contratoIncompleto(c)) { toast('ATA vinculada a contrato', 'erro', `A aprovação não pode ser revertida: contrato ${c.numero}.`); return; }
      if (!(await confirmar({ titulo: 'Reverter aprovação', mensagem: <>A ATA <b>{a.nome}</b> voltará para <b>Pendente</b>{c ? ' e o contrato em elaboração dela será removido' : ''}. Ela só volta para Contratos quando for aprovada de novo.</>, confirmar: 'Reverter', perigo: false }))) return;
      reverterAprovacao(a.id, usuario?.nome || '-');
      toast('Aprovação revertida', 'info');
    } else {
      if (!a.itens.length) { toast('ATA sem itens', 'erro', 'Inclua ao menos um item antes de aprovar.'); return; }
      if (!(await confirmar({ titulo: 'Aprovar ATA', mensagem: <>Confirma a aprovação da ATA <b>{a.nome}</b> ({a.itens.length} {a.itens.length === 1 ? 'item' : 'itens'})? Ela irá para o módulo Contratos, para completar número, fornecedor e valores.</>, confirmar: 'Aprovar', perigo: false }))) return;
      aprovarAta(a.id, usuario?.nome || '-');
      toast('ATA aprovada com sucesso!', 'sucesso', contratoDaAta(a.id) ? 'O contrato já está em Contratos: complete número, fornecedor e valor unitário.' : undefined);
    }
  }
  async function excluir(a: Ata) {
    const c = contratoDaAta(a.id);
    if (c && !contratoIncompleto(c)) { toast('ATA vinculada a contrato', 'erro', `Exclua antes o contrato ${c.numero}.`); return; }
    if (!(await confirmar({ titulo: 'Excluir ATA', mensagem: <>Deseja excluir a ATA <b>{a.nome}</b>? As transferências de saldo{c ? ' e o contrato em elaboração' : ''} dela também serão excluídos.</>, confirmar: 'Excluir' }))) return;
    db.transacao(() => { liberarAta(a.id); db.remover('transferenciasSaldo', (t) => t.ataId === a.id); db.remover('atas', a.id); });
    toast('ATA excluída');
  }
  function exportar() {
    const produtos = db.lista('produtos');
    const linhas = lista.flatMap((a) => (a.itens.length ? a.itens : [null]).map((i) => {
      const p = i ? produtos.find((x) => x.id === i.produtoId) : undefined;
      return {
        'Nº ATA': a.nome, Escola: nomeEscola(a.escolaId), 'Central de Compras': db.achar('centrais', a.centralId)?.nome || '', 'Data ATA': dataBR(a.dataAta),
        'Início Vigência': dataBR(a.inicioVigencia), 'Fim Vigência': dataBR(a.fimVigencia), Aprovação: a.aprovado ? 'Aprovado' : 'Pendente',
        Vínculo: vinculadas.has(a.id) ? `Contrato ${rotuloContrato(contratoDaAta(a.id))}` : 'Livre', Produto: p?.nome || '', Unidade: p?.unidade || '', Quantidade: i?.quantidade ?? '',
        'Saldo Disponível': i ? saldoItemAta(a, i.id) : '', Observações: i?.observacoes || a.observacoes,
      };
    }));
    exportarExcel('atas_registradas', [{ nome: 'ATAs', linhas }]);
    toast(`${lista.length} ATA(s) exportada(s)`);
  }
  return (
    <>
      <div className="mb-2 flex justify-end">{pode('planejamento', 'cadastrar') && <Button icon={<Plus size={15} />} onClick={() => setForm({})}>Incluir Nova ATA</Button>}</div>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-[15px] font-bold text-navy-900">ATAs Registradas</h2>
        <Button variant="success" icon={<Download size={15} />} onClick={exportar}>Exportar</Button>
      </div>
      <div className="mb-2 flex flex-wrap items-start gap-2">
        <Field label="Nome da ATA" className="w-56"><Input placeholder="Buscar por nome da ATA" value={f.busca} onChange={(e) => setF({ ...f, busca: e.target.value })} /></Field>
        <Field label="Escola" hint={`${minhasEscolas.length} escola${minhasEscolas.length === 1 ? ' disponível' : 's disponíveis'}`} className="w-60">
          <Select value={f.escola} onChange={(e) => setF({ ...f, escola: e.target.value })} placeholder="Todas as escolas disponíveis">{minhasEscolas.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</Select>
        </Field>
        <Field label="Data ATA" className="w-40"><Input type="date" value={f.data} onChange={(e) => setF({ ...f, data: e.target.value })} /></Field>
        <Field label="Início Vigência" className="w-40"><Input type="date" value={f.inicio} onChange={(e) => setF({ ...f, inicio: e.target.value })} /></Field>
        <Field label="Fim Vigência" className="w-40"><Input type="date" value={f.fim} onChange={(e) => setF({ ...f, fim: e.target.value })} /></Field>
        {(f.busca || f.escola || f.data || f.inicio || f.fim || chip.ap || chip.vin) && <Button variant="ghost" className="mt-5" icon={<X size={14} />} onClick={() => { setF({ busca: '', escola: '', data: '', inicio: '', fim: '' }); setChip({ ap: '', vin: '' }); }}>Limpar</Button>}
      </div>
      <p className="mb-2 flex items-start gap-1 text-[11px] text-gray-600"><Info size={12} className="mt-0.5 shrink-0" /><span><b>Como usar os filtros:</b> Combine um filtro de aprovação (Pendente/Aprovado) com um filtro de vinculação (Livre/Vinculada) para encontrar ATAs específicas. Os filtros da mesma categoria são mutuamente exclusivos.</span></p>
      <div className="mb-4 flex flex-wrap gap-2">
        {CHIPS.map((c) => {
          const ativo = chip[c.grupo] === c.id;
          return (
            <button key={c.id} type="button" onClick={() => setChip({ ...chip, [c.grupo]: ativo ? '' : c.id })}
              className={cx('inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-medium transition', ativo ? 'border-gelo bg-gelo text-fundo' : 'border-transparent text-gray-700 hover:bg-gray-100')}>
              <span className={cx('h-4 w-1 rounded-full', c.cor)} />{'label' in c ? c.label : c.id}
            </button>
          );
        })}
      </div>
      <DataTable dados={lista} vazio={atas.length ? 'Nenhuma ATA encontrada com os filtros aplicados.' : 'Nenhuma ATA cadastrada.'} colunas={[
        { chave: 'nome', titulo: 'Nome', ordenavel: true, render: (a) => <span className="font-medium text-gray-800">{a.nome}</span> },
        { chave: 'escola', titulo: 'Escola', render: (a) => nomeEscola(a.escolaId) },
        { chave: 'dataAta', titulo: 'Data ATA', alinhar: 'center', ordenavel: true, render: (a) => dataBR(a.dataAta) },
        { chave: 'inicioVigencia', titulo: 'Início Vigência', alinhar: 'center', ordenavel: true, render: (a) => dataBR(a.inicioVigencia) },
        { chave: 'fimVigencia', titulo: 'Fim Vigência', alinhar: 'center', ordenavel: true, render: (a) => dataBR(a.fimVigencia) },
        { chave: 'itens', titulo: 'Itens', alinhar: 'center', render: (a) => a.itens.length },
        { chave: 'status', titulo: 'Status', alinhar: 'center', render: (a) => (
          <div className="flex flex-col items-center gap-1">
            {vinculadas.has(a.id) ? <Badge tone="purple">Vinculada</Badge> : <Badge tone="blue" icon={<CircleCheck size={11} />}>Livre</Badge>}
            {a.aprovado ? <Badge tone="green" icon={<CircleCheck size={11} />}>Aprovado</Badge> : <Badge tone="yellow" icon={<Clock size={11} />}>Pendente</Badge>}
          </div>) },
        { chave: 'acoes', titulo: 'Ações', alinhar: 'center', render: (a) => (
          <div className="flex items-center justify-center gap-1.5">
            {pode('planejamento', 'editar') && <IconBtn tone="orange" title={a.aprovado ? 'Reverter aprovação' : 'Aprovar ATA'} onClick={() => alternarAprovacao(a)}>{a.aprovado ? <RotateCcw size={13} /> : <CircleCheck size={13} />}</IconBtn>}
            <IconBtn tone="view" title="Visualizar" onClick={() => setVer(a)}><Eye size={14} /></IconBtn>
            {pode('planejamento', 'editar') && <IconBtn tone={a.aprovado ? 'gray' : 'edit'} title={a.aprovado ? 'ATA aprovada não pode ser editada' : 'Editar'} disabled={a.aprovado} onClick={() => setForm({ ata: a })}><Pencil size={13} /></IconBtn>}
            {pode('planejamento', 'excluir') && <IconBtn tone="delete" title="Excluir" onClick={() => excluir(a)}><Trash2 size={13} /></IconBtn>}
          </div>) },
      ]} />
      {form && <FormAta ata={form.ata} onFechar={() => setForm(null)} />}
      {ver && <DetalhesAta ata={atas.find((x) => x.id === ver.id) || ver} onFechar={() => setVer(null)} />}
    </>
  );
}

function DetalhesAta({ ata, onFechar }: { ata: Ata; onFechar: () => void }) {
  const produtos = useDB((s) => s.produtos);
  const escolas = useDB((s) => s.escolas);
  const centrais = useDB((s) => s.centrais);
  const contrato = contratoDaAta(ata.id);
  return (
    <Modal aberto onFechar={onFechar} titulo="Detalhes da ATA" icone={<Eye size={16} />} tamanho="lg" rodape={<Button variant="light" icon={<X size={14} />} onClick={onFechar}>Fechar</Button>}>
      <BlocoDetalhes titulo="Informações da ATA">
        <Detalhe rotulo="Nome">{ata.nome}</Detalhe>
        <Detalhe rotulo="Escola">{escolas.find((e) => e.id === ata.escolaId)?.nome}</Detalhe>
        <Detalhe rotulo="Central">{centrais.find((c) => c.id === ata.centralId)?.nome}</Detalhe>
        <Detalhe rotulo="Data ATA">{dataBR(ata.dataAta)}</Detalhe>
        <Detalhe rotulo="Início da Vigência">{dataBR(ata.inicioVigencia)}</Detalhe>
        <Detalhe rotulo="Fim da Vigência">{dataBR(ata.fimVigencia)}</Detalhe>
        <Detalhe rotulo="Observações" className="sm:col-span-2">{ata.observacoes}</Detalhe>
      </BlocoDetalhes>
      <BlocoDetalhes titulo="Status de Aprovação" cols={3}>
        <Detalhe rotulo="Status">{ata.aprovado ? <Badge tone="green" icon={<CircleCheck size={11} />}>Aprovado</Badge> : <Badge tone="yellow" icon={<Clock size={11} />}>Pendente</Badge>}</Detalhe>
        <Detalhe rotulo="Aprovado por">{ata.aprovadoPor}</Detalhe>
        <Detalhe rotulo="Data de Aprovação">{ata.dataAprovacao ? dataHoraBR(ata.dataAprovacao) : '-'}</Detalhe>
        <Detalhe rotulo="Contrato vinculado" className="sm:col-span-3">{contrato && contratoIncompleto(contrato) ? 'Em elaboração (complete no módulo Contratos)' : contrato ? `${contrato.numero} (vigência ${dataBR(contrato.inicioVigencia)} a ${dataBR(contrato.fimVigencia)})` : 'Livre (sem contrato)'}</Detalhe>
      </BlocoDetalhes>
      <h3 className="mb-2 text-sm font-bold text-navy-900">Itens da ATA</h3>
      <div className="overflow-x-auto rounded-md border border-gray-200">
        <table className="w-full text-xs">
          <thead className="bg-gray-50 text-gray-600"><tr><th className="p-2 text-left">Produto</th><th className="p-2 text-left">Descrição</th><th className="p-2">Unidade</th><th className="p-2 text-right">Quantidade</th><th className="p-2 text-right">Saldo</th><th className="p-2">Observações</th></tr></thead>
          <tbody>
            {ata.itens.map((i) => { const p = produtos.find((x) => x.id === i.produtoId); return (
              <tr key={i.id} className="border-t border-gray-100"><td className="p-2 font-medium">{p?.nome || 'Produto removido'}</td><td className="p-2 text-gray-600">{p?.descricao}</td><td className="p-2 text-center">{p?.unidade}</td>
                <td className="p-2 text-right">{num(i.quantidade)}</td><td className="p-2 text-right">{num(saldoItemAta(ata, i.id))}</td><td className="p-2 text-center">{i.observacoes || '-'}</td></tr>
            ); })}
          </tbody>
        </table>
        {!ata.itens.length && <Vazio texto="Nenhum item na ATA" />}
      </div>
    </Modal>
  );
}

function FormAta({ ata, onFechar }: { ata?: Ata; onFechar: () => void }) {
  const { escolaId, escolasIds } = useAuth();
  const toast = useToast();
  const escolas = useDB((s) => s.escolas);
  const centrais = useDB((s) => s.centrais);
  const produtos = useDB((s) => s.produtos);
  const [v, setV] = useState({
    nome: ata?.nome || proximoNome(), escolaId: ata?.escolaId || escolaId, centralId: ata?.centralId || escolas.find((e) => e.id === escolaId)?.centralId || '',
    dataAta: ata?.dataAta || hoje(), inicioVigencia: ata?.inicioVigencia || '', fimVigencia: ata?.fimVigencia || '', observacoes: ata?.observacoes || '',
  });
  const [itens, setItens] = useState<ItemAta[]>(ata?.itens.map((i) => ({ ...i })) || [{ id: uid(), produtoId: '', quantidade: 0, observacoes: '' }]);
  const [erros, setErros] = useState<Record<string, string>>({});
  const prods = produtos.filter((p) => p.escolaId === v.escolaId).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  const setItem = (id: string, patch: Partial<ItemAta>) => setItens((l) => l.map((i) => (i.id === id ? { ...i, ...patch } : i)));
  function salvar() {
    const e: Record<string, string> = {};
    if (!v.nome.trim()) e.nome = 'Informe o nome da ATA';
    else if (db.lista('atas').some((a) => a.id !== ata?.id && a.escolaId === v.escolaId && a.nome.trim().toUpperCase() === v.nome.trim().toUpperCase())) e.nome = 'Já existe uma ATA com este nome nesta escola';
    if (!v.escolaId) e.escolaId = 'Selecione a escola';
    if (!v.dataAta) e.dataAta = 'Informe a data';
    if (!v.inicioVigencia) e.inicioVigencia = 'Informe o início';
    if (!v.fimVigencia) e.fimVigencia = 'Informe o fim';
    else if (v.inicioVigencia && v.fimVigencia < v.inicioVigencia) e.fimVigencia = 'O fim deve ser depois do início';
    const validos = itens.filter((i) => i.produtoId);
    if (!validos.length) e.itens = 'Inclua ao menos um produto';
    else if (validos.some((i) => !(i.quantidade > 0))) e.itens = 'Informe a quantidade de todos os produtos';
    else if (new Set(validos.map((i) => i.produtoId)).size !== validos.length) e.itens = 'Há produtos repetidos na ATA';
    setErros(e);
    if (Object.keys(e).length) return;
    const dados = { ...v, nome: v.nome.trim(), centralId: v.centralId || undefined, itens: validos };
    if (ata) db.atualizar('atas', ata.id, dados);
    else db.inserir('atas', { ...dados, aprovado: false });
    toast(ata ? 'ATA atualizada com sucesso!' : 'ATA cadastrada com sucesso!', 'sucesso', ata ? undefined : 'Ela aparece como Pendente até ser aprovada.');
    onFechar();
  }
  return (
    <Modal aberto onFechar={onFechar} titulo={ata ? `Editar ATA ${ata.nome}` : 'Nova ATA'} icone={<Plus size={16} />} tamanho="xl" rodape={<RodapeForm onCancelar={onFechar} onSalvar={salvar} salvarTexto={ata ? 'Salvar' : 'Cadastrar ATA'} />}>
      <div className="grid gap-3 md:grid-cols-3">
        <Field label="Nome da ATA" required error={erros.nome}><Input value={v.nome} onChange={(e) => setV({ ...v, nome: e.target.value })} placeholder="Ex: ATA012" /></Field>
        <Field label="Escola" required error={erros.escolaId}><Select value={v.escolaId} onChange={(e) => { setV({ ...v, escolaId: e.target.value }); setItens([{ id: uid(), produtoId: '', quantidade: 0, observacoes: '' }]); }}>{escolas.filter((x) => escolasIds.includes(x.id)).map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</Select></Field>
        <Field label="Central de Compras"><Select value={v.centralId} onChange={(e) => setV({ ...v, centralId: e.target.value })} placeholder="Selecione a central (opcional)">{centrais.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</Select></Field>
        <Field label="Data da ATA" required error={erros.dataAta}><Input type="date" value={v.dataAta} onChange={(e) => setV({ ...v, dataAta: e.target.value })} /></Field>
        <Field label="Início da Vigência" required error={erros.inicioVigencia}><Input type="date" value={v.inicioVigencia} onChange={(e) => setV({ ...v, inicioVigencia: e.target.value })} /></Field>
        <Field label="Fim da Vigência" required error={erros.fimVigencia}><Input type="date" value={v.fimVigencia} onChange={(e) => setV({ ...v, fimVigencia: e.target.value })} /></Field>
        <Field className="md:col-span-3" label="Observações"><Textarea rows={2} value={v.observacoes} onChange={(e) => setV({ ...v, observacoes: e.target.value })} /></Field>
      </div>
      <div className="mt-4 flex items-center justify-between">
        <h3 className="text-sm font-bold text-navy-900">Itens da ATA <span className="font-normal text-gray-500">({itens.filter((i) => i.produtoId).length})</span></h3>
        <Button size="sm" variant="outline" icon={<Plus size={13} />} onClick={() => setItens([...itens, { id: uid(), produtoId: '', quantidade: 0, observacoes: '' }])}>Adicionar Item</Button>
      </div>
      {erros.itens && <p className="mt-1 text-[11px] text-danger">{erros.itens}</p>}
      <div className="mt-2 overflow-x-auto rounded-md border border-gray-200">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-[11px] text-gray-600"><tr><th className="p-2 text-left">Produto *</th><th className="w-24 p-2">Unidade</th><th className="w-32 p-2">Quantidade *</th><th className="p-2 text-left">Observações</th><th className="w-10 p-2" /></tr></thead>
          <tbody>
            {itens.map((i) => (
              <tr key={i.id} className="border-t border-gray-100">
                <td className="p-2"><Select value={i.produtoId} onChange={(e) => setItem(i.id, { produtoId: e.target.value })} placeholder={prods.length ? 'Selecione o produto' : 'Nenhum produto cadastrado nesta escola'}>{prods.map((p) => <option key={p.id} value={p.id}>{p.codigo} - {p.nome}</option>)}</Select></td>
                <td className="p-2 text-center text-xs text-gray-600">{prods.find((p) => p.id === i.produtoId)?.unidade || '-'}</td>
                <td className="p-2"><Input type="number" min="0" step="any" value={i.quantidade || ''} onChange={(e) => setItem(i.id, { quantidade: +e.target.value })} /></td>
                <td className="p-2"><Input value={i.observacoes} onChange={(e) => setItem(i.id, { observacoes: e.target.value })} /></td>
                <td className="p-2 text-center"><IconBtn tone="delete" title="Remover item" onClick={() => setItens(itens.length > 1 ? itens.filter((x) => x.id !== i.id) : [{ id: uid(), produtoId: '', quantidade: 0, observacoes: '' }])}><Trash2 size={12} /></IconBtn></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Modal>
  );
}
function proximoNome() {
  const n = db.lista('atas').reduce((m, a) => Math.max(m, parseInt(a.nome.replace(/\D/g, ''), 10) || 0), 0) + 1;
  return `ATA${String(n).padStart(3, '0')}`;
}

// =====================================================================================
// Transferência de saldos
// =====================================================================================
function AbaTransferencias() {
  const { doEscopo, escolaId, escolasIds, usuario, pode } = useAuth();
  const toast = useToast();
  const atas = useDB((s) => s.atas);
  const escolas = useDB((s) => s.escolas);
  const centrais = useDB((s) => s.centrais);
  const produtos = useDB((s) => s.produtos);
  const transferencias = useDB((s) => s.transferenciasSaldo);
  const vazio = { ataId: '', itemId: '', origem: escolaId, destino: '', central: '', quantidade: '', justificativa: '' };
  const [v, setV] = useState(vazio);
  const [erros, setErros] = useState<Record<string, string>>({});
  const ata = atas.find((a) => a.id === v.ataId);
  const minhasAtas = doEscopo(atas).filter((a) => a.aprovado);
  const saldo = ata && v.itemId ? saldoItemAta(ata, v.itemId) : 0;
  const nomeProduto = (ataId: string, itemId: string) => { const a = atas.find((x) => x.id === ataId); const i = a?.itens.find((x) => x.id === itemId); return produtos.find((p) => p.id === i?.produtoId)?.nome || '-'; };
  function salvar() {
    const e: Record<string, string> = {};
    if (!v.ataId) e.ataId = 'Selecione a ATA';
    if (!v.itemId) e.itemId = 'Selecione o item';
    if (!v.origem) e.origem = 'Selecione a escola de origem';
    if (!v.destino && !v.central) e.destino = 'Informe a escola de destino ou a central de compras';
    else if (v.destino && v.destino === v.origem) e.destino = 'A escola de destino deve ser diferente da origem';
    if (!(+v.quantidade > 0)) e.quantidade = 'Informe a quantidade';
    else if (+v.quantidade > saldo) e.quantidade = `Quantidade maior que o saldo disponível (${num(saldo)})`;
    if (!v.justificativa.trim()) e.justificativa = 'Informe a justificativa';
    setErros(e);
    if (Object.keys(e).length) return;
    db.inserir('transferenciasSaldo', {
      data: hoje(), ataId: v.ataId, itemId: v.itemId, escolaOrigemId: v.origem, escolaDestinoId: v.destino || undefined, centralId: v.central || undefined,
      quantidade: +v.quantidade, justificativa: v.justificativa.trim(), usuario: usuario?.nome || '-',
    });
    toast('Transferência registrada com sucesso!', 'sucesso', `${num(+v.quantidade)} de ${nomeProduto(v.ataId, v.itemId)}`);
    setV(vazio);
  }
  const lista = useMemo(() => transferencias.filter((t) => escolasIds.includes(t.escolaOrigemId) || (t.escolaDestinoId && escolasIds.includes(t.escolaDestinoId))).sort((a, b) => (b.criadoEm || b.data).localeCompare(a.criadoEm || a.data)), [transferencias, escolasIds]);
  return (
    <>
      <h2 className="mb-3 text-[15px] font-bold text-navy-900">Transferência de Saldos</h2>
      {pode('planejamento', 'cadastrar') && (
        <div className="mb-5 rounded-lg border border-gray-200 p-5">
          <h3 className="mb-3 text-sm font-bold text-navy-900">Nova Transferência de Saldo</h3>
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="ATA de Origem" required error={erros.ataId}><Select value={v.ataId} onChange={(e) => setV({ ...v, ataId: e.target.value, itemId: '' })} placeholder="Selecione a ATA">{minhasAtas.map((a) => <option key={a.id} value={a.id}>{a.nome} — {escolas.find((x) => x.id === a.escolaId)?.nome}</option>)}</Select></Field>
            <Field label="Item a Transferir" required error={erros.itemId} hint={v.itemId ? `Saldo disponível: ${num(saldo)} ${produtos.find((p) => p.id === ata?.itens.find((i) => i.id === v.itemId)?.produtoId)?.unidade || ''}` : undefined}>
              <Select value={v.itemId} disabled={!ata} onChange={(e) => setV({ ...v, itemId: e.target.value })} placeholder={ata ? 'Selecione o item' : 'Selecione uma ATA primeiro'}>{ata?.itens.map((i) => <option key={i.id} value={i.id}>{nomeProduto(ata.id, i.id)} (saldo {num(saldoItemAta(ata, i.id))})</option>)}</Select>
            </Field>
            <Field label="Escola de Origem" required error={erros.origem}><Select value={v.origem} onChange={(e) => setV({ ...v, origem: e.target.value })} placeholder="Selecione a escola origem">{escolas.filter((x) => escolasIds.includes(x.id)).map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</Select></Field>
            <Field label="Escola de Destino" error={erros.destino}><Select value={v.destino} onChange={(e) => setV({ ...v, destino: e.target.value })} placeholder="Selecione a escola destino (opcional)">{escolas.filter((x) => x.id !== v.origem).map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</Select></Field>
            <Field label="Central de Compras"><Select value={v.central} onChange={(e) => setV({ ...v, central: e.target.value })} placeholder="Selecione a central (opcional)">{centrais.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</Select></Field>
            <Field label="Quantidade a Transferir" required error={erros.quantidade}><Input type="number" min="0" step="any" placeholder="Digite a quantidade" value={v.quantidade} onChange={(e) => setV({ ...v, quantidade: e.target.value })} /></Field>
            <Field className="md:col-span-2" label="Justificativa" required error={erros.justificativa}><Textarea rows={2} placeholder="Explique o motivo da transferência..." value={v.justificativa} onChange={(e) => setV({ ...v, justificativa: e.target.value })} /></Field>
          </div>
          <div className="mt-3 flex justify-end"><Button icon={<Save size={15} />} onClick={salvar}>Salvar Transferência</Button></div>
        </div>
      )}
      <div className="rounded-lg border border-gray-200 p-5">
        <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-navy-900"><Clock size={15} />Transferências Registradas</h3>
        <TabelaTransferencias lista={lista} vazio="Nenhuma transferência registrada ainda." />
      </div>
    </>
  );
}
function TabelaTransferencias({ lista, vazio }: { lista: TransferenciaSaldo[]; vazio: string }) {
  const { pode } = useAuth();
  const toast = useToast();
  const confirmar = useConfirmar();
  const atas = useDB((s) => s.atas);
  const escolas = useDB((s) => s.escolas);
  const centrais = useDB((s) => s.centrais);
  const produtos = useDB((s) => s.produtos);
  const item = (ataId: string, itemId: string) => { const a = atas.find((x) => x.id === ataId); const i = a?.itens.find((x) => x.id === itemId); return produtos.find((p) => p.id === i?.produtoId); };
  if (!lista.length) return <p className="text-xs text-gray-600">{vazio}</p>;
  return (
    <DataTable dados={lista} compacta colunas={[
      { chave: 'data', titulo: 'Data', ordenavel: true, render: (t) => dataBR(t.data) },
      { chave: 'ata', titulo: 'ATA', render: (t) => atas.find((a) => a.id === t.ataId)?.nome || '-' },
      { chave: 'item', titulo: 'Item', render: (t) => item(t.ataId, t.itemId)?.nome || '-' },
      { chave: 'qtd', titulo: 'Quantidade', alinhar: 'right', render: (t) => <b>{num(t.quantidade)} {item(t.ataId, t.itemId)?.unidade}</b> },
      { chave: 'origem', titulo: 'Escola Origem', render: (t) => escolas.find((e) => e.id === t.escolaOrigemId)?.nome || '-' },
      { chave: 'destino', titulo: 'Destino', render: (t) => escolas.find((e) => e.id === t.escolaDestinoId)?.nome || centrais.find((c) => c.id === t.centralId)?.nome || '-' },
      { chave: 'justificativa', titulo: 'Justificativa', render: (t) => <span className="text-xs text-gray-600">{t.justificativa}</span> },
      { chave: 'usuario', titulo: 'Usuário' },
      { chave: 'acoes', titulo: 'Ações', alinhar: 'center', render: (t) => (pode('planejamento', 'excluir') ? (
        <IconBtn tone="delete" title="Excluir transferência" onClick={async () => {
          if (!(await confirmar({ titulo: 'Excluir transferência', mensagem: 'O saldo transferido volta para o item da ATA de origem.', confirmar: 'Excluir' }))) return;
          db.remover('transferenciasSaldo', t.id); toast('Transferência excluída');
        }}><Trash2 size={12} /></IconBtn>) : null) },
    ]} />
  );
}

// =====================================================================================
// Histórico
// =====================================================================================
function AbaHistorico() {
  const { escolasIds } = useAuth();
  const historico = useDB((s) => s.historicoAtas);
  const transferencias = useDB((s) => s.transferenciasSaldo);
  const [f, setF] = useState({ ata: '', por: '', data: '', status: '' });
  const lista = useMemo(() => historico.filter((h) => escolasIds.includes(h.escolaId) && contem(h.ata, f.ata) && contem(h.usuario, f.por) && (!f.data || h.data.slice(0, 10) === f.data) && (!f.status || h.status === f.status))
    .sort((a, b) => b.data.localeCompare(a.data)), [historico, f, escolasIds]);
  const trans = useMemo(() => transferencias.filter((t) => escolasIds.includes(t.escolaOrigemId) || (t.escolaDestinoId && escolasIds.includes(t.escolaDestinoId))).sort((a, b) => b.data.localeCompare(a.data)), [transferencias, escolasIds]);
  return (
    <>
      <h2 className="mb-3 text-[15px] font-bold text-navy-900">Histórico de Operações</h2>
      <div className="mb-5 rounded-lg border border-gray-200 p-5">
        <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-navy-900"><CircleCheck size={15} className="text-ok" />Histórico de Aprovações de ATAs</h3>
        <div className="mb-3 flex flex-wrap items-end gap-2">
          <Field label="Buscar por ATA" className="w-48"><Input placeholder="Nome da ATA..." value={f.ata} onChange={(e) => setF({ ...f, ata: e.target.value })} /></Field>
          <Field label="Aprovado por" className="w-48"><Input placeholder="Nome do aprovador..." value={f.por} onChange={(e) => setF({ ...f, por: e.target.value })} /></Field>
          <Field label="Data de Aprovação" className="w-40"><Input type="date" value={f.data} onChange={(e) => setF({ ...f, data: e.target.value })} /></Field>
          <Field label="Status" className="w-32"><Select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}><option value="">Todos</option><option>Aprovado</option><option>Pendente</option></Select></Field>
        </div>
        {lista.length ? (
          <DataTable dados={lista} compacta colunas={[
            { chave: 'ata', titulo: 'ATA', ordenavel: true, render: (h) => <span className="font-medium">{h.ata}</span> },
            { chave: 'acao', titulo: 'Operação', render: (h) => (h.acao === 'Aprovação' ? <Badge tone="green" icon={<CircleCheck size={11} />}>Aprovação</Badge> : <Badge tone="orange" icon={<RotateCcw size={11} />}>Reversão</Badge>) },
            { chave: 'usuario', titulo: 'Aprovado por', ordenavel: true },
            { chave: 'data', titulo: 'Data de Aprovação', ordenavel: true, render: (h) => dataHoraBR(h.data) },
            { chave: 'status', titulo: 'Status', alinhar: 'center', render: (h) => <Badge tone={h.status === 'Aprovado' ? 'green' : 'yellow'}>{h.status}</Badge> },
          ]} />
        ) : <Vazio icon={<Inbox size={30} strokeWidth={1.4} />} texto="Nenhum histórico de aprovações encontrado." sub="As aprovações de ATAs aparecerão aqui quando realizadas." />}
      </div>
      <div className="rounded-lg border border-gray-200 p-5">
        <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-navy-900"><Clock size={15} />Histórico de Transferências</h3>
        <TabelaTransferencias lista={trans} vazio="Nenhum histórico de transferências encontrado." />
      </div>
    </>
  );
}
