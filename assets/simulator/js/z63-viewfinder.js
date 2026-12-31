// Native composition grid: the LCD overlays the image. The finder has separate status strips.
function createShootingDisplay() {
  const white = '#fcfcfc', black = '#070707', red = '#ff1010', green = '#36fa47';
  const vr = new Path2D('M-4 -5Q-8 0 -4 5M-6 -4Q-9 0 -6 4M4 -5Q8 0 4 5M6 -4Q9 0 6 4M-2 4L-4 0L-2 1V-3H-1V-4H1V-3H2V-2H3V2L2 4Z');
  const finger = new Path2D('M-2 4L-5 0Q-5 -1 -4 -1L-2 0V-4Q-1 -6 0 -4V-2L4 -1V1L3 4Z');
  const picture = new Path2D('M-6 5V-5H6V5Z M-5 -1L-2 -4 1 -1M-2 2L2 -2 5 1M-3 2H3M4 3L6 5');
  const lighting = new Path2D('M-6 -4H5V4H-6Z M-4 2Q-3 -1 -1 -1Q1 -1 2 2Z M-2 -2A1 1 0 1 0 0 -2A1 1 0 1 0 -2 -2 M2 0H6V5H2Z');
  const mic = new Path2D('M-3 0A3 3 0 0 0 3 0 M0 3V5M-2 5H2M-1.4 -3A1.4 1.4 0 1 1 1.4 -3V0A1.4 1.4 0 1 1 -1.4 0Z M-3.8 4L3.8 -4');
  const compensationIcon = new Path2D('M-4 -4H4V4H-4Z M-4 4L4 -4 M-3 -1.7H-.4 M-1.7 -3V-.4 M.6 2H3.1');
  const camera = new Path2D('M-5 -2H-2V-3H2V-2H5V4H-5Z M-1.5 1A1.5 1.5 0 1 0 1.5 1A1.5 1.5 0 1 0 -1.5 1');
  const viewing = new Path2D('M-3 -4L4 0 -3 4Z');
  const subjects = {
    人物: new Path2D('M-4 4Q-4 1 0 1Q4 1 4 4Z M-2 -2A2 2 0 1 0 2 -2A2 2 0 1 0 -2 -2'),
    动物: new Path2D('M-4 -4L-1 -2H1L4 -4V1Q0 6 -4 1Z M-2 0H-1M1 0H2'),
    鸟类: new Path2D('M-5 2Q-2 2 0 -2Q2 -5 4 -2L6 -1H3Q2 5 -5 2Z'),
    交通工具: new Path2D('M-5 3V0L-3 -3H3L5 0V3Z M-4 0H4M-3 3V4M3 3V4'),
    飞机: new Path2D('M0 -5V4M-5 1L0 -2 5 1M-2 5L0 4 2 5'),
  };
  const bracket = new Path2D('M-5 -5H-8V5H-5 M5 -5H8V5H5');
  const meter = new Path2D('M-7 -5.5H7V5.5H-7Z M-4 0A4 4 0 1 0 4 0A4 4 0 1 0 -4 0 M-7 -5.5L-3.4 -2M-7 5.5L-3.4 2M7 -5.5L3.4 -2M7 5.5L3.4 2');
  const shutter = new Path2D('M-6 -5H5V3H-6Z M-6 -2.5H5M-6 .2H4');
  const drive = { 单张拍摄: 'S', 低速连拍: 'CL', 高速连拍: 'CH', '高速连拍(延长)': 'CH⁺', 自拍: '◷' };
  const adl = { 关闭: 'OFF', 自动: 'A', '高+': 'H⁺', 高: 'H', 标准: 'N', 低: 'L' };
  const wb = { 自然光自动适应: 'NAT', 晴天: '☀', 阴天: '☁', 背阴: '☂', 白炽灯: '☼', 闪光灯: 'ϟ', 选择色温: 'K', 手动预设: 'PRE' };
  let sample;
  function brightness(c, media, waveform, y, video) {
    if (!sample) {
      const canvas = document.createElement('canvas');
      canvas.width = 132; canvas.height = 88;
      sample = canvas.getContext('2d', { willReadFrequently: true });
    }
    sample.clearRect(0, 0, 132, 88);
    const live = media.drawLive(sample, 0, 0, 132, 88);
    c.save(); c.translate(video ? 198 : 194, y); c.fillStyle = video ? '#000' : '#000b'; c.fillRect(0, 0, 66, 33);
    c.fillStyle = '#90909099';
    for (let i = 1; i < 4; i++) {
      if (waveform) c.fillRect(0, 8.25 * i, 66, .35);
      else c.fillRect(16.5 * i, 0, .35, 33);
    }
    if (live) {
      const pixels = sample.getImageData(0, 0, 132, 88).data, bins = new Uint16Array(66);
      c.fillStyle = '#ffffff45';
      for (let i = 0; i < pixels.length; i += 4) {
        if (!pixels[i + 3]) continue;
        const l = (.2126 * pixels[i] + .7152 * pixels[i + 1] + .0722 * pixels[i + 2]) / 256;
        if (waveform) c.fillRect(i / 4 % 132 / 2, 32 * (1 - l), .55, .55);
        else bins[Math.floor(l * 66)]++;
      }
      c.fillStyle = white;
      const peak = Math.max(1, ...bins);
      if (!waveform) bins.forEach((n, x) => c.fillRect(x, 33, 1.08, -32 * n / peak));
    }
    c.restore();
  }
  return function draw(c, s, ui) {
    const { media, menu } = ui, { video, evf, recording } = s;
    const m = menu.shooting(video), flags = menu.indicators(video, evf, s.display);
    const manual = s.detached || s.manual || m.af === 'MF', af = manual ? 'MF' : m.af;
    // The two extra EVF movie rows sit outside the frame (Z6III Camera Displays, Viewfinder).
    const center = evf ? 108 : 100, fit = evf ? .96 : 1, height = (video ? 168.75 : 200) * fit, top = center - height / 2;
    const remaining = '[' + media.remaining + ']';
    const iso = String(s.iso), area = /^\[(FX|DX)\]/.exec(m.quality)?.[1] || m.imageArea.split('(')[0];
    const mode = s.mode + (s.programShift ? '*' : '');
    const metered = (s.exposureMode || s.mode) === 'M';
    const compensation = (s.ev > 0 ? '+' : '') + (s.ev || 0).toFixed(1);
    const mag = s.liveZoom || 1;
    const crop = u => Math.max(0, Math.min(1 - 1 / mag, u - .5 / mag));
    const left = crop(s.fx / 719), upper = crop(s.fy / 482);
    c.lineJoin = 'round'; c.lineCap = 'round'; c.textBaseline = 'middle';
    function text(value, x, y, size, w, color = white, border = 1.65, icon = false) {
      c.font = (icon ? 'italic bold ' : evf ? 'normal ' : 'bold ') + size + 'px ' + (icon ? 'Georgia' : 'Arial, sans-serif');
      c.textAlign = 'center'; c.fillStyle = color;
      if (border) { c.lineWidth = border; c.strokeStyle = black; c.strokeText(value, x, y, w); }
      c.fillText(value, x, y, w);
    }
    function box(x, y, w, h, fill = black, edge, radius = .5) {
      c.beginPath(); c.roundRect(x - w / 2, y - h / 2, w, h, radius);
      if (fill) { c.fillStyle = fill; c.fill(); }
      if (edge) { c.lineWidth = .95; c.strokeStyle = edge; c.stroke(); }
    }
    function symbol(path, x, y, scale = 1, width = 1.18) {
      c.save(); c.translate(x, y); c.scale(scale, scale);
      c.strokeStyle = black; c.lineWidth = width + 1.48; c.stroke(path);
      c.strokeStyle = white; c.lineWidth = width; c.stroke(path); c.restore();
    }
    function dot(x, y, r, color) {
      c.beginPath(); c.arc(x, y, r, 0, 2 * Math.PI); c.fillStyle = color; c.fill();
    }
    function tag(value, x, y, w, h, inverse = false) {
      box(x, y, w + 1.4, h + 1.4);
      box(x, y, w, h, inverse ? white : black, white);
      text(value, x, y + .3, h * 1.03, w - 1.2, inverse ? black : white, 0);
    }
    function battery(x, y, scale) {
      c.save(); c.translate(x, y); c.scale(scale, scale);
      box(0, 0, 23.4, 11.4); box(-12, 0, 3.7, 6.6);
      box(0, 0, 21, 9, black, white); box(-12, 0, 2, 5, white);
      c.transform(1, 0, -.38, 1, 0, 0);
      for (let i = -2; i <= 2; i++) box(i * 3.5, 0, 2.65, 6.7, white, null, 0);
      c.restore();
    }
    function metering(x, y, scale) {
      if (m.metering === '矩阵测光') return symbol(meter, x, y, scale);
      if (m.metering === '中央重点测光') {
        dot(x, y, 5 * scale, white); dot(x, y, 4 * scale, black);
      }
      dot(x, y, 1.65 * scale, white);
      if (m.metering === '亮部重点测光') text('✱', x + 4 * scale, y - 4 * scale, 6 * scale, 7 * scale);
    }
    function exposure(x, y, step, vertical) {
      if (s.shutter === 'Bulb' || s.shutter === 'Time') return;
      const sign = m.reverseIndicators ? -1 : 1;
      const value = sign * Math.round((metered && s.held !== 'Exposure compensation' ? s.meterEV : s.ev) * 3);
      c.save(); c.translate(x, y);
      for (let i = -9; i <= 9; i++) {
        const t = i * step, len = i === 0 ? 7 : i % 3 ? 1.4 : 3;
        if (vertical) {
          box(0, -t, len + 1.1, 2.25); box(0, -t, len, 1.15, white);
        } else {
          box(t, 0, 1.94, len + 1.15); box(t, 0, 1.05, len, white);
        }
        if (i && i * value > 0 && Math.abs(i) <= Math.abs(value)) {
          if (vertical) box(-4.3, -t, 2.8, 1.9, white); else box(t, 3.9, 1.85, 2.6, white);
        }
      }
      for (const [v, t] of [['−', -11 * sign], ['0', 0], ['+', 11 * sign]])
        text(v, vertical ? (t === 0 ? 5 : 1.7) : step * t, vertical ? -step * t : (t === 0 ? -3.9 : 0), vertical ? 8.5 : 6.7, 6.8);
      c.restore();
    }
    function speed(x, y, k) {
      c.save(); c.translate(x, y); c.scale(k, k);
      if (m.shutterLocked) tag('L', -21, .6, 6.6, 8, true);
      const [a, b] = s.shutter.split('/');
      if (b) {
        text(a + '/', -12.5, -2.2, 11.4, 9); text(b, 5.6, .3, 15.5, 24);
      } else text(a, 0, 0, 15.5, 34);
      c.restore();
    }
    function aperture(x, y, k) {
      c.save(); c.translate(x, y); c.scale(k, k);
      if (m.apertureLocked) tag('L', -19, .6, 6.6, 8, true);
      const short = !s.detached && s.aperture.length === 1;
      text('F', short ? -5 : -10.5, 1.85, 11.75, 7.5);
      text(s.detached ? '– –' : s.aperture, 4.2, .2, 15.8, short ? 9 : 20); c.restore();
    }
    function sensitivity(x, y, k) {
      c.save(); c.translate(x, y); c.scale(k, k);
      text('ISO', 7, s.autoISO ? -3 : 0, 7.1, 11.6, white, 1.1);
      if (s.autoISO) text('AUTO', 7, 4.5, 6.9, 14, white, 1.1);
      text(iso, 16.6 + Math.min(17.8, iso.length * 3.4), .4, 15.6, Math.min(35.6, iso.length * 6.8));
      c.restore();
    }
    function iButton(x, y) {
      box(x, y, 26, 18.5, '#303030ed', '#767676', 1.2);
      box(x, y, 18, 13.6, '#e3e3e3', null, 2.3);
      text('i', x, y + .85, 15.1, 9.6, black, 0, true);
    }
    function detail() {
      const y = evf ? 6.3 : video ? 26.3 : 10.7;
      if (!video) {
        tag('VIEW', evf ? 35 : 10, evf ? y : 28.5, evf ? 11 : 15, evf ? 6.2 : 10.5);
        symbol(m.liveSettings === '显示设定效果' ? camera : viewing, evf ? 43 : 24, evf ? y : 28.5, evf ? .65 : 1.02);
        tag(drive[m.drive] || m.drive, evf ? 64 : 58, y, evf ? 9 : 14, evf ? 6 : 10.4);
        if (m.driveOption) text(parseInt(m.driveOption, 10) || m.driveOption, evf ? 74 : 72, y + 1.5, evf ? 6 : 8, evf ? 7 : 10);
      }
      const k = evf ? .68 : 1;
      text(af, evf ? video ? 121 : 88 : 92, y + .45, 15.3 * k, 21.6 * k);
      if (!manual) {
        const x = evf ? video ? 140 : 109 : 121;
        symbol(bracket, x, y, k, 1.7);
        const code = m.area === '3D跟踪' ? '3D' : m.area.includes('对象') ? 'TR' : m.area.startsWith('自动') ? 'A' :
          m.area.includes('(') ? (m.area.startsWith('宽') ? 'W' : 'D') + m.area.split('(')[1].slice(0, -1) : '';
        if (code) text(code, x, y + .3, k * 8.8, k * 9.8);
        else if (m.area === '微点AF') dot(x, y, k, white);
        else {
          box(x, y, 5 * k, 6.4 * k, black, white, 0);
          box(x, y, 2 * k, 2 * k, white, null, 0);
        }
        if (/宽区域|跟踪|自动区域/.test(m.area)) {
          if (m.subject === '自动') {
            symbol(subjects.人物, x + 13 * k, y + k, .8 * k);
            symbol(subjects.动物, x + 18 * k, y - 2.8 * k, .69 * k);
            text('A', x + 18.6 * k, y + 4 * k, 7.2 * k, 5 * k);
          } else if (subjects[m.subject]) symbol(subjects[m.subject], x + 16 * k, y, k);
        }
      }
      c.save(); c.translate(evf ? 159 : 196, y); c.scale(k, k);
      tag('WB', 7, -1.9, 12, 8.7);
      if (/^A[012]$/.test(m.wb)) {
        text('A', 18.5, 1, 15.5, 9.4); text(m.wb[1], 26, 3.2, 10, 5.6);
      } else if (m.wb === '选择色温' || m.wb === '手动预设') {
        text(m.wbLabel, 24, .8, 10, 20);
      } else text(wb[m.wb] || 'FL', 22.8, 1.4, 13, 17);
      if (m.wbFine) text('*', 32, -2.4, 9.2, 4.8);
      symbol(lighting, 44, .3, 1, 1.1); text('+', 49, -3.7, 8, 5);
      text(adl[m.adl], 59.7, .8, 14, 16.2);
      symbol(picture, 81, 0); text(m.pictureCode, 94.5, .8, 15.2, 11.5);
      c.restore();
      const yy = evf ? y : y + 18.6;
      tag(area, evf ? video ? 255 : 283 : 290, yy, evf ? 10 : 15, evf ? 6.6 : 10.8);
      if (video) {
        const x = evf ? 234 : 257;
        c.save(); c.translate(x, yy); c.scale(k, k);
        box(0, 0, 18, 13, black, null, 0);
        text(m.quality.split('；')[0].split('×')[1], 0, .4, 10.3, 16.6, white, 0);
        for (let i = -7; i <= 7; i += 2.8) { box(i, -5, 1.9, 1.2, white); box(i, 5, 1.9, 1.2, white); }
        text('P', 14.3, -4.4, 6.4, 8); tag(parseInt(m.rate, 10), 14.3, 2.1, 10, 7.3, true);
        c.restore();
        const [format, bits] = m.format.split(/ (?=[0-9]+位)/), xx = evf ? 277 : 280, ty = evf ? 4.1 : yy + 13.4;
        const width = format.startsWith('ProRes') ? 37 : 20;
        text(format, xx, ty, 8.3 * k, width * k);
        if (bits) tag(parseInt(bits, 10) + '-bit', xx, ty + 7 * k, 18 * k, 6 * k, true);
      } else {
        const long = m.quality.length > 5;
        const x = evf ? long ? 243 : 250 : long ? 232 : 247;
        text(m.quality, x, yy + .4, 14.5 * k, (long ? evf ? 44 : 52 : 28) * k, white, 1.6);
        if (m.quality !== 'RAW') {
          const sx = x + (long ? evf ? 31 : 35 : 22) * k;
          box(sx - k, yy + k, 12 * k, 8.5 * k, black, white); tag(m.size, sx + k, yy - k, 11 * k, 8 * k);
        }
      }
      const sy = evf ? 197 : 112;
      if (!video) {
        const x = evf ? 36 : 8;
        symbol(shutter, x, sy, k);
        text(m.silent ? 'S' : ({ 自动: 'A', 机械快门: 'M', 电子前帘快门: 'E', 电子快门: 'E' })[m.shutterType], x + 5 * k, sy + 4 * k, 9 * k, 6 * k);
      }
      if (m.vr !== '关闭') symbol(vr, evf ? video ? 62 : 49 : 9, evf ? video ? 197 : 198 : video ? 118 : 132, k);
    }
    function touchControls() {
      iButton(285, video ? 146 : 152);
      if (manual) return;
      const y = video ? 138 : 152, x = s.touchMode === 'shutter' ? 18 : 10;
      box(18, y, 32, 18.5, '#303030ed', '#767676', 1.25);
      if (s.touchMode === 'shutter') box(x, y + 1, 11, 10, '#191919', '#ccc');
      else symbol(bracket, x, y - 3.2, .61, 1.5);
      c.save(); c.translate(x, y + 3); c.fillStyle = '#eee'; c.fill(finger); c.restore();
      if (s.touchMode === 'shutter') { box(x, y - 5.3, 4, 1.1, white); dot(x, y - 6.7, .7, white); }
      else text(({ AF: 'AF', move: '+', off: 'OFF' })[s.touchMode], 24.5, y + .5, 8.9, 14, '#eee', 0);
    }
    function basic() {
      if (!evf) text(mode, 12.5, video ? 27 : 11.5, 16.1, mode.length === 1 ? 10 : 21);
      if (s.ev || s.held === 'Exposure compensation')
        symbol(compensationIcon, evf ? 185 : video ? 193 : 174, evf ? 210.5 : 193, evf ? .66 : 1);
      if (video) {
        const y = evf ? 19 : 8.6, pad = n => String(n).padStart(2, '0'), k = evf ? .66 : 1;
        if (recording) {
          dot(evf ? 73 : 7.5, y - .4, 4.65 * k, '#ef4546'); text('REC', evf ? 82 : 23, y, 11.5 * k, 18 * k);
        }
        text(pad(Math.floor(s.seconds / 60)) + 'm' + pad(s.seconds % 60) + 's', 151, y, 11 * k, 34 * k);
        const slot = evf ? 198 : 244;
        text('C/X', slot, y, 9.2 * k, 11 * k);
        for (const sign of [-1, 1]) box(slot, y + sign * 5 * k, 10 * k, k, white);
        text('[ – h – – m ]', slot + 29 * k, y, 11 * k, 42 * k);
        // No microphone is requested. Leave the level bars unlit.
        c.save(); c.translate(evf ? 124 : 8, evf ? 197 : 192); c.scale(k, k);
        symbol(mic, 0, 0); text('OFF', 8.5, 0, 7.1, 9);
        for (const [i, ch] of ['L', 'R'].entries()) {
          text(ch, 18.5, -2.5 + i * 5, 5.7, 4);
          for (let j = 0; j < 14; j++) box(22 + 3.2 * j, -2.5 + i * 5, 2, 3.6, '#646464', null, 0);
        }
        c.restore();
      }
      if (evf) {
        metering(17, 210.5, .62); text(mode, 51, 211, 10.4, 17);
        speed(84, 211, .67); aperture(117, 211, .67);
        if (!video && (metered || s.ev)) exposure(156, 211.1, 1.8, false);
        sensitivity(191, 210.5, .66); battery(281, 210.5, .62);
        if (!video) text(remaining, 241, 211, 10.5, 32);
      } else if (video) {
        metering(10, 160, .97); speed(105, 190, .98); aperture(160, 190, 1.03);
        sensitivity(204, 190, .97); battery(286, 192, .99);
      } else {
        metering(10, 190, 1.01); speed(84, 190, 1.04); aperture(140, 190, 1.04);
        if (metered || s.ev) exposure(290, 100, 3.25, true);
        box(212, 188.5, 55, 18.5, '#161616d9', '#797979', 1.4);
        sensitivity(186, 189, 1); text(remaining, 267, 189.5, 15.1, 41); battery(286, 171, 1);
      }
    }
    function info() {
      box(150, 100, 300, 200); box(150, 65, 300, 104, '#191919');
      battery(273, 7, .96); symbol(camera, 20, 7, 1.38);
      tag(mode, 44, 37, 31, 26, true); speed(112, 38, 2.32); aperture(232, 38, 2.32);
      box(127, 52, 104, 1.4, white); box(230, 52, 77, 1.4, white);
      c.save(); c.translate(158, 68); c.scale(2.1, 2.1); exposure(0, 0, 2.25, false); c.restore();
      tag('±', 39, 68, 14, 12, true); text(compensation, 62, 69, 15.7, 25);
      box(135, 94, 115, 26, '#171717', '#989898', 1.5); sensitivity(82, 94, 1.85);
      text(remaining, 235, 94, 25, 69); metering(46, 95, 1.4);
      c.save(); c.translate(0, 1); c.scale(300 / 1024, 200 / 682); menu.drawInfoTiles(c); c.restore();
      iButton(253, 190); text('设定', 281, 191, 11.8, 28);
    }
    function guides() {
      const tint = '#ffffffb8';
      if (flags.grid) {
        if (m.grid.includes(':')) {
          const [a, b] = m.grid.split(':').map(Number), w = Math.min(299, (height - 1) * a / b);
          box(150, center, w, w * b / a, null, tint, 0);
        } else {
          const n = parseInt(m.grid, 10);
          for (let i = 1; i < n; i++) {
            box(300 * i / n, center, .48, height, tint);
            box(150, top + height * i / n, 300, .48, tint);
          }
        }
      }
      if (flags.center) { box(150, center, 12, .7, tint); box(150, center, .7, 12, tint); }
      if (flags.circle && m.metering === '中央重点测光' && m.centerArea !== '全画面平均') {
        c.beginPath(); c.arc(150, center, m.centerArea === '小' ? 33 : 50, 0, 2 * Math.PI);
        c.strokeStyle = tint; c.lineWidth = .65; c.stroke();
      }
      if (flags.level) {
        if (m.levelType === 'Type B') {
          for (const [x, y, w, h] of [[150, center + 68, 66, 6], [267, center, 6, 66]]) {
            box(x, y, w, h, '#191919ec', '#555');
            box(x, y, w === 66 ? 66 : .7, h === 66 ? 66 : .7, green);
            box(x, y, w === 66 ? 1 : w, h === 66 ? 1 : h, green);
          }
        } else for (const dx of [-1, 1]) {
          box(150 + dx * 87, center, 126, .85, green); box(150 + dx * 12, center, 10, .85, green);
          box(150, center + dx * 34, .58, 17, tint);
        }
      }
      if (flags.histogram) brightness(c, media, m.brightnessType === '波形显示图', center + 6, video);
    }
    function focus() {
      const area = m.area, focused = s.focus || s.touchFocus;
      const ink = manual || area === '3D跟踪' ? white : focused && af !== 'AF-C' ? green : red;
      let w = 10.5, h = 10.5;
      if (!manual && area === '微点AF') w = h = 5.8;
      if (!manual && area.startsWith('宽')) {
        [w, h] = area.endsWith('(S)') ? [36, 23] : area.endsWith('(L)') ? [71, 46] : [86, 35];
      }
      if (!manual && area === '自动区域AF' && !focused) {
        for (const k of [-1, 1]) for (const j of [-1, 1]) {
          box(150 + 126 * k, center + j * height * .37, 17, .8, white);
          box(150 + 134 * k, center + j * (height * .37 - 7), .8, 14, white);
        }
        return;
      }
      const x = Math.max(w / 2 + 1, Math.min(299 - w / 2, 300 * (s.fx / 719 - left) * mag));
      const y = top + Math.max(h / 2 + 1, Math.min(height - 1 - h / 2, height * (s.fy / 482 - upper) * mag));
      if (!manual && area.startsWith('动态')) {
        const size = area.endsWith('(L)') ? 24 : area.endsWith('(M)') ? 18 : 12;
        for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) {
          if ((dx || dy) && x + dx > 1 && x + dx < 299 && y + dy > top + 1 && y + dy < top + height - 1)
            dot(x + dx, y + dy, .8, ink);
        }
      }
      box(x, y, w, h, null, ink, 0);
      // The dot identifies the sensor's central point, even when live view is magnified.
      if (Math.abs(s.fx - 359.5) < 1 && Math.abs(s.fy - 241) < 1 && !/跟踪|自动区域/.test(area)) dot(x, y, .79, ink);
    }
    if (!menu.grid && flags.info) return info();
    box(150, center, 300, height, '#111315', null, 0);
    c.save();
    c.beginPath(); c.rect(0, top, 300, height); c.clip();
    c.translate(0, top); c.scale(1, fit);
    media.drawLive(c, -300 * left * mag, -upper * height * mag / fit, 300 * mag, height * mag / fit);
    c.restore();
    if (menu.grid || s.infoHidden) return;
    if (mag > 1) {
      box(244, center + 50, 55, 37, '#131313b5', white);
      box(244 + 55 * (left + .5 / mag - .5), center + 50 + 37 * (upper + .5 / mag - .5), 54 / mag, 36 / mag, null, '#ffcc24');
      text('×' + mag, 245, center + 76, 11, 35);
    }
    guides();
    if (video && recording && m.redFrame) {
      c.save(); c.lineJoin = 'miter'; c.strokeStyle = '#ed3036a8'; c.lineWidth = 6.4;
      c.strokeRect(3.2, top + 3.2, 293.6, height - 6.4); c.restore();
    }
    focus();
    if (flags.detail) detail();
    if (flags.basic) basic();
    if (!evf && flags.touch && m.touch === '启用') touchControls();
    if (s.adjustment && !['AF-ON', 'Record'].includes(s.held)) {
      const y = center + 58, w = Math.min(226, 34 + s.adjustment.length * 10.3);
      box(150, y, w, 20, '#0a0a0ae8', '#858585', 1.4);
      text(s.adjustment, 150, y + .4, 12, w - 12, '#ffdd41', 0);
    }
  };
}
