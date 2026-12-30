// Dados de demonstração (os mesmos tipos de registro que aparecem nos vídeos do sistema).
// Os lançamentos contábeis e as transações bancárias são gerados pelas próprias regras do sistema.
import { db, definirEstado, semearVazio } from './db';
import type { ContaContabil, DB, Perfil } from './types';
import { addDias, addMeses, cnpjComDV, hoje } from './format';
import { matriz, permCheia, permLeitura, permNenhuma } from './perms';
import { criarContaPagar, criarRecurso, registrarPagamento, registrarRecebimento, transferirEntreContas } from './financeiro';
import { lancarNotaFiscal, registrarSaida } from './estoque';
import { C, D, criarLancamento } from './contabil';
import { criarContratoDaAta } from './planejamento';
import { uid } from './format';

const ESC = 'esc-luz';
const cc = (codigo: string) => `cc-${codigo}`;

const PLANO: [string, string, string?, boolean?, boolean?][] = [
  // código, nome, tipo(A=analítica), obrigatória, conta p/ déficit
  ['1', 'ATIVO'], ['1.1', 'Ativo Circulante'], ['1.1.1', 'Disponibilidades'],
  ['1.1.1.1.0001', 'Caixa', 'A'], ['1.1.1.2.0001', 'Bancos Conta Movimento', 'A'], ['1.1.1.2.0002', 'Bancos Conta Aplicação', 'A'],
  ['1.1.2', 'Estoques'], ['1.1.2.1.0001', 'Estoque de Merenda Escolar', 'A'],
  ['1.2', 'Ativo Não Circulante'], ['1.2.1', 'Investimentos'],
  ['1.2.1.1.0001', 'Aplicações Financeiras', 'A'], ['1.2.1.1.0002', 'Recursos a Receber', 'A', true],
  ['1.2.1.1.0003', 'Recursos a Receber - Secretaria Municipal', 'A'], ['1.2.1.1.0004', 'Governo Federal', 'A'],
  ['1.2.2', 'Imobilizado'], ['1.2.2.1.0001', 'Móveis e Utensílios', 'A'], ['1.2.2.1.0002', 'Equipamentos de Informática', 'A'],
  ['2', 'PASSIVO'], ['2.1', 'Passivo Circulante'], ['2.1.1', 'Fornecedores', undefined, true],
  ['2.1.1.1.0001', 'Fornecedores Nacionais', 'A', true], ['2.1.2', 'Obrigações Trabalhistas'], ['2.1.2.1.0001', 'Salários a Pagar', 'A'],
  ['2.1.3', 'Obrigações Tributárias'], ['2.1.3.1.0001', 'Impostos a Recolher', 'A'],
  ['2.2', 'Passivo Não Circulante'], ['2.2.1', 'Recursos Antecipados'], ['2.2.1.1.0001', 'Recursos Antecipados de Convênios', 'A'],
  ['2.3', 'Patrimônio Social'], ['2.3.1', 'Patrimônio Social'], ['2.3.1.1.0001', 'Patrimônio Social', 'A'],
  ['2.3.1.1.0002', 'Superavit do Exercicio', 'A', true], ['2.3.1.1.0003', 'Déficit do Exercício', 'A', false, true],
  ['4', 'RECEITAS'], ['4.1', 'Receitas Operacionais'], ['4.1.1', 'Repasses de Recursos'],
  ['4.1.1.0001', 'Repasses PDDE Custeio', 'A'], ['4.1.1.0002', 'Repasses PDDE Capital', 'A'], ['4.1.1.0003', 'Repasses Municipais', 'A'],
  ['4.2', 'Receitas Financeiras'], ['4.2.1', 'Receitas Financeiras'], ['4.2.1.0001', 'Juros Recebidos', 'A'],
  ['4.2.1.0002', 'Descontos Obtidos', 'A'], ['4.2.1.0003', 'Rendimentos de Aplicação Financeira', 'A'],
  ['5', 'DESPESAS'], ['5.1', 'Despesas Operacionais'], ['5.1.1', 'Despesas Administrativas'],
  ['5.1.1.1.0001', 'Salários e Ordenados', 'A'], ['5.1.1.2.0001', 'Despesas Gerais', 'A'], ['5.1.1.2.0002', 'Agua', 'A'],
  ['5.1.1.2.0003', 'Merenda Escolar', 'A'], ['5.1.1.2.0004', 'Material Pedagógico', 'A'], ['5.1.1.2.0005', 'Equipamentos', 'A'],
  ['5.1.2', 'Despesas Financeiras'], ['5.1.2.1.0001', 'Juros Pagos', 'A'], ['5.1.2.1.0002', 'Tarifas Bancárias', 'A'],
  ['6', 'CUSTOS'], ['6.1', 'Custos Operacionais'], ['6.1.1.0001', 'Mão de Obra Direta', 'A'],
  ['7', 'OUTRAS CONTAS'], ['7.1', 'Contas de Compensação'], ['7.1.1.0001', 'Bens Recebidos em Comodato', 'A'],
];

function plano(): ContaContabil[] {
  return PLANO.map(([codigo, nome, t, obrig, deficit]) => {
    const classe = codigo[0];
    return {
      id: cc(codigo), codigo, nome, classe, tipo: t === 'A' ? 'Analítica' : 'Sintética',
      natureza: ['2', '4'].includes(classe) ? 'Credora' : 'Devedora', ativo: true, aceitaLancamento: t === 'A',
      contaDeficit: !!deficit, obrigatoria: !!obrig,
    };
  });
}

