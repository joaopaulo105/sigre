// Gestão de Patrimônio: cadastro de itens, inventário e relatórios (as demais abas estão em Operacoes.tsx).
import { useMemo, useState } from 'react';
import { Box, CircleCheck, CircleX, Download, Eye, FileText, Pencil, Plus, RotateCcw, Search, Settings, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/auth';
import { useToast } from '../../context/toast';
import { db, useDB } from '../../lib/db';
import { useAba } from '../../lib/hooks';
import { brl, contem, dataBR, hoje, round2, soma } from '../../lib/format';
import { exportarExcel, exportarPDF } from '../../lib/arquivos';
import type { ItemPatrimonio } from '../../lib/types';
import { Acoes, Badge, Button, Card, Checkbox, Field, IconBtn, Input, Select, Tabs, Textarea, Vazio, cx } from '../../components/ui';
import { DataTable } from '../../components/DataTable';
import { BlocoDetalhes, Detalhe, Modal, RodapeForm, useConfirmar } from '../../components/Modal';
import { AbaBaixas, AbaMovimentacoes, AbaTermos, AbaTransferencias, rotuloItem } from './Operacoes';

type Aba = 'itens' | 'inventario' | 'movimentacoes' | 'baixas' | 'transferencias' | 'relatorios' | 'termos';
const ABAS: { id: Aba; label: string }[] = [
  { id: 'itens', label: 'Cadastro de Itens' }, { id: 'inventario', label: 'Inventário' }, { id: 'movimentacoes', label: 'Movimentações' }, { id: 'baixas', label: 'Baixas' },
  { id: 'transferencias', label: 'Transferências' }, { id: 'relatorios', label: 'Relatórios' }, { id: 'termos', label: 'Termos' },
];
export const TOM_ESTADO: Record<string, string> = { Excelente: 'green', Bom: 'blue', Regular: 'yellow', Ruim: 'orange', Péssimo: 'red' };
export const EstadoBadge = ({ estado }: { estado: string }) => <Badge tone={(TOM_ESTADO[estado] || 'gray') as 'green'}>{estado || '-'}</Badge>;

export default function Patrimonio() {
  const [aba, setAba] = useAba<Aba>('itens');
  return (
    <div className="mx-auto max-w-6xl pt-1">
      <Tabs<Aba> className="mb-4 mt-2" ativa={aba} onChange={setAba} abas={ABAS} />
      {aba === 'itens' && <AbaItens />}
      {aba === 'inventario' && <AbaInventario />}
      {aba === 'movimentacoes' && <AbaMovimentacoes />}
      {aba === 'baixas' && <AbaBaixas />}
      {aba === 'transferencias' && <AbaTransferencias />}
      {aba === 'relatorios' && <AbaRelatorios />}
      {aba === 'termos' && <AbaTermos />}
    </div>
  );
}

function historicoItem(id: string) {
  const s = db.estado;
  return {
    movs: s.movPatrimonio.filter((m) => m.itemId === id), baixas: s.baixasPatrimonio.filter((b) => b.itemId === id), transfs: s.transfPatrimonio.filter((t) => t.itemId === id),
  };
}

// =====================================================================================
// Cadastro de itens
// =====================================================================================
function AbaItens() {
  const { doEscopo, pode } = useAuth();
  const toast = useToast();
  const confirmar = useConfirmar();
  const itens = useDB((s) => s.patrimonio);
  const [busca, setBusca] = useState('');
  const [baixados, setBaixados] = useState(false);
  const [form, setForm] = useState<{ item?: ItemPatrimonio } | null>(null);
  const [ver, setVer] = useState<ItemPatrimonio | null>(null);
  const lista = useMemo(() => doEscopo(itens).filter((i) => (baixados || i.status === 'Ativo') && (contem(i.codigo, busca) || contem(i.descricao, busca) || contem(i.numeroPatrimonio, busca)))
    .sort((a, b) => b.codigo.localeCompare(a.codigo, 'pt-BR', { numeric: true })), [itens, busca, baixados, doEscopo]);
  async function excluir(i: ItemPatrimonio) {
    const h = historicoItem(i.id);
    const n = h.movs.length + h.baixas.length + h.transfs.length;
    if (n) { toast('Item com histórico', 'erro', `Há ${n} movimentação(ões)/baixa(s)/transferência(s). Registre uma baixa em vez de excluir.`); return; }
    if (!(await confirmar({ titulo: 'Excluir item patrimonial', mensagem: <>Deseja excluir <b>{i.codigo} - {i.descricao}</b>?</>, confirmar: 'Excluir' }))) return;
    db.remover('patrimonio', i.id);
    toast('Item excluído');
  }
  function exportar() {
    const forn = db.lista('fornecedores');
    exportarExcel('patrimonio_itens', [{ nome: 'Itens', linhas: lista.map((i) => ({
      Código: i.codigo, Descrição: i.descricao, Categoria: i.categoria, Local: i.local, Estado: i.estado, 'Data Aquisição': dataBR(i.dataAquisicao), Valor: i.valor,
      'Nº Patrimônio': i.numeroPatrimonio, Fornecedor: forn.find((f) => f.id === i.fornecedorId)?.razaoSocial || '', 'Nº NF': i.numeroNF, Doação: i.doacao ? 'Sim' : 'Não',
      Status: i.status, Inventário: i.inventario, Observações: i.observacoes,
    })) }]);
    toast(`${lista.length} item(ns) exportado(s)`);
  }
  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative w-72"><Search size={14} className="absolute left-3 top-3 text-gray-400" /><Input className="pl-8" placeholder="Buscar por código ou descrição..." value={busca} onChange={(e) => setBusca(e.target.value)} /></div>
        <Checkbox label="Mostrar itens baixados" checked={baixados} onChange={setBaixados} />
        <div className="ml-auto flex gap-2">
          <Button variant="success" icon={<Download size={15} />} onClick={exportar}>Exportar</Button>
          {pode('patrimonio', 'cadastrar') && <Button icon={<Plus size={15} />} onClick={() => setForm({})}>Novo Item</Button>}
        </div>
      </div>
      <DataTable dados={lista} vazio="Nenhum item cadastrado" colunas={[
        { chave: 'codigo', titulo: 'Código', ordenavel: true, className: 'font-mono text-[12px]' },
        { chave: 'descricao', titulo: 'Descrição', ordenavel: true, render: (i) => <span>{i.descricao}{i.status === 'Baixado' && <Badge tone="gray" className="ml-2">Baixado</Badge>}{i.doacao && <Badge tone="purple" className="ml-2">Doação</Badge>}</span> },
        { chave: 'categoria', titulo: 'Categoria', ordenavel: true },
        { chave: 'local', titulo: 'Local', ordenavel: true },
        { chave: 'estado', titulo: 'Estado', render: (i) => <EstadoBadge estado={i.estado} /> },
        { chave: 'dataAquisicao', titulo: 'Data Aquisição', ordenavel: true, render: (i) => dataBR(i.dataAquisicao) },
        { chave: 'valor', titulo: 'Valor', alinhar: 'right', ordenavel: true, valor: (i) => i.valor, render: (i) => brl(i.valor) },
        { chave: 'acoes', titulo: 'Ações', alinhar: 'center', render: (i) => <Acoes onVer={() => setVer(i)} onEditar={pode('patrimonio', 'editar') ? () => setForm({ item: i }) : undefined} onExcluir={pode('patrimonio', 'excluir') ? () => excluir(i) : undefined} /> },
      ]} />
      {form && <FormItem item={form.item} onFechar={() => setForm(null)} />}
      {ver && <DetalhesItem item={itens.find((x) => x.id === ver.id) || ver} onFechar={() => setVer(null)} />}
    </Card>
  );
}

