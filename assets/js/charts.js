/**
 * Fibbl Enhanced HiDPI Canvas Charts (Offline-First)
 */
(function (global) {
  'use strict';

  function setupCanvas(canvas) {
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(240, Math.floor(rect.width || 400));
    const height = Math.max(180, Math.floor(rect.height || 240));
    const dpr = global.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    return {
      ctx,
      width,
      height,
      isDark,
      textColor: isDark ? '#94A3B8' : '#64748B',
      gridColor: isDark ? '#1E293B' : '#E5E9F0',
      labelColor: isDark ? '#F1F5F9' : '#0F172A'
    };
  }

  function barChart(canvas, labels, seriesA, seriesB, opts = {}) {
    if (!canvas) return;
    const { ctx, width, height, textColor, gridColor } = setupCanvas(canvas);
    const padL = 56, padR = 14, padT = 18, padB = 34;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;
    const allVals = [...seriesA, ...(seriesB || [])].map((v) => Number(v) || 0);
    const maxVal = Math.max(100, ...allVals) * 1.15;

    ctx.font = '500 11px "JetBrains Mono", monospace';
    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = padT + (plotH * i) / 4;
      ctx.beginPath();
      ctx.setLineDash(i === 4 ? [] : [3, 4]);
      ctx.moveTo(padL, y);
      ctx.lineTo(width - padR, y);
      ctx.stroke();
      ctx.setLineDash([]);
      const val = maxVal * (1 - i / 4);
      ctx.fillStyle = textColor;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(global.StorageService.formatCompactCurrency(val), padL - 8, y);
    }

    const count = Math.max(1, labels.length);
    const groupW = plotW / count;
    const hasTwo = Array.isArray(seriesB);
    const barW = Math.min(24, Math.max(8, groupW * (hasTwo ? 0.28 : 0.48)));

    const gradA = ctx.createLinearGradient(0, padT, 0, padT + plotH);
    gradA.addColorStop(0, opts.colorA || '#10B981');
    gradA.addColorStop(1, '#047857');

    const gradB = ctx.createLinearGradient(0, padT, 0, padT + plotH);
    gradB.addColorStop(0, opts.colorB || '#F43F5E');
    gradB.addColorStop(1, '#BE123C');

    labels.forEach((label, idx) => {
      const cx = padL + groupW * idx + groupW / 2;
      const vA = Math.max(0, Number(seriesA[idx]) || 0);
      const hA = (vA / maxVal) * plotH;
      const xA = hasTwo ? cx - barW - 2.5 : cx - barW / 2;
      ctx.fillStyle = gradA;
      roundTopRect(ctx, xA, padT + plotH - hA, barW, hA, 5);

      if (hasTwo) {
        const vB = Math.max(0, Number(seriesB[idx]) || 0);
        const hB = (vB / maxVal) * plotH;
        ctx.fillStyle = gradB;
        roundTopRect(ctx, cx + 2.5, padT + plotH - hB, barW, hB, 5);
      }

      ctx.font = '600 11px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillStyle = textColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(label, cx, padT + plotH + 10);
    });
  }

  function roundTopRect(ctx, x, y, w, h, r) {
    if (h <= 0.5) return;
    const rr = Math.min(r, w / 2, h);
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
    ctx.fill();
  }

  function donutChart(canvas, entries) {
    if (!canvas) return;
    const { ctx, width, height, textColor, labelColor, isDark } = setupCanvas(canvas);
    const palette = ['#047857', '#0F766E', '#D97706', '#BE123C', '#10B981', '#475569', '#B45309', '#14B8A6'];
    const total = entries.reduce((s, e) => s + (Number(e.value) || 0), 0);
    if (total <= 0) {
      ctx.strokeStyle = isDark ? '#1E293B' : '#E5E9F0';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.arc(width / 2, height / 2 - 6, 52, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = textColor;
      ctx.font = '600 12px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('No expenses yet', width / 2, height / 2 - 6);
      return;
    }

    const compactLayout = width < 320;
    const cx = compactLayout ? width / 2 : Math.min(width * 0.32, height * 0.48);
    const cy = compactLayout ? height * 0.36 : height / 2;
    const radius = compactLayout
      ? Math.max(38, Math.min(width * 0.28, height * 0.3))
      : Math.max(44, Math.min(cx - 12, height / 2 - 18));
    const inner = radius * 0.66;
    let angle = -Math.PI / 2;
    const gap = entries.length > 1 ? 0.03 : 0;

    entries.slice(0, 8).forEach((entry, idx) => {
      const slice = (Number(entry.value) / total) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, angle + gap / 2, angle + Math.max(gap, slice) - gap / 2);
      ctx.closePath();
      ctx.fillStyle = palette[idx % palette.length];
      ctx.fill();
      angle += slice;
    });

    ctx.beginPath();
    ctx.arc(cx, cy, inner, 0, Math.PI * 2);
    ctx.fillStyle = isDark ? '#0F172A' : '#FFFFFF';
    ctx.fill();

    ctx.fillStyle = labelColor;
    ctx.font = '700 12.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(global.StorageService.formatCompactCurrency(total), cx, cy - 6);
    ctx.fillStyle = textColor;
    ctx.font = '500 10px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('Total', cx, cy + 10);

    if (!compactLayout) {
      const lx = cx + radius + 22;
      let ly = Math.max(24, cy - Math.min(entries.length, 6) * 13);
      ctx.textAlign = 'left';
      entries.slice(0, 6).forEach((entry, idx) => {
        if (lx + 96 > width) return;
        ctx.fillStyle = palette[idx % palette.length];
        ctx.beginPath();
        ctx.roundRect(lx, ly - 4, 9, 9, 3);
        ctx.fill();
        ctx.fillStyle = labelColor;
        ctx.font = '600 11.5px "Plus Jakarta Sans", system-ui, sans-serif';
        const pct = Math.round((Number(entry.value) / total) * 100);
        const name = String(entry.label).slice(0, 14);
        ctx.fillText(`${name} · ${pct}%`, lx + 15, ly + 1);
        ly += 24;
      });
    }
  }

  global.FibblCharts = { barChart, donutChart };
})(window);
