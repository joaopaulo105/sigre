// Tipos de dados do SIGRE. Todas as datas são strings ISO (AAAA-MM-DD).

export interface Base { id: string; criadoEm?: string; atualizadoEm?: string }

export interface Central extends Base {
  nome: string; cnpj: string; responsavel: string; endereco: string; cidade: string; descricao: string;
}
export interface FontePagadora extends Base {
  nome: string; cnpj: string; descricao: string; ativo: boolean; contaContabilId?: string;
}
export interface Escola extends Base {
  nome: string; nomeFantasia: string; cnpj: string; diretor: string; cpfDiretor: string; responsavel: string;
  cpfResponsavel: string; email: string; telefone: string; endereco: string; cidade: string;
  centralId?: string; fontePagadoraId?: string; logo?: string;
  contador: string; crcContador: string; crcOrganizacao: string; cnpjContador: string; ativo: boolean;
  /** Permite lançar nota fiscal sem contrato vigente ou com itens fora da ATA/contrato (padrão: não permite) */
  permitirNFSemContrato?: boolean;
}

export type Acao = 'sidebar' | 'visualizar' | 'cadastrar' | 'editar' | 'excluir';
export type PermModulo = Record<Acao, boolean> & { subs?: Record<string, boolean> };
export interface Perfil extends Base {
  chave: string; nome: string; nivel: number; escopo: 'global' | 'school' | 'purchasing_center' | 'default';
  criarUsuarios: boolean; criarEscolas: boolean; criarCentrais: boolean;
  acessoContratos: string; acessoContabil: string; ativo: boolean;
  modulos: Record<string, PermModulo>;
}
export interface Usuario extends Base {
  nome: string; email: string; senha: string; matricula: string; perfil: string;
  escolaId?: string; centralId?: string; ativo: boolean;
  /** Acessos próprios deste login. Sem isso, valem os acessos do perfil. */
  permissoes?: Record<string, PermModulo>;
}

export const UNIDADES = [
  ['CX', 'Caixa'], ['FD', 'Fardo'], ['G', 'Grama'], ['KG', 'Quilograma'], ['L', 'Litro'], ['METRO', 'Metro'],
  ['ML', 'Mililitro'], ['OUTRO', 'Outro'], ['PAR', 'Par'], ['PC', 'Peça'], ['PCT', 'Pacote'], ['UN', 'Unidade'],
] as const;

export interface Produto extends Base {
  escolaId: string; codigo: string; nome: string; descricao: string; unidade: string;
  agricFamiliar: boolean; indicacao: string; restricao: string;
}
export interface Fornecedor extends Base {
  escolaId: string; razaoSocial: string; nomeFantasia: string; cnpj: string; ie: string; im: string;
  agricFamiliar: '' | 'SIM' | 'NÃO'; contaContabilId?: string;
}

export interface ItemNF { id: string; produtoId?: string; codigo: string; nome: string; unidade: string; quantidade: number; valorUnitario: number }
export interface NotaFiscal extends Base {
  escolaId: string; fornecedorId: string; numero: string; serie?: string; chave?: string; dataEmissao: string; dataLancamento: string;
  valorTotal: number; valorProdutos: number; itens: ItemNF[]; programacaoFinanceira?: string; contratoId?: string;
  tipoDespesaId?: string; tipoAplicacaoId?: string; observacoes: string; origem: 'Manual' | 'XML'; contaPagarId?: string;
}
/** Liga o item de um fornecedor (como vem no XML) ao produto do contrato, para a próxima nota já vir preenchida */
export interface VinculoItemNF extends Base { escolaId: string; cnpj: string; codigo: string; nome: string; produtoId: string }
/** Lote de estoque gerado por uma entrada (nota fiscal ou transferência). */
export interface Lote extends Base {
  escolaId: string; notaId?: string; produtoId?: string; codigo: string; nome: string; unidade: string;
  quantidadeInicial: number; saldo: number; valorUnitario: number; fornecedor: string; notaFiscal: string; data: string;
}
export interface MovEstoque extends Base {
  escolaId: string; loteId: string; data: string; produto: string; codigo: string; unidade: string; quantidade: number;
  valorUnitario: number; motivo: string; tipo: 'Saída' | 'Entrada'; responsavel: string; lote?: boolean;
}
export interface HistoricoEstoque extends Base {
  escolaId: string; categoria: 'saida' | 'exclusao'; dataHora: string; produto: string; quantidade: number; unidade: string;
  valorTotal: number; motivo: string; responsavel: string; detalhe?: string;
}

