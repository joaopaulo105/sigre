// Componentes visuais do SIGRE (tema escuro "Confluência", ver tailwind.config.js).
import { forwardRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { CircleCheck, Eye, Inbox, LoaderCircle, Pencil, Trash2, TriangleAlert, Info } from 'lucide-react';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

// Ação principal em "gelo" (claro sobre o azul); as demais são tons suaves da própria cor
const VARIANTES = {
  primary: 'border border-gelo bg-gelo text-fundo hover:border-white hover:bg-white',
  success: 'border border-green-300 bg-green-50 text-green-700 hover:bg-green-100 hover:text-green-800',
  danger: 'border border-red-300 bg-red-50 text-red-700 hover:bg-red-100 hover:text-red-800',
  blue: 'border border-blue-300 bg-blue-50 text-blue-700 hover:bg-blue-100 hover:text-blue-800',
  orange: 'border border-orange-300 bg-orange-50 text-orange-700 hover:bg-orange-100 hover:text-orange-800',
  gray: 'border border-gray-300 bg-gray-100 text-gray-800 hover:bg-gray-200',
  light: 'border border-linha bg-painel-2 text-texto-2 hover:bg-painel-3 hover:text-texto',
  outline: 'border border-linha-forte bg-transparent text-texto hover:bg-painel-2',
  ghost: 'text-texto-2 hover:bg-painel-2 hover:text-texto',
};
type Variante = keyof typeof VARIANTES;

export function Button({ variant = 'primary', size = 'md', icon, children, className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variante; size?: 'sm' | 'md'; icon?: ReactNode }) {
  return (
    <button type="button" {...p}
      className={cx('inline-flex items-center justify-center gap-1.5 rounded-md font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap',
        size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm', VARIANTES[variant], className)}>
      {icon}{children}
    </button>
  );
}

// Botões de ação das tabelas: fundo escuro com um toque da cor de cada ação
const ACOES = {
  view: 'bg-navy-50 text-navy-700 ring-1 ring-inset ring-navy-200 hover:bg-navy-100',
  blue: 'bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-200 hover:bg-blue-100',
  edit: 'bg-yellow-50 text-yellow-700 ring-1 ring-inset ring-yellow-300 hover:bg-yellow-100',
  delete: 'bg-red-50 text-red-600 ring-1 ring-inset ring-red-200 hover:bg-red-100',
  pay: 'bg-green-50 text-green-700 ring-1 ring-inset ring-green-200 hover:bg-green-100',
  orange: 'bg-orange-50 text-orange-700 ring-1 ring-inset ring-orange-200 hover:bg-orange-100',
  navy: 'bg-gelo text-fundo hover:bg-white',
  gray: 'bg-gray-100 text-gray-700 ring-1 ring-inset ring-gray-300 hover:bg-gray-200',
  red: 'bg-red-50 text-red-700 ring-1 ring-inset ring-red-300 hover:bg-red-100',
  // PDF em lilás, para não se confundir com excluir
  pdf: 'bg-purple-50 text-purple-700 ring-1 ring-inset ring-purple-200 hover:bg-purple-100',
};
export function IconBtn({ tone = 'view', title, children, className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: keyof typeof ACOES; title: string }) {
  return (
    <button type="button" title={title} aria-label={title} {...p}
      className={cx('inline-flex h-[26px] w-[26px] items-center justify-center rounded transition disabled:opacity-40', ACOES[tone], className)}>
      {children}
    </button>
  );
}
/** Botões padrão de ações da tabela: ver, editar, excluir */
export function Acoes({ onVer, onEditar, onExcluir, children }: { onVer?: () => void; onEditar?: () => void; onExcluir?: () => void; children?: ReactNode }) {
  return (
    <div className="flex items-center justify-center gap-1.5">
      {onVer && <IconBtn tone="view" title="Visualizar" onClick={onVer}><Eye size={14} /></IconBtn>}
      {onEditar && <IconBtn tone="edit" title="Editar" onClick={onEditar}><Pencil size={13} /></IconBtn>}
      {onExcluir && <IconBtn tone="delete" title="Excluir" onClick={onExcluir}><Trash2 size={13} /></IconBtn>}
      {children}
    </div>
  );
}

export function Card({ children, className, title, subtitle, actions, icon }: { children?: ReactNode; className?: string; title?: ReactNode; subtitle?: ReactNode; actions?: ReactNode; icon?: ReactNode }) {
  return (
    <section className={cx('rounded-xl border border-linha bg-painel', className)}>
      {(title || actions) && (
        <div className="flex flex-wrap items-start justify-between gap-3 px-5 pt-4">
          <div>
            {title && <h2 className="flex items-center gap-2 text-[15px] font-semibold text-texto">{icon}{title}</h2>}
            {subtitle && <p className="mt-0.5 text-xs text-texto-3">{subtitle}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className={cx(title || actions ? 'p-5 pt-4' : 'p-5')}>{children}</div>
    </section>
  );
}

// Selos de situação: fundo escuro tingido, borda e texto na cor da situação
const TONS = {
  yellow: 'bg-yellow-50 text-yellow-800 border-yellow-300', green: 'bg-green-50 text-green-700 border-green-300',
  red: 'bg-red-50 text-red-700 border-red-300', blue: 'bg-blue-50 text-blue-700 border-blue-300', gray: 'bg-gray-50 text-gray-600 border-gray-300',
  purple: 'bg-purple-50 text-purple-700 border-purple-300', orange: 'bg-orange-50 text-orange-700 border-orange-300', navy: 'bg-gelo text-fundo border-gelo',
};
export type Tom = keyof typeof TONS;
export function Badge({ tone = 'gray', children, className, icon }: { tone?: Tom; children: ReactNode; className?: string; icon?: ReactNode }) {
  return <span className={cx('inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-1.5 py-px text-[11px] font-semibold', TONS[tone], className)}>{icon}{children}</span>;
}
// Dinheiro que entra fica em azul e o que sai em coral, como no extrato bancário.
// Verde-água é reservado para situação concluída (pago, aprovado, conciliado).
export const tomStatus = (s: string): Tom =>
  ({ Pendente: 'yellow', Pago: 'green', Recebido: 'green', Conciliado: 'green', Ativo: 'green', Aprovado: 'green', Vigente: 'green', Verificado: 'green', Concluída: 'green', Processado: 'green',
    Inativo: 'red', Expirado: 'red', Baixado: 'red', Vencido: 'red', 'Não Localizado': 'red', Erro: 'red', Expirando: 'yellow', Livre: 'blue', Vinculada: 'purple',
    Crédito: 'blue', Débito: 'red', Entrada: 'blue', Saída: 'red', Automático: 'purple', Manual: 'gray' } as Record<string, Tom>)[s] || 'gray';
export const StatusBadge = ({ s }: { s: string }) => <Badge tone={tomStatus(s)}>{s}</Badge>;

const campoBase = 'rounded-md border border-linha-forte bg-fundo px-3 py-2 text-sm text-texto placeholder:text-texto-3/80 focus:border-agua focus:outline-none focus:ring-2 focus:ring-agua/25 disabled:border-linha disabled:bg-painel-2 disabled:text-texto-3';
/** Usa largura total, a menos que a tela informe uma largura própria (w-40, w-56...) */
const campo = (className?: string) => cx(campoBase, !/(^|\s)(w-|min-w-|flex-1)/.test(className || '') && 'w-full', className);
/** Mesma altura para texto, data e lista, para os campos de uma linha ficarem alinhados */
const altura = (className?: string) => !/(^|\s)(py-|h-)/.test(className || '') && 'h-[38px]';
export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(({ className, ...p }, ref) => <input ref={ref} {...p} className={cx(campo(className), altura(className))} />);
export const Select = ({ className, children, placeholder, ...p }: SelectHTMLAttributes<HTMLSelectElement> & { placeholder?: string }) => (
  <select {...p} className={cx(campo(className), altura(className), 'pr-8')}>
    {placeholder !== undefined && <option value="">{placeholder}</option>}
    {children}
  </select>
);
export const Textarea = ({ className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea rows={3} {...p} className={cx(campo(className), 'resize-y')} />;

export function Field({ label, required, hint, error, children, className }: { label?: ReactNode; required?: boolean; hint?: ReactNode; error?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cx('block', className)}>
      {label && <span className="mb-1 block text-xs font-semibold text-texto-2">{label}{required && <span className="text-danger"> *</span>}</span>}
      {children}
      {error ? <span className="mt-1 block text-[11px] text-danger">{error}</span> : hint && <span className="mt-1 block text-[11px] text-texto-3">{hint}</span>}
    </label>
  );
}
export function Checkbox({ label, checked, onChange, hint, disabled }: { label: ReactNode; checked: boolean; onChange: (v: boolean) => void; hint?: ReactNode; disabled?: boolean }) {
  return (
    <label className={cx('flex items-start gap-2 text-sm text-texto-2', disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer')}>
      <input type="checkbox" disabled={disabled} className="mt-0.5 h-4 w-4 rounded border-gray-300 accent-agua" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span><span className="font-medium text-texto">{label}</span>{hint && <span className="block text-[11px] text-texto-3">{hint}</span>}</span>
    </label>
  );
}
export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label?: string; disabled?: boolean }) {
  return (
    <label className={cx('inline-flex items-center gap-2 text-[11px] text-texto-2', disabled ? 'opacity-50' : 'cursor-pointer')}>
      {label && <span className="min-w-[58px] text-right">{label}:</span>}
      <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)}
        className={cx('relative h-5 w-9 rounded-full border transition', checked ? 'border-agua bg-agua' : 'border-linha-forte bg-painel-2')}>
        <span className={cx('absolute top-[1px] h-4 w-4 rounded-full shadow transition', checked ? 'left-[17px] bg-fundo' : 'left-[1px] bg-texto-3')} />
      </button>
    </label>
  );
}

export function Tabs<T extends string>({ abas, ativa, onChange, className }: { abas: { id: T; label: ReactNode; count?: number }[]; ativa: T; onChange: (id: T) => void; className?: string }) {
  return (
    <div className={cx('flex flex-wrap gap-1', className)} role="tablist">
      {abas.map((a) => (
        <button key={a.id} role="tab" aria-selected={ativa === a.id} type="button" onClick={() => onChange(a.id)}
          className={cx('inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition',
            ativa === a.id ? 'border border-gelo bg-gelo text-fundo' : 'border border-linha bg-painel text-texto-2 hover:border-linha-forte hover:text-texto')}>
          {a.label}
          {a.count !== undefined && <span className={cx('rounded-full px-1.5 text-[10px]', ativa === a.id ? 'bg-fundo/10 text-fundo' : 'bg-gray-100 text-gray-700')}>{a.count}</span>}
        </button>
      ))}
    </div>
  );
}
/** Abas com sublinhado (usadas dentro de cartões) */
export function SubTabs<T extends string>({ abas, ativa, onChange }: { abas: { id: T; label: ReactNode; count?: number; icon?: ReactNode }[]; ativa: T; onChange: (id: T) => void }) {
  return (
    <div className="mb-4 flex flex-wrap gap-4 border-b border-linha">
      {abas.map((a) => (
        <button key={a.id} type="button" onClick={() => onChange(a.id)}
          className={cx('-mb-px inline-flex items-center gap-1.5 border-b-2 px-1 pb-2 text-xs font-semibold', ativa === a.id ? 'border-agua text-texto' : 'border-transparent text-texto-3 hover:text-texto')}>
          {a.icon}{a.label}{a.count !== undefined && <span className="rounded-full bg-gray-100 px-1.5 text-[10px] text-gray-700">{a.count}</span>}
        </button>
      ))}
    </div>
  );
}

const CORES_STAT = {
  white: 'bg-painel border-linha', orange: 'bg-orange-50 border-orange-200', blue: 'bg-blue-50 border-blue-200', red: 'bg-red-50 border-red-200',
  green: 'bg-green-50 border-green-200', purple: 'bg-purple-50 border-purple-200', yellow: 'bg-yellow-50 border-yellow-200', gray: 'bg-gray-50 border-gray-200',
};
const TEXTO_STAT = { white: 'text-texto', orange: 'text-orange-700', blue: 'text-blue-700', red: 'text-red-700', green: 'text-green-700', purple: 'text-purple-700', yellow: 'text-yellow-700', gray: 'text-gray-800' };
export function StatCard({ titulo, valor, sub, icon, cor = 'white', className, onClick }: { titulo: ReactNode; valor: ReactNode; sub?: ReactNode; icon?: ReactNode; cor?: keyof typeof CORES_STAT; className?: string; onClick?: () => void }) {
  return (
    <div onClick={onClick} className={cx('rounded-xl border p-4', CORES_STAT[cor], onClick && 'cursor-pointer transition-colors hover:border-linha-forte', className)}>
      <div className="flex items-start justify-between gap-2">
        <p className={cx('text-xs font-semibold', cor === 'white' ? 'text-texto-2' : TEXTO_STAT[cor])}>{titulo}</p>
        {icon && <span className={TEXTO_STAT[cor]}>{icon}</span>}
      </div>
      <p className={cx('fonte-titulo mt-2 text-xl font-bold tabular-nums', TEXTO_STAT[cor])}>{valor}</p>
      {sub && <p className={cx('mt-1 text-[11px]', cor === 'white' ? 'text-texto-3' : TEXTO_STAT[cor])}>{sub}</p>}
    </div>
  );
}
/** Mini-cartão centralizado (usado em resumos de conciliação, inventário etc.) */
export function MiniStat({ rotulo, valor, cor = 'gray' }: { rotulo: ReactNode; valor: ReactNode; cor?: keyof typeof CORES_STAT }) {
  return (
    <div className={cx('rounded-lg border px-3 py-2.5 text-center', CORES_STAT[cor])}>
      <p className={cx('text-[11px]', TEXTO_STAT[cor])}>{rotulo}</p>
      <p className={cx('mt-0.5 text-sm font-bold', TEXTO_STAT[cor])}>{valor}</p>
    </div>
  );
}

export function Vazio({ texto = 'Nenhum registro encontrado', sub, icon }: { texto?: string; sub?: string; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center py-10 text-center text-texto-3">
      {icon || <Inbox size={30} strokeWidth={1.4} />}
      <p className="mt-2 text-xs">{texto}</p>
      {sub && <p className="text-[11px]">{sub}</p>}
    </div>
  );
}
export const Carregando = ({ texto = 'Carregando...' }: { texto?: string }) => (
  <div className="flex items-center justify-center gap-2 py-8 text-xs text-texto-3"><LoaderCircle size={16} className="animate-spin" />{texto}</div>
);

const AVISOS = {
  info: ['bg-blue-50 border-blue-200 text-blue-800', Info], warn: ['bg-yellow-50 border-yellow-200 text-yellow-800', TriangleAlert],
  ok: ['bg-green-50 border-green-200 text-green-800', CircleCheck], erro: ['bg-red-50 border-red-200 text-red-700', TriangleAlert],
} as const;
export function Aviso({ tipo = 'info', titulo, children, className }: { tipo?: keyof typeof AVISOS; titulo?: ReactNode; children?: ReactNode; className?: string }) {
  const [cls, Icone] = AVISOS[tipo];
  return (
    <div className={cx('flex gap-2 rounded-md border px-3 py-2 text-xs', cls, className)}>
      <Icone size={15} className="mt-px shrink-0" />
      <div>{titulo && <p className="font-semibold">{titulo}</p>}{children}</div>
    </div>
  );
}
export const Grid = ({ cols = 2, children, className }: { cols?: 1 | 2 | 3 | 4 | 5 | 6; children: ReactNode; className?: string }) => (
  <div className={cx('grid gap-4', { 1: 'grid-cols-1', 2: 'grid-cols-1 md:grid-cols-2', 3: 'grid-cols-1 md:grid-cols-3', 4: 'grid-cols-2 md:grid-cols-4', 5: 'grid-cols-2 md:grid-cols-5', 6: 'grid-cols-2 md:grid-cols-3 xl:grid-cols-6' }[cols], className)}>{children}</div>
);
export const Secao = ({ titulo, children, className, acoes }: { titulo: ReactNode; children: ReactNode; className?: string; acoes?: ReactNode }) => (
  <div className={className}>
    <div className="mb-2 flex items-center justify-between"><h3 className="text-sm font-semibold text-texto">{titulo}</h3>{acoes}</div>
    {children}
  </div>
);
/** Barra de filtros padrão */
export const Filtros = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div className={cx('mb-4 flex flex-wrap items-end gap-2 [&>*]:min-w-[140px] [&>input]:w-auto [&>input]:max-w-[240px] [&>input]:flex-1 [&>select]:w-auto [&>select]:max-w-[260px] [&>select]:flex-1', className)}>{children}</div>
);
export function Progresso({ valor, cor = 'bg-ok' }: { valor: number; cor?: string }) {
  return <div className="h-2 w-full overflow-hidden rounded-full bg-gray-100"><div className={cx('h-full rounded-full transition-all', cor)} style={{ width: `${Math.max(0, Math.min(100, valor))}%` }} /></div>;
}
