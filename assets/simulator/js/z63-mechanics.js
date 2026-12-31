// All displacements use the same millimetre coordinates as the model and the Blender samples.
function createMechanics(T, parts, surface, clouds, owners, ranges, hinge, displays, zoomStops, portCovers, iris) {
  const { PI } = Math, clamp = T.MathUtils.clamp;
  const X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1);
  const modes = ["AUTO", "P", "S", "A", "M", "U3", "U2", "U1"];
  const labels = {
    "LCD": "触摸屏", "Monitor": "翻转屏", "Monitor pivot": "屏幕转轴", "Shutter release": "快门", "Control panel": "肩屏",
    "Mode dial": "模式拨盘", "Mode lock": "拨盘锁", "Power collar": "电源开关", Diopter: "屈光度",
    "Front command dial": "前拨轮", "Main command dial": "后拨轮", "Zoom ring": "变焦环",
    "Control ring": "控制环", "Focus ring": "对焦环", "Photo movie selector": "照片 / 视频",
    "Release mode": "释放模式", Delete: "删除", Display: "显示切换", "Sub-selector": "摇杆",
    "Multi-selector": "多重选择器", "Quick menu": "快捷菜单", "Monitor mode": "显示屏模式",
    "Zoom in": "放大", "Zoom out": "缩小", Playback: "回放", Menu: "菜单", Record: "视频录制",
    "Lens release": "镜头释放", "Exposure compensation": "曝光补偿", Illuminator: "肩屏照明",
    "Card door": "存储卡舱", "Battery door": "电池舱", "Right strap": "背带环", "Left strap": "背带环",
    "Mic cover": "麦克风和耳机接口盖", "USB cover": "USB、HDMI 和配件端子盖",
    "A/M": "对焦模式", Hood: "遮光罩", "Battery pack": "EN-EL15c 电池", SD: "SD 卡", CFexpress: "CFexpress B 型卡",
  };
  const initial = {
    detached: false, mountTravel: 0, power: false, evf: false, monitorMode: '自动显示开关', diopter: 0, diopterOut: false, screen: 0, tilt: 0, zoom: 24, mode: "M", pressed: null, shutter: "1/250", aperture: "4",
    iso: 100, video: false, recording: false, display: 0, focus: false, manual: false, backlight: false,
    fx: 359.5, fy: 241, touchMode: 'AF', touchFocus: false, seconds: 0, playback: false, deleting: false, confirm: false, photoZoom: 1, flash: false,
  };
  const state = { ...initial }, joints = new Map(), angles = new Map(), anim = new Map();
  const doors = new Map([
    ["Card door", [new T.Vector3(cardPivot.x, 0, cardPivot.z), Y, 2.08]],
    ["Battery door", [new T.Vector3(-53.91, -41.26, -15.83), Z, 1.74]],
    ["Right strap", [new T.Vector3(-87.2, 32.4, -15.6), X, 1.15]],
    ["Left strap", [new T.Vector3(55.5, 31.5, -18.6), X, 1.15]],
  ]);
  const flaps = new Set(portCovers.map(([name]) => name));
  for (const name of flaps) doors.set(name, null);
  const knobs = new Set(["Mode dial", "Main command dial", "Front command dial", "Diopter", "Zoom ring", "Focus ring", "Control ring"]);
  const bays = new Map([["Card door", ["CFexpress", "SD"]], ["Battery door", ["Battery pack"]]]);
  const insertTravel = new Map([["CFexpress", 25.5], ["SD", 15.4], ["Battery pack", 19.5]]);
  const toggles = new Set(["A/M", "Power collar", "Photo movie selector", ...insertTravel.keys()]);
  for (const part of parts) {
    const name = part.userData.joint;
    if (!name) continue;
    part.updateMatrix();
    if (flaps.has(name)) {
      // Keep the rubber, moulded symbols and seals in the same body coordinates as the particles.
      part.geometry.applyMatrix4(part.matrix);
      part.position.set(0, 0, 0);
      part.quaternion.identity();
      part.scale.setScalar(1);
      part.updateMatrix();
    }
    if (!joints.has(name)) joints.set(name, { meshes: [], dots: [] });
    joints.get(name).meshes.push([part, part.matrix.clone()]);
  }
  // Keep rest poses only for moving samples. A transform is always absolute, never accumulated on the vertices.
  function bind(name, cloud, first, count) {
    const { position, normal } = cloud.geometry.attributes;
    if (!joints.has(name) || first < 0 || first + count > position.count) throw Error("Invalid joint: " + name);
    const start = first * 3, stop = (first + count) * 3;
    const xyz = position.array.slice(start, stop), n = normal?.array.slice(start, stop);
    joints.get(name).dots.push({ position, normal, start, stop, xyz, n });
    cloud.frustumCulled = false;
  }
  for (const [name, [start, n]] of Object.entries(ranges)) bind(name, surface, start, n);
  owners.forEach((list, i) => {
    for (let start = 0, end; start < list.length; start = end) {
      end = start + 1;
      while (end < list.length && list[end] === list[start]) end++;
      if (list[start]) bind(list[start], clouds[i], start, end - start);
    }
  });
  const pos = new T.Vector3(), matrix = new T.Matrix4(), identity = new T.Matrix4();
  const lensFrame = new T.Matrix4(), combined = new T.Matrix4();
  function transform(name, m, translate = false) {
    if (lensJoints.has(name)) {
      joints.get(name).local = m;
      if (state.mountTravel) return applyPose(name, combined.multiplyMatrices(lensFrame, m));
    }
    applyPose(name, m, translate);
  }
  function applyPose(name, m, translate = false) {
    const group = joints.get(name), e = m.elements;
    for (const [part, rest] of group.meshes) {
      matrix.multiplyMatrices(m, rest).decompose(part.position, part.quaternion, part.scale);
      part.updateMatrix();
    }
    for (const { position, normal, start, stop, xyz, n } of group.dots) {
      position.needsUpdate = true;
      if (normal && !translate) normal.needsUpdate = true;
      if (m === identity) {
        // Restore packed normals verbatim to avoid rounding them a second time.
        position.array.set(xyz, start);
        if (n) normal.array.set(n, start);
        continue;
      }
      for (let i = start, j = 0; i < stop; i += 3, j += 3) {
        if (translate) {
          position.array[i] = xyz[j] + e[12];
          position.array[i + 1] = xyz[j + 1] + e[13];
          position.array[i + 2] = xyz[j + 2] + e[14];
          continue;
        }
        pos.fromArray(xyz, j).applyMatrix4(m).toArray(position.array, i);
        if (n) {
          pos.fromArray(n, j).transformDirection(m);
          normal.setXYZ(i / 3, pos.x, pos.y, pos.z);
        }
      }
    }
  }
  const shift = (x, y, z) => new T.Matrix4().makeTranslation(x, y, z);
  function around(center, axis, radians) {
    const m = new T.Matrix4().makeRotationAxis(axis, radians);
    return m.setPosition(center.clone().sub(center.clone().applyMatrix4(m)));
  }
  function base(name) {
    const [, rest] = joints.get(name).meshes[0];
    return { rest, center: new T.Vector3().setFromMatrixPosition(rest), axis: Y.clone().transformDirection(rest) };
  }
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  let frame = 0;
  function tick(time) {
    frame = 0;
    for (const [name, a] of anim) {
      const t = clamp((time - a.start) / a.duration, 0, 1);
      if (t === 1) anim.delete(name);
      a.apply(t * t * (3 - 2 * t));
    }
    draw();
    if (anim.size) frame = requestAnimationFrame(tick);
  }
  function ease(name, duration, apply) {
    anim.delete(name);
    if (reduce.matches) { apply(1); draw(); return; }
    anim.set(name, { start: performance.now(), duration, apply });
    if (!frame) frame = requestAnimationFrame(tick);
  }
  let focal = 24, lastStop, lastFocal;
  let finderMenu = false;
  const ui = createCameraControls(state, displays, refresh, showRear, pressKey);
  function refresh() {
    ui.sync();
    if (state.evf && !state.eyeAllowed) return finder(false);
    updateOptics();
    displays.update(state, ui);
    displays.rear.colorWrite = !surface.visible || (state.power && !state.lcdBlank);
    viewFinder.title = state.monitorMode + '　·　V 取景器　·　Shift+V 显示模式';
    if (state.finderLit) {
      displays.finder.depthTest = !state.evf;
      ocular.material = displays.finder;
      ocular.renderOrder = 4;
    } else if (ocular.material === displays.finder) {
      ocular.material = surface.visible ? ocular.userData.ink : studio.materials.ocular;
      ocular.renderOrder = 0;
    }
    if (state.evf) {
      finderMovie.textContent = state.video ? '照片' : '视频';
      diopterLock.textContent = state.diopterOut ? '锁回' : '拔出';
      diopterLock.setAttribute('aria-pressed', state.diopterOut);
      diopterDown.disabled = diopterUp.disabled = diopterReset.disabled = !diopterReady();
      diopterReset.textContent = diopterText();
      finderQuick.setAttribute('aria-pressed', ui.menu.grid);
      if (finderMenu !== ui.menu.visible) hintFor(null);
      finderMenu = ui.menu.visible;
    }
    displays.top.colorWrite = true;
    powerToggle.textContent = state.power ? "关机" : "开机";
    powerToggle.setAttribute("aria-pressed", state.power);
    const open = state.screen > 0.01;
    flipScreen.textContent = open ? "收起屏幕" : "展开屏幕";
    flipScreen.setAttribute("aria-pressed", open);
    lensExchange.textContent = (state.power ? '关机' : '') + (state.detached ? '装镜' : '卸镜');
    lensExchange.setAttribute('aria-pressed', state.detached);
    const exchanging = anim.has('Mount');
    lensExchange.disabled = powerToggle.disabled = flipScreen.disabled = cut || exchanging;
    for (const btn of [viewFinder, menuToggle, cameraToggle, cutaway, bodyInside, openGuide, headOn, fnDetail, releaseDetail, viewRear, viewTop, viewPorts, viewSlots, viewBattery, gripView, spin]) btn.disabled = exchanging;
  }
  // The ocular's own UVs follow the curved glass. Keep the previous inspection pose for eye-away.
  const ocular = solid.getObjectByName('Viewfinder ocular');
  let previousView;
  function frameFinder() {
    const top = document.querySelector('header').getBoundingClientRect().bottom;
    const { clientWidth: w, clientHeight: h } = document.documentElement;
    const bottom = h - document.querySelector('footer').getBoundingClientRect().top;
    const scale = Math.min(w / 17.85, Math.max(h * .39, h - top - bottom - 22) / 12.15);
    view(PI, 0, 0, finderY + (top - bottom) / (2 * scale), -54.8, scale / Math.min(w / 289, h / 205));
  }
  function finder(on = !state.evf, restore = true) {
    if (state.evf === on) return;
    if (on) {
      if (cut) setMode(false);
      if (!state.power) power(true);
      const swing = anim.get('Monitor');
      if (swing) { anim.delete('Monitor'); swing.apply(1); }
      if (!state.eyeAllowed) { hintFor('Viewfinder'); return; }
      if (!state.video && state.monitorMode === '优先考虑取景器(2)') ui.live();
      const center = focusPoint ? focusPoint.clone().sub(solid.position).toArray() : [undefined, 0, 0];
      previousView = { args: [yaw + .2 * Math.sin(phase), pitch, ...center, zoom], enlarged: lcdZoom.getAttribute('aria-pressed') === 'true' };
    }
    state.evf = on;
    document.body.classList.toggle('in-finder', on);
    viewFinder.setAttribute('aria-pressed', on);
    viewFinder.textContent = on ? '退出取景器' : '取景器';
    refresh();
    hintFor(null);
    if (on) frameFinder();
    else if (restore) {
      if (previousView.enlarged) enlarge();
      else view(...previousView.args);
    }
  }
  function diopterText() {
    return (state.diopter > 0 ? '+' : '') + state.diopter.toFixed(state.diopter % .5 ? 2 : 1) + ' D';
  }
  function placeDiopter() {
    const { center, axis } = base('Diopter');
    const pose = around(center, axis, angles.get('Diopter') || 0);
    // Axial travel is estimated from the guide drawing. The setting survives locking.
    transform('Diopter', shift(-1.85 * (angles.get('Diopter lift') || 0), 0, 0).multiply(pose));
  }
  function diopterReady() {
    return state.diopterOut && angles.get('Diopter lift') === 1;
  }
  function pullDiopter(out) {
    if (state.diopterOut === out) return;
    state.diopterOut = out;
    ui.effect('latch');
    const start = angles.get('Diopter lift') || 0;
    ease('Diopter lift', 115, t => {
      angles.set('Diopter lift', T.MathUtils.lerp(start, Number(out), t));
      placeDiopter();
      if (t === 1) refresh();
    });
    refresh();
    hintFor(state.evf ? null : 'Diopter');
  }
  function adjustDiopter(delta) {
    rotate('Diopter', delta ? (angles.get('Diopter') || 0) + delta * .125 : 0);
    draw();
  }
  const maxSwing = 175 * PI / 180;
  let requestedSwing = 0, requestedTilt = 0;
  function screenPose(angle = requestedSwing, tilt = requestedTilt) {
    requestedTilt = clamp(tilt, -PI, PI / 2);
    requestedSwing = clamp(angle, 0, maxSwing);
    // Leave the screen clear while the long rubber flap passes the hinge.
    const amount = name => angles.get(name) || 0;
    const t = amount('USB cover'), u = amount('Mic cover');
    const moving = T.MathUtils.smoothstep(t, 0, .22) * (1 - T.MathUtils.smoothstep(t, .82, 1));
    const dock = requestedTilt < -PI / 2 ? -PI : 0;
    state.tilt = T.MathUtils.lerp(requestedTilt, dock, moving);
    const side = T.MathUtils.smoothstep(u, 0, .32) * (1 - T.MathUtils.smoothstep(u, .82, 1));
    state.screen = Math.min(requestedSwing, T.MathUtils.lerp(maxSwing, PI / 2, moving), maxSwing - side * .24);
    const open = around(hinge, Y, -state.screen);
    transform("Monitor pivot", open);
    transform("Monitor", open.multiply(around(hinge, X, state.tilt)));
    refresh();
  }
  function frameScreen(open) {
    const scale = open ? Math.min(1.33, 1.10 * Math.max(1, (innerWidth / innerHeight) * 207 / 289)) : 1.58;
    inspect(PI + (open ? 0.105 : 0.04), open ? 0.135 : 0.068, open ? 28 : -16, 6, -45, scale);
  }
  function enlarge() {
    anim.delete('Monitor');
    if (state.screen > 0.01) screenPose(maxSwing, -PI);
    const center = new T.Vector3(-1.85, -.05, 0).applyMatrix4(monitor.matrix);
    const mag = Math.min(innerWidth / 77, innerHeight / 71) / Math.min(innerWidth / 289, innerHeight / 205);
    inspect(state.screen || PI, 0, center.x, center.y, center.z, mag);
    lcdZoom.setAttribute('aria-pressed', 'true');
  }
  function showRear() {
    if (state.evf) return;
    if (cut) setMode(false);
    if (!state.power) power(true);
    if (state.monitorMode === '仅取景器' || (state.inward && state.eyeAllowed)) return finder(true);
    if (state.inward) screenPose(maxSwing, -PI);
    if (innerWidth < 680 || lcdZoom.getAttribute('aria-pressed') === 'true') return enlarge();
    if (state.screen > 0.01) {
      anim.delete('Monitor');
      screenPose(maxSwing, -PI);
      frameScreen(true);
    } else inspect(PI, -.018, -17.25, 5.29, -48, 1.59);
  }
  function flip(open = state.screen < .01, reframe = true, inward = false) {
    if (reframe) frameScreen(true);
    const a = state.screen, b = state.tilt, end = open ? maxSwing : 0, tilt = open || inward ? -PI : 0;
    // Turn the panel clear of the body and the terminal covers before docking either face.
    ease('Monitor', 660, t => {
      if (tilt === b) screenPose(T.MathUtils.lerp(a, end, t), tilt);
      else {
        const stop = .58 * PI, out = clamp(t / .31, 0, 1), turn = clamp((t - .31) / .38, 0, 1);
        const back = clamp((t - .69) / .31, 0, 1);
        screenPose(a + (stop - a) * out + (end - stop) * back, T.MathUtils.lerp(b, tilt, turn));
      }
      if (t === 1 && !open && reframe) frameScreen(false);
    });
  }
  function power(on = !state.power) {
    if (!on && state.evf) finder(false);
    state.power = on;
    if (!on) {
      state.recording = state.focus = state.backlight = false;
      ui.off();
    }
    const { center, axis } = base("Power collar");
    const start = angles.get("Power collar") || 0;
    ease("Power collar", 160, (t) => {
      const a = start + ((on ? -0.86 : 0) - start) * t;
      angles.set("Power collar", a);
      transform("Power collar", around(center, axis, a));
    });
    refresh();
    draw();
  }
  function moveInsert(name, amount) {
    const battery = name === "Battery pack";
    const d = insertTravel.get(name) * (battery ? clamp((amount - 0.16) / 0.84, 0, 1) : amount);
    transform(name, battery ? shift(0, -d, 0) : shift(-d, 0, 0), true);
    if (battery) transform("Battery catch", shift(0, 0, -2.72 * clamp(amount / 0.16, 0, 1)), true);
  }
  function toggle(name) {
    if (insertTravel.has(name)) {
      const start = angles.get(name) || 0, end = start < 0.5 ? 1 : 0;
      ease(name, 245, (t) => {
        const amount = start + (end - start) * t;
        angles.set(name, amount);
        moveInsert(name, amount);
      });
      return;
    }
    if (name === "Power collar") return power();
    const video = name === "Photo movie selector";
    const { center, axis } = base(name);
    const key = video ? "video" : "manual";
    state[key] = !state[key];
    if (video) {
      state.recording = false;
      state.infoHidden = false;
      if (state.video && state.touchMode === 'shutter') state.touchMode = 'AF';
      ui.live();
    }
    const start = angles.get(name) || 0;
    ease(name, 180, (t) => {
      const a = start + (Number(state[key]) - start) * t;
      angles.set(name, a);
      transform(name, video ? around(center, axis, 0.86 * a) : shift(0, 0, -2.54 * a));
    });
    refresh();
  }
  const rubberNormal = new T.Vector3();
  function flexCover(name, t) {
    const group = joints.get(name);
    if (!group.skin) group.skin = group.meshes.map(([part]) => {
      const { position, normal } = part.geometry.attributes;
      return { position, normal, xyz: position.array.slice(), n: normal.array.slice(), start: 0, stop: position.array.length, mesh: part.geometry };
    });
    // Always evaluate the undeformed surface. Reversing a drag must restore the original samples exactly.
    for (const { position, normal, start, stop, xyz, n, mesh } of [...group.skin, ...group.dots]) {
      if (!t) {
        position.array.set(xyz, start);
        if (n) normal.array.set(n, start);
      } else for (let i = start, j = 0; i < stop; i += 3, j += 3) {
        pos.fromArray(xyz, j);
        const dir = n ? rubberNormal.fromArray(n, j).normalize() : null;
        Z63_FLAPS.pose(name, t, pos, dir);
        pos.toArray(position.array, i);
        if (dir) normal.setXYZ(i / 3, dir.x, dir.y, dir.z);
      }
      position.needsUpdate = true;
      if (normal) normal.needsUpdate = true;
      if (mesh) { mesh.computeBoundingBox(); mesh.computeBoundingSphere(); }
    }
  }
  function setDoor(name, ratio) {
    angles.set(name, ratio);
    if (flaps.has(name)) {
      flexCover(name, ratio);
      if (requestedSwing > .01) screenPose();
      return;
    }
    const [pivot, axis, limit] = doors.get(name);
    if (name === "Right strap") {
      // Keep the loose strap ring clear of the opening door and return it to its last position.
      const clear = clamp((angles.get("Card door") || 0) / 0.14, 0, 1);
      const angle = T.MathUtils.lerp(ratio * limit, -1.7 - 0.51 * ratio, clear);
      return transform(name, around(pivot, axis, angle));
    }
    if (!bays.has(name)) return transform(name, around(pivot, axis, ratio * limit));
    // Unlock, swing clear, then allow the cards or battery to come out. Reverse before closing.
    const unlock = clamp(ratio / 0.14, 0, 1), swing = clamp((ratio - 0.14) / 0.6, 0, 1);
    const release = clamp((ratio - 0.74) / 0.26, 0, 1);
    const pose = around(pivot, axis, swing * limit);
    if (name === "Battery door") {
      transform("Battery latch", pose.clone().multiply(shift(2.1 * unlock * (1 - swing), 0, 0)));
    } else {
      setDoor("Right strap", angles.get("Right strap") || 0);
      // Slide along the door's local guide. The pin stays on the chassis throughout the swing.
      pose.multiply(shift(0, 0, -cardPivot.slide * unlock));
    }
    transform(name, pose);
    for (const item of bays.get(name)) {
      anim.delete(item);
      moveInsert(item, (angles.get(item) || 0) * release);
      if (!ratio && drag?.name !== name) angles.delete(item);
    }
  }
  function door(name, target) {
    const start = angles.get(name) || 0;
    ease(name, bays.has(name) ? 580 : flaps.has(name) ? 640 : 340, (t) => setDoor(name, start + (target - start) * t));
  }
  function inspectPorts() {
    inspect(-1.68, .075, 54.6, 14.3, -21, 1.43);
    for (const name of flaps) door(name, 1);
    hint.textContent = '从下沿拖起胶盖　·　点按可单独开合';
  }
  function inspectBay(name) {
    const card = name === "Card door";
    const other = card ? "Battery door" : "Card door";
    anim.delete(other);
    setDoor(other, 0);
    if (card) inspect(2.21, 0.206, -87, -1.5, -28, 2.35);
    else inspect(1.99, -0.95, -66, -48, -9, 2.84);
    anim.delete(name);
    for (const key of bays.get(name)) angles.set(key, card ? 1 : 0);
    setDoor(name, 1);
    hint.textContent = card ? "点按存储卡弹出或装回　·　点按舱盖收起" : "点按橙色锁扣或电池　·　点按舱盖收起";
    draw();
  }
  // Turn to the alignment dots, withdraw along the optical axis, then turn the detached
  // lens over alongside the grip. These operations are applied outside the zoom transforms.
  function mountPose(t) {
    state.mountTravel = t;
    const turn = clamp(t / .22, 0, 1), out = clamp((t - .22) / .17, 0, 1);
    const slide = T.MathUtils.smoothstep(t, .39, .74), reverse = T.MathUtils.smoothstep(t, .74, 1);
    const frame = lensFrame.copy(around(new T.Vector3(0, 0, flangeZ), Y, -PI * reverse));
    frame.multiply(new T.Matrix4().makeRotationZ(-.708 * turn * (1 - reverse)));
    frame.premultiply(shift(-184 * slide, 0, 42 * out - 33 * reverse));
    for (const name of lensJoints) {
      const local = joints.get(name).local || identity;
      applyPose(name, !t ? local : combined.multiplyMatrices(frame, local));
    }
    const stroke = t > 0 ? 1 - clamp((t - .3) / .08, 0, 1) : angles.get('Lens release') || 0;
    transform('Lock pin', shift(0, 0, -1.47 * stroke), true);
    if (t === 1) state.detached = true;
    if (t === 0) state.detached = false;
  }
  function mountView() {
    inspect(0, .035, -87, 6, 1, .92);
    hint.textContent = '机身与镜尾　·　点按镜头释放按钮装回';
  }
  function exchange(remove = !state.detached) {
    if (cut || anim.has('Mount')) return;
    if (state.power) power(false);
    const from = state.mountTravel, to = Number(remove);
    if (to === from) return;
    mountView();
    anim.delete('Lens release');
    ui.effect('latch');
    ease('Mount', 1360 * Math.abs(to - from), k => {
      const t = from + k * (to - from);
      depress('Lens release', remove ? 1 - clamp((t - .29) / .1, 0, 1) : 0);
      mountPose(k === 1 ? to : t);
      if (k === 1) {
        depress('Lens release', 0);
        if (!remove) { ui.effect('latch'); inspect(-.46, .19, -3, 4, 49 + (sectionWidth - 160) / 2, .93); }
        else mountView();
        refresh();
      }
    });
    refresh();
  }
  function setZoom(a) {
    const index = zoomStops.findIndex(([, angle], i) => i && angle >= a);
    const [f1, a1] = zoomStops[index - 1], [f2, a2] = zoomStops[index];
    focal = f1 + (f2 - f1) * (a - a1) / (a2 - a1);
    state.zoom = Math.round(focal);
  }
  function updateOptics() {
    const f = Number(state.aperture);
    if (lastFocal === focal && lastStop === f) return;
    const { angle, z, distance } = iris.pose(focal, f, (name, dz) => transform(name, shift(0, 0, dz), true));
    for (const blade of iris.leaves) transform(blade.name, shift(0, 0, z).multiply(around(blade.center, Z, angle)));
    lastStop = f;
    lastFocal = focal;
    sectionWidth = 160 + distance;
    opticalZoom.value = state.zoom;
    opticalReadout.textContent = state.zoom + ' mm  ·  f/' + state.aperture;
  }
  function rotate(name, a) {
    const { center, axis } = base(name);
    const ticks = Math.round(a * 4) - Math.round((angles.get(name) || 0) * 4);
    if (name === 'Zoom ring') {
      a = clamp(a, 0, zoomStops.at(-1)[1]);
      setZoom(a);
    } else if (name === 'Mode dial') {
      const step = Math.round(a / (PI / 4));
      state.mode = modes[((4 - step) % 8 + 8) % 8];
    } else if (name === 'Diopter') {
      if (!diopterReady()) return;
      a = clamp(a, -1, 1);
      state.diopter = a * (a < 0 ? 4 : 2);
    } else if (ticks) ui.dial(name, ticks);
    if (ticks) ui.effect('tick');
    angles.set(name, a);
    if (name === 'Diopter') placeDiopter();
    else transform(name, around(center, axis, a));
    refresh();
  }
  opticalZoom.oninput = () => {
    const f = opticalZoom.valueAsNumber, i = zoomStops.findIndex(([mm], j) => j && mm >= f);
    const [f1, a1] = zoomStops[i - 1], [f2, a2] = zoomStops[i];
    rotate('Zoom ring', a1 + (f - f1) * (a2 - a1) / (f2 - f1));
    resize();
  };
  function depress(name, depth, contact) {
    const { rest, center, axis } = base(name);
    angles.set(name, depth);
    if (contact) {
      if (!depth) return transform(name, identity);
      const stick = name === "Sub-selector", r = Math.hypot(contact.x, contact.z);
      const push = stick ? clamp((r - 0.8) / (3.1 - 0.8), 0, 1) : Math.min(r / 3.42, 1);
      // +Y cross the radial direction lowers the touched edge. The stick pivots below the cap.
      const pivotAxis = new T.Vector3(contact.z, 0, -contact.x).transformDirection(rest);
      if (stick) center.addScaledVector(axis, -4);
      const tilt = around(center, pivotAxis, (stick ? 0.14 : 0.44 / 8.55) * push * depth);
      const travel = stick ? 0.66 - 0.46 * push : 0.22;
      const sink = new T.Matrix4().makeTranslation(axis.multiplyScalar(-travel * depth));
      transform(name, sink.multiply(tilt));
      return;
    }
    if (["Fn1", "Fn2", "Lens release"].includes(name)) axis.copy(Z);
    if (name === 'Lens release' && !anim.has('Mount')) transform('Lock pin', shift(0, 0, -1.47 * depth), true);
    const travel = name === "Mode lock" ? 0.38 : name === "Shutter release" ? 0.86 : 0.66;
    transform(name, new T.Matrix4().makeTranslation(axis.multiplyScalar(-travel * depth)), true);
  }
  function actuate(name) {
    if (name === 'Monitor mode') {
      if (!state.power) power(true);
      const modes = ui.menu.monitorModes;
      state.monitorMode = modes[(modes.indexOf(state.monitorMode) + 1) % modes.length];
      refresh(); hintFor(name);
      return;
    }
    if (!state.power) return;
    if (name === 'Illuminator') state.backlight = !state.backlight;
    else if (name === 'Back' && state.evf && !(state.liveZoom > 1) && !ui.menu.visible && !state.playback && !ui.media.pending) {
      return finder(false);
    } else if (name === 'Display') {
      if (!ui.menu.visible && !state.playback && ui.menu.reassigned('Display')) ui.input('Display');
      else ui.nextDisplay();
    } else if (name === 'Record') {
      if (!state.video) { ui.input(name); return; }
      state.recording = !state.recording;
      ui.live();
    } else ui.input(name);
    refresh();
  }
  const arrows = { Left: [5.4, 0], Right: [-5.4, 0], Up: [0, 5.4], Down: [0, -5.4] };
  function direction({ x, z }) {
    if (Math.hypot(x, z) < 1.2) return 'OK';
    return Math.abs(x) >= Math.abs(z) ? (x > 0 ? 'Left' : 'Right') : (z > 0 ? 'Up' : 'Down');
  }
  function pressKey(name) {
    if (drag || cut) return;
    play(false);
    ui.effect('press');
    const pair = arrows[name];
    const part = pair ? 'Multi-selector' : name;
    if (joints.has(part)) {
      const contact = pair ? new T.Vector3(pair[0], 0, pair[1]) : null;
      depress(part, 1, contact);
      ease(part, 155, t => depress(part, 1 - t, contact));
    }
    actuate(name);
    draw();
  }
  const ray = new T.Raycaster(), mouse = new T.Vector2();
  let drag = null, hoverTimer = 0;
  function pointerRay(e) {
    const r = canvas.getBoundingClientRect();
    mouse.set((e.clientX - r.left) * 2 / r.width - 1, 1 - (e.clientY - r.top) * 2 / r.height);
    ray.setFromCamera(mouse, camera);
    return ray.ray;
  }
  function pick(e, contact) {
    if (cut || service?.active || anim.has('Mount')) return null;
    pointerRay(e);
    const hit = ray.intersectObjects(solid.children, false).find((h) => h.object.visible);
    if (state.evf) {
      if (hit?.object === ocular) {
        const pt = displays.finderTouch(hit.uv);
        if (pt === false) return null;
        if (pt) {
          if (contact) contact.lcd = pt;
          return 'LCD';
        }
      }
      return 'Viewfinder';
    }
    if (!hit) return null;
    contact?.copy(hit.point);
    const part = hit.object;
    if (part === topDisplay) return "Illuminator";
    // The narrow collar is the visible edge of the dial when approached from the rear.
    if (part.name === 'Diopter bushing') return 'Diopter';
    if (part.userData.eyepiece || /^(Eye sensor |Eyepiece )/.test(part.name)) return 'Viewfinder';
    if (part === monitor && state.power && !state.lcdBlank) {
      const lcd = displays.touch(hit.uv, state.tilt);
      if (lcd) {
        if (contact) contact.lcd = lcd;
        return 'LCD';
      }
    }
    if (part.name === 'Monitor pull liner' || part.name === "Monitor finger recess" || part.userData.joint === "Monitor pivot") return "Monitor";
    if (part.userData.joint === "Battery latch") return "Battery door";
    const name = part.userData.joint === "Battery catch" ? "Battery pack" : part.userData.joint;
    if (insertTravel.has(name)) {
      const cover = name === "Battery pack" ? "Battery door" : "Card door";
      if (anim.has(cover) || (angles.get(cover) || 0) < 0.999) return null;
    }
    if (name === 'Lock pin') return 'Lens release';
    if (part.userData.lens && !knobs.has(name) && name !== 'A/M' && name !== 'L-Fn') return null;
    return name;
  }
  function describe(name) {
    if (cut) return '13 组 16 片　·　9 叶片　·　拖动焦距查看镜组移动';
    if (state.detached && !name) return '点按装镜复位　·　正面查看感光器　·　拖动旋转';
    if (name === 'Lens release') return state.power ? '请先关机再拆装镜头' : state.detached ? '点按装回镜头' : '按住向下拖动释放镜头　·　点按自动拆卸';
    if (state.held) return (state.adjustment || labels[state.held] || state.held) + '　·　滚轮调主拨轮　·　Shift 调副拨轮';
    if (name === 'Monitor mode') return state.monitorMode + '　·　点按或 Shift+V 切换';
    if (state.evf) return name === 'Viewfinder' ? '点按眼罩退出取景器' : ui.menu.visible ? '点按选择　·　Esc 返回　·　V 退出' : state.diopterOut ? '滚轮调屈光度　·　点锁回固定　·　V 退出' : '先拔出屈光度调节器　·　D 切换显示　·　V 退出';
    if (name === 'Viewfinder') return state.eyeAllowed ? '点按进入取景器　·　V 切换' : state.monitorMode === '仅显示屏' ? '仅显示屏　·　按机身显示模式键或 Shift+V 切换' : '自动切换限屏幕归位时　·　请先收起屏幕';
    if (name === 'LCD') return ui.menu.visible ? '点按选择　·　滚动浏览　·　点标题返回' : state.playback ? '左右轻扫切换照片　·　点按中央放大' : '点按移动对焦框　·　点屏框翻转';
    if (!name) return '按下按钮　·　拖动拨轮　·　空白处旋转';
    const label = labels[name] || name;
    if (['Fn1', 'Fn2', 'ISO', 'Exposure compensation', 'Release mode'].includes(name)) return label + '　·　按住左右拨主拨轮，上下拨副拨轮';
    if (name === 'Monitor') return label + (state.screen > PI * .45 ? '　·　上下翻转　·　向右拖回机身' : '　·　点按开合　·　Shift 点按朝内收纳');
    if (name === 'Diopter') return state.diopterOut ? '屈光度 ' + diopterText() + '　·　拖动旋转　·　点按推回锁定' : '屈光度 ' + diopterText() + '　·　已锁定　·　点按拔出后再转动';
    if (flaps.has(name)) return label + "　·　点按开合，拖动可弯起";
    if (doors.has(name)) return label + "　·　点按开合";
    if (insertTravel.has(name)) return label + "　·　点按弹出或装回";
    if (toggles.has(name)) return label + "　·　点按切换";
    if (knobs.has(name)) {
      if (name.endsWith('command dial') && (ui.menu.visible || state.playback)) return label + (ui.menu.grid ? '　·　拖动更改设置' : '　·　拖动浏览');
      const value = { "Mode dial": state.mode, "Zoom ring": state.zoom + " mm", "Front command dial": "F" + state.aperture,
        "Control ring": "F" + state.aperture, "Main command dial": state.shutter }[name];
      return label + (value ? "　" + value : "") + "　·　拖动旋转";
    }
    return label + (state.pressed === name ? "　·　已按下" : "　·　按住试试");
  }
  function hintFor(name) {
    hint.textContent = describe(name);
    canvas.style.cursor = !name ? "grab" : knobs.has(name) ? "ew-resize" : "pointer";
  }
  function down(e) {
    if (drag || anim.has('Mount') || e.button !== 0 || !e.isPrimary) return;
    if (held && !state.held) releaseKey();
    play(false);
    const contact = new T.Vector3(), name = pick(e, contact);
    canvas.setPointerCapture(e.pointerId);
    const press = name && !['Monitor', 'LCD', 'Viewfinder'].includes(name) && !doors.has(name) && !knobs.has(name) && !toggles.has(name);
    const start = angles.get(name) || 0;
    drag = { id: e.pointerId, name, press, x: e.clientX, y: e.clientY, yaw, pitch, screen: state.screen, tilt: state.tilt,
      start, inward: e.shiftKey, lcd: contact.lcd, stepped: 0, moved: false, time: performance.now() };
    if (name === 'Diopter') drag.canTurn = diopterReady();
    if (press) ui.effect('press');
    if (!toggles.has(name)) anim.delete(name);
    if (press) {
      if (name === "Multi-selector" || name === "Sub-selector") {
        // Keep dragging on the original contact plane, independent of the moving mesh or its markings.
        const [cap, rest] = joints.get(name).meshes[0];
        drag.local = new T.Matrix4().multiplyMatrices(cap.parent.matrixWorld, rest).invert();
        drag.contact = contact.applyMatrix4(drag.local);
        drag.plane = new T.Plane(Y, -contact.y);
      }
      state.pressed = name;
      depress(name, 1, drag.contact);
      drag.adjust = ui.hold(name);
      if (!drag.adjust && state.power && (name === 'AF-ON' || name === 'Shutter release')) ui.focus(name);
      refresh();
      draw();
    }
    hintFor(name);
  }
  function move(e) {
    if (!drag) {
      if (e.pointerType !== "mouse" || hoverTimer) return;
      hoverTimer = requestAnimationFrame(() => {
        hoverTimer = 0;
        if (!drag) hintFor(pick(e));
      });
      return;
    }
    if (e.pointerId !== drag.id) return;
    const { name, start } = drag;
    if (drag.contact) {
      if (pointerRay(e).applyMatrix4(drag.local).intersectPlane(drag.plane, drag.contact)) {
        drag.moved = true;
        depress(name, 1, drag.contact);
        draw();
      }
      return;
    }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && dx * dx + dy * dy < 9) return;
    drag.moved = true;
    if (name === 'LCD') {
      if (ui.menu.visible || state.playback) {
        const step = state.playback ? -dx / 60 : -dy / Math.max(18, Math.min(60, innerHeight / 19));
        const n = Math.trunc(step);
        if (n !== drag.stepped) {
          ui.scroll(n - drag.stepped);
          drag.stepped = n;
          refresh();
          draw();
        }
      }
      return;
    }
    if (state.evf) return;
    if (!name || name === 'Viewfinder' || toggles.has(name)) {
      lcdZoom.setAttribute('aria-pressed', 'false');
      yaw = drag.yaw + dx * 0.009;
      pitch = clamp(drag.pitch + dy * 0.009, -1.55, 1.55);
      resize();
      return;
    }
    const delta = Math.abs(dx) >= Math.abs(dy) ? dx : -dy;
    if (name === 'Lens release' && !state.power && !state.detached) {
      mountPose(.22 * clamp(Math.max(dx, dy) / 63, 0, 1));
    } else if (drag.adjust && state.held) {
      const front = e.shiftKey || Math.abs(dy) > Math.abs(dx);
      const ticks = Math.trunc(delta / 22);
      if (drag.dial !== undefined && drag.dial !== front) drag.stepped = 0;
      if (ticks !== drag.stepped) jog(front, ticks - drag.stepped);
      drag.dial = front;
      drag.stepped = ticks;
    } else if (knobs.has(name)) {
      if (name !== 'Diopter' || drag.canTurn) rotate(name, start + delta * (name === "Zoom ring" ? 0.008 : 0.012));
    } else if (name === "Monitor") {
      if (drag.screen > PI * 0.45 && Math.abs(dy) > Math.abs(dx)) {
        screenPose(drag.screen, drag.tilt + dy * 0.014);
      } else {
        const a = clamp(drag.screen - dx * 0.016, 0, maxSwing);
        const dock = drag.tilt < -PI / 2 ? -PI : 0;
        const turn = clamp((a - PI * .45) / clamp(drag.screen - PI * .45, .01, .16 * PI), 0, 1);
        screenPose(a, T.MathUtils.lerp(dock, drag.tilt, turn));
      }
    } else if (doors.has(name)) {
      setDoor(name, clamp(start + delta * 0.008, 0, 1));
    }
    hintFor(name);
    draw();
  }
  function release(cancel = false) {
    if (!drag) return;
    const { name, press, moved, id, start, adjust, time, screen, tilt, contact, lcd, inward } = drag;
    drag = null;
    if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    if (press) {
      state.pressed = null;
      state.focus = false;
      const hold = cancel ? 0 : Math.max(0, 85 - (performance.now() - time));
      if (cancel && contact) depress(name, 0, contact);
      else ease(name, hold + 145, (t) => depress(name, Math.min(1, (1 - t) * (1 + hold / 145)) ** 2, contact));
      if (adjust) {
        ui.release(name, cancel);
        if (!cancel) ui.effect('release');
      } else if (name === 'Lens release' && !state.power) {
        if (!cancel && (!moved || state.mountTravel >= .18)) exchange();
        else if (!state.detached) mountPose(0);
      } else if (!cancel && (!moved || contact)) {
        ui.effect('release');
        actuate(contact ? direction(contact) : name);
      }
    } else if (name === 'Viewfinder') {
      if (!cancel && !moved) { ui.effect('tick'); finder(); }
    } else if (name === 'LCD') {
      if (!cancel && !moved) { ui.effect('tick'); ui.touch(lcd); }
    } else if (name === "Monitor") {
      if (cancel) screenPose(screen, tilt);
      else if (!moved) { ui.effect('latch'); flip(inward ? false : undefined, true, inward); }
      else if ((screen <= .01) !== (state.screen <= .01)) frameScreen(state.screen > .01);
    } else if (knobs.has(name)) {
      const a = angles.get(name) || 0;
      const step = name === "Mode dial" ? PI / 4 : name.includes("command dial") ? 0.25 : 0;
      if (name === 'Diopter' && !cancel && !moved) pullDiopter(!state.diopterOut);
      if (cancel) rotate(name, start);
      else if (step) rotate(name, moved ? Math.round(a / step) * step : a + step);
    } else if (doors.has(name)) {
      if (cancel) setDoor(name, start);
      else if (!moved) { ui.effect('latch'); door(name, start < 0.5 ? 1 : 0); }
      else if (bays.has(name) || flaps.has(name)) {
        const ratio = angles.get(name);
        if (ratio <= 0.14 || ratio >= 0.74) door(name, ratio > 0.5 ? 1 : 0);
      }
    } else if (!cancel && !moved && toggles.has(name)) {
      ui.effect('latch');
      toggle(name);
    }
    refresh();
    hintFor(cancel ? null : name);
    draw();
  }
  function reset() {
    releaseKey(true);
    release(true);
    finder(false, false);
    anim.clear();
    angles.clear();
    Object.assign(state, initial);
    focal = 24;
    lastFocal = undefined;
    requestedSwing = requestedTilt = 0;
    for (const name of joints.keys()) {
      if (flaps.has(name)) flexCover(name, 0);
      else transform(name, identity);
    }
    ui.off(true);
    refresh();
    hintFor(null);
    draw();
  }
  canvas.onpointerdown = down;
  canvas.onpointermove = move;
  canvas.onpointerup = (e) => { if (drag?.id === e.pointerId) release(); };
  canvas.onpointercancel = canvas.onlostpointercapture = (e) => { if (drag?.id === e.pointerId) release(true); };
  canvas.onpointerleave = () => { if (!drag) hintFor(null); };
  // Use the same shortcuts as z63ui, retaining native activation for a tab-focused button.
  const keys = { ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right',
    Enter: 'OK', Escape: 'Back', Backspace: 'Delete', Delete: 'Delete', PageUp: 'PageUp',
    PageDown: 'PageDown', Home: 'Home', End: 'End', m: 'Menu', p: 'Playback', i: 'Quick menu',
    o: 'Release mode', s: 'ISO', e: 'Exposure compensation', d: 'Display', r: 'Record', ' ': 'Shutter release', F1: 'Fn1', F2: 'Fn2',
    '+': 'Zoom in', '=': 'Zoom in', '-': 'Zoom out', h: 'Shutter release', a: 'AF-ON' };
  let held = null, adjustingKey = false;
  function jog(front, ticks) {
    const name = front ? 'Front command dial' : 'Main command dial';
    rotate(name, (angles.get(name) || 0) + .25 * ticks);
    hintFor(state.held);
    draw();
  }
  function releaseKey(cancel = false) {
    if (!held) return;
    const button = held;
    held = null;
    const adjust = adjustingKey;
    adjustingKey = false;
    if (adjust) { ui.release(button, cancel); ui.effect('release'); }
    state.pressed = null;
    state.focus = false;
    ease(button, 110, t => depress(button, (1 - t) * (adjust ? 1 : .45)));
    refresh(); hintFor(null); draw();
  }
  window.addEventListener('blur', () => { release(true); releaseKey(true); });
  window.addEventListener('keydown', e => {
    if (service?.active) {
      if (e.key === 'Escape') { e.preventDefault(); leaveService(); }
      else service.guide?.key(e);
      return;
    }
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (e.altKey || e.ctrlKey || e.metaKey || e.isComposing || anim.has('Mount')) return;
    if (key === 'v' && !e.repeat && !drag) {
      releaseKey(true);
      if (e.shiftKey && !cut) pressKey('Monitor mode');
      else finder();
      return;
    }
    if (e.target === opticalZoom && cut) return;
    if (key === 'l' && !drag && !cut && !e.repeat && !state.evf) { releaseKey(true); exchange(); return; }
    if ((e.code === 'BracketLeft' || e.code === 'BracketRight') && !cut && state.power) {
      e.preventDefault();
      jog(e.shiftKey, e.code === 'BracketRight' ? 1 : -1);
      return;
    }
    const action = keys[key];
    if (!action) return;
    if (key === 'Escape' && (drag || held)) { release(true); releaseKey(true); return; }
    if (state.held && action in arrows) { e.preventDefault(); ui.input(action); refresh(); draw(); return; }
    if (e.target.tagName === 'BUTTON' && (key === 'Enter' || key === ' ')) return;
    const show = ['Menu', 'Playback', 'Quick menu'].includes(action);
    if (drag || (!show && (!state.power || cut))) return;
    e.preventDefault();
    if (e.repeat && !(action in arrows || ['Zoom in', 'Zoom out', 'PageUp', 'PageDown'].includes(action))) return;
    if (show && (!state.power || state.inward || cut || !focusPoint || Math.cos(yaw) > -.74)) showRear();
    if (held) releaseKey(true);
    adjustingKey = ui.hold(action);
    const half = !adjustingKey && (key === 'h' || key === 'a');
    if (half || adjustingKey) {
      play(false);
      held = state.pressed = action;
      anim.delete(held);
      depress(held, half ? .45 : 1);
      if (half) ui.focus(held);
      else ui.effect('press');
      refresh(); hintFor(held); draw();
    } else pressKey(action);
  });
  window.addEventListener('keyup', e => { if (held && (keys[e.key] || keys[e.key.toLowerCase()]) === held) releaseKey(); });
  document.addEventListener('click', e => {
    if (e.detail && e.target.closest('button')) e.target.closest('button').blur();
  });
  lensExchange.onclick = () => { releaseKey(true); release(true); exchange(); };
  powerToggle.onclick = () => { play(false); ui.effect('latch'); power(); };
  flipScreen.onclick = e => { ui.effect('latch'); flip(e.shiftKey ? false : undefined, true, e.shiftKey); };
  viewFinder.onclick = () => finder();
  finderDisp.onclick = () => pressKey('Display');
  finderQuick.onclick = () => pressKey('Quick menu');
  finderMovie.onclick = () => { ui.effect('latch'); toggle('Photo movie selector'); draw(); };
  diopterLock.onclick = () => pullDiopter(!state.diopterOut);
  diopterDown.onclick = () => adjustDiopter(-1);
  diopterUp.onclick = () => adjustDiopter(1);
  diopterReset.onclick = () => adjustDiopter(0);
  lcdZoom.onclick = () => {
    if (lcdZoom.getAttribute('aria-pressed') === 'true') frameScreen(state.screen > .01);
    else enlarge();
  };
  function scroll(e) {
    if (state.held && !cut && e.deltaY) { jog(e.shiftKey, Math.sign(e.deltaY)); return true; }
    if (!state.evf && !cut && e.deltaY && !drag) {
      const name = pick(e);
      if (knobs.has(name)) {
        if (name === 'Diopter' && !diopterReady()) { hintFor(name); return true; }
        const unit = name === 'Mode dial' ? PI / 4 : name === 'Zoom ring' ? .064 : name === 'Diopter' ? .125 : .25;
        rotate(name, (angles.get(name) || 0) + unit * Math.sign(e.deltaY));
        hintFor(name); draw(); return true;
      }
    }
    if (state.evf && !ui.menu.visible && !state.playback) {
      if (diopterReady() && e.deltaY) adjustDiopter(-Math.sign(e.deltaY));
      else hintFor(null);
      return true;
    }
    if (!(ui.menu.visible || state.playback) || (!state.evf && pick(e) !== 'LCD') || !e.deltaY) return false;
    ui.scroll(Math.sign(e.deltaY));
    refresh(); draw();
    return true;
  }
  function showSetup() {
    ui.menu.setup();
    refresh(); draw();
  }
  return { state, reset, power, flip, refresh, frameScreen, finder, frameFinder, inspectBay, inspectPorts, mountView, exchange, scroll, enlarge, showSetup, cancel: () => { release(true); releaseKey(true); } };
}
