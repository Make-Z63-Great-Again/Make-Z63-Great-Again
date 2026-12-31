// Sections on the underside use (X, Z), sections on the card side use (Z, Y). Dimensions in mm.
function bayPart(name, path, plane, depth, finish, bevel = 0.1, side = false) {
  const shape = new T.ExtrudeGeometry(path, {
    depth, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: name === "Battery pack" || name === "Battery end cap" ? 72 : 12,
  });
  const color = { dark: ink, alloy: silver, amber: 0xffb51c, rubber }[finish] ?? black;
  const part = mesh(shape, side ? plane : 0, side ? 0 : plane, 0, color);
  if (side) part.rotation.y = -PI / 2;
  else part.rotation.x = PI / 2;
  part.name = name;
  part.userData.finish = finish;
  return part;
}

function batteryOutline(gap = 0, slot) {
  const l = -82.04 - gap, r = -58.67 + gap, front = 15.67 + gap, rear = -31.52 - gap;
  const path = new T.Shape().moveTo(l, -25.7).lineTo(l, 1.82)
    .bezierCurveTo(l, 9.86, -78.66, front, -72.13, front)
    .lineTo(-61.7, front).quadraticCurveTo(r, front, r, 12.42);
  // Only the grip base opens out around the fixed pin and the rotating sleeves.
  if (slot) path.lineTo(r, slot.front).lineTo(slot.right, slot.front).lineTo(slot.right, slot.rear).lineTo(r, slot.rear);
  return path.lineTo(r, -28.6).quadraticCurveTo(r, rear, -61.7, rear)
    .lineTo(-76.32, rear).quadraticCurveTo(l, rear, l, -25.7);
}

function buildBatteryCover() {
  const cover = batteryOutline();
  cover.holes.push(roundedPath(-75.18, -6.56, 7.61, 9.74, 2.09));
  moving("Battery door", () => {
    bayPart("Battery door", cover, -41.48, 0.51, "shell", 0.16);
    const boundary = cover.getPoints(10);
    for (let i = 1; i < boundary.length; i++) {
      const a = boundary[i-1], b = boundary[i];
      line([a.x,-42.18,a.y], [b.x,-42.18,b.y], white, 0.59);
    }
  });
  moving("Battery latch", () => {
    bayPart("Battery latch", roundedPath(-75.58, -6.56, 1.91, 7.67, 0.83), -41.61, 0.57, "keycap", 0.18);
    for (const x of [-76.55, -74.61]) line([x,-42.32,-10.03], [x,-42.32,-3.08], silver, 0.46);
  });
}

const cardPivot = { x: -84.4, z: -19.9, slide: 1.54 };

