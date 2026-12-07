import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Eye, Receipt, Search, Upload } from 'lucide-react';
import { useAuth } from '../../context/auth';
import { useToast } from '../../context/toast';
import { useDB } from '../../lib/db';
import { useAba } from '../../lib/hooks';
import { brl, contem, dataBR, num, soma } from '../../lib/format';
import { excluirNotaFiscal } from '../../lib/estoque';
import { statusConta } from '../../lib/financeiro';
import type { NotaFiscal } from '../../lib/types';
import { Acoes, Badge, Button, Card, Input, Tabs, tomStatus } from '../../components/ui';
import { DataTable } from '../../components/DataTable';
import { BlocoDetalhes, Detalhe, Modal, useConfirmar } from '../../components/Modal';
import { BarraPagina } from '../../components/Layout';
import { ImportarXmlModal, LancarNotaModal } from './NotaFiscalForms';
import { AbaHistorico, AbaMovimentacoes } from './Movimentacoes';

type Aba = 'entradas' | 'movimentacoes' | 'historico';

export default function Estoque() {
  const [aba, setAba] = useAba<Aba>('entradas');
  const { pode, podeSub } = useAuth();
  const [params, setParams] = useSearchParams();
  const [modal, setModal] = useState<'nf' | 'xml' | null>(null);
  useEffect(() => { if (params.get('xml')) { setModal('xml'); setParams({ aba }, { replace: true }); } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="pt-1">
      <BarraPagina
        esquerda={<Tabs<Aba> ativa={aba} onChange={setAba} abas={[{ id: 'entradas', label: 'Entradas' }, { id: 'movimentacoes', label: 'Movimentações' }, { id: 'historico', label: 'Histórico' }]} />}
        direita={pode('estoque', 'cadastrar') && <>
          {podeSub('estoque', 'lancarNF') && <Button icon={<Receipt size={15} />} onClick={() => setModal('nf')}>Lançar Nota Fiscal</Button>}
          {podeSub('estoque', 'importarXML') && <Button variant="outline" icon={<Upload size={15} />} onClick={() => setModal('xml')}>Importar XML NF-e</Button>}
        </>} />
      {aba === 'entradas' && <AbaEntradas />}
      {aba === 'movimentacoes' && <AbaMovimentacoes />}
      {aba === 'historico' && <AbaHistorico />}
      <LancarNotaModal aberto={modal === 'nf'} onFechar={() => setModal(null)} />
      <ImportarXmlModal aberto={modal === 'xml'} onFechar={() => setModal(null)} />
    </div>
  );
}

function AbaEntradas() {
  const { doEscopo, pode, usuario } = useAuth();
  const toast = useToast();
  const confirmar = useConfirmar();
  const notas = useDB((s) => s.notasFiscais);
  const fornecedores = useDB((s) => s.fornecedores);
  const contas = useDB((s) => s.contasPagar);
  const contratos = useDB((s) => s.contratos);
  const tiposDespesa = useDB((s) => s.tiposDespesa);
  const tiposAplicacao = useDB((s) => s.tiposAplicacao);
  const [busca, setBusca] = useState('');
  const [ver, setVer] = useState<NotaFiscal | null>(null);
  const forn = (id: string) => fornecedores.find((f) => f.id === id);
  const status = (n: NotaFiscal) => { const c = contas.find((x) => x.id === n.contaPagarId); return c ? statusConta(c) : 'Lançada'; };
  const lista = useMemo(() => doEscopo(notas).filter((n) => { const f = forn(n.fornecedorId); return contem(n.numero, busca) || contem(f?.razaoSocial || '', busca) || contem(f?.cnpj || '', busca) || contem(n.chave || '', busca); })
    .sort((a, b) => b.dataLancamento.localeCompare(a.dataLancamento)), [notas, busca, fornecedores, doEscopo]); // eslint-disable-line react-hooks/exhaustive-deps
  async function excluir(n: NotaFiscal) {
    if (!(await confirmar({ titulo: 'Excluir nota fiscal', mensagem: <>A NF <b>{n.numero}</b> será excluída junto com os itens de estoque, a conta a pagar e os lançamentos vinculados. Deseja continuar?</>, confirmar: 'Excluir' }))) return;
    excluirNotaFiscal(n.id, usuario?.nome || '-');
    toast('Nota fiscal excluída');
  }
  return (
    <Card title="Notas Fiscais Eletrônicas">
      <div className="relative mb-4 max-w-sm">
        <Input placeholder="Buscar por DANFE, Fornecedor ou CNPJ..." value={busca} onChange={(e) => setBusca(e.target.value)} className="pr-8" />
        <Search size={14} className="absolute right-3 top-3 text-gray-400" />
      </div>
      <DataTable dados={lista} vazio="Nenhuma nota fiscal encontrada" colunas={[
        { chave: 'forn', titulo: 'Dados do Fornecedor', render: (n) => <div><p className="font-medium text-gray-800">{forn(n.fornecedorId)?.razaoSocial || '-'}</p><p className="text-[11px] text-gray-500">{forn(n.fornecedorId)?.cnpj}</p></div> },
        { chave: 'dataLancamento', titulo: 'Data Entrada', alinhar: 'center', ordenavel: true, render: (n) => dataBR(n.dataLancamento) },
        { chave: 'numero', titulo: 'Número da DANFE', alinhar: 'center', ordenavel: true, render: (n) => <span>{n.numero}{n.origem === 'XML' && <Badge tone="blue" className="ml-1">XML</Badge>}</span> },
        { chave: 'valorTotal', titulo: 'Valor Total DANFE', alinhar: 'right', ordenavel: true, valor: (n) => n.valorTotal, render: (n) => brl(n.valorTotal) },
        { chave: 'qtd', titulo: 'Quantidade', alinhar: 'center', render: (n) => num(soma(n.itens, (i) => i.quantidade)) },
        { chave: 'vi', titulo: 'Valor Total Itens', alinhar: 'right', render: (n) => brl(soma(n.itens, (i) => i.quantidade * i.valorUnitario)) },
        { chave: 'status', titulo: 'Status', alinhar: 'center', render: (n) => <Badge tone={status(n) === 'Lançada' ? 'blue' : tomStatus(status(n))}>{status(n)}</Badge> },
        { chave: 'acoes', titulo: 'Ações', alinhar: 'center', render: (n) => <Acoes onVer={() => setVer(n)} onExcluir={pode('estoque', 'excluir') ? () => excluir(n) : undefined} /> },
      ]} />
      <Modal aberto={!!ver} onFechar={() => setVer(null)} titulo={`Nota Fiscal ${ver?.numero || ''}`} icone={<Eye size={16} />} tamanho="lg" rodape={<Button variant="light" onClick={() => setVer(null)}>Fechar</Button>}>
        {ver && <>
          <BlocoDetalhes titulo="Dados da Nota" cols={3}>
            <Detalhe rotulo="Fornecedor">{forn(ver.fornecedorId)?.razaoSocial}</Detalhe><Detalhe rotulo="CNPJ">{forn(ver.fornecedorId)?.cnpj}</Detalhe>
            <Detalhe rotulo="Número / Série">{ver.numero} / {ver.serie || '-'}</Detalhe><Detalhe rotulo="Data de Emissão">{dataBR(ver.dataEmissao)}</Detalhe>
            <Detalhe rotulo="Data do Lançamento">{dataBR(ver.dataLancamento)}</Detalhe><Detalhe rotulo="Origem">{ver.origem}</Detalhe>
            <Detalhe rotulo="Valor Total">{brl(ver.valorTotal)}</Detalhe><Detalhe rotulo="Valor dos Produtos">{brl(ver.valorProdutos)}</Detalhe>
            <Detalhe rotulo="Status financeiro">{status(ver)}</Detalhe>
          </BlocoDetalhes>
          {ver.chave && <Detalhe rotulo="Chave de acesso" className="mb-4 font-mono">{ver.chave}</Detalhe>}
          <h3 className="mb-2 text-sm font-bold text-navy-900">Itens da Nota</h3>
          <table className="mb-4 w-full text-xs"><thead className="bg-gray-50 text-gray-600"><tr><th className="p-2 text-left">Código</th><th className="p-2 text-left">Produto</th><th className="p-2">Unidade</th><th className="p-2 text-right">Qtd</th><th className="p-2 text-right">Valor Unit.</th><th className="p-2 text-right">Total</th></tr></thead>
            <tbody>{ver.itens.map((i) => <tr key={i.id} className="border-t border-gray-100"><td className="p-2">{i.codigo}</td><td className="p-2">{i.nome}</td><td className="p-2 text-center">{i.unidade}</td><td className="p-2 text-right">{num(i.quantidade)}</td><td className="p-2 text-right">{brl(i.valorUnitario)}</td><td className="p-2 text-right">{brl(i.quantidade * i.valorUnitario)}</td></tr>)}</tbody></table>
          <BlocoDetalhes titulo="Informações Adicionais">
            <Detalhe rotulo="Programação Financeira">{dataBR(ver.programacaoFinanceira)}</Detalhe><Detalhe rotulo="Contrato">{contratos.find((c) => c.id === ver.contratoId)?.numero}</Detalhe>
            <Detalhe rotulo="Tipo de Despesa">{tiposDespesa.find((t) => t.id === ver.tipoDespesaId)?.nome}</Detalhe><Detalhe rotulo="Tipo de Aplicação">{tiposAplicacao.find((t) => t.id === ver.tipoAplicacaoId)?.nome}</Detalhe>
            <Detalhe rotulo="Observações" className="sm:col-span-2">{ver.observacoes}</Detalhe>
          </BlocoDetalhes>
        </>}
      </Modal>
    </Card>
  );
}
