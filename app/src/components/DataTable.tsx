// Tabela padrão com ordenação, paginação e seleção.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { Vazio, cx } from './ui';

export interface Coluna<T> {
  chave: string; titulo: ReactNode; render?: (r: T, i: number) => ReactNode; valor?: (r: T) => string | number;
  ordenavel?: boolean; alinhar?: 'left' | 'center' | 'right'; largura?: string; className?: string;
}

export function DataTable<T extends { id: string }>({ colunas, dados, porPagina = 10, vazio, selecionavel, selecionados, onSelecionar, linhaClasse, compacta, cabecalhoMaiusculo, rodape }: {
  colunas: Coluna<T>[]; dados: T[]; porPagina?: number; vazio?: ReactNode; selecionavel?: boolean; selecionados?: string[];
  onSelecionar?: (ids: string[]) => void; linhaClasse?: (r: T) => string; compacta?: boolean; cabecalhoMaiusculo?: boolean; rodape?: ReactNode;
}) {
  const [ord, setOrd] = useState<{ chave: string; desc: boolean } | null>(null);
  const [pagina, setPagina] = useState(1);
  const ordenados = useMemo(() => {
    if (!ord) return dados;
    const col = colunas.find((c) => c.chave === ord.chave);
    if (!col) return dados;
    const f = col.valor || ((r: T) => String((r as Record<string, unknown>)[col.chave] ?? ''));
    return [...dados].sort((a, b) => {
      const x = f(a), y = f(b);
      const r = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'pt-BR', { numeric: true });
      return ord.desc ? -r : r;
    });
  }, [dados, ord, colunas]);
  const total = ordenados.length;
  const paginas = porPagina ? Math.max(1, Math.ceil(total / porPagina)) : 1;
  useEffect(() => { if (pagina > paginas) setPagina(1); }, [paginas, pagina]);
  const visiveis = porPagina ? ordenados.slice((pagina - 1) * porPagina, pagina * porPagina) : ordenados;
  const sel = new Set(selecionados || []);
  const todos = visiveis.length > 0 && visiveis.every((r) => sel.has(r.id));
  const alternarTodos = () => {
    const ids = new Set(sel);
    visiveis.forEach((r) => (todos ? ids.delete(r.id) : ids.add(r.id)));
    onSelecionar?.([...ids]);
  };
  const al = (a?: string) => (a === 'right' ? 'text-right' : a === 'center' ? 'text-center' : 'text-left');

  return (
    <div>
      <div className="overflow-x-auto rounded-lg border border-linha">
        <table className="w-full text-sm">
          <thead className="bg-painel-2">
            <tr>
              {selecionavel && <th className="w-8 px-3 py-2.5"><input type="checkbox" checked={todos} onChange={alternarTodos} aria-label="Selecionar todos" className="accent-agua" /></th>}
              {colunas.map((c) => (
                <th key={c.chave} style={{ width: c.largura }}
                  className={cx('whitespace-nowrap px-3 py-2.5 text-[11px] font-semibold text-texto-2', al(c.alinhar), cabecalhoMaiusculo && 'uppercase', c.ordenavel && 'cursor-pointer select-none hover:text-texto')}
                  onClick={() => c.ordenavel && setOrd((o) => (o?.chave === c.chave ? (o.desc ? null : { chave: c.chave, desc: true }) : { chave: c.chave, desc: false }))}>
                  <span className={cx('inline-flex items-center gap-1', c.alinhar === 'center' && 'justify-center', c.alinhar === 'right' && 'justify-end')}>
                    {c.titulo}
                    {c.ordenavel && (ord?.chave === c.chave ? (ord.desc ? <ArrowDown size={11} /> : <ArrowUp size={11} />) : <ArrowUpDown size={11} className="opacity-40" />)}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visiveis.map((r, i) => (
              <tr key={r.id} className={cx('border-t border-linha/70 transition-colors hover:bg-white/[.035]', linhaClasse?.(r))}>
                {selecionavel && (
                  <td className="px-3 py-2"><input type="checkbox" className="accent-agua" aria-label="Selecionar linha" checked={sel.has(r.id)}
                    onChange={() => { const ids = new Set(sel); ids.has(r.id) ? ids.delete(r.id) : ids.add(r.id); onSelecionar?.([...ids]); }} /></td>
                )}
                {colunas.map((c) => (
                  <td key={c.chave} className={cx('px-3 text-[13px] text-texto-2', compacta ? 'py-1.5' : 'py-2.5', al(c.alinhar), c.className)}>
                    {c.render ? c.render(r, i) : String((r as Record<string, unknown>)[c.chave] ?? '-')}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          {rodape && <tfoot className="border-t-2 border-linha bg-painel-2 font-semibold text-texto">{rodape}</tfoot>}
        </table>
        {!total && (typeof vazio === 'string' || !vazio ? <Vazio texto={(vazio as string) || 'Nenhum registro encontrado'} /> : vazio)}
      </div>
      {porPagina > 0 && total > porPagina && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-texto-3">
          <span>Mostrando {(pagina - 1) * porPagina + 1} a {Math.min(total, pagina * porPagina)} de {total} registros</span>
          <div className="flex items-center gap-1">
            <button type="button" className="rounded border border-linha px-2.5 py-1 text-texto-2 hover:bg-painel-2 disabled:opacity-40" disabled={pagina === 1} onClick={() => setPagina(pagina - 1)}>Anterior</button>
            {Array.from({ length: paginas }, (_, i) => i + 1).filter((n) => n === 1 || n === paginas || Math.abs(n - pagina) <= 2).map((n, i, arr) => (
              <span key={n} className="flex items-center gap-1">
                {i > 0 && n - arr[i - 1] > 1 && <span>…</span>}
                <button type="button" onClick={() => setPagina(n)} className={cx('min-w-[26px] rounded px-2 py-1', n === pagina ? 'bg-gelo font-semibold text-fundo' : 'border border-linha text-texto-2 hover:bg-painel-2')}>{n}</button>
              </span>
            ))}
            <button type="button" className="rounded border border-linha px-2.5 py-1 text-texto-2 hover:bg-painel-2 disabled:opacity-40" disabled={pagina === paginas} onClick={() => setPagina(pagina + 1)}>Próxima</button>
          </div>
        </div>
      )}
    </div>
  );
}
