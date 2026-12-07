// Plano de contas contábil: cadastro, relacionamentos (vínculos) e configuração de classes/tipos/naturezas.
import { useMemo, useState } from 'react';
import { BookOpen, CircleCheck, CircleX, Eye, Landmark, Link2, List, Pencil, Plus, Star, Tag, Trash2, TriangleAlert, ArrowLeftRight, Truck, Wallet, Receipt, HandCoins } from 'lucide-react';
import { useAuth } from '../../context/auth';
import { useToast } from '../../context/toast';
import { db, useDB } from '../../lib/db';
import { brl, contem } from '../../lib/format';
import { balancete, contasSemRelacionamento, relacionamentoDaConta } from '../../lib/contabil';
import { nomeConta } from '../../lib/financeiro';
import type { ContaContabil, OpcaoPlano } from '../../lib/types';
import { Aviso, Badge, Button, Card, Checkbox, Field, IconBtn, Input, Select, cx } from '../../components/ui';
import { DataTable } from '../../components/DataTable';
import { BlocoDetalhes, Detalhe, Modal, RodapeForm, useConfirmar } from '../../components/Modal';

const ordenar = (a: ContaContabil, b: ContaContabil) => a.codigo.localeCompare(b.codigo, 'pt-BR', { numeric: true });
const REL_ESTILO: Record<string, { tone: string; icone: React.ReactNode }> = {
  'Conta Bancária': { tone: 'bg-gray-100 text-gray-700', icone: <Landmark size={11} /> },
  'Fonte Pagadora': { tone: 'bg-green-100 text-green-700', icone: <Wallet size={11} /> },
  Fornecedor: { tone: 'bg-purple-100 text-purple-700', icone: <Truck size={11} /> },
  'Tipo de Despesa': { tone: 'bg-red-100 text-red-700', icone: <Receipt size={11} /> },
  'Tipo de Recurso': { tone: 'bg-blue-100 text-blue-700', icone: <HandCoins size={11} /> },
};
export function BadgeClasse({ classe }: { classe: string }) {
  const cfg = useDB((s) => s.configPlano);
  const c = cfg.classes.find((x) => x.codigo === classe);
  return <span className={cx('inline-flex whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] font-medium', c?.cor || 'bg-gray-100 text-gray-700')}>{c?.nome || classe}</span>;
}
function usoConta(c: ContaContabil) {
  const s = db.estado;
  const lancs = s.lancamentos.filter((l) => l.itens.some((i) => i.contaId === c.id)).length;
  const filhas = c.tipo === 'Sintética' ? s.contasContabeis.filter((x) => x.id !== c.id && x.codigo.startsWith(c.codigo + '.')).length : 0;
  return { lancs, filhas, rel: relacionamentoDaConta(c.id) };
}

