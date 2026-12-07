import { useCallback, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

/** Aba ativa guardada na URL (?aba=...), como no sistema original */
export function useAba<T extends string>(padrao: T): [T, (a: T) => void] {
  const [params, setParams] = useSearchParams();
  const aba = (params.get('aba') as T) || padrao;
  const set = useCallback((a: T) => setParams((p) => { const n = new URLSearchParams(p); n.set('aba', a); return n; }, { replace: true }), [setParams]);
  return [aba, set];
}

/** Estado de formulário simples: valores + alterar campo */
export function useForm<T extends object>(inicial: T) {
  const [v, setV] = useState<T>(inicial);
  const set = useCallback(<K extends keyof T>(k: K, valor: T[K]) => setV((x) => ({ ...x, [k]: valor })), []);
  return { v, set, setV, reset: (n: T = inicial) => setV(n) };
}

/** Controla qual modal está aberto e com qual registro */
export function useModal<T = string>() {
  const [estado, setEstado] = useState<{ tipo: string; dado?: T } | null>(null);
  return {
    aberto: (tipo: string) => estado?.tipo === tipo,
    dado: estado?.dado,
    abrir: (tipo: string, dado?: T) => setEstado({ tipo, dado }),
    fechar: () => setEstado(null),
  };
}
