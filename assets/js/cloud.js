// Z6III 点云：用 WebGL 直接画，不依赖别的库。相机的点来自 Z6III 模型，芯片、存储卡和菜单在这里现算。
// 每个形状的点数相同，按空间位置排好再一一对应，换形状时附近的点飞到附近的位置。

const VIEW = 1100;
/** 点的种类：0 机身表面，1 红色，2 镜片，3 线条，4 黄色，5 暗面。 */
const BODY = 0, LINE = 3, KEY = 4, DIM = 5;

const VERTEX = `
attribute vec3 posA, posB, norA, norB;
attribute float kindA, kindB, seed;
uniform mat3 turnA, turnB;
uniform vec3 midA, midB;
uniform vec2 size, origin;
uniform float scale, zoomA, zoomB, blend, gather, grain;
uniform mediump float solid;
varying vec4 colour;

vec4 paint(vec3 n, float kind) {
  float rim = pow(clamp(1. - abs(n.z), 0., 1.), 1.76);
  float light = .17 + .55 * smoothstep(-.52, .97, dot(n, normalize(vec3(-.45, .8, .4))));
  vec3 tint = mix(vec3(.62, .62, .59), vec3(1., 1., .97), clamp(light + rim, 0., 1.));
  float energy = (.95 + .55 * seed) * (light + rim * .8);
  if (kind > 4.5) energy *= .5;
  else if (kind > 3.5) { tint = vec3(1., .88, 0.); energy = 1.; }
  else if (kind > 2.5) energy = .5 + .34 * seed + .3 * rim;
  else if (kind > 1.5) { tint = vec3(.42, .83, .89); energy = .3 + .9 * light; }
  else if (kind > .5) { tint = vec3(1., .1, .13); energy = 1.; }
  return vec4(tint, clamp(energy, 0., 1.));
}

void main() {
  // 每个点出发的早晚不同，合起来像一阵风吹过去。
  float late = .55 * (.6 * seed + .4 * clamp(posA.x / 220. + .5, 0., 1.));
  float k = clamp((blend - late) / .45, 0., 1.);
  k = k * k * (3. - 2. * k);
  vec3 p = mix(turnA * (posA - midA) * zoomA, turnB * (posB - midB) * zoomB, k);
  float air = sin(3.14159 * k);
  float a = seed * 43.7, b = p.y * .021 + seed * 5.;
  p += air * vec3(26. * sin(a + b), 30. * cos(a * 1.7 + p.x * .017), 60. * sin(a * 2.3));
  // 载入时从四周聚拢。
  float g = clamp(gather * 1.6 - .6 * seed, 0., 1.);
  g = 1. - pow(1. - g, 3.);
  p += (1. - g) * (p * .5 + 130. * vec3(sin(a * 3.1), cos(a * 1.9), sin(a)));
  float w = 1. - p.z / ${VIEW}.;
  bool still = air < .02 && g > .985;
  vec4 c = mix(paint(turnA * norA, kindA), paint(turnB * norB, kindB), k);
  colour = vec4(c.rgb, c.a * g);
  // 先用大一些的点铺一层深度，挡住背面；飞行中的点不参与。
  float depth = -p.z / 420. + (solid > .5 ? .012 : 0.);
  gl_Position = vec4((origin + p.xy * scale / w) / size * 2. * w, depth * w, w);
  gl_PointSize = solid > .5 ? (still ? max(2., 5.2 * scale) : 0.) : max(1.3, grain * (.72 + .5 * seed) / w);
  if (solid > .5 && !still) gl_Position = vec4(2., 2., 2., 1.);
}`;

const FRAGMENT = `
precision mediump float;
uniform mediump float solid;
varying vec4 colour;
void main() {
  float r = length(gl_PointCoord - .5);
  if (r > .5) discard;
  gl_FragColor = solid > .5 ? vec4(0.) : vec4(colour.rgb, colour.a * (1. - smoothstep(.24, .5, r)));
}`;

/** 固定的随机数，每次打开都一样。 */
const dice = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// ── 现算的形状 ──

