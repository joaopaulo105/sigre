// Patrimônio: movimentações internas, baixas, transferências entre escolas e termos de doação.
import { useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { ArrowLeftRight, CircleCheck, CircleX, Download, Eye, FileText, Info, Plus, Save, Trash2, Undo2 } from 'lucide-react';
import { useAuth } from '../../context/auth';
import { useToast } from '../../context/toast';
import { db, useDB } from '../../lib/db';
import { brl, dataBR, dentro, hoje, round2, soma, uid } from '../../lib/format';
import type { ItemPatrimonio, ItemTermo, TermoDoacao } from '../../lib/types';
import { Badge, Button, Card, Field, IconBtn, Input, Select, Textarea, cx } from '../../components/ui';
import { DataTable } from '../../components/DataTable';
import { BlocoDetalhes, Detalhe, Modal, RodapeForm, useConfirmar } from '../../components/Modal';

export const rotuloItem = (i?: ItemPatrimonio) => (i ? `${i.codigo} - ${i.descricao}` : '-');
export const MOTIVOS_BAIXA = ['Obsolescência', 'Dano irreparável', 'Quebra', 'Furto/Roubo', 'Perda', 'Descarte por inutilidade', 'Venda', 'Doação', 'Outros'];
export const TIPOS_TRANSF = ['Transferência', 'Empréstimo', 'Devolução'];
const Contador = ({ n, total, nome }: { n: number; total: number; nome: string }) => <p className="mb-2 flex items-center gap-1 text-xs text-gray-500"><Info size={12} />Exibindo {n} de {total} {nome}</p>;

// =====================================================================================
// Movimentações (troca de local dentro da escola)
// =====================================================================================
export function AbaMovimentacoes() {
  const { doEscopo, pode } = useAuth();
  const toast = useToast();
  const confirmar = useConfirmar();
  const movs = useDB((s) => s.movPatrimonio);
  const itens = useDB((s) => s.patrimonio);
  const locais = useDB((s) => s.patrLocais);
  const vazioF = { item: '', origem: '', destino: '', de: '', ate: '' };
  const [f, setF] = useState(vazioF);
  const [novo, setNovo] = useState(false);
  const todas = doEscopo(movs);
  const lista = useMemo(() => todas.filter((m) => (!f.item || m.itemId === f.item) && (!f.origem || m.origem === f.origem) && (!f.destino || m.destino === f.destino) && dentro(m.data, f.de, f.ate))
    .sort((a, b) => b.data.localeCompare(a.data)), [todas, f]);
  const item = (id: string) => itens.find((i) => i.id === id);
  async function excluir(id: string) {
    if (!(await confirmar({ titulo: 'Excluir movimentação', mensagem: 'O registro será excluído. O local atual do item não é alterado.', confirmar: 'Excluir' }))) return;
    db.remover('movPatrimonio', id);
    toast('Movimentação excluída');
  }
  return (
    <Card>
      <div className="mb-3 grid gap-2 rounded-lg bg-gray-50 p-3 sm:grid-cols-2 lg:grid-cols-5">
        <Field label="Item Patrimonial"><Select value={f.item} onChange={(e) => setF({ ...f, item: e.target.value })}><option value="">Todos os itens</option>{doEscopo(itens).map((i) => <option key={i.id} value={i.id}>{rotuloItem(i)}</option>)}</Select></Field>
        <Field label="Local de Origem"><Select value={f.origem} onChange={(e) => setF({ ...f, origem: e.target.value })}><option value="">Todos os locais</option>{locais.map((x) => <option key={x}>{x}</option>)}</Select></Field>
        <Field label="Local de Destino"><Select value={f.destino} onChange={(e) => setF({ ...f, destino: e.target.value })}><option value="">Todos os locais</option>{locais.map((x) => <option key={x}>{x}</option>)}</Select></Field>
        <Field label="Data Início"><Input type="date" value={f.de} onChange={(e) => setF({ ...f, de: e.target.value })} /></Field>
        <Field label="Data Fim"><Input type="date" value={f.ate} onChange={(e) => setF({ ...f, ate: e.target.value })} /></Field>
      </div>
      <div className="mb-3 flex justify-end gap-2">
        <Button variant="outline" icon={<CircleX size={14} />} onClick={() => setF(vazioF)}>Limpar</Button>
        {pode('patrimonio', 'cadastrar') && <Button icon={<Plus size={15} />} onClick={() => setNovo(true)}>Nova Movimentação</Button>}
      </div>
      <Contador n={lista.length} total={todas.length} nome="movimentações" />
      <DataTable dados={lista} vazio="Nenhuma movimentação encontrada" colunas={[
        { chave: 'data', titulo: 'Data', ordenavel: true, render: (m) => dataBR(m.data) },
        { chave: 'item', titulo: 'Item', render: (m) => rotuloItem(item(m.itemId)) },
        { chave: 'origem', titulo: 'Origem' },
        { chave: 'destino', titulo: 'Destino', render: (m) => <span className="inline-flex items-center gap-1"><ArrowLeftRight size={12} className="text-gray-400" />{m.destino}</span> },
        { chave: 'responsavel', titulo: 'Responsável' },
        { chave: 'documento', titulo: 'Documento' },
        { chave: 'motivo', titulo: 'Motivo', render: (m) => <span className="text-xs text-gray-600">{m.motivo}</span> },
        { chave: 'acoes', titulo: 'Ações', alinhar: 'center', render: (m) => (pode('patrimonio', 'excluir') ? <IconBtn tone="delete" title="Excluir" onClick={() => excluir(m.id)}><Trash2 size={12} /></IconBtn> : null) },
      ]} />
      {novo && <NovaMovimentacao onFechar={() => setNovo(false)} />}
    </Card>
  );
}
function NovaMovimentacao({ onFechar }: { onFechar: () => void }) {
  const { doEscopo, usuario } = useAuth();
  const toast = useToast();
  const itens = useDB((s) => s.patrimonio);
  const locais = useDB((s) => s.patrLocais);
  const [v, setV] = useState({ data: hoje(), itemId: '', origem: '', destino: '', responsavel: usuario?.nome || '', documento: '', motivo: '' });
  const [erros, setErros] = useState<Record<string, string>>({});
  const ativos = doEscopo(itens).filter((i) => i.status === 'Ativo');
  function salvar() {
    const e: Record<string, string> = {};
    if (!v.data) e.data = 'Informe a data';
    if (!v.itemId) e.itemId = 'Selecione o item';
    if (!v.origem) e.origem = 'Selecione o local de origem';
    if (!v.destino) e.destino = 'Selecione o local de destino';
    else if (v.destino === v.origem) e.destino = 'O destino deve ser diferente da origem';
    setErros(e);
    if (Object.keys(e).length) return;
    const it = itens.find((i) => i.id === v.itemId)!;
    db.transacao(() => {
      db.inserir('movPatrimonio', { ...v, escolaId: it.escolaId });
      db.atualizar('patrimonio', it.id, { local: v.destino });
    });
    toast('Movimentação registrada!', 'sucesso', `${it.codigo} agora está em ${v.destino}`);
    onFechar();
  }
  return (
    <Modal aberto onFechar={onFechar} titulo="Nova Movimentação de Patrimônio" icone={<ArrowLeftRight size={16} />} rodape={<RodapeForm onCancelar={onFechar} onSalvar={salvar} salvarTexto="Salvar Movimentação" />}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Data da Movimentação" required error={erros.data}><Input type="date" value={v.data} onChange={(e) => setV({ ...v, data: e.target.value })} /></Field>
        <Field label="Item Patrimonial" required error={erros.itemId}><Select value={v.itemId} onChange={(e) => { const it = itens.find((i) => i.id === e.target.value); setV({ ...v, itemId: e.target.value, origem: it?.local || '' }); }} placeholder="Selecione um item patrimonial">{ativos.map((i) => <option key={i.id} value={i.id}>{rotuloItem(i)}</option>)}</Select></Field>
        <Field label="Local de Origem" required error={erros.origem}><Select value={v.origem} onChange={(e) => setV({ ...v, origem: e.target.value })} placeholder="Selecione o local de origem">{locais.map((x) => <option key={x}>{x}</option>)}</Select></Field>
        <Field label="Local de Destino" required error={erros.destino}><Select value={v.destino} onChange={(e) => setV({ ...v, destino: e.target.value })} placeholder="Selecione o local de destino">{locais.filter((x) => x !== v.origem).map((x) => <option key={x}>{x}</option>)}</Select></Field>
        <Field label="Responsável"><Input placeholder="Nome do responsável" value={v.responsavel} onChange={(e) => setV({ ...v, responsavel: e.target.value })} /></Field>
        <Field label="Número do Documento"><Input placeholder="Nº do documento" value={v.documento} onChange={(e) => setV({ ...v, documento: e.target.value })} /></Field>
        <Field className="sm:col-span-2" label="Motivo da Movimentação"><Textarea rows={2} placeholder="Descreva o motivo da movimentação" value={v.motivo} onChange={(e) => setV({ ...v, motivo: e.target.value })} /></Field>
      </div>
    </Modal>
  );
}

// =====================================================================================
// Baixas
// =====================================================================================
export function AbaBaixas() {
  const { doEscopo, pode } = useAuth();
  const toast = useToast();
  const confirmar = useConfirmar();
  const baixas = useDB((s) => s.baixasPatrimonio);
  const itens = useDB((s) => s.patrimonio);
  const [f, setF] = useState({ item: '', motivo: '', de: '', ate: '' });
  const [nova, setNova] = useState(false);
  const todas = doEscopo(baixas);
  const lista = useMemo(() => todas.filter((b) => (!f.item || b.itemId === f.item) && (!f.motivo || b.motivo === f.motivo) && dentro(b.data, f.de, f.ate)).sort((a, b) => b.data.localeCompare(a.data)), [todas, f]);
  const item = (id: string) => itens.find((i) => i.id === id);
  async function estornar(id: string, itemId: string) {
    if (!(await confirmar({ titulo: 'Estornar baixa', mensagem: <>O item <b>{rotuloItem(item(itemId))}</b> volta a ficar <b>Ativo</b> no patrimônio.</>, confirmar: 'Estornar', perigo: false }))) return;
    db.transacao(() => { db.remover('baixasPatrimonio', id); db.atualizar('patrimonio', itemId, { status: 'Ativo' }); });
    toast('Baixa estornada', 'info');
  }
  return (
    <Card>
      <div className="mb-3 grid gap-2 rounded-lg bg-gray-50 p-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Item"><Select value={f.item} onChange={(e) => setF({ ...f, item: e.target.value })}><option value="">Todos os itens</option>{doEscopo(itens).filter((i) => i.status === 'Baixado').map((i) => <option key={i.id} value={i.id}>{rotuloItem(i)}</option>)}</Select></Field>
        <Field label="Motivo"><Select value={f.motivo} onChange={(e) => setF({ ...f, motivo: e.target.value })}><option value="">Todos os motivos</option>{MOTIVOS_BAIXA.map((x) => <option key={x}>{x}</option>)}</Select></Field>
        <Field label="Data Início"><Input type="date" value={f.de} onChange={(e) => setF({ ...f, de: e.target.value })} /></Field>
        <Field label="Data Fim"><Input type="date" value={f.ate} onChange={(e) => setF({ ...f, ate: e.target.value })} /></Field>
      </div>
      <div className="mb-3 flex justify-end gap-2">
        <Button variant="outline" icon={<CircleX size={14} />} onClick={() => setF({ item: '', motivo: '', de: '', ate: '' })}>Limpar</Button>
        {pode('patrimonio', 'cadastrar') && <Button icon={<Plus size={15} />} onClick={() => setNova(true)}>Nova Baixa</Button>}
      </div>
      <Contador n={lista.length} total={todas.length} nome="baixas" />
      <DataTable dados={lista} vazio="Nenhuma baixa encontrada" colunas={[
        { chave: 'data', titulo: 'Data', ordenavel: true, render: (b) => dataBR(b.data) },
        { chave: 'item', titulo: 'Item', render: (b) => rotuloItem(item(b.itemId)) },
        { chave: 'motivo', titulo: 'Motivo', render: (b) => <Badge tone="orange">{b.motivo}</Badge> },
        { chave: 'valor', titulo: 'Valor da Baixa', alinhar: 'right', render: (b) => brl(b.valor) },
        { chave: 'responsavel', titulo: 'Responsável' },
        { chave: 'observacoes', titulo: 'Observações', render: (b) => <span className="text-xs text-gray-600">{b.observacoes}</span> },
        { chave: 'acoes', titulo: 'Ações', alinhar: 'center', render: (b) => (pode('patrimonio', 'excluir') ? <IconBtn tone="gray" title="Estornar baixa" onClick={() => estornar(b.id, b.itemId)}><Undo2 size={12} /></IconBtn> : null) },
      ]} />
      {nova && <NovaBaixa onFechar={() => setNova(false)} />}
    </Card>
  );
}
function NovaBaixa({ onFechar }: { onFechar: () => void }) {
  const { doEscopo, usuario } = useAuth();
  const toast = useToast();
  const itens = useDB((s) => s.patrimonio);
  const [v, setV] = useState({ data: hoje(), itemId: '', motivo: '', valor: '', responsavel: usuario?.nome || '', observacoes: '' });
  const [erros, setErros] = useState<Record<string, string>>({});
  const ativos = doEscopo(itens).filter((i) => i.status === 'Ativo');
  function salvar() {
    const e: Record<string, string> = {};
    if (!v.data) e.data = 'Informe a data';
    if (!v.itemId) e.itemId = 'Selecione o item';
    if (!v.motivo) e.motivo = 'Selecione o motivo';
    if (v.valor === '' || +v.valor < 0) e.valor = 'Informe o valor (0 se não houver)';
    setErros(e);
    if (Object.keys(e).length) return;
    const it = itens.find((i) => i.id === v.itemId)!;
    db.transacao(() => {
      db.inserir('baixasPatrimonio', { ...v, escolaId: it.escolaId, valor: round2(+v.valor) });
      db.atualizar('patrimonio', it.id, { status: 'Baixado' });
    });
    toast('Baixa registrada!', 'sucesso', `${it.codigo} foi baixado do patrimônio (${v.motivo})`);
    onFechar();
  }
  return (
    <Modal aberto onFechar={onFechar} titulo="Nova Baixa de Patrimônio" icone={<Trash2 size={15} />} rodape={<RodapeForm onCancelar={onFechar} onSalvar={salvar} salvarTexto="Registrar Baixa" />}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field className="sm:col-span-2" label="Item Patrimonial" required error={erros.itemId}><Select value={v.itemId} onChange={(e) => { const it = itens.find((i) => i.id === e.target.value); setV({ ...v, itemId: e.target.value, valor: it ? String(it.valor) : '' }); }} placeholder="Selecione um item">{ativos.map((i) => <option key={i.id} value={i.id}>{rotuloItem(i)} • {brl(i.valor)}</option>)}</Select></Field>
        <Field label="Data da Baixa" required error={erros.data}><Input type="date" value={v.data} onChange={(e) => setV({ ...v, data: e.target.value })} /></Field>
        <Field label="Motivo da Baixa" required error={erros.motivo}><Select value={v.motivo} onChange={(e) => setV({ ...v, motivo: e.target.value })} placeholder="Selecione o motivo">{MOTIVOS_BAIXA.map((x) => <option key={x}>{x}</option>)}</Select></Field>
        <Field label="Valor da Baixa (R$)" required error={erros.valor} hint="Valor contábil ou de venda do bem"><Input type="number" min="0" step="0.01" value={v.valor} onChange={(e) => setV({ ...v, valor: e.target.value })} /></Field>
        <Field label="Responsável pela baixa"><Input placeholder="Nome do responsável" value={v.responsavel} onChange={(e) => setV({ ...v, responsavel: e.target.value })} /></Field>
        <Field className="sm:col-span-2" label="Observações"><Textarea rows={2} placeholder="Detalhes sobre a baixa" value={v.observacoes} onChange={(e) => setV({ ...v, observacoes: e.target.value })} /></Field>
      </div>
    </Modal>
  );
}

// =====================================================================================
// Transferências entre escolas
// =====================================================================================
export function AbaTransferencias() {
  const { escolasIds, pode } = useAuth();
  const toast = useToast();
  const confirmar = useConfirmar();
  const transfs = useDB((s) => s.transfPatrimonio);
  const itens = useDB((s) => s.patrimonio);
  const escolas = useDB((s) => s.escolas);
  const [f, setF] = useState({ item: '', tipo: '', status: '' });
  const [nova, setNova] = useState(false);
  const todas = transfs.filter((t) => escolasIds.includes(t.escolaOrigemId) || escolasIds.includes(t.escolaDestinoId));
  const lista = todas.filter((t) => (!f.item || t.itemId === f.item) && (!f.tipo || t.tipo === f.tipo) && (!f.status || t.status === f.status)).sort((a, b) => b.data.localeCompare(a.data));
  const nomeEscola = (id: string) => escolas.find((e) => e.id === id)?.nome || '-';
  async function concluir(id: string) {
    const t = db.achar('transfPatrimonio', id)!;
    const move = t.tipo !== 'Empréstimo';
    if (!(await confirmar({ titulo: `Concluir ${t.tipo.toLowerCase()}`, mensagem: move ? <>O item passa a pertencer a <b>{nomeEscola(t.escolaDestinoId)}</b> (sai do patrimônio de {nomeEscola(t.escolaOrigemId)}).</> : 'O empréstimo será marcado como concluído (item devolvido).', confirmar: 'Concluir', perigo: false }))) return;
    db.transacao(() => {
      db.atualizar('transfPatrimonio', id, { status: 'Concluída' });
      if (move) db.atualizar('patrimonio', t.itemId, { escolaId: t.escolaDestinoId, inventario: 'Pendente' });
    });
    toast(`${t.tipo} concluída`);
  }
  async function excluir(id: string) {
    if (!(await confirmar({ titulo: 'Excluir transferência', mensagem: 'O registro será excluído. Transferências já concluídas não voltam o item para a escola de origem.', confirmar: 'Excluir' }))) return;
    db.remover('transfPatrimonio', id);
    toast('Transferência excluída');
  }
  return (
    <Card>
      <div className="mb-3 grid gap-2 rounded-lg bg-gray-50 p-3 sm:grid-cols-3">
        <Field label="Item"><Select value={f.item} onChange={(e) => setF({ ...f, item: e.target.value })}><option value="">Todos os itens</option>{itens.filter((i) => todas.some((t) => t.itemId === i.id)).map((i) => <option key={i.id} value={i.id}>{rotuloItem(i)}</option>)}</Select></Field>
        <Field label="Tipo"><Select value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value })}><option value="">Todos os tipos</option>{TIPOS_TRANSF.map((x) => <option key={x}>{x}</option>)}</Select></Field>
        <Field label="Status"><Select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}><option value="">Todos os status</option><option>Pendente</option><option>Concluída</option></Select></Field>
      </div>
      <div className="mb-3 flex justify-end gap-2">
        <Button variant="outline" icon={<CircleX size={14} />} onClick={() => setF({ item: '', tipo: '', status: '' })}>Limpar</Button>
        {pode('patrimonio', 'cadastrar') && <Button icon={<Plus size={15} />} onClick={() => setNova(true)}>Nova Transferência</Button>}
      </div>
      <Contador n={lista.length} total={todas.length} nome="transferências" />
      <DataTable dados={lista} vazio="Nenhuma transferência encontrada" colunas={[
        { chave: 'data', titulo: 'Data', ordenavel: true, render: (t) => dataBR(t.data) },
        { chave: 'item', titulo: 'Item', render: (t) => rotuloItem(itens.find((i) => i.id === t.itemId)) },
        { chave: 'tipo', titulo: 'Tipo', render: (t) => <Badge tone={t.tipo === 'Empréstimo' ? 'purple' : t.tipo === 'Devolução' ? 'orange' : 'blue'}>{t.tipo}</Badge> },
        { chave: 'origem', titulo: 'Escola Origem', render: (t) => nomeEscola(t.escolaOrigemId) },
        { chave: 'destino', titulo: 'Escola Destino', render: (t) => nomeEscola(t.escolaDestinoId) },
        { chave: 'responsavel', titulo: 'Responsável' },
        { chave: 'status', titulo: 'Status', render: (t) => <Badge tone={t.status === 'Concluída' ? 'green' : 'yellow'}>{t.status}</Badge> },
        { chave: 'acoes', titulo: 'Ações', alinhar: 'center', render: (t) => (
          <div className="flex items-center justify-center gap-1.5">
            {t.status === 'Pendente' && pode('patrimonio', 'editar') && <IconBtn tone="pay" title="Concluir" onClick={() => concluir(t.id)}><CircleCheck size={13} /></IconBtn>}
            {pode('patrimonio', 'excluir') && <IconBtn tone="delete" title="Excluir" onClick={() => excluir(t.id)}><Trash2 size={12} /></IconBtn>}
          </div>) },
      ]} />
      {nova && <NovaTransferencia onFechar={() => setNova(false)} />}
    </Card>
  );
}
function NovaTransferencia({ onFechar }: { onFechar: () => void }) {
  const { escolasIds, escolaId, usuario } = useAuth();
  const toast = useToast();
  const itens = useDB((s) => s.patrimonio);
  const escolas = useDB((s) => s.escolas);
  const [v, setV] = useState({ itemId: '', tipo: 'Transferência', escolaOrigemId: escolaId, escolaDestinoId: '', data: hoje(), responsavel: usuario?.nome || '', motivo: '' });
  const [erros, setErros] = useState<Record<string, string>>({});
  const origem = escolas.find((e) => e.id === v.escolaOrigemId);
  const destinos = escolas.filter((e) => e.id !== v.escolaOrigemId && e.ativo && (!origem?.centralId || e.centralId === origem.centralId));
  const disponiveis = itens.filter((i) => i.escolaId === v.escolaOrigemId && i.status === 'Ativo' && !db.lista('transfPatrimonio').some((t) => t.itemId === i.id && t.status === 'Pendente'));
  function salvar() {
    const e: Record<string, string> = {};
    if (!v.itemId) e.itemId = 'Selecione o item';
    if (!v.escolaOrigemId) e.escolaOrigemId = 'Selecione a escola de origem';
    if (!v.escolaDestinoId) e.escolaDestinoId = 'Selecione a escola de destino';
    if (!v.data) e.data = 'Informe a data';
    setErros(e);
    if (Object.keys(e).length) return;
    db.inserir('transfPatrimonio', { ...v, status: 'Pendente' });
    toast('Transferência registrada!', 'sucesso', 'Conclua quando o bem for entregue.');
    onFechar();
  }
  return (
    <Modal aberto onFechar={onFechar} titulo="Nova Transferência de Patrimônio" icone={<ArrowLeftRight size={16} />} rodape={<RodapeForm onCancelar={onFechar} onSalvar={salvar} salvarTexto="Salvar Transferência" />}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Item" required error={erros.itemId}><Select value={v.itemId} onChange={(e) => setV({ ...v, itemId: e.target.value })} placeholder="Selecione um item">{disponiveis.map((i) => <option key={i.id} value={i.id}>{rotuloItem(i)}</option>)}</Select></Field>
        <Field label="Tipo" required><Select value={v.tipo} onChange={(e) => setV({ ...v, tipo: e.target.value })}>{TIPOS_TRANSF.map((x) => <option key={x}>{x}</option>)}</Select></Field>
        <Field label="Escola de Origem" required error={erros.escolaOrigemId}><Select value={v.escolaOrigemId} onChange={(e) => setV({ ...v, escolaOrigemId: e.target.value, itemId: '', escolaDestinoId: '' })} placeholder="Selecione a escola de origem">{escolas.filter((x) => escolasIds.includes(x.id)).map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</Select></Field>
        <Field label="Escola de Destino" required error={erros.escolaDestinoId} hint="Escolas da mesma central de compras"><Select value={v.escolaDestinoId} onChange={(e) => setV({ ...v, escolaDestinoId: e.target.value })} placeholder="Selecione a escola de destino">{destinos.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</Select></Field>
        <Field label="Data da Transferência" required error={erros.data}><Input type="date" value={v.data} onChange={(e) => setV({ ...v, data: e.target.value })} /></Field>
        <Field label="Responsável"><Input placeholder="Nome do responsável" value={v.responsavel} onChange={(e) => setV({ ...v, responsavel: e.target.value })} /></Field>
        <Field className="sm:col-span-2" label="Motivo da Transferência"><Textarea rows={2} placeholder="Descreva o motivo" value={v.motivo} onChange={(e) => setV({ ...v, motivo: e.target.value })} /></Field>
      </div>
    </Modal>
  );
}

// =====================================================================================
// Termos de doação
// =====================================================================================
const totalTermo = (t: Pick<TermoDoacao, 'itens'>) => round2(soma(t.itens, (i) => i.quantidade * i.valorUnitario));
export function pdfTermo(t: TermoDoacao) {
  const escolas = db.lista('escolas');
  const o = escolas.find((e) => e.id === t.escolaOrigemId), d = escolas.find((e) => e.id === t.escolaDestinoId);
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const w = doc.internal.pageSize.getWidth();
  doc.setFillColor(5, 37, 62); doc.rect(0, 0, w, 64, 'F');
  doc.setFillColor(57, 218, 190); doc.rect(0, 64, w, 3, 'F');
  doc.setTextColor(255); doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.text('TERMO DE DOAÇÃO', w / 2, 30, { align: 'center' });
  doc.setFontSize(10); doc.setFont('helvetica', 'normal'); doc.text(`Nº ${t.numero}  •  ${dataBR(t.data)}`, w / 2, 48, { align: 'center' });
  doc.setTextColor(30);
  const parag = `${o?.nome || '-'}${o?.cnpj ? `, inscrita no CNPJ ${o.cnpj}` : ''}${o?.cidade ? `, com sede em ${o.cidade}` : ''}, doravante DOADORA, declara doar a ${d?.nome || '-'}${d?.cnpj ? `, inscrita no CNPJ ${d.cnpj}` : ''}${d?.cidade ? `, com sede em ${d.cidade}` : ''}, doravante RECEBEDORA, os bens relacionados abaixo, que passam a integrar o patrimônio da RECEBEDORA a partir desta data.`;
  doc.setFontSize(10); doc.text(doc.splitTextToSize(parag, w - 80), 40, 92);
  autoTable(doc, {
    startY: 150, head: [['Descrição do Bem', 'Qtd.', 'Nota Fiscal', 'Data NF', 'Valor Unit.', 'Valor Total']],
    body: t.itens.map((i) => [i.descricao, String(i.quantidade), i.nf, i.nfData ? dataBR(i.nfData) : '', brl(i.valorUnitario), brl(i.quantidade * i.valorUnitario)]),
    foot: [['TOTAL', '', '', '', '', brl(totalTermo(t))]], styles: { fontSize: 9 }, headStyles: { fillColor: [5, 37, 62] }, footStyles: { fillColor: [230, 237, 243], textColor: 20, fontStyle: 'bold' }, margin: { left: 40, right: 40 },
  });
  let y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 24;
  if (t.observacoes) { doc.text(doc.splitTextToSize(`Observações: ${t.observacoes}`, w - 80), 40, y); y += 30; }
  doc.text(`${t.local || ''}, ${dataBR(t.data)}.`, w - 40, y + 10, { align: 'right' });
  y += 90;
  const assin = (x: number, nome: string, papel: string) => { doc.line(x - 110, y, x + 110, y); doc.setFontSize(9); doc.text(nome || ' ', x, y + 14, { align: 'center' }); doc.setTextColor(110); doc.text(papel, x, y + 27, { align: 'center' }); doc.setTextColor(30); };
  assin(w / 4 + 10, t.dirigente, `Dirigente/Representante Legal — ${o?.nome || 'Doadora'}`);
  assin((3 * w) / 4 - 10, '', `Responsável — ${d?.nome || 'Recebedora'}`);
  y += 70;
  assin(w / 2, t.responsavel, 'Responsável pela Prestação de Contas');
  doc.save(`termo_doacao_${t.numero.replace(/[^\w-]/g, '_')}.pdf`);
}
export function AbaTermos() {
  const { escolasIds, pode } = useAuth();
  const toast = useToast();
  const confirmar = useConfirmar();
  const termos = useDB((s) => s.termosDoacao);
  const escolas = useDB((s) => s.escolas);
  const [f, setF] = useState({ doadora: '', recebedora: '' });
  const [novo, setNovo] = useState(false);
  const [ver, setVer] = useState<TermoDoacao | null>(null);
  const todos = termos.filter((t) => escolasIds.includes(t.escolaOrigemId) || escolasIds.includes(t.escolaDestinoId));
  const lista = todos.filter((t) => (!f.doadora || t.escolaOrigemId === f.doadora) && (!f.recebedora || t.escolaDestinoId === f.recebedora)).sort((a, b) => b.data.localeCompare(a.data));
  const nomeEscola = (id: string) => escolas.find((e) => e.id === id)?.nome || '-';
  async function excluir(t: TermoDoacao) {
    if (!(await confirmar({ titulo: 'Excluir termo', mensagem: <>Excluir o termo <b>{t.numero}</b>?</>, confirmar: 'Excluir' }))) return;
    db.remover('termosDoacao', t.id);
    toast('Termo excluído');
  }
  return (
    <Card>
      <div className="mb-3 flex justify-end">{pode('patrimonio', 'cadastrar') && <Button icon={<Plus size={15} />} onClick={() => setNovo(true)}>Novo Termo de Doação</Button>}</div>
      <div className="mb-3 grid gap-2 rounded-lg bg-gray-50 p-3 sm:grid-cols-[1fr_1fr_auto]">
        <Field label="Escola Doadora"><Select value={f.doadora} onChange={(e) => setF({ ...f, doadora: e.target.value })}><option value="">Todas as escolas</option>{escolas.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</Select></Field>
        <Field label="Escola Recebedora"><Select value={f.recebedora} onChange={(e) => setF({ ...f, recebedora: e.target.value })}><option value="">Todas as escolas</option>{escolas.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</Select></Field>
        <div className="flex items-end"><Button variant="outline" icon={<CircleX size={14} />} onClick={() => setF({ doadora: '', recebedora: '' })}>Limpar</Button></div>
      </div>
      <Contador n={lista.length} total={todos.length} nome="termos de doação" />
      <DataTable dados={lista} cabecalhoMaiusculo vazio="Nenhum termo de doação encontrado" colunas={[
        { chave: 'numero', titulo: 'Número', render: (t) => <b>{t.numero}</b> },
        { chave: 'data', titulo: 'Data', ordenavel: true, render: (t) => dataBR(t.data) },
        { chave: 'doadora', titulo: 'Doador', render: (t) => nomeEscola(t.escolaOrigemId) },
        { chave: 'recebedora', titulo: 'Recebedor', render: (t) => nomeEscola(t.escolaDestinoId) },
        { chave: 'itens', titulo: 'Itens', alinhar: 'center', render: (t) => soma(t.itens, (i) => i.quantidade) },
        { chave: 'valor', titulo: 'Valor Total', alinhar: 'right', render: (t) => brl(totalTermo(t)) },
        { chave: 'status', titulo: 'Status', render: (t) => <Badge tone={escolasIds.includes(t.escolaOrigemId) ? 'blue' : 'green'}>{escolasIds.includes(t.escolaOrigemId) ? 'Doado' : 'Recebido'}</Badge> },
        { chave: 'acoes', titulo: 'Ações', alinhar: 'center', render: (t) => (
          <div className="flex items-center justify-center gap-1.5">
            <IconBtn tone="view" title="Visualizar" onClick={() => setVer(t)}><Eye size={13} /></IconBtn>
            <IconBtn tone="pdf" title="Baixar PDF" onClick={() => pdfTermo(t)}><FileText size={12} /></IconBtn>
            {pode('patrimonio', 'excluir') && <IconBtn tone="delete" title="Excluir" onClick={() => excluir(t)}><Trash2 size={12} /></IconBtn>}
          </div>) },
      ]} />
      {novo && <NovoTermo onFechar={() => setNovo(false)} />}
      {ver && (
        <Modal aberto onFechar={() => setVer(null)} titulo={`Termo de Doação ${ver.numero}`} icone={<FileText size={15} />} tamanho="lg" rodape={<><Button variant="light" onClick={() => setVer(null)}>Fechar</Button><Button icon={<Download size={14} />} onClick={() => pdfTermo(ver)}>Baixar PDF</Button></>}>
          <BlocoDetalhes titulo="Dados do Termo" cols={3}>
            <Detalhe rotulo="Número">{ver.numero}</Detalhe><Detalhe rotulo="Data">{dataBR(ver.data)}</Detalhe><Detalhe rotulo="Local">{ver.local}</Detalhe>
            <Detalhe rotulo="Doador">{nomeEscola(ver.escolaOrigemId)}</Detalhe><Detalhe rotulo="Recebedor">{nomeEscola(ver.escolaDestinoId)}</Detalhe><Detalhe rotulo="Valor Total"><b>{brl(totalTermo(ver))}</b></Detalhe>
            <Detalhe rotulo="Responsável pela Prestação de Contas">{ver.responsavel}</Detalhe><Detalhe rotulo="Dirigente/Representante Legal">{ver.dirigente}</Detalhe><Detalhe rotulo="Observações">{ver.observacoes}</Detalhe>
          </BlocoDetalhes>
          <table className="w-full text-xs"><thead className="bg-gray-50 text-gray-600"><tr><th className="p-2 text-left">Descrição</th><th className="p-2 text-right">Qtd</th><th className="p-2">NF</th><th className="p-2">Data NF</th><th className="p-2 text-right">Unitário</th><th className="p-2 text-right">Total</th></tr></thead>
            <tbody>{ver.itens.map((i) => <tr key={i.id} className="border-t border-gray-100"><td className="p-2">{i.descricao}</td><td className="p-2 text-right">{i.quantidade}</td><td className="p-2 text-center">{i.nf}</td><td className="p-2 text-center">{dataBR(i.nfData)}</td><td className="p-2 text-right">{brl(i.valorUnitario)}</td><td className="p-2 text-right font-semibold">{brl(i.quantidade * i.valorUnitario)}</td></tr>)}</tbody></table>
        </Modal>
      )}
    </Card>
  );
}
function proximoTermo() {
  const ano = hoje().slice(0, 4);
  const n = db.lista('termosDoacao').filter((t) => t.numero.includes(`-${ano}-`)).reduce((m, t) => Math.max(m, parseInt(t.numero.split('-').pop() || '0', 10) || 0), 0) + 1;
  return `TER-${ano}-${String(n).padStart(3, '0')}`;
}
function NovoTermo({ onFechar }: { onFechar: () => void }) {
  const { escolaId, escolasIds, usuario } = useAuth();
  const toast = useToast();
  const escolas = useDB((s) => s.escolas);
  const [v, setV] = useState({ numero: proximoTermo(), data: hoje(), escolaOrigemId: escolaId, escolaDestinoId: '', local: '', responsavel: usuario?.nome || '', dirigente: '', observacoes: '' });
  const novoItem = (): ItemTermo => ({ id: uid(), descricao: '', quantidade: 1, nf: '', nfData: '', valorUnitario: 0 });
  const [itens, setItens] = useState<ItemTermo[]>([novoItem()]);
  const [erros, setErros] = useState<Record<string, string>>({});
  const origem = escolas.find((e) => e.id === v.escolaOrigemId);
  const destinos = escolas.filter((e) => e.id !== v.escolaOrigemId && e.ativo && (!origem?.centralId || e.centralId === origem.centralId));
  const setItem = (id: string, patch: Partial<ItemTermo>) => setItens((l) => l.map((i) => (i.id === id ? { ...i, ...patch } : i)));
  const total = totalTermo({ itens });
  function salvar() {
    const e: Record<string, string> = {};
    if (!v.numero.trim()) e.numero = 'Informe o número';
    else if (db.lista('termosDoacao').some((t) => t.numero === v.numero.trim())) e.numero = 'Já existe um termo com este número';
    if (!v.data) e.data = 'Informe a data';
    if (!v.escolaDestinoId) e.escolaDestinoId = 'Selecione a escola recebedora';
    if (!v.local.trim()) e.local = 'Informe o local';
    if (itens.some((i) => !i.descricao.trim() || !(i.quantidade > 0) || !i.nf.trim())) e.itens = 'Preencha descrição, quantidade e nota fiscal de todos os itens';
    setErros(e);
    if (Object.keys(e).length) return;
    const t = db.inserir('termosDoacao', { ...v, numero: v.numero.trim(), local: v.local.trim(), itens: itens.map((i) => ({ ...i, valorUnitario: round2(i.valorUnitario) })) });
    toast('Termo de doação criado!', 'sucesso', `${t.numero} • ${brl(total)}`);
    pdfTermo(t);
    onFechar();
  }
  return (
    <Modal aberto onFechar={onFechar} titulo="Novo Termo de Doação" icone={<FileText size={15} />} tamanho="xl" rodape={<RodapeForm onCancelar={onFechar} onSalvar={salvar} salvarTexto="Salvar e Gerar PDF" />}>
      <h3 className="mb-2 text-sm font-bold text-navy-900">Dados do Termo</h3>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Número do Termo" required error={erros.numero}><Input placeholder="Ex: TER-2024-001" value={v.numero} onChange={(e) => setV({ ...v, numero: e.target.value })} /></Field>
        <Field label="Data do Termo" required error={erros.data}><Input type="date" value={v.data} onChange={(e) => setV({ ...v, data: e.target.value })} /></Field>
        <Field label="Escola de Origem (Doador)" hint="Sua escola será a doadora"><Select value={v.escolaOrigemId} onChange={(e) => setV({ ...v, escolaOrigemId: e.target.value, escolaDestinoId: '' })}>{escolas.filter((x) => escolasIds.includes(x.id)).map((x) => <option key={x.id} value={x.id}>{x.nome}{x.cidade ? ` - ${x.cidade.split('/')[0].trim()}` : ''}</option>)}</Select></Field>
        <Field label="Escola Recebedora" required error={erros.escolaDestinoId} hint="Apenas escolas da mesma central"><Select value={v.escolaDestinoId} onChange={(e) => setV({ ...v, escolaDestinoId: e.target.value })} placeholder="Selecione a escola recebedora">{destinos.map((x) => <option key={x.id} value={x.id}>{x.nome}{x.cidade ? ` - ${x.cidade.split('/')[0].trim()}` : ''}</option>)}</Select></Field>
      </div>
      <div className="mb-2 mt-5 flex items-center justify-between">
        <h3 className="text-sm font-bold text-navy-900">Itens da Doação</h3>
        <Button size="sm" variant="success" icon={<Plus size={13} />} onClick={() => setItens([...itens, novoItem()])}>Adicionar Item</Button>
      </div>
      {erros.itens && <p className="mb-2 text-[11px] text-danger">{erros.itens}</p>}
      <div className="space-y-2">
        {itens.map((i) => (
          <div key={i.id} className="grid items-end gap-2 rounded-md border border-gray-200 bg-gray-50/60 p-3 md:grid-cols-[2fr_80px_120px_140px_120px_120px_auto]">
            <Field label="Descrição do Bem" required><Input placeholder="Descrição do item" value={i.descricao} onChange={(e) => setItem(i.id, { descricao: e.target.value })} /></Field>
            <Field label="Quantidade" required><Input type="number" min="1" value={i.quantidade || ''} onChange={(e) => setItem(i.id, { quantidade: +e.target.value })} /></Field>
            <Field label="Nota Fiscal N.º" required><Input placeholder="Número da NF" value={i.nf} onChange={(e) => setItem(i.id, { nf: e.target.value })} /></Field>
            <Field label="Nota Fiscal Data"><Input type="date" value={i.nfData} onChange={(e) => setItem(i.id, { nfData: e.target.value })} /></Field>
            <Field label="Valor Unitário (R$)"><Input type="number" min="0" step="0.01" value={i.valorUnitario || ''} onChange={(e) => setItem(i.id, { valorUnitario: +e.target.value })} /></Field>
            <Field label="Valor Total (R$)"><Input readOnly className="bg-gray-100" value={brl(i.quantidade * i.valorUnitario)} /></Field>
            <IconBtn tone="delete" title="Remover item" className="mb-1.5" onClick={() => setItens(itens.length > 1 ? itens.filter((x) => x.id !== i.id) : [novoItem()])}><Trash2 size={12} /></IconBtn>
          </div>
        ))}
      </div>
      <div className="mt-3 flex justify-end"><span className="rounded-md border border-gray-200 bg-gray-50 px-4 py-2 text-sm">TOTAL: <b className="ml-2">{brl(total)}</b></span></div>
      <h3 className="mb-2 mt-5 text-sm font-bold text-navy-900">Local e Assinaturas</h3>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Local" required error={erros.local}><Input placeholder="Ex: Palmas - TO" value={v.local} onChange={(e) => setV({ ...v, local: e.target.value })} /></Field>
        <Field label="Responsável pela Prestação de Contas"><Input placeholder="Nome do responsável" value={v.responsavel} onChange={(e) => setV({ ...v, responsavel: e.target.value })} /></Field>
        <Field label="Dirigente/Representante Legal"><Input placeholder="Nome do dirigente" value={v.dirigente} onChange={(e) => setV({ ...v, dirigente: e.target.value })} /></Field>
      </div>
      <Field className="mt-3" label="Observações"><Textarea rows={2} placeholder="Observações adicionais sobre a doação..." value={v.observacoes} onChange={(e) => setV({ ...v, observacoes: e.target.value })} /></Field>
      <p className={cx('mt-2 flex items-center gap-1 text-[11px] text-gray-500')}><Save size={11} />Ao salvar, o PDF do termo é gerado para impressão e assinatura.</p>
    </Modal>
  );
}
