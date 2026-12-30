// Ajuda passo a passo: destaca na própria tela o botão ou campo de cada etapa.
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ChevronRight, CircleHelp, CirclePlay, X } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { AJUDA, type GuiaAjuda, type PassoAjuda } from '../lib/ajuda';
import { Button, cx } from './ui';

const CARTAO = 340; // largura do cartão de explicação
const visivel = (el: Element) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
const texto = (el: Element) => (el.textContent || '').replace(/\s+/g, ' ').trim();

/** Acha na tela o que o passo descreve. Com janela aberta, procura primeiro dentro dela. */
function localizar(p: PassoAjuda): HTMLElement | null {
  const dialogos = [...document.querySelectorAll<HTMLElement>('[role="dialog"]')].filter((d) => !d.closest('[data-tour]'));
  const areas: ParentNode[] = [...dialogos.reverse(), document.querySelector('main') || document.body, document.body];
  if (p.alvo) return [...document.querySelectorAll<HTMLElement>(p.alvo)].find((e) => visivel(e) && !e.closest('[data-tour]')) || null;
  for (const area of areas) {
    if (p.botao) {
      const bs = [...area.querySelectorAll<HTMLElement>('button, label.cursor-pointer')].filter((b) => visivel(b) && !b.closest('[data-tour]'));
      const b = bs.find((x) => texto(x) === p.botao) || bs.find((x) => texto(x).startsWith(p.botao!)) || bs.find((x) => x.title === p.botao);
      if (b) return b;
    }
    if (p.campo) {
      const l = [...area.querySelectorAll<HTMLElement>('label')].filter(visivel).find((x) => texto(x.querySelector('span') || x).startsWith(p.campo!));
      if (l) return l;
    }
  }
  return null;
}

/** O alvo está atrás de uma janela aberta? Aí o passo só explica, e destaca quando a janela fechar. */
const atrasDeJanela = (el: HTMLElement) => { const ds = [...document.querySelectorAll('[role="dialog"]')]; return ds.length > 0 && !ds.some((d) => d.contains(el)); };

type Caixa = { x: number; y: number; w: number; h: number };
function Passeio({ guia, onSair }: { guia: GuiaAjuda; onSair: () => void }) {
  const [n, setN] = useState(0);
  const [caixa, setCaixa] = useState<Caixa | null>(null);
  const [procurou, setProcurou] = useState(false); // já procurou o bastante e o alvo não existe na tela
  const alvo = useRef<HTMLElement | null>(null);
  const passo = guia.passos[n];
  const ultimo = n === guia.passos.length - 1;
  const ir = useCallback((k: number) => { setProcurou(false); setCaixa(null); alvo.current = null; setN(k); }, []);

  // Acompanha o alvo: ele pode demorar a aparecer, mudar de lugar ou sair da tela
  useEffect(() => {
    let rolou = false, tentativas = 0;
    const medir = () => {
      const el = localizar(passo);
      alvo.current = el;
      if (!el) { if (++tentativas > 5) setProcurou(true); setCaixa(null); return; }
      setProcurou(false);
      if (atrasDeJanela(el)) { setCaixa(null); return; }
      if (!rolou) { rolou = true; el.scrollIntoView({ block: 'nearest' }); }
      const r = el.getBoundingClientRect();
      setCaixa((c) => (c && c.x === r.x && c.y === r.y && c.w === r.width && c.h === r.height ? c : { x: r.x, y: r.y, w: r.width, h: r.height }));
    };
    medir();
    const t = setInterval(medir, 120);
    return () => clearInterval(t);
  }, [passo]);
  // Se o usuário clicar ele mesmo no botão destacado, o passo avança
  useEffect(() => {
    if (!passo.clicar || ultimo) return;
    const clique = (e: MouseEvent) => { if (alvo.current?.contains(e.target as Node)) setTimeout(() => ir(n + 1), 150); };
    document.addEventListener('click', clique, true);
    return () => document.removeEventListener('click', clique, true);
  }, [passo, ultimo, n, ir]);

  function avancar() {
    if (ultimo) { onSair(); return; }
    if (passo.clicar && alvo.current) alvo.current.click(); // o ouvinte acima avança o passo
    else ir(n + 1);
  }
  const W = window.innerWidth, H = window.innerHeight;
  const larg = Math.min(CARTAO, W - 24);
  const pos: React.CSSProperties = { width: larg };
  if (!caixa) Object.assign(pos, { left: (W - larg) / 2, bottom: 24 });
  else {
    const abaixo = H - (caixa.y + caixa.h) > 210, acima = caixa.y > 210;
    if (abaixo || acima) {
      pos.left = Math.max(12, Math.min(caixa.x + caixa.w / 2 - larg / 2, W - larg - 12));
      if (abaixo) pos.top = caixa.y + caixa.h + 14; else pos.bottom = H - caixa.y + 14;
    } else { // alvo alto (janela ou tabela): cartão no canto de baixo, do lado com mais espaço
      pos.bottom = 20;
      if (W - (caixa.x + caixa.w) >= caixa.x) pos.right = 20; else pos.left = 20;
    }
  }
  return (
    <div data-tour>
      <div className="pointer-events-none fixed inset-0 z-[70] bg-[#010a14]/55" style={caixa ? { clipPath: `path(evenodd, "M0 0H${W}V${H}H0Z M${caixa.x - 6} ${caixa.y - 6}h${caixa.w + 12}v${caixa.h + 12}h-${caixa.w + 12}Z")` } : undefined} />
      {caixa && <div data-destaque className="pointer-events-none fixed z-[70] rounded-lg border-2 border-agua" style={{ left: caixa.x - 6, top: caixa.y - 6, width: caixa.w + 12, height: caixa.h + 12 }} />}
      <div role="status" className="fixed z-[71] rounded-xl border border-linha-forte bg-painel-3 p-4 shadow-2xl shadow-black/50" style={pos}>
        <div className="mb-1 flex items-start justify-between gap-3">
          <p className="text-[11px] font-semibold text-texto-3">{guia.titulo} • {n + 1} de {guia.passos.length}</p>
          <button type="button" aria-label="Sair da ajuda" onClick={onSair} className="-mr-1 -mt-1 rounded p-1 text-texto-3 hover:bg-white/10 hover:text-texto"><X size={14} /></button>
        </div>
        <p className="text-sm font-semibold text-texto">{passo.titulo}</p>
        <p className="mt-1 text-[13px] leading-relaxed text-texto-2">{!caixa && procurou && passo.semAlvo ? passo.semAlvo : passo.texto}</p>
        <div className="mt-3 flex items-center justify-between gap-2">
          <Button size="sm" variant="ghost" className={cx(n === 0 && 'invisible')} icon={<ArrowLeft size={13} />} onClick={() => ir(n - 1)}>Voltar</Button>
          <Button size="sm" onClick={avancar}>{ultimo ? 'Concluir' : 'Próximo'}{!ultimo && <ArrowRight size={13} />}</Button>
        </div>
      </div>
    </div>
  );
}

