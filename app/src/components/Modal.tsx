// Janelas modais, confirmação e blocos de detalhes.
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, TriangleAlert, X } from 'lucide-react';
import { Button, cx } from './ui';

const TAMANHOS = { sm: 'max-w-md', md: 'max-w-2xl', lg: 'max-w-3xl', xl: 'max-w-5xl', full: 'max-w-7xl' };

export function Modal({ aberto, onFechar, titulo, icone, tamanho = 'md', children, rodape, cabecalhoClaro }: {
  aberto: boolean; onFechar: () => void; titulo: ReactNode; icone?: ReactNode; tamanho?: keyof typeof TAMANHOS;
  children: ReactNode; rodape?: ReactNode; cabecalhoClaro?: boolean;
}) {
  useEffect(() => {
    if (!aberto) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onFechar();
    document.addEventListener('keydown', esc);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', esc); document.body.style.overflow = ''; };
  }, [aberto, onFechar]);
  if (!aberto) return null;
  return (
    <div className="fixed inset-0 z-50 !m-0 flex items-start justify-center overflow-y-auto bg-[#010a14]/75 p-4 pt-[6vh] backdrop-blur-[2px]" onMouseDown={(e) => e.target === e.currentTarget && onFechar()}>
      <div role="dialog" aria-modal="true" className={cx('relative flex max-h-[88vh] w-full flex-col overflow-hidden rounded-xl border border-linha bg-painel shadow-2xl shadow-black/50', TAMANHOS[tamanho])}>
        <span className="linha-confluencia absolute inset-x-0 top-0 h-[2px]" aria-hidden />
        <header className={cx('flex items-center justify-between border-b border-linha px-5 py-3 text-texto', !cabecalhoClaro && 'bg-painel-2')}>
          <h2 className="flex items-center gap-2 text-sm font-semibold">{icone}{titulo}</h2>
          <button type="button" onClick={onFechar} aria-label="Fechar" className="rounded p-1 text-texto-3 hover:bg-white/10 hover:text-texto"><X size={16} /></button>
        </header>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {rodape && <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-linha bg-painel px-5 py-3">{rodape}</footer>}
      </div>
    </div>
  );
}
/** Rodapé padrão: Cancelar + botão principal */
export function RodapeForm({ onCancelar, onSalvar, salvarTexto = 'Salvar', desabilitado, extra }: { onCancelar: () => void; onSalvar?: () => void; salvarTexto?: string; desabilitado?: boolean; extra?: ReactNode }) {
  return (
    <>
      {extra}
      <Button variant="light" icon={<X size={14} />} onClick={onCancelar}>Cancelar</Button>
      {onSalvar && <Button icon={<Check size={14} />} onClick={onSalvar} disabled={desabilitado}>{salvarTexto}</Button>}
    </>
  );
}

/** Caixa cinza com rótulo e valor (telas de detalhes) */
export function Detalhe({ rotulo, children, className }: { rotulo: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cx('rounded-md border border-linha bg-fundo/60 px-3 py-2', className)}>
      <p className="text-[11px] text-texto-3">{rotulo}</p>
      <div className="mt-0.5 break-words text-sm font-medium text-texto">{children || '-'}</div>
    </div>
  );
}
export const BlocoDetalhes = ({ titulo, children, cols = 2 }: { titulo: ReactNode; children: ReactNode; cols?: 1 | 2 | 3 | 4 }) => (
  <div className="mb-4">
    <h3 className="mb-2 text-sm font-semibold text-texto">{titulo}</h3>
    <div className={cx('grid gap-2', { 1: 'grid-cols-1', 2: 'grid-cols-1 sm:grid-cols-2', 3: 'grid-cols-1 sm:grid-cols-3', 4: 'grid-cols-2 sm:grid-cols-4' }[cols])}>{children}</div>
  </div>
);

// ---------- confirmação ----------
type Pedido = { titulo: string; mensagem: ReactNode; confirmar?: string; perigo?: boolean };
const Ctx = createContext<(p: Pedido) => Promise<boolean>>(async () => false);
export const useConfirmar = () => useContext(Ctx);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [pedido, setPedido] = useState<Pedido | null>(null);
  const resolver = useRef<(v: boolean) => void>();
  const confirmar = useCallback((p: Pedido) => new Promise<boolean>((res) => { resolver.current = res; setPedido(p); }), []);
  const fechar = (v: boolean) => { resolver.current?.(v); setPedido(null); };
  return (
    <Ctx.Provider value={confirmar}>
      {children}
      {pedido && (
        <Modal aberto titulo={pedido.titulo} tamanho="sm" onFechar={() => fechar(false)} icone={<TriangleAlert size={16} />}
          rodape={<><Button variant="light" onClick={() => fechar(false)}>Cancelar</Button>
            <Button variant={pedido.perigo === false ? 'primary' : 'danger'} onClick={() => fechar(true)}>{pedido.confirmar || 'Confirmar'}</Button></>}>
          <div className="text-sm text-texto-2">{pedido.mensagem}</div>
        </Modal>
      )}
    </Ctx.Provider>
  );
}
