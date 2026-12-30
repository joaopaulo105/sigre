// Avisos rápidos no canto da tela ("CSV exportado com sucesso!" etc.).
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { CircleCheck, CircleX, Info, X } from 'lucide-react';
import { ErroRegra } from '../lib/erros';

type Tipo = 'sucesso' | 'erro' | 'info';
interface Aviso { id: number; tipo: Tipo; texto: string; sub?: string }
type Fn = (texto: string, tipo?: Tipo, sub?: string) => void;
const Ctx = createContext<Fn>(() => {});
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const toast = useCallback<Fn>((texto, tipo = 'sucesso', sub) => {
    const id = Date.now() + Math.random();
    setAvisos((a) => [...a, { id, tipo, texto, sub }]);
    setTimeout(() => setAvisos((a) => a.filter((x) => x.id !== id)), 4200);
  }, []);
  // Regras de negócio que barram uma operação (ex.: exercício encerrado) aparecem como aviso em qualquer tela
  useEffect(() => {
    const mostrar = (ev: Event, erro: unknown) => {
      if (!(erro instanceof ErroRegra)) return;
      ev.preventDefault();
      toast(erro.message, 'erro', erro.detalhe);
    };
    const erro = (ev: ErrorEvent) => mostrar(ev, ev.error);
    const promessa = (ev: PromiseRejectionEvent) => mostrar(ev, ev.reason);
    window.addEventListener('error', erro);
    window.addEventListener('unhandledrejection', promessa);
    return () => { window.removeEventListener('error', erro); window.removeEventListener('unhandledrejection', promessa); };
  }, [toast]);
  return (
    <Ctx.Provider value={toast}>
      {children}
      <div className="pointer-events-none fixed right-4 top-4 z-[60] flex w-80 flex-col gap-2">
        {avisos.map((a) => (
          <div key={a.id} className="pointer-events-auto flex items-start gap-2 rounded-xl border border-linha bg-painel-3 px-3 py-2.5 shadow-xl shadow-black/40">
            {a.tipo === 'sucesso' ? <CircleCheck size={18} className="text-ok" /> : a.tipo === 'erro' ? <CircleX size={18} className="text-danger" /> : <Info size={18} className="text-blue-700" />}
            <div className="flex-1 text-sm"><p className="font-medium text-texto">{a.texto}</p>{a.sub && <p className="text-xs text-texto-3">{a.sub}</p>}</div>
            <button type="button" aria-label="Fechar aviso" onClick={() => setAvisos((x) => x.filter((y) => y.id !== a.id))} className="text-texto-3 hover:text-texto"><X size={14} /></button>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
