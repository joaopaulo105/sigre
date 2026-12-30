// Gestão Financeira: as 11 abas do sistema original e o Fluxo de Caixa.
import { useAba } from '../../lib/hooks';
import { Tabs } from '../../components/ui';
import { BarraPagina } from '../../components/Layout';
import { ContasFinanceiras } from './Contas';
import { AbaBancos, AbaConciliacao, AbaContasBancarias, AbaOfx } from './Bancario';
import { AbaRelatorio, AbaTipos, DashboardFinanceiro } from './Cadastros';
import { AbaFluxoCaixa } from './FluxoCaixa';

type Aba = 'dashboard' | 'bancos' | 'contas' | 'conciliacao' | 'ofx' | 'pagar' | 'receber' | 'tiporecurso' | 'tipoaplicacao' | 'tipodespesa' | 'fluxo' | 'relatorio';
const ABAS: { id: Aba; label: string }[] = [
  { id: 'dashboard', label: 'Dashboard' }, { id: 'bancos', label: 'Bancos' }, { id: 'contas', label: 'Contas Bancárias' },
  { id: 'conciliacao', label: 'Conciliação Bancária' }, { id: 'ofx', label: 'Importação OFX' }, { id: 'pagar', label: 'Contas a Pagar' },
  { id: 'receber', label: 'Recursos a Receber' }, { id: 'tiporecurso', label: 'Tipo do Recurso' }, { id: 'tipoaplicacao', label: 'Tipo de Aplicação' },
  { id: 'tipodespesa', label: 'Tipo de Despesas' }, { id: 'fluxo', label: 'Fluxo de Caixa' }, { id: 'relatorio', label: 'Relatório' },
];

export default function Financeiro() {
  const [aba, setAba] = useAba<Aba>('dashboard');
  return (
    <div className="pt-1">
      <BarraPagina esquerda={<Tabs<Aba> ativa={aba} onChange={setAba} abas={ABAS} />} />
      {aba === 'dashboard' && <DashboardFinanceiro irPara={setAba} />}
      {aba === 'bancos' && <AbaBancos />}
      {aba === 'contas' && <AbaContasBancarias />}
      {aba === 'conciliacao' && <AbaConciliacao />}
      {aba === 'ofx' && <AbaOfx />}
      {aba === 'pagar' && <ContasFinanceiras key="pagar" modo="pagar" />}
      {aba === 'receber' && <ContasFinanceiras key="receber" modo="receber" />}
      {aba === 'tiporecurso' && <AbaTipos key="recurso" especie="recurso" />}
      {aba === 'tipoaplicacao' && <AbaTipos key="aplicacao" especie="aplicacao" />}
      {aba === 'tipodespesa' && <AbaTipos key="despesa" especie="despesa" />}
      {aba === 'fluxo' && <AbaFluxoCaixa />}
      {aba === 'relatorio' && <AbaRelatorio />}
    </div>
  );
}