/** Botão "Ajuda" do cabeçalho, com os guias do módulo aberto */
export function Ajuda({ modulo }: { modulo?: string }) {
  const guias = AJUDA[modulo || ''] || [];
  const [params, setParams] = useSearchParams();
  const [aberto, setAberto] = useState(false);
  const [guia, setGuia] = useState<GuiaAjuda | null>(null);
  useEffect(() => { setAberto(false); setGuia(null); }, [modulo]);
  if (!guias.length) return null;
  const comecar = (g: GuiaAjuda) => {
    setAberto(false);
    if (g.aba && params.get('aba') !== g.aba) setParams({ aba: g.aba }, { replace: true });
    setGuia(g);
  };
  return (
    <div className="relative">
      <button type="button" aria-expanded={aberto} onClick={() => setAberto(!aberto)} className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-texto-2 hover:bg-painel-2 hover:text-texto">
        <CircleHelp size={17} /><span className="hidden sm:inline">Ajuda</span>
      </button>
      {aberto && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setAberto(false)} />
          <div className="fixed left-4 right-4 top-16 z-40 overflow-hidden sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-[330px] rounded-xl border border-linha bg-painel-3 shadow-xl shadow-black/40">
            <p className="border-b border-linha px-4 py-2.5 text-sm font-semibold text-texto">O que você quer fazer?</p>
            {guias.map((g) => (
              <div key={g.id} className="border-b border-linha/60 last:border-0">
                <button type="button" onClick={() => comecar(g)} className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-painel-2">
                  <span><span className="block text-[13px] font-semibold text-texto">{g.titulo}</span><span className="block text-[11px] text-texto-3">{g.descricao}</span></span>
                  <ChevronRight size={15} className="shrink-0 text-texto-3" />
                </button>
                {g.video && <a href={g.video} target="_blank" rel="noopener noreferrer" className="mb-2.5 ml-4 inline-flex items-center gap-1.5 text-xs font-semibold text-agua hover:underline"><CirclePlay size={13} />Assistir ao vídeo</a>}
              </div>
            ))}
          </div>
        </>
      )}
      {guia && <Passeio key={guia.id} guia={guia} onSair={() => setGuia(null)} />}
    </div>
  );
}
