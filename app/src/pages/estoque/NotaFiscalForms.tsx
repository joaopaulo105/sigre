// Formulários de entrada: "Lançar Nota Fiscal" (manual) e "Importar XML NF-e".
import { useMemo, useState, type ReactNode } from 'react';
import { FileText, Plus, Search, Trash2, Upload } from 'lucide-react';
import { useAuth } from '../../context/auth';
import { useToast } from '../../context/toast';
import { db, useDB } from '../../lib/db';
import { brl, digitos, hoje, lerArquivoTexto, round2, soma, uid } from '../../lib/format';
import { fornecedorDaNFe, lancarNotaFiscal, lerXmlNFe, motivoItemFora, permiteNFSemContrato, salvarVinculosItens, sugerirItemContrato, type NFeLida } from '../../lib/estoque';
import { contratoIncompleto, contratosParaNota } from '../../lib/planejamento';
import { UNIDADES, type Contrato, type ItemNF } from '../../lib/types';
import { Aviso, Badge, Button, Checkbox, Field, Input, Select, Textarea } from '../../components/ui';
import { InputMoeda } from '../../components/InputMoeda';
import { Modal, RodapeForm } from '../../components/Modal';
import { FileDrop } from '../../components/FileDrop';

function useOpcoes() {
  const { escolaId } = useAuth();
  const contratos = useDB((s) => s.contratos);
  const tiposDespesa = useDB((s) => s.tiposDespesa);
  const tiposAplicacao = useDB((s) => s.tiposAplicacao);
  useDB((s) => s.escolas);
  return {
    contratos: contratosParaNota(contratos, escolaId), incompletos: contratos.filter((c) => c.escolaId === escolaId && contratoIncompleto(c)),
    livre: permiteNFSemContrato(escolaId),
    tiposDespesa: tiposDespesa.filter((t) => t.ativo), tiposAplicacao: tiposAplicacao.filter((t) => t.ativo),
  };
}
/** "Contrato 015/2026 • ATA005 • Cooperativa Agro do Norte • vigente até 31/03/2027" */
function descricaoContrato(c: Contrato) {
  const forns = [...new Set(c.itens.map((i) => db.achar('fornecedores', i.fornecedorId)?.razaoSocial).filter(Boolean))];
  const forn = forns.length > 1 ? `${forns[0]} e mais ${forns.length - 1}` : forns[0];
  return [`Contrato ${c.numero}`, db.achar('atas', c.ataId)?.nome, forn, `vigente até ${c.fimVigencia.split('-').reverse().join('/')}`].filter(Boolean).join(' • ');
}
function CamposFinanceiros({ v, set, erros, depoisDoContrato }: { v: { contratoId: string; tipoDespesaId: string; tipoAplicacaoId: string }; set: (k: 'contratoId' | 'tipoDespesaId' | 'tipoAplicacaoId', val: string) => void; erros: Record<string, string>; depoisDoContrato?: ReactNode }) {
  const o = useOpcoes();
  return (
    <>
      <Field label="Vincular Contrato Vigente" required={!o.livre} error={erros.contratoId}
        hint={o.livre ? 'Opcional: esta escola permite nota fiscal sem contrato' : 'Selecione um contrato vigente para vincular esta nota fiscal (obrigatório)'}>
        <Select value={v.contratoId} onChange={(e) => set('contratoId', e.target.value)} placeholder={o.contratos.length ? `Selecione um contrato${o.livre ? '' : ' *'}` : 'Nenhum contrato vigente e completo'}>
          {o.contratos.map((c) => <option key={c.id} value={c.id}>{descricaoContrato(c)}</option>)}
        </Select>
      </Field>
      {o.incompletos.length > 0 && (
        <Aviso tipo="warn">
          {o.incompletos.length === 1 ? 'Há 1 contrato que ainda não aparece' : `Há ${o.incompletos.length} contratos que ainda não aparecem`} aqui porque falta completar: {o.incompletos.map((c) => db.achar('atas', c.ataId)?.nome || c.numero || 'sem ATA').join(', ')}. Complete em Contratos.
        </Aviso>
      )}
      {depoisDoContrato}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Tipo de Despesa" required error={erros.tipoDespesaId} hint="Categoria da despesa (obrigatório)">
          <Select value={v.tipoDespesaId} onChange={(e) => set('tipoDespesaId', e.target.value)} placeholder="Selecione o tipo de despesa *">{o.tiposDespesa.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}</Select>
        </Field>
        <Field label="Tipo de Aplicação" required error={erros.tipoAplicacaoId} hint="Origem do recurso (obrigatório)">
          <Select value={v.tipoAplicacaoId} onChange={(e) => set('tipoAplicacaoId', e.target.value)} placeholder="Selecione o tipo de aplicação *">{o.tiposAplicacao.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}</Select>
        </Field>
      </div>
    </>
  );
}

