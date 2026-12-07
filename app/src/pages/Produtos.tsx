import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download, Package, Plus, School, Trash2 } from 'lucide-react';
import { useAuth } from '../context/auth';
import { useToast } from '../context/toast';
import { db, useDB } from '../lib/db';
import { UNIDADES, type Produto } from '../lib/types';
import { contem, semAcento } from '../lib/format';
import { baixarModelo, exportarExcel, lerExcel } from '../lib/arquivos';
import { proximoCodigoProduto } from '../lib/estoque';
import { Acoes, Button, Card, Field, Input, Select } from '../components/ui';
import { DataTable } from '../components/DataTable';
import { Modal, RodapeForm, useConfirmar } from '../components/Modal';
import { FileDrop } from '../components/FileDrop';

const COLUNAS = ['NOME', 'DESCRIÇÃO', 'UNIDADE', 'AGRICULTURA FAMILIAR', 'INDICAÇÃO', 'RESTRIÇÃO'];
type Form = Omit<Produto, 'id' | 'escolaId' | 'codigo'> & { agric: '' | 'Sim' | 'Não' };
const vazio: Form = { nome: '', descricao: '', unidade: '', agricFamiliar: false, agric: '', indicacao: '', restricao: '' };

function unidadeValida(v: string) {
  const s = semAcento(String(v)).toUpperCase().trim();
  const u = UNIDADES.find(([c, n]) => c === s || semAcento(n).toUpperCase() === s || `${c} - ${semAcento(n).toUpperCase()}` === s);
  return u?.[0];
}

