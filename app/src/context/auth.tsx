// Sessão do usuário (login de demonstração enquanto o back-end não está ligado).
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { db, useDB } from '../lib/db';
import { definirAutor } from '../lib/autor';
import { escolasDoUsuario, perfilEfetivo, pode, podeSub } from '../lib/perms';
import type { Acao, Escola, Perfil, Usuario } from '../lib/types';

interface Sessao {
  usuario?: Usuario; perfil?: Perfil; escola?: Escola; escolaId: string; escolasIds: string[];
  entrar: (email: string, senha: string) => string | null; sair: () => void;
  pode: (modulo: string, acao?: Acao) => boolean; podeSub: (modulo: string, sub: string) => boolean;
  doEscopo: <T extends { escolaId?: string }>(lista: T[]) => T[];
}
const Ctx = createContext<Sessao>(null as unknown as Sessao);
export const useAuth = () => useContext(Ctx);
const CHAVE = 'sigre-sessao';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [userId, setUserId] = useState<string | null>(() => { try { return localStorage.getItem(CHAVE); } catch { return null; } });
  const usuarios = useDB((s) => s.usuarios);
  const perfis = useDB((s) => s.perfis);
  const escolas = useDB((s) => s.escolas);
  const valor = useMemo<Sessao>(() => {
    const usuario = usuarios.find((u) => u.id === userId && u.ativo);
    const perfil = perfilEfetivo(usuario, perfis.find((p) => p.chave === usuario?.perfil));
    const escolasIds = escolasDoUsuario(usuario, perfil, escolas);
    const escolaId = usuario?.escolaId || escolasIds[0] || '';
    const escola = escolas.find((e) => e.id === escolaId);
    const conjunto = new Set(escolasIds);
    return {
      usuario, perfil, escola, escolaId, escolasIds,
      entrar: (email, senha) => {
        const u = db.lista('usuarios').find((x) => x.email.toLowerCase() === email.trim().toLowerCase());
        if (!u || u.senha !== senha) return 'E-mail ou senha inválidos.';
        if (!u.ativo) return 'Usuário inativo. Procure o administrador.';
        try { localStorage.setItem(CHAVE, u.id); } catch { /* sem armazenamento */ }
        setUserId(u.id);
        return null;
      },
      sair: () => { try { localStorage.removeItem(CHAVE); } catch { /* */ } setUserId(null); },
      pode: (m, a) => pode(perfil, m, a),
      podeSub: (m, s) => podeSub(perfil, m, s),
      doEscopo: (lista) => (perfil?.escopo === 'global' ? lista : lista.filter((r) => !r.escolaId || conjunto.has(r.escolaId))),
    };
  }, [userId, usuarios, perfis, escolas]);
  useEffect(() => definirAutor(valor.usuario?.nome), [valor.usuario?.nome]);
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}
