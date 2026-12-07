import { ArcElement, BarElement, CategoryScale, Chart, Filler, Legend, LinearScale, LineElement, PointElement, Tooltip } from 'chart.js';

Chart.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, Tooltip, Legend, Filler);
Chart.defaults.font.family = 'Inter, Segoe UI, system-ui, sans-serif';
Chart.defaults.font.size = 11;
// Gráficos no tema escuro: textos claros e grades discretas sobre o painel azul
Chart.defaults.color = '#94a7b9';
Chart.defaults.borderColor = 'rgba(148, 180, 220, 0.12)';
Chart.defaults.elements.arc.borderColor = '#05253e';
Chart.defaults.plugins.legend.labels.color = '#becddb';
Chart.defaults.plugins.tooltip.backgroundColor = '#0d2d48';
Chart.defaults.plugins.tooltip.borderColor = '#2e5374';
Chart.defaults.plugins.tooltip.borderWidth = 1;
Chart.defaults.plugins.tooltip.titleColor = '#eaf1f8';
Chart.defaults.plugins.tooltip.bodyColor = '#becddb';

/** Cores por categoria: água, rio, lilás, âmbar, laranja, céu, rosa, ciano, cinza e coral (coral por último, pois indica saída) */
export const PALETA = ['#39dabe', '#6a9cfb', '#c19dff', '#dda93e', '#f6985d', '#7db6fe', '#ff82c1', '#01c7e8', '#94a7b9', '#ff8d87'];
/** Entradas em azul-céu e saídas em coral, como no extrato bancário */
export const COR_ENTRADA = '#7db6fe';
export const COR_SAIDA = '#ff8d87';
export const moedaEixo = (v: string | number) => `R$ ${Number(v).toLocaleString('pt-BR')}`;