export default function Produtos() {
  const { escola, escolaId, doEscopo, pode } = useAuth();
  const toast = useToast();
  const confirmar = useConfirmar();
  const produtos = useDB((s) => s.produtos);
  const [params, setParams] = useSearchParams();
  const [busca, setBusca] = useState('');
  const [unidade, setUnidade] = useState('');
  const [agric, setAgric] = useState('');
  const [sel, setSel] = useState<string[]>([]);
  const [modal, setModal] = useState<{ id?: string } | null>(null);
  const [f, setF] = useState<Form>(vazio);
  const [erros, setErros] = useState<Record<string, string>>({});

  useEffect(() => { if (params.get('novo')) { abrir(); setParams({}, { replace: true }); } }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const lista = useMemo(() => doEscopo(produtos).filter((p) => contem(p.nome, busca) && (!unidade || p.unidade === unidade) && (!agric || String(p.agricFamiliar) === agric))
    .sort((a, b) => (b.criadoEm || '').localeCompare(a.criadoEm || '')), [produtos, busca, unidade, agric, doEscopo]);

  function abrir(p?: Produto) {
    setErros({});
    setF(p ? { ...p, agric: p.agricFamiliar ? 'Sim' : 'Não' } : vazio);
    setModal({ id: p?.id });
  }
  function salvar() {
    const e: Record<string, string> = {};
    if (!f.nome.trim()) e.nome = 'Informe o nome do produto';
    if (!f.descricao.trim()) e.descricao = 'Informe a descrição';
    if (!f.unidade) e.unidade = 'Selecione uma unidade';
    if (!f.agric) e.agric = 'Selecione um item na lista.';
    setErros(e);
    if (Object.keys(e).length) return;
    const dados = { nome: f.nome.trim(), descricao: f.descricao.trim(), unidade: f.unidade, agricFamiliar: f.agric === 'Sim', indicacao: f.indicacao, restricao: f.restricao };
    if (modal?.id) { db.atualizar('produtos', modal.id, dados); toast('Produto atualizado com sucesso!'); }
    else { db.inserir('produtos', { ...dados, escolaId, codigo: proximoCodigoProduto() }); toast('Produto cadastrado com sucesso!'); }
    setModal(null);
  }
  const emUso = (id: string) => db.lista('atas').some((a) => a.itens.some((i) => i.produtoId === id)) || db.lista('contratos').some((c) => c.itens.some((i) => i.produtoId === id));
  async function excluir(ids: string[]) {
    const bloqueados = ids.filter(emUso);
    const livres = ids.filter((id) => !bloqueados.includes(id));
    if (!livres.length) { toast('Produto vinculado a ATA ou contrato não pode ser excluído', 'erro'); return; }
    if (!(await confirmar({ titulo: 'Excluir produto', mensagem: `Deseja excluir ${livres.length === 1 ? 'este produto' : `${livres.length} produtos`}? Esta ação não pode ser desfeita.`, confirmar: 'Excluir' }))) return;
    db.transacao(() => livres.forEach((id) => db.remover('produtos', id)));
    setSel([]);
    toast(`${livres.length} produto(s) excluído(s)`, 'sucesso', bloqueados.length ? `${bloqueados.length} vinculado(s) a ATA/contrato foram mantidos` : undefined);
  }
  async function importar(arq: File) {
    try {
      const linhas = await lerExcel(arq);
      let ok = 0; const falhas: string[] = [];
      db.transacao(() => linhas.forEach((l, i) => {
        const nome = String(l.NOME || '').trim(), desc = String(l.DESCRICAO || '').trim(), un = unidadeValida(String(l.UNIDADE || ''));
        if (!nome || !desc || !un) { falhas.push(`Linha ${i + 2}: ${!nome ? 'nome' : !desc ? 'descrição' : 'unidade'} inválido(a)`); return; }
        const af = semAcento(String(l.AGRICULTURAFAMILIAR || '')).toLowerCase();
        db.inserir('produtos', { escolaId, codigo: proximoCodigoProduto(), nome, descricao: desc, unidade: un, agricFamiliar: af === 'sim' || af === 's' || af === 'true',
          indicacao: String(l.INDICACAO || ''), restricao: String(l.RESTRICAO || '') });
        ok++;
      }));
      toast(`${ok} produto(s) importado(s)`, ok ? 'sucesso' : 'erro', falhas.length ? `${falhas.length} linha(s) ignorada(s): ${falhas.slice(0, 3).join('; ')}` : undefined);
    } catch {
      toast('Não foi possível ler o arquivo Excel', 'erro');
    }
  }
  const exportar = () => exportarExcel('produtos', [{ nome: 'Produtos', linhas: lista.map((p) => ({
    NOME: p.nome, 'DESCRIÇÃO': p.descricao, UNIDADE: p.unidade, 'AGRICULTURA FAMILIAR': p.agricFamiliar ? 'Sim' : 'Não', 'INDICAÇÃO': p.indicacao, 'RESTRIÇÃO': p.restricao })) }]);

  return (
    <div className="space-y-5 pt-2">
      {pode('produtos', 'cadastrar') && (
        <>
          <div className="flex flex-col items-end gap-1 text-right">
            <Button variant="success" className="min-w-[240px]" icon={<Download size={15} />} onClick={() => baixarModelo('modelo_produtos.xlsx', COLUNAS, { NOME: 'Arroz Tipo 1', 'DESCRIÇÃO': 'Arroz branco tipo 1 - 5kg', UNIDADE: 'PCT', 'AGRICULTURA FAMILIAR': 'Não' })}>Baixar Modelo Excel</Button>
            <p className="text-[11px] text-gray-600"><b>Colunas:</b> {COLUNAS.join(', ')}</p>
            <p className="text-[11px] text-gray-600"><b>Como importar:</b> Preencha o modelo, salve e faça o upload abaixo.</p>
            <p className="text-[11px] text-gray-600">Campos obrigatórios: nome, descrição, unidade.</p>
          </div>
          <Card><FileDrop aceitar=".xlsx,.xls" onArquivo={importar} texto={<>Arraste e solte o arquivo Excel <b>(.xlsx ou .xls)</b> aqui ou</>} /></Card>
        </>
      )}
      <Card title="Lista de Produtos" subtitle="Gerencie seus produtos importados"
        actions={<>
          <Input className="w-44" placeholder="Buscar por nome..." value={busca} onChange={(e) => setBusca(e.target.value)} />
          <Select className="w-40" value={unidade} onChange={(e) => setUnidade(e.target.value)} placeholder="Todas as unidades">{UNIDADES.map(([c, n]) => <option key={c} value={c}>{c} - {n}</option>)}</Select>
          <Select className="w-36" value={agric} onChange={(e) => setAgric(e.target.value)} placeholder="Agric. Familiar"><option value="true">Sim</option><option value="false">Não</option></Select>
          {sel.length > 0 && pode('produtos', 'excluir') && <Button variant="danger" icon={<Trash2 size={14} />} onClick={() => excluir(sel)}>Excluir ({sel.length})</Button>}
          <Button variant="success" icon={<Download size={15} />} onClick={exportar}>Exportar</Button>
          {pode('produtos', 'cadastrar') && <Button icon={<Plus size={15} />} onClick={() => abrir()}>Cadastrar Produtos</Button>}
        </>}>
        <DataTable dados={lista} selecionavel={pode('produtos', 'excluir')} selecionados={sel} onSelecionar={setSel} cabecalhoMaiusculo vazio="Nenhum produto cadastrado"
          colunas={[
            { chave: 'nome', titulo: 'Nome', alinhar: 'center', ordenavel: true },
            { chave: 'descricao', titulo: 'Descrição', alinhar: 'center' },
            { chave: 'unidade', titulo: 'Unidade', alinhar: 'center', ordenavel: true },
            { chave: 'agric', titulo: 'Agricultura Familiar', alinhar: 'center', render: (p) => (p.agricFamiliar ? 'Sim' : 'Não') },
            { chave: 'indicacao', titulo: 'Indicação', alinhar: 'center', render: (p) => p.indicacao || '-' },
            { chave: 'restricao', titulo: 'Restrição', alinhar: 'center', render: (p) => p.restricao || '-' },
            { chave: 'acoes', titulo: 'Ações', alinhar: 'center', render: (p) => <Acoes onEditar={pode('produtos', 'editar') ? () => abrir(p) : undefined} onExcluir={pode('produtos', 'excluir') ? () => excluir([p.id]) : undefined} /> },
          ]} />
      </Card>

      <Modal aberto={!!modal} onFechar={() => setModal(null)} titulo={modal?.id ? 'Editar Produto' : 'Cadastrar Produto'} icone={<Package size={16} />}
        rodape={<RodapeForm onCancelar={() => setModal(null)} onSalvar={salvar} salvarTexto={modal?.id ? 'Salvar' : 'Cadastrar'} />}>
        <div className="mb-4 flex items-center gap-2 rounded-md bg-gray-50 px-3 py-2">
          <School size={16} className="text-gray-500" />
          <div><p className="text-[11px] text-gray-500">Escola Vinculada</p><p className="text-xs font-semibold text-gray-800">{escola?.nome || 'Carregando...'}</p></div>
        </div>
        <h3 className="mb-2 text-sm font-bold text-navy-900">Informações Básicas</h3>
        <div className="mb-4 grid gap-3 sm:grid-cols-2">
          <Field label="Nome" required error={erros.nome}><Input value={f.nome} placeholder="Nome do produto" onChange={(e) => setF({ ...f, nome: e.target.value })} /></Field>
          <Field label="Descrição" required error={erros.descricao}><Input value={f.descricao} placeholder="Descrição detalhada do produto" onChange={(e) => setF({ ...f, descricao: e.target.value })} /></Field>
        </div>
        <h3 className="mb-2 text-sm font-bold text-navy-900">Especificações</h3>
        <div className="mb-4 grid gap-3 sm:grid-cols-2">
          <Field label="Unidade" required error={erros.unidade}>
            <Select value={f.unidade} onChange={(e) => setF({ ...f, unidade: e.target.value })} placeholder="Selecione uma unidade">{UNIDADES.map(([c, n]) => <option key={c} value={c}>{c} - {n}</option>)}</Select>
          </Field>
          <Field label="Agricultura Familiar" required error={erros.agric}>
            <Select value={f.agric} onChange={(e) => setF({ ...f, agric: e.target.value as Form['agric'] })} placeholder="Selecione"><option>Sim</option><option>Não</option></Select>
          </Field>
        </div>
        <h3 className="mb-2 text-sm font-bold text-navy-900">Informações Adicionais</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Indicação"><Input value={f.indicacao} placeholder="Indicação de uso do produto" onChange={(e) => setF({ ...f, indicacao: e.target.value })} /></Field>
          <Field label="Restrição"><Input value={f.restricao} placeholder="Restrições de uso do produto" onChange={(e) => setF({ ...f, restricao: e.target.value })} /></Field>
        </div>
      </Modal>
    </div>
  );
}