export function AbaContas({ escolaId, filtroInicial }: { escolaId: string; filtroInicial?: string }) {
  const { pode } = useAuth();
  const toast = useToast();
  const confirmar = useConfirmar();
  const contas = useDB((s) => s.contasContabeis);
  const cfg = useDB((s) => s.configPlano);
  useDB((s) => s.fornecedores); useDB((s) => s.contasBancarias); useDB((s) => s.fontesPagadoras); useDB((s) => s.tiposDespesa); useDB((s) => s.tiposRecurso);
  const [f, setF] = useState({ busca: '', classe: '', tipo: '', status: '', rel: filtroInicial || '', obrig: false });
  const [form, setForm] = useState<{ c?: ContaContabil } | null>(null);
  const [ver, setVer] = useState<ContaContabil | null>(null);
  const [vincular, setVincular] = useState<ContaContabil | null>(null);
  const semRel = new Set(contasSemRelacionamento().map((c) => c.id));
  const lista = [...contas].sort(ordenar).filter((c) => (contem(c.nome, f.busca) || c.codigo.startsWith(f.busca.trim())) && (!f.classe || c.classe === f.classe) && (!f.tipo || c.tipo === f.tipo)
    && (!f.status || (f.status === 'Ativo') === c.ativo) && (!f.obrig || c.obrigatoria)
    && (!f.rel || (f.rel === 'sem' ? semRel.has(c.id) : !!relacionamentoDaConta(c.id))));
  async function excluir(c: ContaContabil) {
    const u = usoConta(c);
    if (c.obrigatoria) { toast('Conta obrigatória', 'erro', 'Contas obrigatórias do plano não podem ser excluídas.'); return; }
    if (u.lancs) { toast('Conta com lançamentos', 'erro', `${u.lancs} lançamento(s) usam esta conta. Inative-a em vez de excluir.`); return; }
    if (u.filhas) { toast('Conta sintética com subcontas', 'erro', `Exclua antes as ${u.filhas} subconta(s).`); return; }
    if (!(await confirmar({ titulo: 'Excluir conta contábil', mensagem: <>Excluir a conta <b>{c.codigo} - {c.nome}</b>?{u.rel && <> O vínculo com {u.rel.tipo} ({u.rel.nome}) será removido.</>}</>, confirmar: 'Excluir' }))) return;
    db.transacao(() => {
      (['contasBancarias', 'fontesPagadoras', 'fornecedores', 'tiposDespesa', 'tiposRecurso'] as const).forEach((col) =>
        (db.lista(col) as { id: string; contaContabilId?: string }[]).filter((x) => x.contaContabilId === c.id).forEach((x) => db.atualizar(col, x.id, { contaContabilId: undefined })));
      db.remover('contasContabeis', c.id);
    });
    toast('Conta excluída');
  }
  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-navy-900">Plano de Contas Contábil</h2>
          <p className="text-xs text-gray-600">Gerencie contas contábeis sintéticas e analíticas</p>
          <p className="mt-0.5 text-[11px] text-gray-500">Total: {contas.length} conta(s) | <Star size={10} className="inline fill-warn text-warn" /> {contas.filter((c) => c.obrigatoria).length} obrigatória(s){semRel.size > 0 && <> | <span className="text-yellow-700">{semRel.size} sem relacionamento</span></>}</p>
        </div>
        {pode('contabilidade', 'cadastrar') && <Button icon={<Plus size={15} />} onClick={() => setForm({})}>Nova Conta</Button>}
      </div>
      <div className="mb-3 flex flex-wrap gap-2">
        <Input className="min-w-[220px] flex-1" placeholder="Buscar por código ou nome..." value={f.busca} onChange={(e) => setF({ ...f, busca: e.target.value })} />
        <Select className="w-48" value={f.classe} onChange={(e) => setF({ ...f, classe: e.target.value })}><option value="">Todas as classes</option>{cfg.classes.map((c) => <option key={c.codigo} value={c.codigo}>{c.nome || c.codigo}</option>)}</Select>
        <Select className="w-40" value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value })}><option value="">Todos os tipos</option>{cfg.tipos.map((t) => <option key={t.codigo} value={t.codigo}>{t.nome}</option>)}</Select>
        <Select className="w-40" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}><option value="">Todos os status</option><option>Ativo</option><option>Inativo</option></Select>
        <Select className="w-56" value={f.rel} onChange={(e) => setF({ ...f, rel: e.target.value })}><option value="">Relacionamento (todas)</option><option value="com">Com relacionamento</option><option value="sem">Sem relacionamento</option></Select>
        <Button variant={f.obrig ? 'primary' : 'outline'} icon={<Star size={13} className={f.obrig ? 'fill-white' : 'fill-gray-700'} />} onClick={() => setF({ ...f, obrig: !f.obrig })}>Contas Obrigatórias</Button>
      </div>
      <div className="max-h-[640px] overflow-y-auto rounded-md border border-gray-100">
        <DataTable dados={lista} porPagina={0} compacta vazio="Nenhuma conta encontrada" linhaClasse={(c) => (semRel.has(c.id) ? 'bg-yellow-50/60' : '')} colunas={[
          { chave: 'codigo', titulo: 'Código', render: (c) => <span className={cx('whitespace-nowrap font-mono text-[12px]', c.tipo === 'Sintética' ? 'font-semibold text-gray-900' : 'font-medium text-gray-800')}>{c.codigo}{c.obrigatoria && <Star size={11} className="ml-1 inline fill-warn text-warn" />}</span> },
          { chave: 'nome', titulo: 'Nome', render: (c) => <span style={{ paddingLeft: `${Math.min(c.codigo.split('.').length - 1, 4) * 6}px` }} className={cx('block min-w-[150px]', c.tipo === 'Sintética' && 'font-semibold')}>{c.nome}</span> },
          { chave: 'classe', titulo: 'Classe', render: (c) => <BadgeClasse classe={c.classe} /> },
          { chave: 'tipo', titulo: 'Tipo', render: (c) => <Badge tone={c.tipo === 'Sintética' ? 'blue' : 'green'}>{c.tipo}</Badge> },
          { chave: 'natureza', titulo: 'Natureza', render: (c) => <span className="text-xs text-gray-600">{c.natureza}</span> },
          { chave: 'ativo', titulo: 'Status', render: (c) => <Badge tone={c.ativo ? 'green' : 'red'}>{c.ativo ? 'Ativo' : 'Inativo'}</Badge> },
          { chave: 'aceita', titulo: 'Aceita Lanç.', render: (c) => (c.aceitaLancamento ? <span className="inline-flex items-center gap-1 text-xs text-ok"><CircleCheck size={12} />Sim</span> : <span className="inline-flex items-center gap-1 text-xs text-gray-500"><CircleX size={12} />Não</span>) },
          { chave: 'rel', titulo: 'Relacionamento', render: (c) => {
            const r = relacionamentoDaConta(c.id);
            if (r) return <span className={cx('inline-flex max-w-[210px] items-center gap-1 truncate rounded px-1.5 py-0.5 text-[11px]', REL_ESTILO[r.tipo]?.tone)} title={`${r.tipo}: ${r.nome}`}>{REL_ESTILO[r.tipo]?.icone}{r.tipo}: {r.nome}</span>;
            if (semRel.has(c.id)) return <span className="inline-flex items-center gap-1 rounded bg-yellow-100 px-1.5 py-0.5 text-[11px] text-yellow-800"><TriangleAlert size={11} />Sem relacionamento</span>;
            return <span className="text-gray-400">-</span>;
          } },
          { chave: 'acoes', titulo: 'Ações', alinhar: 'right', render: (c) => (
            <div className="flex items-center justify-end gap-1.5">
              {semRel.has(c.id) && pode('contabilidade', 'editar') && <IconBtn tone="navy" title="Vincular a uma entidade" onClick={() => setVincular(c)}><Link2 size={12} /></IconBtn>}
              <IconBtn tone="view" title="Visualizar" onClick={() => setVer(c)}><Eye size={13} /></IconBtn>
              {pode('contabilidade', 'editar') && <IconBtn tone="edit" title="Editar" onClick={() => setForm({ c })}><Pencil size={12} /></IconBtn>}
              {pode('contabilidade', 'excluir') && <IconBtn tone="delete" title="Excluir" onClick={() => excluir(c)}><Trash2 size={12} /></IconBtn>}
            </div>) },
        ]} />
      </div>
      {form && <FormConta c={form.c} onFechar={() => setForm(null)} />}
      {ver && <DetalhesConta c={contas.find((x) => x.id === ver.id) || ver} escolaId={escolaId} onFechar={() => setVer(null)} />}
      {vincular && <VincularConta c={vincular} onFechar={() => setVincular(null)} />}
    </Card>
  );
}

