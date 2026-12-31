// V16-F R06 · Nikon 13D73 / 13D72. Body millimetres, +X out, +Y up, +Z towards lens.
const Z63_FLAPS = (() => {
  const face = 52.98, back = 52.20, root = 51.625, top = 23, pinY = 20.5;
  const audio = { name: 'Mic cover', z: -12.6, width: 13.4, bottom: -11.3, fold: 5.2, pin: -8.4, turn: -168 };
  const terminal = { name: 'USB cover', z: -27.5, width: 13.1, bottom: -31.2, fold: -17.4, pin: -23.5, turn: 175 };
  const covers = [audio, terminal];
  const ramp = (t, a, b) => {
    const u = Math.max(0, Math.min(1, (t - a) / (b - a)));
    return u * u * (3 - 2 * u);
  };

  // Feed rest coordinates on every call. Integrate a short arc across the living hinge.
  function pose(name, t, p, n) {
    const c = name === audio.name ? audio : name === terminal.name ? terminal : null;
    if (!c || t <= 0) return;
    const bend = (c === audio ? .157 : .183) * ramp(t, 0, .18) * (1 - ramp(t, .26, .73));
    const s = c.fold + .72 - p.y;
    if (s > 0 && bend > 1e-8) {
      const r = 1.44 / bend, a = Math.min(bend, s / r), tail = Math.max(0, s - 1.44);
      const ca = Math.cos(a), sa = Math.sin(a), dx = p.x - 52.57;
      p.x += (r - dx) * (1 - ca) + tail * sa;
      p.y = c.fold + .72 - (r - dx) * sa - tail * ca;
      if (n) {
        if (!tail) n.y /= 1 - dx / r;
        n.set(ca * n.x - sa * n.y, sa * n.x + ca * n.y, n.z).normalize();
      }
    }
    const y = p.y - pinY, z = p.z - c.pin;
    const a = c.turn * Math.PI / 180 * ramp(t, .35, 1), ca = Math.cos(a), sa = Math.sin(a);
    // Pull clear of the other leaf before swinging. The rear leaf passes outside the strap eye.
    const lift = (c === audio ? 3.14 : 5.47) * ramp(t, .135, .35) + (c === terminal ? 1.46 * ramp(t, .62, .80) : 0);
    const stem = p.x < back && y * y + z * z < 1.05;
    p.x += stem ? lift * Math.max(0, (p.x - root) / (back - root)) : lift;
    p.y = pinY + ca * y - sa * z;
    p.z = c.pin + sa * y + ca * z;
    if (n) {
      n.set(n.x, ca * n.y - sa * n.z, sa * n.y + ca * n.z);
      if (stem) { n.x /= 1 + lift / (back - root); n.normalize(); }
    }
  }

  function part(g, name, finish, color = black) {
    const m = mesh(g, 0, 0, 0, color);
    m.name = name;
    m.userData.finish = finish;
    return m;
  }

  // A single indexed skin wraps the edges and the two sides of the horizontal crease.
  function skin(c) {
    const { z, width, bottom, fold } = c, vertices = [], index = [];
    const cols = 24, rim = .19, radius = 2.48;
    const quad = (a, b, d, e) => index.push(a, b, d, a, d, e);
    function grid(inset, front, round, edgeOnly) {
      const r = radius - inset, low = bottom + inset, high = top - inset, half = width / 2 - inset;
      const rows = [];
      for (let i = 0; i <= 10; i++) rows.push(low + r * (1 - Math.cos(i * PI / 20)));
      rows.push(bottom + 2.74, bottom + 3.04, bottom + 3.34, bottom + 3.68, bottom + 4.04);
      for (const dy of [-.78,-.66,-.58,-.49,-.39,-.25,0,.25,.39,.49,.58,.66,.78]) rows.push(fold + dy);
      rows.push(15, 15.85, 16.24, 16.72, 17.25, 18.2, 19.33, 20, 20.3);
      for (let i = 0; i <= 10; i++) rows.push(high - r * (1 - Math.sin(i * PI / 20)));
      const outline = [], left = [], right = [];
      for (let j = 0; j < rows.length; j++) {
        const y = rows[j], d = y - low, h = high - y;
        const corner = r - Math.sqrt(Math.max(0, r*r - Math.max(0, r - d, r - h) ** 2));
        const l = -half + corner;
        // The screen-side shoulder of the 13D72 has a long angled cut and two short blends.
        const cut = Math.max(0, 6.16 - h), slope = .54 * cut * ramp(cut, 0, 1.16);
        const end = h < 1.25 ? 1.04 * (1 - Math.sqrt(Math.max(0, 1 - (1 - h / 1.25) ** 2))) : 0;
        const rightEdge = half - (c === terminal && h < 7 ? slope + end : corner);
        const groove = 1 - ramp(Math.abs(y - fold), .23, .67);
        for (let i = 0; i <= cols; i++) {
          if (edgeOnly && i && i < cols && j && j < rows.length - 1) continue;
          const u = l + (rightEdge - l) * i / cols, k = vertices.length / 3;
          const lip = (1 - ramp(Math.abs(u), 2.22, 5.33)) * (1 - ramp(y - bottom, .19, 3.68));
          const x = front ? face - .255 * groove + .66 * lip - round
            : back + .105 * groove + .19 * ramp(y, 20.8, 23) + .30 * lip * (1 - ramp(d, .1, 1.11)) + round;
          vertices.push(x, y, z - u);
          if (!j) outline.push(k);
          else if (i === cols) right.push(k);
          else if (i === 0) left.push(k);
          if (!edgeOnly && i && j) {
            const a = k - cols - 2;
            if (front) quad(a, a + 1, k, k - 1);
            else quad(a, k - 1, k, a + 1);
          }
        }
      }
      outline.push(...right);
      for (let i = 1; i < cols; i++) outline.push(right.at(-1) - i);
      return outline.concat(left.reverse());
    }
    let prev = grid(rim, true, 0, false);
    const at = i => vertices.slice(3*i, 3*i + 3);
    for (let i = 0; i < prev.length; i++) line(at(prev[i]), at(prev[(i+1) % prev.length]), silver, .76);
    line([face-.245, fold, z-width/2+.2], [face-.245, fold, z+width/2-.2], silver, .5);
    for (const front of [true, false]) for (let i = front ? 1 : 0; i <= 4; i++) {
      const a = (front ? i : 4 - i) * PI / 8;
      const next = grid(rim * (1 - Math.sin(a)), front, rim * (1 - Math.cos(a)), front || i !== 4);
      for (let j = 0; j < prev.length; j++) {
        const k = (j+1) % prev.length;
        quad(prev[j], next[j], next[k], prev[k]);
      }
      prev = next;
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    part(g, c.name, 'terminal', rubber);
  }

  // Profiles are viewed from the left of the body. Their horizontal axis is -Z.
  function box(w, h, r) {
    const a = w/2, b = h/2;
    return new T.Shape().moveTo(a-r, -b).absarc(a-r, -b+r, r, -PI/2, 0)
      .absarc(a-r, b-r, r, 0, PI/2).absarc(-a+r, b-r, r, PI/2, PI)
      .absarc(-a+r, -b+r, r, PI, 1.5*PI).closePath();
  }
  function disc(r) { return new T.Shape().absarc(0, 0, r, 0, 2*PI); }
  function polygon(points) { return new T.Shape(points.map(([u,v]) => new T.Vector2(u,v))).closePath(); }
  function slab(name, outline, x, end, y, z, finish, bevel = .026, hole) {
    if (hole) outline.holes.push(hole);
    const g = new T.ExtrudeGeometry(outline, { depth: end - x - 2*bevel, curveSegments: outline.curves.length === 1 ? 32 : 6,
      bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2 });
    g.rotateY(PI/2).translate(x + bevel, y, z);
    return part(g, name, finish, finish === 'alloy' ? silver : finish === 'recess' ? ink : black);
  }
  function anchor(c) {
    const pin = new T.LatheGeometry([[0,root],[.57,root],[.57,51.75],[.61,52.08],[.71,52.16],[.74,back],[.72,back+.026],[0,back+.026]]
      .map(([r,x]) => new T.Vector2(r,x)), 32);
    pin.rotateZ(-PI/2).translate(0, pinY, c.pin);
    part(pin, 'Flap stem', 'rubber');
    if (c === audio) slab('Flap locator',disc(1.31),51.89,back,20.15,-16.34,'rubber',.045,disc(.69));
    else slab('Flap locator',disc(.47),51.92,back,20.12,-29.32,'rubber',.035);
  }
  function bed(c) {
    const cy = (top + c.bottom) / 2, h = top - c.bottom;
    function profile(grow) {
      const a = c.width / 2 + grow, b = h/2 + grow, r = 2.48 + grow;
      const path = new T.Shape().moveTo(-a + r, -b).lineTo(-4, -b)
        .bezierCurveTo(-3.35,-b, -3.83,-b-1.52, -2.46,-b-1.52).lineTo(2.46,-b-1.52)
        .bezierCurveTo(3.83,-b-1.52, 3.35,-b, 4,-b).lineTo(a-r,-b)
        .absarc(a-r,-b+r,r,-PI/2,0);
      if (c === terminal) path.lineTo(a,b-7).quadraticCurveTo(a,b-6.1,a-.53,b-5.17)
        .lineTo(a-2.68,b-1.21).quadraticCurveTo(a-3.32,b,a-4.68,b);
      else path.absarc(a-r,b-r,r,0,PI/2);
      return path.absarc(-a+r,b-r,r,PI/2,PI).absarc(-a+r,-b+r,r,PI,PI*1.5).closePath();
    }
    slab(c === audio ? 'Port audio bed' : 'Port terminal bed', profile(.55), 51.31, 51.50, cy,c.z,'control',.035);
    const rim = slab('Port surround',profile(.56),51.49,52.07,cy,c.z,'shell',.055,profile(.235));
    const g = rim.geometry, pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i), x = pos.getX(i);
      pos.setX(i, x + .46 * ramp(y,20,23.38));
    }
    g.computeVertexNormals();
    slab('Port stem base',disc(.92),51.47,root,pinY,c.pin,'dark',.025);
    slab('Port stem seat',disc(.96),root,51.82,pinY,c.pin,'dark',.035,disc(.69));
    slab('Port finger recess',box(6.82,1.32,.64),51.48,51.54,c.bottom-.67,c.z,'dark',.012);
  }

  // Legend outlines traced in pixels from the Nikon 190004 reference crop, including the rotated HDMI logo.
  const artwork = {
    MIC: [179,327,202,87,'M185 407V333H207L228 390 248 333H270V407H255V347L235 407H220L199 347V407Z M287 333H301V407H287Z M374 346C335 336 332 360 332 371Q332 404 374 393V405C333 416 317 397 317 371Q317 324 374 333Z'],
    phones: [202,788,157,188,'M216 909L210 871A71 71 0 1 1 350 871L344 909 333 907 339 870A60 60 0 1 0 221 870L227 907Z M222 928L231 926 230 916 241 914 251 969 240 971 238 962 227 964Z M338 928L329 926 330 916 319 914 309 969 320 971 322 962 333 964Z'],
    usb: [635,373,239,115,'M681 426H692Q697 426 700 422L729 394Q734 388 741 388H770A13 13 0 1 1 770 397H742Q738 397 735 400L708 426H848V418L868 430 848 442V435H747L775 463Q778 466 783 466H801V457H825V482H801V474H780Q773 474 768 469L734 435H681A21 21 0 1 1 681 426Z'],
    HDMI: [719,737,71,365,'M724 743H785V765H724Z M724 892V794Q724 777 739 777H785V799H738V823H785V846H738V869H785V892Z M724 994V921Q724 903 741 903H769Q785 903 785 921V994H751V972H771V931Q771 925 765 925H744Q738 925 738 931V994Z M724 1005H785V1028H762V1073H785V1096H724V1073H749V1028H724Z'],
    remote: [656,1494,196,129,'M704 1530Q714 1501 741 1501H808A37.5 37.5 0 0 1 808 1576H741Q714 1576 704 1549A25 25 0 0 0 705 1599H834A8.5 8.5 0 0 1 834 1616H705A43 43 0 0 1 704 1530Z M715 1539A25 25 0 1 0 765 1539A25 25 0 1 0 715 1539Z'],
  };
  function symbol(key, x, y, z, scale = .0315, rotation = 0) {
    if (engraved) return inlay((x > face ? key : 'Port ' + key) + ' marking');
    const [u,v,w,h,d] = artwork[key], cv = document.createElement('canvas');
    cv.width = w*2; cv.height = h*2;
    const ctx = cv.getContext('2d');
    ctx.scale(2,2); ctx.translate(-u,-v); ctx.fillStyle = 'white'; ctx.fill(new Path2D(d),'evenodd');
    const outer = x > face;
    const m = mesh(new T.PlaneGeometry(w*scale,h*scale), x, y, z);
    m.rotation.set(0, PI/2, rotation, 'YXZ');
    m.name = (outer ? key : 'Port ' + key) + ' marking';
    m.material = new T.MeshBasicMaterial({ map:new T.CanvasTexture(cv), color:outer ? 0x141416 : 0x080809,
      transparent:true, depthWrite:false });
    const pixels = ctx.getImageData(0,0,cv.width,cv.height).data;
    for (let i = 0; i < w; i += .17/scale) for (let j = 0; j < h; j += .17/scale) {
      if (pixels[4 * (Math.floor(2*j)*cv.width + Math.floor(2*i)) + 3] < 128) continue;
      const p = new T.Vector3((i-w/2)*scale,(h/2-j)*scale,0).applyEuler(m.rotation).add(m.position);
      point(p.x,p.y,p.z,silver,2);
    }
  }

  function ports(c) {
    const pads = c === audio ? [[12.17,9.46,10.05],[-2.47,9.46,10.05]]
      : [[11.97,10.10,11.08],[-5.01,10.10,17.74],[-24.25,10.10,10.15]];
    for (const [i,[y,w,h]] of pads.entries()) {
      const z = c.z, r = i === 2 ? 1.55 : 2.13;
      slab('Port bezel',box(w,h,r),51.48,51.70,y,z,'poly',.065);
      slab('Port bead',box(w-.09,h-.09,r),51.65,51.865,y,z,'selector',.045,box(w-.62,h-.62,r-.24));
      moving(c.name, () => {
        slab('Flap sealing rim',box(w+.99,h+.99,r+.46),51.65,back,y,z,'rubber',.061,box(w+.45,h+.45,r+.22));
        if (i === 2) return;
        const a = h/2 - 2.1;
        slab('Flap cross rib',polygon([[-2.63,-.44],[-.46,-.44],[-.46,-a],[.46,-a],[.46,-.44],[2.63,-.44],
          [2.63,.44],[.46,.44],[.46,a],[-.46,a],[-.46,.44],[-2.63,.44]]),52.035,back,y,z,'rubber',.034);
      });
    }
    if (c === audio) {
      for (const y of [11.43,-3.22]) {
        const z = -13.06;
        slab('Port socket',disc(2.41),51.67,51.98,y,z,'control',.066,disc(1.85));
        slab('Port well',disc(1.81),51.68,51.735,y,z,'recess',.012);
        slab('Port contact',box(.29,.54,.12),51.72,51.79,y-1.35,z-.62,'alloy',.014);
      }
      symbol('MIC',51.73,14.88,-13.06,.019);
      symbol('phones',51.73,.86,-10.04,.010);
    } else {
      const plug = (outer, inner, y, z, tw, th, offset) => {
        slab('Port shell',outer,51.67,51.975,y,z,'alloy',.028,inner);
        slab('Port well',inner,51.67,51.739,y,z,'recess',.012);
        slab('Port insert',box(tw,th,.124),51.72,51.90,y,z-offset,'control',.031);
      };
      plug(box(3.04,8.89,1.47),box(2.64,8.47,1.27),11.94,-29.86,.42,6.23,0);
      const hdmi = d => polygon([[-2.53+d,-6.58+d],[-2.06+d,-7.12+d],[.68-d,-7.12+d],[.68-d,-6.54+d],
        [2.53-d,-4.8+d],[2.53-d,4.8-d],[.68-d,6.54-d],[.68-d,7.12-d],[-2.06+d,7.12-d],[-2.53+d,6.58-d]]);
      plug(hdmi(0),hdmi(.23),-5.02,-28.47,.68,10.28,.72);
      const remote = d => polygon([[-1.75+d,-2.85+d],[-1.52+d,-3.07+d],[1.22-d,-3.07+d],[1.75-d,-2.39+d],
        [1.75-d,2.83-d],[1.51-d,3.07-d],[-1.52+d,3.07-d],[-1.75+d,2.85-d]]);
      plug(remote(0),remote(.18),-24.12,-29.15,.54,4.0,.69);
      symbol('usb',51.73,11.94,-25.73,.015,-PI/2);
      symbol('HDMI',51.73,-5.02,-24.81,.021,PI);
      symbol('remote',51.73,-21.94,-25.01,.014);
      slab('Port latch recess',box(5.15,2.64,.36),51.48,51.55,-15.98,c.z,'recess',.013);
    }
  }

  function build() {
    for (const c of covers) moving(c.name, () => skin(c));
    for (const c of covers) {
      bed(c);
      ports(c);
      moving(c.name, () => {
        anchor(c);
        for (const key of c === audio ? ['MIC','phones'] : ['usb','HDMI','remote']) {
          const [u,v,w,h] = artwork[key];
          symbol(key,face+.018,25.7915-(v+h/2)*.0315,-3.755-(u+w/2)*.0315);
        }
      });
    }
    return covers.map(c => [c.name, (top+c.bottom)/2, c.z, c.width, top-c.bottom]);
  }
  return { build, pose };
})();
