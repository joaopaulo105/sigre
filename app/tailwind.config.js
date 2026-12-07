/** @type {import('tailwindcss').Config} */

// Identidade "Confluência" do SIGRE: tema escuro em azul-petróleo, na mesma família visual
// dos sistemas da Xtech (site Xtech, CONTDESP, Espectro Pós-Vendas).
// Ideia: o dinheiro da escola chega de várias fontes (PDDE, estado, município) e corre junto,
// como dois rios que se encontram. A marca é o encontro da água (verde-água) com o rio (azul).
//
//   fundo / painel / lateral   superfícies, feitas do próprio azul-escuro do SIGRE
//   texto                      três níveis de texto claro
//   gelo                       ação principal (botão claro sobre o azul)
//   água                       marca e situação concluída (pago, aprovado, conciliado)
//   azul (céu)                 dinheiro que entra, saldo positivo
//   coral                      dinheiro que sai, déficit, erro, atraso
//   âmbar                      pendente ou expirando     lilás: automático, vínculo
//
// Escalas de cor no tema escuro: os nomes do Tailwind (gray, blue, green...) foram mantidos,
// mas a ordem foi invertida. Números baixos (50-300) são fundos e bordas escuros com um toque
// da cor; números altos (600-900) são textos claros. Assim "bg-green-50 text-green-700"
// continua sendo um selo verde legível. Para o azul-escuro original, use "tinta".
// Escalas geradas em OKLCH; os tons de fundo (50-300) são camadas translúcidas da cor sobre o
// painel azul, para tudo continuar "em cima" do azul-escuro. Contraste conferido (WCAG AA).

const tinta = { 50: '#f2f6fb', 100: '#e6edf3', 200: '#bfd4e7', 300: '#92b2cf', 400: '#638eb4', 500: '#3d6d97', 600: '#24527a', 700: '#163d5f', 800: '#0d2f4c', 900: '#05253e', 950: '#031a2d' };