function DetalhesItem({ item, onFechar }: { item: ItemPatrimonio; onFechar: () => void }) {
  const fornecedores = useDB((s) => s.fornecedores);
  const escolas = useDB((s) => s.escolas);
  const h = historicoItem(item.id);
  const eventos = [
    ...h.movs.map((m) => ({ data: m.data, texto: `Movimentado de ${m.origem} para ${m.destino}`, extra: m.motivo })),
    ...h.baixas.map((b) => ({ data: b.data, texto: `Baixa: ${b.motivo}`, extra: b.observacoes })),
    ...h.transfs.map((t) => ({ data: t.data, texto: `${t.tipo} para ${escolas.find((e) => e.id === t.escolaDestinoId)?.nome || '-'} (${t.status})`, extra: t.motivo })),
  ].sort((a, b) => b.data.localeCompare(a.data));
  return (
    <Modal aberto onFechar={onFechar} titulo="Detalhes do Item Patrimonial" icone={<Eye size={16} />} tamanho="lg" rodape={<Button variant="light" onClick={onFechar}>Fechar</Button>}>
      <BlocoDetalhes titulo="Informações do Item" cols={3}>
        <Detalhe rotulo="Código">{item.codigo}</Detalhe><Detalhe rotulo="Descrição">{item.descricao}</Detalhe><Detalhe rotulo="Número do Patrimônio">{item.numeroPatrimonio || 'Não informado'}</Detalhe>
      </BlocoDetalhes>
      <div className="grid gap-x-4 sm:grid-cols-2">
        <BlocoDetalhes titulo="Localização e Classificação" cols={2}><Detalhe rotulo="Categoria">{item.categoria}</Detalhe><Detalhe rotulo="Local">{item.local}</Detalhe></BlocoDetalhes>
        <BlocoDetalhes titulo="Estado e Aquisição" cols={2}><Detalhe rotulo="Estado de Conservação"><EstadoBadge estado={item.estado} /></Detalhe><Detalhe rotulo="Data de Aquisição">{dataBR(item.dataAquisicao)}</Detalhe></BlocoDetalhes>
      </div>
      <BlocoDetalhes titulo="Informações Financeiras" cols={3}>
        <Detalhe rotulo="Valor">{brl(item.valor)}</Detalhe><Detalhe rotulo="Fornecedor">{fornecedores.find((f) => f.id === item.fornecedorId)?.razaoSocial || 'Não informado'}</Detalhe><Detalhe rotulo="Número da Nota Fiscal">{item.numeroNF || 'Não informado'}</Detalhe>
      </BlocoDetalhes>
      <div className={cx('mb-4 flex items-center gap-2 rounded-md border px-3 py-2 text-sm', item.doacao ? 'border-green-200 bg-green-50 text-green-800' : 'border-gray-200 bg-gray-50 text-gray-600')}>
        {item.doacao ? <CircleCheck size={15} /> : <CircleX size={15} />}{item.doacao ? 'Este item foi recebido em doação' : 'Este item não foi recebido em doação'}
      </div>
      <BlocoDetalhes titulo="Situação" cols={3}>
        <Detalhe rotulo="Status"><Badge tone={item.status === 'Ativo' ? 'green' : 'gray'}>{item.status}</Badge></Detalhe>
        <Detalhe rotulo="Inventário"><Badge tone={item.inventario === 'Verificado' ? 'green' : item.inventario === 'Pendente' ? 'yellow' : 'red'}>{item.inventario}</Badge></Detalhe>
        <Detalhe rotulo="Observações">{item.observacoes}</Detalhe>
      </BlocoDetalhes>
      <h3 className="mb-2 text-sm font-bold text-navy-900">Histórico</h3>
      {eventos.length ? eventos.map((e, i) => <p key={i} className="border-b border-gray-100 py-1.5 text-xs"><b className="mr-2 text-gray-500">{dataBR(e.data)}</b>{e.texto}{e.extra && <span className="text-gray-500"> — {e.extra}</span>}</p>)
        : <p className="text-xs text-gray-500">Nenhuma movimentação registrada.</p>}
    </Modal>
  );
}