function buildBatteryBay() {
  const foot = new T.Shape().moveTo(-84.08,-34.82).lineTo(-84.08,-6.77)
    .bezierCurveTo(-84.08,11.8,-82.5,22.1,-67.6,22.1)
    .bezierCurveTo(-57,22.1,-50.28,18,-49.84,12.11)
    .lineTo(-49.11,3.39).quadraticCurveTo(-48.87,-0.77,-45.26,-0.77)
    .lineTo(-32.52,-0.77).lineTo(-25.29,-1.63).lineTo(25.29,-1.63).lineTo(32.52,-0.77)
    .lineTo(44.73,-0.77).quadraticCurveTo(52,-0.77,52,-8.1).lineTo(52,-36.44)
    .quadraticCurveTo(52,-40.42,44.73,-40.42).lineTo(-75.58,-40.42)
    .quadraticCurveTo(-84.08,-40.42,-84.08,-34.82);
  const slot = { right: -52.34, front: -8.17, rear: -23.49 }; // 0.015 mm end play per side
  const opening = batteryOutline(1.16, slot);
  foot.holes.push(opening);
  const pad = roundedPath(-0.5, -21.03, 90.71, 29.15, 2.01);
  for (const [x,z,r] of baseHoles) {
    for (const [section, radius] of [[foot, r + 0.8], [pad, r + 0.02]]) {
      // Omit the duplicate end of a full arc to keep the bevel manifold at the seam.
      section.holes.push(new T.Path(Array.from({length: 48}, (_,i) => {
        const a = tau * i / 48;
        return new T.Vector2(x + radius * Math.cos(a), z + radius * Math.sin(a));
      })));
    }
    mount(x,-42.23,z,PI,0,() => {
      const bore = r - (x || z < -20 ? 0.6 : 1.54);
      turned(x || z < -20 ? "Locating recess" : "Tripod socket", [
        [bore,-1.95],[r-0.14,-1.95],[r-0.14,-0.21],[r-0.21,-0.06],
        [bore+0.22,-0.06],[bore,-0.29],[bore,-1.95],
      ], x || z < -20 ? black : silver);
    });
  }
  const base = bayPart("Grip base", foot, -38.73, 2.55, "shell", 0.72).geometry;
  // The end under the ports tapers into a radiused heel. Keep the plate and screw bores level.
  const v = base.attributes.position;
  for (let i = 0; i < v.count; i++) {
    const x = v.getX(i), z = v.getY(i), h = 3.27 - v.getZ(i);
    // Keep square end walls at the pin instead of carrying the bevel into its seats.
    if (x > -58 && x < slot.right + 1 && z > slot.rear - 1 && z < slot.front + 1)
      v.setY(i, T.MathUtils.clamp(z, slot.rear, slot.front));
    if (x > 45.5) v.setX(i, x - (3.62 - .55 * h + .75 * Math.max(0, 1 - 1.35 * h) ** 2) * (x - 45.5) / 7.22);
    if (z < -34) v.setZ(i, v.getZ(i) - (x < 0 ? 1.84 : 1.48) * ((z + 34) / 6.4) ** 2);
  }
  // Keep the opening's outward bevel. Reverse its wall faces only, after extrusion.
  const { curveSegments, bevelSegments } = base.parameters.options;
  const wallSize = path => (path.getPoints(curveSegments).length - 1) * (1 + 2 * bevelSegments) * 6;
  const start = base.groups[1].start + wallSize(foot), end = start + wallSize(opening);
  const indices = Array.from({ length: v.count }, (_,i) => i);
  for (let i = start; i < end; i += 3) [indices[i], indices[i+1]] = [i+1, i];
  base.setIndex(indices);
  base.computeVertexNormals();
  bayPart("Base plate", pad, -41.93, 0.21, "selector", 0.09);
  const rails = [];
  for (let i = 0; i < 10; i++) {
    const z = -8.92 - i * 2.69;
    const segments = [[i < 2 || i > 7 ? -38.65 : -43.52,-26.87], [26.88, i < 2 || i > 7 ? 36.94 : 42.83]];
    if (i > 0 && i < 4) segments[1][1] = 30.21;
    if (i === 4) segments.push([-24.31,24.34]);
    else {
      const cut = i < 2 ? 15.56 : i === 2 ? 11.16 : i < 7 ? 5.96 : 11.44;
      segments.push([-24.31,-cut],[cut,24.34]);
    }
    for (const [l,r] of segments) rails.push(roundedPath((l+r)/2, z, r-l, 1.02, 0.49));
  }
  bayPart("Base plate ribs", rails, -42.21, 0.068, "rubber", 0.056);
  for (const [x,z] of [[-42.1,-10.14],[-42.1,-31.94],[-12.63,-10.3],[-7.72,-30.67],
    [7.72,-30.67],[12.63,-10.3],[41.1,-10.14],[41.1,-31.94],[-77.82,-34.59],[-55.98,-3.4]]) {
    mount(x,-42.21,z,PI,0,() => {
      tube(0,-0.12,0,1.82,0.36,ink,true);
      turned("Base screw", [[0,-0.22],[1.49,-0.22],[1.5,-0.05],[1.29,0.08],[0,0.08]], black);
      for (const [w,d] of [[1.73,0.34],[0.34,1.73]]) block(0,0.092,0,w,0.035,d,ink);
    });
  }

  // A shallow rim under the cover surrounds the two rounded cells of the EN-EL15c.
  const well = batteryOutline(0.33);
  well.holes.push(new T.Path().moveTo(-81.67, -23.75).lineTo(-81.67, 2.11)
    .bezierCurveTo(-81.67, 10.16, -78.19, 13.98, -72.08, 13.98)
    .lineTo(-62.12, 13.98).quadraticCurveTo(-59.85, 13.98, -59.85, 10.93)
    .lineTo(-59.85, -24.15).quadraticCurveTo(-59.85, -27.22, -62.96, -27.22)
    .lineTo(-77.52, -27.22).quadraticCurveTo(-81.67, -27.22, -81.67, -23.75));
  bayPart("Battery well", well, -38.52, 2.07, "selector", 0.14);
  bayPart("Battery well floor", roundedPath(-70.77, -6.1, 21.32, 39.47, 3.4), 14.16, 0.26, "dark", 0.08);
  const cell = new T.Shape().moveTo(-60.65,-24.13).lineTo(-60.65,11.86)
    .lineTo(-62.34,12.82).lineTo(-73.81,12.82)
    .bezierCurveTo(-82.31,12.07,-82.39,-2.67,-78.23,-6.08)
    .bezierCurveTo(-82.51,-10.04,-82.41,-24.37,-73.81,-25.04)
    .lineTo(-62.34,-25.04).closePath();
  moving("Battery pack", () => {
    bayPart("Battery pack", cell, 13.11, 53.12, "covers", 0.19);
    bayPart("Battery end cap", cell, -40.05, 0.21, "poly", 0.079);
    bayPart("Battery end seam", roundedPath(-70.63,-6.11,0.13,37.82,0.06), -40.34, 0.051, "dark", 0.02);
    line([-70.63,-40.42,-24.87], [-70.63,-40.42,12.69], silver, 0.72);
    const seam = cell.getPoints(12);
    for (let i = 1; i < seam.length; i++) {
      const a = seam[i-1], b = seam[i];
      line([a.x,-40.37,a.y], [b.x,-40.37,b.y], silver, 0.53);
    }
    for (const z of [-24.17,11.95]) {
      block(-60.54,-18.59,z,0.35,39.12,0.64,black).name = "Battery guide";
    }
    const label = rearPanel(-68.25,-28.7,-24.97,9.85,20.21,0.09,1.17,ink);
    label.name = "Battery nameplate";
    mark("EN-EL15c",-68.25,-33.14,-25.28,8.62,2.83,0,PI,0,0xc3c4c4);
    mark("7.0 V",-68.25,-30.24,-25.28,5.68,2.13,0,PI,0,0xa9a9aa);
    mark("2280 mAh",-68.25,-27.87,-25.28,8.54,2.16,0,PI,0,0xa9a9aa);
    mark("Nikon",-68.34,-32.37,13.05,9.29,4.27,0,0,0,0x999999);
  });
  moving("Battery catch", () => {
    const tab = new T.Shape().moveTo(-76.9,-29.41).lineTo(-70.46,-29.41).lineTo(-70.46,-27.32)
      .lineTo(-71.9,-24.12).lineTo(-74.08,-24.12).lineTo(-76.9,-27.65).closePath();
    // Keep the exposed face at -41.10 and clear the well rim behind the sliding tab.
    bayPart("Battery catch",tab,-40.9,0.09,"amber",0.11);
    const thumb = new T.Shape().moveTo(-75.67,-28.84).lineTo(-73.08,-24.52).lineTo(-71.14,-28.84)
      .lineTo(-73.06,-26.88).closePath();
    bayPart("Battery release lip",thumb,-40.95,0.22,"amber",0.096);
    line([-75.83,-41.29,-28.96],[-73.24,-41.29,-25.21],0xffba27,0.42);
    line([-73.24,-41.29,-25.21],[-70.81,-41.29,-28.96],0xffba27,0.42);
  });
  const hinge = tube(-53.91,-41.26,-15.83,1.13,15.29,ink);
  hinge.name = "Battery hinge pin";
  moving("Battery door", () => {
    bayPart("Battery hinge leaf",roundedPath(-56.885,-15.83,2.91,13.53,0.42),-41.12,0.86,"covers",0.17);
    // Revolve a closed, chamfered section around the unchanged 1.13 mm radius pin.
    const sleeve = new T.LatheGeometry([
      [1.2,-1.74],[1.24,-1.78],[1.35,-1.78],[1.4,-1.73],
      [1.4,1.73],[1.35,1.78],[1.24,1.78],[1.2,1.74],[1.2,-1.74],
    ].map(([r,h]) => new T.Vector2(r,h)),64);
    // Mill a flat against the leaf at X = -55.26, clear of the bore.
    const rim = sleeve.attributes.position;
    for (let i = 0; i < rim.count; i++) if (rim.getX(i) < -1.35) rim.setX(i, -1.35);
    sleeve.computeVertexNormals();
    for (const z of [-21.2,-10.46]) {
      const knuckle = mesh(sleeve,-53.91,-41.26,z,black);
      knuckle.rotation.x = PI / 2;
      knuckle.name = "Battery hinge knuckle";
    }
    // The dark pocket floor sits between the cover liner and the travelling latch.
    bayPart("Battery latch pocket",roundedPath(-75.18,-6.56,7.25,9.38,1.91),-41.36,0.02,"dark",0.01);
    const arrow = new T.Shape().moveTo(-70.37,-4.83).lineTo(-67.29,-6.56).lineTo(-70.37,-8.29).closePath();
    const lock = new T.Shape().absarc(-64.83,-6.56,1.53,0.64,tau-0.64).lineTo(-65.03,-6.56).closePath();
    lock.holes.push(new T.Path().absarc(-64.83,-6.56,1.22,0.93,tau-0.93).lineTo(-65.49,-6.56).closePath());
    bayPart("Battery latch arrow",[arrow,lock],-42.14,0.036,"dark",0.027);
    for (const z of [-24.93,9.26]) {
      const stud = mesh(new T.SphereGeometry(0.96,24,12),-76.54,-42.13,z,ink);
      stud.name = "Battery cover dimple";
      stud.scale.y = 0.38;
    }
    const plate = batteryOutline(-1.28);
    plate.holes.push(roundedPath(-73.16,-26.74,7.99,6.52,0.71));
    plate.holes.push(roundedPath(-62.58,-15.71,3.21,9.46,0.45));
    bayPart("Battery cover liner",plate,-40.98,0.29,"alloy",0.074);
    for (const z of [-20.42,-12.05,5.46]) {
      bayPart("Battery cover pad",roundedPath(-77.54,z,3.41,5.71,0.58),-40.56,0.44,"rubber",0.115);
      tube(-65.87,-40.92,z,0.86,0.26,silver,true).name = "Battery cover rivet";
    }
    for (const z of [-12.41,-9.73,-3.14,-0.49]) {
      bayPart("Battery cover rib",roundedPath(-69.44,z,10.27,0.46,0.17),-40.68,0.27,"alloy",0.085);
    }
    const insert = roundedPath(-70.52,-6.56,9.83,5.7,0.83);
    bayPart("Battery cover spring",insert,-40.65,0.21,"selector",0.1);
    mark("cell",-70.52,-40.52,-6.56,5.11,8.73,upAngle,0,PI/2,0xbdbdbe);
    for (const z of [-24.19, 9.41]) {
      tube(-75.59,-40.94,z,0.88,0.21,black,true).name = "Battery liner screw";
      for (const a of [0,PI/2]) block(-75.59,-40.815,z,1.26,0.045,0.22,ink).rotation.y = a;
    }
  });
}

