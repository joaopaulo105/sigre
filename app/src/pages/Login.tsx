import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, LogIn } from 'lucide-react';
import { useAuth } from '../context/auth';
import { Button, Field, Input } from '../components/ui';
import { MarcaConfluencia } from '../components/Layout';

const DEMOS = [
  ['Secretário', 'secretariobicodopapagaio@gmail.com', '123456'],
  ['Administrador Master', 'contato@sigre.net.br', 'admin123'],
  ['Diretor Escolar', 'diretor@gmail.com', '123456'],
  ['Contador', 'contador@gmail.com', '123456'],
  ['Central de Compras', 'centralbicodopapagaio@gmail.com', '123456'],
  ['Funcionário', 'funcionario@gmail.com', '123456'],
];

// Três fontes de recurso que se encontram na escola e seguem juntas até a prestação de contas
// (os nomes ficam à esquerda de cada corrente, alinhados ao ponto onde ela nasce)
const FONTES = [
  { nome: 'Recurso Federal', cor: '#39dabe', d: 'M150 46 C 270 46, 300 150, 420 150', y: 50 },
  { nome: 'Recurso Estadual', cor: '#6a9cfb', d: 'M150 150 C 240 132, 330 168, 420 150', y: 154 },
  { nome: 'Recurso Municipal', cor: '#c19dff', d: 'M150 254 C 270 254, 300 150, 420 150', y: 258 },
];

function Confluencia() {
  return (
    <svg viewBox="0 0 640 290" className="h-auto w-full" role="img" aria-label="Recursos federais, estaduais e municipais se encontrando na escola e seguindo até a prestação de contas">
      <defs>
        <linearGradient id="corrente-unida" x1="420" y1="0" x2="640" y2="0" gradientUnits="userSpaceOnUse">
          <stop stopColor="#39dabe" /><stop offset="1" stopColor="#6a9cfb" />
        </linearGradient>
        <radialGradient id="luz-escola"><stop stopColor="#39dabe" stopOpacity=".55" /><stop offset="1" stopColor="#39dabe" stopOpacity="0" /></radialGradient>
      </defs>
      {FONTES.map((f) => (
        <g key={f.nome}>
          <path d={f.d} stroke={f.cor} strokeOpacity=".13" strokeWidth="16" strokeLinecap="round" fill="none" />
          <path d={f.d} stroke={f.cor} strokeOpacity=".75" strokeWidth="1.5" fill="none" />
          <path d={f.d} stroke={f.cor} strokeWidth="2.4" strokeLinecap="round" fill="none" className="corrente" />
          <circle cx="150" cy={f.y - 4} r="3.5" fill={f.cor} />
          <text x="138" y={f.y} textAnchor="end" fill="#becddb" fontFamily="IBM Plex Mono, monospace" fontSize="12">{f.nome}</text>
        </g>
      ))}
      <path d="M420 150 C 500 150, 560 150, 636 150" stroke="url(#corrente-unida)" strokeOpacity=".16" strokeWidth="26" strokeLinecap="round" fill="none" />
      <path d="M420 150 C 500 150, 560 150, 636 150" stroke="url(#corrente-unida)" strokeWidth="2" fill="none" />
      <path d="M420 150 C 500 150, 560 150, 636 150" stroke="url(#corrente-unida)" strokeWidth="2.8" strokeLinecap="round" fill="none" className="corrente" />
      <circle cx="420" cy="150" r="26" fill="url(#luz-escola)" />
      <circle cx="420" cy="150" r="6" fill="#39dabe" />
      <text x="420" y="118" textAnchor="middle" fill="#eaf1f8" fontFamily="IBM Plex Mono, monospace" fontSize="12">Escola</text>
      <text x="636" y="188" textAnchor="end" fill="#becddb" fontFamily="IBM Plex Mono, monospace" fontSize="12">Prestação de contas</text>
    </svg>
  );
}

export default function Login() {
  const { entrar, usuario } = useAuth();
  const nav = useNavigate();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [ver, setVer] = useState(false);
  const [erro, setErro] = useState('');
  useEffect(() => { if (usuario) nav('/', { replace: true }); }, [usuario, nav]);
  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    const msg = entrar(email, senha);
    if (msg) setErro(msg);
  };
  return (
    <div className="brilho-topo min-h-screen bg-fundo">
      <div className="mx-auto grid min-h-screen max-w-6xl items-center gap-10 px-5 py-10 md:grid-cols-[minmax(0,1fr)_minmax(0,410px)] md:gap-16 md:px-10">
        <div>
          <div className="mb-8 hidden md:block"><Confluencia /></div>
          <p className="flex items-center gap-3">
            <MarcaConfluencia className="h-9 w-9 md:h-11 md:w-11" />
            <span className="fonte-marca text-[40px] leading-none text-texto md:text-[60px]">SIGRE</span>
          </p>
          <p className="mt-4 text-base text-texto-2 md:text-lg">Sistema Integrado de Gestão de Recursos Escolares</p>
          <p className="mt-1 hidden text-sm text-texto-3 md:block">Do repasse à prestação de contas.</p>
          <img src="./xtech-logo.jpg" alt="XTech" className="mt-8 hidden h-11 w-11 rounded-lg object-cover ring-1 ring-linha md:block" />
        </div>

        <form onSubmit={enviar} className="relative overflow-hidden rounded-2xl border border-linha bg-painel p-7 shadow-2xl shadow-black/40 md:p-8">
          <span className="linha-confluencia absolute inset-x-0 top-0 h-[2px]" aria-hidden />
          <h1 className="fonte-titulo text-[22px] font-bold text-texto">Acessar o sistema</h1>
          <p className="mb-6 mt-1 text-sm text-texto-3">Entre com seu e-mail e senha.</p>
          <div className="space-y-4">
            <Field label="E-mail"><Input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="seu@email.com" required /></Field>
            <Field label="Senha">
              <div className="relative">
                <Input type={ver ? 'text' : 'password'} autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} placeholder="••••••" required />
                <button type="button" aria-label={ver ? 'Ocultar senha' : 'Mostrar senha'} onClick={() => setVer(!ver)} className="absolute right-2 top-2 text-texto-3 hover:text-texto">{ver ? <EyeOff size={16} /> : <Eye size={16} />}</button>
              </div>
            </Field>
            {erro && <p className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-700">{erro}</p>}
            <Button type="submit" className="w-full" icon={<LogIn size={15} />}>Entrar</Button>
          </div>
          <div className="mt-6 rounded-xl border border-linha bg-fundo/60 p-3">
            <p className="mb-2 text-[11px] font-semibold text-texto-3">Acessos de demonstração (clique para preencher)</p>
            <div className="grid grid-cols-2 gap-1">
              {DEMOS.map(([perfil, e, s]) => (
                <button key={e} type="button" onClick={() => { setEmail(e); setSenha(s); setErro(''); }} className="rounded-md px-2 py-1 text-left text-[11px] font-semibold text-texto-2 hover:bg-painel-2 hover:text-texto">
                  {perfil}
                </button>
              ))}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
