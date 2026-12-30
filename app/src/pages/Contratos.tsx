// Gestão de Contratos: importação por Excel, cadastro a partir de ATA aprovada e acompanhamento de vigência.
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download, Eye, FileText, Info, Pencil, Plus, Trash2, TriangleAlert } from 'lucide-react';
import { useAuth } from '../context/auth';
import { useToast } from '../context/toast';
import { db, useDB } from '../lib/db';
import { brl, contem, dataBR, digitos, hoje, num, paraISO, round2, semAcento, uid } from '../lib/format';
import { contratoDaAta, contratoIncompleto, pendenciasContrato, rotuloContrato, saldoItemAta, statusVigencia, valorContrato, type StatusVigencia } from '../lib/planejamento';
import { baixarModelo, exportarExcel, lerExcel, type Linha } from '../lib/arquivos';
import type { Contrato, ItemContrato } from '../lib/types';
import { Acoes, Aviso, Badge, Button, Card, Field, IconBtn, Input, Select, Textarea, Vazio, cx } from '../components/ui';
import { InputMoeda } from '../components/InputMoeda';
import { DataTable } from '../components/DataTable';
import { BlocoDetalhes, Detalhe, Modal, RodapeForm, useConfirmar } from '../components/Modal';
import { FileDrop } from '../components/FileDrop';

const COLUNAS = ['Nº ATA', 'Escola', 'Central de Compras', 'Nº Contrato', 'Data', 'Início Vigência', 'Fim Vigência', 'Observações', 'Nome Produto', 'Unidade', 'Quantidade', 'Fornecedor', 'Valor Unitário', 'Nº Processo', 'Observações Item'];
const COR_STATUS: Record<StatusVigencia, { linha: string; texto: string; barra: string }> = {
  Vigente: { linha: '[&>td:first-child]:border-l-4 [&>td:first-child]:border-l-ok', texto: 'text-gray-700', barra: 'bg-ok' },
  Expirando: { linha: 'bg-yellow-50/70 [&>td:first-child]:border-l-4 [&>td:first-child]:border-l-warn', texto: 'font-semibold text-yellow-700', barra: 'bg-warn' },
  Expirado: { linha: 'bg-red-50/70 [&>td:first-child]:border-l-4 [&>td:first-child]:border-l-danger', texto: 'font-semibold text-danger', barra: 'bg-danger' },
  'A iniciar': { linha: '[&>td:first-child]:border-l-4 [&>td:first-child]:border-l-blue-400', texto: 'text-blue-700', barra: 'bg-blue-400' },
};
const LINHA_INCOMPLETO = 'bg-purple-50/60 [&>td:first-child]:border-l-4 [&>td:first-child]:border-l-purple-500';
const numBR = (v: unknown) => {
  if (typeof v === 'number') return v;
  const s = String(v ?? '').replace(/R\$|\s/g, '');
  return Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s) || 0;
};

