// Utilidades de formatação, datas e validação (padrão brasileiro).

export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const brl = (v: number | undefined | null) => moeda.format(Number(v) || 0);
export const num = (v: number, casas = 2) => (Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: casas });
export const round2 = (v: number) => Math.round((Number(v) || 0) * 100) / 100;
export const soma = <T,>(arr: T[], f: (x: T) => number) => round2(arr.reduce((a, x) => a + (Number(f(x)) || 0), 0));

/** Data local de hoje em AAAA-MM-DD */
export const hoje = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const agoraISO = () => new Date().toISOString();
/** AAAA-MM-DD → DD/MM/AAAA */
export const dataBR = (iso?: string) => {
  if (!iso) return '-';
  const [a, m, d] = iso.slice(0, 10).split('-');
  return d && m && a ? `${d}/${m}/${a}` : iso;
};
export const dataHoraBR = (iso?: string) => (iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '-');
/** Aceita DD/MM/AAAA, AAAA-MM-DD, número serial do Excel ou Date e devolve AAAA-MM-DD */
export function paraISO(v: unknown): string {
  if (v == null || v === '') return '';
  if (v instanceof Date && !isNaN(+v)) return v.toISOString().slice(0, 10);
  if (typeof v === 'number') {
    const d = new Date(Math.round((v - 25569) * 86400 * 1000));
    return d.toISOString().slice(0, 10);
  }
  const s = String(v).trim();
  let m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
  if (m) return `${m[3].length === 2 ? '20' + m[3] : m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  return '';
}
export const addDias = (iso: string, dias: number) => {
  const d = new Date(iso + 'T12:00:00');
  d.setDate(d.getDate() + dias);
  return d.toISOString().slice(0, 10);
};
export const addMeses = (iso: string, meses: number) => {
  const d = new Date(iso + 'T12:00:00');
  const dia = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + meses);
  const ultimo = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(dia, ultimo));
  return d.toISOString().slice(0, 10);
};
export const diasEntre = (de: string, ate: string) => Math.round((+new Date(ate + 'T12:00:00') - +new Date(de + 'T12:00:00')) / 86400000);
export const mesAno = (iso: string) => iso.slice(0, 7);
export const nomeMes = (ym: string) => {
  const [a, m] = ym.split('-').map(Number);
  return new Date(a, m - 1, 1).toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' }).replace('.', '');
};
export const dentro = (iso: string, de?: string, ate?: string) => (!de || iso >= de) && (!ate || iso <= ate);

export const digitos = (s: string) => (s || '').replace(/\D/g, '');
export const semAcento = (s: string) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export const contem = (texto: string, busca: string) => !busca || semAcento(texto).includes(semAcento(busca));

export function mascaraCNPJ(v: string) {
  const d = digitos(v).slice(0, 14);
  return d.replace(/^(\d{2})(\d)/, '$1.$2').replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d)/, '.$1/$2').replace(/(\d{4})(\d)/, '$1-$2');
}
export function mascaraCPF(v: string) {
  const d = digitos(v).slice(0, 11);
  return d.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2');
}
export const mascaraDoc = (v: string) => (digitos(v).length <= 11 ? mascaraCPF(v) : mascaraCNPJ(v));
export function mascaraTelefone(v: string) {
  const d = digitos(v).slice(0, 11);
  if (d.length <= 10) return d.replace(/(\d{2})(\d)/, '($1) $2').replace(/(\d{4})(\d)/, '$1-$2');
  return d.replace(/(\d{2})(\d)/, '($1) $2').replace(/(\d{5})(\d)/, '$1-$2');
}
export function validaCNPJ(v: string) {
  const c = digitos(v);
  if (c.length !== 14 || /^(\d)\1+$/.test(c)) return false;
  const calc = (n: number) => {
    const pesos = n === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const s = pesos.reduce((a, p, i) => a + p * +c[i], 0);
    const r = s % 11;
    return r < 2 ? 0 : 11 - r;
  };
  return calc(12) === +c[12] && calc(13) === +c[13];
}
export function validaCPF(v: string) {
  const c = digitos(v);
  if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false;
  const calc = (n: number) => {
    let s = 0;
    for (let i = 0; i < n; i++) s += +c[i] * (n + 1 - i);
    const r = (s * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return calc(9) === +c[9] && calc(10) === +c[10];
}
export const validaDoc = (v: string) => (digitos(v).length === 11 ? validaCPF(v) : validaCNPJ(v));
/** Completa os dígitos verificadores de um CNPJ a partir dos 12 primeiros dígitos */
export function cnpjComDV(base12: string) {
  const c = digitos(base12).slice(0, 12).split('').map(Number);
  const dv = (arr: number[], pesos: number[]) => {
    const r = arr.reduce((a, n, i) => a + n * pesos[i], 0) % 11;
    return r < 2 ? 0 : 11 - r;
  };
  const d1 = dv(c, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  const d2 = dv([...c, d1], [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return mascaraCNPJ(c.join('') + d1 + d2);
}
/** Primeira letra do primeiro e do último nome ("Secretário Bico do Papagaio" → SP) */
export const iniciais = (nome: string) => {
  const p = nome.trim().split(/\s+/).filter(Boolean);
  return ((p[0]?.[0] || 'U') + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase();
};
export const ordenarPor = <T,>(arr: T[], f: (x: T) => string | number, desc = false) =>
  [...arr].sort((a, b) => {
    const x = f(a), y = f(b);
    const r = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'pt-BR', { numeric: true });
    return desc ? -r : r;
  });
export const lerArquivoDataURL = (f: File) =>
  new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result));
    r.onerror = rej;
    r.readAsDataURL(f);
  });
export const lerArquivoTexto = (f: File) =>
  new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result));
    r.onerror = rej;
    r.readAsText(f, 'utf-8');
  });
