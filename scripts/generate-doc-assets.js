#!/usr/bin/env node
'use strict';

/**
 * Generate the SVG figures used by README.md and docs/*.md from the data
 * produced by scripts/validate-parameters.js and scripts/benchmark-grid.js.
 * Pure Node.js, no plotting dependency.
 */

const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const coordtransform = require('../index.js');

const ROOT = path.join(__dirname, '..');
const ASSETS = path.join(ROOT, 'docs', 'assets');
const DATA = path.join(ROOT, 'docs', 'data');
const validation = JSON.parse(
  fs.readFileSync(path.join(DATA, 'parameter-validation.json'), 'utf8')
);
const benchmark = JSON.parse(fs.readFileSync(path.join(DATA, 'grid-benchmark.json'), 'utf8'));
const { CHINA_BOUNDS } = coordtransform.constants;

fs.mkdirSync(ASSETS, { recursive: true });

const COLORS = {
  text: '#1f2937',
  muted: '#6b7280',
  grid: '#e5e7eb',
  axis: '#9ca3af',
  blue: '#2563eb',
  orange: '#ea580c',
  green: '#059669',
  red: '#dc2626',
  panel: '#f9fafb'
};
const FONT = "'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif";

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function text(x, y, value, options = {}) {
  const {
    size = 13,
    fill = COLORS.text,
    anchor = 'start',
    weight = 400,
    family = FONT,
    opacity = 1
  } = options;
  return `<text x="${x}" y="${y}" font-family="${family}" font-size="${size}" fill="${fill}" text-anchor="${anchor}" font-weight="${weight}" opacity="${opacity}">${escapeXml(value)}</text>`;
}

function line(x1, y1, x2, y2, options = {}) {
  const { stroke = COLORS.axis, width = 1, dash = '', opacity = 1 } = options;
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${width}" stroke-dasharray="${dash}" opacity="${opacity}"/>`;
}

function rect(x, y, width, height, options = {}) {
  const { fill = 'none', stroke = 'none', strokeWidth = 0, rx = 0, opacity = 1 } = options;
  return `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}" rx="${rx}" opacity="${opacity}"/>`;
}

function circle(cx, cy, r, options = {}) {
  const { fill = COLORS.blue, stroke = '#ffffff', strokeWidth = 1.5, opacity = 1 } = options;
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}" opacity="${opacity}"/>`;
}

function svg(width, height, title, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(title)}">
<title>${escapeXml(title)}</title>
${rect(0, 0, width, height, { fill: '#ffffff' })}
${body}
</svg>
`;
}

function write(name, content) {
  fs.writeFileSync(path.join(ASSETS, name), content);
  console.log(`wrote docs/assets/${name}`);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function hexToRgb(hex) {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16)
  ];
}

function rgbToHex(rgb) {
  return `#${rgb.map((value) => Math.round(value).toString(16).padStart(2, '0')).join('')}`;
}

const BLUES = [
  '#f7fbff',
  '#deebf7',
  '#c6dbef',
  '#9ecae1',
  '#6baed6',
  '#4292c6',
  '#2171b5',
  '#08519c',
  '#08306b'
].map(hexToRgb);

function blueScaleRgb(t) {
  const scaled = Math.min(1, Math.max(0, t)) * (BLUES.length - 1);
  const index = Math.min(BLUES.length - 2, Math.floor(scaled));
  return [
    lerp(BLUES[index][0], BLUES[index + 1][0], scaled - index),
    lerp(BLUES[index][1], BLUES[index + 1][1], scaled - index),
    lerp(BLUES[index][2], BLUES[index + 1][2], scaled - index)
  ];
}

function blueScale(t) {
  return rgbToHex(blueScaleRgb(t));
}

const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n += 1) {
  let c = n;
  for (let k = 0; k < 8; k += 1) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buffer) {
  let c = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) {
    c = CRC_TABLE[(c ^ buffer[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typeBuffer = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, crc]);
}

function encodePng(width, height, rgba) {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', header),
    pngChunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0))
  ]);
}

// ---------------------------------------------------------------------------
// Figure 1: GCJ-02 offset magnitude over the China bounding box
// ---------------------------------------------------------------------------

