function createDisplays(T) {
  function glass(width, height, scale) {
    const canvas = T.createCanvasElement();
    canvas.width = width * scale;
    canvas.height = height * scale;
    canvas.getContext("2d").scale(scale, scale);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    const material = new T.MeshBasicMaterial({ map, toneMapped: false });
    const standby = { value: 0 };
    material.userData.standby = standby;
    material.onBeforeCompile = (shader) => {
      shader.uniforms.standby = standby;
      shader.uniforms.glassSize = { value: new T.Vector2(width, height) };
      const varyings = "varying vec3 glassNormal, glassEye;\n";
      shader.vertexShader = varyings + shader.vertexShader.replace(
        "#include <project_vertex>",
        `#include <project_vertex>
        glassNormal = normalize(normalMatrix * normal);
        glassEye = isOrthographic ? vec3(0., 0., 1.) : -mvPosition.xyz;`,
      );
      shader.fragmentShader = varyings + "uniform vec2 glassSize;uniform float standby;\n" + shader.fragmentShader.replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        vec3 eye = normalize(glassEye), n = normalize(glassNormal);
        vec3 ray = reflect(-eye, n);
        float grazing = 1. - clamp(dot(n, eye), 0., 1.);
        vec2 p = vMapUv + .52 * ray.xy;
        float light = smoothstep(.0, 1.12, p.x) * mix(.62, 1., smoothstep(0., .94, p.y));
        bool square = glassSize.x == glassSize.y;
        float scatter = .36 * smoothstep(.003, .015, diffuseColor.g);
        vec3 reflection = vec3(.044, .051, .058) * light * (light + scatter * (1.3 - light));
        if (square) {
          float shade = smoothstep(.0, .14, 1. - vMapUv.x) * smoothstep(.0, .14, vMapUv.y);
          diffuseColor.rgb *= mix(.21, 1., shade) * (1. - .9 * grazing);
          reflection *= .025 + .65 * grazing;
        }
        if (!square) {
          float softbox = smoothstep(-.6, .7, p.y - .67 * p.x) * (1. - smoothstep(.85, 1.26, p.y));
          reflection = reflection * mix(vec3(.39, .43, .48), vec3(1.06, 1.07, 1.08), standby)
                       + vec3(.003,.004,.005) * softbox + vec3(.0021,.0025,.0031) * standby;
        }
        reflection += vec3(.073, .095, .126) * grazing * grazing;
        diffuseColor.rgb += reflection * (1. - diffuseColor.rgb);
        float radius = square ? 7.5 : 10.;
        vec2 inset = min(vMapUv, 1. - vMapUv) * glassSize;
        float edge = radius - length(max(radius - inset, 0.));
        if (edge < 0.) discard;
        diffuseColor.rgb *= .15 + .85 * smoothstep(0., 2.5, edge);`,
      );
    };
    material.addEventListener("dispose", () => map.dispose());
    return material;
  }

  const rear = glass(856, 590, 2), top = glass(219, 219, 4);
  const white = "#f1f3f4", unlit = "#b4bcbf";
  const shooting = createShootingDisplay();
  const eye = T.createCanvasElement();
  eye.width = 1500; eye.height = 1080;
  const map = new T.CanvasTexture(eye), blur = { value: 0 };
  map.colorSpace = T.SRGBColorSpace;
  // Project the finder onto the existing curved ocular, after the particles covering its glass.
  const finder = new T.MeshBasicMaterial({ map, toneMapped: false, transparent: true, depthTest: false, depthWrite: false });
  finder.onBeforeCompile = shader => {
    shader.uniforms.diopter = blur;
    shader.fragmentShader = 'uniform float diopter;\n' + shader.fragmentShader.replace('#include <map_fragment>',
      `vec2 d = abs(vMapUv - .5) * 2.;
       vec3 image = texture2D(map, vMapUv, diopter).rgb;
       float stop = 1. - smoothstep(.992, 1., max(d.x, d.y));
       diffuseColor.rgb = image * stop * (1. - .054 * dot(d, d));`);
  };
  let finderRows = 200;
  function finderTouch(uv) {
    const p = uv.clone().applyMatrix3(map.matrix);
    const y = .5 + (.5 - p.y) * 216 / finderRows;
    if (p.x < 0 || p.x >= 1 || p.y < 0 || p.y >= 1) return null;
    // Status strips are inside the finder. Only the image accepts touch input.
    return y >= 0 && y < 1 ? { x: p.x * 1024, y: y * 682 } : false;
  }

  function text(c, value, x, y, size, width, align = "left") {
    c.font = `bold ${size}px Arial, sans-serif`;
    c.textAlign = align;
    c.fillText(value, x, y, width);
  }

  function battery(c, x, y) {
    c.lineWidth = 2;
    c.strokeRect(x, y, 40, 17);
    c.fillRect(x + 40, y + 5, 3, 7);
    for (let i = 0; i < 5; i++) c.fillRect(x + 3 + 7 * i, y + 3, 6, 11);
  }

  function camera(c, x, y, video) {
    c.save();
    c.translate(x, y);
    c.beginPath();
    if (video) {
      c.rect(0, 1, 19, 17);
      c.moveTo(21, 6);
      c.lineTo(29, 1);
      c.lineTo(29, 18);
      c.lineTo(21, 13);
    } else {
      c.rect(0, 3, 28, 17);
      c.rect(8, 0, 12, 3);
      c.moveTo(21, 11.5);
      c.arc(14, 11.5, 7, 0, 2 * Math.PI);
      c.moveTo(19, 11.5);
      c.arc(14, 11.5, 5, 0, 2 * Math.PI);
    }
    c.fill("evenodd");
    c.restore();
  }

  // The image sits to the left under the cover glass, beside the thumb recess.
  const lcd = { x: 48, y: 55, w: 720, h: 481 };
  function touch(uv, tilt) {
    let x = (uv.x * 856 - lcd.x) / lcd.w;
    let y = ((1 - uv.y) * 590 - lcd.y) / lcd.h;
    if (x < 0 || x >= 1 || y < 0 || y >= 1) return null;
    if (tilt < -Math.PI / 2) { x = 1 - x; y = 1 - y; }
    return { x: Math.min(x * 1024, 1023), y: Math.min(y * 682, 681) };
  }
  function monitor(c, s, ui) {
    rear.userData.standby.value = s.power && !s.evf ? 0 : 1;
    c.fillStyle = '#05080e';
    c.fillRect(0, 0, 856, 590);
    c.save();
    c.translate(lcd.x, lcd.y);
    c.scale(lcd.w / 719, lcd.h / 482);
    c.fillStyle = s.power && !s.evf ? '#020406' : '#1b1f25';
    c.fillRect(0, 0, 719, 482);
    c.beginPath(); c.rect(0, 0, 719, 482); c.clip();
    if (s.inverted) { c.translate(719, 482); c.rotate(Math.PI); }
    if (s.power && !s.evf) panel(c, s, ui);
    c.restore();
  }
  function eyepiece(s, ui) {
    // The controls expect a 200-row movie viewport. Undo the EVF fit for live taps only.
    finderRows = s.video && !s.playback && !ui.menu.visible ? 192 : 200;
    const w = ui.menu.smallFinder ? 13.54 : 15.72;
    map.repeat.set(48 / w, 36 / (w * .72));
    map.offset.set(.5 - .5 * map.repeat.x, .5 - (.5 + (finderY - 34) / 36) * map.repeat.y);
    map.updateMatrix();
    blur.value = Math.min(5, Math.abs(s.diopter) * 2.4);
    const c = eye.getContext('2d');
    c.save();
    c.setTransform(5, 0, 0, 5, 0, 0);
    c.fillStyle = '#000'; c.fillRect(0, 0, 300, 216);
    c.translate(0, 8); c.scale(300 / 719, 200 / 482);
    panel(c, s, ui);
    c.restore();
    map.needsUpdate = true;
  }
  function panel(c, s, ui) {
    if (s.playback) playback(c, s, ui.media);
    else if (!ui.menu.visible || ui.menu.grid) {
      c.save();
      c.scale(719 / 300, 482 / 200);
      if (s.evf) c.translate(0, -8);
      shooting(c, s, ui);
      c.restore();
    }
    if (ui.menu.visible) {
      c.save();
      c.scale(719 / 1024, 482 / 682);
      c.beginPath(); c.rect(0, 0, 1024, 682); c.clip();
      ui.menu.draw(c, (video, evf, display) => {
        const settings = ui.menu.shooting(video);
        shooting(c, { ...s, video, evf, display, recording: false, seconds: 0, infoHidden: false,
          iso: settings.iso, autoISO: settings.autoISO, ev: settings.ev }, ui);
      });
      c.restore();
    }
    const b = s.evf ? 0 : ui.menu.brightness;
    if (b || s.flash) {
      c.fillStyle = s.flash ? 'black' : b > 0 ? 'rgba(255,255,255,' + b * .033 + ')' : 'rgba(0,0,0,' + -b * .099 + ')';
      c.fillRect(0, -20, 719, 522);
    }
  }
  function playback(c, s, media) {
    const photo = media.current;
    c.fillStyle = white;
    if (!photo) {
      text(c, '尚无照片', 359, 238, 36, 600, 'center');
      text(c, '开启摄像头后，按快门拍摄', 359, 291, 25, 600, 'center');
      return;
    }
    media.drawPhoto(c, 0, 0, 719, 482, s.photoZoom);
    if (s.display !== 1) {
      c.fillStyle = '#000b'; c.fillRect(0, 0, 719, 43); c.fillRect(0, 439, 719, 43);
      c.fillStyle = white;
      text(c, (media.index + 1) + ' / ' + media.count, 20, 32, 28, 184);
      text(c, photo.name, 701, 32, 25, 354, 'right');
      text(c, '‹    ' + photo.width + ' × ' + photo.height, 17, 471, 25, 285);
      text(c, s.photoZoom + '×', 359, 471, 27, 130, 'center');
      text(c, 'PNG    ›', 701, 471, 25, 206, 'right');
    }
    if (s.deleting) {
      c.fillStyle = '#000b'; c.fillRect(0, 0, 719, 482);
      c.fillStyle = '#282828'; c.fillRect(63, 115, 594, 250);
      c.fillStyle = white; text(c, '删除本次拍摄的这张照片？', 359, 204, 34, 549, 'center');
      for (let i = 0; i < 2; i++) {
        c.fillStyle = s.confirm === !!i ? '#fcd527' : '#151515'; c.fillRect(93 + i * 275, 250, 255, 78);
        c.fillStyle = s.confirm === !!i ? '#000' : white;
        text(c, i ? '删除' : '取消', 221 + i * 275, 302, 34, 210, 'center');
      }
    }
  }
  function controlPanel(c, s, ui) {
    c.fillStyle = s.backlight ? '#183031' : s.power ? '#090c0e' : '#101120';
    c.fillRect(0, 0, 219, 219);
    c.fillStyle = c.strokeStyle = s.backlight ? '#d8fff5' : s.power ? '#f1f5f6' : unlit;
    if (!s.power) { text(c, 'M6GA', 109.5, 131, 63, 185, 'center'); return; }
    const m = ui.menu.shooting(s.video);
    text(c, s.shutter.replace(/^1\//, ''), 95, 54, 45, 82, 'right');
    text(c, 'F', 117, 53, 31, 20);
    text(c, s.detached ? '– –' : s.aperture, 140, 54, 43, 68);
    c.fillRect(12, 64, 88, 1.5); c.fillRect(114, 64, 91, 1.5);
    text(c, 'M6GA', 201, 87, 19, 73, 'right');
    text(c, s.mode + (s.programShift ? '*' : ''), 15, 87, 17, 43);
    if (s.ev) text(c, (s.ev > 0 ? '+' : '') + s.ev.toFixed(1), 95, 87, 18, 47, 'center');
    text(c, s.autoISO ? 'ISO-A' : 'ISO', 14, 118, 22, 66);
    text(c, s.iso, 85, 125, 34, 117);
    if (s.video) camera(c, 17, 133, true);
    else {
      c.strokeRect(15, 135, 36, 24);
      text(c, ({ 单张拍摄: 'S', 低速连拍: 'CL', 高速连拍: 'CH', '高速连拍(延长)': 'CH+', 自拍: '◷' })[m.drive] || m.drive, 33, 155, 21, 31, 'center');
    }
    if (s.recording) text(c, 'REC', 78, 156, 19, 48);
    battery(c, 158, 139);
    c.fillRect(12, 166, 193, 1.5);
    text(c, '▸C/X', 13, 186, 17, 48); text(c, ' SD', 14, 205, 18, 42);
    text(c, s.video ? '[ – – : – – ]' : '[ ' + ui.media.remaining + ' ]', 204, 202, 32, 122, 'right');
  }

  let lastPanel, lastRear, lastFinder;
  function update(state, ui, videoFrame = false) {
    const { power, mode, shutter, aperture, iso, zoom, video, recording, display, focus, tilt, backlight } = state;
    const inverted = tilt < -Math.PI / 2;
    const info = power ? [mode, state.exposureMode, shutter, aperture, iso, zoom, video, recording, state.detached, state.autoISO,
      state.ev, state.meterEV, state.programShift, state.held, state.adjustment, state.infoHidden,
      state.liveZoom, ui.menu.version, ui.media.count, ui.media.remaining].join('|') : 'off';
    const panelKey = info + "|" + backlight;
    const key = power ? [info, display, focus, state.manual, state.fx, state.fy, state.flash, state.touchMode, state.touchFocus, state.seconds,
      state.playback, state.deleting, state.confirm, state.photoZoom, ui.media.index, ui.media.active].join('|') : 'off';
    if (lastPanel !== panelKey) {
      controlPanel(top.map.image.getContext("2d"), state, ui);
      top.map.needsUpdate = true;
      lastPanel = panelKey;
    }
    const blank = state.evf || state.lcdBlank;
    const rearKey = blank ? 'off' : key + '|' + inverted;
    const finderKey = key + '|' + state.diopter;
    if ((videoFrame && !blank) || lastRear !== rearKey) {
      monitor(rear.map.image.getContext("2d"), { ...state, power: power && !blank, inverted }, ui);
      rear.map.needsUpdate = true;
      lastRear = rearKey;
    }
    if (state.finderLit || state.evf) {
      if (videoFrame || lastFinder !== finderKey) eyepiece(state.evf ? state : { ...state, evf: true }, ui);
      lastFinder = finderKey;
    } else lastFinder = null;
  }
  update({ power: false });
  return { rear, top, finder, update, touch, finderTouch };
}