type Lista = 'patrCategorias' | 'patrLocais' | 'patrEstados';
const NOME_LISTA: Record<Lista, { singular: string; plural: string; campo: 'categoria' | 'local' | 'estado' }> = {
  patrCategorias: { singular: 'Categoria', plural: 'Categorias', campo: 'categoria' }, patrLocais: { singular: 'Local', plural: 'Locais', campo: 'local' }, patrEstados: { singular: 'Estado', plural: 'Estados', campo: 'estado' },
};
function proximoCodigo() {
  const n = db.lista('patrimonio').reduce((m, i) => Math.max(m, parseInt(i.codigo.replace(/\D/g, ''), 10) || 0), 0) + 1;
  return `PAT-${String(n).padStart(3, '0')}`;
}
export function FormItem({ item, onFechar }: { item?: ItemPatrimonio; onFechar: () => void }) {
  const { escolaId, doEscopo } = useAuth();
  const toast = useToast();
  const categorias = useDB((s) => s.patrCategorias);
  const locais = useDB((s) => s.patrLocais);
  const estados = useDB((s) => s.patrEstados);
  const fornecedores = useDB((s) => s.fornecedores);
  const [v, setV] = useState({
    codigo: item?.codigo || proximoCodigo(), descricao: item?.descricao || '', categoria: item?.categoria || '', local: item?.local || '', estado: item?.estado || 'Bom',
    dataAquisicao: item?.dataAquisicao || '', valor: item ? String(item.valor) : '', numeroPatrimonio: item?.numeroPatrimonio || '', fornecedorId: item?.fornecedorId || '',
    numeroNF: item?.numeroNF || '', doacao: !!item?.doacao, observacoes: item?.observacoes || '',
  });
  const [erros, setErros] = useState<Record<string, string>>({});
  const [lista, setLista] = useState<{ tipo: Lista; modo: 'novo' | 'gerenciar' } | null>(null);
  const opcoes: Record<Lista, string[]> = { patrCategorias: categorias, patrLocais: locais, patrEstados: estados };
  function salvar() {
    const e: Record<string, string> = {};
    if (!v.descricao.trim()) e.descricao = 'Informe a descrição';
    if (!v.categoria) e.categoria = 'Selecione a categoria';
    if (!v.local) e.local = 'Selecione o local';
    if (v.valor && +v.valor < 0) e.valor = 'Valor inválido';
    if (v.dataAquisicao && v.dataAquisicao > hoje()) e.dataAquisicao = 'A data não pode ser futura';
    setErros(e);
    if (Object.keys(e).length) return;
    const dados = { ...v, descricao: v.descricao.trim(), valor: round2(+v.valor || 0), fornecedorId: v.fornecedorId || undefined };
    if (item) db.atualizar('patrimonio', item.id, dados);
    else db.inserir('patrimonio', { ...dados, escolaId, codigo: proximoCodigo(), status: 'Ativo', inventario: 'Pendente' });
    toast(item ? 'Item atualizado com sucesso!' : 'Item cadastrado com sucesso!', 'sucesso', item ? undefined : `Código ${v.codigo}`);
    onFechar();
  }
  const SelectLista = ({ tipo, campo, obrig, erro }: { tipo: Lista; campo: 'categoria' | 'local' | 'estado'; obrig?: boolean; erro?: string }) => (
    <Field label={campo === 'estado' ? 'Estado de Conservação' : NOME_LISTA[tipo].singular} required={obrig} error={erro}>
      <div className="flex gap-1.5">
        <Select className="min-w-0 flex-1" value={v[campo]} onChange={(e) => setV({ ...v, [campo]: e.target.value })} placeholder={`Selecione ${campo === 'local' ? 'um local' : campo === 'estado' ? 'um estado' : 'uma categoria'}`}>
          {opcoes[tipo].map((o) => <option key={o}>{o}</option>)}
        </Select>
        <IconBtn tone="navy" title={`Nova ${NOME_LISTA[tipo].singular.toLowerCase()}`} className="!h-[38px] !w-9" onClick={() => setLista({ tipo, modo: 'novo' })}><Plus size={14} /></IconBtn>
        <IconBtn tone="gray" title={`Gerenciar ${NOME_LISTA[tipo].plural.toLowerCase()}`} className="!h-[38px] !w-9" onClick={() => setLista({ tipo, modo: 'gerenciar' })}><Settings size={14} /></IconBtn>
      </div>
    </Field>
  );
  return (
    <Modal aberto onFechar={onFechar} titulo={item ? 'Editar Item Patrimonial' : 'Cadastrar Novo Item Patrimonial'} icone={<Box size={16} />} tamanho="lg"
      rodape={<RodapeForm onCancelar={onFechar} onSalvar={salvar} salvarTexto={item ? 'Salvar Alterações' : 'Cadastrar Item'} />}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Código"><Input value={v.codigo} disabled /></Field>
        <Field label="Descrição" required error={erros.descricao}><Input value={v.descricao} placeholder="Descrição do item" onChange={(e) => setV({ ...v, descricao: e.target.value })} /></Field>
        {SelectLista({ tipo: 'patrCategorias', campo: 'categoria', obrig: true, erro: erros.categoria })}
        {SelectLista({ tipo: 'patrLocais', campo: 'local', obrig: true, erro: erros.local })}
        {SelectLista({ tipo: 'patrEstados', campo: 'estado' })}
        <Field label="Data de Aquisição" error={erros.dataAquisicao}><Input type="date" value={v.dataAquisicao} onChange={(e) => setV({ ...v, dataAquisicao: e.target.value })} /></Field>
        <Field label="Valor (R$)" error={erros.valor}><Input type="number" min="0" step="0.01" value={v.valor} placeholder="0,00" onChange={(e) => setV({ ...v, valor: e.target.value })} /></Field>
        <Field label="Número do Patrimônio"><Input value={v.numeroPatrimonio} placeholder="Número da plaqueta" onChange={(e) => setV({ ...v, numeroPatrimonio: e.target.value })} /></Field>
        <Field label="Fornecedor"><Select value={v.fornecedorId} onChange={(e) => setV({ ...v, fornecedorId: e.target.value })} placeholder="Selecione um fornecedor">{doEscopo(fornecedores).map((f) => <option key={f.id} value={f.id}>{f.razaoSocial}{f.nomeFantasia ? ` (${f.nomeFantasia})` : ''}</option>)}</Select></Field>
        <Field label="Número da Nota Fiscal"><Input value={v.numeroNF} placeholder="Número da nota fiscal" onChange={(e) => setV({ ...v, numeroNF: e.target.value })} /></Field>
      </div>
      <div className="mt-3"><Checkbox label="Bem recebido em Doação" checked={v.doacao} onChange={(c) => setV({ ...v, doacao: c })} /></div>
      <Field className="mt-3" label="Observações"><Textarea rows={3} value={v.observacoes} onChange={(e) => setV({ ...v, observacoes: e.target.value })} /></Field>
      {lista && <GerenciarLista tipo={lista.tipo} modo={lista.modo} onEscolher={(valor) => setV({ ...v, [NOME_LISTA[lista.tipo].campo]: valor })} onFechar={() => setLista(null)} />}
    </Modal>
  );
}