function offsetField() {
  const width = 780;
  const height = 560;
  const left = 62;
  const top = 56;
  const plotWidth = 590;
  const plotHeight = 440;
  const cols = 180;
  const rows = 144;
  const body = [];

  body.push(text(left, 28, 'GCJ-02 相对 WGS-84 的偏移量', { size: 19, weight: 600 }));
  body.push(
    text(left, 48, '解析公式计算结果；矩形范围包含邻国区域，仅用于快速判定', {
      size: 12,
      fill: COLORS.muted
    })
  );

  const maxOffset = 710;
  const pixels = Buffer.alloc(cols * rows * 4);
  for (let row = 0; row < rows; row += 1) {
    const lat0 =
      CHINA_BOUNDS.maxLat - ((row + 1) / rows) * (CHINA_BOUNDS.maxLat - CHINA_BOUNDS.minLat);
    const lat1 = CHINA_BOUNDS.maxLat - (row / rows) * (CHINA_BOUNDS.maxLat - CHINA_BOUNDS.minLat);
    for (let col = 0; col < cols; col += 1) {
      const lng0 = CHINA_BOUNDS.minLng + (col / cols) * (CHINA_BOUNDS.maxLng - CHINA_BOUNDS.minLng);
      const lng1 =
        CHINA_BOUNDS.minLng + ((col + 1) / cols) * (CHINA_BOUNDS.maxLng - CHINA_BOUNDS.minLng);
      const centerLng = (lng0 + lng1) / 2;
      const centerLat = (lat0 + lat1) / 2;
      const gcj = coordtransform.wgs84togcj02(centerLng, centerLat);
      const dx = (gcj[0] - centerLng) * 111320 * Math.cos(centerLat * (Math.PI / 180));
      const dy = (gcj[1] - centerLat) * 110540;
      const magnitude = Math.hypot(dx, dy);
      const rgb = blueScaleRgb(magnitude / maxOffset);
      const offset = (row * cols + col) * 4;
      pixels[offset] = Math.round(rgb[0]);
      pixels[offset + 1] = Math.round(rgb[1]);
      pixels[offset + 2] = Math.round(rgb[2]);
      pixels[offset + 3] = 255;
    }
  }
  const heatmapPng = encodePng(cols, rows, pixels).toString('base64');
  body.push(
    `<image x="${left}" y="${top}" width="${plotWidth}" height="${plotHeight}" href="data:image/png;base64,${heatmapPng}"/>`
  );

  // Axes and graticule.
  for (let lng = 80; lng <= 130; lng += 10) {
    const x =
      left +
      ((lng - CHINA_BOUNDS.minLng) / (CHINA_BOUNDS.maxLng - CHINA_BOUNDS.minLng)) * plotWidth;
    body.push(line(x, top, x, top + plotHeight, { stroke: '#ffffff', width: 0.8, opacity: 0.55 }));
    body.push(
      text(x, top + plotHeight + 20, `${lng}°E`, { size: 11, fill: COLORS.muted, anchor: 'middle' })
    );
  }
  for (let lat = 10; lat <= 50; lat += 10) {
    const y =
      top +
      ((CHINA_BOUNDS.maxLat - lat) / (CHINA_BOUNDS.maxLat - CHINA_BOUNDS.minLat)) * plotHeight;
    body.push(line(left, y, left + plotWidth, y, { stroke: '#ffffff', width: 0.8, opacity: 0.55 }));
    body.push(text(left - 10, y + 4, `${lat}°N`, { size: 11, fill: COLORS.muted, anchor: 'end' }));
  }
  body.push(rect(left, top, plotWidth, plotHeight, { stroke: COLORS.axis, strokeWidth: 1 }));

  const cities = [
    ['北京', 116.404, 39.915, 8, -10],
    ['上海', 121.474, 31.23, 8, 14],
    ['广州', 113.264, 23.129, -8, 16],
    ['乌鲁木齐', 87.617, 43.826, 8, -8],
    ['拉萨', 91.132, 29.66, 8, 14],
    ['哈尔滨', 126.535, 45.803, 8, -8]
  ];
  for (const [name, lng, lat, dx, dy] of cities) {
    const x =
      left +
      ((lng - CHINA_BOUNDS.minLng) / (CHINA_BOUNDS.maxLng - CHINA_BOUNDS.minLng)) * plotWidth;
    const y =
      top +
      ((CHINA_BOUNDS.maxLat - lat) / (CHINA_BOUNDS.maxLat - CHINA_BOUNDS.minLat)) * plotHeight;
    body.push(circle(x, y, 3.6, { fill: COLORS.orange }));
    body.push(
      text(x + dx, y + dy, name, {
        size: 11,
        fill: COLORS.text,
        anchor: dx < 0 ? 'end' : 'start',
        weight: 500
      })
    );
  }

  // Color bar.
  const barX = left + plotWidth + 30;
  const barY = top;
  const barWidth = 18;
  const barHeight = 300;
  const steps = 60;
  for (let i = 0; i < steps; i += 1) {
    const y = barY + (i / steps) * barHeight;
    body.push(
      rect(barX, y, barWidth, barHeight / steps + 0.5, {
        fill: blueScale(1 - i / steps)
      })
    );
  }
  body.push(rect(barX, barY, barWidth, barHeight, { stroke: COLORS.axis, strokeWidth: 1 }));
  for (const value of [0, 200, 400, 600]) {
    const y = barY + (1 - value / maxOffset) * barHeight;
    body.push(line(barX + barWidth, y, barX + barWidth + 5, y, { stroke: COLORS.axis }));
    body.push(text(barX + barWidth + 9, y + 4, `${value} m`, { size: 11, fill: COLORS.muted }));
  }
  body.push(text(barX, barY + barHeight + 22, '偏移量', { size: 11, fill: COLORS.muted }));

  body.push(
    text(
      left,
      height - 18,
      `样本范围：${validation.offsetField.minMeters.toFixed(1)}–${validation.offsetField.maxMeters.toFixed(1)} m，均值 ${validation.offsetField.meanMeters.toFixed(1)} m`,
      {
        size: 11,
        fill: COLORS.muted
      }
    )
  );

  return svg(width, height, 'GCJ-02 相对 WGS-84 的偏移量', body.join('\n'));
}

