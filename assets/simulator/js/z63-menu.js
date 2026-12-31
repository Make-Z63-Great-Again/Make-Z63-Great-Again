// The LCD uses the Z6III's 1024 × 682 coordinate space. All changes stay in this page.
function createCameraMenu(state = {}) {
  const [photo, video, custom, playback, setup, network, my] = Z63_MENU;
  const lookup = (rows, name) => rows.find(row => row.name === name);
  const group = letter => custom.rows.find(row => row.name.startsWith(letter + ' ')).children;
  const sounds = lookup(setup.rows, '照相机声音').children;
  const brightness = lookup(setup.rows, '显示屏亮度');
  const silent = lookup(setup.rows, '静音模式');
  const touchControl = lookup(lookup(setup.rows, '触控控制').children, '启用/禁用触控控制');
  const immediate = lookup(playback.rows, '拍摄后立即播放');
  const label = my.rows.at(-1);
  const shutterType = lookup(group('d'), 'd6：快门类型');
  const centerArea = lookup(group('b'), 'b5：中央重点区域');
  const finderSize = lookup(setup.rows, '取景器显示大小');
  const monitorModes = lookup(setup.rows, '限制显示屏模式选择');
  const autoSwitch = lookup(setup.rows, '自动显示屏显示开关');
  const liveSettings = lookup(group('d'), 'd10：将设定应用至照片即时取景');
  const levelType = lookup(group('d'), 'd18：虚拟水平类型');
  const brightnessType = lookup(group('g'), 'g17：亮度信息显示');
  const redFrame = lookup(group('g'), 'g21：红色REC画面指示器');
  const setting = code => group(code[0]).find(row => row.name.startsWith(code + '：'));
  const reversals = setting('f6').children, fineEV = setting('b6').children;
  const checklists = new Set([setting('a8'), setting('g4'), setting('d8'), setting('f6'), monitorModes]);
  const buttonNames = { Fn1: 'Fn1按钮', Fn2: 'Fn2按钮', ISO: 'ISO感光度按钮', Record: '视频录制按钮',
    'AF-ON': 'AF-ON按钮', Display: 'DISP按钮', OK: 'OK按钮', Playback: '播放按钮',
    'Exposure compensation': '曝光补偿按钮', 'Release mode': '释放模式/保护按钮', 'Control ring': '镜头控制环' };
  const quickEditors = new Map();
  const evText = thirds => (thirds > 0 ? '+' : thirds ? '' : '±') + (thirds / 3).toFixed(1);
  const evRow = n => ({ name: '曝光补偿', value: evText(0), values: Array.from({ length: 2 * n + 1 }, (_, i) => evText(i - n)) });
  const indicatorKeys = { 基本拍摄信息: 'basic', 详细拍摄信息: 'detail', 触控控制: 'touch', 虚拟水平: 'level',
    直方图: 'histogram', 亮度信息: 'histogram', 取景网格: 'grid', 中心指示: 'center', 中央重点区域: 'circle' };
  // The guide shows the first screen only. Use editable presets for the other shooting screens.
  const presets = [['basic', 'detail', 'touch'], ['basic'], ['basic', 'histogram'], ['basic', 'level']];
  const displayEditors = new Map();
  const byMode = [photo, video].map((page, i) => {
    const rows = page.rows, quickGroup = group(i ? 'g' : 'f'), display = group(i ? 'g' : 'd');
    const isoSettings = lookup(rows, 'ISO感光度设定').children;
    const iso = lookup(isoSettings, i ? 'ISO感光度(M模式)' : 'ISO感光度');
    const autoISO = lookup(isoSettings, i ? '自动ISO控制(M模式)' : '自动ISO感光度控制');
    const quality = i ? lookup(rows, '画面尺寸/帧频') : lookup(lookup(rows, '图像品质设定').children, '图像品质');
    const size = !i && lookup(lookup(rows, '图像尺寸设定').children, '图像尺寸');
    const focus = lookup(rows, '对焦模式'), area = lookup(rows, 'AF区域模式');
    const detection = lookup(rows, 'AF/MF拍摄对象侦测选项');
    const subject = i ? lookup(detection.children, '拍摄对象侦测') : detection;
    const imageArea = lookup(lookup(rows, '图像区域').children, '选择图像区域');
    const wb = lookup(rows, '白平衡'), vr = lookup(rows, '减震');
    const grid = display.find(row => row.name.endsWith('网格类型'));
    const screens = ['显示屏', '取景器'].map((device, evf) => {
      const editor = display.find(row => row.name.endsWith('自定义' + device + '拍摄显示'));
      const pages = editor.children.map((row, index) => {
        const info = !i && !evf && index === 4;
        const children = info ? [] : row.children.map(({ name }) => {
          const key = indicatorKeys[name];
          return { name, key, value: presets[index].includes(key) ? '已勾选' : '未勾选' };
        });
        return { ...row, info, children };
      });
      displayEditors.set(editor, pages);
      return pages;
    });
    const ev = evRow(i ? 9 : 15), assignments = quickGroup[1].children;
    const buttons = Object.fromEntries(Object.entries(buttonNames).map(([key, name]) => [key, lookup(assignments, name)]));
    const [swap, focusDial, zoomDial] = lookup(assignments, '指令拨盘').children;
    const locks = setting(i ? 'g3' : 'f5').children, areas = setting(i ? 'g4' : 'a8').children;
    const options = quickGroup[0].children.map(row => {
      if (row.name === '图像品质') return quality;
      if (row.name === '图像尺寸') return size;
      if (row.name.startsWith('AF区域模式')) return { name: row.name, children: [area, subject] };
      if (row.name.startsWith('自定义控制')) return quickGroup[1];
      return lookup(rows, row.name) || lookup(network.rows, row.name) || row;
    });
    const extras = [imageArea, ev, lookup(rows, 'ISO感光度设定'), lookup(rows, '动态D-Lighting'), lookup(rows, '皮肤柔和'),
      lookup(rows, i ? '测光' : '闪光模式'), lookup(rows, i ? '音频衰减器' : '高ISO降噪'), silent];
    options.push(...extras.filter(Boolean));
    const slots = quickGroup[0].children.map((row, j) => ({ name: '位置 ' + (j + 1), value: row.name,
      values: options.map(item => item.name.replace(/^[fg]2：/, '')) }));
    quickEditors.set(quickGroup[0], slots);
    const wbGroups = new Map();
    for (const value of wb.values) {
      const key = value.split('—')[0];
      if (!wbGroups.has(key)) wbGroups.set(key, { name: key, values: [], value });
      wbGroups.get(key).values.push(value);
    }
    wbGroups.get('自动').value = '自动—保持总体氛围';
    const temp = { name: '选择色温', value: '5000K', values: Array.from({ length: 301 }, (_, j) => Math.round(1e6 / (400 - j)) + 'K') };
    const preset = { name: '手动预设', value: 'd-1', values: Array.from({ length: 6 }, (_, j) => 'd-' + (j + 1)) };
    return { iso, autoISO, quality, size, focus, area, subject, imageArea, wb, vr, grid, screens, quickIndex: 0,
      get quick() { return slots.map(slot => options[slot.values.indexOf(read(slot))]); },
      ev, buttons, swap, focusDial, zoomDial, locks, areas, wbGroups, temp, preset, tuning: new Map(), movie: !!i,
      maxISO: lookup(isoSettings, '最大感光度'), minSpeed: lookup(isoSettings, '最小快门速度'),
      adl: lookup(rows, '动态D-Lighting'),
      metering: lookup(rows, '测光'), picture: lookup(rows, '设定优化校准'),
      drive: lookup(rows, '释放模式'), format: lookup(rows, '视频文件类型') };
  });
  const shortcut = { 'ISO感光度': 'iso', '白平衡': 'wb', '对焦模式/AF区域模式': 'focus', '释放模式': 'drive',
    '曝光补偿': 'ev', '选择图像区域': 'imageArea', '测光': 'metering', '设定优化校准': 'picture',
    '图像品质/尺寸': 'quality', '动态D-Lighting': 'adl' };
  const favorites = [], recent = [], changes = new Map();
  const autoSensitivity = { ...byMode[0].iso, value: '自动' };
  const saveUsers = lookup(setup.rows, '保存用户设定'), resetUsers = lookup(setup.rows, '重设用户设定');
  const slots = new Map(), angle = { name: '快门角度', value: 180 };
  let physicalMode, beforeUsers, userMode = 'P', speedBeforeAngle;
  const isUser = mode => /^U[123]$/.test(mode);
  const exposureMode = () => isUser(state.mode) ? userMode : state.mode;
  // 参考指南「曝光」列出的例外整棵排除，设定、播放、网络和相册从不随 U 档切换。
  const excluded = ['存储文件夹','管理优化校准','多重曝光','间隔拍摄','延时摄影视频','焦距变化拍摄','像素变化拍摄'];
  const userRows = new Set([autoSensitivity, angle]);
  function includeRows(rows) {
    for (const row of rows) {
      userRows.add(row);
      if (row.children) includeRows(row.children);
    }
  }
  for (const group of [photo, video, custom]) includeRows(group.rows.filter(r => !excluded.includes(r.name)));
  for (const rows of [...displayEditors.values(), ...quickEditors.values()]) includeRows(rows);
  for (const m of byMode) includeRows([m.ev, m.temp, m.preset, ...m.wbGroups.values()]);
  function snapshot(mode) {
    return { mode, values: new Map([...changes].filter(([row]) => userRows.has(row))),
      tuning: byMode.map(m => new Map(m.tuning)), shutter: speedBeforeAngle ?? state.shutter,
      aperture: state.aperture, shift: state.programShift || 0 };
  }
  function recall(saved, returning = false) {
    userMode = saved?.mode || 'P';
    for (const row of userRows) changes.delete(row);
    if (saved) for (const [row, value] of saved.values) changes.set(row, value);
    byMode.forEach((m, i) => { m.tuning = new Map(saved?.tuning[i]); m.restoreEV = null; });
    speedBeforeAngle = null;
    state.shutter = saved && (returning || ['S','M'].includes(userMode)) ? saved.shutter : '1/250';
    state.aperture = saved && (returning || ['A','M'].includes(userMode)) ? saved.aperture : '4';
    state.programShift = saved && userMode === 'P' && !returning ? saved.shift : 0;
    version++;
  }
  function switchUser() {
    if (physicalMode === state.mode) return;
    if (isUser(state.mode)) {
      if (!isUser(physicalMode)) beforeUsers = snapshot(physicalMode);
      recall(slots.get(state.mode));
    } else if (isUser(physicalMode)) {
      recall(beforeUsers, true);
      beforeUsers = null;
    }
    physicalMode = state.mode;
  }
  const storage = row => row === byMode[0].iso && exposureMode() === 'AUTO' ? autoSensitivity : row;
  const read = row => changes.get(storage(row)) ?? storage(row)?.value ?? '';
  const effective = (m, key) => read(m[key]) === '与照片设定相同' ? byMode[0][key] : m[key];
  const checked = row => read(row) === '已勾选';
  const on = row => read(row) === 'ON';
  const role = (key, movie = state.video) => read(byMode[+!!movie].buttons[key]);
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const isoWhole = () => read(setting('b1')) === '1步长';
  const fineControl = setting('g10'), shutterMode = setting('g12'), extended = setting('g11');
  const movieFlicker = lookup(video.rows, '高频闪烁消减');
  const angleSelected = () => read(shutterMode) === '快门角度';
  const angleActive = m => m.movie && angleSelected() && ['M','S'].includes(exposureMode());
  const fineEnabled = () => read(fineControl) === '开启(1/6EV)';
  // Z6III 旧版资料仅列出 ISO 100–200 的例表（BILDNER 第 80 页），其余中间档仍为估算。
  const movieISO = byMode[1].iso;
  const fineLabels = { 1: '110', 3: '140', 5: '180' };
  const stepISO = i => Math.round(100 * 2 ** (i / 6));
  const fineISOs = Array.from({ length: 55 }, (_, i) => i % 2
    ? fineLabels[i] ?? String(stepISO(i))
    : movieISO.values[i / 2]);
  const listFor = (row, dial = false) => {
    const m = byMode.find(m => m.iso === row || m.area === row || m.imageArea === row || m.maxISO === row);
    if (!m) return row.values;
    if (m.area === row) return row.values.filter((v, j) => (!dial || checked(m.areas[j])) &&
      (v === '微点AF' ? read(m.focus) === '单次AF' : !/^(动态区域AF|3D跟踪)/.test(v) || read(m.focus) === '连续AF'));
    if (m.imageArea === row) return !dial || m.movie ? row.values : row.values.filter((v, j) => checked(setting('d8').children[j]));
    return row.values.filter(v => {
      if (v === '自动') return exposureMode() === 'AUTO';
      if (m.movie && on(lookup(video.rows, '电子减震')) && v.startsWith('Hi')) return false;
      return !isoWhole() || /^(Lo 1.0|Hi 1.0|Hi 1.7|Hi 2.0|64000)$/.test(v) || Number.isInteger(Math.log2(+v / 100));
    });
  };
  const unavailable = (row, m) => {
    if ((row === movieFlicker || row === extended) && angleSelected()) return true;
    if (!m.movie && exposureMode() === 'AUTO' && [m.wb, m.autoISO].includes(row)) return true;
    if (m.movie && state.video && ((row === m.iso && auto(m)) || (row === m.autoISO && exposureMode() !== 'M'))) return true;
    if (m.movie && state.video && state.recording && [m.imageArea, m.quality, m.format].includes(row)) return true;
    return !m.movie && !on(m.autoISO) && [m.maxISO, m.minSpeed, lookup(photo.rows, 'ISO感光度设定').children[3]].includes(row);
  };
  const disabledRow = row => byMode.some(m => unavailable(row, m));
  function indicators(row) {
    const flags = { basic: false, detail: false, touch: false, level: false, histogram: false,
      grid: false, center: false, circle: false, info: row.info };
    for (const item of row.children) flags[item.key] = checked(item);
    return flags;
  }
  const frame = (title, rows, index = 0) => ({ title, rows, index, first: Math.max(0, index - 6) });
  const tabs = Z63_MENU.map(t => frame(t.title, t.rows));
  const columns = 6, tileWidth = 1024 / columns, tileHeight = 102, gridTop = 400, gridBottom = gridTop + 2 * tileHeight;
  const rowHeight = 600 / 7, listX = 692, listY = 166, listHeight = 82;
  let tab = 0, rail = false, mode = '', message = '', version = 0;
  const stack = [];
  const current = () => stack.at(-1) || tabs[tab];
  const selected = () => current().rows[current().index];
  const wrap = (n, length) => (n % length + length) % length;
  function select(page, index) {
    page.index = wrap(index, page.rows.length);
    if (page.controls) {
      const row = Math.floor(page.index / 2);
      page.first = 2 * clamp(page.first / 2, row - 4, row);
      return;
    }
    const count = page.checks ? 5 : 7;
    page.first = Math.max(0, Math.min(page.first, page.index, page.rows.length - count), page.index - count + 1);
    if (page.grid) page.grid.quickIndex = page.index;
  }
  function updateMy() {
    const list = tabs[6], history = read(label) === '最近的设定';
    list.title = read(label);
    list.rows = history ? [...recent, label] : [...favorites, ...my.rows];
    select(list, Math.min(list.index, list.rows.length - 1));
  }
  function set(row, value, history = row) {
    version++;
    if (row === setting('g5').children[0]) set(setting('g5'), value);
    if (value === storage(row).value) changes.delete(storage(row));
    else changes.set(storage(row), value);
    for (const m of byMode) {
      if (row === m.focus && !listFor(m.area).includes(read(m.area))) set(m.area, '单点AF', m.focus);
      if (row === m.wb) {
        const group = m.wbGroups.get(value.split('—')[0]);
        if (group.values.length > 1) changes.set(group, value);
      }
      if (row === setting('b1') || row === lookup(video.rows, '电子减震') || row === fineControl && !fineEnabled()) {
        for (const item of [m.iso, m.maxISO]) {
          const options = listFor(item), value = read(item);
          const sixth = item === movieISO ? fineISOs.indexOf(value) : -1;
          if (sixth >= 0 && fineEnabled()) continue;
          // 关闭 g10 时保留原来的选档距离，避免显示值改变回落结果。
          const currentISO = sixth > 0 && sixth % 2 ? stepISO(sixth) : isoNumber(value, m.movie);
          const distance = v => Math.abs(Math.log2(isoNumber(v, m.movie) / currentISO));
          if (!options.includes(read(item))) set(item, options.reduce((a, b) => distance(a) <= distance(b) ? a : b), row);
        }
      }
    }
    if (history !== label) {
      if (recent.includes(history)) recent.splice(recent.indexOf(history), 1);
      recent.unshift(history);
      if (recent.length > 20) recent.pop();
    }
    updateMy();
  }
  function close() {
    stack.length = 0;
    rail = false;
    mode = message = '';
    version++;
  }
  function reset() {
    close();
    slots.clear();
    beforeUsers = physicalMode = speedBeforeAngle = undefined;
    tab = favorites.length = recent.length = 0;
    for (const settings of byMode) {
      settings.quickIndex = 0;
      settings.tuning.clear();
      settings.restoreEV = null;
    }
    changes.clear();
    updateMy();
    tabs.forEach(page => select(page, 0));
  }
  function back() {
    if (message) message = '';
    else if (stack.length > 1 || (stack.length && mode === 'menu')) stack.pop();
    else if (mode === 'menu' && !rail) rail = true;
    else close();
  }
  function open(row) {
    const wb = byMode.find(m => m.wb === row);
    if (disabledRow(row)) { message = '当前设定下此选项不可用。'; return; }
    if (saveUsers.children.includes(row) || resetUsers.children.includes(row)) {
      const saving = saveUsers.children.includes(row);
      stack.push({ ...frame(row.name, [{name: saving ? '保存设定' : '重设'}, {name: '取消'}], 1),
        slot: row.name.slice(-2), saving });
    } else if (wb) {
      const rows = [...wb.wbGroups.values()];
      const index = rows.findIndex(item => item.values.includes(read(row)));
      stack.push({ ...frame(row.name, rows, index), wb });
    } else if (byMode.some(m => m.swap === row)) {
      const index = Math.max(0, row.children.findIndex(item => item.name === exposureMode()));
      stack.push({ ...frame(row.name, row.children, index), swap: row, draft: row.children.map(read) });
    } else if (row === setting('f2') || row === setting('g2')) {
      stack.push({ ...frame(row.name, row.children), controls: row });
    } else if (quickEditors.has(row)) {
      stack.push(frame(row.name, quickEditors.get(row)));
    } else if (checklists.has(row)) {
      stack.push({ ...frame(row.name, row.children), checklist: row });
    } else if (row === my.rows[0]) {
      const rows = row.children.map((item, i) => ({ ...item, children: Z63_MENU[i].rows }));
      stack.push({ ...frame(row.name, rows), adding: true });
    } else if (displayEditors.has(row)) {
      stack.push({ ...frame(row.name, displayEditors.get(row)), checks: row });
    } else if (row === liveSettings || row === brightnessType) {
      const index = row.children.findIndex(item => item.name === read(row));
      stack.push({ ...frame(row.name, row.children, index), choice: row });
    } else if (row.name === '设定优化校准' && row.children) {
      const index = Math.max(0, row.children.findIndex(item => item.name === read(row)));
      stack.push({ ...frame(row.name, row.children, index), target: row });
    } else if (row.children?.length) stack.push(frame(row.name, row.children));
    else if (row.values?.length) {
      const fine = row === movieISO && state.video && exposureMode() === 'M' && fineEnabled() &&
        mode === 'menu' && tab === 1 && current().rows === lookup(video.rows, 'ISO感光度设定').children;
      const values = fine ? [...fineISOs, ...listFor(row).filter(v => v.startsWith('Hi'))] : listFor(row);
      if (!fine && row === movieISO && fineEnabled() && !values.includes(read(row))) {
        const pos = values.findIndex(v => isoNumber(v, true) > Number(read(row)));
        values.splice(pos < 0 ? values.length : pos, 0, read(row));
      }
      const index = Math.max(0, values.indexOf(read(row)));
      stack.push({ ...frame(row.name, values.map(name => ({ name })), index), target: row });
    } else if (row === my.rows[1] || row === my.rows[2]) {
      if (!favorites.length) message = '我的菜单中没有项目。';
      else stack.push({ ...frame(row.name, favorites), edit: row === my.rows[1] ? 'remove' : 'sort' });
    } else if (row.name === '固件版本') message = 'Nikon Z6III     C   2.01';
    else if (row.name === '语言(Language)') message = '简体中文';
    else message = read(row) ? read(row) + '   ·   仅供查看' : '此选项在网页模拟中不可用。';
  }
  function enter(detail = false) {
    if (message) { message = ''; return; }
    if (rail) { rail = false; return; }
    const page = current(), row = selected();
    if (page.slot) {
      if (detail) return;
      if (page.index === 0) {
        if (page.saving) slots.set(page.slot, snapshot(exposureMode()));
        else {
          slots.delete(page.slot);
          if (page.slot === state.mode) recall();
        }
        back();
      }
      back();
    } else if (page.swap) {
      page.rows.forEach((item, j) => { if (page.draft[j] !== read(item)) set(item, page.draft[j], page.swap); });
      back();
    } else if (page.restore) {
      if (page.index === 1) {
        const reset = item => item.children ? item.children.forEach(reset) : changes.delete(item);
        reset(page.restore);
      }
      back();
    } else if (page.checklist) {
      if (page.checklist !== setting('f6') && checked(row) && page.rows.filter(checked).length === 1) return;
      set(row, checked(row) ? '未勾选' : '已勾选', page.checklist);
    } else if (page.wb) {
      const m = page.wb, sub = wbSub(m, row.name);
      if (sub) {
        const rows = sub.values.map(value => ({ name: value.split('—').at(-1), value }));
        stack.push({ ...frame(sub.name, rows, sub.values.indexOf(read(sub))), sub, group: row, balance: m.wb });
      } else { set(m.wb, row.name); back(); }
    } else if (page.balance) {
      if (page.sub !== page.group) set(page.sub, row.value, page.balance);
      set(page.balance, page.group === page.sub ? row.value : page.group.name);
      back(); back();
    } else if (page.checks) {
      if (detail && !page.screen) {
        if (!row.info) stack.push({ ...frame(row.name, row.children), checks: page.checks, screen: row });
      } else if (page.screen || page.index !== 0) {
        set(row, checked(row) ? '未勾选' : '已勾选', page.checks);
      }
    } else if (page.choice && !detail) {
      set(page.choice, row.name);
      back();
    } else if (page.target) {
      if (['下载色彩方案', 'Imaging Recipe', '自定义优化校准'].includes(row.name)) {
        message = '此选项在网页模拟中不可用。';
        return;
      }
      set(page.target, row.name);
      back();
    } else if (page.edit) {
      if (page.edit === 'sort' && page.from === undefined) { page.from = page.index; return; }
      if (page.edit === 'remove') favorites.splice(page.index, 1);
      else favorites.splice(page.index, 0, favorites.splice(page.from, 1)[0]);
      back();
      updateMy();
    } else if (stack[0]?.adding && stack.length > 1) {
      if (favorites.includes(row)) message = '此项目已在我的菜单中。';
      else if (favorites.length >= 20) message = '最多可添加20个项目。';
      else {
        favorites.push(row);
        stack.length = 0;
        updateMy();
        select(tabs[6], favorites.length - 1);
      }
    } else open(row);
  }
  function chooseTab(index) {
    tab = wrap(index, tabs.length);
    mode = 'menu';
    stack.length = 0;
    message = '';
  }
  function input(key, movie) {
    const settings = byMode[+!!movie];
    const previous = mode;
    version++;
    if (key === 'Menu' && (current().checklist || current().controls)) { back(); return true; }
    if (key === 'Menu' && current().checks) {
      while (current().checks) stack.pop();
      return true;
    }
    const action = key === 'OK' && mode ? '' : role(key, movie);
    if (key === 'Menu' || key === 'Quick menu' || shortcut[action]) {
      close();
      if (key === 'Menu') {
        if (previous !== 'menu') mode = 'menu';
      } else if (key === 'Quick menu') {
        if (previous !== 'quick') {
          mode = 'quick';
          stack.push({ ...frame('i 菜单', settings.quick, settings.quickIndex), grid: settings });
        }
      } else if (previous !== key) {
        mode = key;
        const row = settings[shortcut[action]];
        if (settings.movie && row === settings.iso && auto(settings)) open(lookup(video.rows, 'ISO感光度设定'));
        else if (disabledRow(row)) close();
        else open(row);
      }
      return true;
    }
    if (!mode) return false;
    const page = current(), step = ['Up', 'Left', 'PageUp'].includes(key) ? -1 : 1;
    if (message) message = '';
    else if (key === 'Back') back();
    else if (key === 'OK') enter();
    else if (page.swap) {
      if (key === 'Up' || key === 'Down') page.draft[page.index] = page.draft[page.index] === '默认' ? '互换' : '默认';
      else select(page, key === 'Home' ? 0 : key === 'End' ? -1 : page.index + step);
    } else if (page.controls) {
      if (key === 'Delete') {
        if (selected().values || selected().children) {
          stack.push({ ...frame('重设' + selected().name + '?', [{ name: '否' }, { name: '是' }]), restore: selected() });
        }
      } else if (key === 'Home' || key === 'End') select(page, key === 'Home' ? 0 : -1);
      else select(page, page.index + step * (key.startsWith('Page') ? 10 : ['Up','Down'].includes(key) ? 2 : 1));
    } else if (page.grid) {
      const byRow = ['Up', 'Down', 'PageUp', 'PageDown'].includes(key);
      select(page, key === 'Home' ? 0 : key === 'End' ? -1 : page.index + (byRow ? columns : 1) * step);
    } else if (key === 'Right') enter(true);
    else if (key === 'Left') back();
    else if (rail) chooseTab(tab + step);
    else if (key === 'Home' || key === 'End') select(page, key === 'Home' ? 0 : -1);
    else select(page, page.index + step * (key.startsWith('Page') ? (page.checks ? 5 : 7) : 1));
    return true;
  }
  function touch(x, y) {
    version++;
    const page = current();
    if (message) { message = ''; return; }
    if (page.grid) {
      if (y < gridTop || (y >= gridBottom && x < 832)) { close(); return; }
      if (y < gridBottom) select(page, Math.floor(x / tileWidth) + columns * Math.floor((y - gridTop) / tileHeight));
      enter();
    } else if (page.swap) {
      if (y < 82) back();
      else if (y > 602 && x >= 796) enter();
      else if (x >= 239 && x < 1007 && y >= 132 && y <= 550) {
        select(page, Math.floor((x - 239) * page.rows.length / 768));
        if (y > 235) input('Down');
      }
    } else if (page.controls) {
      if (y < 82) { back(); return; }
      if (x < 544) {
        if (y >= 602 && x <= 433) input(x < 238 ? 'Menu' : 'Delete');
        return;
      }
      const index = page.first + 2 * Math.floor((y - 248) / 85) + Number(x >= 774);
      if (y < 248 || y >= 673 || x > 1005 || index >= page.rows.length) return;
      select(page, index); enter();
    } else if (page.checks) {
      if (y < 82) { back(); return; }
      if (y >= 604) {
        if (x >= 802) input('Menu');
        else if (x >= 548) enter();
        return;
      }
      const offset = Math.floor((y - listY) / listHeight);
      if (x < listX || offset < 0 || offset >= 5 || page.first + offset >= page.rows.length) return;
      select(page, page.first + offset);
      enter(!page.screen && !selected().info && x >= listX + 86);
    } else if (x < 108) {
      chooseTab(Math.min(6, Math.floor(y * 7 / 682)));
      rail = false;
    } else if (y < 82) back();
    else {
      const index = page.first + Math.floor((y - 82) / rowHeight);
      if (index >= page.rows.length) return;
      rail = false;
      select(page, index);
      enter(page.choice && x >= 880);
    }
  }
  function scroll(steps) {
    if (message || !steps) return;
    const page = current();
    if (rail) chooseTab(tab + steps);
    else select(page, page.index + steps);
    version++;
  }
  function wbSub(m, name) {
    const group = m.wbGroups.get(name);
    return name === '选择色温' ? m.temp : name === '手动预设' ? m.preset : group?.values.length > 1 ? group : null;
  }
  function wbLabel(m) {
    if (read(m.wb) === '与照片设定相同') m = byMode[0];
    const name = read(m.wb);
    return name === '选择色温' ? read(m.temp) : name === '手动预设' ? read(m.preset) : name;
  }
  function wbCorrection(m) {
    if (read(m.wb) === '与照片设定相同') m = byMode[0];
    const { ab, gm } = m.tuning.get(wbLabel(m)) || { ab: 0, gm: 0 };
    return [ab ? (ab > 0 ? 'A' : 'B') + Math.abs(ab) : '', gm ? (gm > 0 ? 'G' : 'M') + Math.abs(gm) : ''].filter(Boolean).join(' ');
  }
  function adjustHeld(action, x, y) {
    const m = byMode[+!!state.video];
    if (action === '控制锁') {
      const lock = m.locks[2];
      set(lock, on(lock) ? 'OFF' : 'ON');
    } else if (action === '白平衡') {
      if (disabledRow(m.wb) || read(m.wb) === '与照片设定相同') return true;
      const name = wbLabel(m), last = m.tuning.get(name) || { ab: 0, gm: 0 };
      m.tuning.set(name, { ab: clamp(last.ab + .5 * x, -6, 6), gm: clamp(last.gm - .25 * y, -6, 6) });
      version++;
    } else return false;
    return true;
  }
  function stepRow(row, ticks, history = row) {
    if (!row || disabledRow(row)) return;
    const list = row.values ? listFor(row, true) : row.children?.filter(item => !['下载色彩方案', 'Imaging Recipe', '自定义优化校准'].includes(item.name)).map(item => item.name);
    if (!list?.length) return;
    let index = list.indexOf(read(row));
    if (row === movieISO && index < 0) {
      const higher = list.findIndex(v => isoNumber(v, true) > Number(read(row)));
      index = (higher < 0 ? list.length : higher) - Number(ticks > 0);
    }
    const next = list[clamp((index < 0 ? (ticks > 0 ? -1 : list.length) : index) + ticks, 0, list.length - 1)];
    if (next !== read(row)) set(row, next, history);
  }
  function whiteBalance(m, front, ticks) {
    if (disabledRow(m.wb)) return;
    const name = read(m.wb).split('—')[0];
    if (!front) {
      const keys = [...m.wbGroups.keys()];
      const next = keys[clamp(keys.indexOf(name) + ticks, 0, keys.length - 1)];
      set(m.wb, read(m.wbGroups.get(next)));
    } else {
      const sub = wbSub(m, name);
      if (!sub) return;
      stepRow(sub, ticks, m.wb);
      if (sub === m.wbGroups.get(name)) set(m.wb, read(sub));
    }
  }
  function adjustment(action) {
    const m = byMode[+!!state.video];
    if (action === '曝光补偿') return read(m.ev) + ' EV';
    if (action === 'ISO感光度') return (auto(m) ? 'ISO AUTO ' : 'ISO ') + (m.movie && auto(m) ? state.iso : read(m.iso));
    if (action === '白平衡') return ['白平衡', wbLabel(m), wbCorrection(m)].filter(Boolean).join('　');
    if (action === '对焦模式/AF区域模式') return (state.manual ? 'MF' : short(m.focus)) + '　' + read(m.area);
    if (action === '释放模式') return [read(m.drive), read(driveSub(m))].filter(Boolean).join('　');
    if (action === '图像品质/尺寸') return short(m.quality) + '　' + short(m.size);
    if (action === '控制锁') return m.locks.filter(on).map(row => row.name).join('　') || '控制锁　OFF';
    return [action, read(m[shortcut[action]])].filter(Boolean).join('　');
  }
  function driveSub(m) {
    return read(m.drive) === '低速连拍' ? setting('d1') : read(m.drive) === '自拍' ? setting('c2').children[0] : null;
  }
  function auto(m) {
    if (m.movie) return exposureMode() !== 'M' || on(m.autoISO);
    return exposureMode() === 'AUTO' ? read(m.iso) === '自动' : on(m.autoISO);
  }
  function compensate(m, ticks, easy = false) {
    if (checked(reversals[0])) ticks = -ticks;
    if (!m.movie) {
      if (easy && read(setting('b3')) === '开启(自动重设)') m.restoreEV ??= read(m.ev);
      else m.restoreEV = null;
    }
    stepRow(m.ev, ticks);
  }
  function dial(action, front, ticks, ring = false) {
    const m = byMode[+!!state.video];
    if (current().grid) {
      const row = selected();
      if (row === m.wb) action = '白平衡';
      else if (row === m.ev) action = '曝光补偿';
      else if (row.name === 'ISO感光度设定') action = 'ISO感光度';
      else if (row.name.startsWith('AF区域模式')) return stepRow(front ? m.subject : m.area, ticks);
      else if (row !== m.picture && !row.values) return;
      else return stepRow(row, ticks);
    }
    if (action === '曝光补偿') compensate(m, ticks);
    else if (action === 'ISO感光度') {
      if (front && !ring) {
        if (Math.abs(ticks) % 2 && !disabledRow(m.autoISO)) set(m.autoISO, on(m.autoISO) ? 'OFF' : 'ON');
      } else if (!m.movie || !auto(m)) stepRow(m.iso, ticks);
    } else if (action === '白平衡') whiteBalance(m, front, ticks);
    else if (action === '对焦模式/AF区域模式') {
      const area = front !== (read(m.focusDial) !== m.focusDial.value);
      if (area || !state.manual) stepRow(area ? m.area : m.focus, ticks);
    } else if (action === '释放模式') stepRow(front ? driveSub(m) : m.drive, ticks);
    else if (action === '图像品质/尺寸') stepRow(front ? m.size : m.quality, ticks);
    else if (action === '控制锁') {
      const row = m.locks[+front];
      if ((front ? ['A','M'] : m.movie ? ['M'] : ['S','M']).includes(exposureMode()) && Math.abs(ticks) % 2) set(row, on(row) ? 'OFF' : 'ON');
    } else if (shortcut[action]) stepRow(m[shortcut[action]], ticks);
    else if (!action || action === '1级快门/光圈' || action === '光圈' || action === '电动光圈') {
      exposure(m, front, ticks, ring, action === '1级快门/光圈');
    }
  }
  const stops = ['4','4.5','5','5.6','6.3','7.1','8','9','10','11','13','14','16','18','20','22'];
  const speeds = ['Time','Bulb','900"','720"','600"','480"','360"','300"','240"','180"','150"','120"','90"','60"',
    ...byMode[0].minSpeed.values.slice(1).reverse().map(v => v.replace('秒', v.includes('/') ? '' : '"')),
    '1/10000','1/12800','1/16000'];
  const ref = speeds.indexOf('1/250'), first = speeds.indexOf('30"');
  const evOf = m => (m.ev.values.indexOf(read(m.ev)) - (m.ev.values.length - 1) / 2) / 3;
  function range(m) {
    if (!m.movie) {
      const electronic = on(silent) || read(shutterType) === '电子快门' || /^C[0-9]/.test(read(m.drive));
      return [exposureMode() === 'M' && on(setting('d7')) ? 2 : first,
        electronic ? speeds.length - 1 : speeds.indexOf(read(shutterType) === '电子前帘快门' ? '1/2000' : '1/8000')];
    }
    const fps = parseInt(read(m.quality).split('；')[1], 10);
    const slow = on(extended) && fps <= 60 && ['S','M'].includes(exposureMode()) && !angleSelected();
    const limit = slow ? 4 : ({ 24: 25, 120: 125, 240: 250 })[fps] || fps;
    return [speeds.indexOf('1/' + limit), speeds.length - 1];
  }
  function exposure(m, front, ticks, ring, whole) {
    const mode = exposureMode();
    if (!ring && read(lookup(m.swap.children, mode)) === '互换') front = !front;
    const delta = ticks * (whole || read(setting('b2')).startsWith('1EV') ? 3 : 1) * (!ring && checked(reversals[1]) ? -1 : 1);
    if (front && (mode === 'A' || mode === 'M')) {
      if (!on(m.locks[1])) state.aperture = stops[clamp(stops.indexOf(state.aperture) + delta, 0, stops.length - 1)];
    } else if (!front && (mode === 'M' || mode === 'S')) {
      if (on(m.locks[0]) && (!m.movie || mode === 'M')) return;
      if (angleActive(m)) {
        const index = Z63_ANGLES.indexOf(read(angle));
        const next = clamp(index + (checked(reversals[1]) ? -ticks : ticks), 0, Z63_ANGLES.length - 1);
        changes.set(angle, Z63_ANGLES[next]);
        version++;
        return;
      }
      const [min, max] = range(m);
      const special = !m.movie && mode === 'M';
      let index = speeds.indexOf(state.shutter);
      if (special && index < 2) index = min + index - 2;
      index = clamp(index + delta, special ? min - 2 : min, max);
      state.shutter = speeds[index < min ? index - min + 2 : index];
    } else if (!front && mode === 'P' && !m.movie && !whole) state.programShift += delta;
    else if (!ring && !whole && !m.movie && ['AUTO','P','S','A'].includes(mode) && read(setting('b3')) !== '关闭') compensate(m, ticks, true);
  }
  function isoNumber(value, movie) {
    if (value.startsWith('Hi')) return (movie ? 51200 : 64000) * 2 ** parseFloat(value.slice(3));
    if (value.startsWith('Lo')) return 100 * 2 ** -parseFloat(value.slice(3));
    return Number(value) || 100;
  }
  function captureRate(m) {
    const rate = read(m.quality).split('；')[1];
    const fps = parseInt(rate, 10) * (Number(rate.split('×')[1]?.[0]) || 1);
    return ({24:23.976, 30:29.97, 60:59.94, 120:119.88, 240:239.76})[fps] || fps;
  }
  // 与取景器共用固定参考场景（ISO 100、1/250 秒、f/4），不读取摄像头亮度。
  function meter() {
    switchUser();
    const m = byMode[+!!state.video], mode = exposureMode();
    state.exposureMode = mode;
    const degrees = angleActive(m) ? read(angle) : null;
    if (degrees) speedBeforeAngle ??= state.shutter;
    else if (speedBeforeAngle) { state.shutter = speedBeforeAngle; speedBeforeAngle = null; }
    state.shutterAngle = degrees;
    state.angleSeconds = degrees ? degrees / (360 * captureRate(m)) : null;
    const [min, max] = range(m), autoISO = auto(m);
    const fine = lookup(fineEV, read(m.metering));
    const ev = evOf(m), target = ev + (fine.values.indexOf(read(fine)) - 6) / 6;
    const base = m.movie && autoISO ? '100' : read(m.iso);
    const sixth = m.movie && fineEnabled() ? fineISOs.indexOf(base) : -1;
    const baseEV = sixth >= 0 ? sixth / 6 : Math.log2(isoNumber(base, m.movie) / 100);
    const ceiling = Math.max(baseEV, Math.log2(isoNumber(read(m.maxISO), m.movie) / 100));
    const light = ref + Math.round((baseEV - target) * 3);
    const long = !m.movie && mode === 'M' && ['Time', 'Bulb'].includes(state.shutter);
    let speed = clamp(speeds.indexOf(state.shutter), min, max), aperture = Math.max(0, stops.indexOf(state.aperture));
    if (mode !== 'P' || m.movie || !state.power || !Number.isFinite(state.programShift)) state.programShift = 0;
    const angleEV = degrees ? Math.log2(1 / (250 * state.angleSeconds)) : 0;
    if (mode === 'S') aperture = clamp(degrees ? Math.round((baseEV - target - angleEV) * 3) : light - speed, 0, 15);
    else if (mode !== 'M') {
      if (mode !== 'A') {
        const wide = clamp(light - max, 0, 15), narrow = clamp(light - min, 0, 15);
        const normal = clamp(3 + Math.round((light - ref) / 2), wide, narrow);
        aperture = clamp(normal - state.programShift, wide, narrow);
        if (mode === 'P' && !m.movie && state.power) state.programShift = normal - aperture;
      }
      speed = clamp(light - aperture, min, max);
      if (autoISO) {
        const threshold = read(m.minSpeed);
        const limit = m.movie ? min : threshold === '自动' ? ref + Math.round(3 * Math.log2((state.zoom || 24) / 250)) :
          speeds.indexOf(threshold.replace('秒', threshold.includes('/') ? '' : '"'));
        speed = clamp(Math.max(speed, Math.min(limit, light - aperture + Math.round(3 * (ceiling - baseEV)))), min, max);
      }
    }
    if (!long) state.shutter = degrees ? degrees + '°' : speeds[speed];
    state.aperture = stops[aperture];
    const tv = degrees ? angleEV : speed < first ? Math.log2(1 / (250 * parseFloat(state.shutter))) : (speed - ref) / 3;
    const needed = target + tv + aperture / 3;
    let actual = base;
    if (autoISO && !long && needed > baseEV + 1 / 6) {
      const goal = Math.min(needed, ceiling);
      const error = value => Math.abs(Math.log2(isoNumber(value, m.movie) / 100) - goal);
      actual = m.iso.values.filter(v => v !== '自动' && isoNumber(v, m.movie) <= 100 * 2 ** ceiling + .01)
        .reduce((a, b) => error(a) <= error(b) ? a : b, base);
    }
    state.iso = actual === '自动' ? 100 : Number(actual) || actual;
    state.autoISO = autoISO;
    state.ev = ev;
    state.meterEV = long ? 0 : (actual === base ? baseEV : Math.log2(isoNumber(actual, m.movie) / 100)) - needed;
  }
  const yellow = '#fcd527', black = '#040404', white = '#f9f9f9';
  const tabIcons = [
    'M-24 -10H-14L-8 -18H8L14 -10H24V18H-24Z M10 2A10 10 0 1 0 -10 2A10 10 0 1 0 10 2Z',
    'M-24 -14L-9 -4V-15H24V9H9L17 22H13L4 9V22H0V9L-7 22H-11L-4 9H-9V-2L-24 8Z',
    'M-23 23L-21 10L12 -23L24 -11L-9 21Z M-19 12L-20 19L-12 18Z',
    'M-25 -18H25V18H-25Z M-21 -14H21V14H-21Z M-8 -9V9L10 0Z',
    'M-5 -24A12 12 0 0 0 -5 -2V21Q0 27 5 21V-2A12 12 0 0 0 5 -24V-15L0 -12L-5 -15Z',
    'M-21 -12A24 24 0 0 0 9 22L8 18A20 20 0 0 1 -17 -8A5 5 0 1 0 -21 -12Z M21 12A24 24 0 0 0 -9 -22L-8 -18A20 20 0 0 1 17 8A5 5 0 1 0 21 12Z M-14 0A14 14 0 1 0 14 0A14 14 0 1 0 -14 0Z',
    'M-23 -18H11V-12H-23Z M-23 -7H11V-1H-23Z M-23 4H-12V10H-23Z M-10 7L-6 3L4 13L21 -5L25 -1L4 21Z',
  ].map(path => new Path2D(path));
  const category = ['#a45752', '#908636', '#58875a', '#32838a', '#3465a2', '#8565a3', '#ad6d82'];
  const symbols = new Map([['✓', new Path2D('M-16 1L-5 12L16 -14')], ['▷', new Path2D('M-10 -14L15 0L-10 14Z')],
    ['↩', new Path2D('M-5 -13L-17 -2L-5 9 M-16 -2H6C19 -2 19 14 6 14H0')]]);
  function text(c, value, x, y, width, color = white, size = 52, align = 'left') {
    if (symbols.has(value)) {
      c.save(); c.translate(align === 'center' ? x : x + width / 2, y - size * .38);
      c.scale(size / 50, size / 50); c.strokeStyle = color; c.lineWidth = 4; c.lineJoin = c.lineCap = 'round';
      c.stroke(symbols.get(value)); c.restore(); return;
    }
    c.fillStyle = color;
    c.textAlign = align;
    c.font = size + 'px "Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", sans-serif';
    c.fillText(value, x, y, width);
  }
  function railIcons(c) {
    c.fillStyle = '#2b2b2b';
    c.fillRect(0, 0, 102, 682);
    for (let i = 0; i < 7; i++) {
      c.save();
      c.translate(51, 51 + i * 96.7);
      if (i === tab) {
        c.fillStyle = rail ? yellow : '#ae4c06';
        c.beginPath();
        c.roundRect(-45, -46, 91, 91, 7);
        c.fill();
      }
      c.fillStyle = i !== tab ? '#a2a2a2' : rail ? black : white;
      c.fill(tabIcons[i], 'evenodd');
      if (i === 5) {
        c.beginPath();
        c.ellipse(0, 0, 6, 15, 0, 0, Math.PI * 2);
        c.moveTo(-14, -4); c.lineTo(14, -4); c.moveTo(-14, 4); c.lineTo(14, 4);
        c.strokeStyle = i !== tab ? '#2b2b2b' : rail ? yellow : '#ae4c06';
        c.lineWidth = 2.5;
        c.stroke();
      }
      c.restore();
    }
  }
  function short(row) {
    const value = read(row);
    if (row.name === '白平衡') return ({ '自动—保持白色(减少暖色)': 'A0', '自动—保持总体氛围': 'A1', '自动—保留暖色调颜色': 'A2' })[value] || value;
    if (row.name === '图像品质') return value.replace('JPEG/HEIF', '').replace('精细', 'FINE').replace('标准', 'NORM').replace('基本', 'BASIC');
    return ({ 'CFexpress/XQD卡插槽': 'XQD', 'SD卡插槽': 'SD', '单次AF': 'AF-S', '连续AF': 'AF-C', '全时AF': 'AF-F', '手动对焦': 'MF',
      '单张拍摄': 'S', '低速连拍': 'CL', '高速连拍': 'CH', '高速连拍(延长)': 'CH⁺', '大': 'L', '中': 'M', '小': 'S' })[value] || value;
  }
  function drawRow(c, page, index, y) {
    const row = page.rows[index], active = index === page.index, highlight = active && !rail;
    const disabled = disabledRow(row) || (!page.target && !page.restore && !page.slot && !saveUsers.children.includes(row) && !resetUsers.children.includes(row) && !row.children && !row.values && !row.value && !my.rows.includes(row) && !stack[0]?.adding);
    const primary = active ? black : disabled ? '#898989' : white;
    const secondary = active ? black : '#bebebe';
    c.fillStyle = highlight ? yellow : active ? '#8c8c8c' : '#222';
    c.fillRect(108, y, 899, rowHeight - 2.5);
    let x = 118;
    if (page.target || page.edit || page.choice || page.wb || page.balance || page.checklist) {
      const marked = page.edit ? page.from === index : page.wb ? row.values.includes(read(page.wb.wb)) :
        page.balance ? row.value === read(page.sub) : page.checklist ? checked(row) : row.name === read(page.target || page.choice);
      if (marked) text(c, '✓', 121, y + 61, 55, primary);
      x = 191;
    }
    const letter = /^([a-g])([0-9]+：| )/.exec(row.name);
    if (letter) {
      const prefix = letter[0].replace('：', '').trim();
      text(c, prefix, 126, y + 59, prefix.length * 31, active ? black : category[letter[1].charCodeAt(0) - 97]);
      x = 142 + 31 * prefix.length;
    }
    const value = page.wb ? read(wbSub(page.wb, row.name)).split('—').at(-1) : page.checklist ? '' : short(row);
    const choice = page.target || page.edit || page.balance || page.checklist || page.restore || page.slot;
    const room = value ? Math.min(284, Math.max(120, value.length * 47)) : 0;
    text(c, row.name.slice(letter?.[0].length || 0), x, y + 60, (choice ? 991 : 952 - room) - x, primary);
    if (!choice) {
      if (row.name === '语言(Language)') {
        c.lineWidth = 4; c.strokeStyle = secondary;
        c.beginPath(); c.roundRect(868, y + 30, 32, 31, 5); c.roundRect(887, y + 17, 37, 30, 5); c.stroke();
        text(c, '?', 877, y + 55, 14, secondary, 27);
        c.fillStyle = secondary; c.fillRect(900, y + 25, 17, 3); c.fillRect(904, y + 33, 13, 3);
      } else if (value) text(c, value, value.length < 4 ? 895 : 935, y + 59, room - 12, secondary, value.length > 6 ? 39 : 47, value.length < 4 ? 'center' : 'right');
      c.beginPath(); c.moveTo(979, y + 28); c.lineTo(993, y + 40); c.lineTo(979, y + 52);
      c.strokeStyle = secondary; c.lineWidth = 4; c.stroke();
    }
    if (changes.has(storage(row))) text(c, '*', 946, y + 48, 24, primary, 31);
  }
  const primary = lookup(photo.rows, '主插槽选择'), secondary = lookup(photo.rows, '第二插槽的功能');
  const tone = lookup(photo.rows, '色调模式');
  const pictureCodes = ['A', 'SD', 'NL', 'VI', 'MC', 'FM', 'DM', 'PT', 'RA', 'LS', 'FL'];
  const quickIcons = {
    picture: new Path2D('M-19 16V-16H19V16Z M-13 9V-5H-8V4H-3V-10H4V-4H8V0H14V9'),
    hand: new Path2D('M-20 -13Q-29 0 -20 13 M-26 -19Q-39 0 -26 19 M20 -13Q29 0 20 13 M26 -19Q39 0 26 19 M-9 16L-17 2Q-18 -4 -13 -1L-9 4V-13Q-9 -17 -6 -15V-17Q-6 -21 -2 -19V-21Q0 -25 3 -20V-17Q8 -20 9 -15V-12Q14 -16 14 -10V5L9 18H-8Z'),
    mic: new Path2D('M-15 1A15 15 0 0 0 15 1 M0 16V23 M-10 23H10 M-7 -15A7 7 0 0 1 7 -15V2A7 7 0 0 1 -7 2Z'),
    wind: new Path2D('M-31 -18H-10A6 6 0 1 0 -16 -24 M-34 -10H-13 M-32 -3H-17Q-9 -3 -13 4'),
    af: new Path2D('M-24 -17H-34V17H-24 M24 -17H34V17H24'),
    plane: new Path2D('M-4 -22Q0 -29 4 -22L5 -6L25 7V12L4 6L3 19L10 24V27L0 24L-10 27V24L-3 19L-4 6L-25 12V7L-5 -6Z'),
    controls: new Path2D('M-60 -12H-45L-40 -22H-18L-12 -12H1V21H-60Z M-12 4A7 7 0 1 0 -11.9 4 M15 -14H57 M15 1H57 M15 16H57'),
    card: new Path2D('M-21 24V-10L-9 -24H21V24Z'),
    matrix: new Path2D('M-30 -23H30V23H-30Z M-15 0A15 15 0 1 0 15 0A15 15 0 1 0 -15 0 M-24 -16L-13 -8 M24 -16L13 -8 M-24 16L-13 8 M24 16L13 8'),
  };
  function pictureCode(m) {
    const index = byMode[0].picture.children.findIndex(item => item.name === read(effective(m, 'picture')));
    return pictureCodes[index] || String(index - 10).padStart(2, '0');
  }
  function quickTile(c, row, m, ink, paper) {
    const value = short(row);
    const print = (s, x = 0, y = 19, width = 120, size = 54, color = ink) => {
      c.font = 'bold ' + size + 'px Arial, "Microsoft YaHei", sans-serif';
      c.textAlign = 'center'; c.fillStyle = color;
      c.fillText(s, x, y, width);
    };
    const icon = (path, x = 0, y = 0, filled = false) => {
      c.save(); c.translate(x, y);
      if (filled) c.fill(path, 'evenodd'); else c.stroke(path);
      c.restore();
    };
    const slot = (sd, x) => {
      if (sd) icon(quickIcons.card, x);
      else { c.fillRect(x - 25, -24, 50, 3); c.fillRect(x - 25, 21, 50, 3); }
      print(sd ? 'SD' : 'C/X', x, 12, sd ? 32 : 48, 32);
    };
    c.fillStyle = c.strokeStyle = ink;
    c.lineWidth = 4;
    if (row === m.picture) {
      icon(quickIcons.picture, -30);
      print(pictureCode(m), 26, 21, 58, 57);
    } else if (row.name === 'ISO感光度设定') {
      print(auto(m) ? 'ISO AUTO' : 'ISO', 0, -10, 132, 28);
      print(read(m.iso), 0, 35, 142, 46);
    } else if (row === m.ev) {
      print('±', -46, 17, 41, 46); print(read(m.ev), 21, 17, 96, 44);
    } else if (row === m.wb) {
      const wb = short(effective(m, 'wb'));
      c.fillRect(-56, -25, 43, 38);
      print('WB', -35, 5, 38, 30, paper);
      if (/^A[012]$/.test(wb)) {
        print('A', 12, 21, 35, 52); print(wb[1], 43, 21, 23, 34);
      } else print(({ 选择色温: 'K', 手动预设: 'PRE', 自然光自动适应: 'NAT' })[wb] || wb.replace('荧光灯—', '').replace('色荧光灯', ''), 31, 17, 77, 42);
    } else if (row.name === '图像品质') {
      print('QUAL', 0, -17, 73, 22);
      print(value, 0, 32, value.startsWith('RAW+') ? 147 : 104, 51);
    } else if (row === m.size) {
      print(read(tone) === 'HLG' ? 'HEIF' : 'JPEG', 0, -17, 72, 22);
      c.strokeRect(-19, -4, 39, 29); c.fillRect(-13, 2, 39, 29);
      print(value, 7, 27, 31, 29, paper);
    } else if (row.name === '画面尺寸/帧频') {
      const [dimensions, speed] = value.split('；');
      const [fps, slow] = speed.split('p');
      for (let x = -63; x < 8; x += 9) { c.fillRect(x, -29, 6, 5); c.fillRect(x, 24, 6, 5); }
      print(dimensions.split('×')[1], -29, 15, 71, 42);
      print(slow ? slow.split(' ')[1] : 'P', 34, -6, 44, 26);
      c.fillRect(14, -2, 44, 33); print(fps, 36, 26, 39, 31, paper);
    } else if (row.name === '音频输入灵敏度') {
      icon(quickIcons.mic, -31); print(({ 自动: 'A', 手动: 'M', 麦克风关闭: 'OFF' })[value], 24, 19, 67);
    } else if (row.name.startsWith('AF区域模式')) {
      const area = read(m.area), subject = read(m.subject);
      const caption = area === '3D跟踪' ? '3D' : area === '对象跟踪AF' ? 'TR' : area === '自动区域AF' ? 'AUTO' : '';
      const showSubject = subject !== '自动' && /宽区域|跟踪|自动区域/.test(area);
      if (showSubject) c.translate(0, -13);
      icon(quickIcons.af);
      if (caption) print(caption, 0, 11, 52, 31);
      else if (area.includes('(')) print((area.startsWith('宽') ? 'W' : 'D') + area.split('(')[1].slice(0, -1), 0, 11, 51, 30);
      else if (area === '微点AF') c.fillRect(-3, -3, 6, 6);
      else c.strokeRect(-8, -10, 16, 20);
      if (showSubject) { print(subject === '拍摄对象侦测关闭' ? 'OFF' : subject, 0, 47, 112, 25); c.translate(0, 13); }
    } else if (row === m.vr || row.name === '电子减震') {
      const vr = row === m.vr ? read(effective(m, 'vr')) : value;
      icon(quickIcons.hand, -39);
      if (row !== m.vr) print('e', -19, -16, 24, 31);
      print(({ Normal: 'ON', Sport: 'SPT', 关闭: 'OFF' })[vr] || vr, 33, 20, 68, 54);
    } else if (row.name.includes('自定义控制')) {
      icon(quickIcons.controls, 0, 0, true); icon(quickIcons.controls);
    } else if (row === m.metering) {
      if (value === '矩阵测光') icon(quickIcons.matrix);
      else {
        c.beginPath(); c.arc(0, 0, 6, 0, 2 * Math.PI); c.fill();
        if (value === '中央重点测光') { c.beginPath(); c.arc(0, 0, 21, 0, 2 * Math.PI); c.stroke(); }
        if (value === '亮部重点测光') print('★', 24, -6, 29, 27);
      }
    } else if (row.name === '降低风噪' || row.name === '飞行模式') {
      if (row.name === '飞行模式') icon(quickIcons.plane, -41, 0, true);
      else { icon(quickIcons.mic, -30, 6); icon(quickIcons.wind, -35, 7); }
      print(value, 28, 20, 69);
    } else if (row.name === '查看存储卡信息') {
      const sd = short(primary) === 'SD';
      slot(sd, -50); slot(!sd, 50);
      print(read(secondary) === '额外空间' ? '▶' : read(secondary) === '备份' ? '=' : '+', 0, 11, 32, 33);
    } else if (row.name === '目标位置') slot(value === 'SD', 0);
    else {
      print(row.name, 0, -10, 143, 26);
      print(value || '···', 0, 33, 145, 40);
    }
  }
  function drawTiles(c, m, selected = -1) {
    c.fillStyle = '#606060'; c.fillRect(0, gridTop, 1024, gridBottom - gridTop);
    m.quick.forEach((row, i) => {
      const x = i % columns * tileWidth, y = gridTop + Math.floor(i / columns) * tileHeight;
      const active = i === selected, paper = active ? yellow : selected < 0 ? black : '#171717';
      c.fillStyle = paper; c.fillRect(x + 1.5, y + 1.5, tileWidth - 3, tileHeight - 3);
      c.save(); c.translate(x + tileWidth / 2, y + tileHeight / 2);
      quickTile(c, row, m, active ? black : white, paper);
      c.restore();
    });
  }
  function drawQuick(c, page) {
    c.save();
    c.lineJoin = 'round'; c.lineCap = 'round'; c.textAlign = 'center';
    c.font = 'bold 50px "Microsoft YaHei", "PingFang SC", sans-serif';
    c.lineWidth = 7; c.strokeStyle = black; c.fillStyle = white;
    const caption = selected().name.replace(/^[fg]2：/, '');
    c.strokeText(caption, 512, gridTop - 21, 975);
    c.fillText(caption, 512, gridTop - 21, 975);
    drawTiles(c, page.grid, page.index);
    c.fillStyle = '#171717'; c.fillRect(680, 610, 142, 62); c.fillRect(832, 610, 176, 62);
    c.fillStyle = '#eee'; c.beginPath(); c.roundRect(689, 616, 58, 49, 9); c.fill();
    c.font = 'italic bold 47px Georgia, serif'; c.fillStyle = black; c.fillText('i', 718, 657, 48);
    text(c, '↩', 783, 662, 60, white, 57, 'center');
    c.strokeStyle = white; c.lineWidth = 3;
    c.beginPath(); c.roundRect(840, 622, 62, 38, 19); c.stroke();
    text(c, 'OK', 871, 652, 53, white, 28, 'center');
    text(c, '设定', 955, 660, 92, white, 43, 'center');
    c.restore();
  }
  const indicatorIcons = {
    touch: new Path2D('M-25 -20H25V20H-25Z M-11 19L-17 4Q-17 -2 -11 2L-6 7V-13Q-6 -19 0 -14V-4L14 0V11L10 19'),
    level: new Path2D('M-26 -20H26V20H-26Z M-25 0H-6V-5H6V0H25 M0 -18V-12 M0 12V18'),
    histogram: new Path2D('M-26 -20H26V20H-26Z M-22 15V8L-12 -3L-7 4L5 -13L14 0L22 -4V15Z'),
    grid: new Path2D('M-26 -20H26V20H-26Z M-9 -20V20 M9 -20V20 M-26 -7H26 M-26 7H26'),
    center: new Path2D('M-26 -20H26V20H-26Z M-13 0H13 M0 -13V13'),
    circle: new Path2D('M-26 -20H26V20H-26Z M-14 0A14 14 0 1 0 14 0A14 14 0 1 0 -14 0'),
  };
  function drawChecks(c, page, preview) {
    const screen = page.screen || selected();
    const movie = page.checks.name.startsWith('g'), m = byMode[+movie];
    c.save();
    c.fillStyle = black; c.fillRect(0, 0, 1024, 682);
    c.fillStyle = '#242424'; c.fillRect(0, 0, 1024, 80); c.fillRect(0, 604, 1024, 78);
    if (page.screen) text(c, page.title, 14, 60, 900, white, 48);
    else {
      text(c, page.title.split('：')[0], 10, 60, 61, movie ? '#d496ed' : '#58d7ea', 48);
      text(c, page.title.split('：')[1], 79, 60, 837, white, 48);
    }
    text(c, '↩', 971, 60, 72, white, 56, 'center');
    text(c, selected().name + (screen.info ? '　信息显示' : ''), 14, 147, 664, white, 47);
    if (preview) {
      const evf = page.checks.name.includes('取景器');
      const scale = evf ? 340 / 216 : 510 / 300;
      c.save(); c.translate(349 - 150 * scale, 216); c.scale(scale, scale);
      c.beginPath(); c.rect(0, 0, 300, evf ? 216 : 200); c.clip();
      preview(movie, evf, m.screens[+evf].indexOf(screen));
      c.restore();
    }
    for (let j = 0; j < 5 && page.first + j < page.rows.length; j++) {
      const i = page.first + j, row = page.rows[i], y = listY + j * listHeight;
      const active = i === page.index, ink = active ? black : white;
      c.fillStyle = active ? yellow : '#222'; c.fillRect(listX, y, 311, listHeight - 3);
      c.strokeStyle = ink; c.lineWidth = 5;
      if (page.screen || i) c.strokeRect(listX + 17, y + 17, 46, 46);
      if (checked(row)) {
        c.beginPath(); c.moveTo(listX + 24, y + 38); c.lineTo(listX + 37, y + 51); c.lineTo(listX + 58, y + 29); c.stroke();
      }
      if (indicatorIcons[row.key]) {
        c.save(); c.translate(listX + 181, y + 40); c.lineWidth = 4; c.stroke(indicatorIcons[row.key]); c.restore();
      } else {
        const name = row.key === 'basic' ? 'SIMPLE' : row.key === 'detail' ? 'DETAIL' : row.name;
        text(c, name, listX + 89, y + 59, 207, ink, 46);
      }
      if (!page.screen && !row.info) text(c, '›', 969, y + 59, 26, ink, 55);
    }
    c.fillStyle = white;
    if (page.rows.length > 5) c.fillRect(1011, listY + listHeight * 5 * page.first / page.rows.length, 9, listHeight * 25 / page.rows.length);
    const hint = page.screen ? '勾选显示项目' : screen.info ? '固定信息页' : '▶ 自定义显示';
    text(c, hint, 17, 657, 505, white, 38);
    text(c, !page.screen && page.index === 0 ? '始终启用' : 'OK 设定', 675, 657, 231, white, 38, 'center');
    text(c, 'MENU 完成', 909, 657, 205, white, 37, 'center');
    c.restore();
  }
  const controlCodes = { '释放模式/保护按钮': 'CL', '曝光补偿按钮': '±', 'ISO感光度按钮': 'ISO', '视频录制按钮': '●',
    '竖拍Fn按钮': 'V Fn', '竖拍AF-ON按钮': 'V AF', '竖拍多重选择器中央': 'V OK', '镜头记忆设定按钮': 'MEM',
    '镜头Fn按钮': 'L-Fn', '镜头Fn2按钮': 'L-Fn2', '镜头Fn环(逆时针)': 'Fn−', '镜头Fn环(顺时针)': 'Fn+',
    '照明器按钮': 'LCD', '快门释放按钮': 'S', '副选择器中央': '◎', '播放按钮': '▷', '指令拨盘': '拨盘', '镜头控制环': '环' };
  const roleCodes = { 白平衡: 'WB', '对焦模式/AF区域模式': 'AF / [+]', 曝光补偿: '±', 释放模式: 'S / CL',
    '切换即时取景信息显示': 'DISP', '即时取景信息显示关闭': 'DISP−', 'AE/AF锁定': 'AE-L', '选择中央对焦点': 'RESET',
    '与AF-ON按钮相同': 'AF-ON', '播放': '▷', '拍摄视频': '● REC', ISO感光度: 'ISO', 'LCD照明': 'LCD', 无: 'OFF' };
  function drawControls(c, page) {
    const row = selected(), role = read(row);
    c.save();
    c.fillStyle = black; c.fillRect(0, 0, 1024, 682);
    c.fillStyle = '#2b2b2b'; c.fillRect(0, 0, 1024, 80);
    text(c, page.title.slice(0, 2), 10, 59, 59, '#d496ed', 48);
    text(c, page.title.slice(3), 75, 59, 810, white, 48);
    c.lineWidth = 3; c.strokeStyle = '#aaa'; c.beginPath(); c.roundRect(928, 7, 85, 65, 7); c.stroke();
    text(c, '↩', 972, 58, 72, white, 56, 'center');
    text(c, row.name, 9, 147, 960, white, 48);
    text(c, role || '指令拨盘', 9, 228, 963, white, 50);
    // 前、后、顶视图只标当前机身上的控制，附件不虚构定位点。
    c.lineWidth = 4; c.strokeStyle = '#ababab';
    const rect = (x, y, w, h, r) => { c.beginPath(); c.roundRect(x,y,w,h,r); c.stroke(); };
    const circle = (x,y,r) => { c.beginPath(); c.arc(x,y,r,0,2*Math.PI); c.stroke(); };
    const name = row.name.replace('按钮','');
    const rear = { 'AF-ON':[368,365], DISP:[388,434], OK:[393,507], 播放:[190,348], '副选择器中央':[436,399], '释放模式/保护':[126,348] };
    const top = { '曝光补偿':[398,450], 'ISO感光度':[352,452], '视频录制':[312,434], '照明器':[396,399], '快门释放':[375,376], '指令拨盘':[402,509] };
    const pos = rear[name] || top[name] || ({Fn1:[213,435],Fn2:[213,487]})[name];
    if (top[name]) {
      rect(86,345,374,184,35); rect(190,294,125,111,25); circle(139,418,38);
      rect(265,469,95,48,7); circle(375,376,25); rect(378,492,56,32,6);
      for (const [x,y] of Object.values(top).slice(0,3)) circle(x,y,13);
    } else {
      if (rear[name]) {
        rect(87,344,375,204,24); rect(228,301,132,63,18);
        rect(113,376,222,150,6); rect(246,314,94,37,6); circle(393,507,38);
        for (const [x,y] of Object.values(rear)) circle(x,y,12);
      } else {
        c.stroke(new Path2D('M98 533V372Q96 352 114 345L181 331H244L270 299L289 289H364L382 299L403 333H435Q453 335 452 352L444 516L413 536H107Z M111 390H184L191 536M101 364H212L212 385H102 M129 353L166 344L181 355H129Z M421 373H446 M426 392H444'));
        c.fillStyle = black; c.beginPath(); c.arc(330,449,116,0,2*Math.PI); c.fill();
        circle(330,449,116); circle(330,449,103); circle(330,449,91); circle(330,449,68);
        text(c, 'Nikon', 330, 322, 83, '#ddd', 25, 'center');
        rect(201,416,23,36,8); rect(201,469,23,36,8);
      }
    }
    if (pos) { c.fillStyle = yellow; c.beginPath(); c.roundRect(pos[0]-10,pos[1]-14,20,28,6); c.fill(); }
    for (let j = 0; j < 10 && j + page.first < page.rows.length; j++) {
      const index = page.first + j, item = page.rows[index], active = page.index === index;
      const x = 545 + (j % 2) * 230, y = 248 + Math.floor(j / 2) * 85;
      const ink = active ? black : white, paper = active ? yellow : '#222';
      c.fillStyle = paper; c.fillRect(x, y, 226, 81);
      c.fillStyle = ink; c.beginPath(); c.roundRect(x + 7, y + 15, 62, 51, 7); c.fill();
      text(c, controlCodes[item.name] || item.name.replace('按钮',''), x + 38, y + 53, 57, paper, 32, 'center');
      text(c, roleCodes[read(item)] || read(item) || '···', x + 148, y + 59, 138, ink, 46, 'center');
    }
    const n = Math.ceil(page.rows.length / 2);
    c.fillStyle = '#ddd'; c.fillRect(1011, 248 + page.first / 2 * 425 / n, 9, 425 * 5 / n);
    c.lineWidth = 3; c.strokeStyle = '#777'; rect(12,610,217,61,7); rect(245,610,181,61,7);
    text(c, 'MENU 完成', 21, 656, 199, white, 39);
    text(c, '删除 重设', 254, 656, 163, row.values || row.children ? white : '#888', 38);
    c.restore();
  }
  function drawSwap(c, page) {
    c.fillStyle = black; c.fillRect(0, 0, 1024, 682);
    c.fillStyle = '#2b2b2b'; c.fillRect(0, 0, 1024, 80); c.fillRect(0, 602, 1024, 80);
    text(c, page.title, 18, 58, 880, white, 48); text(c, '↩', 972, 58, 72, white, 56, 'center');
    text(c, '拍摄模式', 18, 202, 207, white, 44);
    text(c, '副指令拨盘', 18, 337, 207, white, 41);
    text(c, '主指令拨盘', 18, 496, 207, white, 41);
    const w = 768 / page.rows.length;
    page.rows.forEach(({ name }, j) => {
      const x = 239 + j * w, active = page.index === j, ink = active ? black : white;
      const codes = [name === 'A' || name === 'M' ? 'Av' : '–', name === 'P' ? 'P*' : name === 'A' ? '–' : 'Tv'];
      if (page.draft[j] === '互换') codes.reverse();
      c.fillStyle = active ? yellow : '#262626'; c.fillRect(x,132,w-4,418);
      for (const [k, v] of [name,...codes].entries()) text(c, v, x + w / 2 - 2, [204,342,501][k], w-18, ink, 59, 'center');
    });
    text(c, '左右选择模式　上下互换拨盘', 19, 658, 730, white, 38);
    text(c, 'OK 确定', 898, 658, 195, white, 43, 'center');
  }
  function draw(c, preview) {
    const page = current();
    if (page.grid) drawQuick(c, page);
    else if (page.swap) drawSwap(c, page);
    else if (page.controls) drawControls(c, page);
    else if (page.checks) drawChecks(c, page, preview);
    else {
      c.fillStyle = '#000'; c.fillRect(0, 0, 1024, 682);
      railIcons(c);
      c.fillStyle = '#2b2b2b'; c.fillRect(108, 0, 916, 80);
      text(c, page.title, 519, 59, 750, white, 52, 'center');
      if (stack.length) text(c, '‹', 122, 57, 40, '#ddd', 64);
      for (let i = 0; i < 7 && page.first + i < page.rows.length; i++) {
        drawRow(c, page, page.first + i, 82 + rowHeight * i);
      }
      if (page.rows.length > 7) {
        const h = Math.max(32, 600 * 7 / page.rows.length);
        c.fillStyle = '#ccc'; c.beginPath();
        c.roundRect(1010, 82 + (600 - h) * page.first / (page.rows.length - 7), 11, h, 6); c.fill();
      }
    }
    if (message) {
      c.fillStyle = '#000a'; c.fillRect(0, 0, 1024, 682);
      c.fillStyle = '#303030'; c.fillRect(106, 182, 822, 317);
      text(c, selected().name, 517, 247, 760, white, 45, 'center');
      text(c, message, 517, 346, 748, white, 48, 'center');
      c.fillStyle = yellow; c.fillRect(434, 398, 166, 70);
      text(c, '确定', 517, 451, 151, black, 45, 'center');
    }
  }
  return {
    input, touch, scroll, draw, reset, close, role, dial, adjustment, adjustHeld, meter,
    get controls() { return !!current().controls; },
    get shortcutKey() { return mode; },
    reassigned(key) { const row = byMode[+!!state.video].buttons[key]; return !!row && changes.has(row); },
    get sticky() { return on(setting('f7')); },
    get shutterAF() { return read(setting('a6')) !== '仅AF-ON按钮'; },
    get wrapPoints() { return on(setting('a9')); },
    get pointLocked() { const m = byMode[+!!state.video]; return on(m.locks[2]) && read(m.area) !== '自动区域AF'; },
    powerOff() {
      const m = byMode[0];
      if (m.restoreEV) set(m.ev, m.restoreEV);
      m.restoreEV = null;
      state.programShift = 0;
    },
    setup() {
      chooseTab(4);
      select(tabs[4], setup.rows.findIndex(row => row.name === '语言(Language)'));
      version++;
    },
    get visible() { return !!mode; },
    get grid() { return !!current().grid; },
    get version() { return version; },
    get title() { return mode ? current().title : ''; },
    get label() { return mode ? [current().title, rail ? '' : selected().name, message || current().draft?.[current().index] || read(selected())].filter(Boolean).join(' · ') : ''; },
    get muted() { return read(silent) === 'ON'; },
    get brightness() { return Number(read(brightness)); },
    get review() { return read(immediate) !== '关闭'; },
    get smallFinder() { return read(finderSize) === '小'; },
    get monitorModes() { return monitorModes.children.filter(checked).map(row => row.name); },
    get dockedOnly() { return read(autoSwitch) === '开启(显示屏归位时)'; },
    drawInfoTiles(c) { drawTiles(c, byMode[0]); },
    displayPages(movie, evf) {
      return byMode[+movie].screens[evf ? 1 : 0].flatMap((row, index) => checked(row) ? [index] : []);
    },
    indicators(movie, evf, page) {
      const screens = byMode[+movie].screens[evf ? 1 : 0];
      if (state.infoHidden && !mode) return {};
      return indicators(screens[page] || screens[0]);
    },
    play(sound, kind) {
      if (read(silent) === 'ON') return;
      if (kind === 'shutter') {
        if (read(sounds[0]) === 'ON') sound(kind, Number(read(sounds[1])) / 4, 1 + .12 * (read(sounds[2]).charCodeAt(5) - 65));
      } else if (kind === 'beep') {
        if (read(sounds[3]) !== '关闭') sound(kind, Number(read(sounds[4])) / 3, read(sounds[5]) === '低' ? 1 : 1.35);
      } else sound(kind);
    },
    shooting(movie) {
      const m = byMode[+movie];
      const iso = read(m.iso), quality = short(m.quality);
      return { iso: Number(iso) || iso, quality, size: short(m.size),
        exposureMode: exposureMode(), shutterAngle: angleActive(m) ? read(angle) : null,
        fineISO: !!movie && fineEnabled() && !auto(m),
        af: short(m.focus), area: read(m.area), wb: short(effective(m, 'wb')), grid: read(m.grid),
        metering: read(m.metering), vr: read(effective(m, 'vr')), drive: read(m.drive),
        picture: read(effective(m, 'picture')), pictureCode: pictureCode(m), centerArea: read(centerArea),
        autoISO: auto(m), imageArea: read(m.imageArea), ev: evOf(m), wbLabel: wbLabel(m), wbFine: wbCorrection(m),
        reverseIndicators: read(setting('f8')).startsWith('+'),
        kelvin: parseInt(read(read(m.wb) === '与照片设定相同' ? byMode[0].temp : m.temp), 10),
        preset: read(read(m.wb) === '与照片设定相同' ? byMode[0].preset : m.preset),
        driveOption: read(driveSub(m)), shutterLocked: on(m.locks[0]), apertureLocked: on(m.locks[1]),
        zoomDial: read(m.zoomDial) === '变焦',
        format: read(m.format), rate: movie ? quality.split('；')[1] || '' : '',
        adl: read(m.adl), shutterType: movie ? '' : read(shutterType),
        liveSettings: movie ? '显示设定效果' : read(liveSettings), levelType: read(levelType),
        redFrame: !!movie && read(redFrame) === 'ON', brightnessType: movie ? read(brightnessType) : '直方图',
        silent: read(silent) === 'ON', subject: read(m.subject), touch: read(touchControl) };
    },
  };
}
