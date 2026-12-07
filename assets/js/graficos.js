/* Gráficos da seção "Relatórios e Análises" — mesmo código do site original (Chart.js via CDN). */

/* ---------- Execução Orçamentária (barras) ---------- */
(function () {
  const miniCtx = document.getElementById('orcamentoMiniChart').getContext('2d');

  new Chart(miniCtx, {
    type: 'bar',
    data: {
      labels: ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun'],
      datasets: [
        {
          label: 'Planejado',
          data: [8000, 9500, 8700, 9200, 9800, 10200],
          backgroundColor: 'rgba(255, 206, 86, 0.6)',
          borderColor: 'rgba(255, 206, 86, 1)',
          borderWidth: 1
        },
        {
          label: 'Executado',
          data: [7500, 9100, 8500, 9000, 9400, 9800],
          backgroundColor: 'rgba(75, 192, 192, 0.6)',
          borderColor: 'rgba(75, 192, 192, 1)',
          borderWidth: 1
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false, // altura vem do container (148px), igual ao que aparece no site original
      plugins: {
        legend: {
          labels: {
            color: '#fff',
            font: { size: 12 }
          }
        },
        tooltip: {
          callbacks: {
            label: function (context) {
              return `${context.dataset.label}: R$ ${context.formattedValue}`;
            }
          }
        },
        title: {
          display: true,
          text: 'Execução Orçamentária (Mini)',
          color: '#fff',
          font: { size: 14 }
        }
      },
      scales: {
        x: {
          ticks: { color: '#fff' },
          grid: { color: 'rgba(255,255,255,0.1)' }
        },
        y: {
          ticks: {
            color: '#fff',
            callback: function (value) {
              return 'R$ ' + value;
            }
          },
          grid: { color: 'rgba(255,255,255,0.1)' },
          beginAtZero: true
        }
      }
    }
  });
})();

/* ---------- Despesas por Categoria Alimentar (rosca) ---------- */
(function () {
  const doughnutCtx = document.getElementById('despesasDoughnutChart').getContext('2d');

  new Chart(doughnutCtx, {
    type: 'doughnut',
    data: {
      labels: [
        'Cereais',
        'Laticínios',
        'Carnes',
        'Hortifruti',
        'Leguminosas',
        'Pães e Massas',
        'Bebidas'
      ],
      datasets: [{
        label: 'Despesas (R$)',
        data: [4200, 3800, 5100, 3300, 2900, 3100, 1500],
        backgroundColor: [
          'rgba(255, 99, 132, 0.7)',
          'rgba(54, 162, 235, 0.7)',
          'rgba(255, 206, 86, 0.7)',
          'rgba(75, 192, 192, 0.7)',
          'rgba(153, 102, 255, 0.7)',
          'rgba(255, 159, 64, 0.7)',
          'rgba(201, 203, 207, 0.7)'
        ],
        borderColor: '#1a1a1a',
        borderWidth: 2
      }]
    },
    options: {
      responsive: false,
      maintainAspectRatio: false,
      cutout: '60%',
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            color: '#fff',
            font: { size: 12 }
          }
        },
        tooltip: {
          callbacks: {
            label: function (context) {
              return `${context.label}: R$ ${context.formattedValue}`;
            }
          }
        },
        title: {
          display: true,
          text: 'Despesas por Categoria Alimentar',
          color: '#fff',
          font: { size: 14 }
        }
      }
    }
  });
})();
