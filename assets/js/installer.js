// 安装器页：横向胶囊选项卡按需加载、存储卡检测、差异对比与分步写入。
const tabMountListeners = [];

document.querySelectorAll('[data-tab-group]').forEach((group) => {
  const tabs = Array.from(group.querySelectorAll('[data-tab]'));
  const panels = Array.from(group.querySelectorAll('[data-tab-panel]'));
  let current = null;

  function loadPanel(id) {
    const panel = panels.find((p) => p.dataset.tabPanel === id);
    if (!panel || panel.dataset.loaded === 'true') return panel;
    const tpl = group.querySelector(`template[data-tab-template="${id}"]`);
    if (tpl) {
      panel.appendChild(tpl.content.cloneNode(true));
      panel.dataset.loaded = 'true';
      for (const fn of tabMountListeners) fn(id, panel);
    }
    return panel;
  }

  function select(id) {
    current = id === current ? null : id;
    tabs.forEach((tab) => {
      tab.setAttribute('aria-selected', String(tab.dataset.tab === current));
    });
    panels.forEach((panel) => {
      panel.hidden = panel.dataset.tabPanel !== current;
    });
    if (current) loadPanel(current);
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => select(tab.dataset.tab));
    tab.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      event.preventDefault();
      const delta = event.key === 'ArrowRight' ? 1 : -1;
      const next = tabs[(index + delta + tabs.length) % tabs.length];
      next.focus();
      if (current !== next.dataset.tab) select(next.dataset.tab);
    });
  });
});

// ---------------------------------------------------------------------------
// 已知发行版哈希前缀（前 16 位 hex）、目标文件 SHA-256 与插件中文名映射
// ---------------------------------------------------------------------------
const Z63RT_TARGET_SHA = {
  boot: '6432029ebcdd63761460839ccf9eb89870b6c39f82aa16e7660af0fbae11ba21',
  port: 'a3774d19354532e56f2a31473c812e4e8214754619b78ec2e0adf95d4ee95deb',
  font: 'd9409188e49cd7de4886ef0acb1759d96d13b58f72e3f276140ac89feda12a4a',
  plugins: {
    'shutter_sound.zmod': 'd37e49e9bd5b2a10ac71f51340158ab901e1c110ef194b752909aa18521e422d',
    'grid_unlock.zmod': 'b27af90401e8bcc7b837a072ecc28f089e538ec38d43bdddedcbf3b4423f73b5',
    'lang_switch.zmod': '6396a5579cc1dec6356b2400e502167163dc767c906cf4c686db5c35d4e05fe0',
    'video_orient.zmod': '214fa9e3e7496d7cfc61ad045d126e72ab15a33c1e923995cd5aee808076358a',
    'qr_scan.zmod': '73b348bed8e4b843dc2211c1400bb2f403a3b81aa827460c153c193ae922e4fa',
  },
};

const KNOWN_Z63RT_BOOT = {
  '6432029ebcdd6376': 'v0.1.5',
  '7c3639dcbfcddfbd': 'v0.1.2 ~ v0.1.4',
  '3cb8823a8f67e6a0': 'v0.1.1',
  '1e7a9ac8de99aaf7': 'v0.1.0',
};

const KNOWN_Z63RT_PORT = {
  'a3774d19354532e5': 'v0.1.5',
  'f5094bf6ca90c575': 'v0.1.4',
  '570084294e09723e': 'v0.1.3',
  '9c1cb5a28182ccef': 'v0.1.1 ~ v0.1.2',
  'e013a958a16ee440': 'v0.1.0',
};

const FENESTRA_TARGET_SHA = {
  boot: 'be84000bc55d507a762a07000772112cfb129362f7e537f3154c7125c377092e',
  port: '8c430e6db8a9cfed9d0c5a6a8c9a6e60f4b38e79e0739499bf122964c5ec0f1c',
  plugins: {
    'shutter.wlm': '375ba6e6fe5a7b53f4c0e5248db12c5ef1b6e1ebd6c24b0caeb279f3251c58bb',
    'grid_unlock.wlm': '81cd0f27fa512d50a0978dbaa11998951633a14d01cc81d2ec5700f960239850',
    'lang_switch.wlm': '82136cecf3bbf95df1a1f0c1aaa3ea64231911f7b031abec789030b9b40404c2',
    'vorient.wlm': '6d624e8f3f0a4288ef78ac85e34c5117e551256973d2cd302a0617e52f100cd7',
  },
};

const KNOWN_FENESTRA_BOOT = {
  'be84000bc55d507a': 'v0.4.0-alpha.3 / v0.4.0-beta.1',
  'f58f15ac423bb6e8': 'v0.2.0-beta.1',
  'ecbb80263149f634': 'v0.1.0-c98c21e',
};

const KNOWN_FENESTRA_PORT = {
  '8c430e6db8a9cfed': 'v0.4.0-beta.1',
  'a02594a0a51a71e4': 'v0.4.0-alpha.3',
  '34ca8454a184ec2b': 'v0.2.0-beta.1',
  '5960b5bd61e927ad': 'v0.1.0-c98c21e',
};

const ZMOD_NAMES = {
  shutter_sound: '换快门声',
  grid_unlock: '更多网格线',
  lang_switch: '切换菜单语言',
  video_orient: '竖拍方向',
  qr_scan: '扫二维码',
  hello: '示例插件',
};

const WLM_NAMES = {
  compose: '构图辅助',
  theme: '显示风格',
  video_color_lut: '视频色彩 LUT',
  false_color: '伪色',
  gyro_gcsv: '陀螺仪导出',
  h265_quality: 'H.265 码率档',
  nraw_tier: 'N-RAW 画质档位',
  prores_ctrl: 'ProRes 422 档位',
  r3d_ne: 'R3D NE 录制',
  raw_quality: 'RAW 压缩画质',
  ai_model_switch: 'AI 识别模型切换',
  paired_hdr: '成对拍摄 HDR',
  photo_presets: '色彩/白平衡预设',
  photo_waveform: '实时亮度波形图',
  pdaf_ranging: '对焦距离显示',
  battery_guard: '电池与运行状态',
  cfgmenu: '存储卡与运行信息',
  debug_bridge: '调试桥',
  zh_font: '中文字体',
  lang_switch: '切换菜单语言',
  grid_unlock: '更多网格线',
  shutter: '换快门声',
  vorient: '竖拍方向',
  wav_shutter: '自定义快门声',
  af_subject_overlay: '单点对焦识别框',
  pixel_shift_merge: '像素位移合成',
  black_level: '暗部闪烁修正',
  thermal_stop: '过热保护',
  photo_enhance: '照片增强',
  card_write: '卡写入开关',
  nraw_opengate: 'N-RAW 3:2',
};

// ---------------------------------------------------------------------------
// 存储卡管理、框架/Port/插件识别、差异对比与分步写入
// ---------------------------------------------------------------------------
const manager = document.querySelector('[data-card-manager]');

