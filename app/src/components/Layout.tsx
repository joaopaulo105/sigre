// Estrutura das telas: barra lateral, cabeçalho com notificações e menu do usuário.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell, BookOpen, Building2, ChevronDown, DollarSign, FileText, House, LogOut, Menu, Package, PanelLeftClose, PanelLeftOpen,
  RotateCcw, Settings, Table, Truck, UserCircle, Warehouse, type LucideIcon, DatabaseBackup, Upload,
} from 'lucide-react';
import { useAuth } from '../context/auth';
import { MODULOS } from '../lib/perms';
import { db, useDB } from '../lib/db';
import { semear } from '../lib/seed';
import { addDias, brl, dataBR, hoje, iniciais } from '../lib/format';
import { statusConta } from '../lib/financeiro';
import { contratoIncompleto, pendenciasContrato } from '../lib/planejamento';
import { baixarArquivo } from '../lib/arquivos';
import { lerArquivoTexto } from '../lib/format';
import { cx } from './ui';
import { BlocoDetalhes, Detalhe, Modal, useConfirmar } from './Modal';
import { useToast } from '../context/toast';
import { Ajuda } from './Ajuda';

export const ICONES: Record<string, LucideIcon> = {
  painel: House, produtos: Package, estoque: Warehouse, financeiro: DollarSign, planejamento: Table, contratos: FileText,
  fornecedores: Truck, configuracoes: Settings, contabilidade: BookOpen, patrimonio: Building2,
};

