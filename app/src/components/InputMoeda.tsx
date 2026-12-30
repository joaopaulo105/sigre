// Campo de valor em reais: o usuário digita 5000 e o campo mostra 5.000,00.
import { useLayoutEffect, useRef, useState, type ClipboardEvent, type InputHTMLAttributes } from 'react';
import { Input, cx } from './ui';

const milhar = (inteiros: string) => inteiros.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
/** "5000,5" → "5.000,5" (formato enquanto digita) */
function formatar(texto: string, negativo: boolean) {
  const sinal = negativo && texto.trim().startsWith('-') ? '-' : '';
  const limpo = texto.replace(/[^\d,]/g, '');
  const [int, ...dec] = limpo.split(',');
  const decimais = dec.join('').slice(0, 2);
  return sinal + milhar(int || (dec.length ? '0' : '')) + (dec.length ? `,${decimais}` : '');
}
/** "5.000,50" → "5000.50" (texto numérico usado pelos formulários; vazio continua vazio) */
const paraNumero = (texto: string) => {
  const t = texto.replace(/\./g, '').replace(',', '.').replace(/\.$/, '');
  return t === '-' ? '' : t;
};
/** 5000 → "5.000,00" (formato ao sair do campo) */
export const moedaCampo = (v: string | number | undefined) =>
  v === '' || v === undefined || Number.isNaN(Number(v)) ? '' : Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** Valor colado: aceita 5000, 5.000,00, 5000.50 e "R$ 5.000,00" */
function lerColado(texto: string) {
  const t = texto.replace(/[^\d.,-]/g, '');
  return /^-?\d+\.\d{1,2}$/.test(t) ? t.replace('.', ',') : t;
}

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> & {
  value: string | number; onValor: (v: string) => void;
  /** Aceita valor negativo (saldo inicial de conta bancária) */
  negativo?: boolean;
  /** Mostra o campo vazio quando o valor é zero (itens de tabela) */
  zeroVazio?: boolean;
};
export function InputMoeda({ value, onValor, negativo = false, zeroVazio, className, placeholder = '0,00', ...p }: Props) {
  const ref = useRef<HTMLInputElement>(null);
  const cursor = useRef<number | null>(null); // caracteres à direita do cursor, para ele não pular ao formatar
  const entrou = useRef(false); // acabou de receber o foco: o clique seleciona o valor inteiro, para digitar por cima
  const [digitando, setDigitando] = useState<string | null>(null);
  const exibido = digitando ?? (zeroVazio && !Number(value) ? '' : moedaCampo(value));
  useLayoutEffect(() => {
    if (cursor.current === null || !ref.current) return;
    const pos = Math.max(0, ref.current.value.length - cursor.current);
    ref.current.setSelectionRange(pos, pos);
    cursor.current = null;
  });
  function mudar(texto: string, direita: number) {
    // Ponto do teclado numérico no fim do valor vale como vírgula
    const ajustado = texto.endsWith('.') && texto.slice(0, -1) === exibido && !exibido.includes(',') ? `${texto.slice(0, -1)},` : texto;
    const novo = formatar(ajustado, negativo);
    cursor.current = direita;
    setDigitando(novo);
    onValor(paraNumero(novo));
  }
  function colar(e: ClipboardEvent<HTMLInputElement>) {
    e.preventDefault();
    const el = e.currentTarget, ini = el.selectionStart ?? 0, fim = el.selectionEnd ?? 0;
    const colado = lerColado(e.clipboardData.getData('text'));
    const tudo = ini === 0 && fim === el.value.length;
    mudar(tudo ? colado : el.value.slice(0, ini) + colado + el.value.slice(fim), el.value.length - fim);
  }
  return (
    <Input {...p} ref={ref} type="text" inputMode="decimal" autoComplete="off" placeholder={placeholder} className={cx('tabular-nums', className)} value={exibido}
      onFocus={(e) => { setDigitando(exibido); entrou.current = true; e.currentTarget.select(); p.onFocus?.(e); }}
      onClick={(e) => { if (entrou.current) e.currentTarget.select(); entrou.current = false; p.onClick?.(e); }}
      onKeyDown={(e) => { entrou.current = false; p.onKeyDown?.(e); }}
      onChange={(e) => mudar(e.target.value, e.target.value.length - (e.target.selectionStart ?? e.target.value.length))}
      onPaste={colar}
      onBlur={(e) => { setDigitando(null); p.onBlur?.(e); }} />
  );
}