const BANCOS: [string, string][] = [
  ['000', 'Caixa - Numerários em Espécie'], ['001', 'Banco do Brasil S.A.'], ['003', 'Banco da Amazônia S.A.'], ['004', 'Banco do Nordeste do Brasil S.A.'],
  ['007', 'Banco Nacional de Desenvolvimento Econômico e Social - BNDES'], ['021', 'Banco Banestes S.A.'], ['025', 'Banco Alfa S.A.'],
  ['029', 'Banco Itaú Consignado S.A.'], ['033', 'Banco Santander (Brasil) S.A.'], ['036', 'Banco Bradesco BBI S.A.'],
  ['037', 'Banco do Estado do Pará S.A.'], ['040', 'Banco Cargill S.A.'], ['041', 'Banco do Estado do Rio Grande do Sul S.A. — Banrisul'],
  ['047', 'Banco do Estado de Sergipe S.A. — Banese'], ['066', 'Banco Morgan Stanley S.A.'], ['070', 'BRB - Banco de Brasília S.A.'],
  ['075', 'Banco ABN AMRO S.A.'], ['076', 'Banco KDB Brasil S.A.'], ['077', 'Banco Inter S.A.'], ['082', 'Banco Topázio S.A.'],
  ['083', 'Banco da China Brasil S.A.'], ['084', 'Uniprime Norte do Paraná'], ['094', 'Banco Finaxis S.A.'], ['104', 'Caixa Econômica Federal'],
  ['136', 'Unicred do Brasil'], ['208', 'Banco BTG Pactual S.A.'], ['212', 'Banco Original S.A.'], ['218', 'Banco BS2 S.A.'],
  ['224', 'Banco Fibra S.A.'], ['237', 'Banco Bradesco S.A.'], ['246', 'Banco ABC Brasil S.A.'], ['260', 'Nu Pagamentos S.A. (Nubank)'],
  ['269', 'Banco HSBC Brasil S.A.'], ['336', 'Banco C6 S.A.'], ['341', 'Itaú Unibanco S.A.'], ['348', 'Banco XP S.A.'],
  ['380', 'PicPay Bank S.A.'], ['389', 'Banco Mercantil do Brasil S.A.'], ['393', 'Banco Volkswagen S.A.'], ['422', 'Banco Safra S.A.'],
  ['604', 'Banco Industrial do Brasil S.A.'], ['623', 'Banco Pan S.A.'], ['633', 'Banco Rendimento S.A.'], ['637', 'Banco Sofisa S.A.'],
  ['643', 'Banco Pine S.A.'], ['655', 'Banco Votorantim S.A.'], ['707', 'Banco Daycoval S.A.'], ['748', 'Sicredi'], ['756', 'Sicoob'],
];

function perfis(): Perfil[] {
  const base = { ativo: true, criadoEm: '2025-01-01T12:00:00.000Z' };
  return [
    { ...base, id: 'pf-master', chave: 'administrador_master', nome: 'Administrador Master', nivel: 1, escopo: 'global', criarUsuarios: true, criarEscolas: true, criarCentrais: true,
      acessoContratos: 'Acesso total a todos os contratos', acessoContabil: 'Acesso total a todas as operações contábeis', modulos: matriz((m) => permCheia(m.subs)) },
    { ...base, id: 'pf-central', chave: 'central_compras', nome: 'Central de Compras', nivel: 3, escopo: 'purchasing_center', criarUsuarios: true, criarEscolas: true, criarCentrais: false,
      acessoContratos: 'Acesso aos contratos das escolas vinculadas à sua central', acessoContabil: 'Acesso limitado às operações da central',
      modulos: matriz((m) => (['painel', 'produtos', 'planejamento', 'contratos', 'fornecedores', 'relatorios'].includes(m.chave) ? permCheia(m.subs)
        : m.chave === 'estoque' || m.chave === 'configuracoes' ? permLeitura(m.subs) : permNenhuma(m.subs))) },
    { ...base, id: 'pf-contador', chave: 'contador', nome: 'Contador', nivel: 3, escopo: 'school', criarUsuarios: false, criarEscolas: false, criarCentrais: false,
      acessoContratos: 'Acesso somente leitura aos contratos da escola', acessoContabil: 'Acesso total às operações contábeis da escola',
      modulos: matriz((m) => (['painel', 'financeiro', 'contabilidade', 'relatorios'].includes(m.chave) ? permCheia(m.subs)
        : ['fornecedores', 'contratos', 'patrimonio'].includes(m.chave) ? permLeitura(m.subs) : permNenhuma(m.subs))) },
    { ...base, id: 'pf-diretor', chave: 'diretor_escolar', nome: 'Diretor Escolar', nivel: 2, escopo: 'school', criarUsuarios: true, criarEscolas: false, criarCentrais: false,
      acessoContratos: 'Acesso aos contratos da escola', acessoContabil: 'Acesso às operações contábeis da escola', modulos: matriz((m) => permCheia(m.subs)) },
    { ...base, id: 'pf-funcionario', chave: 'funcionario', nome: 'Funcionário', nivel: 4, escopo: 'school', criarUsuarios: false, criarEscolas: false, criarCentrais: false,
      acessoContratos: 'Acesso somente leitura aos contratos da escola', acessoContabil: 'Acesso básico às operações contábeis',
      modulos: matriz((m) => (['painel', 'produtos', 'estoque', 'patrimonio'].includes(m.chave) ? { ...permCheia(m.subs), excluir: false }
        : m.chave === 'contratos' ? permLeitura(m.subs) : permNenhuma(m.subs))) },
    { ...base, id: 'pf-secretario', chave: 'secretario', nome: 'Secretário', nivel: 3, escopo: 'school', criarUsuarios: false, criarEscolas: true, criarCentrais: false,
      acessoContratos: 'Acesso limitado aos contratos da escola', acessoContabil: 'Acesso básico às operações contábeis da escola', modulos: matriz((m) => permCheia(m.subs)) },
  ];
}