function DetalhesConta({ c, escolaId, onFechar }: { c: ContaContabil; escolaId: string; onFechar: () => void }) {
  const u = usoConta(c);
  const saldo = balancete(escolaId).find((l) => l.conta.id === c.id)?.atual || 0;
  return (
    <Modal aberto onFechar={onFechar} titulo="Detalhes da Conta Contábil" icone={<BookOpen size={16} />} rodape={<Button variant="light" onClick={onFechar}>Fechar</Button>}>
      <BlocoDetalhes titulo="Informações da Conta">
        <Detalhe rotulo="Código"><span className="font-mono">{c.codigo}</span>{c.obrigatoria && <Badge tone="yellow" className="ml-2" icon={<Star size={10} />}>Obrigatória</Badge>}</Detalhe>
        <Detalhe rotulo="Nome">{c.nome}</Detalhe>
        <Detalhe rotulo="Classe"><BadgeClasse classe={c.classe} /></Detalhe>
        <Detalhe rotulo="Tipo">{c.tipo}</Detalhe>
        <Detalhe rotulo="Natureza">{c.natureza}</Detalhe>
        <Detalhe rotulo="Status"><Badge tone={c.ativo ? 'green' : 'red'}>{c.ativo ? 'Ativo' : 'Inativo'}</Badge></Detalhe>
        <Detalhe rotulo="Aceita lançamento">{c.aceitaLancamento ? 'Sim' : 'Não'}</Detalhe>
        <Detalhe rotulo="Conta para déficit (fechamento)">{c.contaDeficit ? 'Sim (déficit)' : 'Não (superávit)'}</Detalhe>
        <Detalhe rotulo="Relacionamento" className="sm:col-span-2">{u.rel ? `${u.rel.tipo}: ${u.rel.nome}` : 'Sem relacionamento'}</Detalhe>
        <Detalhe rotulo="Saldo atual (escola)"><b className={saldo < 0 ? 'text-danger' : ''}>{brl(saldo)}</b></Detalhe>
        <Detalhe rotulo="Lançamentos com esta conta">{u.lancs}{c.tipo === 'Sintética' && ` • ${u.filhas} subconta(s)`}</Detalhe>
      </BlocoDetalhes>
    </Modal>
  );
}