export interface Banco extends Base { nome: string; codigo: string }
export interface ContaBancaria extends Base {
  escolaId: string; bancoId: string; agencia: string; conta: string; tipoConta: string; tipoRecursoId?: string;
  descricao: string; saldoInicial: number; dataSaldo: string; contaContabilId?: string;
}
export interface Transacao extends Base {
  escolaId: string; contaBancariaId: string; data: string; descricao: string; valor: number; tipo: 'Débito' | 'Crédito';
  tipoRecursoId?: string; tipoDespesaId?: string; pessoa: string; status: 'Pendente' | 'Conciliado';
  origem: { tipo: 'pagamento' | 'recebimento' | 'transferencia' | 'manual'; id: string; pai?: string }; ofxId?: string;
}
export interface OfxTransacao { id: string; fitid: string; tipo: 'Crédito' | 'Débito'; data: string; valor: number; descricao: string; status: 'Pendente' | 'Conciliado'; transacaoId?: string }
export interface OfxImportacao extends Base {
  escolaId: string; arquivo: string; data: string; contaBancariaId: string; status: 'Processado' | 'Erro'; transacoes: OfxTransacao[]; lidas?: number; erro?: string;
}

export interface Pagamento { id: string; data: string; contaBancariaId: string; valor: number; juros: number; desconto: number; comprovante?: { nome: string; url: string }; observacao: string }
export interface ContaPagar extends Base {
  escolaId: string; descricao: string; fornecedorId: string; vencimento: string; dataLancamento: string; valor: number;
  numeroDocumento: string; tipoDespesaId: string; tipoAplicacaoId: string; observacoes: string;
  parcela?: { numero: number; total: number; grupo: string }; notaId?: string; pagamentos: Pagamento[];
}
export interface RecursoReceber extends Base {
  escolaId: string; descricao: string; fontePagadoraId: string; tipoRecursoId: string; dataPrevista: string; dataLancamento: string;
  valor: number; numeroDocumento: string; observacoes: string; parcela?: { numero: number; total: number; grupo: string };
  recebimentos: Pagamento[];
}
export interface TipoRecurso extends Base { nome: string; tipoAplicacaoId?: string; recursoAplicacao: boolean; descricao: string; ativo: boolean; contaContabilId?: string }
export interface TipoAplicacao extends Base { nome: string; descricao: string; ativo: boolean }
export interface TipoDespesa extends Base { nome: string; descricao: string; ativo: boolean; contaContabilId?: string }

export interface ItemAta { id: string; produtoId: string; quantidade: number; observacoes: string }
export interface Ata extends Base {
  nome: string; escolaId: string; centralId?: string; dataAta: string; inicioVigencia: string; fimVigencia: string;
  observacoes: string; aprovado: boolean; aprovadoPor?: string; dataAprovacao?: string; itens: ItemAta[];
}
export interface HistoricoAta extends Base { ataId: string; ata: string; escolaId: string; acao: 'Aprovação' | 'Reversão'; status: 'Aprovado' | 'Pendente'; usuario: string; data: string }
export interface TransferenciaSaldo extends Base {
  data: string; ataId: string; itemId: string; escolaOrigemId: string; escolaDestinoId?: string; centralId?: string;
  quantidade: number; justificativa: string; usuario: string;
}
export interface ItemContrato { id: string; produtoId?: string; nome: string; unidade: string; quantidade: number; fornecedorId?: string; valorUnitario: number; observacoes?: string }
export interface Contrato extends Base {
  ataId?: string; escolaId: string; centralId?: string; numero: string; data: string; inicioVigencia: string; fimVigencia: string;
  observacoes: string; numeroProcesso: string; itens: ItemContrato[];
}

