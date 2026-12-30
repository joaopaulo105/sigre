// Leitura e geração de arquivos: Excel (xlsx), CSV, PDF e extrato OFX.
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { dataBR, hoje, paraISO, semAcento, uid } from './format';
import type { OfxTransacao } from './types';

export type Linha = Record<string, string | number | boolean | null | undefined>;

export function baixarArquivo(conteudo: BlobPart, nome: string, tipo: string) {
  const blob = new Blob([conteudo], { type: tipo });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** Gera um .xlsx com uma ou mais abas */
export function exportarExcel(nome: string, abas: { nome: string; linhas: Linha[]; larguras?: number[] }[]) {
  const wb = XLSX.utils.book_new();
  for (const a of abas) {
    const ws = XLSX.utils.json_to_sheet(a.linhas.length ? a.linhas : [{ '': 'Sem dados' }]);
    const cols = Object.keys(a.linhas[0] || {});
    ws['!cols'] = (a.larguras || cols.map((c) => Math.max(12, Math.min(48, c.length + 4, ...a.linhas.slice(0, 200).map((l) => String(l[c] ?? '').length + 2))))).map((w) => ({ wch: w }));
    XLSX.utils.book_append_sheet(wb, ws, a.nome.slice(0, 31));
  }
  XLSX.writeFile(wb, nome.endsWith('.xlsx') ? nome : `${nome}.xlsx`);
}
/** Modelo vazio só com o cabeçalho */
export function baixarModelo(nome: string, colunas: string[], exemplo?: Linha) {
  const ws = XLSX.utils.aoa_to_sheet([colunas, ...(exemplo ? [colunas.map((c) => exemplo[c] ?? '')] : [])]);
  ws['!cols'] = colunas.map((c) => ({ wch: Math.max(14, c.length + 4) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Modelo');
  XLSX.writeFile(wb, nome);
}
/** Lê a primeira aba de um Excel; as chaves vêm normalizadas (maiúsculas, sem acento) */
export async function lerExcel(arquivo: File): Promise<Linha[]> {
  const buf = await arquivo.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array', cellDates: true });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const linhas = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' });
  return linhas.map((l) => Object.fromEntries(Object.entries(l).map(([k, v]) => [chaveNorm(k), v instanceof Date ? paraISO(v) : (v as Linha[string])])));
}
export const chaveNorm = (k: string) => semAcento(k).toUpperCase().replace(/[^A-Z0-9º]/g, '').replace('º', 'O');

export function exportarCSV(nome: string, linhas: Linha[]) {
  if (!linhas.length) return;
  const cols = Object.keys(linhas[0]);
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [cols.map(esc).join(';'), ...linhas.map((l) => cols.map((c) => esc(l[c])).join(';'))].join('\r\n');
  baixarArquivo('﻿' + csv, nome.endsWith('.csv') ? nome : `${nome}.csv`, 'text/csv;charset=utf-8');
}

/** PDF com cabeçalho do SIGRE e uma tabela */
export function exportarPDF(o: { titulo: string; subtitulo?: string; colunas: string[]; linhas: (string | number)[][]; arquivo: string; paisagem?: boolean; rodape?: string[]; /** Largura mínima (pt) por índice de coluna, para o título não quebrar */ minimos?: Record<number, number> }) {
  const doc = new jsPDF({ orientation: o.paisagem ? 'landscape' : 'portrait', unit: 'pt', format: 'a4' });
  const w = doc.internal.pageSize.getWidth();
  doc.setFillColor(5, 37, 62);
  doc.rect(0, 0, w, 54, 'F');
  doc.setFillColor(57, 218, 190); // linha verde-água da marca sob o cabeçalho
  doc.rect(0, 54, w, 3, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('SIGRE', 32, 34);
  doc.setFontSize(11);
  doc.text(o.titulo, w - 32, 26, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(`Gerado em ${new Date().toLocaleString('pt-BR')}`, w - 32, 40, { align: 'right' });
  doc.setTextColor(40, 40, 40);
  let y = 76;
  if (o.subtitulo) { doc.setFontSize(9); doc.text(o.subtitulo, 32, y); y += 12; }
  autoTable(doc, {
    startY: y, head: [o.colunas], body: o.linhas.map((l) => l.map((v) => String(v ?? ''))),
    styles: { fontSize: 8, cellPadding: 4 }, headStyles: { fillColor: [5, 37, 62], textColor: 255 },
    alternateRowStyles: { fillColor: [240, 245, 250] }, margin: { left: 32, right: 32 },
    columnStyles: Object.fromEntries(Object.entries(o.minimos || {}).map(([i, w]) => [i, { minCellWidth: w }])),
  });
  if (o.rodape?.length) {
    // @ts-expect-error propriedade adicionada pelo autotable
    let fy = (doc.lastAutoTable?.finalY || y) + 18;
    doc.setFontSize(9);
    o.rodape.forEach((t) => { doc.text(t, 32, fy); fy += 13; });
  }
  doc.save(o.arquivo.endsWith('.pdf') ? o.arquivo : `${o.arquivo}.pdf`);
}

// ---------- OFX ----------
export interface OfxLido { conta: string; banco: string; transacoes: OfxTransacao[] }
export function lerOFX(texto: string): OfxLido {
  const tag = (bloco: string, nome: string) => {
    const m = bloco.match(new RegExp(`<${nome}>([^<\\r\\n]*)`, 'i'));
    return m ? m[1].trim() : '';
  };
  const blocos = texto.split(/<STMTTRN>/i).slice(1).map((b) => b.split(/<\/STMTTRN>/i)[0]);
  if (!blocos.length) throw new Error('Nenhuma transação encontrada no arquivo OFX.');
  const transacoes = blocos.map((b) => {
    const valor = parseFloat(tag(b, 'TRNAMT').replace(',', '.')) || 0;
    const d = tag(b, 'DTPOSTED');
    return {
      id: uid(), fitid: tag(b, 'FITID') || uid(), tipo: valor >= 0 ? 'Crédito' : 'Débito', valor: Math.abs(valor),
      data: d.length >= 8 ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}` : hoje(),
      descricao: tag(b, 'MEMO') || tag(b, 'NAME') || tag(b, 'TRNTYPE'), status: 'Pendente',
    } as OfxTransacao;
  });
  return { conta: tag(texto, 'ACCTID'), banco: tag(texto, 'BANKID'), transacoes };
}
export const dataArquivo = () => hoje().replace(/-/g, '');
export const linhaData = (iso?: string) => dataBR(iso);