function GerenciarLista({ tipo, modo, onEscolher, onFechar }: { tipo: Lista; modo: 'novo' | 'gerenciar'; onEscolher: (v: string) => void; onFechar: () => void }) {
  const toast = useToast();
  const valores = useDB((s) => s[tipo]);
  const [novo, setNovo] = useState('');
  const [edit, setEdit] = useState<{ de: string; para: string } | null>(null);
  const nome = NOME_LISTA[tipo];
  const uso = (x: string) => db.lista('patrimonio').filter((i) => i[nome.campo] === x).length;
  function adicionar() {
    const t = novo.trim();
    if (!t) return;
    if (valores.some((x) => x.toLowerCase() === t.toLowerCase())) { toast(`${nome.singular} já existe`, 'erro'); return; }
    db.definir(tipo, [...valores, t].sort((a, b) => a.localeCompare(b, 'pt-BR')));
    toast(`${nome.singular} adicionada: ${t}`);
    onEscolher(t); setNovo('');
    if (modo === 'novo') onFechar();
  }
  function renomear() {
    if (!edit) return;
    const t = edit.para.trim();
    if (!t || t === edit.de) { setEdit(null); return; }
    if (valores.includes(t)) { toast(`${nome.singular} já existe`, 'erro'); return; }
    db.transacao(() => {
      db.definir(tipo, valores.map((x) => (x === edit.de ? t : x)));
      db.lista('patrimonio').filter((i) => i[nome.campo] === edit.de).forEach((i) => db.atualizar('patrimonio', i.id, { [nome.campo]: t }));
    });
    toast('Renomeado');
    setEdit(null);
  }
  function remover(x: string) {
    if (uso(x)) { toast('Em uso', 'erro', `${uso(x)} item(ns) usam "${x}".`); return; }
    db.definir(tipo, valores.filter((y) => y !== x));
    toast(`"${x}" removido`);
  }
  return (
    <Modal aberto onFechar={onFechar} titulo={modo === 'novo' ? `Nova ${nome.singular}` : `Gerenciar ${nome.plural}`} tamanho="sm" rodape={<Button variant="light" onClick={onFechar}>Fechar</Button>}>
      <form className="mb-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); adicionar(); }}>
        <Input className="flex-1" autoFocus placeholder={`Nome da ${nome.singular.toLowerCase()}`} value={novo} onChange={(e) => setNovo(e.target.value)} />
        <Button type="submit" icon={<Plus size={14} />}>Adicionar</Button>
      </form>
      {modo === 'gerenciar' && (
        <div className="max-h-72 overflow-y-auto rounded-md border border-gray-200">
          {valores.map((x) => (
            <div key={x} className="flex items-center gap-2 border-b border-gray-100 px-3 py-2 text-sm last:border-0">
              {edit?.de === x
                ? <form className="flex flex-1 gap-2" onSubmit={(e) => { e.preventDefault(); renomear(); }}><Input autoFocus className="flex-1 py-1" value={edit.para} onChange={(e) => setEdit({ de: x, para: e.target.value })} /><Button size="sm" type="submit">OK</Button></form>
                : <><span className="flex-1">{x} <span className="text-[11px] text-gray-400">({uso(x)} itens)</span></span>
                  <IconBtn tone="edit" title="Renomear" onClick={() => setEdit({ de: x, para: x })}><Pencil size={12} /></IconBtn>
                  <IconBtn tone="delete" title="Remover" onClick={() => remover(x)}><Trash2 size={12} /></IconBtn></>}
            </div>
          ))}
          {!valores.length && <Vazio texto="Nenhum valor cadastrado" />}
        </div>
      )}
    </Modal>
  );
}

