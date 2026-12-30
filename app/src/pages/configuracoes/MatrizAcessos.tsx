// Tabela compacta de acessos (módulo x ação), usada nos acessos próprios de cada usuário.
import { MODULOS, alternarAcesso, pode } from '../../lib/perms';
import type { Acao, Perfil, PermModulo } from '../../lib/types';
import { cx } from '../../components/ui';

const ACOES: { chave: Acao; nome: string }[] = [
  { chave: 'sidebar', nome: 'Menu' }, { chave: 'visualizar', nome: 'Visualizar' }, { chave: 'cadastrar', nome: 'Cadastrar' }, { chave: 'editar', nome: 'Editar' }, { chave: 'excluir', nome: 'Excluir' },
];

export function MatrizAcessos({ matriz, onChange, limite }: { matriz: Record<string, PermModulo>; onChange: (m: Record<string, PermModulo>) => void; limite?: Perfil }) {
  const mudar = (mod: string, acao: Acao | `sub:${string}`, v: boolean) => onChange(alternarAcesso(matriz, mod, acao, v));
  return (
    <div className="overflow-x-auto rounded-md border border-gray-200">
      <table className="w-full text-xs">
        <thead className="bg-gray-50 text-gray-600"><tr><th className="p-2 text-left">Módulo</th>{ACOES.map((a) => <th key={a.chave} className="p-2">{a.nome}</th>)}</tr></thead>
        <tbody>
          {MODULOS.map((m) => {
            const p = matriz[m.chave];
            return (
              <tr key={m.chave} className="border-t border-gray-100">
                <td className="p-2">
                  <span className="font-medium text-gray-800">{m.nome}</span>
                  {m.subs && p.sidebar && (
                    <span className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
                      {m.subs.map((s) => (
                        <label key={s.chave} className="inline-flex cursor-pointer items-center gap-1 text-[11px] text-gray-600">
                          <input type="checkbox" className="accent-agua" checked={p.subs?.[s.chave] !== false} onChange={(e) => mudar(m.chave, `sub:${s.chave}`, e.target.checked)} />{s.nome}
                        </label>
                      ))}
                    </span>
                  )}
                </td>
                {ACOES.map((a) => {
                  const travado = !!limite && !pode(limite, m.chave, a.chave);
                  return (
                    <td key={a.chave} className="p-2 text-center">
                      <input type="checkbox" aria-label={`${a.nome} ${m.nome}`} disabled={travado} title={travado ? 'Você não tem este acesso para conceder' : undefined}
                        className={cx('h-4 w-4 accent-agua', travado && 'cursor-not-allowed opacity-40')} checked={p[a.chave]} onChange={(e) => mudar(m.chave, a.chave, e.target.checked)} />
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