function Notificacoes() {
  const { doEscopo } = useAuth();
  const contas = useDB((s) => s.contasPagar);
  const recursos = useDB((s) => s.recursosReceber);
  const contratos = useDB((s) => s.contratos);
  const nav = useNavigate();
  const [aberto, setAberto] = useState(false);
  const H = hoje();
  const itens = useMemo(() => {
    const l: { texto: string; sub: string; rota: string }[] = [];
    doEscopo(contas).filter((c) => statusConta(c) === 'Pendente' && c.vencimento <= H).forEach((c) =>
      l.push({ texto: c.vencimento === H ? 'Conta vence hoje' : 'Conta vencida', sub: `${c.descricao} • ${brl(c.valor)}`, rota: '/financeiro?aba=pagar' }));
    doEscopo(recursos).filter((r) => statusConta(r) === 'Pendente' && r.dataPrevista === H).forEach((r) =>
      l.push({ texto: 'Recurso previsto para hoje', sub: `${r.descricao} • ${brl(r.valor)}`, rota: '/financeiro?aba=receber' }));
    doEscopo(contratos).filter(contratoIncompleto).forEach((c) =>
      l.push({ texto: 'Contrato para completar', sub: `${db.achar('atas', c.ataId)?.nome || c.numero || 'Sem ATA'} • falta ${pendenciasContrato(c).join(', ')}`, rota: '/contratos' }));
    doEscopo(contratos).filter((c) => !contratoIncompleto(c) && c.fimVigencia >= H && c.fimVigencia <= addDias(H, 15)).forEach((c) =>
      l.push({ texto: 'Contrato expirando', sub: `${c.numero} • até ${dataBR(c.fimVigencia)}`, rota: '/contratos' }));
    return l;
  }, [contas, recursos, contratos, doEscopo, H]);
  return (
    <div className="relative">
      <button type="button" aria-label="Notificações" onClick={() => setAberto(!aberto)} className="relative rounded-full p-2 text-texto-3 hover:bg-painel-2 hover:text-texto">
        <Bell size={18} />
        {itens.length > 0 && <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-fundo">{itens.length}</span>}
      </button>
      {aberto && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setAberto(false)} />
          <div className="absolute right-0 z-40 mt-2 w-80 rounded-xl border border-linha bg-painel-3 shadow-xl shadow-black/40">
            <p className="border-b border-gray-100 px-4 py-2.5 text-sm font-semibold text-navy-900">Notificações</p>
            <div className="max-h-80 overflow-y-auto">
              {itens.length === 0 && <p className="px-4 py-6 text-center text-xs text-gray-400">Nenhuma notificação no momento</p>}
              {itens.map((n, i) => (
                <button key={i} type="button" onClick={() => { setAberto(false); nav(n.rota); }} className="block w-full border-b border-gray-50 px-4 py-2.5 text-left hover:bg-gray-50">
                  <p className="text-xs font-semibold text-gray-800">{n.texto}</p>
                  <p className="text-[11px] text-gray-500">{n.sub}</p>
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function MenuUsuario() {
  const { usuario, perfil, escola, sair } = useAuth();
  const [aberto, setAberto] = useState(false);
  const [perfilAberto, setPerfilAberto] = useState(false);
  const confirmar = useConfirmar();
  const toast = useToast();
  const centrais = useDB((s) => s.centrais);
  if (!usuario) return null;
  const restaurar = async () => {
    setAberto(false);
    if (await confirmar({ titulo: 'Restaurar dados de demonstração', mensagem: 'Todos os dados cadastrados neste navegador serão apagados e substituídos pelos dados de demonstração. Deseja continuar?', confirmar: 'Restaurar' })) {
      db.restaurar(semear);
      toast('Dados de demonstração restaurados');
    }
  };
  const exportarBackup = () => {
    setAberto(false);
    baixarArquivo(db.exportarJSON(), `sigre-backup-${hoje()}.json`, 'application/json');
    toast('Backup exportado', 'sucesso', 'Guarde o arquivo .json: ele contém todos os dados deste navegador.');
  };
  const importarBackup = async (arq?: File) => {
    if (!arq) return;
    if (!(await confirmar({ titulo: 'Importar backup', mensagem: `Os dados atuais deste navegador serão substituídos pelo conteúdo de "${arq.name}". Deseja continuar?`, confirmar: 'Importar' }))) return;
    try {
      const txt = await lerArquivoTexto(arq);
      const dados = JSON.parse(txt);
      if (!dados || !Array.isArray(dados.usuarios) || !Array.isArray(dados.escolas)) throw new Error('Arquivo não é um backup do SIGRE');
      db.importarJSON(txt);
      toast('Backup importado com sucesso!');
    } catch (e) { toast('Não foi possível importar', 'erro', (e as Error).message); }
  };
  const vinculo = escola?.nome || centrais.find((c) => c.id === usuario.centralId)?.nome || 'Todas as escolas';
  return (
    <div className="relative">
      <button type="button" onClick={() => setAberto(!aberto)} className="flex items-center gap-3 rounded-xl border border-linha bg-painel px-3 py-1.5 text-left hover:border-linha-forte hover:bg-painel-2">
        <span className="linha-confluencia flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold text-fundo">{iniciais(usuario.nome)}</span>
        <span className="hidden text-right sm:block">
          <span className="block text-xs font-semibold text-gray-800">{usuario.nome}</span>
          <span className="block text-[10px] text-gray-500">{perfil?.nome}</span>
          <span className="block text-[10px] font-medium text-navy-500">{vinculo}</span>
        </span>
        <ChevronDown size={14} className="text-gray-400" />
      </button>
      {aberto && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setAberto(false)} />
          <div className="absolute right-0 z-40 mt-2 w-64 overflow-hidden rounded-xl border border-linha bg-painel-3 py-1 shadow-xl shadow-black/40">
            <button type="button" onClick={() => { setAberto(false); setPerfilAberto(true); }} className="flex w-full items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"><UserCircle size={15} />Meu perfil</button>
            <button type="button" onClick={exportarBackup} className="flex w-full items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"><DatabaseBackup size={15} />Exportar backup (.json)</button>
            <label className="flex w-full cursor-pointer items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"><Upload size={15} />Importar backup
              <input type="file" accept=".json,application/json" hidden onChange={(e) => { setAberto(false); importarBackup(e.target.files?.[0]); e.target.value = ''; }} /></label>
            <button type="button" onClick={restaurar} className="flex w-full items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"><RotateCcw size={15} />Restaurar dados de demonstração</button>
            <button type="button" onClick={sair} className="flex w-full items-center gap-2 border-t border-gray-100 px-4 py-2 text-sm text-danger hover:bg-red-50"><LogOut size={15} />Sair</button>
          </div>
        </>
      )}
      <Modal aberto={perfilAberto} onFechar={() => setPerfilAberto(false)} titulo="Meu perfil" icone={<UserCircle size={16} />}>
        <BlocoDetalhes titulo="Informações Básicas">
          <Detalhe rotulo="Nome Completo">{usuario.nome}</Detalhe><Detalhe rotulo="E-mail">{usuario.email}</Detalhe>
          <Detalhe rotulo="Matrícula">{usuario.matricula}</Detalhe><Detalhe rotulo="Perfil">{perfil?.nome} (Nível {perfil?.nivel})</Detalhe>
          <Detalhe rotulo="Vinculação">{vinculo}</Detalhe><Detalhe rotulo="Escopo">{perfil?.escopo}</Detalhe>
        </BlocoDetalhes>
      </Modal>
    </div>
  );
}

/** Símbolo do SIGRE: duas correntes que se encontram e seguem juntas */
export function MarcaConfluencia({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={className}>
      <defs><linearGradient id="sigre-marca" x1="2" y1="4" x2="22" y2="20" gradientUnits="userSpaceOnUse"><stop stopColor="#39dabe" /><stop offset="1" stopColor="#6a9cfb" /></linearGradient></defs>
      <path d="M3 5.5c5.5 0 6.5 6.5 11 6.5M3 18.5c5.5 0 6.5-6.5 11-6.5M14 12h7" stroke="url(#sigre-marca)" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export function Layout() {
  const { pode, usuario } = useAuth();
  const loc = useLocation();
  const nav = useNavigate();
  const [recolhido, setRecolhido] = useState(false);
  const [moveis, setMoveis] = useState(false);
  const principal = useRef<HTMLElement>(null);
  useEffect(() => { setMoveis(false); principal.current?.scrollTo(0, 0); }, [loc.pathname]);
  useEffect(() => { if (!usuario) nav('/login'); }, [usuario, nav]);
  const toastLayout = useToast();
  useEffect(() => {
    const aviso = () => toastLayout('Não foi possível salvar no navegador', 'erro', 'O armazenamento local está cheio ou bloqueado. Exporte um backup e evite anexar comprovantes muito grandes.');
    window.addEventListener('sigre-armazenamento-cheio', aviso);
    return () => window.removeEventListener('sigre-armazenamento-cheio', aviso);
  }, [toastLayout]);
  const modulos = MODULOS.filter((m) => m.rota && pode(m.chave, 'sidebar'));
  const atual = MODULOS.find((m) => m.rota && loc.pathname.startsWith(m.rota));
  if (!usuario) return null;

  const lateral = (
    <aside className={cx('flex h-full flex-col border-r border-linha bg-lateral text-white transition-all', recolhido ? 'w-[64px]' : 'w-[228px]')}>
      <div className={cx('flex h-16 items-center border-b border-linha px-4', recolhido ? 'justify-center' : 'justify-between')}>
        {!recolhido && (
          <span className="flex items-center gap-2">
            <MarcaConfluencia className="h-6 w-6" />
            <span className="fonte-marca text-[19px] text-texto">SIGRE</span>
          </span>
        )}
        <button type="button" aria-label={recolhido ? 'Expandir menu' : 'Recolher menu'} onClick={() => setRecolhido(!recolhido)} className="hidden rounded p-1 text-texto-3 hover:bg-white/10 hover:text-texto lg:block">
          {recolhido ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
        </button>
      </div>
      <nav className="flex-1 overflow-y-auto px-2 py-3">
        <div className={cx('space-y-0.5', !recolhido && 'rio')}>
        {modulos.map((m) => {
          const Icone = ICONES[m.chave];
          return (
            <NavLink key={m.chave} to={m.rota} title={m.nome}
              className={({ isActive }) => cx('group relative flex items-center gap-2.5 rounded-lg py-2 text-[13px] transition-colors',
                recolhido ? 'justify-center px-0' : 'pl-[34px] pr-3',
                isActive ? 'nav-ativo font-semibold text-texto' : 'text-texto-2 hover:bg-white/[.04] hover:text-texto')}>
              {!recolhido && <span className="no-rio" aria-hidden />}
              <Icone size={15} />{!recolhido && m.nome}
            </NavLink>
          );
        })}
        </div>
      </nav>
      {!recolhido && <p className="px-4 pb-3 text-[10px] text-texto-3">SIGRE • XTech</p>}
    </aside>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-fundo">
      <div className="hidden lg:block">{lateral}</div>
      {moveis && <div className="fixed inset-0 z-40 lg:hidden"><div className="absolute inset-0 bg-black/60" onClick={() => setMoveis(false)} /><div className="relative h-full w-[228px]">{lateral}</div></div>}
      <div className="brilho-topo flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-3 px-4 py-3 lg:px-6">
          <div className="flex items-center gap-2">
            <button type="button" className="rounded p-1.5 text-texto-2 hover:bg-painel-2 lg:hidden" aria-label="Abrir menu" onClick={() => setMoveis(true)}><Menu size={18} /></button>
            <h1 className="fonte-titulo text-lg font-bold text-texto lg:text-[22px]">{atual?.titulo || 'SIGRE'}</h1>
          </div>
          <div className="flex items-center gap-1 sm:gap-2"><Ajuda modulo={atual?.chave} /><Notificacoes /><MenuUsuario /></div>
        </header>
        <main ref={principal} className="flex-1 overflow-y-auto px-4 pb-10 lg:px-6"><Outlet /></main>
      </div>
    </div>
  );
}

/** Cabeçalho de página: abas + botões à direita */
export function BarraPagina({ esquerda, direita }: { esquerda?: ReactNode; direita?: ReactNode }) {
  return <div className="mb-4 mt-2 flex flex-wrap items-center justify-between gap-3">{esquerda || <span />}{direita && <div className="flex flex-wrap items-center gap-2">{direita}</div>}</div>;
}
