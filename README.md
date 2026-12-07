# SIGRE – site institucional (réplica de sigre.net.br)

Réplica fiel da página inicial de **https://sigre.net.br**: mesmos textos, cores, fontes,
espaçamentos, ícones, gráficos, animações, popup de contato e botão do WhatsApp,
com o mesmo comportamento no desktop, tablet e celular.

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
    │   └── main.js         ← menu do celular, popup, WhatsApp, animações, formulário
    └── img/                ← logo, fundo do topo, tela do sistema, logo XTech, foto, favicons
```

## Como rodar

- **Mais rápido:** dê dois cliques no `index.html`.
- **No VS Code (recomendado):** instale a extensão **Live Server** (Ritwick Dey) pela aba Extensões,
  clique com o botão direito no `index.html` › **Open with Live Server**. A página recarrega a cada vez que você salvar.
- **Publicar:** suba a pasta inteira para qualquer hospedagem estática
  (a própria hospedagem atual, Render, Netlify, Vercel, GitHub Pages…).

As 9 imagens do site original já estão em `assets/img`. O `baixar-imagens.ps1` só serve
para baixá-las de novo caso alguma seja apagada.

## Formulário "Entre em Contato"

No original o envio era feito pelo Elementor Pro (WordPress). Num site estático não existe
servidor para mandar e-mail, então:

- **Padrão:** "Enviar mensagem" abre o WhatsApp (63) 98404-1930 com nome, e-mail e assunto já escritos.
- **Para receber por e-mail:** crie um formulário gratuito no Formspree (ou use o seu back-end)
  e cole a URL em `assets/js/main.js`, no topo:
  ```js
  formEndpoint: 'https://formspree.io/f/SEU_ID',
  ```

## Onde mexer

- **Cores:** variáveis no começo de `style.css` (`--azul-escuro`, `--azul`, etc.).
- **Textos:** direto no `index.html` (cada seção está marcada com um comentário).
- **Links do menu:** no original todos apontam para `#`. As seções já têm `id`
  (`#sobre`, `#modulos`, `#relatorios`, `#solicitar-acesso`) se quiser ligar o menu a elas.
- **Redes sociais:** troque o `href="#"` dos ícones de Facebook/Instagram no rodapé.

## Sobre o código original

Como o site original é WordPress, o "código" dele nunca ficou no seu computador: as páginas
ficam no banco de dados da hospedagem e os arquivos na pasta `wp-content` do servidor.
Formatar o PC não apagou nada disso. Se quiser recuperar o original para guardar uma cópia:

- **Pelo painel do WordPress** (`sigre.net.br/wp-admin`): instale "All-in-One WP Migration"
  ou "UpdraftPlus" e gere um backup completo; ou em *Elementor › Modelos* exporte as páginas em `.json`.
- **Pela hospedagem** (cPanel/hPanel): baixe a pasta `public_html` e exporte o banco no phpMyAdmin.
- Esqueceu a senha do wp-admin? Use "Perdeu a senha?" na tela de login ou altere o usuário pelo phpMyAdmin.