function FormConta({ c, onFechar }: { c?: ContaContabil; onFechar: () => void }) {
  const toast = useToast();
  const cfg = useDB((s) => s.configPlano);
  const [v, setV] = useState({
    codigo: c?.codigo || '', nome: c?.nome || '', classe: c?.classe || '', tipo: c?.tipo || '', natureza: c?.natureza || '', ativo: c ? c.ativo : true,
    aceitaLancamento: c ? c.aceitaLancamento : false, contaDeficit: !!c?.contaDeficit,
  });
  const [erros, setErros] = useState<Record<string, string>>({});
  const analitica = v.tipo === 'Analítica';
  function mudarCodigo(codigo: string) {
    const limpo = codigo.replace(/[^\d.]/g, '');
    const classe = limpo[0] && cfg.classes.some((x) => x.codigo === limpo[0]) ? limpo[0] : v.classe;
    const natureza = !v.natureza && classe ? (['1', '5', '6'].includes(classe) ? 'Devedora' : 'Credora') : v.natureza;
    setV({ ...v, codigo: limpo, classe, natureza });
  }
  function salvar() {
    const e: Record<string, string> = {};
    if (!/^\d+(\.\d+)*$/.test(v.codigo)) e.codigo = 'Use apenas números separados por ponto (ex.: 5.1.1.2.0003)';
    else if (db.lista('contasContabeis').some((x) => x.id !== c?.id && x.codigo === v.codigo)) e.codigo = 'Já existe uma conta com este código';
    if (!v.nome.trim()) e.nome = 'Informe o nome da conta';
    if (!v.classe) e.classe = 'Selecione a classe';
    if (!v.tipo) e.tipo = 'Selecione o tipo';
    if (!v.natureza) e.natureza = 'Selecione a natureza';
    if (c && c.tipo !== v.tipo && usoConta(c).lancs && v.tipo === 'Sintética') e.tipo = 'A conta tem lançamentos e não pode virar sintética';
    setErros(e);
    if (Object.keys(e).length) return;
    const dados = { ...v, nome: v.nome.trim(), aceitaLancamento: analitica && v.aceitaLancamento };
    if (c) db.atualizar('contasContabeis', c.id, dados);
    else db.inserir('contasContabeis', { ...dados, obrigatoria: false });
    const pai = v.codigo.split('.').slice(0, -1).join('.');
    const temPai = !pai || db.lista('contasContabeis').some((x) => x.codigo !== v.codigo && (x.codigo === pai || x.codigo.startsWith(pai + '.')));
    toast(c ? 'Conta atualizada!' : 'Conta criada com sucesso!', temPai ? 'sucesso' : 'info', temPai ? undefined : `Atenção: não há conta sintética ${pai} acima desta.`);
    onFechar();
  }
  return (
    <Modal aberto onFechar={onFechar} titulo={c ? 'Editar Conta Contábil' : 'Nova Conta Contábil'} icone={<BookOpen size={16} />} rodape={<RodapeForm onCancelar={onFechar} onSalvar={salvar} salvarTexto={c ? 'Atualizar' : 'Salvar'} />}>
      <div className="space-y-3">
        <Field label="Código" required error={erros.codigo} hint="Digite o código da conta. O vínculo das contas nos lançamentos é feito manualmente pelo contador, nos itens do lançamento.">
          <Input value={v.codigo} disabled={c?.obrigatoria} placeholder="Ex: 5.1.1.2.0003" onChange={(e) => mudarCodigo(e.target.value)} />
        </Field>
        <Field label="Nome da Conta" required error={erros.nome}><Input value={v.nome} onChange={(e) => setV({ ...v, nome: e.target.value })} /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Classe" required error={erros.classe}><Select value={v.classe} onChange={(e) => setV({ ...v, classe: e.target.value })} placeholder="Selecione">{[...cfg.classes].sort((a, b) => a.ordem - b.ordem).map((x) => <option key={x.codigo} value={x.codigo}>{x.nome || x.codigo}</option>)}</Select></Field>
          <Field label="Tipo" required error={erros.tipo}><Select value={v.tipo} onChange={(e) => setV({ ...v, tipo: e.target.value, aceitaLancamento: e.target.value === 'Analítica' ? (c ? v.aceitaLancamento : true) : false })} placeholder="Selecione">{[...cfg.tipos].sort((a, b) => a.ordem - b.ordem).map((x) => <option key={x.codigo} value={x.codigo}>{x.nome}</option>)}</Select></Field>
          <Field label="Natureza" required error={erros.natureza}><Select value={v.natureza} onChange={(e) => setV({ ...v, natureza: e.target.value })} placeholder="Selecione">{[...cfg.naturezas].sort((a, b) => a.ordem - b.ordem).map((x) => <option key={x.codigo} value={x.codigo}>{x.nome}</option>)}</Select></Field>
          <Field label="Status" required><Select value={v.ativo ? 'Ativo' : 'Inativo'} onChange={(e) => setV({ ...v, ativo: e.target.value === 'Ativo' })}><option>Ativo</option><option>Inativo</option></Select></Field>
        </div>
        <Checkbox label="Aceita Lançamento" hint="Apenas contas analíticas podem aceitar lançamentos" checked={analitica && v.aceitaLancamento} disabled={!analitica} onChange={(x) => setV({ ...v, aceitaLancamento: x })} />
        <Checkbox label="Conta para déficit (fechamento)" hint="Se marcada, esta conta será usada para déficit (prejuízo) no encerramento do exercício; caso contrário, para superávit (lucro)." checked={v.contaDeficit} onChange={(x) => setV({ ...v, contaDeficit: x })} />
        {c?.obrigatoria && <Aviso tipo="info">Conta obrigatória: o código não pode ser alterado e ela não pode ser excluída.</Aviso>}
      </div>
    </Modal>
  );
}

