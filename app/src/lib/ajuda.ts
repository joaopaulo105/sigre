// Guias de ajuda de cada módulo. Cada passo destaca um botão ou campo da tela e explica o que fazer.
// Para acrescentar um vídeo, preencha "video" com o link (YouTube, por exemplo): o botão "Assistir ao vídeo" aparece sozinho.

export interface PassoAjuda {
  titulo: string; texto: string;
  /** Texto do botão ou da aba a destacar */
  botao?: string;
  /** Rótulo do campo a destacar */
  campo?: string;
  /** Seletor CSS, para o que não é botão nem campo */
  alvo?: string;
  /** Abre a tela seguinte: ao avançar, o sistema clica no botão pelo usuário */
  clicar?: boolean;
  /** O que dizer quando o botão não está na tela (sem permissão ou lista vazia) */
  semAlvo?: string;
}
export interface GuiaAjuda { id: string; titulo: string; descricao: string; aba?: string; passos: PassoAjuda[]; video?: string }

export const AJUDA: Record<string, GuiaAjuda[]> = {
  painel: [
    { id: 'conhecer', titulo: 'Conhecer o painel', descricao: 'O que cada parte da tela inicial mostra', passos: [
      { titulo: 'Atalhos', texto: 'Os quatro botões do alto levam direto às tarefas mais comuns: contrato, produto, nota fiscal e financeiro.', botao: 'Novo Contrato' },
      { titulo: 'Avisos', texto: 'O sino mostra contas que vencem, recursos previstos para hoje e contratos que precisam ser completados. Clique em um aviso para ir até ele.', alvo: '[aria-label="Notificações"]' },
      { titulo: 'Seu usuário', texto: 'Aqui você vê a escola em que está, exporta o backup dos dados e sai do sistema.', alvo: 'header .linha-confluencia' },
    ] },
  ],
  produtos: [
    { id: 'cadastrar', titulo: 'Cadastrar um produto', descricao: 'Para usar em ATAs, contratos e notas fiscais', passos: [
      { titulo: 'Abrir o cadastro', texto: 'Clique em Cadastrar Produtos.', botao: 'Cadastrar Produtos', clicar: true },
      { titulo: 'Preencher', texto: 'Informe o nome e a unidade. Use o mesmo nome da licitação para facilitar a ligação com o contrato.', alvo: '[role="dialog"]' },
      { titulo: 'Salvar', texto: 'Confira os dados e salve. O produto já pode ser usado em uma ATA.', alvo: '[role="dialog"] footer button:last-child' },
    ] },
    { id: 'excel', titulo: 'Importar produtos do Excel', descricao: 'Para cadastrar vários de uma vez', passos: [
      { titulo: 'Baixar o modelo', texto: 'Baixe a planilha modelo e preencha uma linha por produto, sem mudar os títulos das colunas.', botao: 'Baixar Modelo Excel' },
      { titulo: 'Enviar a planilha', texto: 'Escolha o arquivo preenchido. O sistema avisa quais linhas não puderam ser importadas.', botao: 'Selecionar Arquivo' },
    ] },
  ],
  estoque: [
    { id: 'xml', titulo: 'Importar uma nota fiscal (XML)', descricao: 'Dá entrada nos itens e cria a conta a pagar', aba: 'entradas', passos: [
      { titulo: 'Abrir a importação', texto: 'Clique em Importar XML NF-e.', botao: 'Importar XML NF-e', clicar: true },
      { titulo: 'Escolher o arquivo', texto: 'Selecione o XML da nota. Os itens e o valor aparecem logo abaixo.', campo: 'Arquivo XML' },
      { titulo: 'Vincular o contrato', texto: 'Escolha o contrato vigente. Se ele não estiver na lista, abra Contratos e complete número, fornecedor e valor unitário. Depois confira a que produto do contrato corresponde cada item da nota.', campo: 'Vincular Contrato Vigente' },
      { titulo: 'Classificar a despesa', texto: 'Escolha o tipo de despesa e o tipo de aplicação. Eles aparecem no histórico contábil e na prestação de contas.', campo: 'Tipo de Despesa' },
      { titulo: 'Importar', texto: 'Clique em Importar XML. Os itens entram no estoque e a conta a pagar é criada.', alvo: '[role="dialog"] footer button:last-child' },
    ] },
    { id: 'saida', titulo: 'Registrar a saída de um produto', descricao: 'Merenda, limpeza e outros consumos', aba: 'movimentacoes', passos: [
      { titulo: 'Escolher o tipo de saída', texto: 'Use Saída Individual para um produto ou Saída em Lote para vários.', botao: 'Saída Individual', clicar: true },
      { titulo: 'Preencher', texto: 'Escolha o produto, a quantidade, a data e o motivo. O sistema não deixa sair mais do que há em estoque.', alvo: '[role="dialog"]' },
      { titulo: 'Salvar', texto: 'Ao salvar, o saldo do estoque é atualizado na hora.', alvo: '[role="dialog"] footer button:last-child' },
    ] },
  ],
  financeiro: [
    { id: 'pagar', titulo: 'Lançar e pagar uma conta', descricao: 'Contas que não vieram de nota fiscal', aba: 'pagar', passos: [
      { titulo: 'Nova conta', texto: 'Clique em Nova Conta.', botao: 'Nova Conta', clicar: true },
      { titulo: 'Preencher', texto: 'Informe descrição, fornecedor, vencimento, número do documento e tipos. No valor, digite 5000 e o campo mostra 5.000,00.', campo: 'Valor' },
      { titulo: 'Criar', texto: 'Ao criar, a conta fica Pendente e o lançamento contábil é feito sozinho.', alvo: '[role="dialog"] footer button:last-child' },
      { titulo: 'Registrar o pagamento', texto: 'Quando pagar, clique no botão verde de pagamento, na linha da conta. Informe a data e a conta bancária.', alvo: '[title="Registrar pagamento"]', semAlvo: 'Quando houver uma conta Pendente, o botão verde de pagamento aparece na linha dela, na coluna Ações.' },
    ] },
    { id: 'receber', titulo: 'Registrar um recurso a receber', descricao: 'Repasses federais, estaduais e municipais', aba: 'receber', passos: [
      { titulo: 'Novo lançamento', texto: 'Clique em Novo Lançamento.', botao: 'Novo Lançamento', clicar: true },
      { titulo: 'Preencher', texto: 'Informe a fonte pagadora, a data prevista, o valor, o número do documento e o tipo de recurso.', campo: 'Fonte Pagadora' },
      { titulo: 'Criar', texto: 'O recurso fica Pendente até você registrar o recebimento, pelo botão verde na linha dele.', alvo: '[role="dialog"] footer button:last-child' },
    ] },
    { id: 'conciliar', titulo: 'Importar o extrato e conciliar', descricao: 'Confere o banco com o sistema', aba: 'ofx', passos: [
      { titulo: 'Enviar o extrato', texto: 'No site do banco, baixe o extrato no formato OFX. Depois escolha a conta e selecione o arquivo aqui.', botao: 'Selecionar Arquivo' },
      { titulo: 'Ir para a conciliação', texto: 'Com o extrato importado, abra Conciliação Bancária.', botao: 'Conciliação Bancária', clicar: true },
      { titulo: 'Escolher a conta', texto: 'Selecione a conta bancária. O sistema sugere os pares com mesmo valor e data próxima, e você confirma.', alvo: 'main select' },
    ] },
    { id: 'fluxo', titulo: 'Acompanhar o fluxo de caixa', descricao: 'O que já passou pelo banco e o que está previsto', aba: 'fluxo', passos: [
      { titulo: 'Período', texto: 'A tela já abre com os três meses anteriores e os três seguintes. Ajuste as datas, se precisar.', campo: 'Data Inicial' },
      { titulo: 'Realizado e previsto', texto: 'O realizado vem das transações bancárias. O previsto vem das contas a pagar e dos recursos a receber em aberto. Clique em um mês para ver cada movimento.', alvo: 'main table' },
      { titulo: 'Exportar', texto: 'O Excel leva o resumo por mês e a lista de movimentos.', botao: 'Exportar Excel' },
    ] },
    { id: 'prestacao', titulo: 'Gerar a prestação de contas', descricao: 'Relatório em Excel por tipo de recurso', aba: 'relatorio', passos: [
      { titulo: 'Período', texto: 'Informe a data inicial e a final. Em branco, o relatório traz tudo.', campo: 'Data Inicial' },
      { titulo: 'Dividir o rendimento', texto: 'Digite o percentual de custeio e o de capital é calculado para fechar 100%. O sistema divide o rendimento recebido no período.', campo: 'Rendimento Custeio %' },
      { titulo: 'Exportar', texto: 'O Excel sai com resumo, receitas, despesas e a divisão do rendimento.', botao: 'Exportar Excel' },
    ] },
  ],
  planejamento: [
    { id: 'ata', titulo: 'Cadastrar e aprovar uma ATA', descricao: 'Depois de aprovada, ela vai para Contratos', aba: 'atas', passos: [
      { titulo: 'Nova ATA', texto: 'Clique em Incluir Nova ATA.', botao: 'Incluir Nova ATA', clicar: true },
      { titulo: 'Datas e vigência', texto: 'Informe a data da ATA e o período de vigência.', campo: 'Início da Vigência' },
      { titulo: 'Itens', texto: 'Adicione cada produto licitado com a quantidade. Só esses itens poderão entrar por nota fiscal.', botao: 'Adicionar Item' },
      { titulo: 'Cadastrar', texto: 'A ATA fica Pendente até ser aprovada.', alvo: '[role="dialog"] footer button:last-child' },
      { titulo: 'Aprovar', texto: 'Com a ATA cadastrada, clique no botão laranja de aprovar, na linha dela. O contrato aparece em Contratos, para completar.', alvo: '[title="Aprovar ATA"]', semAlvo: 'Quando houver uma ATA Pendente, o botão laranja de aprovar aparece na linha dela, na coluna Ações.' },
    ] },
    { id: 'transferir', titulo: 'Transferir saldo entre escolas', descricao: 'Remaneja a quantidade de um item da ATA', aba: 'transferencias', passos: [
      { titulo: 'Escolher a ATA e o item', texto: 'Selecione a ATA de origem e o item. O saldo disponível aparece abaixo do campo.', campo: 'ATA de Origem' },
      { titulo: 'Destino e quantidade', texto: 'Informe a escola de destino ou a central, a quantidade e a justificativa.', campo: 'Quantidade a Transferir' },
      { titulo: 'Salvar', texto: 'O saldo sai do item da ATA na hora e a transferência fica no histórico.', botao: 'Salvar Transferência' },
    ] },
  ],
  contratos: [
    { id: 'completar', titulo: 'Completar um contrato vindo da ATA', descricao: 'Número, fornecedor e valor unitário', passos: [
      { titulo: 'Encontrar', texto: 'Clique em Para completar para ver só os contratos que ainda precisam de dados.', botao: 'Para completar' },
      { titulo: 'Abrir', texto: 'Clique no lápis na linha do contrato.', alvo: 'main [title="Editar"]', clicar: true, semAlvo: 'Não há contrato na lista. Aprove uma ATA em Planejamento e ela aparece aqui.' },
      { titulo: 'Número do contrato', texto: 'Informe o número do contrato assinado.', campo: 'Número do Contrato' },
      { titulo: 'Fornecedor e valores', texto: 'Escolha o fornecedor de cada produto, ou aplique o mesmo a todos, e digite o valor unitário.', alvo: '[role="dialog"] table' },
      { titulo: 'Salvar', texto: 'Com tudo preenchido, o contrato passa a aparecer na importação de notas fiscais.', alvo: '[role="dialog"] footer button:last-child' },
    ] },
    { id: 'excel', titulo: 'Importar contratos do Excel', descricao: 'Para trazer os vencedores da licitação', passos: [
      { titulo: 'Baixar o modelo', texto: 'Preencha uma linha por produto. Repita o número do contrato em todas as linhas dele.', botao: 'Baixar Modelo Excel' },
      { titulo: 'Enviar', texto: 'Se a planilha citar uma ATA que já está aqui para completar, os dados importados completam esse contrato.', botao: 'Selecionar Arquivo' },
    ] },
  ],
  fornecedores: [
    { id: 'cadastrar', titulo: 'Cadastrar um fornecedor', descricao: 'Usado em contratos, notas e contas a pagar', passos: [
      { titulo: 'Novo fornecedor', texto: 'Clique em Novo Fornecedor.', botao: 'Novo Fornecedor', clicar: true },
      { titulo: 'Preencher', texto: 'Informe a razão social e o CNPJ ou CPF. O sistema confere se o número é válido.', alvo: '[role="dialog"]' },
      { titulo: 'Salvar', texto: 'Ao importar um XML, o fornecedor da nota também é cadastrado sozinho, se ainda não existir.', alvo: '[role="dialog"] footer button:last-child' },
    ] },
  ],
  configuracoes: [
    { id: 'usuario', titulo: 'Criar um usuário', descricao: 'E-mail ligado à escola, com acessos próprios', aba: 'usuarios', passos: [
      { titulo: 'Novo usuário', texto: 'Clique em Novo Usuário.', botao: 'Novo Usuário', clicar: true, semAlvo: 'O seu perfil não cria usuários. Peça ao diretor ou ao administrador.' },
      { titulo: 'E-mail e senha', texto: 'O e-mail é o login da pessoa.', campo: 'E-mail' },
      { titulo: 'Perfil e escola', texto: 'Escolha o perfil e a escola. A pessoa só vê os dados dessa escola.', campo: 'Perfil' },
      { titulo: 'Acessos próprios', texto: 'Depois de escolher o perfil, marque "Definir acessos próprios" para mudar o que só este login pode ver e fazer.', alvo: '[role="dialog"]' },
      { titulo: 'Criar', texto: 'A pessoa já pode entrar com o e-mail e a senha.', alvo: '[role="dialog"] footer button:last-child' },
    ] },
    { id: 'nota', titulo: 'Permitir ou não nota sem contrato', descricao: 'Regra de nota fiscal de cada escola', aba: 'escolas', passos: [
      { titulo: 'Editar a escola', texto: 'Clique no lápis na linha da escola.', alvo: 'main [title="Editar"]', clicar: true, semAlvo: 'O seu perfil não edita escolas. Peça ao administrador.' },
      { titulo: 'Escolher a regra', texto: 'Em Não permitir, a nota só entra com contrato vigente e com itens que estão na ATA e no contrato.', campo: 'Nota fiscal sem contrato vigente' },
      { titulo: 'Salvar', texto: 'A regra vale na próxima nota lançada.', alvo: '[role="dialog"] footer button:last-child' },
    ] },
  ],
  contabilidade: [
    { id: 'lancamentos', titulo: 'Consultar e lançar', descricao: 'Lançamentos automáticos, manuais e excluídos', aba: 'lancamentos', passos: [
      { titulo: 'Lançamentos automáticos', texto: 'Contas, recebimentos e notas fiscais geram os lançamentos sozinhos. Cada um tem um número que não muda.', alvo: 'main table' },
      { titulo: 'Lançamento manual', texto: 'Use Novo Lançamento para o que não vem dos outros módulos. Débito e crédito precisam ter o mesmo total.', botao: 'Novo Lançamento' },
      { titulo: 'Excluídos', texto: 'O que é excluído fica guardado aqui, com quem excluiu, quando e por quê. O número não é usado de novo.', botao: 'Excluídos' },
    ] },
    { id: 'relatorios', titulo: 'Gerar Balancete, Balanço, DRE e Livro Razão', descricao: 'Na tela, em PDF ou em Excel', aba: 'relatorios', passos: [
      { titulo: 'Escolher o relatório', texto: 'A DRE e o Balanço já abrem com o ano inteiro. O resultado dos dois precisa ser o mesmo.', campo: 'Relatório' },
      { titulo: 'Conferir o período', texto: 'Ajuste as datas, se precisar.', campo: 'Data inicial' },
      { titulo: 'Gerar', texto: 'Depois de gerar, aparecem os botões para exportar em PDF e Excel.', botao: 'Gerar Relatório' },
    ] },
    { id: 'encerrar', titulo: 'Encerrar o exercício', descricao: 'Apura o superávit ou déficit do ano', aba: 'encerramento', passos: [
      { titulo: 'Escolher o ano', texto: 'O resultado apurado aparece abaixo. Confira com a DRE do mesmo ano antes de continuar.', campo: 'Ano do Exercício' },
      { titulo: 'Encerrar', texto: 'Depois de encerrar, o sistema não aceita mudanças naquele ano. Para corrigir algo, exclua o encerramento, ajuste e encerre de novo.', botao: 'Encerrar Exercício' },
    ] },
  ],
  patrimonio: [
    { id: 'item', titulo: 'Cadastrar um bem', descricao: 'Móveis, equipamentos e outros bens da escola', aba: 'itens', passos: [
      { titulo: 'Novo item', texto: 'Clique em Novo Item.', botao: 'Novo Item', clicar: true },
      { titulo: 'Preencher', texto: 'Informe descrição, categoria, local, estado e valor.', alvo: '[role="dialog"]' },
      { titulo: 'Salvar', texto: 'O bem entra no inventário como Pendente, até ser conferido no local.', alvo: '[role="dialog"] footer button:last-child' },
    ] },
    { id: 'mover', titulo: 'Movimentar ou dar baixa', descricao: 'Mudança de local, transferência e descarte', aba: 'itens', passos: [
      { titulo: 'Mudar de local', texto: 'Em Movimentações você registra a mudança de sala dentro da escola.', botao: 'Movimentações' },
      { titulo: 'Transferir', texto: 'Em Transferências você envia o bem para outra escola.', botao: 'Transferências' },
      { titulo: 'Dar baixa', texto: 'Em Baixas você registra quebra, perda ou descarte. O bem sai da lista de ativos.', botao: 'Baixas' },
    ] },
  ],
};