class Shape {
  constructor(count) { this.count = count; this.rand = dice(6363); this.parts = []; }
  /** 登记一块：weight 是它该分到多少点，at() 每次给出一个点 [x, y, z, nx, ny, nz]。 */
  add(weight, kind, at) { this.parts.push({ weight, kind, at }); return this; }
  line(a, b, kind = LINE, thick = 0.5, density = 7) {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    return this.add(long * density, kind, () => {
      const t = this.rand();
      const j = () => (this.rand() - 0.5) * thick;
      return [a[0] + (b[0] - a[0]) * t + j(), a[1] + (b[1] - a[1]) * t + j(), a[2] + (b[2] - a[2]) * t + j(), 0, 0, 1];
    });
  }
  /** 正对 z 方向的一块面。 */
  rect(x, y, w, h, z, kind = BODY, density = 1, side = 1) {
    return this.add(Math.abs(w * h) * density, kind, () => [x + w * this.rand(), y + h * this.rand(), z, 0, 0, side]);
  }
  /** 沿轮廓拉出厚度：侧面、两圈棱线。 */
  prism(path, back, front, { side = 1, edge = 9, kind = BODY } = {}) {
    path.forEach((a, i) => {
      const b = path[(i + 1) % path.length];
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const n = [(b[1] - a[1]) / long, (a[0] - b[0]) / long];
      this.add(long * (front - back) * side, kind, () => {
        const t = this.rand();
        return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, back + (front - back) * this.rand(), n[0], n[1], 0];
      });
      for (const z of [back, front]) this.line([a[0], a[1], z], [b[0], b[1], z], LINE, 0.5, edge);
    });
    return this;
  }
  /** 轮廓里面的一块面。 */
  fill(path, z, kind, density, side = 1) {
    const xs = path.map((p) => p[0]), ys = path.map((p) => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const inside = (x, y) => path.reduce((odd, [ax, ay], i) => {
      const [bx, by] = path[(i + 1) % path.length];
      return (ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !odd : odd;
    }, false);
    return this.add((x1 - x0) * (y1 - y0) * density, kind, () => {
      let x, y;
      do { x = x0 + (x1 - x0) * this.rand(); y = y0 + (y1 - y0) * this.rand(); } while (!inside(x, y));
      return [x, y, z, 0, 0, side];
    });
  }
  /** 文字：先写在画布上，再从笔画里取点。x、y 是左边和基线，size 是字高。 */
  text(words, x, y, z, size, kind = LINE, { weight = 700, align = 'left', density = 5 } = {}) {
    const box = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const font = `${weight} 72px system-ui, "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif`;
    box.font = font;
    const wide = Math.ceil(box.measureText(words).width);
    box.canvas.width = wide + 8;
    box.canvas.height = 110;
    box.font = font;
    box.fillText(words, 4, 80);
    const { data, width } = box.getImageData(0, 0, box.canvas.width, 110);
    const ink = [];
    for (let i = 3; i < data.length; i += 4) if (data[i] > 130) ink.push((i - 3) / 4);
    if (!ink.length) return this;
    const s = size / 72;
    const left = align === 'center' ? x - (wide * s) / 2 : x;
    return this.add(ink.length * s * s * density, kind, () => {
      const at = ink[Math.floor(this.rand() * ink.length)];
      return [left + ((at % width) - 4 + this.rand()) * s, y - (Math.floor(at / width) - 80 + this.rand()) * s, z, 0, 0, 1];
    });
  }
  /** 按各块的份额把点分完。 */
  build() {
    const total = this.parts.reduce((sum, part) => sum + part.weight, 0);
    const points = new Float32Array(this.count * 7);
    let done = 0, share = 0;
    for (const part of this.parts) {
      share += part.weight;
      const until = Math.round((share / total) * this.count);
      for (; done < until; done++) points.set([...part.at(), part.kind], done * 7);
    }
    return points;
  }
}

const rounded = (w, h, r) => {
  const path = [];
  for (const [sx, sy, from] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) {
    for (let i = 0; i <= 5; i++) {
      const a = ((from + i / 5) * Math.PI) / 2;
      path.push([sx * (w / 2 - r) + r * Math.cos(a), sy * (h / 2 - r) + r * Math.sin(a)]);
    }
  }
  return path;
};

/** 写进相机的启动器：一枚芯片，引脚连着走线。 */
function chip(count) {
  const s = new Shape(count);
  const body = rounded(104, 104, 4);
  s.prism(body, -7, 7, { side: 1.1 }).fill(body, 7, BODY, 0.42).fill(body, -7, DIM, 0.16, -1);
  const lid = rounded(82, 82, 3);
  lid.forEach((a, i) => { const b = lid[(i + 1) % lid.length]; s.line([...a, 7.2], [...b, 7.2], LINE, 0.4, 6); });
  s.add(150, KEY, () => { const a = s.rand() * 7, r = 3.2 * Math.sqrt(s.rand()); return [-33 + r * Math.cos(a), 33 + r * Math.sin(a), 7.3, 0, 0, 1]; });
  s.text('Loader', 0, -7, 7.4, 23, KEY, { align: 'center', density: 9, weight: 800 });
  for (let side = 0; side < 4; side++) {
    const [c, n] = [[1, 0], [0, 1], [-1, 0], [0, -1]][side];
    const spin = (x, y, z) => [x * c - y * n, x * n + y * c, z];
    for (let i = 0; i < 13; i++) {
      const y = (i - 6) * 7.4;
      s.line(spin(52, y, 1), spin(60, y, 1), LINE, 1.8, 13).line(spin(60, y, 1), spin(64, y, -8), LINE, 1.8, 13);
      if (i % 2) continue;
      // 走线：先直着出去，再斜着散开。
      const end = 76 + ((i * 7) % 5) * 5;
      const far = y * 1.35;
      s.line(spin(64, y, -8), spin(end, far, -8), BODY, 0.7, 5).line(spin(end, far, -8), spin(end + 14, far, -8), BODY, 0.7, 5);
      s.add(46, i % 4 ? LINE : KEY, () => { const a = s.rand() * 6.3; return [...spin(end + 16 + 1.8 * Math.cos(a), far + 1.8 * Math.sin(a), -8), 0, 0, 1]; });
    }
  }
  return s.build();
}

/** 存储卡：正面写着 FENESTRA，下面四块是装进去的功能。 */
function card(count) {
  const s = new Shape(count);
  const path = [[50, -66], [50, 66], [-26, 66], [-50, 42], [-50, 8], [-46.5, 5], [-46.5, -8], [-50, -11], [-50, -66]];
  s.prism(path, -5, 5, { side: 1.3 }).fill(path, 5, BODY, 0.4).fill(path, -5, DIM, 0.16, -1);
  const label = [[43, -59], [43, 34], [-43, 34], [-43, -59]];
  label.forEach((a, i) => { const b = label[(i + 1) % 4]; s.line([...a, 5.2], [...b, 5.2], LINE, 0.4, 5); });
  for (let i = 0; i < 8; i++) s.rect(-19 + i * 8, 46, 4.6, 14, 5.2, LINE, 1.6);
  s.text('FENESTRA', 0, 13, 5.4, 15.4, LINE, { align: 'center', density: 11, weight: 800 });
  s.line([-36, 4, 5.3], [36, 4, 5.3], LINE, 0.4, 5);
  for (let i = 0; i < 4; i++) {
    const x = i % 2 ? 2.5 : -36.5, y = i < 2 ? -23 : -51;
    s.rect(x, y, 34, 22, 7.5, KEY, i === 3 ? 0.5 : 1.7);
    s.line([x, y, 7.5], [x + 34, y, 7.5], KEY).line([x + 34, y, 7.5], [x + 34, y + 22, 7.5], KEY).line([x + 34, y + 22, 7.5], [x, y + 22, 7.5], KEY).line([x, y + 22, 7.5], [x, y, 7.5], KEY);
  }
  return s.build();
}

/** 相机屏幕上的「我的菜单」，最下面多出一行。 */
function menu(count) {
  const s = new Shape(count);
  const body = rounded(196, 138, 7);
  s.prism(body, -7, 3, { side: 0.7 }).fill(body, -7, DIM, 0.12, -1);
  const glass = rounded(180, 122, 3);
  glass.forEach((a, i) => { const b = glass[(i + 1) % glass.length]; s.line([...a, 3.2], [...b, 3.2], LINE, 0.4, 5); });
  s.fill(body, 2.9, DIM, 0.12);
  s.text('设定菜单', -62, 41, 3.4, 14, LINE, { density: 20 });
  s.line([-68, 34, 3.4], [84, 34, 3.4], LINE, 0.4, 5).line([-70, 56, 3.4], [-70, -56, 3.4], BODY, 0.4, 5);
  for (let i = 0; i < 6; i++) {
    const y = 44 - i * 17.6;
    if (i === 4) s.rect(-85, y - 5, 10, 10, 3.4, KEY, 3);
    else s.add(110, BODY, () => { const a = s.rand() * 6.3; return [-80 + 4 * Math.cos(a), y + 4 * Math.sin(a), 3.4, 0, 0, 1]; });
  }
  ['格式化存储卡', '语言', '时区和日期', '显示屏亮度'].forEach((row, i) => {
    s.text(row, -57, 1.5 - i * 17, 3.4, 12, LINE, { density: 20, weight: 600 });
    s.line([-62, -5 - i * 17, 3.4], [84, -5 - i * 17, 3.4], BODY, 0.3, 2);
  });
  // 新的一行在最上面：黄字，外面一圈黄框。
  s.text('扩展功能', -57, 18.5, 3.5, 12.5, KEY, { density: 20, weight: 800 });
  const [x0, x1, y0, y1] = [-63, 84, 14.6, 31.1];
  s.rect(x0, y0, x1 - x0, y1 - y0, 3.3, KEY, 0.25);
  s.line([x0, y0, 3.4], [x1, y0, 3.4], KEY, 0.6, 9).line([x1, y0, 3.4], [x1, y1, 3.4], KEY, 0.6, 9).line([x1, y1, 3.4], [x0, y1, 3.4], KEY, 0.6, 9).line([x0, y1, 3.4], [x0, y0, 3.4], KEY, 0.6, 9);
  return s.build();
}

/** 相机：从文件里读。每个点 10 字节：坐标、法线、种类。 */
async function camera(url, count) {
  const reply = await fetch(url, { headers: { Range: `bytes=0-${count * 10 - 1}` } });
  if (!reply.ok) throw new Error(`点云没有读到：${reply.status}`);
  const data = new DataView(await reply.arrayBuffer());
  const got = Math.min(count, Math.floor(data.byteLength / 10));
  const points = new Float32Array(got * 7);
  for (let i = 0; i < got; i++) {
    for (let j = 0; j < 3; j++) {
      points[i * 7 + j] = data.getInt16(i * 10 + j * 2, true) / 128;
      points[i * 7 + 3 + j] = data.getInt8(i * 10 + 6 + j) / 127;
    }
    points[i * 7 + 6] = data.getUint8(i * 10 + 9);
  }
  return points;
}

/** 把点按空间位置排队（先分格，再按格子走之字形），两个形状里排在同一位的点就在差不多的地方。 */
function inOrder(points, { mid, yaw, pitch, zoom }) {
  const count = points.length / 7;
  const m = turn(yaw, pitch);
  const keys = new Float64Array(count);
  for (let i = 0; i < count; i++) {
    const p = [0, 1, 2].map((j) => points[i * 7 + j] - mid[j]);
    const at = [0, 1, 2].map((j) => Math.max(0, Math.min(63, Math.round(32 + ((m[j] * p[0] + m[j + 3] * p[1] + m[j + 6] * p[2]) * zoom) / 4))));
    let code = 0;
    for (let bit = 5; bit >= 0; bit--) for (const v of at) code = code * 2 + ((v >> bit) & 1);
    keys[i] = code * 131072 + i;
  }
  return keys.sort().map((key) => key % 131072);
}

/** 先绕竖轴转，再俯仰。按列存放。 */
function turn(yaw, pitch) {
  const [c, s, d, e] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
  return [c, e * s, -d * s, 0, d, e, s, -e * c, d * c];
}

const REST = [
  { mid: [-14, 1, 46], yaw: 0.705, pitch: 0.3, zoom: 1 },
  { mid: [0, 0, 0], yaw: -0.5, pitch: 0.62, zoom: 0.98 },
  { mid: [0, 0, 0], yaw: 0.5, pitch: 0.14, zoom: 1.12 },
  { mid: [0, 0, 0], yaw: -0.38, pitch: 0.1, zoom: 0.98 },
  { mid: [-15, 3, 0], yaw: 3.5, pitch: 0.3, zoom: 1.14 },
];

/**
 * 在画布上开始画。frame() 每帧给出 { at, x, y, scale }：
 * at 是走到第几个形状（可以是小数），x、y 是物体中心离画面中心多远，scale 是一个单位等于多少像素。
 */
export async function createCloud(canvas, { url, frame, shapes = REST.length }) {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('这台设备不支持 WebGL');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const small = Math.min(innerWidth, innerHeight) < 600;
  const z6 = await camera(url, small ? 32000 : 80000);
  const count = z6.length / 7;

  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) || '着色器没有编译成功');
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('着色器没有连接成功');
  gl.useProgram(program);
  const slot = Object.fromEntries(['posA', 'posB', 'norA', 'norB', 'kindA', 'kindB', 'seed'].map((n) => [n, gl.getAttribLocation(program, n)]));
  const knob = Object.fromEntries(['turnA', 'turnB', 'midA', 'midB', 'size', 'origin', 'scale', 'zoomA', 'zoomB', 'blend', 'gather', 'solid', 'grain'].map((n) => [n, gl.getUniformLocation(program, n)]));

  // 同一个打乱的次序用在所有形状上，这样只画前一半也是均匀的。
  const rand = dice(4242);
  const mixed = Uint32Array.from({ length: count }, (_, i) => i);
  for (let i = count - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [mixed[i], mixed[j]] = [mixed[j], mixed[i]]; }
  const store = (points, rest) => {
    const order = inOrder(points, rest);
    const out = new Float32Array(points.length);
    for (let i = 0; i < count; i++) { const from = order[mixed[i]] * 7; out.set(points.subarray(from, from + 7), i * 7); }
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, out, gl.STATIC_DRAW);
    return buffer;
  };
  const buffers = [store(z6, REST[0])];
  /** 用到时才算。相机转到背面还是同一批点，只是排队的次序不同。 */
  const make = [null, chip, card, menu, () => z6];
  const shape = (i) => (buffers[i] ??= store(make[i](count), REST[i]));
  const later = window.requestIdleCallback ?? ((run) => setTimeout(run, 60));
  const prepare = (i) => { if (i < shapes) later(() => { if (!gl.isContextLost()) { shape(i); prepare(i + 1); } }); };

  const seeds = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, seeds);
  gl.bufferData(gl.ARRAY_BUFFER, Float32Array.from({ length: count }, rand), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(slot.seed);
  gl.vertexAttribPointer(slot.seed, 1, gl.FLOAT, false, 0, 0);
  const attach = (buffer, end) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    for (const [name, size, at] of [['pos', 3, 0], ['nor', 3, 12], ['kind', 1, 24]]) {
      gl.enableVertexAttribArray(slot[name + end]);
      gl.vertexAttribPointer(slot[name + end], size, gl.FLOAT, false, 28, at);
    }
  };
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);

  // 按住拖动可以转，松手后慢慢转回来。
  let drag = [0, 0], pull = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    pull = [e.clientX, e.clientY, ...drag];
    canvas.setPointerCapture(e.pointerId);
    wake();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (pull) drag = [pull[2] + (e.clientX - pull[0]) * 0.008, Math.max(-0.9, Math.min(1.1, pull[3] + (e.clientY - pull[1]) * 0.005))];
  });
  for (const end of ['pointerup', 'pointercancel']) canvas.addEventListener(end, () => { pull = null; });

  let running = false, last = 0, clock = 0, born = 0, amount = 1, slow = 0, sharp = 2;
  const paint = (now) => {
    if (!running) return;
    const past = last ? Math.min(100, now - last) : 16;
    last = now;
    // 画不过来就先降清晰度，再减点数。
    slow = past > 30 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 24) { slow = 0; if (sharp > 1) sharp = 1; else amount = Math.max(0.35, amount * 0.7); }
    if (!calm.matches) clock += past;
    born ||= now;
    if (!pull) drag = drag.map((v) => v * Math.exp(-past / 900));

    const ratio = Math.min(devicePixelRatio || 1, sharp);
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    const [pw, ph] = [Math.round(w * ratio), Math.round(h * ratio)];
    if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; gl.viewport(0, 0, pw, ph); }
    const { at, x, y, scale } = frame(past);
    const from = Math.min(shapes - 1, Math.floor(at));
    const to = Math.min(shapes - 1, from + 1);
    attach(shape(from), 'A');
    attach(shape(to), 'B');
    const sway = calm.matches ? 0 : 0.16 * Math.sin(clock * 0.00042);
    for (const [i, end] of [[from, 'A'], [to, 'B']]) {
      const rest = REST[i];
      gl.uniformMatrix3fv(knob[`turn${end}`], false, turn(rest.yaw + sway + drag[0], rest.pitch + sway * 0.18 + drag[1]));
      gl.uniform3fv(knob[`mid${end}`], rest.mid);
      gl.uniform1f(knob[`zoom${end}`], rest.zoom);
    }
    gl.uniform1f(knob.blend, at - from);
    gl.uniform1f(knob.gather, calm.matches ? 1 : Math.min(1, (now - born) / 1700));
    gl.uniform2f(knob.size, w, h);
    gl.uniform2f(knob.origin, x, y);
    gl.uniform1f(knob.scale, scale);
    gl.uniform1f(knob.grain, ratio * Math.max(1.3, 0.76 * scale));
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const points = Math.floor(count * amount);
    gl.colorMask(false, false, false, false);
    gl.uniform1f(knob.solid, 1);
    gl.drawArrays(gl.POINTS, 0, points);
    gl.colorMask(true, true, true, true);
    gl.depthMask(false);
    gl.uniform1f(knob.solid, 0);
    gl.drawArrays(gl.POINTS, 0, points);
    requestAnimationFrame(paint);
  };
  const wake = () => { if (!running) { running = true; last = 0; requestAnimationFrame(paint); } };
  new IntersectionObserver(([entry]) => { if (entry.isIntersecting) wake(); else running = false; }).observe(canvas);
  prepare(1);
  return { lost: new Promise((resolve) => canvas.addEventListener('webglcontextlost', resolve, { once: true })) };
}