export default function Contratos() {
  const { doEscopo, escolasIds, pode } = useAuth();
  const toast = useToast();
  const confirmar = useConfirmar();
  const contratos = useDB((s) => s.contratos);
  const escolas = useDB((s) => s.escolas);
  const centrais = useDB((s) => s.centrais);
  const atas = useDB((s) => s.atas);
  const [params, setParams] = useSearchParams();
  const [f, setF] = useState({ ata: '', numero: '', escola: '', central: '', inicio: '', fim: '', status: '' });
  const [form, setForm] = useState<{ contrato?: Contrato } | null>(null);
  const [ver, setVer] = useState<Contrato | null>(null);
  const [relatorio, setRelatorio] = useState<{ criados: number; itens: number; avisos: string[] } | null>(null);
  useEffect(() => { if (params.get('novo')) { setForm({}); setParams({}, { replace: true }); } }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const nomeAta = (id?: string) => atas.find((a) => a.id === id)?.nome || '-';
  const nomeEscola = (id: string) => escolas.find((e) => e.id === id)?.nome || '-';
  const nomeCentral = (id?: string) => centrais.find((c) => c.id === id)?.nome || '-';
  const lista = useMemo(() => doEscopo(contratos).filter((c) => contem(nomeAta(c.ataId), f.ata) && contem(c.numero, f.numero) && (!f.escola || c.escolaId === f.escola)
    && contem(nomeCentral(c.centralId), f.central) && (!f.inicio || c.inicioVigencia >= f.inicio) && (!f.fim || c.fimVigencia <= f.fim) && (!f.status || (f.status === 'Incompleto' ? contratoIncompleto(c) : !contratoIncompleto(c) && statusVigencia(c) === f.status)))
    .sort((a, b) => +contratoIncompleto(b) - +contratoIncompleto(a) || b.data.localeCompare(a.data)), [contratos, f, atas, centrais, doEscopo]); // eslint-disable-line react-hooks/exhaustive-deps

  async function excluir(c: Contrato) {
    const nfs = db.lista('notasFiscais').filter((n) => n.contratoId === c.id).length;
    if (nfs) { toast('Contrato com notas fiscais', 'erro', `${nfs} nota(s) fiscal(is) estão vinculadas a este contrato.`); return; }
    if (!(await confirmar({ titulo: 'Excluir contrato', mensagem: <>Deseja excluir o contrato <b>{rotuloContrato(c)}</b>?{c.ataId && <> A ATA {nomeAta(c.ataId)} voltará a ficar livre.</>}</>, confirmar: 'Excluir' }))) return;
    db.remover('contratos', c.id);
    toast('Contrato excluído');
  }
  function linhasExportacao(cs: Contrato[]): Linha[] {
    const forn = db.lista('fornecedores');
    return cs.flatMap((c) => (c.itens.length ? c.itens : [null]).map((i) => ({
      'Nº ATA': c.ataId ? nomeAta(c.ataId) : '', Escola: nomeEscola(c.escolaId), 'Central de Compras': c.centralId ? nomeCentral(c.centralId) : '', 'Nº Contrato': c.numero,
      Data: dataBR(c.data), 'Início Vigência': dataBR(c.inicioVigencia), 'Fim Vigência': dataBR(c.fimVigencia), Observações: c.observacoes,
      'Nome Produto': i?.nome || '', Unidade: i?.unidade || '', Quantidade: i?.quantidade ?? '', Fornecedor: forn.find((x) => x.id === i?.fornecedorId)?.razaoSocial || '',
      'Valor Unitário': i?.valorUnitario ?? '', 'Nº Processo': c.numeroProcesso, 'Observações Item': i?.observacoes || '',
    })));
  }
  function exportar() {
    exportarExcel('contratos', [{ nome: 'Contratos', linhas: linhasExportacao(lista) }]);
    toast(`${lista.length} contrato(s) exportado(s)`);
  }
  async function importar(arq: File) {
    let linhas: Linha[];
    try { linhas = await lerExcel(arq); } catch { toast('Arquivo inválido', 'erro', 'Não foi possível ler a planilha. Use o modelo em Excel.'); return; }
    if (!linhas.length) { toast('Planilha vazia', 'erro'); return; }
    const g = (l: Linha, ...k: string[]) => { for (const x of k) if (l[x] !== undefined && l[x] !== '') return l[x]; return ''; };
    const avisos: string[] = [];
    const grupos = new Map<string, { linha: number; l: Linha }[]>();
    linhas.forEach((l, i) => {
      const n = String(g(l, 'NOCONTRATO', 'NCONTRATO', 'CONTRATO')).trim();
      if (!n) { avisos.push(`Linha ${i + 2}: sem Nº Contrato (ignorada)`); return; }
      const esc = String(g(l, 'ESCOLA')).trim();
      const chave = `${semAcento(esc)}|${n}`;
      grupos.set(chave, [...(grupos.get(chave) || []), { linha: i + 2, l }]);
    });
    const minhas = escolas.filter((e) => escolasIds.includes(e.id));
    const fornecedores = doEscopo(db.lista('fornecedores'));
    const produtos = db.lista('produtos');
    let criados = 0, itens = 0;
    db.transacao(() => {
      for (const [, rows] of grupos) {
        const p = rows[0].l;
        const numero = String(g(p, 'NOCONTRATO', 'NCONTRATO', 'CONTRATO')).trim();
        const nomeEsc = String(g(p, 'ESCOLA')).trim();
        const escola = nomeEsc ? minhas.find((e) => semAcento(e.nome) === semAcento(nomeEsc) || semAcento(e.nomeFantasia) === semAcento(nomeEsc)) : minhas[0];
        if (!escola) { avisos.push(`Contrato ${numero} (linha ${rows[0].linha}): escola "${nomeEsc}" não encontrada ou sem acesso`); continue; }
        if (db.lista('contratos').some((c) => c.escolaId === escola.id && c.numero === numero)) { avisos.push(`Contrato ${numero}: já existe nesta escola (ignorado)`); continue; }
        const nomeCen = String(g(p, 'CENTRALDECOMPRAS', 'CENTRAL')).trim();
        const central = nomeCen ? centrais.find((c) => semAcento(c.nome) === semAcento(nomeCen)) : undefined;
        if (nomeCen && !central) avisos.push(`Contrato ${numero}: central "${nomeCen}" não encontrada`);
        const nomeAtaX = String(g(p, 'NOATA', 'NATA', 'ATA')).trim();
        let ataId: string | undefined;
        if (nomeAtaX) {
          const ata = db.lista('atas').find((a) => a.escolaId === escola.id && semAcento(a.nome) === semAcento(nomeAtaX));
          if (!ata) avisos.push(`Contrato ${numero}: ATA "${nomeAtaX}" não encontrada (importado sem ATA)`);
          else if (!ata.aprovado) avisos.push(`Contrato ${numero}: ATA ${ata.nome} não está aprovada (importado sem ATA)`);
          else if (contratoDaAta(ata.id) && !contratoIncompleto(contratoDaAta(ata.id)!)) avisos.push(`Contrato ${numero}: ATA ${ata.nome} já vinculada a outro contrato (importado sem ATA)`);
          else ataId = ata.id;
        }
        const data = paraISO(g(p, 'DATA')) || hoje();
        const inicio = paraISO(g(p, 'INICIOVIGENCIA')) || data;
        const fim = paraISO(g(p, 'FIMVIGENCIA'));
        if (!fim) { avisos.push(`Contrato ${numero}: sem Fim Vigência (ignorado)`); continue; }
        const its: ItemContrato[] = [];
        for (const { linha, l } of rows) {
          const nome = String(g(l, 'NOMEPRODUTO', 'PRODUTO')).trim();
          if (!nome) continue;
          const nf = String(g(l, 'FORNECEDOR')).trim();
          const fo = nf ? fornecedores.find((x) => x.escolaId === escola.id && (semAcento(x.razaoSocial) === semAcento(nf) || semAcento(x.nomeFantasia) === semAcento(nf) || (digitos(nf).length >= 11 && digitos(x.cnpj) === digitos(nf)))) : undefined;
          if (nf && !fo) avisos.push(`Linha ${linha}: fornecedor "${nf}" não cadastrado na escola`);
          const prod = produtos.find((x) => x.escolaId === escola.id && semAcento(x.nome) === semAcento(nome));
          its.push({ id: uid(), produtoId: prod?.id, nome: prod?.nome || nome, unidade: String(g(l, 'UNIDADE')).trim().toUpperCase() || prod?.unidade || 'UN', quantidade: numBR(g(l, 'QUANTIDADE')), fornecedorId: fo?.id, valorUnitario: round2(numBR(g(l, 'VALORUNITARIO'))), observacoes: String(g(l, 'OBSERVACOESITEM')) });
        }
        // A planilha traz os dados que faltavam: o contrato importado substitui o que estava em elaboração para a ATA
        const emElaboracao = ataId ? contratoDaAta(ataId) : undefined;
        if (emElaboracao) db.remover('contratos', emElaboracao.id);
        db.inserir('contratos', { ataId, escolaId: escola.id, centralId: central?.id || emElaboracao?.centralId, numero, data, inicioVigencia: inicio, fimVigencia: fim, observacoes: String(g(p, 'OBSERVACOES')), numeroProcesso: String(g(p, 'NOPROCESSO', 'NPROCESSO', 'PROCESSO')), itens: its });
        criados++; itens += its.length;
      }
    });
    if (avisos.length) setRelatorio({ criados, itens, avisos });
    else toast(criados ? `${criados} contrato(s) importado(s) com sucesso!` : 'Nenhum contrato importado', criados ? 'sucesso' : 'info', `${itens} produto(s)`);
  }

  return (
    <div className="pt-1">
      <div className="mb-3 flex flex-col items-end gap-1 border-b border-gray-200 pb-4 text-right">
        <Button variant="success" icon={<Download size={15} />} onClick={() => baixarModelo('modelo_contratos.xlsx', COLUNAS, { 'Nº ATA': 'ATA003', Escola: 'Instituto Luz do Saber', 'Central de Compras': 'Central Regional do Bico do Papagaio', 'Nº Contrato': '020/2026', Data: '01/12/2026', 'Início Vigência': '01/12/2026', 'Fim Vigência': '30/11/2027', Observações: '', 'Nome Produto': 'Banana Prata', Unidade: 'KG', Quantidade: 200, Fornecedor: 'Frutas Tocantins Comercial Ltda.', 'Valor Unitário': 4.5, 'Nº Processo': '2026.0100', 'Observações Item': '' })}>Baixar Modelo Excel</Button>
        <p className="text-[11px] text-gray-500">Baixe o modelo, preencha e importe abaixo.</p>
        <p className="text-[11px] text-gray-500">Colunas: {COLUNAS.join(', ')}</p>
      </div>
      <div className="mb-3 flex justify-end gap-2">
        <Button variant="success" icon={<Download size={15} />} onClick={exportar}>Exportar</Button>
        {pode('contratos', 'cadastrar') && <Button icon={<Plus size={15} />} onClick={() => setForm({})}>Incluir Novo Contrato</Button>}
      </div>
      <Card>
        {pode('contratos', 'cadastrar') && (
          <div className="mb-6 rounded-lg border border-gray-200 p-4">
            <FileDrop aceitar=".xlsx,.xls" onArquivo={importar} texto={<b>Arraste e solte o arquivo Excel (.xlsx ou .xls) aqui</b>} subtexto="ou" />
          </div>
        )}
        <h2 className="mb-3 text-[15px] font-bold text-navy-900">Acompanhamento de Contratos</h2>
        <div className="mb-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
          <Field label="Nº ATA"><Input placeholder="Buscar por ATA..." value={f.ata} onChange={(e) => setF({ ...f, ata: e.target.value })} /></Field>
          <Field label="Nº Contrato"><Input placeholder="Buscar por contrato..." value={f.numero} onChange={(e) => setF({ ...f, numero: e.target.value })} /></Field>
          <Field label="Escola"><Select value={f.escola} onChange={(e) => setF({ ...f, escola: e.target.value })} placeholder="Todas as escolas">{escolas.filter((e) => escolasIds.includes(e.id)).map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</Select></Field>
          <Field label="Central de Compras"><Input placeholder="Buscar por central..." value={f.central} onChange={(e) => setF({ ...f, central: e.target.value })} /></Field>
          <Field label="Início Vigência"><Input type="date" value={f.inicio} onChange={(e) => setF({ ...f, inicio: e.target.value })} /></Field>
          <Field label="Fim Vigência"><Input type="date" value={f.fim} onChange={(e) => setF({ ...f, fim: e.target.value })} /></Field>
          <Field label="Status de Vigência"><Select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} placeholder="Selecione"><option value="Incompleto">Para completar</option><option>Vigente</option><option value="Expirando">Expirando (≤ 15 dias)</option><option>Expirado</option><option>A iniciar</option></Select></Field>
        </div>
        <div className="mb-4 flex flex-wrap gap-2">
          <button type="button" onClick={() => setF({ ...f, status: f.status === 'Incompleto' ? '' : 'Incompleto' })}
            className={cx('inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-medium', f.status === 'Incompleto' ? 'bg-gelo text-fundo' : 'text-gray-700 hover:bg-gray-100')}>
            <span className="h-4 w-1 rounded-full bg-purple-500" />Para completar
          </button>
          {(['Vigente', 'Expirando', 'Expirado'] as StatusVigencia[]).map((s) => (
            <button key={s} type="button" onClick={() => setF({ ...f, status: f.status === s ? '' : s })}
              className={cx('inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-medium', f.status === s ? 'bg-gelo text-fundo' : 'text-gray-700 hover:bg-gray-100')}>
              <span className={cx('h-4 w-1 rounded-full', COR_STATUS[s].barra)} />{s === 'Expirando' ? 'Expirando (≤ 15 dias)' : s}
            </button>
          ))}
        </div>
        <DataTable dados={lista} vazio={contratos.length ? 'Nenhum contrato encontrado com os filtros aplicados.' : 'Nenhum contrato cadastrado.'} linhaClasse={(c) => (contratoIncompleto(c) ? LINHA_INCOMPLETO : COR_STATUS[statusVigencia(c)].linha)} colunas={[
          { chave: 'ata', titulo: 'Nº ATA', ordenavel: true, valor: (c) => nomeAta(c.ataId), render: (c) => nomeAta(c.ataId) },
          { chave: 'escola', titulo: 'Escola', render: (c) => nomeEscola(c.escolaId) },
          { chave: 'numero', titulo: 'Nº Contrato', ordenavel: true, render: (c) => (contratoIncompleto(c)
            ? <span title={`Falta: ${pendenciasContrato(c).join(', ')}`}>{c.numero && <span className="mr-1.5 font-medium text-gray-800">{c.numero}</span>}<Badge tone="purple">Completar</Badge></span>
            : <span className="font-medium text-gray-800">{c.numero}</span>) },
          { chave: 'central', titulo: 'Central de Compras', render: (c) => <span className="text-xs">{nomeCentral(c.centralId)}</span> },
          { chave: 'data', titulo: 'Data', alinhar: 'center', ordenavel: true, render: (c) => dataBR(c.data) },
          { chave: 'inicioVigencia', titulo: 'Início Vigência', alinhar: 'center', ordenavel: true, render: (c) => dataBR(c.inicioVigencia) },
          { chave: 'fimVigencia', titulo: 'Fim Vigência', alinhar: 'center', ordenavel: true, render: (c) => <span className={COR_STATUS[statusVigencia(c)].texto} title={statusVigencia(c)}>{dataBR(c.fimVigencia)}</span> },
          { chave: 'valor', titulo: 'Valor do Contrato', alinhar: 'right', ordenavel: true, valor: valorContrato, render: (c) => (valorContrato(c) ? brl(valorContrato(c)) : '-') },
          { chave: 'acoes', titulo: 'Ações', alinhar: 'center', render: (c) => <Acoes onVer={() => setVer(c)} onEditar={pode('contratos', 'editar') ? () => setForm({ contrato: c }) : undefined} onExcluir={pode('contratos', 'excluir') ? () => excluir(c) : undefined} /> },
        ]} />
      </Card>
      {form && <FormContrato contrato={form.contrato} onFechar={() => setForm(null)} />}
      {ver && <DetalhesContrato c={contratos.find((x) => x.id === ver.id) || ver} onFechar={() => setVer(null)} />}
      {relatorio && (
        <Modal aberto onFechar={() => setRelatorio(null)} titulo="Resultado da Importação" icone={<FileText size={16} />} rodape={<Button onClick={() => setRelatorio(null)}>Entendi</Button>}>
          <Aviso tipo={relatorio.criados ? 'ok' : 'warn'} className="mb-3">{relatorio.criados} contrato(s) importado(s) com {relatorio.itens} produto(s).</Aviso>
          <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-navy-900"><TriangleAlert size={15} className="text-yellow-600" />Avisos ({relatorio.avisos.length})</h3>
          <ul className="max-h-72 list-disc space-y-1 overflow-y-auto pl-5 text-xs text-gray-700">{relatorio.avisos.map((a, i) => <li key={i}>{a}</li>)}</ul>
        </Modal>
      )}
    </div>
  );
}

function DetalhesContrato({ c, onFechar }: { c: Contrato; onFechar: () => void }) {
  const fornecedores = useDB((s) => s.fornecedores);
  const s = statusVigencia(c);
  return (
    <Modal aberto onFechar={onFechar} titulo="Detalhes do Contrato" icone={<Eye size={16} />} tamanho="lg" rodape={<Button variant="light" onClick={onFechar}>Fechar</Button>}>
      <BlocoDetalhes titulo="Informações do Contrato">
        <Detalhe rotulo="Nº ATA">{db.achar('atas', c.ataId)?.nome}</Detalhe>
        <Detalhe rotulo="Escola">{db.achar('escolas', c.escolaId)?.nome}</Detalhe>
        <Detalhe rotulo="Nº Contrato">{contratoIncompleto(c) ? <Badge tone="purple">Completar: {pendenciasContrato(c).join(', ')}</Badge> : c.numero}</Detalhe>
        <Detalhe rotulo="Central de Compras">{db.achar('centrais', c.centralId)?.nome}</Detalhe>
        <Detalhe rotulo="Data">{dataBR(c.data)}</Detalhe>
        <Detalhe rotulo="Início Vigência">{dataBR(c.inicioVigencia)}</Detalhe>
        <Detalhe rotulo="Fim Vigência"><span className={COR_STATUS[s].texto}>{dataBR(c.fimVigencia)}</span> <Badge className="ml-1" tone={s === 'Vigente' ? 'green' : s === 'Expirando' ? 'yellow' : s === 'Expirado' ? 'red' : 'blue'}>{s}</Badge></Detalhe>
        <Detalhe rotulo="Valor do Contrato"><b>{brl(valorContrato(c))}</b></Detalhe>
        {c.numeroProcesso && <Detalhe rotulo="Nº Processo">{c.numeroProcesso}</Detalhe>}
        {c.observacoes && <Detalhe rotulo="Observações" className={c.numeroProcesso ? '' : 'sm:col-span-2'}>{c.observacoes}</Detalhe>}
      </BlocoDetalhes>
      <h3 className="mb-2 text-sm font-bold text-navy-900">Produtos do Contrato</h3>
      <div className="overflow-x-auto rounded-md border border-gray-200">
        <table className="w-full text-xs">
          <thead className="bg-gray-50 text-gray-600"><tr><th className="p-2 text-left">Nome</th><th className="p-2">Unidade</th><th className="p-2 text-right">Quantidade</th><th className="p-2 text-left">Fornecedor</th><th className="p-2 text-right">Valor Unitário</th><th className="p-2 text-right">Valor Total</th></tr></thead>
          <tbody>{c.itens.map((i) => (
            <tr key={i.id} className="border-t border-gray-100"><td className="p-2 font-medium">{i.nome}</td><td className="p-2 text-center">{i.unidade}</td><td className="p-2 text-right">{num(i.quantidade)}</td>
              <td className="p-2">{fornecedores.find((f) => f.id === i.fornecedorId)?.razaoSocial || <span className="text-danger">Não definido</span>}</td><td className="p-2 text-right">{brl(i.valorUnitario)}</td><td className="p-2 text-right font-semibold">{brl(i.quantidade * i.valorUnitario)}</td></tr>
          ))}</tbody>
        </table>
        {!c.itens.length && <Vazio texto="Nenhum produto no contrato" />}
      </div>
    </Modal>
  );
}

function FormContrato({ contrato, onFechar }: { contrato?: Contrato; onFechar: () => void }) {
  const { escolaId, doEscopo } = useAuth();
  const toast = useToast();
  const atas = useDB((s) => s.atas);
  const contratos = useDB((s) => s.contratos);
  const escolas = useDB((s) => s.escolas);
  const centrais = useDB((s) => s.centrais);
  const produtos = useDB((s) => s.produtos);
  const fornecedores = useDB((s) => s.fornecedores);
  const [v, setV] = useState({
    ataId: contrato?.ataId || '', escolaId: contrato?.escolaId || escolaId, centralId: contrato?.centralId || '', numero: contrato?.numero || '', data: contrato?.data || hoje(),
    inicioVigencia: contrato?.inicioVigencia || '', fimVigencia: contrato?.fimVigencia || '', observacoes: contrato?.observacoes || '', numeroProcesso: contrato?.numeroProcesso || '',
  });
  const incompleto = !!contrato && contratoIncompleto(contrato);
  const [itens, setItens] = useState<(ItemContrato & { max?: number })[]>(() => (contrato?.itens || []).map((i) => {
    // Contrato vindo da ATA: a quantidade acompanha o saldo atual do item (a ATA pode ter transferido parte dele)
    const ata = incompleto ? atas.find((a) => a.id === contrato?.ataId) : undefined;
    const item = ata?.itens.find((x) => x.produtoId === i.produtoId);
    const max = ata && item ? saldoItemAta(ata, item.id) : undefined;
    return { ...i, max, quantidade: max === undefined ? i.quantidade : Math.min(i.quantidade, max) };
  }));
  const [todos, setTodos] = useState('');
  const [erros, setErros] = useState<Record<string, string>>({});
  const livres = useMemo(() => doEscopo(atas).filter((a) => a.aprovado && !contratos.some((c) => c.ataId === a.id && c.id !== contrato?.id)), [atas, contratos, doEscopo, contrato]);
  const fornEscola = doEscopo(fornecedores).filter((x) => x.escolaId === v.escolaId);
  const total = round2(itens.reduce((a, i) => a + i.quantidade * i.valorUnitario, 0));
  const setItem = (id: string, patch: Partial<ItemContrato>) => setItens((l) => l.map((i) => (i.id === id ? { ...i, ...patch } : i)));

  function escolherAta(id: string) {
    const ata = atas.find((a) => a.id === id);
    if (!ata) { setV({ ...v, ataId: '' }); setItens([]); return; }
    setV({ ...v, ataId: id, escolaId: ata.escolaId, centralId: ata.centralId || v.centralId, inicioVigencia: v.inicioVigencia || ata.inicioVigencia, fimVigencia: v.fimVigencia || ata.fimVigencia });
    setItens(ata.itens.map((i) => {
      const p = produtos.find((x) => x.id === i.produtoId);
      const saldo = saldoItemAta(ata, i.id);
      return { id: uid(), produtoId: i.produtoId, nome: p?.nome || 'Produto', unidade: p?.unidade || 'UN', quantidade: saldo, max: saldo, valorUnitario: 0, observacoes: i.observacoes };
    }).filter((i) => i.quantidade > 0));
  }
  function salvar() {
    const e: Record<string, string> = {};
    if (!contrato && !v.ataId) e.ataId = 'Selecione uma ATA aprovada';
    if (!v.centralId) e.centralId = 'Selecione a central de compras';
    if (!v.numero.trim()) e.numero = 'Informe o número do contrato';
    else if (contratos.some((c) => c.id !== contrato?.id && c.escolaId === v.escolaId && c.numero.trim() === v.numero.trim())) e.numero = 'Já existe um contrato com este número na escola';
    if (!v.data) e.data = 'Informe a data';
    if (!v.inicioVigencia) e.inicioVigencia = 'Informe o início';
    if (!v.fimVigencia) e.fimVigencia = 'Informe o fim';
    else if (v.inicioVigencia && v.fimVigencia < v.inicioVigencia) e.fimVigencia = 'O fim deve ser depois do início';
    if (!itens.length) e.itens = 'O contrato precisa de ao menos um produto';
    else if (itens.some((i) => !i.fornecedorId)) e.itens = 'Defina o fornecedor de todos os produtos';
    else if (itens.some((i) => !(i.valorUnitario > 0))) e.itens = 'Informe o valor unitário de todos os produtos';
    else if (itens.some((i) => !(i.quantidade > 0) || (i.max !== undefined && i.quantidade > i.max + 1e-9))) e.itens = 'Há quantidades inválidas ou acima do saldo da ATA';
    setErros(e);
    if (Object.keys(e).length) return;
    const dados = { ...v, numero: v.numero.trim(), ataId: v.ataId || undefined, centralId: v.centralId || undefined, itens: itens.map(({ max: _max, ...i }) => ({ ...i, valorUnitario: round2(i.valorUnitario) })) };
    if (contrato) db.atualizar('contratos', contrato.id, dados);
    else db.inserir('contratos', dados);
    toast(contrato ? 'Contrato atualizado com sucesso!' : 'Contrato registrado com sucesso!', 'sucesso', `Valor total: ${brl(total)}`);
    onFechar();
  }
  return (
    <Modal aberto onFechar={onFechar} titulo={incompleto ? 'Completar Contrato' : contrato ? 'Editar Contrato' : 'Novo Contrato'} icone={contrato ? <Pencil size={15} /> : <FileText size={16} />} tamanho="xl"
      rodape={<RodapeForm onCancelar={onFechar} onSalvar={salvar} salvarTexto={contrato ? 'Salvar Alterações' : 'Registrar Contrato'} />}>
      {incompleto && <Aviso className="mb-3">Contrato criado pela aprovação da ATA <b>{atas.find((a) => a.id === contrato?.ataId)?.nome}</b>. Falta: {pendenciasContrato(contrato!).join(', ')}. Depois de completo, ele aparece na importação de notas fiscais.</Aviso>}
      <div className="grid gap-3 md:grid-cols-2">
        {contrato ? (
          <Field label="Escola" required><Input value={escolas.find((x) => x.id === v.escolaId)?.nome || ''} disabled /></Field>
        ) : (
          <Field className="md:col-span-2" label="Selecione uma ATA" required error={erros.ataId} hint={<span className="inline-flex items-center gap-1"><Info size={11} />Uma ATA aprovada já entra na lista de contratos para completar. Aqui aparecem só as aprovadas que ficaram sem contrato</span>}>
            <Select value={v.ataId} onChange={(e) => escolherAta(e.target.value)} placeholder={livres.length ? 'Selecione uma ATA' : 'Nenhuma ATA aprovada e livre'}>{livres.map((a) => <option key={a.id} value={a.id}>{a.nome} - {escolas.find((x) => x.id === a.escolaId)?.nome}</option>)}</Select>
          </Field>
        )}
        <Field className={contrato ? '' : 'md:col-span-2'} label="Central de Compras" required error={erros.centralId}><Select value={v.centralId} onChange={(e) => setV({ ...v, centralId: e.target.value })} placeholder="Selecione a central">{centrais.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</Select></Field>
        <Field label="Número do Contrato" required error={erros.numero}><Input placeholder="Ex: 001/2024" value={v.numero} onChange={(e) => setV({ ...v, numero: e.target.value })} /></Field>
        <Field label="Nº Processo"><Input placeholder="Opcional" value={v.numeroProcesso} onChange={(e) => setV({ ...v, numeroProcesso: e.target.value })} /></Field>
      </div>
      <div className="mt-3 grid gap-3 md:grid-cols-3">
        <Field label="Data do Contrato" required error={erros.data}><Input type="date" value={v.data} onChange={(e) => setV({ ...v, data: e.target.value })} /></Field>
        <Field label="Início da Vigência" required error={erros.inicioVigencia}><Input type="date" value={v.inicioVigencia} onChange={(e) => setV({ ...v, inicioVigencia: e.target.value })} /></Field>
        <Field label="Fim da Vigência" required error={erros.fimVigencia}><Input type="date" value={v.fimVigencia} onChange={(e) => setV({ ...v, fimVigencia: e.target.value })} /></Field>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-gray-700">Preencher todos os produtos com um fornecedor:</span>
        <Select className="min-w-[240px] flex-1" value={todos} onChange={(e) => setTodos(e.target.value)} placeholder="Selecione">{fornEscola.map((x) => <option key={x.id} value={x.id}>{x.razaoSocial}</option>)}</Select>
        <Button size="sm" disabled={!todos || !itens.length} onClick={() => { setItens((l) => l.map((i) => ({ ...i, fornecedorId: todos }))); toast('Fornecedor aplicado a todos os produtos', 'info'); }}>Aplicar</Button>
      </div>
      <Field className="mt-3" label="Observações"><Textarea rows={2} placeholder="Observações adicionais sobre o contrato..." value={v.observacoes} onChange={(e) => setV({ ...v, observacoes: e.target.value })} /></Field>
      <h3 className="mb-2 mt-4 text-sm font-bold text-navy-900">{contrato ? 'Produtos do Contrato' : 'Produtos da ATA'}</h3>
      {erros.itens && <p className="mb-2 text-[11px] text-danger">{erros.itens}</p>}
      <div className="overflow-x-auto rounded-md border border-gray-200">
        {itens.length ? (
          <table className="w-full text-xs">
            <thead className="bg-gray-50 text-gray-600"><tr><th className="p-2 text-left">Nome</th><th className="p-2">Unidade</th><th className="w-28 p-2">Quantidade</th><th className="p-2 text-left">Fornecedor</th><th className="w-32 p-2">Valor Unitário</th><th className="p-2 text-right">Valor Total</th><th className="w-12 p-2">Ações</th></tr></thead>
            <tbody>{itens.map((i) => (
              <tr key={i.id} className="border-t border-gray-100">
                <td className="p-2 font-medium">{i.nome}</td><td className="p-2 text-center">{i.unidade}</td>
                <td className="p-2"><Input type="number" min="0" step="any" className="py-1 text-xs" value={i.quantidade || ''} onChange={(e) => setItem(i.id, { quantidade: +e.target.value })} title={i.max !== undefined ? `Saldo da ATA: ${num(i.max)}` : undefined} /></td>
                <td className="p-2"><Select className="py-1 text-xs" value={i.fornecedorId || ''} onChange={(e) => setItem(i.id, { fornecedorId: e.target.value || undefined })} placeholder="Selecione">{fornEscola.map((x) => <option key={x.id} value={x.id}>{x.razaoSocial}</option>)}</Select></td>
                <td className="p-2"><InputMoeda zeroVazio className="py-1 text-right text-xs" aria-label={`Valor unitário de ${i.nome}`} value={i.valorUnitario} onValor={(x) => setItem(i.id, { valorUnitario: +x })} /></td>
                <td className="p-2 text-right font-semibold">{brl(i.quantidade * i.valorUnitario)}</td>
                <td className="p-2 text-center"><IconBtn tone="delete" title="Remover produto" onClick={() => setItens(itens.filter((x) => x.id !== i.id))}><Trash2 size={12} /></IconBtn></td>
              </tr>
            ))}</tbody>
          </table>
        ) : <Vazio texto="Nenhum produto adicionado" sub={contrato ? undefined : 'Selecione uma ATA para carregar os produtos'} />}
      </div>
      {itens.length > 0 && <div className="mt-3 flex justify-end"><span className="rounded-md border border-gray-200 px-4 py-2 text-sm font-bold">Total dos Produtos: {brl(total)}</span></div>}
    </Modal>
  );
}