// ---------------------------------------------------------------------------
// Figure 2: uniform grid error vs step, with analytic bound
// ---------------------------------------------------------------------------

function gridError() {
  const width = 760;
  const height = 480;
  const left = 72;
  const top = 56;
  const plotWidth = 640;
  const plotHeight = 360;
  const body = [];
  const xMin = 0.008;
  const xMax = 0.7;
  const yMin = 0.05;
  const yMax = 200;

  body.push(text(left, 28, '规则网格的插值误差', { size: 19, weight: 600 }));
  body.push(
    text(left, 48, '最大误差与控制点间距；虚线为由高频正弦项推导的上界', {
      size: 12,
      fill: COLORS.muted
    })
  );

  const xScale = (value) =>
    left +
    ((Math.log10(value) - Math.log10(xMin)) / (Math.log10(xMax) - Math.log10(xMin))) * plotWidth;
  const yScale = (value) =>
    top +
    plotHeight -
    ((Math.log10(value) - Math.log10(yMin)) / (Math.log10(yMax) - Math.log10(yMin))) * plotHeight;

  for (const tick of [0.01, 0.02, 0.05, 0.1, 0.2, 0.5]) {
    const x = xScale(tick);
    body.push(line(x, top, x, top + plotHeight, { stroke: COLORS.grid }));
    body.push(
      text(x, top + plotHeight + 20, String(tick), {
        size: 11,
        fill: COLORS.muted,
        anchor: 'middle'
      })
    );
  }
  for (const tick of [0.1, 1, 10, 100]) {
    const y = yScale(tick);
    body.push(line(left, y, left + plotWidth, y, { stroke: COLORS.grid }));
    body.push(
      text(left - 10, y + 4, String(tick), { size: 11, fill: COLORS.muted, anchor: 'end' })
    );
  }
  body.push(
    line(left, top + plotHeight, left + plotWidth, top + plotHeight, { stroke: COLORS.axis })
  );
  body.push(line(left, top, left, top + plotHeight, { stroke: COLORS.axis }));
  body.push(
    text(left + plotWidth / 2, height - 30, '网格步长（°）', { size: 13, anchor: 'middle' })
  );
  body.push(
    text(18, top + plotHeight / 2, '最大误差（m）', { size: 13, anchor: 'middle' }).replace(
      '<text',
      '<text transform="rotate(-90 18 ' + (top + plotHeight / 2) + ')"'
    )
  );

  const uniform = benchmark.uniform;
  const boundPoints = uniform.map((item) => [
    xScale(item.step),
    yScale(Math.max(yMin, item.analyticBoundMeters))
  ]);
  const measuredPoints = uniform.map((item) => [
    xScale(item.step),
    yScale(item.accuracy.maxMeters)
  ]);
  body.push(
    `<polyline points="${boundPoints.map((point) => point.join(',')).join(' ')}" fill="none" stroke="${COLORS.orange}" stroke-width="2" stroke-dasharray="7 5"/>`
  );
  body.push(
    `<polyline points="${measuredPoints.map((point) => point.join(',')).join(' ')}" fill="none" stroke="${COLORS.blue}" stroke-width="2.4"/>`
  );
  for (const point of measuredPoints) {
    body.push(circle(point[0], point[1], 4.2, { fill: COLORS.blue }));
  }
  for (const item of uniform) {
    if (item.step === 0.01) {
      body.push(
        text(
          xScale(item.step) + 8,
          yScale(item.accuracy.maxMeters) + 18,
          `${item.accuracy.maxMeters.toFixed(2)} m`,
          { size: 11, fill: COLORS.blue, weight: 500 }
        )
      );
    }
    if (item.step === 0.1) {
      body.push(
        text(
          xScale(item.step) - 8,
          yScale(item.accuracy.maxMeters) - 12,
          `${item.accuracy.maxMeters.toFixed(2)} m`,
          { size: 11, fill: COLORS.blue, weight: 500, anchor: 'end' }
        )
      );
    }
  }

  body.push(circle(left + 20, top + 20, 4.2, { fill: COLORS.blue }));
  body.push(text(left + 32, top + 24, '实测最大误差', { size: 12 }));
  body.push(
    line(left + 150, top + 20, left + 180, top + 20, {
      stroke: COLORS.orange,
      width: 2,
      dash: '7 5'
    })
  );
  body.push(text(left + 188, top + 24, '二阶导数上界', { size: 12 }));

  body.push(
    text(left, height - 12, '样本：中国矩形内 50,000 个均匀随机点；参考值为解析 GCJ-02 公式。', {
      size: 11,
      fill: COLORS.muted
    })
  );

  return svg(width, height, '规则网格的插值误差', body.join('\n'));
}