// Re-drawn labels use the same canvas in the browser and the packed Blender file.
function cardArtwork(ctx, text) {
  const rect = (color,x,y,w,h,r = 0) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x,y,w,h,r);
    ctx.fill();
  };
  const write = (value, color, font, y, x = 256, w = 460) => {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.fillText(value,x,y,w);
  };
  if (text === "HOT CARD") {
    ctx.save();
    ctx.clip(new Path2D("M0 0H512V421L438 512H74L0 421Z"));
    const foil = ctx.createLinearGradient(0,0,512,30);
    foil.addColorStop(0,"#b77e1b");
    foil.addColorStop(1,"#efbe47");
    rect(foil,0,0,512,512,19);
    ctx.restore();
    write("CAUTION", "#170f05", "bold 99px Arial", 104);
    write("高温注意", "#170f05", "bold 76px sans-serif", 210, 324, 315);
    write("HOT", "#170f05", "bold 108px Arial", 338, 343, 279);
    write("CARD", "#170f05", "bold 112px Arial", 465, 325, 320);
    ctx.strokeStyle = "#170f05";
    ctx.lineJoin = "round";
    ctx.lineWidth = 11;
    ctx.stroke(new Path2D("M21 339L97 151L176 339ZM54 316H141M65 301C79 286 53 282 68 262M97 301C112 282 81 271 96 248M129 301C143 286 117 282 129 262M40 386H119V461H40ZM46 394H85L74 405H46Z"));
  } else if (text === "CFexpress print") {
    rect("#37363a",0,0,512,512,14);
    rect("#f3bd35",0,0,512,105,9);
    write("Nikon", "#18181b", "italic 1000 97px Arial", 87);
    write("CFexpress", "#ededed", "bold italic 80px Arial", 185);
    write("660", "#e7e8eb", "bold italic 148px Arial", 347, 204, 335);
    write("GB", "#e7e8eb", "bold italic 64px Arial", 347, 419, 103);
    write("R : 1700 MB/s*", "#e4e4e6", "bold italic 50px Arial", 418);
    write("W : 1500 MB/s*", "#e4e4e6", "bold italic 50px Arial", 477);
  } else {
    rect("#1b1b1e",0,0,512,512,21);
    write("128", "#ec373a", "bold italic 128px Arial", 157, 217, 283);
    write("GB", "#ec373a", "bold italic 61px Arial", 157, 399, 99);
    rect("#dddce1",5,219,502,277,19);
    rect("#c4c4c6",36,326,440,5);
    rect("#df493d",5,355,502,141,15);
    write("SanDisk", "white", "bold italic 112px Georgia", 463);
  }
}