// =====================================================================================
// Inventário
// =====================================================================================
function AbaInventario() {
  const { doEscopo, pode, escola } = useAuth();
  const toast = useToast();
  const confirmar = useConfirmar();
  const itens = useDB((s) => s.patrimonio);
  const categorias = useDB((s) => s.patrCategorias);
  const locais = useDB((s) => s.patrLocais);
  const estados = useDB((s) => s.patrEstados);
  const [f, setF] = useState({ local: '', categoria: '', estado: '', busca: '' });
  const [editar, setEditar] = useState<ItemPatrimonio | null>(null);
  const ativos = useMemo(() => doEscopo(itens).filter((i) => i.status === 'Ativo'), [itens, doEscopo]);
  const lista = useMemo(() => ativos.filter((i) => (!f.local || i.local === f.local) && (!f.categoria || i.categoria === f.categoria) && (!f.estado || i.estado === f.estado) && (contem(i.codigo, f.busca) || contem(i.descricao, f.busca)))
    .sort((a, b) => a.codigo.localeCompare(b.codigo, 'pt-BR', { numeric: true })), [ativos, f]);
  const verif = lista.filter((i) => i.inventario === 'Verificado').length;
  const naoLoc = lista.filter((i) => i.inventario === 'Não Localizado').length;
  const pct = (n: number) => (lista.length ? Math.round((n / lista.length) * 100) : 0);
  const marcar = (i: ItemPatrimonio, inventario: ItemPatrimonio['inventario']) => { db.atualizar('patrimonio', i.id, { inventario }); toast(`${i.codigo}: ${inventario}`, inventario === 'Verificado' ? 'sucesso' : 'info'); };
  async function novoCiclo() {
    if (!(await confirmar({ titulo: 'Iniciar novo inventário', mensagem: `Todos os ${ativos.length} itens ativos voltam para Pendente. Gere o PDF do inventário atual antes, se precisar guardá-lo.`, confirmar: 'Reiniciar', perigo: false }))) return;
    db.transacao(() => ativos.forEach((i) => db.atualizar('patrimonio', i.id, { inventario: 'Pendente' })));
    toast('Novo ciclo de inventário iniciado', 'info');
  }
  function pdf() {
    exportarPDF({
      titulo: 'Inventário Patrimonial', arquivo: `inventario_${hoje().replace(/-/g, '')}`, subtitulo: `${escola?.nome || ''} • Gerado em ${dataBR(hoje())} • ${lista.length} itens • Valor total ${brl(soma(lista, (i) => i.valor))}`,
      colunas: ['Código', 'Descrição', 'Local', 'Categoria', 'Estado', 'Valor', 'Status'], linhas: lista.map((i) => [i.codigo, i.descricao, i.local, i.categoria, i.estado, brl(i.valor), i.inventario]),
      rodape: [`Verificados: ${verif} (${pct(verif)}%) • Não localizados: ${naoLoc} (${pct(naoLoc)}%) • Pendentes: ${lista.length - verif - naoLoc}`, '', 'Responsável: ______________________________________     Data: ____/____/______'],
    });
  }
  return (
    <Card>
      <div className="mb-4 flex justify-end gap-2">
        {pode('patrimonio', 'editar') && <Button variant="light" icon={<RotateCcw size={14} />} onClick={novoCiclo}>Novo ciclo</Button>}
        <Button variant="success" icon={<FileText size={15} />} onClick={pdf}>Exportar PDF</Button>
      </div>
      <div className="mb-4 grid gap-3 rounded-lg bg-gray-50 p-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Local"><Select value={f.local} onChange={(e) => setF({ ...f, local: e.target.value })}><option value="">Todos</option>{locais.map((x) => <option key={x}>{x}</option>)}</Select></Field>
        <Field label="Categoria"><Select value={f.categoria} onChange={(e) => setF({ ...f, categoria: e.target.value })}><option value="">Todas</option>{categorias.map((x) => <option key={x}>{x}</option>)}</Select></Field>
        <Field label="Estado"><Select value={f.estado} onChange={(e) => setF({ ...f, estado: e.target.value })}><option value="">Todos</option>{estados.map((x) => <option key={x}>{x}</option>)}</Select></Field>
        <Field label="Busca"><Input placeholder="Código ou descrição" value={f.busca} onChange={(e) => setF({ ...f, busca: e.target.value })} /></Field>
      </div>
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-gray-200 p-3"><p className="text-xs text-gray-600">Total de Itens</p><p className="text-xl font-bold">{lista.length}</p></div>
        <div className="rounded-lg border border-gray-200 p-3"><p className="text-xs text-gray-600">Valor Total</p><p className="text-xl font-bold">{brl(soma(lista, (i) => i.valor))}</p></div>
        <div className="rounded-lg border border-gray-200 p-3"><p className="text-xs text-gray-600">Itens Verificados</p><p className="text-xl font-bold text-ok">{verif} ({pct(verif)}%)</p></div>
        <div className="rounded-lg border border-gray-200 p-3"><p className="text-xs text-gray-600">Itens Não Localizados</p><p className="text-xl font-bold text-danger">{naoLoc} ({pct(naoLoc)}%)</p></div>
      </div>
      <DataTable dados={lista} vazio="Nenhum item no inventário" colunas={[
        { chave: 'codigo', titulo: 'Código', ordenavel: true, className: 'font-mono text-[12px]' },
        { chave: 'descricao', titulo: 'Descrição', ordenavel: true },
        { chave: 'local', titulo: 'Local', ordenavel: true },
        { chave: 'categoria', titulo: 'Categoria' },
        { chave: 'estado', titulo: 'Estado', render: (i) => <EstadoBadge estado={i.estado} /> },
        { chave: 'valor', titulo: 'Valor', alinhar: 'right', render: (i) => brl(i.valor) },
        { chave: 'inventario', titulo: 'Status', render: (i) => <Badge tone={i.inventario === 'Verificado' ? 'green' : i.inventario === 'Pendente' ? 'yellow' : 'red'}>{i.inventario}</Badge> },
        { chave: 'acoes', titulo: 'Ações', alinhar: 'center', render: (i) => (pode('patrimonio', 'editar') ? (
          <div className="flex items-center justify-center gap-1.5">
            <IconBtn tone="pay" title="Marcar como verificado" onClick={() => marcar(i, 'Verificado')}><CircleCheck size={13} /></IconBtn>
            <IconBtn tone="red" title="Marcar como não localizado" onClick={() => marcar(i, 'Não Localizado')}><CircleX size={13} /></IconBtn>
            <IconBtn tone="edit" title="Editar item" onClick={() => setEditar(i)}><Pencil size={12} /></IconBtn>
          </div>) : null) },
      ]} />
      {editar && <FormItem item={editar} onFechar={() => setEditar(null)} />}
    </Card>
  );
}