// ---------------------------------------------------------------------------
// Figure 3: memory and speed
// ---------------------------------------------------------------------------

function gridResources() {
  const width = 940;
  const height = 430;
  const body = [];
  const panels = [
    {
      left: 70,
      top: 96,
      width: 360,
      height: 260,
      title: '内存占用（MB）',
      key: 'bytes',
      scale: 1e6,
      color: COLORS.green,
      min: 0.05,
      max: 400,
      unit: 'MB'
    },
    {
      left: 530,
      top: 96,
      width: 350,
      height: 260,
      title: '查询吞吐（百万次/秒）',
      key: 'opsPerSecond',
      scale: 1e6,
      color: COLORS.orange,
      min: 0.5,
      max: 40,
      unit: 'Mops/s'
    }
  ];
  body.push(text(70, 28, '规则网格的资源开销', { size: 19, weight: 600 }));
  body.push(
    text(70, 48, 'Float32 双通道存储；吞吐为 500,000 次随机查询', { size: 12, fill: COLORS.muted })
  );

  const xMin = 0.008;
  const xMax = 0.6;
  for (const panel of panels) {
    const { left, top, width: plotWidth, height: plotHeight } = panel;
    panel.xScale = (value) =>
      left +
      ((Math.log10(value) - Math.log10(xMin)) / (Math.log10(xMax) - Math.log10(xMin))) * plotWidth;
    panel.yScale = (value) =>
      top +
      plotHeight -
      ((Math.log10(value) - Math.log10(panel.min)) /
        (Math.log10(panel.max) - Math.log10(panel.min))) *
        plotHeight;

    body.push(text(left, top - 12, panel.title, { size: 13, weight: 600 }));
    for (const tick of [0.01, 0.02, 0.05, 0.1, 0.2, 0.5]) {
      const x = panel.xScale(tick);
      body.push(line(x, top, x, top + plotHeight, { stroke: COLORS.grid }));
      body.push(
        text(x, top + plotHeight + 20, String(tick), {
          size: 11,
          fill: COLORS.muted,
          anchor: 'middle'
        })
      );
    }
    const yTicks = panel.key === 'bytes' ? [0.1, 1, 10, 100] : [1, 2, 5, 10, 20];
    for (const tick of yTicks) {
      const y = panel.yScale(tick);
      body.push(line(left, y, left + plotWidth, y, { stroke: COLORS.grid }));
      body.push(
        text(left - 8, y + 4, String(tick), { size: 11, fill: COLORS.muted, anchor: 'end' })
      );
    }
    body.push(
      line(left, top + plotHeight, left + plotWidth, top + plotHeight, { stroke: COLORS.axis })
    );
    body.push(line(left, top, left, top + plotHeight, { stroke: COLORS.axis }));
    body.push(
      text(left + plotWidth / 2, top + plotHeight + 46, '网格步长（°）', {
        size: 12,
        anchor: 'middle'
      })
    );

    const points = benchmark.uniform.map((item) => {
      const value =
        panel.key === 'bytes'
          ? item.bytes / panel.scale
          : item.speed.operationsPerSecond / panel.scale;
      return [panel.xScale(item.step), panel.yScale(value), value];
    });
    body.push(
      `<polyline points="${points.map((point) => `${point[0]},${point[1]}`).join(' ')}" fill="none" stroke="${panel.color}" stroke-width="2.4"/>`
    );
    for (const point of points) {
      body.push(circle(point[0], point[1], 4, { fill: panel.color }));
    }
  }

  const directSpeed = benchmark.direct.speed.operationsPerSecond / 1e6;
  const speedPanel = panels[1];
  const directY = speedPanel.yScale(directSpeed);
  body.push(
    line(speedPanel.left, directY, speedPanel.left + speedPanel.width, directY, {
      stroke: COLORS.blue,
      width: 1.6,
      dash: '6 4'
    })
  );
  body.push(
    text(
      speedPanel.left + speedPanel.width - 4,
      directY - 8,
      `解析公式 ${directSpeed.toFixed(2)} Mops/s`,
      { size: 11, fill: COLORS.blue, anchor: 'end' }
    )
  );

  body.push(
    text(
      70,
      height - 16,
      '注：自适应网格的查询需要树遍历，吞吐更低、对象开销更大；详见 docs/degenerate-grid.md。',
      { size: 11, fill: COLORS.muted }
    )
  );

  return svg(width, height, '规则网格的资源开销', body.join('\n'));
}

