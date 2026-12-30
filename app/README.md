# SIGRE: Sistema Integrado de Gestão de Recursos Escolares

Aplicativo web do SIGRE com as mesmas telas e funções do sistema mostrado nos vídeos. Ele roda inteiro no navegador. Os dados ficam salvos no próprio navegador (localStorage), sem servidor.

## Como abrir

### Opção 1: versão pronta (sem instalar nada)

1. No VS Code, abra a pasta `SIGRE`.
2. No explorador, clique com o botão direito em `app/dist/index.html` e escolha **Open with Live Server**. Outra forma: abra esse arquivo e clique em **Go Live** na barra inferior.
3. O navegador abre em `http://127.0.0.1:5500/app/dist/index.html`.

> Abrir o `index.html` com dois cliques (`file://`) não funciona. Use o Live Server ou o `npm run dev`.

### Opção 2: código-fonte (para editar)

Precisa do [Node.js](https://nodejs.org) 18 ou mais novo.

```bash
cd app
npm install        # só na primeira vez
npm run dev        # abre em http://localhost:5173 e recarrega a cada alteração
npm run build      # gera a pasta dist/ (é a que o Live Server abre)
```

## Logins de demonstração

| Perfil | E-mail | Senha |
|---|---|---|
| Secretário (o mesmo dos vídeos) | secretariobicodopapagaio@gmail.com | 123456 |
| Administrador Master | contato@sigre.net.br | admin123 |
| Diretor Escolar | diretor@gmail.com | 123456 |
| Contador | contador@gmail.com | 123456 |
| Central de Compras | centralbicodopapagaio@gmail.com | 123456 |
| Funcionário | funcionario@gmail.com | 123456 |

Cada perfil vê só os módulos liberados em **Configurações › Permissões do Sistema**.

## Módulos

- **Painel:** atalhos, contratos ativos, produtos em estoque, superávit/déficit, gráfico de receitas × despesas e distribuição financeira.
- **Produtos:** cadastro, filtros, importação e exportação em Excel e modelo para download.
- **Estoque:** lançamento de nota fiscal, importação de XML da NF-e, entradas, saídas individuais e em lote, movimentações e histórico (CSV/PDF).
- **Financeiro** (12 abas):
  - dashboard, bancos e contas bancárias;
  - conciliação bancária com OFX (manual e automática), transferência entre bancos e importação de OFX;
  - contas a pagar e recursos a receber, com parcelamento, pagamentos parciais, juros, desconto e comprovante;
  - tipos de recurso, aplicação e despesa;
  - fluxo de caixa por mês, com o realizado e o previsto, em PDF e Excel;
  - relatório de Prestação de Contas em Excel, com o rendimento de aplicação dividido entre custeio e capital (os dois percentuais somam 100%).
- **Planejamento:** ATAs com aprovação e reversão, filtros, transferência de saldos e histórico. Ao aprovar, a ATA vai para Contratos.
- **Contratos:** contrato criado pela ATA aprovada, para completar número, fornecedor e valores; importação e exportação em Excel; alertas de vigência. Só contrato completo e vigente aparece nas notas fiscais.
- **Fornecedores:** cadastro com validação de CNPJ/CPF e vínculo com conta contábil.
- **Configurações:** escolas (com a opção de permitir ou não nota fiscal sem contrato ou com itens fora da ATA), centrais de compras, usuários, fontes pagadoras e permissões por perfil ou próprias de cada usuário.
- **Contabilidade:**
  - lançamentos em partidas dobradas, gerados automaticamente pelo Financeiro e pelo Estoque, com número que não muda nem é reaproveitado e excluídos guardados para auditoria;
  - conciliação e plano de contas com vínculos;
  - Balancete, Balanço Patrimonial (ITG 2002), DRE e Livro Razão, em PDF e Excel;
  - encerramento do exercício (o ano encerrado não aceita mudanças) e configuração do plano.
- **Patrimônio:** itens, inventário, movimentações, baixas, transferências entre escolas, relatórios e termos de doação em PDF.

- **Ajuda:** botão no cabeçalho com guias passo a passo que destacam os botões na tela. Os textos ficam em `src/lib/ajuda.ts`; preenchendo o campo `video` de um guia, aparece o link para assistir.

Arquivos de teste ficam em `public/exemplos/`: uma NF-e em XML e um extrato OFX.

## Dados e backup

- Tudo fica no navegador, na chave `sigre-db-v1`. Outro navegador ou computador começa com os dados de demonstração.
- No menu do usuário (canto superior direito) há três opções:
  - **Exportar backup (.json)** salva tudo num arquivo.
  - **Importar backup** restaura esse arquivo.
  - **Restaurar dados de demonstração** volta ao estado inicial.
- Quando a estrutura dos dados muda, `src/lib/migracao.ts` atualiza sozinho o que já estava salvo no navegador ou veio de um backup antigo.
- As datas dos dados de demonstração são relativas ao dia de hoje, para o Painel e os alertas sempre terem conteúdo.

## Tecnologias

React 18 + TypeScript + Vite 5 + Tailwind CSS 3. Bibliotecas de apoio:
- Chart.js (gráficos);
- SheetJS/xlsx (Excel);
- jsPDF + AutoTable (PDF);
- lucide-react (ícones).

## Identidade visual

O SIGRE usa o tema escuro "Confluência", na mesma família visual dos sistemas da Xtech (site, CONTDESP e Espectro). A ideia é o dinheiro da escola chegando de várias fontes (recursos federais, estaduais e municipais) e correndo junto até a prestação de contas, como dois rios que se encontram.

- **Superfícies:** o próprio azul-escuro do SIGRE (`#031a2d` no fundo e `#05253e` nos painéis).
- **Marca:** o encontro do verde-água (`#39dabe`) com o azul (`#6a9cfb`). O menu lateral é desenhado como um rio, em que cada módulo é um ponto da mesma corrente.
- **Ação principal:** botão claro ("gelo") sobre o azul.
- **Dinheiro:** o que entra aparece em azul-céu e o que sai em coral, como no extrato.
- **Situação:** verde-água para concluído (pago, aprovado, conciliado), âmbar para pendente e lilás para automático.
- **Tipografia:**
  - Archivo larga nos títulos, valores e na marca;
  - Inter nos textos e tabelas;
  - IBM Plex Mono nos códigos.

Os tokens ficam em `tailwind.config.js`, onde também está explicado como as escalas de cor funcionam no tema escuro. As combinações de cor passaram por teste automático de contraste (WCAG AA) em todas as telas.

## Estrutura

```
app/
├── dist/                  versão compilada (abre no Live Server)
├── public/                imagens, favicon e arquivos de exemplo
└── src/
    ├── lib/               regras de negócio, sem interface
    │   ├── db.ts          banco local (localStorage) + hook useDB
    │   ├── seed.ts        dados de demonstração
    │   ├── types.ts       tipos de todas as entidades
    │   ├── perms.ts       módulos e permissões
    │   ├── migracao.ts    atualização dos dados salvos por versões anteriores
    │   ├── ajuda.ts       textos dos guias de ajuda
    │   ├── financeiro.ts  pagamentos, recebimentos, conciliação, OFX
    │   ├── fluxo.ts       fluxo de caixa realizado e previsto
    │   ├── contabil.ts    lançamentos automáticos, balancete, razão, encerramento
    │   ├── estoque.ts     notas fiscais, lotes, saídas, leitura de XML
    │   ├── planejamento.ts ATAs, saldos e vigência de contratos
    │   └── arquivos.ts    Excel, CSV, PDF e OFX
    ├── components/        layout, tabelas, modais e componentes de tela
    ├── context/           login/sessão e notificações (toasts)
    └── pages/             uma pasta ou arquivo por módulo
```

## Próximo passo: servidor e banco de dados

Toda leitura e gravação passa por `src/lib/db.ts` e pelas funções de `src/lib/*.ts`. Para usar a API NestJS + PostgreSQL planejada, basta trocar a implementação dessas funções por chamadas HTTP; as telas não precisam mudar. Pontos a levar para o servidor:

- **Senhas:** hoje ficam em texto no navegador, apenas para demonstração. No servidor, use hash (bcrypt/argon2) e login com JWT.
- **Permissões:** as regras de `perms.ts` e o escopo por escola (`doEscopo`) devem ser validados também no back-end.
- **Excel:** a biblioteca `xlsx` 0.18.5 (versão do npm) tem alertas de segurança conhecidos. Antes de publicar, troque pela versão oficial da SheetJS (cdn.sheetjs.com).
