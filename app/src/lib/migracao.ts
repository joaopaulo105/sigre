// Atualiza os dados já salvos no navegador (ou vindos de um backup) quando o sistema muda de versão.
import { db } from './db';
import { hoje } from './format';
import { historicoPagar, historicoReceber } from './financeiro';
import { criarContratoDaAta } from './planejamento';

export function migrar(versao: number) {
  if (versao < 2) paraVersao2();
  if (versao < 3) paraVersao3();
}

/** Versão 2: histórico sem "Provisão", saldo de abertura em 2026 e contratos das ATAs já aprovadas */
function paraVersao2() {
  const contas = db.lista('contasPagar'), recursos = db.lista('recursosReceber');
  for (const l of db.lista('lancamentos')) {
    if (l.tipo !== 'Automático' || !l.origem) continue;
    const id = l.origem.id;
    let novo: string | undefined;
    if (l.historico.startsWith('Provisão: ')) {
      const c = contas.find((x) => x.id === id), r = recursos.find((x) => x.id === id);
      novo = c ? historicoPagar(c) : r ? historicoReceber(r) : l.historico.replace('Provisão: ', '');
    } else {
      // Só troca o texto gerado pelo sistema; histórico editado à mão fica como está
      const c = contas.find((x) => x.pagamentos.some((p) => p.id === id)), r = recursos.find((x) => x.recebimentos.some((p) => p.id === id));
      if (c && l.historico === `Pagamento: ${c.descricao}`) novo = `Pagamento: ${historicoPagar(c)}`;
      if (r && l.historico === `Recebimento: ${r.descricao}`) novo = `Recebimento: ${historicoReceber(r)}`;
    }
    if (novo) db.atualizar('lancamentos', l.id, { historico: novo });
  }
  // O saldo de abertura da demonstração caía em 2025, sozinho e fora de qualquer módulo
  for (const l of db.lista('lancamentos').filter((x) => x.tipo === 'Manual' && x.historico === 'Saldo de abertura das contas bancárias' && x.data.startsWith('2025'))) {
    db.lista('contasBancarias').filter((c) => c.escolaId === l.escolaId && c.dataSaldo === l.data).forEach((c) => db.atualizar('contasBancarias', c.id, { dataSaldo: '2026-01-01' }));
    db.atualizar('lancamentos', l.id, { data: '2026-01-01' });
  }
  db.lista('atas').filter((a) => a.aprovado && a.fimVigencia >= hoje()).forEach((a) => criarContratoDaAta(a));
}

/** Versão 3: a ITG 2002 (item 23) troca a conta "Capital" por "Patrimônio Social". Nome mudado pelo usuário fica como está. */
function paraVersao3() {
  db.lista('contasContabeis').filter((c) => c.codigo === '2.3.1.1.0001' && c.nome === 'Capital Realizado').forEach((c) => db.atualizar('contasContabeis', c.id, { nome: 'Patrimônio Social' }));
}