// ---------------------------------------------------------------------------
// Figure 4: inverse residual CDF
// ---------------------------------------------------------------------------

function inverseCdf() {
  const width = 760;
  const height = 470;
  const left = 72;
  const top = 56;
  const plotWidth = 630;
  const plotHeight = 340;
  const body = [];
  const xMax = 5;

  body.push(text(left, 28, 'GCJ-02 → WGS-84 逆变换残差', { size: 19, weight: 600 }));
  body.push(
    text(left, 48, '残差定义为：将逆变换结果再次正变换后，与原 GCJ-02 点的距离', {
      size: 12,
      fill: COLORS.muted
    })
  );

  const xScale = (value) => left + (value / xMax) * plotWidth;
  const yScale = (value) => top + plotHeight - (value / 100) * plotHeight;

  for (let tick = 0; tick <= 5; tick += 1) {
    const x = xScale(tick);
    body.push(line(x, top, x, top + plotHeight, { stroke: COLORS.grid }));
    body.push(
      text(x, top + plotHeight + 20, String(tick), {
        size: 11,
        fill: COLORS.muted,
        anchor: 'middle'
      })
    );
  }
  for (let tick = 0; tick <= 100; tick += 20) {
    const y = yScale(tick);
    body.push(line(left, y, left + plotWidth, y, { stroke: COLORS.grid }));
    body.push(text(left - 10, y + 4, `${tick}%`, { size: 11, fill: COLORS.muted, anchor: 'end' }));
  }
  body.push(
    line(left, top + plotHeight, left + plotWidth, top + plotHeight, { stroke: COLORS.axis })
  );
  body.push(line(left, top, left, top + plotHeight, { stroke: COLORS.axis }));
  body.push(text(left + plotWidth / 2, height - 28, '残差（m）', { size: 13, anchor: 'middle' }));
  body.push(
    text(18, top + plotHeight / 2, '累计占比', { size: 13, anchor: 'middle' }).replace(
      '<text',
      '<text transform="rotate(-90 18 ' + (top + plotHeight / 2) + ')"'
    )
  );

  const cdf = validation.inverse.oneStep.cdf;
  const points = cdf.map((item) => [xScale(item.thresholdMeters), yScale(item.percent)]);
  body.push(
    `<polyline points="${points.map((point) => point.join(',')).join(' ')}" fill="none" stroke="${COLORS.orange}" stroke-width="2.6"/>`
  );
  for (const point of points) {
    body.push(circle(point[0], point[1], 4, { fill: COLORS.orange }));
  }

  const exactX = xScale(0.001);
  body.push(
    line(exactX, top, exactX, top + plotHeight, { stroke: COLORS.green, width: 2.4, dash: '6 4' })
  );
  body.push(
    text(exactX + 10, top + 22, '固定点迭代：100% < 0.01 m', { size: 11, fill: COLORS.green })
  );

  const mean = validation.inverse.oneStep.meanMeters;
  const p95 = validation.inverse.oneStep.p95Meters;
  for (const [value, label] of [
    [mean, `均值 ${mean.toFixed(2)} m`],
    [p95, `P95 ${p95.toFixed(2)} m`]
  ]) {
    const x = xScale(value);
    body.push(
      line(x, top + 40, x, top + plotHeight, { stroke: COLORS.muted, width: 1, dash: '3 3' })
    );
    body.push(text(x + 6, top + plotHeight - 10, label, { size: 11, fill: COLORS.muted }));
  }

  body.push(circle(left + plotWidth - 218, top + 20, 4, { fill: COLORS.orange }));
  body.push(text(left + plotWidth - 206, top + 24, '一步近似（默认）', { size: 12 }));
  body.push(
    line(left + plotWidth - 100, top + 20, left + plotWidth - 70, top + 20, {
      stroke: COLORS.green,
      width: 2,
      dash: '6 4'
    })
  );
  body.push(text(left + plotWidth - 62, top + 24, '精确逆', { size: 12 }));

  body.push(
    text(
      left,
      height - 10,
      '样本：中国矩形内 100,000 个均匀随机点；统计见 docs/data/parameter-validation.json。',
      {
        size: 11,
        fill: COLORS.muted
      }
    )
  );

  return svg(width, height, 'GCJ-02 到 WGS-84 逆变换残差', body.join('\n'));
}

