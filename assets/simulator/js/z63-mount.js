// Local +Z faces the lens. The machined seating face is z = 0, the imaging plane z = -16.
function buildBodyMount(flangeZ = 4) {
  const deg = Math.PI / 180, turn = 2 * Math.PI;
  const edge = 0xe0e5ee, shade = 0x87929f, gold = 0xffd689;
  const polar = (r, a) => [r * Math.cos(a * deg), r * Math.sin(a * deg)];
  function part(name, finish, geometry, z = 0, x = 0, y = 0) {
    const m = mesh(geometry, x, y, flangeZ + z);
    m.name = name;
    m.userData.finish = finish;
    return m;
  }
  function lathe(profile, segments = 144) {
    const g = new T.LatheGeometry(profile.map(p => new T.Vector2(...p)), segments);
    // At each end of a solid pin the two pole vertices coincide. Keep just the fan triangle.
    if (profile[0][0] === 0) {
      const stride = (profile.length - 1) * 6;
      g.setIndex(Array.from(g.index.array).filter((_, i) => i % stride >= 3 && i % stride < stride - 3));
    }
    return g.rotateX(Math.PI / 2);
  }
  function circle(x, y, r, n) {
    return new T.Shape(new T.Path().absarc(x, y, r, 0, turn).getPoints(n / 2).slice(0, -1));
  }
  function relief(shape, depth, bevel = 0, curveSegments = 4) {
    return new T.ExtrudeGeometry(shape, {
      depth, curveSegments, bevelEnabled: !!bevel, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1,
    });
  }
  function arc(inner, outer, from, to) {
    return new T.Shape().absarc(0, 0, outer, from * deg, to * deg)
      .absarc(0, 0, inner, to * deg, from * deg, true).closePath();
  }
  // Clear the two cast key surrounds, including their bevels, without trimming the rest of the boss.
  const skirt = lathe([[32.76, -4], [40, -4], [40, -3.57], [39.46, -3.07],
    [38.42, -3.05], [38.24, -2.96], [38.16, -2.79], [38.09, -2.67], [35.18, -1.14],
    [34.9, -1.11], [33.13, -1.11], [33.13, -1.71], [32.76, -1.71], [32.76, -4]], 160);
  const pos = skirt.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), r = Math.hypot(x, y);
    if (r < 36) continue;
    const a = Math.atan2(y, x) / deg;
    const gap = Math.min(Math.abs(a) - 13, Math.abs((a + 360) % 360 - 194) - 29);
    const f = T.MathUtils.smoothstep(gap, 0, 3.5);
    const k = T.MathUtils.lerp(37.49 + (r - 38) * .07, r, f) / r;
    pos.setXY(i, x * k, y * k);
  }
  skirt.computeVertexNormals();
  part('Mount cast boss', 'shell', skirt);
  part('Mount stepped collar', 'control', lathe([[33.04, -1.3], [35.32, -1.3], [35.32, -1.13],
    [35.24, -1.01], [34.4, -.59], [34.26, -.55], [33.04, -.55], [33.04, -1.3]]));
  part('Mount alignment socket', 'dark', lathe([[.82, -.16], [1.11, -.16], [1.11, .04],
    [1, .13], [.82, .13], [.82, -.16]], 28), -1.91, 23.94, 28.02).rotation.set(-.35, .3, 0);
  part('Mount alignment dot', 'ivory', lathe([[0, -.13], [.91, -.13], [.91, .26], [.8, .4],
    [.63, .46], [0, .46]], 28), -1.91, 23.94, 28.02).rotation.set(-.35, .3, 0);
  ring(0, 0, flangeZ - .54, 34.29, shade, false, .8);
  ring(23.94, 28.02, flangeZ - 1.42, .69, 0xffffff, false, .32);

  // Nikon 190047, 5000 x 3750. Axis (3006.2, 2140.7), about 30.04 pixels/mm at the flange.
  const plate = circle(0, 0, 32.8, 192), pinX = 30.42;
  plate.holes.push(circle(0, 0, 27.59, 192));
  const bolts = [[-21.4, 21.4], [21.4, 21.4], [-21.4, -21.4], [21.4, -21.4]];
  for (const [x, y] of bolts) plate.holes.push(circle(x, y, 1.7, 32));
  plate.holes.push(circle(pinX, 0, 1.23, 32));
  const face = relief(plate, 1.53, .09);
  const { position, uv } = face.attributes;
  const tangent = new T.BufferAttribute(new Float32Array(4 * position.count), 4);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), r = Math.hypot(x, y);
    uv.setXY(i, .5 + x / 65.78, .5 + y / 65.78);
    tangent.setXYZW(i, -y / r, x / r, 0, 1);
  }
  face.setAttribute('tangent', tangent);
  part('Mount stainless flange', 'mountSteel', face, -1.62);
  ring(0, 0, flangeZ, 32.78, edge, false, .59);
  ring(0, 0, flangeZ, 27.6, edge, false, .54);
  // The four bayonet lands have different spans. Leave the intervening slots open.
  const lands = [[41.25, 88.35], [127.7, 168.55], [219.95, 262.55], [308.5, 350.55]];
  for (const [i, [a, b]] of lands.entries()) {
    part('Mount bayonet lug ' + (i + 1), 'alloy', relief(arc(26.48, 27.59, a + .29, b - .29), 1.13, .14, 14), -1.64);
    ring(0, 0, flangeZ - .36, 26.44, edge, false, .44, a * deg, b * deg);
    for (const t of [a, b]) line([...polar(26.4, t), flangeZ - .38], [...polar(27.49, t), flangeZ - .38], edge, .32);
  }
  const backing = circle(0, 0, 32.76, 160);
  backing.holes.push(circle(0, 0, 27.94, 144), circle(pinX, 0, 1.24, 32));
  part('Mount backing ring', 'dark', relief(backing, 2.29), -4);
  part('Mount lock pin seat', 'dark', lathe([[.99, -3.96], [1.16, -3.96], [1.16, -.17],
    [1.08, -.09], [.99, -.09], [.99, -3.96]], 32), 0, pinX);
  moving('Lock pin', () => {
    part('Mount lock pin', 'alloy', lathe([[0, -1.45], [.92, -1.45], [.92, 1.03], [.88, 1.16],
      [.74, 1.25], [.67, 1.28], [0, 1.28]], 32), 0, pinX);
    ring(pinX, 0, flangeZ + 1.28, .73, edge, false, .29);
  });

  // Through-cut cruciform drive over a recessed dark floor. The two inner fasteners are black.
  const head = circle(0, 0, 1.31, 32);
  const cross = [], origin = new T.Vector2();
  for (let i = 0; i < 4; i++) {
    for (const [x, y] of [[.99, -.22], [.99, .22], [.46, .22], [.29, .29], [.22, .46]]) {
      cross.push(new T.Vector2(x, y).rotateAround(origin, i * Math.PI / 2));
    }
  }
  head.holes.push(new T.Path(cross));
  const drive = relief(head, .32, .065);
  const seat = new T.CylinderGeometry(1.63, 1.63, .38, 32).rotateX(Math.PI / 2);
  function screw(name, finish, x, y, z) {
    part(name + ' recess', 'dark', seat, z - .61, x, y);
    part(name, finish, drive, z - .385, x, y);
    ring(x, y, flangeZ + z, 1.28, finish === 'alloy' ? edge : shade, false, .35);
    for (const [u, v] of [[.96, 0], [0, .96]]) {
      line([x - u, y - v, flangeZ + z - .18], [x + u, y + v, flangeZ + z - .18], shade, .29);
    }
  }
  bolts.forEach(([x, y], i) => screw('Mount flange screw ' + (i + 1), 'alloy', x, y, -.08));

  part('Mount light well', 'dark', lathe([[27.11, -16.08], [27.94, -16.08], [27.94, -1.5],
    [27.57, -1.5], [27.57, -3.36], [27.39, -3.55], [27.39, -4.78], [27.12, -4.95],
    [27.12, -5.17], [27.32, -5.32], [27.32, -6.31], [27.11, -6.47], [27.11, -16.08]]));
  const deck = circle(0, 0, 27.28, 144);
  deck.holes.push(roundedPath(0, 0, 44.16, 32.06, 1.36));
  part('Mount chamber mask', 'control', relief(deck, 3.9, .08), -15.86);
  part('Mount lower ledge', 'socket', relief(arc(25.17, 26.73, 220.4, 319.6), .48, .05, 18), -11.98);
  part('Mount lower light trap', 'control', relief(new T.Shape().absarc(0, 0, 25.21, 220.5 * deg, 319.5 * deg)
    .absarc(0, 0, 20.68, 309.1 * deg, 230.9 * deg, true).closePath(), .22, .04, 16), -11.97);
  const seatPlate = new T.Shape().absarc(0, 0, 27.81, 41 * deg, 139 * deg)
    .absarc(0, 0, 21.18, 120.5 * deg, 59.5 * deg, true).closePath();
  for (const x of [-16.34, 16.34]) seatPlate.holes.push(circle(x, 20.15, 1.67, 32));
  part('Mount contact bridge', 'control', relief(seatPlate, 4.1, .07, 22), -12.06);
  for (const [i, x] of [-16.34, 16.34].entries()) {
    screw('Mount bridge screw ' + (i + 1), 'socket', x, 20.15, -7.96);
  }
  // Rounded carrier and individually sprung contact tips, spaced by six degrees at R22.95.
  const radius = 22.95, half = 1.16;
  const outline = new T.Shape().absarc(0, 0, radius + half, 60 * deg, 120 * deg)
    .absarc(...polar(radius, 120), half, 120 * deg, 300 * deg)
    .absarc(0, 0, radius - half, 120 * deg, 60 * deg, true)
    .absarc(...polar(radius, 60), half, 240 * deg, 420 * deg).closePath();
  const path = outline.getPoints(12);
  const carrier = new T.Shape(path.filter((p, i) => p.distanceToSquared(path[(i + 1) % path.length]) > 1e-10));
  const tip = lathe([[0, -7.98], [.52, -7.98], [.52, -6.23], [.49, -6.06],
    [.37, -5.9], [.2, -5.8], [0, -5.76]], 16);
  for (let i = 0; i < 11; i++) {
    const [x, y] = polar(radius, 120 - 6 * i);
    carrier.holes.push(circle(x, y, .74, 16));
    part('Mount contact ' + (i + 1), 'mountGold', tip, 0, x, y);
    ring(x, y, flangeZ - 5.93, .39, gold, false, .225);
    point(x - .09, y + .12, flangeZ - 5.75, 0xfff9dc);
  }
  part('Mount contact carrier', 'selector', relief(carrier, 1.03, .06), -7.97);
  ring(0, 0, flangeZ - 6.88, 21.79, shade, false, .64, 60 * deg, 120 * deg);

  // The blue filter rim and the green active area are separate from the black carrier.
  const frame = roundedPath(0, 0, 43.44, 31.32, 1.19);
  frame.holes.push(roundedPath(0, 0, 40.54, 28.54, 1.27));
  part('Sensor recessed frame', 'socket', relief(frame, 1.58, .125), -15.89);
  const filter = roundedPath(0, 0, 39.96, 27.96, .98);
  filter.holes.push(roundedPath(-.39, 0, 36.22, 24.27, .13));
  part('Sensor filter rim', 'sensorEdge', relief(filter, .54, .055), -15.932);
  const border = roundedPath(0, 0, 38.13, 24.66, .55);
  border.holes.push(roundedPath(-.39, 0, 36.08, 24.1, .1));
  part('Sensor edge mask', 'glass', relief(border, .15, .035), -15.284);
  part('Sensor carrier', 'dark', relief(roundedPath(0, 0, 43.45, 31.31, 1.21), .78), -16.83);
  const flutes = [];
  for (const s of [-1, 1]) {
    for (const x of [23.74, 23.97, 24.2, 24.43]) {
      const h = 2 * Math.sqrt(27.17 ** 2 - x ** 2);
      flutes.push(new T.Shape().moveTo(s * x - .05, -h / 2).lineTo(s * x + .05, -h / 2)
        .lineTo(s * x + .05, h / 2).lineTo(s * x - .05, h / 2).closePath());
    }
  }
  part('Mount side light traps', 'dark', relief(flutes, .19, .024), -11.95);
  const key = roundedPath(0, 0, 1.59, 10.64, .26);
  part('Mount chamber tab', 'selector', relief(key, .56, .09), -11.77, 22.87);
  for (const [x, w, h, z, color] of [[0, 40.54, 28.54, -14.21, shade], [-.39, 35.9, 23.9, -15.97, 0x69d7df]]) {
    for (const s of [-1, 1]) {
      line([x - w / 2, s * h / 2, flangeZ + z], [x + w / 2, s * h / 2, flangeZ + z], color, .53);
      line([x + s * w / 2, -h / 2, flangeZ + z], [x + s * w / 2, h / 2, flangeZ + z], color, .53);
    }
  }
  // Linear RGB on a planar UV grid. The studio environment supplies the moving specular reflection.
  const sensor = new T.PlaneGeometry(35.9, 23.9, 32, 22);
  const tex = sensor.attributes.uv, rgb = new T.BufferAttribute(new Float32Array(3 * tex.count), 3);
  for (let i = 0; i < tex.count; i++) {
    const u = tex.getX(i), v = tex.getY(i);
    const band = Math.exp(-((u + v - 1.02) ** 2) / .087);
    const amber = band * Math.exp(-((u - .23) ** 2) / .043);
    const violet = band * Math.exp(-((u - .47) ** 2) / .069);
    const cyan = band * Math.exp(-((u - .82) ** 2) / .07);
    const falloff = .51 + .49 * T.MathUtils.smoothstep(Math.min(u, v, 1 - u, 1 - v), 0, .12);
    rgb.setXYZ(i, falloff * (.019 + .242 * amber + .067 * violet + .012 * (1 - v)),
      falloff * (.083 + .165 * amber + .129 * cyan + .018 * violet),
      falloff * (.009 + .034 * amber + .257 * violet + .237 * cyan));
    if (band > .26) {
      point((u - .5) * 35.9 - .39, (v - .5) * 23.9, flangeZ - 16, new T.Color().fromBufferAttribute(rgb, i).multiplyScalar(2.25), 0);
    }
  }
  sensor.setAttribute('color', rgb);
  part('Sensor coated FX plane', 'sensorCoat', sensor, -16, -.39);

  // Matching lens-side bayonet. With the white dots aligned, all four tabs clear the
  // body lands. The pin engages its own bore when the barrel returns to the index.
  onLens = true;
  mount(0, 0, -flangeZ, 0, 0, () => {
    const plate = circle(0, 0, 32.53, 160);
    plate.holes.push(circle(0, 0, 25.99, 144), circle(pinX, 0, 1.26, 28));
    const bolts = [25, 102, 202, 292].map(a => polar(30.22, a));
    for (const [x, y] of bolts) plate.holes.push(circle(x, y, 1.71, 32));
    part('Lens steel flange', 'alloy', relief(plate, 1.41, .08), .095);
    for (const [i, [x, y]] of bolts.entries()) {
      const start = solid.children.length, heads = layers.map(l => l.length);
      screw('Lens flange screw ' + (i + 1), 'alloy', x, y, -.1);
      for (const p of solid.children.slice(start)) {
        p.position.z = 2 * flangeZ - p.position.z;
        p.rotation.x = Math.PI;
      }
      layers.forEach((l, i) => {
        for (let j = heads[i] + 2; j < l.length; j += 3) l[j] = 2 * flangeZ - l[j];
      });
    }
    part('Lens flange seal', 'rubber', lathe([[32.68, .21], [33.12, -.08], [33.85, -.21],
      [34.11, -.05], [34.72, .96], [34.6, 1.73], [32.52, 1.73], [32.66, 1.56], [32.68, .21]]));
    part('Lens barrel heel', 'control', lathe([[20.81, 1.79], [34.5, 1.79], [34.66, 1.95],
      [34.66, 2.67], [20.81, 2.67], [20.81, 1.79]]));
    part('Lens lock socket', 'dark', lathe([[0, 1.43], [1.15, 1.43], [1.15, 1.69], [0, 1.69]], 24), 0, pinX);
    part('Lens bayonet sleeve', 'control', lathe([[20.78, -4.86], [24.92, -4.86], [25.67, -4.24],
      [26.06, -3.97], [26.06, 1.66], [20.78, 1.66], [20.78, -4.86]]));
    for (const [i, [a, b]] of [[48, 78], [136, 162], [230, 251], [315, 342]].entries()) {
      part('Lens bayonet tab ' + (i + 1), 'alloy', relief(arc(25.97, 27.25, a, b), 1.07, .06, 12), -3.12);
      ring(0, 0, flangeZ - 3.15, 27.16, edge, false, .5, a * deg, b * deg);
    }
    part('Lens terminal block', 'socket', relief(arc(20.95, 25.04, 55.6, 124.4), .63, .06, 18), -5.55);
    for (let i = 0; i < 11; i++) {
      const a = 120 - 6 * i;
      part('Lens contact ' + (i + 1), 'mountGold', relief(arc(21.71, 24.33, a - 2.15, a + 2.15), .088, .026), -5.73);
      line([...polar(21.82, a), flangeZ - 5.76], [...polar(24.22, a), flangeZ - 5.76], gold, .31);
    }
    for (const r of [18, 20.74, 25.94, 32.57, 34.19]) ring(0, 0, flangeZ + (r < 26 ? -4.86 : .04), r, shade, false, .66);
  });
  onLens = false;
}