export function semear(): DB {
  definirEstado(semearVazio());
  const H = hoje();
  /** Data relativa ao mês atual: R(-2, 15) = dia 15 de dois meses atrás */
  const R = (meses: number, dia: number) => {
    const base = addMeses(H.slice(0, 8) + '01', meses);
    const [a, m] = base.split('-').map(Number);
    return `${base.slice(0, 8)}${String(Math.min(dia, new Date(a, m, 0).getDate())).padStart(2, '0')}`;
  };
  /** Saldo de abertura no primeiro dia do ano do primeiro movimento, para não sobrar lançamento em exercício sem movimento */
  const ABERTURA = `${R(-8, 1).slice(0, 4)}-01-01`;
  const mesNome = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  db.transacao(() => {
    // ---------- configurações ----------
    db.definir('configPlano', {
      classes: [
        { codigo: '1', nome: '01 - Ativo', ordem: 1, cor: 'bg-blue-100 text-blue-700' }, { codigo: '2', nome: '02 - Passivo', ordem: 2, cor: 'bg-orange-100 text-orange-700' },
        { codigo: '3', nome: '03 - Patrimônio Líquido', ordem: 3, cor: 'bg-purple-100 text-purple-700' }, { codigo: '4', nome: '04 - Receitas', ordem: 4, cor: 'bg-green-100 text-green-700' },
        { codigo: '5', nome: '05 - Despesas', ordem: 5, cor: 'bg-red-100 text-red-700' }, { codigo: '6', nome: '06 - Custos', ordem: 6, cor: 'bg-yellow-100 text-yellow-700' },
        { codigo: '7', nome: '07 - Outras', ordem: 7, cor: 'bg-gray-100 text-gray-700' },
      ],
      tipos: [{ codigo: 'Sintética', nome: 'Sintética', ordem: 1 }, { codigo: 'Analítica', nome: 'Analítica', ordem: 2 }],
      naturezas: [{ codigo: 'Devedora', nome: 'Devedora', ordem: 1 }, { codigo: 'Credora', nome: 'Credora', ordem: 2 }],
    });
    db.definir('contasContabeis', plano());
    db.definir('perfis', perfis());
    db.definir('bancos', BANCOS.map(([codigo, nome]) => ({ id: `bco-${codigo}`, codigo, nome, criadoEm: '2025-01-02T12:00:00.000Z' })));

    db.inserir('centrais', { id: 'cen-bico', nome: 'Central Regional do Bico do Papagaio', cnpj: cnpjComDV('098765430001'), responsavel: 'Raimundo Lima da Silva', endereco: 'Rodovia TO-010, Km 5', cidade: 'Augustinópolis', descricao: 'Coordenação de compras da região do Bico' });
    db.inserir('centrais', { id: 'cen-norte', nome: 'Central de Compras do Norte TO', cnpj: cnpjComDV('231457890001'), responsavel: 'Antônia Ribeiro', endereco: 'Av. Cônego João Lima, 1200', cidade: 'Araguaína', descricao: 'Compras compartilhadas das escolas do norte do estado' });
    db.inserir('centrais', { id: 'cen-metro', nome: 'Central de Compras Metropolitana', cnpj: cnpjComDV('341209870001'), responsavel: 'Carlos Henrique Melo', endereco: 'Quadra 104 Norte, Av. LO-02', cidade: 'Palmas', descricao: 'Atende as escolas da região metropolitana de Palmas' });
    db.inserir('centrais', { id: 'cen-medio', nome: 'União das Escolas do Médio Tocantins', cnpj: cnpjComDV('458123670001'), responsavel: 'Sebastiana Costa', endereco: 'Rua 7, 455', cidade: 'Miracema do Tocantins', descricao: 'Consórcio das escolas do Médio Tocantins' });

    db.inserir('fontesPagadoras', { id: 'fp-gov', nome: 'Governo Federal', cnpj: cnpjComDV('510475300001'), descricao: 'Repasses federais (FNDE / PDDE)', ativo: true, contaContabilId: cc('1.2.1.1.0004') });
    db.inserir('fontesPagadoras', { id: 'fp-pref', nome: 'Prefeitura céu azul', cnpj: cnpjComDV('014562330001'), descricao: 'Repasses do município para merenda e manutenção', ativo: true, contaContabilId: cc('1.2.1.1.0002') });
    db.inserir('fontesPagadoras', { id: 'fp-sec', nome: 'Secretaria de Educação Municipal', cnpj: cnpjComDV('028893450001'), descricao: 'Recursos da Secretaria Municipal de Educação', ativo: true, contaContabilId: cc('1.2.1.1.0003') });

    const contador = { contador: 'Teste Contabilidade Ltda.', crcContador: 'TO-012345/O', crcOrganizacao: '92873', cnpjContador: cnpjComDV('590553940001') };
    db.inserir('escolas', { id: ESC, nome: 'Instituto Luz do Saber', nomeFantasia: 'Luz do Saber', cnpj: cnpjComDV('888888880001'), diretor: 'Paulo César', cpfDiretor: '461.695.500-07', responsavel: 'Juliana Araújo', cpfResponsavel: '160.540.630-90', email: 'luzdosaber@instituto.org', telefone: '(63) 99999-0010', endereco: 'Rua da Harmonia, 88', cidade: 'Paraíso do Tocantins', centralId: 'cen-bico', fontePagadoraId: 'fp-pref', ...contador, ativo: true });
    db.inserir('escolas', { id: 'esc-saber', nome: 'Centro Educacional Saber', nomeFantasia: 'CE Saber', cnpj: cnpjComDV('112233440001'), diretor: 'Marcos Vinícius Lopes', cpfDiretor: '529.982.247-25', responsavel: 'Fernanda Rocha', cpfResponsavel: '111.444.777-35', email: 'contato@cesaber.edu.br', telefone: '(63) 98888-1122', endereco: 'Av. Filadélfia, 1500', cidade: 'Araguaína', centralId: 'cen-bico', fontePagadoraId: 'fp-gov', ...contador, ativo: true });
    db.inserir('escolas', { id: 'esc-monte', nome: 'Escola Monte Verde', nomeFantasia: 'Monte Verde', cnpj: cnpjComDV('556677880001'), diretor: 'Rosângela Pires', cpfDiretor: '', responsavel: 'Rosângela Pires', cpfResponsavel: '', email: 'escolamonteverde@gmail.com', telefone: '(63) 3456-7788', endereco: 'Rua das Palmeiras, 12', cidade: 'Palmas', centralId: 'cen-metro', fontePagadoraId: 'fp-sec', contador: '', crcContador: '', crcOrganizacao: '', cnpjContador: '', ativo: true });

    const u = (nome: string, email: string, perfil: string, matricula: string, extra: object = {}) =>
      db.inserir('usuarios', { nome, email, senha: '123456', perfil, matricula, ativo: true, ...extra });
    u('Secretário Bico do Papagaio', 'secretariobicodopapagaio@gmail.com', 'secretario', '-', { id: 'usr-sec', escolaId: ESC });
    u('Jeferson', 'contato@sigre.net.br', 'administrador_master', '001', { id: 'usr-master', senha: 'admin123' });
    u('Central Bico do Papagaio', 'centralbicodopapagaio@gmail.com', 'central_compras', '1099', { centralId: 'cen-bico' });
    u('Paulo César', 'diretor@gmail.com', 'diretor_escolar', 'N/A', { escolaId: ESC });
    u('Contador Luz do Saber', 'contador@gmail.com', 'contador', '2201', { escolaId: ESC });
    u('Funcionário', 'funcionario@gmail.com', 'funcionario', 'N/A', { escolaId: ESC });
    u('Diretor Escola Técnica Central', 'diretorcentral@gmail.com', 'diretor_escolar', '1236', { escolaId: 'esc-saber' });
    u('Escola Monte Verde', 'escolamonteverde@gmail.com', 'secretario', '123', { escolaId: 'esc-monte' });

    // ---------- tipos financeiros ----------
    db.inserir('tiposAplicacao', { id: 'ta-cap', nome: 'Capital', descricao: 'Recursos destinados a investimentos e aquisição de bens permanentes', ativo: true });
    db.inserir('tiposAplicacao', { id: 'ta-cus', nome: 'Custeio', descricao: 'Recursos destinados a custeio de despesas correntes', ativo: true });
    db.inserir('tiposAplicacao', { id: 'ta-mer', nome: 'Merenda', descricao: 'Recursos destinados especificamente para merenda escolar', ativo: true });
    db.inserir('tiposAplicacao', { id: 'ta-ref', nome: 'Reforma', descricao: 'Reformas gerais não especificadas', ativo: true });
    db.inserir('tiposRecurso', { id: 'tr-pdde-cap', nome: 'PDDE - Capital', tipoAplicacaoId: 'ta-cap', recursoAplicacao: false, descricao: 'Programa Dinheiro Direto na Escola', ativo: true, contaContabilId: cc('4.1.1.0002') });
    db.inserir('tiposRecurso', { id: 'tr-rend-cap', nome: 'Rendimento Aplicação', tipoAplicacaoId: 'ta-cap', recursoAplicacao: true, descricao: 'Valores recebido referente ao recurso depositado/transferido pela Secretaria', ativo: true, contaContabilId: cc('4.2.1.0003') });
    db.inserir('tiposRecurso', { id: 'tr-rend-cus', nome: 'Rendimento Aplicação', tipoAplicacaoId: 'ta-cus', recursoAplicacao: true, descricao: 'Valores recebido referente ao recurso depositado/transferido pela Secretaria', ativo: true });
    db.inserir('tiposRecurso', { id: 'tr-pdde-cus', nome: 'PDDE - Custeio', tipoAplicacaoId: 'ta-cus', recursoAplicacao: false, descricao: 'Programa Dinheiro Direto na Escola - custeio', ativo: true, contaContabilId: cc('4.1.1.0001') });
    db.inserir('tiposRecurso', { id: 'tr-mun', nome: 'Recurso Municipal', tipoAplicacaoId: 'ta-cus', recursoAplicacao: false, descricao: 'Repasse da Prefeitura para merenda e manutenção', ativo: true, contaContabilId: cc('4.1.1.0003') });
    db.inserir('tiposDespesa', { id: 'td-sal', nome: 'Salarios', descricao: 'salarios e ordenados', ativo: true, contaContabilId: cc('5.1.1.1.0001') });
    db.inserir('tiposDespesa', { id: 'td-agua', nome: 'Agua', descricao: 'Fornecimento de água e esgoto', ativo: true, contaContabilId: cc('5.1.1.2.0002') });
    db.inserir('tiposDespesa', { id: 'td-jogos', nome: 'Jogos Pedagogicos', descricao: 'Jogos e materiais pedagógicos', ativo: true, contaContabilId: cc('5.1.1.2.0004') });
    db.inserir('tiposDespesa', { id: 'td-mer', nome: 'Merenda (Alimentação)', descricao: 'Gêneros alimentícios da merenda escolar', ativo: true, contaContabilId: cc('5.1.1.2.0003') });
    db.inserir('tiposDespesa', { id: 'td-equip', nome: 'EQUIPAMENTOS', descricao: 'Equipamentos e bens permanentes', ativo: true, contaContabilId: cc('5.1.1.2.0005') });
    db.inserir('tiposDespesa', { id: 'td-cons', nome: 'Material de Consumo', descricao: 'Material de limpeza, escritório e consumo', ativo: true, contaContabilId: cc('5.1.1.2.0001') });

    // ---------- contas bancárias ----------
    db.inserir('contasBancarias', { id: 'cb-caixa', escolaId: ESC, bancoId: 'bco-000', agencia: '0000', conta: '00000', tipoConta: 'Conta Movimento', tipoRecursoId: 'tr-pdde-cap', descricao: 'Dinheiro em Especie', saldoInicial: 0, dataSaldo: ABERTURA, contaContabilId: cc('1.1.1.1.0001') });
    db.inserir('contasBancarias', { id: 'cb-apl', escolaId: ESC, bancoId: 'bco-001', agencia: '0001', conta: '00000-1', tipoConta: 'Conta Aplicação', tipoRecursoId: 'tr-pdde-cus', descricao: 'C/Aplicação PDDE', saldoInicial: 1900, dataSaldo: ABERTURA, contaContabilId: cc('1.1.1.2.0002') });
    db.inserir('contasBancarias', { id: 'cb-mov', escolaId: ESC, bancoId: 'bco-001', agencia: '0001', conta: '00000-1', tipoConta: 'Conta Movimento', tipoRecursoId: 'tr-pdde-cus', descricao: 'C/Movimento PDDE', saldoInicial: 8900, dataSaldo: ABERTURA, contaContabilId: cc('1.1.1.2.0001') });
    criarLancamento({ escolaId: ESC, data: ABERTURA, historico: 'Saldo de abertura das contas bancárias', tipo: 'Manual', itens: [D(cc('1.1.1.2.0001'), 8900), D(cc('1.1.1.2.0002'), 1900), C(cc('2.3.1.1.0001'), 10800)], status: 'Conciliado' });

    // ---------- fornecedores ----------
    const forn = (id: string, razaoSocial: string, nomeFantasia: string, base: string, agric: '' | 'SIM' | 'NÃO', extra: object = {}) =>
      db.inserir('fornecedores', { id, escolaId: ESC, razaoSocial, nomeFantasia, cnpj: cnpjComDV(base), ie: '', im: '', agricFamiliar: agric, contaContabilId: cc('2.1.1.1.0001'), ...extra });
    forn('fo-bico', 'Fornecedor Bico do Papagaio', 'Fornecedor Bico do Papagaio', '091413100001', 'SIM', { ie: '29.456.789-1', im: '10234' });
    forn('fo-central', 'Fornecedor Central', 'Fornecedor Central', '469734810001', 'NÃO');
    forn('fo-verde', 'Agropecuária Verde Vida Ltda.', 'Verde Vida', '053851810001', 'SIM');
    forn('fo-cerrado', 'Produtos Naturais do Cerrado ME', 'Naturais do Cerrado', '336549170001', 'SIM');
    forn('fo-frutas', 'Frutas Tocantins Comercial Ltda.', 'Tocantins Frutas', '112223330001', 'SIM');
    forn('fo-sitio', 'Sítio Boa Esperança', 'Sítio Boa Esperança', '776543200001', 'SIM');
    forn('fo-coop', 'Cooperativa Agro do Norte', 'Coop Agro Norte', '287817360001', 'SIM');
    forn('fo-alianca', 'Distribuidora Aliança ME', 'Aliança Distribuidora', '123456780001', 'NÃO');
    forn('fo-campo', 'Fazenda Campo Alegre', 'Campo Alegre', '748889420001', 'SIM');
    forn('fo-terra', 'Natural Terra Produtos Rurais Ltda.', 'Natural Terra', '632558970001', 'SIM');
    forn('fo-agua', 'BRK Ambiental Tocantins S.A.', 'BRK Ambiental', '254623400001', 'NÃO');
    forn('fo-toc', 'Fornecedor Tocantins', 'Fornecedor Tocantins', '533633000001', 'NÃO');

    // ---------- produtos ----------
    const prod = (id: string, codigo: string, nome: string, descricao: string, unidade: string, agric: boolean, indicacao = '', restricao = '') =>
      db.inserir('produtos', { id, escolaId: ESC, codigo, nome, descricao, unidade, agricFamiliar: agric, indicacao, restricao });
    prod('pr-alface', '446', 'ALFACE KG', 'Alface crespa higienizada', 'KG', true, 'Saladas');
    prod('pr-acerola', '112', 'POLPA DE ACEROLA 1KG', 'Polpa de fruta congelada de acerola', 'KG', true, 'Sucos');
    prod('pr-abacaxi', '0004', 'POLPA DE ABACAXI', 'Polpa de fruta congelada de abacaxi', 'KG', true, 'Sucos');
    prod('pr-macarrao', '0010', 'Macarrão Espaguete', 'Massa de trigo tipo espaguete, ideal para pratos rápidos e nutritivos.', 'PCT', false);
    prod('pr-arroz', '0011', 'Arroz Tipo 1', 'Arroz branco tipo 1, pacote de 5 kg', 'PCT', false);
    prod('pr-feijao', '0012', 'Feijão Carioca', 'Feijão carioca tipo 1', 'KG', true);
    prod('pr-leite', '0013', 'Leite Integral UHT', 'Leite integral longa vida 1 L', 'L', false, '', 'Alunos com intolerância à lactose');
    prod('pr-banana', '0014', 'Banana Prata', 'Banana prata climatizada', 'KG', true, 'Sobremesa');
    prod('pr-oleo', '0015', 'Óleo de Soja 900ml', 'Óleo de soja refinado', 'UN', false);
    prod('pr-farinha', '0016', 'Farinha de Mandioca', 'Farinha de mandioca torrada', 'KG', true, 'Preparo de farofa');

    // ---------- planejamento e contratos (datas relativas a hoje, para a demonstração sempre ter movimento recente) ----------
    db.inserir('atas', { id: 'ata-001', nome: 'ATA001', escolaId: ESC, centralId: 'cen-bico', dataAta: R(-14, 20), inicioVigencia: R(-13, 1), fimVigencia: R(-2, 1), observacoes: 'Gêneros não perecíveis', aprovado: true, aprovadoPor: 'Jeferson', dataAprovacao: R(-14, 21) + 'T14:10:00.000Z', itens: [{ id: uid(), produtoId: 'pr-macarrao', quantidade: 100, observacoes: '' }] });
    db.inserir('atas', { id: 'ata-003', nome: 'ATA003', escolaId: ESC, centralId: 'cen-bico', dataAta: R(-5, 28), inicioVigencia: R(-4, 1), fimVigencia: R(8, 30), observacoes: '', aprovado: true, aprovadoPor: 'Jeferson', dataAprovacao: R(-5, 29) + 'T09:00:00.000Z', itens: [{ id: uid(), produtoId: 'pr-banana', quantidade: 200, observacoes: 'Entrega semanal' }, { id: uid(), produtoId: 'pr-oleo', quantidade: 120, observacoes: '' }] });
    const itArroz = uid();
    db.inserir('atas', { id: 'ata-005', nome: 'ATA005', escolaId: ESC, centralId: 'cen-bico', dataAta: R(-10, 15), inicioVigencia: R(-9, 1), fimVigencia: R(3, 31), observacoes: 'Merenda escolar', aprovado: true, aprovadoPor: 'Central Bico do Papagaio', dataAprovacao: R(-10, 20) + 'T10:30:00.000Z', itens: [{ id: itArroz, produtoId: 'pr-arroz', quantidade: 200, observacoes: '' }, { id: uid(), produtoId: 'pr-feijao', quantidade: 300, observacoes: '' }, { id: uid(), produtoId: 'pr-leite', quantidade: 500, observacoes: 'Entrega quinzenal' }] });
    db.inserir('atas', { id: 'ata-007', nome: 'ATA007', escolaId: ESC, centralId: 'cen-bico', dataAta: R(-8, 2), inicioVigencia: R(-8, 10), fimVigencia: addDias(H, 10), observacoes: 'Hortifrúti agricultura familiar', aprovado: true, aprovadoPor: 'Central Bico do Papagaio', dataAprovacao: R(-8, 5) + 'T08:00:00.000Z', itens: [{ id: uid(), produtoId: 'pr-alface', quantidade: 150, observacoes: '' }, { id: uid(), produtoId: 'pr-acerola', quantidade: 90, observacoes: '' }] });
    db.inserir('atas', { id: 'ata-011', nome: 'ATA011', escolaId: ESC, centralId: 'cen-bico', dataAta: R(-4, 28), inicioVigencia: R(-4, 29), fimVigencia: R(8, 30), observacoes: '', aprovado: false, itens: [{ id: uid(), produtoId: 'pr-farinha', quantidade: 80, observacoes: '' }] });
    db.inserir('atas', { id: 'ata-saber', nome: 'ATA002', escolaId: 'esc-saber', centralId: 'cen-bico', dataAta: R(-9, 10), inicioVigencia: R(-9, 15), fimVigencia: R(6, 15), observacoes: '', aprovado: true, aprovadoPor: 'Central Bico do Papagaio', dataAprovacao: R(-9, 12) + 'T11:00:00.000Z', itens: [{ id: uid(), produtoId: 'pr-arroz', quantidade: 120, observacoes: '' }] });
    db.lista('atas').filter((a) => a.aprovado).forEach((a) => db.inserir('historicoAtas', { ataId: a.id, ata: a.nome, escolaId: a.escolaId, acao: 'Aprovação', status: 'Aprovado', usuario: a.aprovadoPor || '-', data: a.dataAprovacao || a.dataAta }));
    db.inserir('transferenciasSaldo', { data: R(-8, 5), ataId: 'ata-005', itemId: itArroz, escolaOrigemId: ESC, escolaDestinoId: 'esc-saber', centralId: 'cen-bico', quantidade: 20, justificativa: 'Remanejamento por excesso de saldo na ATA', usuario: 'Secretário Bico do Papagaio' });

    db.inserir('contratos', { id: 'ct-002', ataId: 'ata-001', escolaId: ESC, centralId: 'cen-bico', numero: '002/2025', data: R(-13, 1), inicioVigencia: R(-13, 1), fimVigencia: R(-2, 1), observacoes: '', numeroProcesso: '2024.0091', itens: [{ id: uid(), produtoId: 'pr-macarrao', nome: 'Macarrão Espaguete', unidade: 'PCT', quantidade: 100, fornecedorId: 'fo-bico', valorUnitario: 10 }] });
    db.inserir('contratos', { id: 'ct-015', ataId: 'ata-005', escolaId: ESC, centralId: 'cen-bico', numero: '015/2026', data: R(-10, 28), inicioVigencia: R(-9, 1), fimVigencia: R(3, 31), observacoes: 'Entrega na unidade escolar', numeroProcesso: '2026.0012', itens: [
      { id: uid(), produtoId: 'pr-arroz', nome: 'Arroz Tipo 1', unidade: 'PCT', quantidade: 200, fornecedorId: 'fo-coop', valorUnitario: 27.9 },
      { id: uid(), produtoId: 'pr-feijao', nome: 'Feijão Carioca', unidade: 'KG', quantidade: 300, fornecedorId: 'fo-coop', valorUnitario: 8.5 },
      { id: uid(), produtoId: 'pr-leite', nome: 'Leite Integral UHT', unidade: 'L', quantidade: 500, fornecedorId: 'fo-terra', valorUnitario: 4.89 }] });
    db.inserir('contratos', { id: 'ct-019', ataId: 'ata-007', escolaId: ESC, centralId: 'cen-bico', numero: '019/2026', data: R(-8, 8), inicioVigencia: R(-8, 10), fimVigencia: addDias(H, 10), observacoes: 'Chamada pública agricultura familiar', numeroProcesso: '2026.0040', itens: [
      { id: uid(), produtoId: 'pr-alface', nome: 'ALFACE KG', unidade: 'KG', quantidade: 150, fornecedorId: 'fo-sitio', valorUnitario: 23.4 },
      { id: uid(), produtoId: 'pr-acerola', nome: 'POLPA DE ACEROLA 1KG', unidade: 'KG', quantidade: 90, fornecedorId: 'fo-frutas', valorUnitario: 14.22 }] });

    db.lista('atas').filter((x) => x.aprovado && x.escolaId === ESC && x.fimVigencia >= H).forEach((x) => criarContratoDaAta(x)); // ATA003 aparece em Contratos para completar

    // ---------- estoque ----------
    const loteCentral = (id: string, produtoId: string, codigo: string, nome: string, qtd: number, vu: number, data: string) =>
      db.inserir('lotes', { id, escolaId: ESC, produtoId, codigo, nome, unidade: 'KG', quantidadeInicial: qtd, saldo: qtd, valorUnitario: vu, fornecedor: 'Transferência da Central', notaFiscal: '-', data });
    loteCentral('lt-alface', 'pr-alface', '446', 'ALFACE KG', 5, 23.4, R(-1, 9));
    const acerola = loteCentral('lt-acerola', 'pr-acerola', '112', 'POLPA DE ACEROLA 1KG', 20, 14.22, R(-1, 9));
    const abacaxi = loteCentral('lt-abacaxi', 'pr-abacaxi', '0004', 'POLPA DE ABACAXI', 12, 9.8, R(-2, 1));
    registrarSaida(abacaxi, 12, R(-2, 7), 'Distribuição para a merenda', 'Secretário Bico do Papagaio');
    registrarSaida(db.achar('lotes', acerola.id)!, 1, R(-1, 16), 'Preparo de suco - merenda', 'Secretário Bico do Papagaio');
    const nota = lancarNotaFiscal({
      escolaId: ESC, fornecedorId: 'fo-coop', numero: '13569', serie: '1', dataEmissao: R(-3, 5), dataLancamento: R(-3, 6), valorTotal: 813, valorProdutos: 813,
      itens: [{ id: uid(), produtoId: 'pr-arroz', codigo: '0011', nome: 'Arroz Tipo 1', unidade: 'PCT', quantidade: 20, valorUnitario: 27.9 },
        { id: uid(), produtoId: 'pr-feijao', codigo: '0012', nome: 'Feijão Carioca', unidade: 'KG', quantidade: 30, valorUnitario: 8.5 }],
      programacaoFinanceira: R(-3, 10), contratoId: 'ct-015', tipoDespesaId: 'td-mer', tipoAplicacaoId: 'ta-mer', observacoes: '', origem: 'Manual',
    }, { criarConta: true });

    // ---------- recursos a receber ----------
    const rec = (descricao: string, fonte: string, tipo: string, prevista: string, valor: number, doc: string, receber?: { data: string; conta: string }) => {
      const [r] = criarRecurso({ escolaId: ESC, descricao, fontePagadoraId: fonte, tipoRecursoId: tipo, dataPrevista: prevista, dataLancamento: prevista, valor, numeroDocumento: doc, observacoes: '' });
      if (receber) registrarRecebimento(r.id, { data: receber.data, contaBancariaId: receber.conta, valor, juros: 0, desconto: 0, observacao: '' });
      return r;
    };
    rec('Repasse PDDE Básico - 1ª parcela', 'fp-gov', 'tr-pdde-cus', R(-8, 2), 15000, 'DO 10-2025', { data: R(-8, 3), conta: 'cb-mov' });
    rec('Repasse PDDE Capital', 'fp-gov', 'tr-pdde-cap', R(-3, 17), 990, 'OB 2026-0117', { data: R(-3, 17), conta: 'cb-mov' });
    for (let i = 5; i >= 1; i--) rec(`Complemento municipal da merenda - ${mesNome(R(-i, 1))}`, 'fp-pref', 'tr-mun', R(-i, 15), 720, `TR ${R(-i, 15).slice(5, 7)}${R(-i, 15).slice(2, 4)}`, { data: R(-i, 15), conta: 'cb-mov' });
    rec('Rendimento de aplicação financeira', 'fp-gov', 'tr-rend-cus', R(-4, 31), 38.6, 'EXT', { data: R(-4, 31), conta: 'cb-apl' });
    rec('Rendimento de aplicação - semestre anterior', 'fp-gov', 'tr-rend-cus', R(-5, 15), 400, 'EXT-SEM');
    rec('Repasse municipal - próxima parcela', 'fp-pref', 'tr-mun', R(1, 11), 350, '547821');
    rec('Repasse PDDE Qualidade', 'fp-gov', 'tr-pdde-cus', R(-1, 23), 910, '745211');
    rec('Repasse da Secretaria - material pedagógico', 'fp-sec', 'tr-mun', H, 850, '85231');

    // ---------- contas a pagar ----------
    const pagar = (descricao: string, fornecedorId: string, venc: string, valor: number, doc: string, tipoDespesaId: string, tipoAplicacaoId: string, pago?: { data: string; conta: string; valor?: number }) => {
      const [c] = criarContaPagar({ escolaId: ESC, descricao, fornecedorId, vencimento: venc, dataLancamento: venc, valor, numeroDocumento: doc, tipoDespesaId, tipoAplicacaoId, observacoes: '' });
      if (pago) registrarPagamento(c.id, { data: pago.data, contaBancariaId: pago.conta, valor: pago.valor ?? valor, juros: 0, desconto: 0, observacao: '' });
      return c;
    };
    for (let i = 5; i >= 1; i--) {
      pagar(`Conta de água - ${mesNome(R(-i, 1))}`, 'fo-agua', R(-i, 18), 115 + i * 3.5, `41${20 + i}`, 'td-agua', 'ta-cus', { data: R(-i, 18), conta: 'cb-mov' });
      pagar(`Hortifrúti do mês - ${mesNome(R(-i, 1))}`, 'fo-frutas', R(-i, 25), 280 + i * 22.4, `99${10 + i}`, 'td-mer', 'ta-mer', { data: R(-i, 25), conta: 'cb-mov' });
    }
    pagar('Notebook para a secretaria', 'fo-alianca', R(-4, 25), 5800, '8745412', 'td-equip', 'ta-cap', { data: R(-4, 25), conta: 'cb-mov' });
    pagar('Jogos pedagógicos - educação infantil', 'fo-bico', R(-6, 15), 1000, 'nf 545454', 'td-jogos', 'ta-cus', { data: R(-6, 15), conta: 'cb-mov', valor: 100 });
    pagar('Material de limpeza', 'fo-alianca', R(1, 20), 286.4, '33871', 'td-cons', 'ta-cus');
    pagar('Hortifrúti da semana', 'fo-frutas', H, 340.5, '9921', 'td-mer', 'ta-mer');
    pagar('Gás de cozinha (GLP)', 'fo-toc', addDias(H, 6), 398, '1102', 'td-mer', 'ta-mer');
    criarContaPagar({ escolaId: ESC, descricao: 'Kit de robótica educacional', fornecedorId: 'fo-central', vencimento: R(-1, 28), dataLancamento: R(-1, 10), valor: 960, numeroDocumento: '25412', tipoDespesaId: 'td-equip', tipoAplicacaoId: 'ta-cap', observacoes: 'Pagamento em 3 parcelas' },
      { qtd: 3, periodicidade: 'Mensal', primeira: R(-1, 28) });
    const cNota = db.lista('contasPagar').find((c) => c.notaId === nota.id);
    if (cNota) registrarPagamento(cNota.id, { data: R(-3, 10), contaBancariaId: 'cb-mov', valor: 813, juros: 0, desconto: 0, observacao: 'Pago via PIX' });
    transferirEntreContas(ESC, 'cb-mov', 'cb-apl', 1000, R(-3, 20), 'Transferência para Conta Aplicação');

    // ---------- extratos OFX: o do mês -3 bate com as transações do sistema (para testar a conciliação automática) ----------
    const t = (fitid: string, tipo: 'Crédito' | 'Débito', data: string, valor: number, descricao: string) => ({ id: uid(), fitid, tipo, data, valor, descricao, status: 'Pendente' as const });
    const mes3 = R(-3, 1).slice(0, 7);
    const doMes = db.lista('transacoes').filter((x) => x.contaBancariaId === 'cb-mov' && x.data.startsWith(mes3));
    db.inserir('ofxImportacoes', { escolaId: ESC, arquivo: `extrato_${mes3.replace('-', '')}.ofx`, data: R(-2, 2) + 'T10:15:00.000Z', contaBancariaId: 'cb-mov', status: 'Processado', transacoes: [
      ...doMes.map((x, i) => t(`${x.data.replace(/-/g, '')}${String(i + 1).padStart(2, '0')}`, x.tipo, x.data, x.valor, x.tipo === 'Crédito' ? `CRED ${x.descricao.toUpperCase().slice(0, 28)}` : `DEB ${x.descricao.toUpperCase().slice(0, 28)}`)),
      t(`${mes3.replace('-', '')}2899`, 'Débito', R(-3, 28), 12.9, 'TARIFA PACOTE SERVICOS')] });
    db.inserir('ofxImportacoes', { escolaId: ESC, arquivo: 'extrato.bck', data: R(-14, 8) + 'T09:00:00.000Z', contaBancariaId: 'cb-mov', status: 'Processado', transacoes: [
      t('20250901001', 'Crédito', R(-15, 28), 1200, 'Transferência de João'), t('20250813001', 'Débito', R(-15, 9), 99.99, 'Assinatura mensal'),
      t('20250808001', 'Débito', R(-15, 7), 200, 'Pagamento do aluguel'), t('20250807001', 'Crédito', R(-15, 6), 3000, 'Depósito de salário'),
      t('20250805001', 'Débito', R(-15, 3), 150.75, 'Compra no supermercado')] });

    // ---------- patrimônio ----------
    db.definir('patrCategorias', ['Equipamento Eletrônico', 'Infraestrutura', 'Material Didático', 'Mobiliário']);
    db.definir('patrLocais', ['Armazem', 'Biblioteca', 'Laboratório', 'Refeitório', 'Sala de Aula', 'Secretaria']);
    db.definir('patrEstados', ['Excelente', 'Bom', 'Regular', 'Ruim', 'Péssimo']);
    const item = (codigo: string, descricao: string, categoria: string, local: string, estado: string, data: string, valor: number, extra: object = {}) =>
      db.inserir('patrimonio', { escolaId: ESC, codigo, descricao, categoria, local, estado, dataAquisicao: data, valor, numeroPatrimonio: '', numeroNF: '', doacao: false, observacoes: '', status: 'Ativo', inventario: 'Pendente', ...extra });
    item('PAT-001', 'Mesa', 'Mobiliário', 'Laboratório', 'Excelente', '2025-10-08', 100);
    item('PAT-002', 'Computador Dell', 'Equipamento Eletrônico', 'Laboratório', 'Excelente', '2025-10-02', 1500, { numeroPatrimonio: '852-123', numeroNF: '123', observacoes: 'teste' });
    const proj = item('PAT-003', 'Projetor Epson PowerLite', 'Equipamento Eletrônico', 'Sala de Aula', 'Bom', '2024-03-15', 3200, { numeroPatrimonio: '852-124', fornecedorId: 'fo-alianca', numeroNF: '7781' });
    item('PAT-004', 'Estante de aço 6 prateleiras', 'Mobiliário', 'Biblioteca', 'Regular', '2022-05-10', 450);
    item('PAT-005', 'Fogão industrial 6 bocas', 'Infraestrutura', 'Refeitório', 'Bom', '2023-02-20', 2800, { doacao: true, observacoes: 'Recebido em doação da Prefeitura' });
    item('PAT-006', 'Kit de robótica educacional', 'Material Didático', 'Laboratório', 'Excelente', R(-1, 28), 960, { fornecedorId: 'fo-central', numeroNF: '25412' });
    const vent = item('PAT-007', 'Ventilador de teto', 'Infraestrutura', 'Sala de Aula', 'Ruim', '2019-08-12', 220, { status: 'Baixado' });
    db.inserir('movPatrimonio', { escolaId: ESC, itemId: proj.id, data: R(-9, 10), origem: 'Secretaria', destino: 'Sala de Aula', responsavel: 'Juliana Araújo', documento: 'MOV-2025-004', motivo: 'Uso nas aulas do 9º ano' });
    db.inserir('baixasPatrimonio', { escolaId: ESC, itemId: vent.id, data: R(-1, 3), motivo: 'Quebra', valor: 0, responsavel: 'Juliana Araújo', observacoes: 'Motor queimado, sem conserto' });
    db.inserir('termosDoacao', { numero: 'TER-2026-001', data: R(-2, 2), escolaOrigemId: ESC, escolaDestinoId: 'esc-saber', itens: [{ id: uid(), descricao: 'Carteira escolar com braço', quantidade: 10, nf: '4521', nfData: '2023-02-10', valorUnitario: 180 }], local: 'Paraíso do Tocantins - TO', responsavel: 'Juliana Araújo', dirigente: 'Paulo César', observacoes: 'Carteiras excedentes após ampliação' });
    db.inserir('relatoriosPatrimonio', { nome: 'Inventário Completo', data: '2023-09-15', geradoPor: 'Maria Silva' });
    db.inserir('relatoriosPatrimonio', { nome: 'Itens por Categoria', data: '2023-09-10', geradoPor: 'João Santos' });
    db.inserir('relatoriosPatrimonio', { nome: 'Baixas Patrimoniais', data: '2023-09-05', geradoPor: 'Carlos Mendes' });
  });
  return db.estado;
}