// ---------------------------------------------------------------------------
// Figure 5: boundary jump
// ---------------------------------------------------------------------------

function boundaryJump() {
  const width = 720;
  const height = 380;
  const left = 72;
  const top = 70;
  const plotWidth = 580;
  const plotHeight = 230;
  const body = [];
  const labels = {
    west: '西边界 73.66°E',
    east: '东边界 135.05°E',
    south: '南边界 3.86°N',
    north: '北边界 53.55°N'
  };
  const data = validation.boundaryDiscontinuity;
  const maxValue = Math.max(...data.map((item) => item.jumpMeters));

  body.push(text(left, 28, '中国矩形边界处的坐标跳变', { size: 19, weight: 600 }));
  body.push(
    text(left, 48, '边界外按恒等变换处理；边界内按公式偏移，因此存在突变', {
      size: 12,
      fill: COLORS.muted
    })
  );

  const barWidth = plotWidth / data.length - 26;
  data.forEach((item, index) => {
    const x = left + index * (plotWidth / data.length) + 13;
    const height = (item.jumpMeters / maxValue) * plotHeight;
    const y = top + plotHeight - height;
    body.push(rect(x, y, barWidth, height, { fill: COLORS.blue, rx: 3 }));
    body.push(
      text(x + barWidth / 2, y - 8, `${item.jumpMeters.toFixed(0)} m`, {
        size: 12,
        fill: COLORS.blue,
        anchor: 'middle',
        weight: 600
      })
    );
    body.push(
      text(x + barWidth / 2, top + plotHeight + 22, labels[item.edge] || item.edge, {
        size: 11,
        fill: COLORS.muted,
        anchor: 'middle'
      })
    );
  });
  body.push(
    line(left, top + plotHeight, left + plotWidth, top + plotHeight, { stroke: COLORS.axis })
  );
  body.push(
    text(left, top + plotHeight + 48, '跳变 = 边界内 1e-9° 的 GCJ-02 点与边界外同一点的距离', {
      size: 11,
      fill: COLORS.muted
    })
  );
  body.push(
    text(
      left,
      height - 14,
      '该行为来自广泛使用的 GCJ-02 实现；需要边界连续性时应使用行政边界多边形并做过渡处理。',
      { size: 11, fill: COLORS.muted }
    )
  );

  return svg(width, height, '中国矩形边界处的坐标跳变', body.join('\n'));
}

// ---------------------------------------------------------------------------
// Figure 6: coordinate system chain
// ---------------------------------------------------------------------------

