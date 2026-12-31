// Plot saved recounts at their actual times, sharing one selection across the three scales.
(function setupGrowth() {
  const chart = document.querySelector('.drive-chart');
  const svg = chart.querySelector('svg');
  const tip = chart.querySelector('.drive-tooltip');
  const rows = JSON.parse(chart.dataset.history);
  const times = rows.map(row => Date.parse(row.at));
  const last = rows.length - 1;
  const fields = ['donors', 'files', 'lines'];
  const format = value => value.toLocaleString('en-US');
  const date = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  const peaks = fields.map(field => Math.max(...rows.map(row => row[field])));
  let width;
  const x = i => 6 + (width - 12) * (times[i] - times[0]) / (times[last] - times[0]);
  const y = (i, j) => 94 + j * 100 - 68 * rows[i][fields[j]] / peaks[j];
  let selected = last;

  function draw() {
    width = chart.clientWidth;
    let html = `<defs><pattern id="growth-dots" width="4" height="4" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="0.8" fill="white" opacity="0.22"/></pattern></defs>`;
    const ticks = Math.min(6, Math.max(2, Math.floor(width / 70)));
    for (let i = 0; i < ticks; i++) {
      const fraction = i / (ticks - 1);
      const px = 6 + fraction * (width - 12);
      const anchor = i === 0 ? 'start' : i === ticks - 1 ? 'end' : 'middle';
      const label = date.format(times[0] + fraction * (times[last] - times[0]));
      html += `<path d="M${px} 22V294" stroke="var(--rule)" stroke-dasharray="2 4"/>
        <text x="${px}" y="316" text-anchor="${anchor}" fill="#bbb">${label}</text>`;
    }
    fields.forEach((field, j) => {
      const color = j === 0 ? 'var(--blood)' : 'var(--rim)';
      const base = 94 + j * 100;
      const points = rows.map((row, i) => `${x(i)},${y(i, j)}`).join(' ');
      html += `<text x="6" y="${base - 78}" fill="currentColor">${field} · ${format(rows[0][field])} → ${format(rows[last][field])}</text>
        <path d="M6 ${base}H${width - 6}" stroke="var(--rule)"/>
        <polygon points="6,${base} ${points} ${width - 6},${base}" fill="url(#growth-dots)"/>
        <polyline points="${points}" stroke="${color}" stroke-width="2.5" fill="none" stroke-linejoin="round"/>
        <circle cx="${x(last)}" cy="${y(last, j)}" r="4" fill="${color}"/>`;
    });
    svg.innerHTML = html + '<g class="guide"></g>';
    select(selected, !tip.hidden);
  }

  function select(i, visible = true) {
    selected = i;
    const row = rows[i];
    const stamp = `${date.format(times[i])}, ${row.at.slice(0, 4)} · ${row.at.slice(11, 16)} UTC`;
    chart.setAttribute('aria-valuenow', i + 1);
    chart.setAttribute('aria-valuetext', [stamp, ...fields.map(field => `${format(row[field])} ${field}`)].join(', '));
    tip.hidden = !visible;
    const guide = svg.querySelector('.guide');
    guide.replaceChildren();
    if (!visible) return;
    const px = x(i);
    guide.innerHTML = `<path d="M${px} 22V94m0 28v72m0 28v72" stroke="white" stroke-dasharray="4 3"/>` +
      fields.map((field, j) => `<circle cx="${px}" cy="${y(i, j)}" r="4" fill="var(--blood)" stroke="white" stroke-width="1.5"/>`).join('');
    tip.innerHTML = `<time>${stamp}</time>` + fields.map(field => `<div>${field}<span>${format(row[field])}</span></div>`).join('');
    const gap = tip.offsetWidth + 12;
    tip.style.setProperty('--tip-x', `${px + gap <= width ? px + 12 : px - gap}px`);
  }

  function point(event) {
    const px = event.clientX - chart.getBoundingClientRect().left;
    const nearest = times.reduce((best, _, i) => Math.abs(x(i) - px) < Math.abs(x(best) - px) ? i : best, 0);
    if (nearest !== selected || tip.hidden) select(nearest);
  }

  const dismiss = () => select(selected, false);
  chart.addEventListener('pointerdown', point);
  chart.addEventListener('pointermove', point);
  chart.addEventListener('pointerleave', event => {
    if (event.pointerType !== 'touch') dismiss();
  });
  chart.addEventListener('pointercancel', dismiss);
  chart.addEventListener('blur', dismiss);
  chart.addEventListener('focus', () => select(selected));
  chart.addEventListener('keydown', event => {
    if (event.key === 'Escape') return dismiss();
    const keys = { ArrowLeft: selected - 1, ArrowDown: selected - 1, ArrowRight: selected + 1, ArrowUp: selected + 1, Home: 0, End: last };
    if (!Object.hasOwn(keys, event.key)) return;
    event.preventDefault();
    select(Math.max(0, Math.min(last, keys[event.key])));
  });
  chart.closest('section').hidden = false;
  new ResizeObserver(draw).observe(chart);
})();
