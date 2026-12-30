# SIGRE

**Sistema Integrado de Gestão de Recursos Escolares**

[![Publicação](https://github.com/joaopaulo105/sigre/actions/workflows/deploy.yml/badge.svg)](https://github.com/joaopaulo105/sigre/actions/workflows/deploy.yml)

Sistema web para escolas públicas controlarem os recursos que recebem, da licitação à prestação de contas. Reúne em um só lugar planejamento, contratos, estoque, financeiro, contabilidade e patrimônio.

**[Site](https://sigre.net.br)** · **[Aplicativo](https://sigre.net.br/app)** · **[Documentação do aplicativo](app/README.md)**

![Painel de controle do SIGRE](assets/img/modulos/painel.webp)

## Como funciona

Cada etapa aproveita os dados da anterior.

```mermaid
flowchart LR
    A[ATA aprovada] --> B[Contrato]
    B --> C[Nota fiscal]
    C --> D[Estoque]
    C --> E[Conta a pagar]
    E --> F[Contabilidade]
    E --> G[Prestação de contas]
```

## Módulos

| Módulo | O que faz |
|---|---|
| **Painel** | Indicadores, gráficos de receitas e despesas e avisos de vencimento |
| **Produtos** | Cadastro de itens, com importação e exportação em Excel |
| **Planejamento** | ATAs de registro de preços e transferência de saldo entre escolas |
| **Contratos** | Contratos criados a partir da ATA aprovada, com alerta de vigência |
| **Fornecedores** | Cadastro com validação de CNPJ e CPF |
| **Estoque** | Entrada por nota fiscal (XML da NF-e), saídas, saldo e histórico |
| **Financeiro** | Contas a pagar, recursos a receber, conciliação por extrato OFX, fluxo de caixa e prestação de contas |
| **Contabilidade** | Lançamentos automáticos e manuais, Balancete, Balanço Patrimonial (ITG 2002), DRE, Livro Razão e encerramento do ano |
| **Patrimônio** | Bens, inventário, movimentações, baixas e transferências |
| **Configurações** | Escolas, centrais de compras, usuários e permissões por perfil ou por pessoa |

O botão **Ajuda**, no topo do aplicativo, ensina as tarefas passo a passo na própria tela.

## Telas

| Fluxo de caixa | DRE |
|---|---|
| ![Fluxo de caixa com realizado e previsto](assets/img/modulos/financeiro-fluxo.webp) | ![Demonstração do resultado](assets/img/modulos/contabilidade-dre.webp) |
| **Importação de nota fiscal** | **Contrato vindo da ATA** |
| ![Importação do XML da nota fiscal](assets/img/modulos/estoque-xml.webp) | ![Contrato para completar](assets/img/modulos/contratos-completar.webp) |

As imagens usam dados fictícios.

## Tecnologias

| Parte | Tecnologias |
|---|---|
| **Aplicativo** (`app/`) | React 18, TypeScript, Vite 5, Tailwind CSS 3 |
| **Gráficos e arquivos** | Chart.js, jsPDF (PDF), SheetJS (Excel) |
| **Site** (raiz) | HTML, CSS e JavaScript, sem framework |
| **Hospedagem** | GitHub Pages, com publicação automática pelo GitHub Actions |

## Como rodar

### Aplicativo

Precisa do [Node.js](https://nodejs.org) 18 ou mais novo (a publicação usa o 20).

```bash
git clone https://github.com/joaopaulo105/sigre.git
cd sigre/app
npm install
npm run dev
```

Abra `http://localhost:5173`. Para entrar, clique em um dos **acessos de demonstração** da tela de login.

### Site

Abra o `index.html` da raiz com a extensão **Live Server** do VS Code. Nessa versão local, o botão **Acessar Sistema** não abre o aplicativo. Para testá-lo, use o `npm run dev`.

## Publicação

Todo `git push` na branch `main` publica o site e o aplicativo em cerca de 1 minuto. Rode os comandos na pasta raiz do projeto, para incluir as duas partes:

```bash
git add .
git commit -m "Descrição da mudança"
git push
```

Para revisar antes de publicar, use outra branch. O site só muda quando ela entra na `main`.

## Estrutura

```
sigre/
├── index.html              página do site
├── assets/
│   ├── css/style.css       visual do site
│   ├── js/                 menu, formulários, gráficos e galeria
│   └── img/modulos/        telas usadas na galeria e neste README
├── app/
│   ├── public/exemplos/    NF-e (XML) e extrato (OFX) para testes
│   └── src/
│       ├── lib/            regras de negócio e dados
│       ├── components/     componentes de tela
│       ├── context/        login e avisos
│       └── pages/          telas de cada módulo
├── CNAME                   domínio sigre.net.br
└── .github/workflows/      publicação automática
```

## Dados e backup

Nesta versão, o SIGRE funciona sem servidor, e os dados ficam salvos no navegador de quem usa.

- Cada navegador tem a sua própria base. O que é cadastrado em um computador não aparece em outro.
- Limpar os dados do navegador apaga os cadastros. Use **Exportar backup**, no menu do usuário, com frequência.
- O login organiza o que cada perfil vê, mas não protege informações sigilosas. Essa proteção depende do servidor.

## Manutenção do site

| Para mudar | Onde |
|---|---|
| Textos | `index.html`, com cada seção marcada por um comentário |
| Cores | Variáveis no começo de `assets/css/style.css` |
| Galeria de módulos | Imagem em `assets/img/modulos` e uma linha em `assets/js/modulos.js` |
| Número do WhatsApp dos formulários | `whatsapp`, no topo de `assets/js/main.js` |
| Receber os formulários por e-mail | Endereço do serviço em `formEndpoint`, no mesmo arquivo |

## Próximos passos

- [ ] Servidor e banco de dados (NestJS e PostgreSQL)
- [ ] Login seguro, com senhas protegidas e permissões conferidas no servidor
- [ ] Vídeos nos guias da Ajuda

## Contato

[contato@sigre.net.br](mailto:contato@sigre.net.br) · [WhatsApp (63) 98404-1930](https://wa.me/5563984041930) · Palmas/TO

Projeto da XTech, desenvolvido por [joaopaulo105](https://github.com/joaopaulo105).

© SIGRE. Todos os direitos reservados.
