/* Telas mostradas na galeria "Conhecer Módulos".
   As imagens ficam em assets/img/modulos/<img>.webp (1440 x 900, com dados fictícios).
   Para acrescentar uma tela, salve a imagem na pasta e inclua uma linha em "telas". */
const MODULOS = [
  { id: 'painel', nome: 'Painel', icone: 'i-dashboard-square-01', descricao: 'Visão geral da gestão, com indicadores financeiros e operacionais.', telas: [
    { img: 'painel', legenda: 'Contratos ativos, produtos em estoque e receitas x despesas dos últimos meses.' },
    { img: 'ajuda', legenda: 'O botão Ajuda, em cada módulo, mostra na própria tela onde clicar em cada etapa.' } ] },
  { id: 'produtos', nome: 'Produtos', icone: 'i-shopping-basket', descricao: 'Cadastro dos itens comprados por licitação ou compra direta.', telas: [
    { img: 'produtos', legenda: 'Lista de produtos, com importação e exportação em Excel.' } ] },
  { id: 'estoque', nome: 'Estoque', icone: 'i-database-restore', descricao: 'Entradas por nota fiscal (XML), saídas, saldo atual e custo.', telas: [
    { img: 'estoque-xml', legenda: 'Na importação do XML, cada item da nota é conferido com o contrato vigente.' },
    { img: 'estoque-saldo', legenda: 'Produtos em estoque, com saldo, custo e saída individual ou em lote.' } ] },
  { id: 'financeiro', nome: 'Financeiro', icone: 'i-money-receive-circle', descricao: 'Bancos, contas a pagar, recursos a receber e relatórios.', telas: [
    { img: 'financeiro-pagar', legenda: 'Contas a pagar, com situação, vencimento e registro de pagamento.' },
    { img: 'financeiro-conciliacao', legenda: 'Conciliação bancária com o extrato importado em arquivo OFX.' },
    { img: 'financeiro-fluxo', legenda: 'Fluxo de caixa mês a mês, com o que já foi realizado e o que está previsto.' },
    { img: 'financeiro-prestacao', legenda: 'Relatório de prestação de contas em Excel, por período e tipo de recurso.' } ] },
  { id: 'contabilidade', nome: 'Contabilidade', icone: 'i-calculation', descricao: 'Lançamentos automáticos e manuais e demonstrações contábeis.', telas: [
    { img: 'contabilidade-lancamentos', legenda: 'Lançamentos numerados, gerados pelo Financeiro e pelo Estoque.' },
    { img: 'contabilidade-dre', legenda: 'DRE do exercício, com exportação em PDF e Excel.' },
    { img: 'contabilidade-razao', legenda: 'Livro Razão com o número de cada lançamento, na tela, em PDF ou em Excel.' } ] },
  { id: 'planejamento', nome: 'Planejamento', icone: 'i-event-calendar', descricao: 'ATA de registro de preços e transferência de saldo entre escolas.', telas: [
    { img: 'planejamento', legenda: 'ATAs com vigência, itens e aprovação. Depois de aprovada, a ATA vai para Contratos.' } ] },
  { id: 'contratos', nome: 'Contratos', icone: 'i-file-alt', descricao: 'Vencedores da licitação, validade e situação de cada contrato.', telas: [
    { img: 'contratos', legenda: 'Acompanhamento da vigência, com destaque para o que vence ou precisa ser completado.' },
    { img: 'contratos-completar', legenda: 'O contrato criado pela ATA já traz os itens: faltam número, fornecedor e valores.' } ] },
  { id: 'fornecedores', nome: 'Fornecedores', icone: 'i-delivery-truck-01', descricao: 'Cadastro de todos os fornecedores das unidades.', telas: [
    { img: 'fornecedores', legenda: 'Fornecedores com CNPJ, agricultura familiar e conta contábil vinculada.' } ] },
  { id: 'patrimonio', nome: 'Patrimônio', icone: 'i-building-03', descricao: 'Bens da escola, movimentações e transferências.', telas: [
    { img: 'patrimonio', legenda: 'Cadastro dos bens, com local, estado de conservação e valor.' },
    { img: 'patrimonio-inventario', legenda: 'Inventário para conferir cada bem no local.' } ] },
  { id: 'configuracoes', nome: 'Configurações', icone: 'i-configuration-01', descricao: 'Unidades, usuários e acessos.', telas: [
    { img: 'configuracoes', legenda: 'Cada usuário tem seu e-mail, sua escola e seus próprios acessos.' } ] },
];