if (manager) {
  const supported = 'showDirectoryPicker' in window && typeof DecompressionStream === 'function';
  const inIframe = (() => {
    try { return window.self !== window.top; } catch { return true; }
  })();

  const introEl = manager.querySelector('[data-card-intro]');
  const nameEl = manager.querySelector('[data-card-name]');
  const statusEl = manager.querySelector('[data-card-status]');
  const progressEl = manager.querySelector('[data-card-progress]');
  const pickBtn = manager.querySelector('[data-card-pick]');
  const refreshBtn = manager.querySelector('[data-card-refresh]');
  const removeBtn = manager.querySelector('[data-card-remove]');

  const targetVersion = manager.dataset.z63rtVersion || 'v0.1.5';
  const targetBootSha = (manager.dataset.bootSha256 || Z63RT_TARGET_SHA.boot).toLowerCase();
  const targetPortSha = (manager.dataset.portSha256 || Z63RT_TARGET_SHA.port).toLowerCase();
  const targetFenestraVersion = manager.dataset.fenestraVersion || 'v0.4.0-beta.1';
  const targetFenestraBootSha = (manager.dataset.fenestraBootSha256 || FENESTRA_TARGET_SHA.boot).toLowerCase();
  const targetFenestraPortSha = (manager.dataset.fenestraPortSha256 || FENESTRA_TARGET_SHA.port).toLowerCase();

  let cardHandle = null;
  let cardInfo = null;
  let busy = false;
  const archiveCache = new Map();
  const releaseHashCache = new Map();

  async function sha256Hex(buffer) {
    const digest = await crypto.subtle.digest('SHA-256', buffer);
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  }

  function formatBytes(n) {
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  }

  function readNullString(bytes, start, maxLen) {
    const end = Math.min(bytes.length, start + maxLen);
    let out = '';
    for (let i = start; i < end; i += 1) {
      const b = bytes[i];
      if (b === 0) break;
      out += b >= 32 && b < 127 ? String.fromCharCode(b) : '';
    }
    return out.trim();
  }

  function readAscii(bytes, start, len) {
    const end = Math.min(bytes.length, start + len);
    let out = '';
    for (let i = start; i < end; i += 1) {
      const b = bytes[i];
      out += b >= 32 && b < 127 ? String.fromCharCode(b) : '.';
    }
    return out;
  }

  function containsAscii(bytes, needle) {
    const target = Array.from(needle, (ch) => ch.charCodeAt(0));
    outer: for (let i = 0; i <= bytes.length - target.length; i += 1) {
      for (let j = 0; j < target.length; j += 1) {
        if (bytes[i + j] !== target[j]) continue outer;
      }
      return true;
    }
    return false;
  }

  function setProgress(text, state = '') {
    if (!text) {
      progressEl.hidden = true;
      progressEl.textContent = '';
      delete progressEl.dataset.state;
      return;
    }
    progressEl.hidden = false;
    progressEl.textContent = text;
    if (state) progressEl.dataset.state = state;
    else delete progressEl.dataset.state;
  }

  function setTag(el, text, variant = '') {
    if (!el) return;
    el.textContent = text;
    el.className = variant ? `installer-tag ${variant}` : 'installer-tag';
  }

  function getPluginCheckboxes() {
    return Array.from(document.querySelectorAll('[data-plugin-check]'));
  }

  function getFenestraPluginCheckboxes() {
    return Array.from(document.querySelectorAll('[data-fenestra-plugin-check]'));
  }

  function syncSelectionControls() {
    const boxes = getPluginCheckboxes();
    const checkedCount = boxes.filter((b) => b.checked).length;
    const selBtn = document.querySelector('[data-install-plugins="selected"]');
    const allBtn = document.querySelector('[data-install-plugins="all"]');
    const toggleBtn = document.querySelector('[data-plugin-toggle-all]');

    if (selBtn) {
      selBtn.textContent = checkedCount > 0 ? `安装所选插件（${checkedCount}）` : '安装所选插件';
      selBtn.disabled = busy || !supported || checkedCount === 0;
    }
    if (allBtn) {
      allBtn.disabled = busy || !supported;
    }
    if (toggleBtn) {
      toggleBtn.textContent = boxes.length > 0 && checkedCount === boxes.length ? '取消全选' : '全选';
      toggleBtn.disabled = busy || !supported || boxes.length === 0;
    }
    boxes.forEach((b) => {
      b.disabled = busy || !supported;
    });
  }

  function syncFenestraSelectionControls() {
    const boxes = getFenestraPluginCheckboxes();
    const checkedCount = boxes.filter((b) => b.checked).length;
    const selBtn = document.querySelector('[data-install-fenestra-plugins="selected"]');
    const allBtn = document.querySelector('[data-install-fenestra-plugins="all"]');
    const toggleBtn = document.querySelector('[data-fenestra-plugin-toggle-all]');

    if (selBtn) {
      selBtn.textContent = checkedCount > 0 ? `安装所选插件（${checkedCount}）` : '安装所选插件';
      selBtn.disabled = busy || !supported || checkedCount === 0;
    }
    if (allBtn) {
      allBtn.disabled = busy || !supported;
    }
    if (toggleBtn) {
      toggleBtn.textContent = boxes.length > 0 && checkedCount === boxes.length ? '取消全选' : '全选';
      toggleBtn.disabled = busy || !supported || boxes.length === 0;
    }
    boxes.forEach((b) => {
      b.disabled = busy || !supported;
    });
  }

  function syncZ63rtDiffUI() {
    const bootBadge = document.querySelector('[data-diff-badge="boot"]');
    const bootDetail = document.querySelector('[data-diff-detail="boot"]');
    const portBadge = document.querySelector('[data-diff-badge="port"]');
    const portDetail = document.querySelector('[data-diff-detail="port"]');
    const coreBtn = document.querySelector('[data-install-core]');

    if (!bootBadge && !portBadge && getPluginCheckboxes().length === 0) return;

    if (!cardInfo) {
      setTag(bootBadge, '待选存储卡');
      if (bootDetail) bootDetail.textContent = '';
      setTag(portBadge, '待选存储卡');
      if (portDetail) portDetail.textContent = '';
      if (coreBtn) coreBtn.textContent = '安装 Boot 和 Port';
      for (const file of Object.keys(Z63RT_TARGET_SHA.plugins)) {
        setTag(document.querySelector(`[data-diff-plugin="${file}"]`), '待选存储卡');
      }
      syncSelectionControls();
      return;
    }

    // Boot 差异
    let bootNeedsWrite = true;
    if (!cardInfo.boot) {
      setTag(bootBadge, '未安装', 'is-diff');
      if (bootDetail) bootDetail.textContent = `将写入 ${targetVersion}`;
    } else if (cardInfo.boot.sha === targetBootSha) {
      bootNeedsWrite = false;
      setTag(bootBadge, '已是最新', 'is-on');
      if (bootDetail) bootDetail.textContent = targetVersion;
    } else if (cardInfo.boot.fenestraVersion || (!cardInfo.boot.z63rtVersion && !cardInfo.boot.mentionsRuntime)) {
      const cur = cardInfo.boot.fenestraVersion || '开发版';
      setTag(bootBadge, '需替换', 'is-diff');
      if (bootDetail) bootDetail.textContent = `Fenestra ${cur} → Z63RT ${targetVersion}`;
    } else {
      const cur = cardInfo.boot.z63rtVersion || cardInfo.boot.fenestraVersion || '开发版';
      setTag(bootBadge, '可更新', 'is-diff');
      if (bootDetail) bootDetail.textContent = `${cur} → ${targetVersion}`;
    }

    // Port 差异
    let portNeedsWrite = true;
    const zPort = cardInfo.z63rtPort;
    if (!zPort) {
      setTag(portBadge, '未安装', 'is-diff');
      if (portDetail) portDetail.textContent = `将写入 ${targetVersion}`;
    } else if (zPort.sha === targetPortSha) {
      portNeedsWrite = false;
      setTag(portBadge, '已是最新', 'is-on');
      if (portDetail) portDetail.textContent = targetVersion;
    } else {
      const cur = zPort.version || '开发版';
      setTag(portBadge, '可更新', 'is-diff');
      if (portDetail) portDetail.textContent = `${cur} → ${targetVersion}`;
    }

    if (coreBtn) {
      if (!cardInfo.boot && !zPort) coreBtn.textContent = '安装 Boot 和 Port';
      else if (bootNeedsWrite || portNeedsWrite) coreBtn.textContent = '更新 Boot 和 Port';
      else coreBtn.textContent = '重新写入 Boot 和 Port';
    }

    // 插件差异
    const installedMap = new Map(
      cardInfo.plugins
        .filter((p) => p.kind === 'zmod')
        .map((p) => [p.file.toLowerCase(), p]),
    );
    for (const [file, targetSha] of Object.entries(Z63RT_TARGET_SHA.plugins)) {
      const tag = document.querySelector(`[data-diff-plugin="${file}"]`);
      const existing = installedMap.get(file.toLowerCase());
      if (!existing) {
        setTag(tag, '未安装', 'is-diff');
      } else if (existing.sha !== targetSha) {
        setTag(tag, '有差异 · 可更新', 'is-diff');
      } else if (existing.autoloaded === false) {
        setTag(tag, '未启用', 'is-diff');
      } else {
        setTag(tag, '已是最新', 'is-on');
      }
    }

    syncSelectionControls();
  }

  function syncFenestraDiffUI() {
    const bootBadge = document.querySelector('[data-fenestra-diff-badge="boot"]');
    const bootDetail = document.querySelector('[data-fenestra-diff-detail="boot"]');
    const portBadge = document.querySelector('[data-fenestra-diff-badge="port"]');
    const portDetail = document.querySelector('[data-fenestra-diff-detail="port"]');
    const coreBtn = document.querySelector('[data-install-fenestra-core]');

    if (!bootBadge && !portBadge && getFenestraPluginCheckboxes().length === 0) return;

    if (!cardInfo) {
      setTag(bootBadge, '待选存储卡');
      if (bootDetail) bootDetail.textContent = '';
      setTag(portBadge, '待选存储卡');
      if (portDetail) portDetail.textContent = '';
      if (coreBtn) coreBtn.textContent = '安装 Boot 和 Port';
      for (const file of Object.keys(FENESTRA_TARGET_SHA.plugins)) {
        setTag(document.querySelector(`[data-fenestra-diff-plugin="${file}"]`), '待选存储卡');
      }
      syncFenestraSelectionControls();
      return;
    }

    // Boot 差异
    let bootNeedsWrite = true;
    if (!cardInfo.boot) {
      setTag(bootBadge, '未安装', 'is-diff');
      if (bootDetail) bootDetail.textContent = `将写入 ${targetFenestraVersion}`;
    } else if (cardInfo.boot.sha === targetFenestraBootSha) {
      bootNeedsWrite = false;
      setTag(bootBadge, '已是最新', 'is-on');
      if (bootDetail) bootDetail.textContent = targetFenestraVersion;
    } else if (cardInfo.boot.z63rtVersion || cardInfo.boot.mentionsRuntime) {
      const cur = cardInfo.boot.z63rtVersion || '开发版';
      setTag(bootBadge, '需替换', 'is-diff');
      if (bootDetail) bootDetail.textContent = `Z63RT ${cur} → Fenestra ${targetFenestraVersion}`;
    } else {
      const cur = cardInfo.boot.fenestraVersion || cardInfo.boot.z63rtVersion || '开发版';
      setTag(bootBadge, '可更新', 'is-diff');
      if (bootDetail) bootDetail.textContent = `${cur} → ${targetFenestraVersion}`;
    }

    // Port 差异
    let portNeedsWrite = true;
    const fPort = cardInfo.fenestraPort;
    if (!fPort) {
      setTag(portBadge, '未安装', 'is-diff');
      if (portDetail) portDetail.textContent = `将写入 ${targetFenestraVersion}`;
    } else if (fPort.sha === targetFenestraPortSha) {
      portNeedsWrite = false;
      setTag(portBadge, '已是最新', 'is-on');
      if (portDetail) portDetail.textContent = targetFenestraVersion;
    } else {
      const cur = fPort.version || '开发版';
      setTag(portBadge, '可更新', 'is-diff');
      if (portDetail) portDetail.textContent = `${cur} → ${targetFenestraVersion}`;
    }

    if (coreBtn) {
      if (!cardInfo.boot && !fPort) coreBtn.textContent = '安装 Boot 和 Port';
      else if (bootNeedsWrite || portNeedsWrite) coreBtn.textContent = '更新 Boot 和 Port';
      else coreBtn.textContent = '重新写入 Boot 和 Port';
    }

    // 插件差异
    const installedMap = new Map(
      cardInfo.plugins
        .filter((p) => p.kind === 'wlm')
        .map((p) => [p.file.toLowerCase(), p]),
    );
    for (const [file, targetSha] of Object.entries(FENESTRA_TARGET_SHA.plugins)) {
      const tag = document.querySelector(`[data-fenestra-diff-plugin="${file}"]`);
      const existing = installedMap.get(file.toLowerCase());
      if (!existing) {
        setTag(tag, '未安装', 'is-diff');
      } else if (existing.sha !== targetSha) {
        setTag(tag, '有差异 · 可更新', 'is-diff');
      } else {
        setTag(tag, '已是最新', 'is-on');
      }
    }

    syncFenestraSelectionControls();
  }

  function setBusy(next) {
    busy = next;
    pickBtn.disabled = next || !supported;
    refreshBtn.disabled = next || !supported;
    removeBtn.disabled = next || !supported;
    const coreBtn = document.querySelector('[data-install-core]');
    if (coreBtn) coreBtn.disabled = next || !supported;
    const fenCoreBtn = document.querySelector('[data-install-fenestra-core]');
    if (fenCoreBtn) fenCoreBtn.disabled = next || !supported;
    syncSelectionControls();
    syncFenestraSelectionControls();
  }

  async function loadGithubReleaseHashes(repo) {
    if (releaseHashCache.has(repo)) return releaseHashCache.get(repo);
    const map = {};
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4000);
      const resp = await fetch(`https://api.github.com/repos/Make-Z63-Great-Again/${repo}/releases?per_page=15`, {
        headers: { Accept: 'application/vnd.github+json' },
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (resp.ok) {
        const list = await resp.json();
        if (Array.isArray(list)) {
          for (const rel of list) {
            const tag = rel && rel.tag_name ? String(rel.tag_name) : '';
            const body = rel && rel.body ? String(rel.body) : '';
            if (!tag || !body) continue;
            const matches = body.match(/\b[0-9a-fA-F]{64}\b/g);
            if (!matches) continue;
            for (const hex of matches) {
              const prefix = hex.slice(0, 16).toLowerCase();
              if (!map[prefix]) map[prefix] = tag;
            }
          }
        }
      }
    } catch {
      // 联网查询失败时静默回退到静态表 / “开发版”
    }
    releaseHashCache.set(repo, map);
    return map;
  }

  // 大小写无关查找子目录或文件（兼容 FAT32/exFAT，跳过 . 开头隐藏项）
  async function findChild(dir, targetName, kind) {
    const target = targetName.toLowerCase();
    try {
      for await (const [name, handle] of dir.entries()) {
        if (name.startsWith('.')) continue;
        if (handle.kind === kind && name.toLowerCase() === target) {
          return handle;
        }
      }
    } catch {
      return null;
    }
    return null;
  }

  async function findDirPath(root, parts) {
    let dir = root;
    for (const part of parts) {
      dir = await findChild(dir, part, 'directory');
      if (!dir) return null;
    }
    return dir;
  }

  async function listFiles(dir, ext) {
    const result = [];
    if (!dir) return result;
    const suffix = ext ? ext.toLowerCase() : '';
    try {
      for await (const [name, handle] of dir.entries()) {
        if (name.startsWith('.')) continue;
        if (handle.kind === 'file' && (!suffix || name.toLowerCase().endsWith(suffix))) {
          result.push({ name, handle });
        }
      }
    } catch {
      return result;
    }
    result.sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()));
    return result;
  }

  async function readFileBytes(handle) {
    const file = await handle.getFile();
    const buf = await file.arrayBuffer();
    return { size: file.size, buffer: buf, bytes: new Uint8Array(buf) };
  }

  async function ensureReadWrite(handle) {
    const opts = { mode: 'readwrite' };
    if ((await handle.queryPermission(opts)) === 'granted') return true;
    return (await handle.requestPermission(opts)) === 'granted';
  }

  async function parseBootBin(fenestraDir) {
    if (!fenestraDir) return null;
    const bootHandle = await findChild(fenestraDir, 'BOOT.BIN', 'file');
    if (!bootHandle) return null;
    const { size, buffer, bytes } = await readFileBytes(bootHandle);
    const sha = await sha256Hex(buffer);
    const prefix = sha.slice(0, 16);
    const magic = bytes.length >= 4 ? readAscii(bytes, 0, 4) : '';
    return {
      size,
      sha,
      prefix,
      magic,
      z63rtVersion: KNOWN_Z63RT_BOOT[prefix] || null,
      fenestraVersion: KNOWN_FENESTRA_BOOT[prefix] || null,
      mentionsRuntime: containsAscii(bytes, 'NikonRuntime'),
    };
  }

  async function parseZ63rtPorts(runtimeDir) {
    const ports = [];
    const portsDir = await findDirPath(runtimeDir, ['ports']);
    const files = await listFiles(portsDir, '.port');
    for (const item of files) {
      const { size, buffer, bytes } = await readFileBytes(item.handle);
      const sha = await sha256Hex(buffer);
      const prefix = sha.slice(0, 16);
      const view = new DataView(buffer);
      const version = KNOWN_Z63RT_PORT[prefix] || null;
      let detail = '';
      if (bytes.length >= 52 && readAscii(bytes, 0, 7) === 'Z63PORT') {
        const abiVer = view.getUint16(10, true);
        const model = readNullString(bytes, 20, 16);
        const fw = readNullString(bytes, 36, 16);
        const parts = [];
        if (model || fw) parts.push(`${model}${model && fw ? ' ' : ''}${fw}`);
        parts.push(`ABI ${abiVer}`);
        detail = parts.join(' · ');
      }
      ports.push({
        kind: 'Z63RT',
        name: item.name,
        version,
        sha,
        prefix,
        size,
        detail,
      });
    }
    return ports;
  }

  async function parseFenestraPorts(fenestraDir) {
    const ports = [];
    const portsDir = await findDirPath(fenestraDir, ['PORTS']);
    const files = await listFiles(portsDir, '.bin');
    for (const item of files) {
      const { size, buffer, bytes } = await readFileBytes(item.handle);
      const sha = await sha256Hex(buffer);
      const prefix = sha.slice(0, 16);
      const view = new DataView(buffer);
      const version = KNOWN_FENESTRA_PORT[prefix] || null;
      let detail = '';
      if (bytes.length >= 24 && view.getUint32(0, true) === 0x31504e46) {
        const abiVer = view.getUint32(4, true);
        const idPrefix = Array.from(bytes.subarray(16, 19), (b) => b.toString(16).padStart(2, '0'))
          .join('')
          .toUpperCase();
        detail = `FNP1 ABI ${abiVer} · 身份 P_${idPrefix}`;
      }
      ports.push({
        kind: 'Fenestra',
        name: item.name,
        version,
        sha,
        prefix,
        size,
        detail,
      });
    }
    return ports;
  }

  async function readAutoloadList(runtimeDir) {
    if (!runtimeDir) return null;
    const handle = await findChild(runtimeDir, 'autoload.txt', 'file');
    if (!handle) return null;
    try {
      const text = await (await handle.getFile()).text();
      const list = [];
      for (const rawLine of text.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith('#') || line.startsWith(';')) continue;
        const base = line.replace(/\\/g, '/').split('/').pop();
        if (base) list.push(base);
      }
      return list;
    } catch {
      return null;
    }
  }

  async function parseZ63rtPlugins(runtimeDir) {
    const plugins = [];
    const autoloadList = await readAutoloadList(runtimeDir);
    const autoloadSet = autoloadList ? new Set(autoloadList.map((n) => n.toLowerCase())) : null;

    const modulesDir = await findDirPath(runtimeDir, ['modules']);
    const files = await listFiles(modulesDir, '.zmod');
    for (const item of files) {
      const { size, buffer, bytes } = await readFileBytes(item.handle);
      const sha = await sha256Hex(buffer);
      const stem = item.name.replace(/\.zmod$/i, '').toLowerCase();
      const validHeader = bytes.length >= 6 && readAscii(bytes, 0, 6) === 'Z63MOD';
      const label = ZMOD_NAMES[stem] || stem;
      const autoloaded = autoloadSet ? autoloadSet.has(item.name.toLowerCase()) : null;
      const status = autoloadSet ? (autoloaded ? '自动加载' : '未启用') : '';
      const specParts = [validHeader ? 'Z63MOD' : '头部异常', formatBytes(size)];
      plugins.push({
        kind: 'zmod',
        name: label,
        file: item.name,
        sha,
        autoloaded,
        spec: specParts.join(' · '),
        state: status,
        stateOn: status === '自动加载',
        warn: !validHeader,
      });
    }
    return plugins;
  }

  async function parseFeaturesMap(fenestraDir) {
    const map = {};
    const handle = await findChild(fenestraDir, 'FEATURES.txt', 'file');
    if (!handle) return map;
    try {
      const text = await (await handle.getFile()).text();
      for (const rawLine of text.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith('#') || line.startsWith(';')) continue;
        const eq = line.indexOf('=');
        if (eq < 0) continue;
        const k = line.slice(0, eq).trim().toLowerCase();
        const v = line.slice(eq + 1).trim().toLowerCase();
        if (v === '1' || v === 'on' || v === 'true' || v === 'yes') map[k] = '开启';
        else if (v === '0' || v === 'off' || v === 'false' || v === 'no') map[k] = '关闭';
      }
    } catch {
      return map;
    }
    return map;
  }

  async function parseFenestraPlugins(fenestraDir) {
    const plugins = [];
    const seen = new Set();
    const features = await parseFeaturesMap(fenestraDir);
    const dirs = [await findDirPath(fenestraDir, ['PLUGINS']), fenestraDir].filter(Boolean);

    for (const dir of dirs) {
      const files = await listFiles(dir, '.wlm');
      for (const item of files) {
        const key = item.name.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);

        const { size, buffer, bytes } = await readFileBytes(item.handle);
        const sha = await sha256Hex(buffer);
        const view = new DataView(buffer);
        const stem = item.name.replace(/\.wlm$/i, '');
        const stemLower = stem.toLowerCase();

        let label = WLM_NAMES[stemLower] || stem;
        let version = '';
        let switchState = features[stemLower] || '';
        let headerVer = '';
        if (bytes.length >= 12 && readAscii(bytes, 0, 8) === 'FENESTRA') {
          headerVer = `v${view.getUint32(8, true)}`;
        }

        const manifestHandle = await findChild(dir, `${stem}.manifest.json`, 'file');
        if (manifestHandle) {
          try {
            const m = JSON.parse(await (await manifestHandle.getFile()).text());
            if (m.switch && m.switch.name_zh) label = m.switch.name_zh;
            else if (m.menu && m.menu.title_zh) label = m.menu.title_zh;
            if (m.version) version = `v${m.version}`;
            if (!switchState && m.switch && typeof m.switch.default === 'boolean') {
              switchState = m.switch.default ? '默认开' : '默认关';
            }
          } catch {
            // 忽略损坏的 manifest，回退到文件名和二进制头
          }
        }

        const specParts = [];
        if (version) specParts.push(version);
        else if (headerVer) specParts.push(`WLM ${headerVer}`);
        specParts.push(formatBytes(size));
        plugins.push({
          kind: 'wlm',
          name: label,
          file: item.name,
          sha,
          spec: specParts.join(' · '),
          state: switchState,
          stateOn: switchState === '开启' || switchState === '默认开',
          warn: false,
        });
      }
    }
    return plugins;
  }

  function resolveZ63rtVersion(boot, ports) {
    if (boot && boot.z63rtVersion) {
      if (boot.z63rtVersion === 'v0.1.2 ~ v0.1.4') {
        const match = ports.find((p) => p.version && ['v0.1.2', 'v0.1.3', 'v0.1.4'].includes(p.version));
        if (match) return match.version;
      }
      return boot.z63rtVersion;
    }
    if (boot) return '开发版（未匹配发行版）';
    return null;
  }

  function renderStatus(info) {
    statusEl.replaceChildren();
    if (!info) {
      statusEl.hidden = true;
      if (nameEl) {
        nameEl.hidden = true;
        nameEl.textContent = '';
      }
      introEl.hidden = false;
      refreshBtn.hidden = true;
      removeBtn.hidden = true;
      pickBtn.textContent = '选择存储卡目录';
      syncZ63rtDiffUI();
      syncFenestraDiffUI();
      return;
    }

    if (nameEl) {
      nameEl.textContent = info.name;
      nameEl.hidden = false;
    }
    introEl.hidden = true;

    const summary = document.createElement('div');
    summary.className = 'installer-card-summary';

    const fwBox = document.createElement('div');
    fwBox.className = 'installer-kv';
    const fwLabel = document.createElement('span');
    fwLabel.className = 'installer-kv-label';
    fwLabel.textContent = '已装框架';
    fwBox.appendChild(fwLabel);

    const fwMain = document.createElement('div');
    fwMain.className = 'installer-kv-main';
    if (info.frameworkState === 'mixed') {
      const val = document.createElement('span');
      val.className = 'installer-kv-value';
      val.textContent = 'Z63RT / Fenestra';
      const badge = document.createElement('span');
      badge.className = 'installer-badge is-warn';
      badge.textContent = '混放';
      fwMain.append(val, badge);
      fwBox.appendChild(fwMain);
      const sub = document.createElement('span');
      sub.className = 'installer-kv-sub';
      sub.textContent = '建议移除后重新安装';
      fwBox.appendChild(sub);
    } else if (info.frameworkState === 'z63rt') {
      if (!info.boot) {
        const val = document.createElement('span');
        val.className = 'installer-kv-value';
        val.textContent = 'Z63RT';
        const badge = document.createElement('span');
        badge.className = 'installer-badge is-warn';
        badge.textContent = '缺少 BOOT.BIN';
        fwMain.append(val, badge);
        fwBox.appendChild(fwMain);
      } else {
        const val = document.createElement('span');
        val.className = 'installer-kv-value';
        val.textContent = info.frameworkLabel;
        fwMain.appendChild(val);
        if (info.isTargetZ63rt) {
          const badge = document.createElement('span');
          badge.className = 'installer-badge';
          badge.textContent = '当前版本';
          fwMain.appendChild(badge);
        } else if (info.boot.z63rtVersion && targetVersion) {
          const badge = document.createElement('span');
          badge.className = 'installer-badge';
          badge.textContent = '可更新';
          fwMain.appendChild(badge);
        }
        fwBox.appendChild(fwMain);
      }
    } else if (info.frameworkState === 'fenestra') {
      const val = document.createElement('span');
      val.className = 'installer-kv-value';
      val.textContent = info.frameworkLabel;
      fwMain.appendChild(val);
      if (!info.boot) {
        const badge = document.createElement('span');
        badge.className = 'installer-badge is-warn';
        badge.textContent = '缺少 BOOT.BIN';
        fwMain.appendChild(badge);
      } else if (info.isTargetFenestra) {
        const badge = document.createElement('span');
        badge.className = 'installer-badge';
        badge.textContent = '当前版本';
        fwMain.appendChild(badge);
      } else if (info.boot.fenestraVersion && targetFenestraVersion) {
        const badge = document.createElement('span');
        badge.className = 'installer-badge';
        badge.textContent = '可更新';
        fwMain.appendChild(badge);
      }
      fwBox.appendChild(fwMain);
    } else {
      const empty = document.createElement('span');
      empty.className = 'installer-kv-empty';
      empty.textContent = '未安装';
      fwMain.appendChild(empty);
      fwBox.appendChild(fwMain);
    }

    const portBox = document.createElement('div');
    portBox.className = 'installer-kv';
    const portLabel = document.createElement('span');
    portLabel.className = 'installer-kv-label';
    portLabel.textContent = 'Port 版本';
    portBox.appendChild(portLabel);

    if (info.ports.length === 0) {
      const empty = document.createElement('span');
      empty.className = 'installer-kv-empty';
      empty.textContent = info.frameworkState === 'none' ? '—' : '未检测到 Port';
      portBox.appendChild(empty);
    } else {
      for (const p of info.ports) {
        const pMain = document.createElement('div');
        pMain.className = 'installer-kv-main';
        const val = document.createElement('span');
        val.className = 'installer-kv-value';
        val.textContent = p.version ? p.version : '开发版';
        const code = document.createElement('code');
        code.textContent = p.name;
        pMain.append(val, code);
        portBox.appendChild(pMain);
        if (p.detail) {
          const sub = document.createElement('span');
          sub.className = 'installer-kv-sub';
          sub.textContent = p.detail;
          portBox.appendChild(sub);
        }
      }
    }

    summary.append(fwBox, portBox);
    statusEl.appendChild(summary);

    const pluginsBlock = document.createElement('div');
    pluginsBlock.className = 'installer-plugins-block';

    const pHead = document.createElement('div');
    pHead.className = 'installer-plugins-head';

    const pTitle = document.createElement('div');
    pTitle.className = 'installer-plugins-title';
    pTitle.appendChild(document.createTextNode('卡内插件'));
    const count = document.createElement('span');
    count.className = 'installer-count';
    count.textContent = String(info.plugins.length);
    pTitle.appendChild(count);
    pHead.appendChild(pTitle);

    if (info.wavCount > 0) {
      const wav = document.createElement('span');
      wav.className = 'installer-wav-note';
      wav.textContent = `自定义快门声 · ${info.wavCount} 个 WAV`;
      pHead.appendChild(wav);
    }

    pluginsBlock.appendChild(pHead);

    if (info.plugins.length === 0) {
      const empty = document.createElement('span');
      empty.className = 'installer-kv-empty';
      empty.textContent = info.frameworkState === 'none' ? '未检测到插件' : '当前没有安装插件';
      pluginsBlock.appendChild(empty);
    } else {
      const ul = document.createElement('ul');
      ul.className = 'installer-plugin-list';
      for (const pl of info.plugins) {
        const li = document.createElement('li');

        const left = document.createElement('span');
        left.className = 'installer-plugin-name';
        const strong = document.createElement('strong');
        strong.textContent = pl.name;
        const code = document.createElement('code');
        code.textContent = pl.file;
        left.append(strong, code);

        const right = document.createElement('span');
        right.className = 'installer-plugin-right';
        if (pl.spec) {
          const spec = document.createElement('span');
          spec.className = 'installer-plugin-spec';
          spec.textContent = pl.spec;
          right.appendChild(spec);
        }
        if (pl.warn) {
          const tag = document.createElement('span');
          tag.className = 'installer-tag is-warn';
          tag.textContent = '头部异常';
          right.appendChild(tag);
        } else if (pl.state) {
          const tag = document.createElement('span');
          tag.className = pl.stateOn ? 'installer-tag is-on' : 'installer-tag';
          tag.textContent = pl.state;
          right.appendChild(tag);
        }

        li.append(left, right);
        ul.appendChild(li);
      }
      pluginsBlock.appendChild(ul);
    }

    statusEl.appendChild(pluginsBlock);
    statusEl.hidden = false;
    refreshBtn.hidden = false;
    removeBtn.hidden = !(info.hasFenestraDir || info.hasRuntimeDir);
    pickBtn.textContent = '更换存储卡';
    syncZ63rtDiffUI();
    syncFenestraDiffUI();
  }

  async function inspectCard(handle) {
    const [fenestraDir, runtimeDir] = await Promise.all([
      findChild(handle, 'FENESTRA', 'directory'),
      findChild(handle, 'NikonRuntime', 'directory'),
    ]);

    const boot = await parseBootBin(fenestraDir);
    const [fenestraPortsDir, fenestraPluginsDir, bootPkgFile, rootWlmFiles] = await Promise.all([
      fenestraDir ? findChild(fenestraDir, 'PORTS', 'directory') : null,
      fenestraDir ? findChild(fenestraDir, 'PLUGINS', 'directory') : null,
      fenestraDir ? findChild(fenestraDir, 'BOOTPKG.BIN', 'file') : null,
      listFiles(fenestraDir, '.wlm'),
    ]);

    const hasZ63rt = Boolean(
      runtimeDir || (boot && (boot.z63rtVersion || boot.mentionsRuntime)),
    );
    const hasFenestraFw = Boolean(
      fenestraPortsDir
      || fenestraPluginsDir
      || bootPkgFile
      || rootWlmFiles.length > 0
      || (boot && (boot.fenestraVersion || (boot.magic === 'FNB3' && !boot.mentionsRuntime && !boot.z63rtVersion))),
    );

    const ports = [];
    const plugins = [];
    let wavCount = 0;
    let fontSha = null;

    if (runtimeDir) {
      const [zPorts, zPlugins, shutterDir, fontDir] = await Promise.all([
        parseZ63rtPorts(runtimeDir),
        parseZ63rtPlugins(runtimeDir),
        findDirPath(runtimeDir, ['DATA', 'shutter_sound']),
        findDirPath(runtimeDir, ['DATA', 'FONT']),
      ]);
      ports.push(...zPorts);
      plugins.push(...zPlugins);
      if (shutterDir) wavCount = (await listFiles(shutterDir, '.wav')).length;
      if (fontDir) {
        const fontFile = await findChild(fontDir, 'CN_EXT.HIF', 'file');
        if (fontFile) fontSha = await sha256Hex((await readFileBytes(fontFile)).buffer);
      }
    }

    if (fenestraDir && hasFenestraFw) {
      const [fPorts, fPlugins, fShutterDir] = await Promise.all([
        parseFenestraPorts(fenestraDir),
        parseFenestraPlugins(fenestraDir),
        findChild(fenestraDir, 'SHUTTER_SOUND', 'directory'),
      ]);
      ports.push(...fPorts);
      plugins.push(...fPlugins);
      if (fShutterDir) wavCount += (await listFiles(fShutterDir, '.wav')).length;
    }

    if (hasZ63rt && ((boot && !boot.z63rtVersion) || ports.some((p) => p.kind === 'Z63RT' && !p.version))) {
      const remote = await loadGithubReleaseHashes('z63-runtime');
      if (boot && !boot.z63rtVersion && remote[boot.prefix]) boot.z63rtVersion = remote[boot.prefix];
      for (const p of ports) {
        if (p.kind === 'Z63RT' && !p.version && remote[p.prefix]) p.version = remote[p.prefix];
      }
    }
    if (hasFenestraFw && ((boot && !boot.fenestraVersion) || ports.some((p) => p.kind === 'Fenestra' && !p.version))) {
      const remote = await loadGithubReleaseHashes('M6GA-Fenestra');
      if (boot && !boot.fenestraVersion && remote[boot.prefix]) boot.fenestraVersion = remote[boot.prefix];
      for (const p of ports) {
        if (p.kind === 'Fenestra' && !p.version && remote[p.prefix]) p.version = remote[p.prefix];
      }
    }

    const z63rtPort = ports.find((p) => p.kind === 'Z63RT') || null;
    const fenestraPort = ports.find((p) => p.kind === 'Fenestra') || null;
    let frameworkState = 'none';
    let frameworkLabel = '未安装';
    let isTargetZ63rt = false;
    let isTargetFenestra = false;

    if (hasZ63rt && hasFenestraFw) {
      frameworkState = 'mixed';
      frameworkLabel = 'Z63RT 与 Fenestra 混放';
    } else if (hasZ63rt) {
      frameworkState = 'z63rt';
      const ver = resolveZ63rtVersion(boot, ports);
      frameworkLabel = ver ? `Z63RT ${ver}` : 'Z63RT';
      isTargetZ63rt = Boolean(
        boot && boot.sha === targetBootSha && z63rtPort && z63rtPort.sha === targetPortSha,
      );
    } else if (hasFenestraFw) {
      frameworkState = 'fenestra';
      isTargetFenestra = Boolean(
        boot && boot.sha === targetFenestraBootSha && fenestraPort && fenestraPort.sha === targetFenestraPortSha,
      );
      if (isTargetFenestra) frameworkLabel = `Fenestra ${targetFenestraVersion}`;
      else if (boot && boot.fenestraVersion) frameworkLabel = `Fenestra ${boot.fenestraVersion}`;
      else if (boot) frameworkLabel = 'Fenestra 开发版（未匹配发行版）';
      else frameworkLabel = 'Fenestra（缺少 BOOT.BIN）';
    }

    cardInfo = {
      name: handle.name,
      hasFenestraDir: Boolean(fenestraDir),
      hasRuntimeDir: Boolean(runtimeDir),
      frameworkState,
      frameworkLabel,
      isTargetZ63rt,
      isTargetFenestra,
      boot,
      z63rtPort,
      fenestraPort,
      fontSha,
      ports,
      plugins,
      wavCount,
    };
    renderStatus(cardInfo);
    return cardInfo;
  }

  async function pickCard() {
    if (!supported) return null;
    try {
      const handle = await window.showDirectoryPicker({ id: 'm6ga-card', mode: 'readwrite' });
      const granted = await ensureReadWrite(handle);
      if (!granted) {
        setProgress('未获得存储卡读写权限，请重新选择并允许访问。', 'err');
        return null;
      }
      cardHandle = handle;
      setProgress('正在扫描存储卡…');
      await inspectCard(handle);
      setProgress('');
      return handle;
    } catch (err) {
      if (err && err.name === 'AbortError') return null;
      if (err && err.name === 'SecurityError' && inIframe) {
        setProgress('当前处于嵌入式预览窗口（如 VS Code 内置浏览器），请在外部 Chrome / Edge 中打开此页面。', 'err');
        return null;
      }
      setProgress(`无法打开存储卡目录：${err && err.message ? err.message : String(err)}`, 'err');
      return null;
    }
  }

  async function refreshCard() {
    if (!supported || busy || !cardHandle) return;
    setBusy(true);
    try {
      setProgress('正在重新扫描存储卡…');
      await inspectCard(cardHandle);
      setProgress('已刷新存储卡信息。', 'ok');
    } catch (err) {
      setProgress(`扫描失败：${err && err.message ? err.message : String(err)}`, 'err');
    } finally {
      setBusy(false);
    }
  }

  async function inflateRaw(data) {
    const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  async function extractCardZip(arrayBuffer) {
    const bytes = new Uint8Array(arrayBuffer);
    const view = new DataView(arrayBuffer);
    const decoder = new TextDecoder('utf-8');

    const minOffset = Math.max(0, bytes.length - 65557);
    let eocdOffset = -1;
    for (let i = bytes.length - 22; i >= minOffset; i -= 1) {
      if (view.getUint32(i, true) === 0x06054b50) {
        eocdOffset = i;
        break;
      }
    }
    if (eocdOffset < 0) throw new Error('压缩包格式无效：未找到目录尾记录。');

    const totalEntries = view.getUint16(eocdOffset + 10, true);
    let cdOffset = view.getUint32(eocdOffset + 16, true);
    const fileMap = new Map();

    for (let i = 0; i < totalEntries; i += 1) {
      if (cdOffset + 46 > bytes.length || view.getUint32(cdOffset, true) !== 0x02014b50) {
        throw new Error('压缩包格式无效：中央目录损坏。');
      }
      const method = view.getUint16(cdOffset + 10, true);
      const compSize = view.getUint32(cdOffset + 20, true);
      const uncompSize = view.getUint32(cdOffset + 24, true);
      const nameLen = view.getUint16(cdOffset + 28, true);
      const extraLen = view.getUint16(cdOffset + 30, true);
      const commentLen = view.getUint16(cdOffset + 32, true);
      const localHeaderOffset = view.getUint32(cdOffset + 42, true);

      const rawName = decoder.decode(bytes.subarray(cdOffset + 46, cdOffset + 46 + nameLen));
      cdOffset += 46 + nameLen + extraLen + commentLen;

      if (rawName.endsWith('/')) continue;
      if (rawName.includes('\0') || rawName.includes('\\')) {
        throw new Error(`压缩包包含不安全路径：${rawName}`);
      }
      const rel = rawName.startsWith('card_file/') ? rawName.slice('card_file/'.length) : rawName;
      const parts = rel.split('/');
      if (parts.some((p) => !p || p === '.' || p === '..')) {
        throw new Error(`压缩包包含非法路径段：${rawName}`);
      }
      if (parts.length === 1 && parts[0].toLowerCase() === 'sha256sums.txt') {
        continue;
      }
      if (parts[0] !== 'FENESTRA' && parts[0] !== 'NikonRuntime') {
        throw new Error(`压缩包包含白名单外的文件：${rawName}`);
      }

      if (localHeaderOffset + 30 > bytes.length || view.getUint32(localHeaderOffset, true) !== 0x04034b50) {
        throw new Error(`压缩包本地文件头损坏：${rawName}`);
      }
      const lfhNameLen = view.getUint16(localHeaderOffset + 26, true);
      const lfhExtraLen = view.getUint16(localHeaderOffset + 28, true);
      const dataStart = localHeaderOffset + 30 + lfhNameLen + lfhExtraLen;
      const dataEnd = dataStart + compSize;
      if (dataEnd > bytes.length) throw new Error(`压缩包数据越界：${rawName}`);

      const compressed = bytes.subarray(dataStart, dataEnd);
      let content;
      if (method === 0) content = compressed;
      else if (method === 8) content = await inflateRaw(compressed);
      else throw new Error(`不支持的压缩方式（${method}）：${rawName}`);

      if (content.byteLength !== uncompSize) {
        throw new Error(`文件解压长度不匹配：${rawName}`);
      }
      fileMap.set(rel.toLowerCase(), { path: rel, parts, data: content });
    }

    if (fileMap.size === 0) throw new Error('压缩包内未找到可写入的文件。');
    return fileMap;
  }

  async function loadArchive(url, expectedSha) {
    const key = `${url}|${expectedSha}`;
    if (archiveCache.has(key)) return archiveCache.get(key);

    setProgress('正在准备安装文件…');
    const resp = await fetch(url, { cache: 'no-cache' });
    if (!resp.ok) throw new Error(`下载失败（HTTP ${resp.status}）`);
    const zipBuffer = await resp.arrayBuffer();

    setProgress('正在校验文件完整性…');
    const actualSha = await sha256Hex(zipBuffer);
    if (expectedSha && actualSha !== expectedSha) {
      throw new Error('安装文件校验失败，已中止写入。');
    }

    setProgress('正在解压文件…');
    const fileMap = await extractCardZip(zipBuffer);
    archiveCache.set(key, fileMap);
    return fileMap;
  }

  async function writeFileToCard(root, parts, data) {
    let dir = root;
    for (let i = 0; i < parts.length - 1; i += 1) {
      dir = await dir.getDirectoryHandle(parts[i], { create: true });
    }
    const fileHandle = await dir.getFileHandle(parts[parts.length - 1], { create: true });
    const writable = await fileHandle.createWritable();
    try {
      await writable.write(data);
      await writable.close();
    } catch (err) {
      await writable.abort().catch(() => {});
      throw err;
    }
  }

  async function installCore(btn) {
    if (!supported || busy) return;
    const url = btn.dataset.packUrl;
    const expectedSha = (btn.dataset.packSha256 || '').toLowerCase();
    const version = btn.dataset.packVersion || targetVersion;
    if (!url) return;

    if (!cardHandle) {
      const picked = await pickCard();
      if (!picked) return;
    }

    setBusy(true);
    try {
      const granted = await ensureReadWrite(cardHandle);
      if (!granted) {
        setProgress('未获得存储卡读写权限，写入已取消。', 'err');
        return;
      }

      const existingFenestra = await findChild(cardHandle, 'FENESTRA', 'directory');
      if (existingFenestra) {
        const [fPortsDir, fPluginsDir, fBootPkg] = await Promise.all([
          findChild(existingFenestra, 'PORTS', 'directory'),
          findChild(existingFenestra, 'PLUGINS', 'directory'),
          findChild(existingFenestra, 'BOOTPKG.BIN', 'file'),
        ]);
        if (fPortsDir || fPluginsDir || fBootPkg) {
          const ok = window.confirm(
            '检测到存储卡上已安装 Fenestra 文件（PORTS / PLUGINS / BOOTPKG.BIN）。继续写入 Z63RT 将先移除这些冲突项，避免与 Z63RT 混放。是否继续？',
          );
          if (!ok) {
            setProgress('已取消写入。', '');
            return;
          }
          if (fPortsDir) await existingFenestra.removeEntry(fPortsDir.name, { recursive: true });
          if (fPluginsDir) await existingFenestra.removeEntry(fPluginsDir.name, { recursive: true });
          if (fBootPkg) await existingFenestra.removeEntry(fBootPkg.name);
        }
      }

      const fileMap = await loadArchive(url, expectedSha);
      const targets = [
        fileMap.get('fenestra/boot.bin'),
        fileMap.get('nikonruntime/ports/z6iii-c201.port'),
      ].filter(Boolean);

      if (!cardInfo || cardInfo.fontSha !== Z63RT_TARGET_SHA.font) {
        const fontEntry = fileMap.get('nikonruntime/data/font/cn_ext.hif');
        if (fontEntry) targets.push(fontEntry);
      }

      const runtimeDir = await findChild(cardHandle, 'NikonRuntime', 'directory');
      if (!runtimeDir || !(await findChild(runtimeDir, 'TRACE.ON', 'file'))) {
        const traceEntry = fileMap.get('nikonruntime/trace.on');
        if (traceEntry) targets.push(traceEntry);
      }
      if (!runtimeDir || !(await findChild(runtimeDir, 'diridx.txt', 'file'))) {
        const diridxEntry = fileMap.get('nikonruntime/diridx.txt');
        if (diridxEntry) targets.push(diridxEntry);
      }

      for (let i = 0; i < targets.length; i += 1) {
        const entry = targets[i];
        setProgress(`正在写入（${i + 1}/${targets.length}）：${entry.path}`);
        await writeFileToCard(cardHandle, entry.parts, entry.data);
      }

      await inspectCard(cardHandle);
      setProgress(`Boot 和 Port（${version}）已写入完成。可继续在下方安装插件，或安全弹出读卡器后插回相机。`, 'ok');
    } catch (err) {
      setProgress(`写入失败：${err && err.message ? err.message : String(err)}`, 'err');
    } finally {
      setBusy(false);
    }
  }

  async function installPlugins(mode, btn) {
    if (!supported || busy) return;
    const url = btn.dataset.packUrl;
    const expectedSha = (btn.dataset.packSha256 || '').toLowerCase();
    if (!url) return;

    const boxes = getPluginCheckboxes();
    if (mode === 'all') {
      boxes.forEach((b) => { b.checked = true; });
    }
    const selectedFiles = mode === 'all'
      ? Object.keys(Z63RT_TARGET_SHA.plugins)
      : boxes.filter((b) => b.checked).map((b) => b.value);

    if (selectedFiles.length === 0) {
      setProgress('请先勾选至少一个插件，或点击“全部安装”。', 'err');
      return;
    }

    if (!cardHandle) {
      const picked = await pickCard();
      if (!picked) return;
    }

    setBusy(true);
    try {
      const granted = await ensureReadWrite(cardHandle);
      if (!granted) {
        setProgress('未获得存储卡读写权限，写入已取消。', 'err');
        return;
      }

      const existingFenestra = await findChild(cardHandle, 'FENESTRA', 'directory');
      if (existingFenestra) {
        const [fPortsDir, fPluginsDir, fBootPkg] = await Promise.all([
          findChild(existingFenestra, 'PORTS', 'directory'),
          findChild(existingFenestra, 'PLUGINS', 'directory'),
          findChild(existingFenestra, 'BOOTPKG.BIN', 'file'),
        ]);
        if (fPortsDir || fPluginsDir || fBootPkg) {
          const ok = window.confirm(
            '检测到存储卡上已安装 Fenestra 文件（PORTS / PLUGINS / BOOTPKG.BIN）。继续写入 Z63RT 将先移除这些冲突项，避免与 Z63RT 混放。是否继续？',
          );
          if (!ok) {
            setProgress('已取消写入。', '');
            return;
          }
          if (fPortsDir) await existingFenestra.removeEntry(fPortsDir.name, { recursive: true });
          if (fPluginsDir) await existingFenestra.removeEntry(fPluginsDir.name, { recursive: true });
          if (fBootPkg) await existingFenestra.removeEntry(fBootPkg.name);
        }
      }

      const fileMap = await loadArchive(url, expectedSha);
      const targets = [];
      for (const file of selectedFiles) {
        const entry = fileMap.get(`nikonruntime/modules/${file.toLowerCase()}`);
        if (entry) targets.push(entry);
      }
      if (targets.length === 0) throw new Error('安装包中未找到所选插件。');

      // 若安装快门声插件且卡上尚无 WAV 文件，写入默认样本
      if (selectedFiles.some((f) => f.toLowerCase() === 'shutter_sound.zmod')) {
        const shutterDir = await findDirPath(cardHandle, ['NikonRuntime', 'DATA', 'shutter_sound']);
        const existingWav = shutterDir ? (await listFiles(shutterDir, '.wav')).length : 0;
        if (existingWav === 0) {
          const sampleWav = fileMap.get('nikonruntime/data/shutter_sound/hajimi.wav');
          if (sampleWav) targets.push(sampleWav);
        }
      }

      for (let i = 0; i < targets.length; i += 1) {
        const entry = targets[i];
        setProgress(`正在写入插件（${i + 1}/${targets.length}）：${entry.path}`);
        await writeFileToCard(cardHandle, entry.parts, entry.data);
      }

      // 合并并更新 autoload.txt（保留卡上仍存在的其他模块，去重并按标准顺序排列）
      const runtimeDir = await findChild(cardHandle, 'NikonRuntime', 'directory');
      const existingAutoload = (await readAutoloadList(runtimeDir)) || [];
      const modulesDir = await findDirPath(cardHandle, ['NikonRuntime', 'modules']);
      const existingModuleNames = new Set(
        (await listFiles(modulesDir, '.zmod')).map((item) => item.name.toLowerCase()),
      );
      const merged = [];
      const seen = new Set();
      for (const name of existingAutoload) {
        const low = name.toLowerCase();
        if (existingModuleNames.has(low) && !seen.has(low)) {
          seen.add(low);
          merged.push(`modules/${name}`);
        }
      }
      for (const file of selectedFiles) {
        const low = file.toLowerCase();
        if (!seen.has(low)) {
          seen.add(low);
          merged.push(`modules/${file}`);
        }
      }
      const autoloadBytes = new TextEncoder().encode(`${merged.join('\n')}\n`);
      await writeFileToCard(cardHandle, ['NikonRuntime', 'autoload.txt'], autoloadBytes);

      const info = await inspectCard(cardHandle);
      if (!info.boot || !info.z63rtPort) {
        setProgress(`已写入 ${selectedFiles.length} 个插件。卡上尚未安装 Boot 或 Port，请先完成上方“1. 安装 Boot 和 Port”。`, 'ok');
      } else {
        setProgress(`已写入 ${selectedFiles.length} 个插件并更新启动清单。请先在系统里安全弹出读卡器后再拔卡，插回相机开机即可。`, 'ok');
      }
    } catch (err) {
      setProgress(`写入失败：${err && err.message ? err.message : String(err)}`, 'err');
    } finally {
      setBusy(false);
    }
  }

  async function installFenestraCore(btn) {
    if (!supported || busy) return;
    const url = btn.dataset.packUrl;
    const expectedSha = (btn.dataset.packSha256 || '').toLowerCase();
    const version = btn.dataset.packVersion || targetFenestraVersion;
    if (!url) return;

    if (!cardHandle) {
      const picked = await pickCard();
      if (!picked) return;
    }

    setBusy(true);
    try {
      const granted = await ensureReadWrite(cardHandle);
      if (!granted) {
        setProgress('未获得存储卡读写权限，写入已取消。', 'err');
        return;
      }

      const existingRuntime = await findChild(cardHandle, 'NikonRuntime', 'directory');
      if (existingRuntime) {
        const ok = window.confirm(
          '检测到存储卡上已安装 Z63RT（NikonRuntime 文件夹）。继续写入 Fenestra 将先删除 NikonRuntime，避免两套框架混放。是否继续？',
        );
        if (!ok) {
          setProgress('已取消写入。', '');
          return;
        }
        setProgress('正在清理旧的 NikonRuntime 目录…');
        await cardHandle.removeEntry(existingRuntime.name, { recursive: true });
      }

      const fileMap = await loadArchive(url, expectedSha);
      const targets = [
        fileMap.get('fenestra/boot.bin'),
        fileMap.get('fenestra/ports/p_236bbd.bin'),
      ].filter(Boolean);
      if (targets.length < 2) {
        throw new Error('安装包中缺少 BOOT.BIN 或 P_236BBD.BIN。');
      }

      for (let i = 0; i < targets.length; i += 1) {
        const entry = targets[i];
        setProgress(`正在写入（${i + 1}/${targets.length}）：${entry.path}`);
        await writeFileToCard(cardHandle, entry.parts, entry.data);
      }

      const fenDir = await cardHandle.getDirectoryHandle('FENESTRA', { create: true });
      await fenDir.getDirectoryHandle('PLUGINS', { create: true });
      await fenDir.getDirectoryHandle('SHUTTER_SOUND', { create: true });

      await inspectCard(cardHandle);
      setProgress(`Fenestra Boot 和 Port（${version}）已写入完成。可继续在下方安装插件，或安全弹出读卡器后插回相机。`, 'ok');
    } catch (err) {
      setProgress(`写入失败：${err && err.message ? err.message : String(err)}`, 'err');
    } finally {
      setBusy(false);
    }
  }

  async function installFenestraPlugins(mode, btn) {
    if (!supported || busy) return;
    const url = btn.dataset.packUrl;
    const expectedSha = (btn.dataset.packSha256 || '').toLowerCase();
    if (!url) return;

    const boxes = getFenestraPluginCheckboxes();
    if (mode === 'all') {
      boxes.forEach((b) => { b.checked = true; });
    }
    const selectedFiles = mode === 'all'
      ? Object.keys(FENESTRA_TARGET_SHA.plugins)
      : boxes.filter((b) => b.checked).map((b) => b.value);

    if (selectedFiles.length === 0) {
      setProgress('请先勾选至少一个插件，或点击“全部安装”。', 'err');
      return;
    }

    if (!cardHandle) {
      const picked = await pickCard();
      if (!picked) return;
    }

    setBusy(true);
    try {
      const granted = await ensureReadWrite(cardHandle);
      if (!granted) {
        setProgress('未获得存储卡读写权限，写入已取消。', 'err');
        return;
      }

      const fileMap = await loadArchive(url, expectedSha);
      const targets = [];
      for (const file of selectedFiles) {
        const entry = fileMap.get(`fenestra/plugins/${file.toLowerCase()}`);
        if (entry) targets.push(entry);
      }
      if (targets.length === 0) throw new Error('安装包中未找到所选插件。');

      // 若安装快门声插件且卡上尚无 WAV 文件，写入默认示例 HAJIMI.WAV
      if (selectedFiles.some((f) => f.toLowerCase() === 'shutter.wlm')) {
        const shutterDir = await findDirPath(cardHandle, ['FENESTRA', 'SHUTTER_SOUND']);
        const existingWav = shutterDir ? (await listFiles(shutterDir, '.wav')).length : 0;
        if (existingWav === 0) {
          const sampleWav = fileMap.get('fenestra/shutter_sound/hajimi.wav');
          if (sampleWav) targets.push(sampleWav);
        }
      }

      for (let i = 0; i < targets.length; i += 1) {
        const entry = targets[i];
        setProgress(`正在写入插件（${i + 1}/${targets.length}）：${entry.path}`);
        await writeFileToCard(cardHandle, entry.parts, entry.data);
      }

      const info = await inspectCard(cardHandle);
      if (!info.boot || !info.fenestraPort) {
        setProgress(`已写入 ${selectedFiles.length} 个插件。卡上尚未安装 Fenestra Boot 或 Port，请先完成上方“1. 安装 Boot 和 Port”。`, 'ok');
      } else {
        setProgress(`已写入 ${selectedFiles.length} 个插件。插件默认关闭，安全弹出读卡器插回相机开机后，请在「设定菜单 → 扩展功能」中按需启用。`, 'ok');
      }
    } catch (err) {
      setProgress(`写入失败：${err && err.message ? err.message : String(err)}`, 'err');
    } finally {
      setBusy(false);
    }
  }

  async function removePackages() {
    if (!supported || busy || !cardHandle) return;
    const ok = window.confirm(
      '确定要删除存储卡根目录下的 FENESTRA 和 NikonRuntime 文件夹吗？不会影响 DCIM 里的照片和视频。',
    );
    if (!ok) return;

    setBusy(true);
    try {
      const granted = await ensureReadWrite(cardHandle);
      if (!granted) {
        setProgress('未获得存储卡读写权限，操作已取消。', 'err');
        return;
      }
      setProgress('正在移除卡上功能包…');
      for (const name of ['FENESTRA', 'NikonRuntime']) {
        const dir = await findChild(cardHandle, name, 'directory');
        if (dir) {
          await cardHandle.removeEntry(dir.name, { recursive: true });
        }
      }
      await inspectCard(cardHandle);
      setProgress('已移除 FENESTRA 和 NikonRuntime。请安全弹出读卡器后再拔卡，开机即恢复原厂状态。', 'ok');
    } catch (err) {
      setProgress(`移除失败：${err && err.message ? err.message : String(err)}`, 'err');
    } finally {
      setBusy(false);
    }
  }

  tabMountListeners.push((id) => {
    if (id === 'pack-z63rt') syncZ63rtDiffUI();
    if (id === 'pack-fenestra') syncFenestraDiffUI();
  });

  if (!supported) {
    introEl.textContent = '当前浏览器不支持直接读写存储卡，请使用桌面版 Chrome 或 Edge 打开本页面。';
    pickBtn.disabled = true;
    refreshBtn.hidden = true;
    removeBtn.hidden = true;
    tabMountListeners.push(() => setBusy(false));
  } else {
    if (inIframe) {
      setProgress('当前处于嵌入式预览窗口（如 VS Code 内置浏览器），浏览器会拦截存储卡选择弹窗。请在外部 Chrome / Edge 中打开此页面。', 'err');
    }
    pickBtn.addEventListener('click', pickCard);
    refreshBtn.addEventListener('click', refreshCard);
    removeBtn.addEventListener('click', removePackages);
    document.addEventListener('change', (event) => {
      if (event.target.matches('[data-plugin-check]')) syncSelectionControls();
      if (event.target.matches('[data-fenestra-plugin-check]')) syncFenestraSelectionControls();
    });
    document.addEventListener('click', (event) => {
      const coreBtn = event.target.closest('[data-install-core]');
      if (coreBtn) {
        installCore(coreBtn);
        return;
      }
      const pluginBtn = event.target.closest('[data-install-plugins]');
      if (pluginBtn) {
        installPlugins(pluginBtn.dataset.installPlugins, pluginBtn);
        return;
      }
      const toggleBtn = event.target.closest('[data-plugin-toggle-all]');
      if (toggleBtn) {
        const boxes = getPluginCheckboxes();
        const shouldCheck = boxes.some((b) => !b.checked);
        boxes.forEach((b) => { b.checked = shouldCheck; });
        syncSelectionControls();
        return;
      }
      const fenCoreBtn = event.target.closest('[data-install-fenestra-core]');
      if (fenCoreBtn) {
        installFenestraCore(fenCoreBtn);
        return;
      }
      const fenPluginBtn = event.target.closest('[data-install-fenestra-plugins]');
      if (fenPluginBtn) {
        installFenestraPlugins(fenPluginBtn.dataset.installFenestraPlugins, fenPluginBtn);
        return;
      }
      const fenToggleBtn = event.target.closest('[data-fenestra-plugin-toggle-all]');
      if (fenToggleBtn) {
        const boxes = getFenestraPluginCheckboxes();
        const shouldCheck = boxes.some((b) => !b.checked);
        boxes.forEach((b) => { b.checked = shouldCheck; });
        syncFenestraSelectionControls();
      }
    });
  }
}