const novoItem = (): ItemNF => ({ id: uid(), produtoId: '', codigo: '', nome: '', unidade: 'UN', quantidade: 1, valorUnitario: 0 });

export function LancarNotaModal({ aberto, onFechar }: { aberto: boolean; onFechar: () => void }) {
  const { escolaId, doEscopo } = useAuth();
  const toast = useToast();
  const fornecedores = useDB((s) => s.fornecedores);
  const produtos = useDB((s) => s.produtos);
  const contratos = useDB((s) => s.contratos);
  const inicial = { fornecedorId: '', numero: '', dataEmissao: '', dataLancamento: '', valorTotal: '', valorProdutos: '', programacao: '', contratoId: '', tipoDespesaId: '', tipoAplicacaoId: '', observacoes: '' };
  const [v, setV] = useState(inicial);
  const [itens, setItens] = useState<ItemNF[]>([novoItem()]);
  const [erros, setErros] = useState<Record<string, string>>({});
  const set = (k: keyof typeof inicial, val: string) => setV((x) => ({ ...x, [k]: val }));
  const forns = doEscopo(fornecedores);
  const prods = doEscopo(produtos);
  const forn = forns.find((f) => f.id === v.fornecedorId);
  const somaItens = soma(itens, (i) => i.quantidade * i.valorUnitario);
  const fechar = () => { setV(inicial); setItens([novoItem()]); setErros({}); onFechar(); };
  const altItem = (id: string, patch: Partial<ItemNF>) => setItens((l) => l.map((i) => (i.id === id ? { ...i, ...patch } : i)));
  const usarContrato = () => {
    const c = contratos.find((x) => x.id === v.contratoId);
    if (!c) return;
    const its = c.itens.filter((i) => !v.fornecedorId || i.fornecedorId === v.fornecedorId);
    if (!its.length) { toast('O contrato não tem itens deste fornecedor', 'info'); return; }
    setItens(its.map((i) => ({ id: uid(), produtoId: i.produtoId, codigo: prods.find((p) => p.id === i.produtoId)?.codigo || '', nome: i.nome, unidade: i.unidade, quantidade: i.quantidade, valorUnitario: i.valorUnitario })));
    const tot = round2(soma(its, (i) => i.quantidade * i.valorUnitario));
    setV((x) => ({ ...x, valorTotal: String(tot), valorProdutos: String(tot) }));
  };
  function salvar() {
    const e: Record<string, string> = {};
    if (!v.fornecedorId) e.fornecedorId = 'Selecione o fornecedor';
    if (!v.numero.trim()) e.numero = 'Informe o número da nota';
    if (!v.dataEmissao) e.dataEmissao = 'Informe a data de emissão';
    if (!(+v.valorTotal > 0)) e.valorTotal = 'Informe o valor total';
    if (!(+v.valorProdutos > 0)) e.valorProdutos = 'Informe o valor dos produtos';
    if (!itens.some((i) => i.produtoId && i.quantidade > 0)) e.itens = 'Adicione ao menos um item com produto e quantidade';
    if (!v.programacao) e.programacao = 'Informe a data da programação financeira';
    if (!permiteNFSemContrato(escolaId)) {
      const c = contratos.find((x) => x.id === v.contratoId);
      if (!c) e.contratoId = 'Selecione um contrato vigente';
      else {
        const fora = itens.filter((i) => i.produtoId && i.quantidade > 0).map((i) => ({ i, motivo: motivoItemFora(c, i.produtoId) })).filter((x) => x.motivo);
        if (fora.length) e.itens = `Item não permitido: ${fora.map((x) => `${prods.find((p) => p.id === x.i.produtoId)?.nome} (${x.motivo})`).join(', ')}`;
      }
    }
    if (!v.tipoDespesaId) e.tipoDespesaId = 'Selecione o tipo de despesa';
    if (!v.tipoAplicacaoId) e.tipoAplicacaoId = 'Selecione o tipo de aplicação';
    if (db.lista('notasFiscais').some((n) => n.fornecedorId === v.fornecedorId && n.numero === v.numero.trim())) e.numero = 'Esta nota já foi lançada para este fornecedor';
    setErros(e);
    if (Object.keys(e).length) { toast('Verifique os campos obrigatórios', 'erro'); return; }
    lancarNotaFiscal({
      escolaId, fornecedorId: v.fornecedorId, numero: v.numero.trim(), dataEmissao: v.dataEmissao, dataLancamento: v.dataLancamento || hoje(),
      valorTotal: +v.valorTotal, valorProdutos: +v.valorProdutos, itens: itens.filter((i) => i.produtoId && i.quantidade > 0).map((i) => ({ ...i, nome: prods.find((p) => p.id === i.produtoId)?.nome || i.nome })),
      programacaoFinanceira: v.programacao, contratoId: v.contratoId || undefined, tipoDespesaId: v.tipoDespesaId, tipoAplicacaoId: v.tipoAplicacaoId, observacoes: v.observacoes, origem: 'Manual',
    }, { criarConta: true });
    toast('Nota fiscal cadastrada com sucesso!', 'sucesso', 'Itens adicionados ao estoque e conta a pagar criada');
    fechar();
  }
  return (
    <Modal aberto={aberto} onFechar={fechar} titulo="Cadastrar Nota Fiscal de Entrada" icone={<FileText size={16} />} tamanho="lg"
      rodape={<RodapeForm onCancelar={fechar} onSalvar={salvar} salvarTexto="Cadastrar" />}>
      <h3 className="mb-2 text-sm font-bold text-navy-900">Fornecedor</h3>
      <div className="mb-4 grid gap-3 sm:grid-cols-[2fr_1fr]">
        <Field label="Fornecedor" required error={erros.fornecedorId}>
          <Select value={v.fornecedorId} onChange={(e) => set('fornecedorId', e.target.value)} placeholder="Selecione o fornecedor">{forns.map((f) => <option key={f.id} value={f.id}>{f.razaoSocial} - {f.cnpj}</option>)}</Select>
        </Field>
        <Field label="CNPJ"><Input value={forn?.cnpj || ''} disabled placeholder="-" /></Field>
      </div>
      <h3 className="mb-2 text-sm font-bold text-navy-900">Dados da Nota</h3>
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Field label="Número" required error={erros.numero}><Input value={v.numero} onChange={(e) => set('numero', e.target.value)} placeholder="Nº da nota" /></Field>
        <Field label="Data de Emissão" required error={erros.dataEmissao}><Input type="date" value={v.dataEmissao} onChange={(e) => set('dataEmissao', e.target.value)} /></Field>
        <Field label="Data do Lançamento" hint="Data em que a nota fiscal foi lançada (opcional - padrão: data atual)"><Input type="date" value={v.dataLancamento} onChange={(e) => set('dataLancamento', e.target.value)} /></Field>
      </div>
      <h3 className="mb-2 text-sm font-bold text-navy-900">Totais da Nota</h3>
      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <Field label="Valor Total" required error={erros.valorTotal}><InputMoeda value={v.valorTotal} onValor={(x) => set('valorTotal', x)} /></Field>
        <Field label="Valor dos Produtos" required error={erros.valorProdutos}><InputMoeda value={v.valorProdutos} onValor={(x) => set('valorProdutos', x)} /></Field>
      </div>
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-sm font-bold text-navy-900">Itens da Nota</h3>
        <div className="flex gap-2">
          {v.contratoId && <Button size="sm" variant="outline" onClick={usarContrato}>Usar itens do contrato</Button>}
          <Button size="sm" icon={<Plus size={13} />} onClick={() => setItens([...itens, novoItem()])}>Adicionar Item</Button>
        </div>
      </div>
      <div className="mb-1 overflow-x-auto rounded-md border border-gray-200">
        <table className="w-full text-xs">
          <thead className="bg-gray-50 text-gray-600"><tr><th className="p-2 text-left">Nome</th><th className="p-2 text-left">Unidade</th><th className="p-2 text-left">Quantidade</th><th className="p-2 text-left">Valor Unitário</th><th className="p-2 text-left">Valor Total</th><th className="p-2">Ações</th></tr></thead>
          <tbody>
            {itens.map((i) => (
              <tr key={i.id} className="border-t border-gray-100">
                <td className="p-1.5"><Select className="min-w-[180px]" value={i.produtoId} onChange={(e) => { const p = prods.find((x) => x.id === e.target.value); altItem(i.id, { produtoId: e.target.value, nome: p?.nome || '', codigo: p?.codigo || '', unidade: p?.unidade || i.unidade }); }} placeholder="Selecione o produto">{prods.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</Select></td>
                <td className="p-1.5"><Select className="min-w-[90px]" value={i.unidade} onChange={(e) => altItem(i.id, { unidade: e.target.value })}>{UNIDADES.map(([c]) => <option key={c}>{c}</option>)}</Select></td>
                <td className="p-1.5"><Input className="min-w-[80px]" type="number" min="0" step="0.01" value={i.quantidade} onChange={(e) => altItem(i.id, { quantidade: +e.target.value })} /></td>
                <td className="p-1.5"><InputMoeda zeroVazio className="min-w-[100px]" value={i.valorUnitario} onValor={(x) => altItem(i.id, { valorUnitario: +x })} /></td>
                <td className="p-1.5"><Input className="min-w-[100px]" value={brl(i.quantidade * i.valorUnitario)} disabled /></td>
                <td className="p-1.5 text-center"><button type="button" aria-label="Remover item" onClick={() => setItens(itens.length > 1 ? itens.filter((x) => x.id !== i.id) : [novoItem()])} className="text-danger hover:text-danger-dark"><Trash2 size={14} /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mb-4 flex justify-between text-[11px]">
        <span className="text-danger">{erros.itens}</span>
        <span className={somaItens && +v.valorProdutos && Math.abs(somaItens - +v.valorProdutos) > 0.009 ? 'font-semibold text-orange-600' : 'text-gray-500'}>
          Soma dos itens: {brl(somaItens)}{somaItens && +v.valorProdutos && Math.abs(somaItens - +v.valorProdutos) > 0.009 ? ' • difere do valor dos produtos' : ''}
        </span>
      </div>
      <h3 className="mb-2 text-sm font-bold text-navy-900">Informações Adicionais</h3>
      <div className="space-y-3">
        <Field label="Programação Financeira" required error={erros.programacao} hint="Data de vencimento da conta a pagar que será criada">
          <Input type="date" value={v.programacao} onChange={(e) => set('programacao', e.target.value)} />
        </Field>
        <CamposFinanceiros v={v} set={set} erros={erros} />
        <Field label="Observações"><Textarea value={v.observacoes} onChange={(e) => set('observacoes', e.target.value)} placeholder="Observações adicionais da nota (ex: infCpl do XML)" /></Field>
      </div>
    </Modal>
  );
}

export function ImportarXmlModal({ aberto, onFechar }: { aberto: boolean; onFechar: () => void }) {
  const { escola, escolaId } = useAuth();
  const toast = useToast();
  const notas = useDB((s) => s.notasFiscais);
  const [nfe, setNfe] = useState<NFeLida | null>(null);
  const [arquivo, setArquivo] = useState('');
  const [busca, setBusca] = useState('');
  const [resultadoBusca, setResultadoBusca] = useState<string | null>(null);
  const [criarConta, setCriarConta] = useState(true);
  const [v, setV] = useState({ programacao: '', contratoId: '', tipoDespesaId: '', tipoAplicacaoId: '' });
  const [erros, setErros] = useState<Record<string, string>>({});
  const fechar = () => { setNfe(null); setEscolhas({}); setArquivo(''); setBusca(''); setResultadoBusca(null); setErros({}); setV({ programacao: '', contratoId: '', tipoDespesaId: '', tipoAplicacaoId: '' }); onFechar(); };
  const contratos = useDB((s) => s.contratos);
  useDB((s) => s.vinculosItemNF);
  const livre = permiteNFSemContrato(escolaId);
  const contrato = contratos.find((c) => c.id === v.contratoId);
  /** Produto do contrato ligado a cada item da nota: o que o usuário escolheu ou a sugestão do sistema */
  const [escolhas, setEscolhas] = useState<Record<number, string>>({});
  const ligacoes = useMemo(() => (nfe?.itens || []).map((i, k) => {
    if (!contrato) return { produtoId: '', sugerido: false };
    if (k in escolhas) return { produtoId: escolhas[k], sugerido: false };
    const s = sugerirItemContrato(escolaId, nfe!.emitente.cnpj, i, contrato.itens);
    return { produtoId: s?.produtoId || '', sugerido: !!s?.produtoId };
  }), [nfe, contrato, escolhas, escolaId]);
  const fornecedorDaNota = nfe ? db.lista('fornecedores').find((f) => f.escolaId === escolaId && digitos(f.cnpj) === digitos(nfe.emitente.cnpj)) : undefined;
  const outroFornecedor = !!contrato && !!nfe && !contrato.itens.some((i) => i.fornecedorId === fornecedorDaNota?.id);
  const duplicada = useMemo(() => nfe && notas.find((n) => (nfe.chave && n.chave === nfe.chave)), [nfe, notas]);
  async function ler(f: File) {
    try {
      const lida = lerXmlNFe(await lerArquivoTexto(f));
      setNfe(lida); setEscolhas({}); setArquivo(f.name); setErros({});
      // Se só um contrato vigente é deste fornecedor, já vem selecionado
      const forn = db.lista('fornecedores').find((x) => x.escolaId === escolaId && digitos(x.cnpj) === digitos(lida.emitente.cnpj));
      const doForn = forn ? contratosParaNota(db.lista('contratos'), escolaId).filter((c) => c.itens.some((i) => i.fornecedorId === forn.id)) : [];
      setV((x) => ({ ...x, contratoId: doForn.length === 1 ? doForn[0].id : '' }));
    } catch (e) {
      toast((e as Error).message || 'Não foi possível ler o XML', 'erro');
    }
  }
  function buscarDanfe() {
    const t = digitos(busca);
    if (!t) return;
    const n = notas.find((x) => digitos(x.chave || '') === t || x.numero === busca.trim());
    setResultadoBusca(n ? `DANFE encontrada: NF ${n.numero} lançada em ${n.dataLancamento.split('-').reverse().join('/')} (${brl(n.valorTotal)})` : 'Nenhuma DANFE encontrada com esse número ou chave.');
  }
  function importar() {
    const e: Record<string, string> = {};
    if (!nfe) e.arquivo = 'Selecione o arquivo XML';
    if (criarConta && !v.programacao) e.programacao = 'Informe a data de programação financeira';
    if (!livre) {
      if (!contrato) e.contratoId = 'Selecione um contrato vigente';
      else if (nfe) {
        const fora = nfe.itens.filter((_, k) => motivoItemFora(contrato, ligacoes[k].produtoId));
        if (fora.length) e.itens = `A importação não é permitida com itens fora da ATA e do contrato: ${fora.map((i) => i.nome).join(', ')}.`;
      }
    }
    if (!v.tipoDespesaId) e.tipoDespesaId = 'Selecione o tipo de despesa';
    if (!v.tipoAplicacaoId) e.tipoAplicacaoId = 'Selecione o tipo de aplicação';
    setErros(e);
    if (Object.keys(e).length || !nfe) return;
    if (duplicada) { toast('Esta NF-e já foi importada', 'erro'); return; }
    db.transacao(() => {
      const fornecedorId = fornecedorDaNFe(escolaId, nfe.emitente);
      lancarNotaFiscal({
        escolaId, fornecedorId, numero: nfe.numero, serie: nfe.serie, chave: nfe.chave, dataEmissao: nfe.dataEmissao, dataLancamento: hoje(),
        valorTotal: nfe.valorTotal, valorProdutos: nfe.valorProdutos,
        itens: nfe.itens.map((i, k) => ({ id: uid(), produtoId: ligacoes[k].produtoId || undefined, codigo: i.codigo, nome: i.nome, unidade: i.unidade, quantidade: i.quantidade, valorUnitario: i.valorUnitario })),
        programacaoFinanceira: criarConta ? v.programacao : undefined, contratoId: v.contratoId || undefined, tipoDespesaId: v.tipoDespesaId, tipoAplicacaoId: v.tipoAplicacaoId,
        observacoes: nfe.infCpl, origem: 'XML',
      }, { criarConta });
      salvarVinculosItens(escolaId, nfe.emitente.cnpj, nfe.itens.map((i, k) => ({ codigo: i.codigo, nome: i.nome, produtoId: ligacoes[k].produtoId })));
    });
    toast('XML importado com sucesso!', 'sucesso', `NF ${nfe.numero} • ${nfe.itens.length} item(ns) no estoque`);
    fechar();
  }
  return (
    <Modal aberto={aberto} onFechar={fechar} titulo="Importar XML de Nota Fiscal" icone={<Upload size={16} />} tamanho="lg"
      rodape={<RodapeForm onCancelar={fechar} onSalvar={importar} salvarTexto="Importar XML" />}>
      <div className="space-y-4">
        <Field label="Escola"><Input value={escola?.nome || ''} disabled /></Field>
        <Field label="Buscar DANFE Existente" hint="Digite o número ou a chave de acesso para verificar se a nota já foi lançada">
          <div className="flex gap-2"><Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Número ou chave de acesso (44 dígitos)" /><Button variant="outline" icon={<Search size={14} />} onClick={buscarDanfe}>Buscar</Button></div>
        </Field>
        {resultadoBusca && <Aviso tipo={resultadoBusca.startsWith('DANFE') ? 'warn' : 'info'}>{resultadoBusca}</Aviso>}
        <Field label="Arquivo XML" required error={erros.arquivo}>
          <FileDrop aceitar=".xml,text/xml" onArquivo={ler} compacto texto={arquivo ? <b>{arquivo}</b> : 'Arraste o arquivo XML ou clique para selecionar'} subtexto={<a href="./exemplos/nfe-exemplo.xml" download className="text-blue-600 hover:underline">Baixar XML de exemplo</a>} />
        </Field>
        {nfe && (
          <div className="rounded-md border border-gray-200 bg-gray-50 p-3 text-xs">
            {duplicada && <Aviso tipo="erro" className="mb-2">Esta NF-e já foi importada em {duplicada.dataLancamento.split('-').reverse().join('/')}.</Aviso>}
            <div className="grid gap-1 sm:grid-cols-2">
              <p><b>Emitente:</b> {nfe.emitente.nome} ({nfe.emitente.cnpj})</p><p><b>NF:</b> {nfe.numero} • Série {nfe.serie || '-'}</p>
              <p><b>Emissão:</b> {nfe.dataEmissao.split('-').reverse().join('/')}</p><p><b>Valor total:</b> {brl(nfe.valorTotal)}</p>
            </div>
            <table className="mt-2 w-full"><thead className="text-gray-500"><tr><th className="text-left">Código</th><th className="text-left">Descrição</th><th>Un</th><th className="text-right">Qtd</th><th className="text-right">Valor Unit.</th><th className="text-right">Total</th></tr></thead>
              <tbody>{nfe.itens.map((i, k) => <tr key={k} className="border-t border-gray-200"><td>{i.codigo}</td><td>{i.nome}</td><td className="text-center">{i.unidade}</td><td className="text-right">{i.quantidade}</td><td className="text-right">{brl(i.valorUnitario)}</td><td className="text-right">{brl(i.quantidade * i.valorUnitario)}</td></tr>)}</tbody></table>
          </div>
        )}
        <div className="rounded-md border border-gray-200 p-3">
          <Checkbox label="Criar conta a pagar automaticamente" hint="Quando marcado, uma conta a pagar será criada automaticamente" checked={criarConta} onChange={setCriarConta} />
          {criarConta && (
            <Field className="mt-3" label="Data de Programação Financeira" required error={erros.programacao} hint="Data de vencimento da conta a pagar que será criada">
              <Input type="date" value={v.programacao} onChange={(e) => setV({ ...v, programacao: e.target.value })} />
            </Field>
          )}
        </div>
        <CamposFinanceiros v={v} erros={erros} set={(k, val) => { if (k === 'contratoId') setEscolhas({}); setV({ ...v, [k]: val }); }} depoisDoContrato={nfe && contrato && (
          <div className="rounded-md border border-gray-200 p-3" data-ajuda="ligar-itens">
            <p className="text-sm font-semibold text-texto">Itens da nota x contrato</p>
            <p className="mb-2 text-[11px] text-texto-3">Confira a que produto do contrato corresponde cada item da nota. {livre ? 'Itens sem ligação entram como produto novo.' : 'Itens fora da ATA e do contrato impedem a importação.'}</p>
            {outroFornecedor && <Aviso tipo="warn" className="mb-2">O emitente da nota não é fornecedor de nenhum item deste contrato. Confira se o contrato está certo.</Aviso>}
            <div className="space-y-2">
              {nfe.itens.map((i, k) => {
                const { produtoId, sugerido } = ligacoes[k];
                const motivo = motivoItemFora(contrato, produtoId);
                return (
                  <div key={k} className="grid items-center gap-2 sm:grid-cols-[1fr_1fr_110px]">
                    <span className="text-xs text-texto">{i.nome} <span className="text-texto-3">({i.quantidade} {i.unidade})</span></span>
                    <Select aria-label={`Produto do contrato para ${i.nome}`} className="w-full py-1.5 text-xs" value={produtoId} onChange={(e) => setEscolhas({ ...escolhas, [k]: e.target.value })} placeholder="Não está no contrato">
                      {contrato.itens.filter((x) => x.produtoId).map((x) => <option key={x.id} value={x.produtoId}>{x.nome} ({x.unidade})</option>)}
                    </Select>
                    <span>{motivo ? <Badge tone={livre ? 'yellow' : 'red'}>{produtoId ? 'Fora da ATA' : 'Sem ligação'}</Badge> : <Badge tone="green">{sugerido ? 'Sugerido' : 'Ligado'}</Badge>}</span>
                  </div>
                );
              })}
            </div>
            {erros.itens && <p className="mt-2 text-[11px] text-danger">{erros.itens}</p>}
          </div>
        )} />
      </div>
    </Modal>
  );
}
