# SIGRE – site institucional (sigre.net.br)

Página inicial de **https://sigre.net.br**, refeita em HTML, CSS e JavaScript a partir do site
original em WordPress. O aplicativo fica na pasta `app/` e é publicado em `sigre.net.br/app`.

## O que o site original usa

| Camada | Site original | Nesta réplica |
|---|---|---|
| Plataforma | WordPress (PHP + MySQL) | HTML estático (abre direto no navegador) |
| Tema | Hello Elementor 3.4.3 | `assets/css/style.css` |
| Construtor | Elementor 3.29.1 + Elementor Pro 3.29.1 | mesma estrutura seção › coluna › widget |
| Extras | Happy Elementor Addons (botão duplo, ícones "Huge Icons" e "Happy Icons") | ícones em SVG em `assets/js/icons.js` |
| Gráficos | Chart.js (CDN jsDelivr) | o mesmo Chart.js e o mesmo código, em `assets/js/graficos.js` |
| WhatsApp | plugin "WhatsApp for WordPress" (NinjaTeam) | widget próprio em HTML/CSS/JS |
| Fontes | Poppins (+ Roboto) do Google Fonts | Poppins + Roboto do Google Fonts |

## Estrutura de pastas

```
sigre-site/
├── index.html              ← a página
├── baixar-imagens.ps1      ← baixa as imagens do site original
├── README.md
└── assets/
    ├── css/
    │   └── style.css       ← todo o visual (cores no topo, em :root)
    ├── js/
    │   ├── icons.js        ← ícones SVG
    │   ├── graficos.js     ← gráficos da seção "Relatórios e Análises"
    │   ├── modulos.js      ← telas e legendas da galeria "Conhecer Módulos"
    │   └── main.js         ← menu do celular, popups, galeria, formulários, WhatsApp, animações
    └── img/                ← logo, fundo do topo, tela do sistema, logo XTech, foto, favicons
        └── modulos/        ← telas do sistema usadas na galeria (1440 x 900, dados fictícios)
```

## Como rodar

- **Mais rápido:** dê dois cliques no `index.html`.
- **No VS Code (recomendado):** instale a extensão **Live Server** (Ritwick Dey) pela aba Extensões,
  clique com o botão direito no `index.html` › **Open with Live Server**. A página recarrega a cada vez que você salvar.
- **Publicar:** suba a pasta inteira para qualquer hospedagem estática
  (a própria hospedagem atual, Render, Netlify, Vercel, GitHub Pages…).

As 9 imagens do site original já estão em `assets/img`. O `baixar-imagens.ps1` só serve
para baixá-las de novo caso alguma seja apagada.

## Formulários "Entre em Contato" e "Solicitar Acesso"

Num site estático não existe servidor para mandar e-mail, então:

- **Padrão:** os dois abrem o WhatsApp (63) 98404-1930 com os dados preenchidos já escritos.
  O de acesso pede nome da instituição, CNPJ, telefone, contato e e-mail institucional.
- **Para receber por e-mail:** crie um formulário gratuito no Formspree (ou use o seu back-end)
  e cole a URL em `assets/js/main.js`, no topo:
  ```js
  formEndpoint: 'https://formspree.io/f/SEU_ID',
  ```

## Onde mexer

- **Cores:** variáveis no começo de `style.css` (`--azul-escuro`, `--azul`, etc.).
- **Textos:** direto no `index.html` (cada seção está marcada com um comentário).
- **Links do menu:** levam às seções da página (`#sobre`, `#modulos`, `#relatorios`); "Solicitar Acesso" abre o formulário.
- **Galeria de módulos:** salve a imagem em `assets/img/modulos` e inclua uma linha em `assets/js/modulos.js`.
- **"Por que o SIGRE":** cada `<details>` do `index.html` é um item que abre e fecha.
- **Redes sociais:** troque o `href="#"` dos ícones de Facebook/Instagram no rodapé.

## Sobre o código original

Como o site original é WordPress, o "código" dele nunca ficou no seu computador: as páginas
ficam no banco de dados da hospedagem e os arquivos na pasta `wp-content` do servidor.
Formatar o PC não apagou nada disso. Se quiser recuperar o original para guardar uma cópia:

- **Pelo painel do WordPress** (`sigre.net.br/wp-admin`): instale "All-in-One WP Migration"
  ou "UpdraftPlus" e gere um backup completo; ou em *Elementor › Modelos* exporte as páginas em `.json`.
- **Pela hospedagem** (cPanel/hPanel): baixe a pasta `public_html` e exporte o banco no phpMyAdmin.
- Esqueceu a senha do wp-admin? Use "Perdeu a senha?" na tela de login ou altere o usuário pelo phpMyAdmin.