export interface ContaContabil extends Base {
  codigo: string; nome: string; classe: string; tipo: string; natureza: string; ativo: boolean;
  aceitaLancamento: boolean; contaDeficit: boolean; obrigatoria: boolean;
}
export interface ItemLanc { id: string; contaId: string; natureza: 'D' | 'C'; valor: number }
export interface Lancamento extends Base {
  escolaId: string; numero: number; data: string; historico: string; tipo: 'Automático' | 'Manual';
  status: 'Pendente' | 'Conciliado'; origem?: { tipo: string; id: string; rotulo: string }; itens: ItemLanc[];
}
/** Lançamento excluído: guarda o número e os dados originais para auditoria. O número nunca é reaproveitado. */
export interface LancamentoExcluido extends Lancamento { excluidoEm: string; excluidoPor: string; motivo: string }
export interface Encerramento extends Base { escolaId: string; ano: number; data: string; contaId: string; lancamentoId: string }
export interface OpcaoPlano { codigo: string; nome: string; ordem: number; cor?: string }
export interface ConfigPlano { classes: OpcaoPlano[]; tipos: OpcaoPlano[]; naturezas: OpcaoPlano[] }

export interface ItemPatrimonio extends Base {
  escolaId: string; codigo: string; descricao: string; categoria: string; local: string; estado: string; dataAquisicao: string;
  valor: number; numeroPatrimonio: string; fornecedorId?: string; numeroNF: string; doacao: boolean; observacoes: string;
  status: 'Ativo' | 'Baixado'; inventario: 'Pendente' | 'Verificado' | 'Não Localizado';
}
export interface MovPatrimonio extends Base { escolaId: string; itemId: string; data: string; origem: string; destino: string; responsavel: string; documento: string; motivo: string }
export interface BaixaPatrimonio extends Base { escolaId: string; itemId: string; data: string; motivo: string; valor: number; responsavel: string; observacoes: string }
export interface TransfPatrimonio extends Base { itemId: string; tipo: string; escolaOrigemId: string; escolaDestinoId: string; data: string; responsavel: string; motivo: string; status: 'Pendente' | 'Concluída' }
export interface ItemTermo { id: string; descricao: string; quantidade: number; nf: string; nfData: string; valorUnitario: number }
export interface TermoDoacao extends Base {
  numero: string; data: string; escolaOrigemId: string; escolaDestinoId: string; itens: ItemTermo[];
  local: string; responsavel: string; dirigente: string; observacoes: string;
}
export interface RelatorioGerado extends Base { nome: string; data: string; geradoPor: string }

export interface DB {
  /** Versão da estrutura dos dados (ver migracao.ts) */
  versao: number;
  centrais: Central[]; fontesPagadoras: FontePagadora[]; escolas: Escola[]; perfis: Perfil[]; usuarios: Usuario[];
  produtos: Produto[]; fornecedores: Fornecedor[]; notasFiscais: NotaFiscal[]; vinculosItemNF: VinculoItemNF[]; lotes: Lote[]; movEstoque: MovEstoque[];
  historicoEstoque: HistoricoEstoque[]; bancos: Banco[]; contasBancarias: ContaBancaria[]; transacoes: Transacao[];
  ofxImportacoes: OfxImportacao[]; contasPagar: ContaPagar[]; recursosReceber: RecursoReceber[]; tiposRecurso: TipoRecurso[];
  tiposAplicacao: TipoAplicacao[]; tiposDespesa: TipoDespesa[]; atas: Ata[]; historicoAtas: HistoricoAta[]; transferenciasSaldo: TransferenciaSaldo[];
  contratos: Contrato[]; contasContabeis: ContaContabil[]; lancamentos: Lancamento[]; lancamentosExcluidos: LancamentoExcluido[]; encerramentos: Encerramento[];
  configPlano: ConfigPlano; patrimonio: ItemPatrimonio[]; patrCategorias: string[]; patrLocais: string[]; patrEstados: string[];
  movPatrimonio: MovPatrimonio[]; baixasPatrimonio: BaixaPatrimonio[]; transfPatrimonio: TransfPatrimonio[];
  termosDoacao: TermoDoacao[]; relatoriosPatrimonio: RelatorioGerado[];
}
export type ColecaoLista = { [K in keyof DB]: DB[K] extends Array<infer T> ? (T extends Base ? K : never) : never }[keyof DB];