const ENTIDADES = [
  { id: 'contasBancarias', nome: 'Conta Bancária', classes: ['1'] },
  { id: 'fontesPagadoras', nome: 'Fonte Pagadora', classes: ['1'] },
  { id: 'fornecedores', nome: 'Fornecedor', classes: ['2'] },
  { id: 'tiposDespesa', nome: 'Tipo de Despesa', classes: ['5', '6'] },
  { id: 'tiposRecurso', nome: 'Tipo de Recurso', classes: ['4'] },
] as const;
function VincularConta({ c, onFechar }: { c: ContaContabil; onFechar: () => void }) {
  const toast = useToast();
  const { doEscopo } = useAuth();
  const sugerida = ENTIDADES.find((x) => (x.classes as readonly string[]).includes(c.classe))?.id || 'fontesPagadoras';
  const [tipo, setTipo] = useState<(typeof ENTIDADES)[number]['id']>(sugerida);
  const [ent, setEnt] = useState('');
  const s = useDB((x) => x);
  const opcoes = useMemo(() => {
    if (tipo === 'contasBancarias') return doEscopo(s.contasBancarias).map((x) => ({ id: x.id, nome: `${nomeConta(x.id)} (${x.descricao})`, atual: x.contaContabilId }));
    if (tipo === 'fontesPagadoras') return s.fontesPagadoras.map((x) => ({ id: x.id, nome: x.nome, atual: x.contaContabilId }));
    if (tipo === 'fornecedores') return doEscopo(s.fornecedores).map((x) => ({ id: x.id, nome: x.razaoSocial, atual: x.contaContabilId }));
    if (tipo === 'tiposDespesa') return s.tiposDespesa.map((x) => ({ id: x.id, nome: x.nome, atual: x.contaContabilId }));
    return s.tiposRecurso.map((x) => ({ id: x.id, nome: x.nome, atual: x.contaContabilId }));
  }, [tipo, s, doEscopo]);
  const escolhida = opcoes.find((o) => o.id === ent);
  const atual = escolhida?.atual ? db.achar('contasContabeis', escolhida.atual) : undefined;
  function salvar() {
    if (!ent) return;
    db.atualizar(tipo, ent, { contaContabilId: c.id });
    toast('Conta vinculada com sucesso!', 'sucesso', `${c.codigo} ↔ ${ENTIDADES.find((x) => x.id === tipo)?.nome}: ${escolhida?.nome}`);
    onFechar();
  }
  return (
    <Modal aberto onFechar={onFechar} titulo="Vincular Conta Contábil" icone={<Link2 size={16} />} tamanho="md" rodape={<RodapeForm onCancelar={onFechar} onSalvar={salvar} salvarTexto="Vincular" desabilitado={!ent} />}>
      <div className="mb-3 rounded-md border border-gray-200 bg-gray-50 px-3 py-2 text-sm"><span className="font-mono font-semibold">{c.codigo}</span> — {c.nome} <BadgeClasse classe={c.classe} /></div>
      <div className="space-y-3">
        <Field label="Tipo de relacionamento" required>
          <div className="flex flex-wrap gap-1.5">
            {ENTIDADES.map((x) => (
              <button key={x.id} type="button" onClick={() => { setTipo(x.id); setEnt(''); }} className={cx('rounded-md border px-2.5 py-1.5 text-xs font-medium', tipo === x.id ? 'border-gelo bg-gelo text-fundo' : 'border-gray-300 bg-painel text-gray-700 hover:bg-gray-50')}>{x.nome}</button>
            ))}
          </div>
        </Field>
        <Field label={ENTIDADES.find((x) => x.id === tipo)?.nome || ''} required><Select value={ent} onChange={(e) => setEnt(e.target.value)} placeholder="Selecione">{opcoes.map((o) => <option key={o.id} value={o.id}>{o.nome}{o.atual ? ' (já vinculado)' : ''}</option>)}</Select></Field>
        {atual && <Aviso tipo="warn">Esta entidade já está vinculada à conta {atual.codigo} - {atual.nome}. Ao confirmar, o vínculo passa para {c.codigo}.</Aviso>}
        <p className="flex items-start gap-1.5 text-[11px] text-gray-500"><ArrowLeftRight size={12} className="mt-0.5 shrink-0" />Os próximos lançamentos automáticos dessa entidade passam a usar esta conta. Lançamentos já gerados não mudam.</p>
      </div>
    </Modal>
  );
}

