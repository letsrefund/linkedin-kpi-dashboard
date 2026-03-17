const CHART_DEFAULTS = {
  color: '#9ca3af',
  grid:  '#1f2937',
  font:  '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
};

function baseOptions(title = '') {
  return {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#1f2937',
        titleColor: '#f9fafb',
        bodyColor: '#9ca3af',
        borderColor: '#374151',
        borderWidth: 1,
      },
    },
    scales: {
      x: {
        ticks: { color: CHART_DEFAULTS.color, font: { size: 11 } },
        grid:  { color: CHART_DEFAULTS.grid },
      },
      y: {
        ticks: { color: CHART_DEFAULTS.color, font: { size: 11 } },
        grid:  { color: CHART_DEFAULTS.grid },
        beginAtZero: true,
      },
    },
  };
}

window.charts = {
  createLineChart(ctx, labels, datasets) {
    return new Chart(ctx, {
      type: 'line',
      data: { labels, datasets },
      options: {
        ...baseOptions(),
        plugins: { ...baseOptions().plugins, legend: { display: datasets.length > 1, labels: { color: '#9ca3af', boxWidth: 12 } } },
      },
    });
  },

  createBarChart(ctx, labels, datasets, stacked = false) {
    const opts = baseOptions();
    if (stacked) {
      opts.scales.x.stacked = true;
      opts.scales.y.stacked = true;
    }
    return new Chart(ctx, {
      type: 'bar',
      data: { labels, datasets },
      options: {
        ...opts,
        plugins: { ...opts.plugins, legend: { display: true, labels: { color: '#9ca3af', boxWidth: 12 } } },
      },
    });
  },

  createHorizontalBar(ctx, labels, values, color = '#0a66c2') {
    return new Chart(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets: [{ data: values, backgroundColor: color, borderRadius: 4, borderSkipped: false }],
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: baseOptions().plugins.tooltip },
        scales: {
          x: { ticks: { color: CHART_DEFAULTS.color, font: { size: 11 } }, grid: { color: CHART_DEFAULTS.grid }, beginAtZero: true },
          y: { ticks: { color: '#f9fafb', font: { size: 12 } }, grid: { color: 'transparent' } },
        },
      },
    });
  },
};