function coordinateSystems() {
  const width = 900;
  const height = 330;
  const body = [];
  const boxes = [
    {
      x: 30,
      y: 92,
      w: 200,
      h: 112,
      title: 'WGS-84',
      subtitle: 'GPS / 国际标准',
      color: COLORS.blue
    },
    {
      x: 340,
      y: 92,
      w: 200,
      h: 112,
      title: 'GCJ-02',
      subtitle: '国测局 / 火星坐标',
      color: COLORS.orange
    },
    { x: 650, y: 92, w: 200, h: 112, title: 'BD-09', subtitle: '百度坐标', color: COLORS.green }
  ];

  body.push(text(30, 32, '坐标转换关系', { size: 19, weight: 600 }));
  body.push(
    text(30, 54, '所有接口接收十进制度，返回 [经度, 纬度]', { size: 12, fill: COLORS.muted })
  );

  for (const box of boxes) {
    body.push(
      rect(box.x, box.y, box.w, box.h, {
        fill: COLORS.panel,
        stroke: box.color,
        strokeWidth: 2,
        rx: 8
      })
    );
    body.push(
      text(box.x + box.w / 2, box.y + 42, box.title, {
        size: 22,
        weight: 700,
        fill: box.color,
        anchor: 'middle'
      })
    );
    body.push(
      text(box.x + box.w / 2, box.y + 68, box.subtitle, {
        size: 12,
        fill: COLORS.muted,
        anchor: 'middle'
      })
    );
  }

  function arrow(x1, x2, y, label, sublabel, color) {
    body.push(
      `<path d="M ${x1} ${y} L ${x2} ${y}" stroke="${color}" stroke-width="2.4" fill="none" marker-end="url(#arrow-${color.slice(1)})"/>`
    );
    body.push(
      text((x1 + x2) / 2, y - 12, label, {
        size: 12,
        anchor: 'middle',
        fill: COLORS.text,
        weight: 600
      })
    );
    if (sublabel)
      body.push(
        text((x1 + x2) / 2, y + 20, sublabel, { size: 10.5, anchor: 'middle', fill: COLORS.muted })
      );
  }

  body.push(`<defs>
    <marker id="arrow-${COLORS.blue.slice(1)}" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto"><path d="M0,0 L0,6 L9,3 z" fill="${COLORS.blue}"/></marker>
    <marker id="arrow-${COLORS.orange.slice(1)}" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto"><path d="M0,0 L0,6 L9,3 z" fill="${COLORS.orange}"/></marker>
  </defs>`);

  arrow(230, 340, 148, 'wgs84togcj02', 'Krasovsky 偏移', COLORS.blue);
  arrow(540, 650, 148, 'gcj02tobd09', '极坐标扰动 + 平移', COLORS.orange);

  body.push(
    `<path d="M 340 190 L 230 190" stroke="${COLORS.blue}" stroke-width="1.6" stroke-dasharray="5 4" fill="none"/>`
  );
  body.push(
    text(285, 208, 'gcj02towgs84Approx', { size: 10.5, anchor: 'middle', fill: COLORS.blue })
  );
  body.push(
    `<path d="M 650 190 L 540 190" stroke="${COLORS.orange}" stroke-width="1.6" stroke-dasharray="5 4" fill="none"/>`
  );
  body.push(text(595, 208, 'bd09togcj02', { size: 10.5, anchor: 'middle', fill: COLORS.orange }));

  body.push(
    text(
      30,
      282,
      'GCJ-02 公式没有公开的官方规范，也没有闭式逆；本项目保留一步近似，并提供固定点迭代的精确逆。',
      {
        size: 11,
        fill: COLORS.muted
      }
    )
  );
  body.push(
    text(
      30,
      302,
      '椭圆参数：a = 6,378,245 m，1/f = 298.3（EPSG:7024）；中国矩形：73.66–135.05°E，3.86–53.55°N。',
      {
        size: 11,
        fill: COLORS.muted
      }
    )
  );

  return svg(width, height, '坐标转换关系', body.join('\n'));
}

write('offset-field.svg', offsetField());
write('grid-error.svg', gridError());
write('grid-resources.svg', gridResources());
write('inverse-cdf.svg', inverseCdf());
if (validation.boundaryDiscontinuity.length > 0) write('boundary-jump.svg', boundaryJump());
write('coordinate-systems.svg', coordinateSystems());
