// The camera controls change the on-screen simulation. Only the camera toggle requests a device.
function createCameraControls(state, displays, refresh, showRear, actuate) {
  const menu = createCameraMenu(state), sound = createCameraSound();
  const media = createCamera(reason => {
    if (reason === 'frame') {
      if (state.power && !state.playback && !state.flash && (!menu.visible || menu.grid) && !cut) {
        displays.update(state, ui, true);
        draw(true);
      }
    } else {
      if (reason === 'state') {
        // Browsing photos can replace media.message while permission is pending.
        notice = media.active && pendingNotice ? '' : media.message;
        pendingNotice = media.pending ? media.message : '';
        if (!media.active) {
          clearFlash();
          if (!media.pending) state.recording = false;
        }
        if (cut) return; // sync() is already handling the switch to the cutaway.
      }
      refresh();
      draw();
    }
  });
  let muted = false, notice = '', pendingNotice = '', blackout = 0;
  function effect(kind) {
    if (!muted) menu.play(sound, kind);
  }
  const pages = [0, 0, 0, 0]; // Photo LCD, photo finder, movie LCD, movie finder.
  const screenIndex = () => (state.video ? 2 : 0) + (state.finderLit ? 1 : 0);
  let playbackInfo = true, recordingTimer = 0, focusTimer = 0;
  // Eye proximity is simulated by tapping the eyepiece. The monitor button chooses the routing.
  let wakeTimer, wakeEnabled = false, lastFocus = false;
  function routeDisplays() {
    const choices = menu.monitorModes;
    if (!choices.includes(state.monitorMode)) state.monitorMode = choices[0];
    const finderOnly = state.monitorMode === '仅取景器';
    const priority = !state.video && state.monitorMode.startsWith('优先考虑取景器');
    state.eyeAllowed = finderOnly || (state.monitorMode !== '仅显示屏' && !(menu.dockedOnly && state.screen > .01));
    const autoWake = state.power && !cut && !state.video && state.eyeAllowed && (finderOnly || state.monitorMode === '优先考虑取景器(2)');
    if (autoWake !== wakeEnabled || (autoWake && state.focus && !lastFocus)) {
      clearTimeout(wakeTimer);
      wakeTimer = autoWake ? setTimeout(() => { wakeTimer = 0; refresh(); draw(); }, 3000) : 0;
    }
    wakeEnabled = autoWake;
    lastFocus = state.focus;
    const browsing = menu.visible || state.playback;
    state.finderLit = state.power && !cut && (state.evf || (finderOnly && (browsing || state.video)) || (!browsing && !!wakeTimer));
    state.inward = state.screen <= .01 && state.tilt < -Math.PI / 2;
    state.lcdBlank = state.inward || finderOnly || state.evf || (priority && state.eyeAllowed && !browsing);
  }
  let held = null, lastVideo = state.video, lastMode = state.mode, latchTimer = 0;
  function clearHold() {
    clearTimeout(latchTimer);
    if (held?.action === 'AF-ON') state.focus = false;
    held = null;
    state.held = state.adjustment = '';
  }
  function latch() {
    clearTimeout(latchTimer);
    held.latched = true;
    latchTimer = setTimeout(() => { clearHold(); refresh(); draw(); }, 30000);
  }
  function nextDisplay() {
    clearHold();
    state.infoHidden = false;
    if (menu.visible) return live();
    if (state.playback) { playbackInfo = !playbackInfo; return; }
    const available = menu.displayPages(state.video, state.finderLit);
    const index = available.indexOf(state.display);
    pages[screenIndex()] = available[(index + 1) % available.length];
  }
  function sync() {
    if (cut && (media.active || media.pending || state.flash || state.playback || menu.visible)) off();
    if (state.video !== lastVideo || state.mode !== lastMode || !state.power || cut) {
      clearHold();
      state.programShift = 0;
      lastVideo = state.video;
      lastMode = state.mode;
    }
    menu.meter();
    state.held = held?.key || '';
    state.adjustment = held ? menu.adjustment(held.action) : '';
    routeDisplays();
    const slot = screenIndex();
    if (!menu.displayPages(state.video, state.finderLit).includes(pages[slot])) pages[slot] = 0;
    state.display = state.playback ? Number(!playbackInfo) : pages[slot];
    if (cut) state.recording = false;
    if (state.recording && !recordingTimer) {
      const start = performance.now();
      recordingTimer = setInterval(() => {
        state.seconds = Math.floor((performance.now() - start) / 1000);
        displays.update(state, ui); draw(true);
      }, 1000);
    } else if (!state.recording && recordingTimer) {
      clearInterval(recordingTimer);
      recordingTimer = state.seconds = 0;
    }
    const visible = state.power && !cut, active = media.active || media.pending;
    const listening = !muted && !menu.muted;
    audioToggle.setAttribute('aria-pressed', listening);
    audioToggle.title = menu.muted ? '请在设定菜单中关闭静音模式' : listening ? '关闭音效' : '开启音效';
    menuToggle.setAttribute('aria-pressed', visible && menu.visible);
    cameraToggle.setAttribute('aria-pressed', active);
    cameraToggle.textContent = media.pending ? '取消授权请求' : media.active ? '关闭摄像头' : '开启摄像头';
    review.hidden = savePhoto.hidden = !media.count;
    review.textContent = state.playback ? '取景' : '回放';
    review.setAttribute('aria-pressed', state.playback);
    lcdZoom.hidden = !visible || state.lcdBlank;
    shoot.hidden = !media.active;
    let status = state.adjustment || notice || pendingNotice;
    if (state.recording && !state.adjustment) status = '模拟录像 · 不录音或保存视频 · R 停止';
    if (!status && visible && menu.visible) status = innerWidth < 620 ? '点选项目 · 滑动浏览 · 点标题返回' : '方向键选择　Enter 确认　Esc 返回　I 快捷菜单';
    if (!status && media.count) status = '本机暂存 ' + media.count + ' 张 · 关闭页面前请下载';
    if (!status && media.active) status = '画面仅在本机处理 · 空格拍照 · P 回放';
    if (status !== uiStatus.textContent) uiStatus.textContent = status;
    const label = !visible ? '' : state.inward && !state.evf ? '屏幕朝内' : menu.label || state.adjustment || (state.playback ? media.current?.name || '尚无照片' : state.evf ? '取景器' : state.lcdBlank ? state.monitorMode : '取景');
    if (screenLabel.textContent !== label) screenLabel.textContent = label;
  }
  function live() {
    clearHold();
    menu.close();
    state.deleting = state.playback = state.confirm = false;
    state.photoZoom = 1;
    notice = '';
  }
  function clearFlash() {
    clearTimeout(blackout);
    state.flash = false;
  }
  function off(reset = false) {
    clearFlash();
    live();
    menu.powerOff();
    state.liveZoom = 1;
    state.infoHidden = false;
    clearTimeout(focusTimer);
    state.touchFocus = false;
    if (reset) { menu.reset(); pages.fill(0); playbackInfo = true; }
    media.stop();
  }
  function focus(source = state.pressed) {
    if (source === 'AF-ON' && held?.key === source) return;
    live();
    if (source === 'Shutter release' && !menu.shutterAF) return;
    state.focus = true;
    if (!state.detached && !state.manual && menu.shooting(state.video).af !== 'MF') effect('beep');
  }
  function capture() {
    if (media.pending) {
      notice = '正在申请摄像头权限，未拍摄，请授权后重试';
      return;
    }
    clearFlash();
    if (media.active && !media.capture()) {
      notice = '拍摄失败，' + (notice || '当前没有可用画面，请稍后重试');
      return;
    }
    live();
    if (!media.active) notice = '仅模拟快门，未保存照片。实拍请先开启摄像头';
    effect('shutter');
    state.flash = true;
    blackout = setTimeout(() => {
      state.flash = false;
      refresh();
      draw();
    }, 88);
    if (media.active && menu.review) state.playback = true;
  }
  function browse(delta) {
    if (!media.count || state.deleting) return;
    state.photoZoom = 1;
    media.browse(delta);
  }
  const directions = { Up: [0, -1], Down: [0, 1], Left: [-1, 0], Right: [1, 0] };
  function point(x, y) {
    if (menu.pointLocked) return;
    state.touchFocus = false;
    state.fx = Math.max(15, Math.min(x, 704));
    state.fy = Math.max(15, Math.min(y, 467));
  }
  function hold(key) {
    const action = menu.role(key);
    if (!state.power || cut || !action || action === '拍摄视频') return false;
    if (['AF-ON', 'Display', 'OK', 'Playback'].includes(key) &&
        (menu.visible || state.playback || state.deleting || !menu.reassigned(key))) return false;
    if (state.deleting || state.playback && !['ISO', 'Exposure compensation'].includes(key)) return true;
    if (state.playback) { live(); return true; }
    if (held?.key === key) {
      if (held.latched) clearHold();
      return true;
    }
    if (action === '无') return true;
    const closing = menu.shortcutKey === key;
    if (action === 'AF-ON') focus(key);
    else live();
    held = { key, action, turned: closing, latched: false };
    state.held = key;
    state.adjustment = menu.adjustment(action);
    return true;
  }
  function tap(key, action) {
    if (action === '选择中央对焦点') point(359.5, 241);
    else if (action === '切换即时取景信息显示') nextDisplay();
    else if (action === '即时取景信息显示关闭') state.infoHidden = !state.infoHidden;
    else if (action === '播放') { live(); state.playback = true; }
    else if (action !== 'AF-ON' && !menu.input(key, state.video)) notice = action;
  }
  function release(key, cancel = false) {
    if (held?.key !== key) return false;
    const { action, turned } = held;
    const single = ['选择中央对焦点', '切换即时取景信息显示', '即时取景信息显示关闭', '播放', 'AF-ON'].includes(action);
    if (!cancel && menu.sticky && !single) { latch(); return true; }
    clearHold();
    if (!cancel && !turned && state.power && !cut) tap(key, action);
    return true;
  }
  function dial(name, ticks) {
    const ring = name === 'Control ring', front = name === 'Front command dial';
    if (!ring && !front && name !== 'Main command dial') return false;
    if (!state.power || cut || state.deleting || !Number.isInteger(ticks) || !ticks) return true;
    notice = '';
    if (state.playback) { if (!ring) browse(ticks); return true; }
    if (menu.visible && !menu.grid) { if (!ring) menu.scroll(ticks); return true; }
    if (ring && menu.grid) return true;
    if (!held && !menu.visible && front && state.liveZoom > 1 && menu.shooting(state.video).zoomDial) {
      zoomLive(ticks); return true;
    }
    if (held && !ring) {
      held.turned = true;
      if (held.latched) latch();
    }
    menu.dial(ring ? menu.role(name) : held?.action, front || ring, ticks, ring);
    menu.meter();
    if (held) state.adjustment = menu.adjustment(held.action);
    return true;
  }
  function zoomLive(ticks) {
    state.liveZoom = Math.max(1, Math.min(16, (state.liveZoom || 1) * 2 ** ticks));
    notice = state.liveZoom > 1 ? '取景放大　×' + state.liveZoom : '';
  }
  function input(key) {
    notice = '';
    if (held && key in directions && menu.adjustHeld(held.action, ...directions[key])) {
      held.turned = true;
      if (held.latched) latch();
      state.adjustment = menu.adjustment(held.action);
      return;
    }
    if (hold(key)) { release(key); return; }
    if (held) {
      clearHold();
      if (key === 'Back') return;
    }
    if (key === 'Shutter release') capture();
    else if (key === 'Playback') {
      const start = !state.playback;
      live();
      state.playback = start;
    } else if (['Menu', 'Quick menu'].includes(key)) {
      state.playback = state.deleting = state.confirm = false;
      menu.input(key, state.video);
    } else if (state.deleting) {
      if (key in directions) state.confirm = !state.confirm;
      else if (key === 'OK' || key === 'Back' || key === 'Delete') {
        const remove = key === 'OK' && state.confirm;
        state.deleting = state.confirm = false;
        if (remove) { state.photoZoom = 1; media.remove(); }
      }
    } else if (menu.visible) {
      if (key === 'Zoom in' || key === 'Zoom out') menu.scroll(key === 'Zoom in' ? -7 : 7);
      else if (key in directions || ['OK', 'Back', 'Home', 'End', 'PageUp', 'PageDown'].includes(key) || key === 'Delete' && menu.controls) menu.input(key, state.video);
    } else if (state.playback) {
      if (key === 'Back') live();
      if (key === 'Delete' && media.count) { state.deleting = true; state.confirm = false; }
      if (key in directions) browse(['Right', 'Down'].includes(key) ? 1 : -1);
      if (key === 'Zoom in' || key === 'Zoom out') state.photoZoom = Math.min(8, Math.max(1, state.photoZoom * (key === 'Zoom in' ? 2 : .5)));
      if (key === 'OK') state.photoZoom = 1;
    } else if (key === 'Back' && media.pending) media.stop();
    else if (key === 'Zoom in' || key === 'Zoom out') zoomLive(key === 'Zoom in' ? 1 : -1);
    else if (state.liveZoom > 1 && (key === 'Back' || key === 'OK')) state.liveZoom = 1;
    else if (key === 'OK') point(359.5, 241);
    else if (key in directions) {
      const [x, y] = directions[key];
      let fx = state.fx + 28 * x, fy = state.fy + 23 * y;
      if (menu.wrapPoints) {
        if (fx < 15 || fx > 704) fx = x < 0 ? 704 : 15;
        if (fy < 15 || fy > 467) fy = y < 0 ? 467 : 15;
      }
      point(fx, fy);
    }
  }
  function touch({ x, y }) {
    notice = '';
    const m = menu.shooting(state.video);
    if (!state.evf && m.touch !== '启用' && !(state.playback && m.touch === '仅限播放')) return;
    clearHold();
    if (menu.visible) menu.touch(x, y);
    else if (state.deleting) {
      if (y < 354 || y > 464 || x < 132 || x > 887 || Math.abs(x - 510) < 13) return;
      state.confirm = x > 510;
      input('OK');
    } else if (state.playback) {
      if (x < 320 || x > 704) browse(x < 320 ? -1 : 1);
      else state.photoZoom = state.photoZoom > 1 ? 1 : 2;
    } else {
      const flags = menu.indicators(state.video, state.evf, state.display);
      if (flags.info) {
        if (x > 820 && y > 602) input('Quick menu');
        return;
      }
      const px = x / 1024, py = y / 682;
      if (!state.evf && flags.touch) {
        const row = state.video ? .73 : .76;
        if (px > .88 && Math.abs(py - row) < .07) return input('Quick menu');
        if (px < .135 && Math.abs(py - (state.video ? .69 : .76)) < .065) {
          const modes = state.video ? ['AF', 'off', 'move'] : ['AF', 'shutter', 'off', 'move'];
          state.touchMode = modes[(modes.indexOf(state.touchMode) + 1) % modes.length];
          notice = { AF: '触控 AF', shutter: '触控快门 · 轻触画面拍照', off: '触控对焦已关闭', move: '移动对焦点' }[state.touchMode];
          return;
        }
      }
      const mode = state.evf ? 'AF' : state.touchMode;
      if (mode === 'off' || state.detached || state.manual || m.af === 'MF') return;
      const height = state.video ? 168.75 : state.evf ? 192 : 200;
      const pos = .5 + (py - .5) * 200 / height;
      if (pos < 0 || pos > 1) return;
      const zoom = state.liveZoom || 1;
      const origin = center => Math.max(0, Math.min(center - .5 / zoom, 1 - 1 / zoom));
      point((origin(state.fx / 719) + px / zoom) * 719, (origin(state.fy / 482) + pos / zoom) * 482);
      if (mode === 'move') return;
      effect('beep');
      if (mode === 'shutter') return capture();
      state.touchFocus = true;
      clearTimeout(focusTimer);
      focusTimer = setTimeout(() => { state.touchFocus = false; refresh(); draw(); }, 550);
    }
  }
  function scroll(steps) {
    notice = '';
    if (held) dial('Main command dial', steps);
    else if (menu.visible) menu.scroll(steps);
    else if (state.playback) browse(steps);
    effect('tick');
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && (state.recording || held)) {
      clearHold();
      state.recording = false;
      refresh(); draw();
    }
  });
  audioToggle.onclick = () => {
    if (menu.muted) notice = '请在设定菜单中关闭静音模式';
    else { muted = !muted; effect('press'); }
    sync();
  };
  menuToggle.onclick = () => {
    if (!menu.visible || cut) showRear();
    actuate('Menu');
  };
  cameraToggle.onclick = e => {
    if (!e.isTrusted) return;
    if (media.pending || media.active) { media.stop(); return; }
    showRear();
    live();
    media.start();
  };
  shoot.onclick = () => { if (media.active) actuate('Shutter release'); };
  review.onclick = () => { if (!state.playback || cut) showRear(); actuate('Playback'); };
  savePhoto.onclick = () => { if (!media.download()) { notice = media.message; sync(); } };
  const ui = { media, menu, sync, off, live, nextDisplay, focus, input, touch, scroll, effect, hold, release, dial };
  return ui;
}