// =====================================================================================
// Relatórios
// =====================================================================================
type TipoRel = 'Inventário Completo' | 'Itens por Categoria' | 'Itens por Local' | 'Itens em Manutenção' | 'Baixas Patrimoniais' | 'Relatório Personalizado';
const CARDS: { nome: TipoRel; desc: string; cor: string; botao: string }[] = [
  { nome: 'Inventário Completo', desc: 'Relatório completo de todos os itens patrimoniais cadastrados.', cor: 'border-blue-300 bg-blue-50 text-blue-700 hover:bg-blue-100', botao: 'Gerar' },
  { nome: 'Itens por Categoria', desc: 'Relatório de itens agrupados por categoria com totais e valores.', cor: 'border-green-300 bg-green-50 text-green-700 hover:bg-green-100', botao: 'Gerar' },
  { nome: 'Itens por Local', desc: 'Relatório de itens agrupados por localização na escola.', cor: 'border-purple-300 bg-purple-50 text-purple-700 hover:bg-purple-100', botao: 'Gerar' },
  { nome: 'Itens em Manutenção', desc: 'Relatório de itens que estão em manutenção ou reparo.', cor: 'border-red-300 bg-red-50 text-red-700 hover:bg-red-100', botao: 'Gerar' },
  { nome: 'Baixas Patrimoniais', desc: 'Relatório de itens baixados do patrimônio com motivos.', cor: 'border-orange-300 bg-orange-50 text-orange-700 hover:bg-orange-100', botao: 'Gerar' },
  { nome: 'Relatório Personalizado', desc: 'Crie um relatório personalizado com filtros específicos.', cor: 'border-teal-300 bg-teal-50 text-teal-700 hover:bg-teal-100', botao: 'Configurar' },
];
type Filtro = { categoria: string; local: string; estado: string; status: string; de: string; ate: string };
function montarRelatorio(tipo: TipoRel, escolaIds: string[], filtro?: Filtro) {
  const s = db.estado;
  const itens = s.patrimonio.filter((i) => escolaIds.includes(i.escolaId)).sort((a, b) => a.codigo.localeCompare(b.codigo, 'pt-BR', { numeric: true }));
  const ativos = itens.filter((i) => i.status === 'Ativo');
  const linhaItem = (i: ItemPatrimonio) => [i.codigo, i.descricao, i.categoria, i.local, i.estado, dataBR(i.dataAquisicao), brl(i.valor)];
  const colItem = ['Código', 'Descrição', 'Categoria', 'Local', 'Estado', 'Aquisição', 'Valor'];
  const agrupar = (campo: 'categoria' | 'local') => {
    const grupos = [...new Set(ativos.map((i) => i[campo]))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    return grupos.flatMap((g) => { const its = ativos.filter((i) => i[campo] === g); return [[`» ${g}`, `${its.length} item(ns)`, '', '', '', 'Subtotal', brl(soma(its, (i) => i.valor))], ...its.map(linhaItem)]; });
  };
  if (tipo === 'Inventário Completo') return { colunas: [...colItem, 'Inventário'], linhas: ativos.map((i) => [...linhaItem(i), i.inventario]), total: ativos };
  if (tipo === 'Itens por Categoria') return { colunas: colItem, linhas: agrupar('categoria'), total: ativos };
  if (tipo === 'Itens por Local') return { colunas: colItem, linhas: agrupar('local'), total: ativos };
  if (tipo === 'Itens em Manutenção') { const m = ativos.filter((i) => ['Ruim', 'Péssimo'].includes(i.estado) || /manuten|reparo|conserto/i.test(i.observacoes)); return { colunas: [...colItem, 'Observações'], linhas: m.map((i) => [...linhaItem(i), i.observacoes]), total: m }; }
  if (tipo === 'Baixas Patrimoniais') {
    const bs = s.baixasPatrimonio.filter((b) => escolaIds.includes(b.escolaId)).sort((a, b) => b.data.localeCompare(a.data));
    const it = bs.map((b) => itens.find((i) => i.id === b.itemId)).filter(Boolean) as ItemPatrimonio[];
    return { colunas: ['Data', 'Item', 'Motivo', 'Valor da Baixa', 'Responsável', 'Observações'], linhas: bs.map((b) => [dataBR(b.data), rotuloItem(itens.find((i) => i.id === b.itemId)), b.motivo, brl(b.valor), b.responsavel, b.observacoes]), total: it };
  }
  const f = filtro!;
  const sel = itens.filter((i) => (!f.categoria || i.categoria === f.categoria) && (!f.local || i.local === f.local) && (!f.estado || i.estado === f.estado) && (!f.status || i.status === f.status)
    && (!f.de || i.dataAquisicao >= f.de) && (!f.ate || i.dataAquisicao <= f.ate));
  return { colunas: [...colItem, 'Status'], linhas: sel.map((i) => [...linhaItem(i), i.status]), total: sel };
}
function AbaRelatorios() {
  const { escolasIds, usuario, escola } = useAuth();
  const toast = useToast();
  const recentes = useDB((s) => s.relatoriosPatrimonio);
  const categorias = useDB((s) => s.patrCategorias);
  const locais = useDB((s) => s.patrLocais);
  const estados = useDB((s) => s.patrEstados);
  const [config, setConfig] = useState(false);
  const [f, setF] = useState<Filtro>({ categoria: '', local: '', estado: '', status: 'Ativo', de: '', ate: '' });
  const [previa, setPrevia] = useState<{ nome: TipoRel; colunas: string[]; linhas: string[][] } | null>(null);
  function gerar(nome: TipoRel, registrar = true) {
    const r = montarRelatorio(nome, escolasIds, f);
    exportarPDF({
      titulo: nome, arquivo: `patrimonio_${nome.toLowerCase().replace(/\s+/g, '_').normalize('NFD').replace(/[̀-ͯ]/g, '')}_${hoje().replace(/-/g, '')}`, paisagem: true,
      subtitulo: `${escola?.nome || ''} • Gerado em ${dataBR(hoje())} por ${usuario?.nome || '-'}${nome === 'Relatório Personalizado' ? ` • Filtros: ${[f.categoria, f.local, f.estado, f.status, f.de && `de ${dataBR(f.de)}`, f.ate && `até ${dataBR(f.ate)}`].filter(Boolean).join(', ') || 'nenhum'}` : ''}`,
      colunas: r.colunas, linhas: r.linhas, rodape: [`Total: ${r.total.length} item(ns) • Valor: ${brl(soma(r.total, (i) => i.valor))}`],
    });
    if (registrar) db.inserir('relatoriosPatrimonio', { nome, data: hoje(), geradoPor: usuario?.nome || '-' });
    toast(`${nome} gerado`, 'sucesso', `${r.total.length} item(ns)`);
  }
  function ver(nome: TipoRel) {
    const r = montarRelatorio(nome, escolasIds, f);
    setPrevia({ nome, colunas: r.colunas, linhas: r.linhas.map((l) => l.map(String)) });
  }
  const lista = [...recentes].sort((a, b) => (b.criadoEm || b.data).localeCompare(a.criadoEm || a.data)).slice(0, 10);
  return (
    <Card>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {CARDS.map((c) => (
          <div key={c.nome} className="rounded-lg border border-gray-200 p-4">
            <h3 className="flex items-center gap-2 text-sm font-bold text-gray-900"><FileText size={15} className="text-gray-500" />{c.nome}</h3>
            <p className="mb-3 mt-1 text-xs text-gray-600">{c.desc}</p>
            <div className="flex gap-2">
              <button type="button" className={cx('rounded-md border px-3 py-1 text-xs font-semibold', c.cor)} onClick={() => (c.nome === 'Relatório Personalizado' ? setConfig(true) : gerar(c.nome))}>{c.botao}</button>
              {c.nome !== 'Relatório Personalizado' && <button type="button" className="rounded border border-gray-300 px-2 py-1 text-xs text-gray-600 hover:bg-gray-50" onClick={() => ver(c.nome)}>Visualizar</button>}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-6 rounded-lg border border-gray-200 p-4">
        <h3 className="mb-2 text-sm font-bold text-gray-900">Relatórios Recentes</h3>
        <DataTable dados={lista} compacta porPagina={0} vazio="Nenhum relatório gerado" colunas={[
          { chave: 'nome', titulo: 'Nome' }, { chave: 'data', titulo: 'Data', render: (r) => dataBR(r.data) }, { chave: 'geradoPor', titulo: 'Gerado por' },
          { chave: 'acoes', titulo: 'Ações', render: (r) => CARDS.some((c) => c.nome === r.nome) ? (
            <div className="flex gap-2">
              <button type="button" title="Baixar novamente (dados atuais)" className="text-blue-600 hover:text-blue-800" onClick={() => gerar(r.nome as TipoRel, false)}><Download size={14} /></button>
              <button type="button" title="Visualizar" className="text-ok hover:text-ok-dark" onClick={() => ver(r.nome as TipoRel)}><Eye size={14} /></button>
            </div>) : null },
        ]} />
      </div>
      {config && (
        <Modal aberto onFechar={() => setConfig(false)} titulo="Relatório Personalizado" icone={<Settings size={15} />}
          rodape={<><Button variant="light" onClick={() => setConfig(false)}>Cancelar</Button><Button variant="outline" onClick={() => ver('Relatório Personalizado')}>Visualizar</Button><Button icon={<FileText size={14} />} onClick={() => { gerar('Relatório Personalizado'); setConfig(false); }}>Gerar PDF</Button></>}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Categoria"><Select value={f.categoria} onChange={(e) => setF({ ...f, categoria: e.target.value })}><option value="">Todas</option>{categorias.map((x) => <option key={x}>{x}</option>)}</Select></Field>
            <Field label="Local"><Select value={f.local} onChange={(e) => setF({ ...f, local: e.target.value })}><option value="">Todos</option>{locais.map((x) => <option key={x}>{x}</option>)}</Select></Field>
            <Field label="Estado"><Select value={f.estado} onChange={(e) => setF({ ...f, estado: e.target.value })}><option value="">Todos</option>{estados.map((x) => <option key={x}>{x}</option>)}</Select></Field>
            <Field label="Status"><Select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}><option value="">Todos</option><option>Ativo</option><option>Baixado</option></Select></Field>
            <Field label="Aquisição a partir de"><Input type="date" value={f.de} onChange={(e) => setF({ ...f, de: e.target.value })} /></Field>
            <Field label="Aquisição até"><Input type="date" value={f.ate} onChange={(e) => setF({ ...f, ate: e.target.value })} /></Field>
          </div>
        </Modal>
      )}
      {previa && (
        <Modal aberto onFechar={() => setPrevia(null)} titulo={previa.nome} icone={<Eye size={16} />} tamanho="xl" rodape={<><Button variant="light" onClick={() => setPrevia(null)}>Fechar</Button><Button icon={<FileText size={14} />} onClick={() => gerar(previa.nome)}>Gerar PDF</Button></>}>
          <div className="max-h-[60vh] overflow-auto rounded-md border border-gray-200">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-gray-50 text-gray-600"><tr>{previa.colunas.map((c) => <th key={c} className="p-2 text-left">{c}</th>)}</tr></thead>
              <tbody>{previa.linhas.map((l, i) => <tr key={i} className={cx('border-t border-gray-100', l[0].startsWith('»') && 'bg-navy-100/50 font-semibold')}>{l.map((x, j) => <td key={j} className="p-2">{x}</td>)}</tr>)}</tbody>
            </table>
            {!previa.linhas.length && <Vazio texto="Nenhum registro para este relatório" />}
          </div>
        </Modal>
      )}
    </Card>
  );
}
