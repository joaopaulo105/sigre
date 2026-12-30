import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import { carregar } from './lib/db';
import { semear } from './lib/seed';
import { migrar } from './lib/migracao';
import App from './App';

// Carrega os dados salvos no navegador (ou cria os dados de demonstração na primeira vez)
carregar(semear, migrar);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