// =====================================================================================
// Configuração do plano (classes, tipos, naturezas)
// =====================================================================================
type Grupo = 'classes' | 'tipos' | 'naturezas';
export function AbaConfiguracao() {
  const { pode } = useAuth();
  const cfg = useDB((s) => s.configPlano);
  const podeEditar = pode('contabilidade', 'editar');
  return (
    <Card title="Configuração do Plano de Contas" subtitle="Edite os campos Classe, Tipo e Natureza usados no plano de contas contábeis. As alterações passam a valer ao criar ou editar contas.">
      <h3 className="mb-2 mt-2 flex items-center gap-1.5 text-sm font-bold text-navy-900"><List size={15} />Classes</h3>
      <div className="mb-6 overflow-x-auto rounded-lg border border-gray-200">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-xs text-gray-600"><tr><th className="w-20 p-2 text-left">Código</th><th className="p-2 text-left">Nome</th><th className="w-24 p-2 text-left">Ordem</th><th className="p-2 text-left">Cor (badge)</th><th className="w-40 p-2" /></tr></thead>
          <tbody>{[...cfg.classes].sort((a, b) => a.ordem - b.ordem).map((o) => <LinhaConfig key={o.codigo} grupo="classes" o={o} podeEditar={podeEditar} />)}</tbody>
        </table>
      </div>
      {(['tipos', 'naturezas'] as Grupo[]).map((g) => (
        <div key={g}>
          <h3 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-navy-900">{g === 'tipos' ? <Tag size={14} /> : <ArrowLeftRight size={14} />}{g === 'tipos' ? 'Tipos' : 'Naturezas'}</h3>
          <div className="mb-6 overflow-x-auto rounded-lg border border-gray-200">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-xs text-gray-600"><tr><th className="p-2 text-left">Valor</th><th className="p-2 text-left">Nome</th><th className="w-24 p-2 text-left">Ordem</th><th className="w-24 p-2" /></tr></thead>
              <tbody>{[...cfg[g]].sort((a, b) => a.ordem - b.ordem).map((o) => <LinhaConfig key={o.codigo} grupo={g} o={o} podeEditar={podeEditar} />)}</tbody>
            </table>
          </div>
        </div>
      ))}
    </Card>
  );
}
function LinhaConfig({ grupo, o, podeEditar }: { grupo: Grupo; o: OpcaoPlano; podeEditar: boolean }) {
  const toast = useToast();
  const [v, setV] = useState({ ...o, ordem: String(o.ordem) });
  const mudou = v.codigo !== o.codigo || v.nome !== o.nome || +v.ordem !== o.ordem || (v.cor || '') !== (o.cor || '');
  function salvar() {
    const cfg = db.estado.configPlano;
    const codigo = v.codigo.trim();
    if (!codigo) { toast('Informe o valor', 'erro'); return; }
    if (codigo !== o.codigo && cfg[grupo].some((x) => x.codigo === codigo)) { toast('Valor já existe', 'erro', `Já há um item "${codigo}" em ${grupo}.`); return; }
    const campo = grupo === 'classes' ? 'classe' : grupo === 'tipos' ? 'tipo' : 'natureza';
    db.transacao(() => {
      db.definir('configPlano', { ...cfg, [grupo]: cfg[grupo].map((x) => (x.codigo === o.codigo ? { codigo, nome: v.nome.trim(), ordem: +v.ordem || 0, ...(grupo === 'classes' ? { cor: (v.cor || '').trim() } : {}) } : x)) });
      // Renomear um valor atualiza as contas que o usam
      if (codigo !== o.codigo) db.lista('contasContabeis').filter((c) => c[campo] === o.codigo).forEach((c) => db.atualizar('contasContabeis', c.id, { [campo]: codigo }));
    });
    toast('Configuração salva!');
  }
  const cel = 'p-2';
  return (
    <tr className="border-t border-gray-100">
      {grupo === 'classes' ? <td className={cx(cel, 'font-medium')}>{o.codigo}</td> : <td className={cel}><Input value={v.codigo} disabled={!podeEditar} onChange={(e) => setV({ ...v, codigo: e.target.value })} /></td>}
      <td className={cel}><Input value={v.nome} disabled={!podeEditar} onChange={(e) => setV({ ...v, nome: e.target.value })} /></td>
      <td className={cel}><Input type="number" className="text-center" value={v.ordem} disabled={!podeEditar} onChange={(e) => setV({ ...v, ordem: e.target.value })} /></td>
      {grupo === 'classes' && <td className={cel}><div className="flex items-center gap-2"><Input value={v.cor || ''} disabled={!podeEditar} onChange={(e) => setV({ ...v, cor: e.target.value })} /><span className={cx('whitespace-nowrap rounded px-1.5 py-0.5 text-[11px]', v.cor)}>{v.nome || o.codigo}</span></div></td>}
      <td className={cx(cel, 'text-right')}>{podeEditar && <Button size="sm" disabled={!mudou} onClick={salvar}>Salvar</Button>}</td>
    </tr>
  );
}