const escalas = {
  gray: { 50: '#182d42', 100: '#1e354b', 200: '#294059', 300: '#3d556d', 400: '#90a2b5', 500: '#a0b0c1', 600: '#aebccc', 700: '#c2ceda', 800: '#d6dfe8', 900: '#eaeff5', 950: '#f7f9fc' },
  navy: { 50: '#0b2f4b', 100: '#103656', 200: '#1e4769', 300: '#325f85', 400: '#5885ae', 500: '#7ba3c8', 600: '#96b8d9', 700: '#afcbe5', 800: '#c8dcef', 900: '#dfebf7', 950: '#f1f7fc' },
  blue: { 50: '#0c3253', 100: '#10395f', 200: '#174574', 300: '#225995', 400: '#3580db', 500: '#4599ff', 600: '#7db6fe', 700: '#9fc9fe', 800: '#bcd9fe', 900: '#d7e8fe', 950: '#edf4fe' },
  green: { 50: '#063547', 100: '#063d4c', 200: '#074c55', 300: '#096462', 400: '#089678', 500: '#0db28f', 600: '#37cea9', 700: '#6ddebd', 800: '#9ae9cf', 900: '#c2f3e2', 950: '#e2faf1' },
  red: { 50: '#1f2c42', 100: '#2d3044', 200: '#473748', 300: '#6f414e', 400: '#cd5350', 500: '#f16461', 600: '#ff8d87', 700: '#feada8', 800: '#ffc6c1', 900: '#feddda', 950: '#ffefee' },
  yellow: { 50: '#1a3137', 100: '#253734', 200: '#3a422d', 300: '#5a5423', 400: '#a47703', 500: '#c38e01', 600: '#dda93e', 700: '#ebbe6a', 800: '#f2d195', 900: '#f9e3bd', 950: '#fdf2df' },
  orange: { 50: '#1d2f3e', 100: '#29343e', 200: '#413d3e', 300: '#654c3e', 400: '#b96831', 500: '#db7c3d', 600: '#f6985d', 700: '#feb283', 800: '#ffc9a9', 900: '#ffdfcd', 950: '#fef0e9' },
  purple: { 50: '#172e52', 100: '#21345d', 200: '#333d71', 300: '#4f4c8f', 400: '#9066ce', 500: '#aa7bf3', 600: '#c19dff', 700: '#d0b7fe', 800: '#ddccfe', 900: '#eae1fe', 950: '#f5f1ff' },
  teal: { 50: '#06344a', 100: '#063c50', 200: '#074c5c', 300: '#08636e', 400: '#04938e', 500: '#0cafa8', 600: '#0bcdc5', 700: '#5aded6', 800: '#91e8e2', 900: '#bdf3ee', 950: '#dffaf8' },
  pink: { 50: '#1e2c4a', 100: '#2b3050', 200: '#43375b', 300: '#69416d', 400: '#c2528d', 500: '#e464a7', 600: '#ff82c1', 700: '#ffa6d0', 800: '#ffc1dd', 900: '#ffdbea', 950: '#feeff5' },
  indigo: { 50: '#123053', 100: '#19375f', 200: '#264274', 300: '#3b5395', 400: '#6774dc', 500: '#7c8cff', 600: '#9dacfe', 700: '#b5c2fe', 800: '#cad4fe', 900: '#dfe5fe', 950: '#f0f3fe' },
  cyan: { 50: '#05344d', 100: '#043c55', 200: '#044a64', 300: '#03617b', 400: '#068fa7', 500: '#01aac6', 600: '#01c7e8', 700: '#5dd9f4', 800: '#92e5f9', 900: '#bdf0fd', 950: '#e1f8ff' },
  amber: { 50: '#1b303a', 100: '#273637', 200: '#3d4133', 300: '#5f522c', 400: '#ad720d', 500: '#cd8817', 600: '#e7a345', 700: '#f4b96e', 800: '#f9cd98', 900: '#fee1bf', 950: '#fff1e1' },
  emerald: { 50: '#093545', 100: '#0a3d49', 200: '#0e4c50', 300: '#13645a', 400: '#1a9769', 500: '#25b27d', 600: '#52cd98', 700: '#7bddaf', 800: '#a3e8c5', 900: '#c7f2db', 950: '#e4faee' },
  sky: { 50: '#093350', 100: '#0b3a5a', 200: '#0e486c', 300: '#145e89', 400: '#1c89c2', 500: '#26a3e4', 600: '#51befe', 700: '#86cfff', 800: '#acddff', 900: '#ceebff', 950: '#e9f6fe' },
  rose: { 50: '#1f2c45', 100: '#2d2f48', 200: '#47364f', 300: '#6e4059', 400: '#cb5167', 500: '#ef627b', 600: '#fe8a9b', 700: '#feabb5', 800: '#fec5ca', 900: '#fedde0', 950: '#ffeff0' },
  lime: { 50: '#12333e', 100: '#1a3b3f', 200: '#274a3f', 300: '#3c603f', 400: '#6a8e34', 500: '#7fa841', 600: '#9ac360', 700: '#b0d482', 800: '#c6e1a5', 900: '#dceec7', 950: '#eef7e4' },
  violet: { 50: '#152f53', 100: '#1e355e', 200: '#2e3f73', 300: '#484e93', 400: '#816cd6', 500: '#9981fb', 600: '#b2a4ff', 700: '#c4bcff', 800: '#d5cffe', 900: '#e5e3fe', 950: '#f3f2ff' },
  fuchsia: { 50: '#1b2d4f', 100: '#263158', 200: '#3c3969', 300: '#5d4683', 400: '#aa5cb7', 500: '#c96ed7', 600: '#e48bf2', 700: '#f1a5fd', 800: '#f7bfff', 900: '#fad9ff', 950: '#fdeeff' },
  slate: { 50: '#212c3a', 100: '#283443', 200: '#344152', 300: '#495668', 400: '#8693a5', 500: '#9da9b8', 600: '#b1bcc9', 700: '#c4cdd8', 800: '#d9dfe6', 900: '#ebeff4', 950: '#f7f9fc' },
};

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  // classes de cor das classes contábeis são editáveis na tela de Configuração
  safelist: [
    { pattern: /^(bg|text)-(blue|orange|purple|green|red|yellow|gray|pink|teal|indigo|cyan|amber|emerald|slate|sky|rose|lime|violet)-(100|700)$/ },
  ],
  theme: {
    extend: {
      colors: {
        ...escalas,
        tinta,
        fundo: '#031a2d',
        lateral: '#011222',
        painel: { DEFAULT: '#05253e', 2: '#0d2d48', 3: '#123450' },
        linha: { DEFAULT: '#1d3c57', forte: '#2e5374' },
        texto: { DEFAULT: '#eaf1f8', 2: '#becddb', 3: '#94a7b9' },
        gelo: '#e4eef9',
        agua: '#39dabe',
        rio: '#6a9cfb',
        positivo: { DEFAULT: escalas.blue[600], claro: escalas.blue[50] },
        ok: { DEFAULT: escalas.green[600], dark: escalas.green[700] },
        warn: escalas.yellow[600],
        danger: { DEFAULT: escalas.red[600], dark: escalas.red[700] },
        page: '#031a2d',
      },
      fontFamily: {
        sans: ['Inter', 'Segoe UI', 'system-ui', '-apple-system', 'Roboto', 'Arial', 'sans-serif'],
        display: ['Archivo', 'Inter', 'Segoe UI', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'Consolas', 'monospace'],
      },
    },
  },
  plugins: [],
};