// The front CFexpress Type B card and thinner rear SD card overlap in elevation.
function buildCardBay() {
  // V16-B11. CFexpress on the lens side (+Z), SD on the monitor side (-Z).
  const plated = typeof cardFinishes === "function";
  const slots = [["CFexpress", 6.77, -28.96, 29.6, 3.8, 38.5], ["SD", -10.62, -34.17, 24, 2.1, 32]];
  const face = roundedPath(-29.91, -0.53, 14.42, 50.14, 1.31);
  for (const [,y,z,h,w] of slots) face.holes.push(roundedPath(z, y, w + 1.88, h + 1.94, 0.54));
  // A thin front plate leaves the rounded rear of the battery clear of the CFexpress slot.
  bayPart("Card bay", face, -79.53, .69, "selector", .12, true);
  const seal = roundedPath(-29.89, -0.53, 15.02, 51.01, 1.72);
  seal.holes.push(roundedPath(-29.89, -0.53, 13.82, 49.55, 1.28));
  bayPart("Card bay seal", seal, -80.43, 0.39, "rubber", 0.08, true);
  const frame = new T.Shape().moveTo(-66.67,24.56).lineTo(-78.33,24.56).quadraticCurveTo(-81.09,24.56,-81.09,21.53)
    .lineTo(-81.09,-22.69).quadraticCurveTo(-81.09,-25.84,-78.79,-25.84).lineTo(-72.75,-25.84)
    .lineTo(-72.75,-10.44).bezierCurveTo(-72.75,-4.65,-66.67,-3.16,-66.67,3.41).closePath();
  for (const [x,y] of [[-74.89,20.74],[-77.5,-21.63]]) frame.holes.push(roundedPath(x,y,2.72,3.55,0.53));
  const wall = mesh(new T.ExtrudeGeometry(frame, {depth:2.48,bevelSize:0.19,bevelThickness:0.19,bevelSegments:3}),0,0,-39.66,black);
  wall.name = "Card bay rear jamb";
  wall.userData.finish = "shell";
  rearPanel(-72.77,11.04,-39.85,8.61,11.13,0.12,0.73,ink).name = "Card bay service hatch";
  rearPanel(-72.77,11.04,-39.98,7.97,10.59,0.18,0.57,black).userData.finish = "shell";
  for (const [x,y] of [[-69.46,3.78],[-74.8,-3.68]]) {
    tube(x,y,-39.81,0.94,0.39,ink);
    tube(x,y,-39.95,0.69,0.22,black);
    for (const a of [0,PI/2]) block(x,y,-40.08,0.93,0.23,0.033,ink).rotation.z = a;
  }
  for (const [name,y,z,h,w,length] of slots) {
    const cf = name === "CFexpress", end = -80.98;
    const guide = roundedPath(z,y,w + 1.37,h + 1.4,0.53);
    guide.holes.push(roundedPath(z,y,w + 0.64,h + 0.55,0.26));
    // Keep the full guide envelope as the datum for the case mill and the PCB cages.
    bayPart(name + " slot",guide,end + length + .49,length + .52,"recess",.076,true);
    const floor = roundedPath(z,y,w + .36,h + .28,.22);
    // Recess pattern only, not a pinout.
    const n = cf ? 19 : 9;
    for (let i=0; i<n; i++) {
      const c = y + (i-(n-1)/2)*(cf ? 1.32 : 2.33);
      for (const k of [-1,1]) {
        if (!cf && i===0 && k===1) continue;
        floor.holes.push(roundedPath(z+k*(cf ? .91 : .49),c,cf ? .77 : .48,cf ? .81 : 1.32,.13));
      }
    }
    bayPart(name + " slot floor",floor,end + length + .62,.28,"dark",.033,true);
    for (const s of [-1,1]) {
      const o = z + s * (w / 2 + 0.49);
      line([-81.13,y - h/2,o],[-81.13,y + h/2,o],silver,0.49);
      // Shoulders wrap the end of each slot, leaving the card and label clear.
      const tip = y + s * (h / 2 + 0.19), half = w / 2 + 0.43;
      const rail = new T.Shape().moveTo(z-half,tip).lineTo(z+half,tip)
        .lineTo(z+half,tip-s*1.24).lineTo(z+half+0.41,tip-s*0.86)
        .lineTo(z+half+0.41,tip+s*0.41).lineTo(z+half+0.08,tip+s*0.73)
        .lineTo(z-half-0.08,tip+s*0.73).lineTo(z-half-0.41,tip+s*0.41)
        .lineTo(z-half-0.41,tip-s*0.86).lineTo(z-half,tip-s*1.24).closePath();
      rail.holes.push(roundedPath(z,tip+s*.36,w-.56,.31,.12));
      bayPart(name + " slot guide",rail,-81.16,.48,"selector",.065,true);
    }
    // The legends share the flat land beyond the opposite slot, inside the rubber seal.
    mark(name,-80.37,cf ? 12.08 : -15.96,cf ? -34.11 : -29.54,cf ? 13.86 : 3.92,2.47,0,-PI/2,PI/2,0x303134);
    moving(name, () => {
      const far = end + length, back = z - w/2, bottom = y-h/2, top = y+h/2;
      // Stack the mouldings within the card thickness. Each layer keeps the original part index.
      function skin(title, path, offset, depth, finish, bevel) {
        const g = new T.ExtrudeGeometry(path,{depth,bevelSize:bevel,bevelThickness:bevel,bevelSegments:3,curveSegments:6});
        const m = mesh(g,0,0,back+offset,cf ? silver : black);
        m.name = name + " " + title;
        m.userData.finish = finish;
      }
      const shell = !cf && new T.Shape().moveTo(end+.09,bottom+.74).quadraticCurveTo(end+.09,bottom+.09,end+.74,bottom+.09)
        .lineTo(far-3.04,bottom+.09).lineTo(far-.09,bottom+3.04).lineTo(far-.09,top-.09)
        .lineTo(far-8.08,top-.09).lineTo(far-8.08,top-.95).lineTo(far-12.25,top-.95)
        .lineTo(far-12.25,top-.09).lineTo(end+.74,top-.09).quadraticCurveTo(end+.09,top-.09,end+.09,top-.74).closePath();
      if (cf) {
        const body = roundedPath(z+.22,y,w-.61,h-.68,.37);
        bayPart("CFexpress card",body,far-.085,length-1.09,"control",.085,true);
        skin("label recess",roundedPath(end+length/2+.26,y,length-1.69,h-1.41,.93),.051,.244,plated ? "cardFoil" : "alloy",.051);
      } else {
        skin("card",shell,.38,.56,"control",.09);
        const fascia = roundedPath(end+10.07,y,17.09,h-1.53,.8);
        fascia.holes.push(roundedPath(end+9.26,y,13.56,h-3.18,.86));
        const nail = roundedPath(end+.82,y,.83,h-5.23,.39);
        nail.holes.push(roundedPath(end+.82,y,.37,h-5.86,.17));
        skin("label recess",[fascia,nail],.05,.176,"selector",.05);
      }
      const printWidth = cf ? 21.4 : 12.58;
      mark(name + " print",end + printWidth/2 + (cf ? 3.64 : 2.97),y,back + (cf ? -.018 : .26),h - (cf ? 7 : 3.67),printWidth,0,PI,PI/2);
      if (cf) {
        // Nikon 190063: a stepped edge, tapered cap and two longer outer cutouts over a dark backing.
        const land = roundedPath(back+.55,y,.79,h-.48,.22);
        const cap = new T.Shape().moveTo(back+1.1,bottom+2.01).lineTo(back+2.74,bottom+2.01)
          .lineTo(back+3.72,bottom+3.72).lineTo(back+3.72,top-3.72).lineTo(back+2.74,top-2.01)
          .lineTo(back+1.1,top-2.01).closePath();
        for (const k of [-1,1]) {
          cap.holes.push(roundedPath(back+1.93,y+k*7.05,1.23,2.62,.38));
          cap.holes.push(roundedPath(back+1.89,y+k*2.27,1.17,1.66,.31));
        }
        bayPart("CFexpress edge groove",[land,cap],end+.487,.429,plated ? "cardRim" : "plate",.058,true);
        const bed = roundedPath(z+.11,y,w-.44,h-.52,.33);
        bayPart("CFexpress rear grooves",bed,end+.865,.258,"recess",.035,true);
        for (const s of [-1,1]) {
          const rail = roundedPath(z-.12,y+s*(h/2-.122),w-1.04,.16,.065);
          const bead = roundedPath(back+.074,y+s*(h/2-.37),.063,.41,.026);
          bayPart("CFexpress rail",[rail,bead],far-.57,length-1.56,"alloy",.042,true);
        }
      } else {
        bayPart("SD edge groove",roundedPath(back+.16,y,.18,h-1.57,.07),end+.32,.19,"dark",.035,true);
        skin("seam",[shell,roundedPath(far-10.81,top-.47,2.43,.59,.13)],1.16,.86,"keycap",.08);
      }
      for (const s of [-1,1]) {
        line([end,y+s*h/2,back],[far,y+s*h/2,back],silver,.64);
        line([end,y-h/2,z+s*w/2],[end,y+h/2,z+s*w/2],white,.5);
      }
    });
  }
  const { x: hingeX, z: hingeZ, slide } = cardPivot;
  tube(hingeX,-.59,hingeZ,.41,50.76,black,true).name = "Card hinge pin";
  moving("Card door", () => {
    // Viewed from inside, decreasing Z runs from the hinge to the hooked edge.
    const rim = d => new T.Shape().moveTo(-20.91-d,23.44-d)
      .quadraticCurveTo(-20.91-d,24.69-d,-22.16-d,24.69-d).lineTo(-36.02+d,24.69-d)
      .quadraticCurveTo(-37.72+d,24.69-d,-37.72+d,22.92-d).lineTo(-37.72+d,1.6)
      .bezierCurveTo(-37.72+d,-1.38,-36.61+d,-2.29,-36.61+d,-5.56)
      .lineTo(-36.61+d,-24.43+d).quadraticCurveTo(-36.61+d,-25.71+d,-35.33+d,-25.71+d)
      .lineTo(-22.16-d,-25.71+d).quadraticCurveTo(-20.91-d,-25.71+d,-20.91-d,-24.46+d).closePath();
    const cy = 4.12, cz = -28.24;
    const liner = rim(0);
    liner.holes.push(roundedPath(-26.27,cy,8.27,15.42,.47));
    bayPart("Card door lining",liner,-82.65,.26,"control",.11,true);
    const lip = rim(0.13);
    lip.holes.push(rim(0.64));
    bayPart("Card door lip",lip,-82.32,.145,"socket",.058,true);
    // The fixed pin traverses the oblong opening as the latch slides, before the door swings.
    const sleeve = r => new T.Shape().absarc(hingeX, hingeZ, r, PI, tau, false)
      .absarc(hingeX, hingeZ + slide, r, 0, PI, false).closePath();
    const outer = sleeve(.76);
    outer.holes.push(sleeve(.53));
    for (const [y,h] of [[-13.03,23.62],[cy,3.98],[16.75,14.54]]) {
      bayPart("Card hinge knuckle",outer,y+h/2,h,"control",.04);
    }
    for (const [y,z,sy,sz] of [[-20.6,-35.43,-12.72,-32.44],[19.96,-36.24,19.27,-23.05]]) {
      const hook = new T.Shape().moveTo(-82.46,z-.31).lineTo(-82.06,z-.31)
        .lineTo(-81.89,z-.08).lineTo(-81.89,z+.91).lineTo(-82.12,z+.91)
        .lineTo(-82.12,z+.21).lineTo(-82.46,z+.21).closePath();
      bayPart("Card retaining hook",hook,y+1.27,2.54,"selector",.057);
      const stud = tube(-82.45,sy,sz,.85,.13,black,true,.76);
      stud.rotation.z = -PI/2;
      stud.name = "Card door stud";
    }
    // Tilt the decal with the return wall. The latching edge must slide past the rear jamb.
    const tilt = Math.atan2(.93,5.99);
    mark("HOT CARD",-81.86,8.82,-33.951,5.88,12.24,0,PI/2-tilt);
    mark("PUSH",-82.51,-17.14,-29.58,5.61,1.93,0,PI/2,PI/2,0x252629);
    mark("EJECT",-82.51,-17.14,-31.77,6.32,1.93,0,PI/2,PI/2,0x252629);
    for (const [y,z,w] of [[-23.5,-30.29,10.33],[-8.48,-30.52,5.28],[22.87,-30.69,8.12]]) {
      bayPart("Card door rib",roundedPath(z,y,w,.39,.19),-81.92,.51,"socket",.069,true);
    }

    // One stamped U-shaped spring, with two reliefs for the black catches.
    const spring = new T.Shape().moveTo(-22.32,cy+11.4).lineTo(-29.92,cy+11.4)
      .lineTo(-30.79,cy+8.42).lineTo(-30.79,cy-8.42).lineTo(-29.92,cy-11.4)
      .lineTo(-22.32,cy-11.4).lineTo(-22.32,cy-7.99).lineTo(-29.26,cy-7.99)
      .quadraticCurveTo(-29.86,cy-7.99,-29.86,cy-7.39);
    for (const y of [cy-2.46,cy+2.46]) {
      spring.lineTo(-29.86,y-.76).lineTo(-30.53,y-.76).lineTo(-30.53,y+.76).lineTo(-29.86,y+.76);
    }
    spring.lineTo(-29.86,cy+7.39).quadraticCurveTo(-29.86,cy+7.99,-29.26,cy+7.99)
      .lineTo(-22.32,cy+7.99).closePath();
    bayPart("Card door pressure spring",spring,-82.17,.24,plated ? "cardSpring" : "alloy",.08,true);
    // The centre hole and two locating bosses are part of the 1322P stamping.
    const bar = roundedPath(cz,cy,2.28,11.13,.23);
    bar.holes.push(new T.Path().absarc(cz,cy,.73,0,tau));
    for (const y of [cy-4.04,cy+4.04]) bar.holes.push(new T.Path().absarc(cz,y,.59,0,tau));
    const ties = [cy-3.85,cy,cy+3.85].map(y=>roundedPath(-29.605,y,.212,.77,.07));
    bayPart("Card door keeper",[bar,...ties],-82.14,.22,plated ? "cardSpring" : "alloy",.044,true);
    const screw = new T.Shape().absarc(cz,cy,.99,0,tau);
    const drive = [0,1,2,3].flatMap(i => [[.63,-.153],[.63,.153],[.153,.153]].map(([x,y]) =>
      new T.Vector2(x,y).rotateAround(new T.Vector2(),i*PI/2+.88).add(new T.Vector2(cz,cy))));
    screw.holes.push(new T.Path(drive));
    const head = bayPart("Card door spring screw",screw,-81.93,.034,"alloy",.042,true).geometry;
    const p = head.attributes.position;
    for (let i=0;i<p.count;i++) {
      const r = Math.hypot(p.getX(i)-cz,p.getY(i)-cy);
      if (p.getZ(i)<.017) p.setZ(i,p.getZ(i)-.051*Math.max(0,1-r*r));
    }
    head.computeVertexNormals();
    bayPart("Card door screw seat",new T.Shape().absarc(cz,cy,1.07,0,tau),-82.03,.04,"dark",.013,true);
    bayPart("Card door slider bed",roundedPath(-26.27,cy,8.65,15.82,.67),-83.07,.031,"dark",.015,true);
    const bridge = roundedPath(-28.01,cy,3.25,14.71,.36);
    for (const y of [cy-4.04,cy+4.04]) bridge.holes.push(roundedPath(cz,y,1.53,1.54,.69));
    bayPart("Card door slider",bridge,-82.49,.51,"selector",.049,true);
    const keys = [], stops = [];
    for (const side of [-1,1]) {
      const y = cy + side*2.46;
      keys.push(roundedPath(-24.32,y,3.58,1.45,.19),roundedPath(-30.01,y,.41,1.04,.14));
      stops.push(roundedPath(-25.35,cy+side*4.34,1.81,1.68,.21),roundedPath(-23.35,cy+side*4.95,1.61,3.06,.24));
      keys.push(new T.Shape().absarc(cz,cy+side*4.04,.397,0,tau));
    }
    bayPart("Card door slide stops",stops,-82.68,.29,"wheel",.061,true);
    bayPart("Card door detents",keys,-82.254,.73,"control",.041,true);
    // RM pp.73–74: one double torsion spring around the slotted hinge, two tails and a centre hook.
    const arm = side => {
      const path = [], y = cy + side*2.46;
      // The oval winding clears the fixed shaft at both limits of the 1.54 mm slide.
      for (let turn=0;turn<8;turn++) {
        for (let j=0;j<32;j++) {
          const q = j<6 ? j : j<10 ? 6 : j<22 ? j-4 : j<26 ? 18 : j-8;
          const a = tau*q/24, straight = Math.min(1,(j-6)/4,(26-j)/4);
          path.push(new T.Vector3(hingeX-.535*Math.sin(a),y+side*.268*(turn+j/32),
            hingeZ-.535*Math.cos(a)+slide*Math.max(0,straight)));
        }
      }
      path.splice(-6);
      path.push(new T.Vector3(-83.82,y+side*2.15,-20.21),new T.Vector3(-83.49,y+side*2.17,-20.52),
        new T.Vector3(-83.39,y+side*2.17,-20.78),new T.Vector3(-83.39,y+side*2.17,-21.54));
      const lead = [[-26.62,.32],[-26.62,2.13],[-26.54,2.38],[-26.24,2.46],[-22.03,2.46],
        [-21.37,2.46],[-20.83,2.46],[-20.5,2.46],[-20.435,2.46]];
      return lead.map(([z,dy],i)=>new T.Vector3(i===8 ? -83.65 : i===7 ? -82.48 : -82.09,cy+side*dy,z)).concat(path);
    };
    const wire = new T.CatmullRomCurve3([...arm(-1).reverse(),...arm(1)]);
    wire.arcLengthDivisions = 3000;
    const steps = 992, sides = 8, g = new T.TubeGeometry(wire,steps,.073,sides);
    const triangles = Array.from(g.index.array), endRing = steps*(sides+1);
    for (let j=1;j<sides-1;j++) triangles.push(0,j,j+1,endRing,endRing+j+1,endRing+j);
    g.setIndex(triangles);
    const torsion = mesh(g,0,0,0,silver);
    torsion.name = "Card door spring wires";
    torsion.userData.finish = "alloy";
    bayPart("Card door hinge strip",[[-15.88,16.74],[cy,15.64],[19.64,7.64]].map(([y,h]) =>
      roundedPath(-21.96,y,.32,h,.13)),-82.35,.12,"retainer",.055,true);
    const ends = [cy-9.695,cy+9.695];
    for (const y of ends) tube(-82.19,y,-21.94,.29,3.39,silver,true).name = "Card door spring curl";
    bayPart("Card door spring folds",ends.flatMap(y=>[-22.83,-23.35].map(z=>roundedPath(z,y,.21,3.24,.08))),
      -82.01,.014,"alloy",.06,true);
    bayPart("Card door inner rails",[[-15.7,15.26],[19.78,7.76]].flatMap(([y,h]) => [
      roundedPath(-24.14,y,.39,h,.14),roundedPath(-24.85,y,.23,h-.42,.09)]),-82.17,.29,"selector",.065,true);
    const seat = new T.Shape().moveTo(-82.48,-30.97).lineTo(-82.38,-30.97)
      .lineTo(-81.45,-36.96).lineTo(-82.48,-36.96).closePath();
    bayPart("Card door legend seat",seat,15.02,12.4,"socket",.033);
    const symbols = [];
    for (const [y,cut] of [[-15.11,.17],[-19.18,.85]]) {
      const outline = d => new T.Shape().moveTo(-25.46-d,y-1.81+d).lineTo(-28.36+d,y-1.81+d)
        .lineTo(-28.36+d,y+1.81-d).lineTo(-25.46-cut-d,y+1.81-d).lineTo(-25.46-d,y+1.81-cut-d).closePath();
      const icon = outline(0);
      icon.holes.push(new T.Path(outline(.19).getPoints().reverse()));
      symbols.push(icon);
    }
    bayPart("Card door card symbols",symbols,-82.43,.062,"control",.03,true);
  });

  const channels = [], lands = [];
  for (const [,y,z,h,w] of slots) {
    for (const s of [-1,1]) {
      const edge = z+s*(w/2+.51);
      channels.push(roundedPath(edge,y,.31,h-2.5,.12));
      const lip = edge-s*.068;
      for (const k of [-1,1]) {
        lands.push(roundedPath(lip,y+k*(h/2-3.24),.32,3.54,.12));
        lands.push(roundedPath(lip,y+k*(h/2-6.08),.24,1.43,.11));
      }
      lands.push(roundedPath(edge+s*.083,y,.14,h-14.37,.064));
    }
  }
  bayPart("Card bay guide channels",channels,-81.15,.084,"retainer",.041,true);
  bayPart("Card bay guide lands",lands,-81.36,.11,"wheel",.044,true);
  bayPart("Card bay seal ribs",[-25.42,-24.66,-23.9].flatMap(z=>[
    roundedPath(z,-5.31,.34,37.96,.15),roundedPath(z,18.91,.34,8.79,.15)]),
    -80.47,.48,"control",.092,true);
  bayPart("Card bay hinge guard",roundedPath(-21.62,-.55,2.97,49.12,.54),-81.59,.17,"rubber",.044,true);
}
