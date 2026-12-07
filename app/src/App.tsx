import { lazy, Suspense, type ReactNode } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/auth';
import { ToastProvider } from './context/toast';
import { ConfirmProvider } from './components/Modal';
import { Layout } from './components/Layout';
import { Carregando, Vazio } from './components/ui';
import { MODULOS } from './lib/perms';
import Login from './pages/Login';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const Produtos = lazy(() => import('./pages/Produtos'));
const Estoque = lazy(() => import('./pages/estoque/Estoque'));
const Financeiro = lazy(() => import('./pages/financeiro/Financeiro'));
const Planejamento = lazy(() => import('./pages/Planejamento'));
const Contratos = lazy(() => import('./pages/Contratos'));
const Fornecedores = lazy(() => import('./pages/Fornecedores'));
const Configuracoes = lazy(() => import('./pages/configuracoes/Configuracoes'));
const Contabilidade = lazy(() => import('./pages/contabilidade/Contabilidade'));
const Patrimonio = lazy(() => import('./pages/patrimonio/Patrimonio'));

function Protegida({ modulo, children }: { modulo: string; children: ReactNode }) {
  const { pode } = useAuth();
  if (!pode(modulo, 'visualizar')) return <div className="mt-10"><Vazio texto="Você não tem permissão para acessar este módulo." sub="Fale com o administrador do sistema." /></div>;
  return <Suspense fallback={<Carregando />}>{children}</Suspense>;
}
function Inicio() {
  const { usuario, pode } = useAuth();
  if (!usuario) return <Navigate to="/login" replace />;
  const primeiro = MODULOS.find((m) => m.rota && pode(m.chave, 'sidebar'));
  return <Navigate to={primeiro?.rota || '/dashboard'} replace />;
}

export default function App() {
  return (
    <HashRouter>
      <ToastProvider>
        <AuthProvider>
          <ConfirmProvider>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route element={<Layout />}>
                <Route path="/dashboard" element={<Protegida modulo="painel"><Dashboard /></Protegida>} />
                <Route path="/produtos" element={<Protegida modulo="produtos"><Produtos /></Protegida>} />
                <Route path="/estoque" element={<Protegida modulo="estoque"><Estoque /></Protegida>} />
                <Route path="/financeiro" element={<Protegida modulo="financeiro"><Financeiro /></Protegida>} />
                <Route path="/planejamento" element={<Protegida modulo="planejamento"><Planejamento /></Protegida>} />
                <Route path="/contratos" element={<Protegida modulo="contratos"><Contratos /></Protegida>} />
                <Route path="/fornecedores" element={<Protegida modulo="fornecedores"><Fornecedores /></Protegida>} />
                <Route path="/configuracoes" element={<Protegida modulo="configuracoes"><Configuracoes /></Protegida>} />
                <Route path="/contabilidade" element={<Protegida modulo="contabilidade"><Contabilidade /></Protegida>} />
                <Route path="/patrimonio" element={<Protegida modulo="patrimonio"><Patrimonio /></Protegida>} />
              </Route>
              <Route path="*" element={<Inicio />} />
            </Routes>
          </ConfirmProvider>
        </AuthProvider>
      </ToastProvider>
    </HashRouter>
  );
}