// Register these finishes once with the studio. No image assets or shader patches.
function bodyMountMaterials() {
  // Mirror one quadrant of the turned face. The reference shows a 0.20 mm tool pitch.
  const n = 640, pixels = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const r = Math.sqrt((x + .5) ** 2 + (y + .5) ** 2) * 32.89 / n;
      if (r < 27.34 || r > 33) continue;
      const i = 4 * (x + y * n);
      pixels[i] = pixels[i + 1] = pixels[i + 2] = 201 + 52 * Math.cos(r * 10 * Math.PI);
      pixels[i + 3] = 255;
    }
  }
  const grain = new T.DataTexture(pixels, n, n);
  grain.repeat.set(2, 2);
  grain.offset.set(-1, -1);
  grain.wrapS = grain.wrapT = T.MirroredRepeatWrapping;
  grain.magFilter = T.LinearFilter;
  grain.minFilter = T.LinearMipmapLinearFilter;
  grain.generateMipmaps = true;
  grain.needsUpdate = true;
  return {
    mountSteel: new T.MeshPhysicalMaterial({
      color: 0xaaa7a4, map: grain, anisotropy: .84, anisotropyRotation: Math.PI / 2,
      roughness: .39, metalness: .86, envMapIntensity: .34,
    }),
    mountGold: new T.MeshStandardMaterial({ color: 0xf6c568, roughness: .22, metalness: .87, envMapIntensity: .73 }),
    sensorEdge: new T.MeshStandardMaterial({ color: 0x10428b, roughness: .19, metalness: .52, envMapIntensity: .18 }),
    sensorCoat: new T.MeshStandardMaterial({ vertexColors: true, roughness: .235, metalness: .73, envMapIntensity: .48 }),
  };
}
