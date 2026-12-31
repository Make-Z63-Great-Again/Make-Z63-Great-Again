// V16-F.03 | 13T20 | solid-local millimetres. All internal dimensions estimated.
function buildFinderCore({ T, parts, solid, mesh, block, roundedPath, flangeZ }) {
  const first = solid.children.length, rect = roundedPath, pi = Math.PI;
  const black = 0x191d23, resin = 0x31363d, rim = 0x464d55, ink = 0x10141a,
    nickel = 0xb2b6bb, spring = 0x909599, brass = 0xcc954c, gold = 0xf6c06a,
    flex = 0xb9611b, tape = 0x27292d, glass = 0x306071, oled = 0x243d54;
  const mats = new Map(), Y = 35.84, cy = 39.43, cz = -38.66;
  let group;
  function tag(m, name, color) {
    if (!mats.has(color)) {
      const metal = [nickel, spring, brass, gold].includes(color), coated = [glass, oled].includes(color);
      mats.set(color, new T.MeshStandardMaterial({color, metalness:metal ? .58 : .08,
        roughness:coated ? .17 : metal ? .34 : .53}));
    }
    m.name = 'EVF ' + name;
    m.material.dispose();
    m.material = m.userData.ink = mats.get(color);
    m.userData.internal = 'finder';
    m.userData.finderPart = group;
    return m;
  }
  const poly = pts => new T.Shape(pts.map(p => new T.Vector2(...p)));
  const disk = (x,y,r,n=32) => poly(Array.from({length:n}, (_,i) =>
    [x+r*Math.cos(i*2*pi/n), y+r*Math.sin(i*2*pi/n)]));
  function cut(shape, ...holes) { shape.holes.push(...holes); return shape; }
  function box(name,c,x,y,z,w,h,d) { return tag(block(x,y,z,w,h,d,c),name,c); }
  // Profiles in XY, ZY or XZ, with the listed station at the starting face.
  function plate(name,c,path,at,d,axis='z',b=0) {
    const g = new T.ExtrudeGeometry(path,{depth:d,curveSegments:5,bevelEnabled:b>0,
      bevelSegments:1,bevelSize:b,bevelThickness:b});
    if (axis==='x') g.rotateY(-pi/2);
    if (axis==='y') g.rotateX(pi/2);
    return tag(mesh(g,axis==='x'?at:0,axis==='y'?at:0,axis==='z'?at:0,c),name,c);
  }
  function coil(name,x,y,z,r,length,turns,wire) {
    const n=turns*16, pts=[];
    for(let i=0;i<=n;i++) pts.push(new T.Vector3(x+r*Math.cos(i*pi/8),y+r*Math.sin(i*pi/8),z+length*i/n));
    const g = new T.ExtrudeGeometry(disk(0,0,wire,8),{steps:n,extrudePath:new T.CatmullRomCurve3(pts)});
    tag(mesh(g,0,0,0,spring),name,spring);
  }
  function head(name,u,v,at,axis) {
    const drive=poly([[-.15,-.77],[.15,-.77],[.15,-.15],[.77,-.15],[.77,.15],[.15,.15],
      [.15,.77],[-.15,.77],[-.15,.15],[-.77,.15],[-.77,-.15],[-.15,-.15]].map(([a,b])=>[a+u,b+v]));
    plate(name,nickel,cut(disk(u,v,1.03),drive),at,.39,axis,.045);
  }

  // 13J6U. Open at the bottom and at the eye end. The slot exposes the follower.
  group='case';
  plate('13J6U roof',resin,rect(0,-34.635,23.2,22.43,.42),46.1,1.02,'y',.07);
  for (const s of [-1,1]) {
    const side = s<0?'cam':'plain';
    const wall=rect(-34.635,37.19,22.47,15.54,.34);
    if(s<0) wall.holes.push(rect(-38.5,cy,7,2.25,1));
    plate('13J6U '+side+' wall',resin,wall,s<0?-10.5:11.6,1.1,'x',.05);
    for (const z of [-42.4,-28.4]) {
      box('Cover hook '+side+' '+z,rim,s*11.98,30.64,z,.66,1.02,1.9);
      box('Side stiffener '+side+' '+z,resin,s*11.94,33,z,.58,2.54,.66);
    }
    box('Roof rail '+side,black,s*10.74,46.36,-35.95,.66,.38,17.42);
    box('Barrel guide '+side,rim,s*10.03,33.46,-36.9,.84,1.05,16.8);
    const x=s*9.0;
    plate('13J6U pillar '+side,black,cut(disk(x,43.57,1.41),disk(x,43.57,.71)),-45.83,21.6);
    plate('6A-17040FD2 panel stem '+side,spring,disk(x,43.57,.64),-47.23,7.2);
    head('6A-17040FD2 panel '+side,x,43.57,-47.795,'z');
  }
  plate('13J6U front bulkhead',black,cut(rect(0,37.65,23.1,16.7,1.1),rect(0,Y,14.4,10.9,.85)),-23.29,.94,'z',.06);
  for(const s of [-1,1]) {
    box('Panel clamp '+s,rim,s*9.21,37,-21.92,1.22,12,.74);
    for(const y of [32.5,41.5]) box('Panel latch '+s+' '+y,resin,s*8.97,y,-21.12,1.12,1.32,.86);
  }
  // Opposite the cam, the long half-round guide is visible in RM pp. 58, 66.
  const guide=poly(Array.from({length:21},(_,i)=>[11.651+2.439*Math.sin(i*pi/20),39-3.2*Math.cos(i*pi/20)]));
  plate('13J6U curved guide',resin,guide,-44.58,20.07);
  for(const y of [35.35,42.65]) {
    plate('13J6U rail '+y,rim,rect(-34.55,y,20.8,.66,.23),12.24,.55,'x',.04);
    for (const z of [-42.65,-26.45]) box('13J6U guide tab '+y+' '+z,black,12.51,y,z,.46,.88,1.1);
  }
  box('1355K edge sheet',tape,-5.35,46.235,-42.55,3.38,.13,2.41);
  for (const s of [-1,1]) {
    plate('13J6U roof rib '+s,resin,poly([[-43.96,46.171],[-43.96,47.18],[-43.53,47.18],[-40.87,46.171]]),s*2.6+.32,.64,'x');
    plate('13J6U roof catch '+s,black,rect(s*3.55,-24.11,5.45,.69,.2),46.5,.33,'y');
  }
  group='panel';
  plate('13J6U panel backing',rim,rect(0,36.73,16.55,13.83,.68),-22.179,1.149,'z',.11);
  plate('13J6U panel seal',ink,cut(rect(0,Y,14.05,10.56,.66),rect(0,Y,10.42,7.87,.21)),-23.62,1.27,'z',.06);
  plate('13J6U OLED',oled,rect(0,Y,10.16,7.62,.16),-23.5,1.1,'z');
  plate('13J6U rear shield',nickel,rect(0,36.76,15.9,13.18,.47),-20.87,.23,'z',.05);
  plate('13J6U insulating film',tape,rect(0,36.76,15.23,12.59,.41),-20.58,.09);

  group='block';
  const clear = (w,h,r)=>rect(0,Y,w,h,r);
  plate('129PR internal flange',black,cut(rect(0,37.45,24.9,16.8,1.66),clear(16.1,11.78,1.5),
    ...[-1,1].map(s=>disk(s*9.0,43.57,.77))),-47.29,1.3,'z',.07);
  plate('129PR stepped aperture',resin,cut(clear(19.5,13.09,2),clear(16.16,11.84,1.52)),-49.74,2.309,'z',.07);
  plate('129PR light trap',ink,cut(clear(18.77,12.85,1.94),clear(16.36,12,1.6)),-50.05,.21,'z',.03);
  for(const s of [-1,1]) {
    plate('12R6D shim '+s,rim,cut(disk(s*11.13,31.14,.99),disk(s*11.13,31.14,.48)),-47.46,.1);
  }
  group='barrel';
  plate('129PT sliding barrel',black,cut(clear(18.65,12.52,1.91),clear(15.56,10.84,1.36)),-45.18,15.22,'z',0);
  for (const z of [-44.7,-39.2,-33.7,-31.1])
    plate('129PT field stop '+z,ink,cut(clear(15.52,10.8,1.36),clear(14.55,9.94,1.5)),z,.49,'z',0);
  box('129PT cam saddle',rim,-9.82,39.43,-40.8,.81,2.87,5.85);
  plate('129PT follower',brass,disk(-41.16,cy,.46),-10.225,2.415,'x');
  box('129PT spring seat',resin,0,43.1,-31.04,5.5,1.71,2.08);
  group='return';
  coil('127MZ return spring',0,43.5,-29.72,1.16,6.19,7,.165);
  plate('127MZ guide',rim,disk(0,43.5,.71),-27.76,4.41);
  // Estimated optical elements within 129PT. The host owns the outer ocular.
  group='optics';
  for(const [z,sag] of [[-42.31,.85],[-35.85,.58]]) {
    const geometry=new T.BoxGeometry(14.95,10.28,1.51,24,16,1), pos=geometry.attributes.position;
    for(let i=0;i<pos.count;i++) {
      const x=pos.getX(i)/7.475, y=pos.getY(i)/5.14;
      pos.setXYZ(i,7.475*x*(1-.09*y**6),5.14*y*(1-.12*x**6),pos.getZ(i)*(1+sag*(1-x*x)*(1-y*y)));
    }
    geometry.computeVertexNormals();
    tag(mesh(geometry,0,Y,z,glass),'129PT lens estimate '+z,glass);
  }

  // 127N0. Slotted back face and a closed stepped face towards the control.
  group='cam';
  const ring=(r,h)=>cut(disk(cz,cy,r,64),disk(cz,cy,h));
  const teeth=[], slot=[];
  for(let i=0;i<112;i++) {
    const a=i*pi/56, r=i%4===0 || i%4===3 ? 4.18 : 4.55;
    teeth.push([cz+r*Math.cos(a),cy+r*Math.sin(a)]);
  }
  for (const side of [-1,1]) for(let i=0;i<=64;i++) {
    const t=side===1?1-i/64:i/64, a=(.15+1.7*t)*pi, r=1.69+1.62*t+side*.57;
    slot.push([cz+r*Math.cos(a),cy+r*Math.sin(a)]);
  }
  plate('127N0 toothed spiral',rim,cut(poly(teeth),poly(slot),disk(cz,cy,.81)),-11.91,1.16,'x');
  plate('127N0 cam face',resin,ring(4.07,.81),-13.11,.35,'x',.04);
  plate('127N0 keyed hub',brass,cut(disk(cz,cy,1.74),poly([[-.69,-.52],[.69,-.52],[.69,.52],[-.69,.52]]
    .map(([z,y])=>[cz+z,cy+y]))),-13.54,1.95,'x',.04);
  group='camCase';
  const ears=[-44.57,-32.68];
  const flange=poly([[-45.82,39.72],[-44.9,38.72],[-43.16,38.72],[-42.18,36.63],[-40.25,35.21],
    [-37.15,35.21],[-35.2,36.1],[-33.12,37.58],[-28.13,37.58],[-27.48,38.23],[-27.48,39.76],
    [-28.36,40.56],[-31.58,40.56],[-32.31,42.42],[-35.13,42.42],[-37.09,43.81],[-40.34,43.81],
    [-42.83,42.28],[-45.35,42.28],[-45.82,41.83]]);
  plate('127N1 cam case',black,cut(flange,disk(cz,cy,2.09),rect(-30.38,38.99,4.26,1.25,.3),
    ...ears.map(z=>disk(z,41,.69))),-13.67,.52,'x',.065);
  plate('127N1 outer step',resin,ring(4.08,2.12),-14.31,.41,'x',.055);
  plate('127N1 hub collar',rim,ring(3.35,2.14),-14.815,.265,'x',.04);
  for (const z of ears) {
    plate('127N1 boss '+z,resin,cut(disk(z,41,1.13),disk(z,41,.67)),-11.65,1.94,'x');
    plate('6A-17040FD2 cam stem '+z,spring,disk(z,41,.59),-11.71,2.545,'x');
    head('6A-17040FD2 cam '+z,z,41,-14.30,'x');
  }
  group='detent';
  tag(mesh(new T.SphereGeometry(.7,24,16),-12.52,38.86,-33.42,nickel),'T1-01500SX1 click ball',nickel);
  coil('127N2 click spring',-12.52,38.86,-32.59,.56,4.18,9,.11);
  box('127N2 spring stop',black,-12.625,38.86,-28.06,1.95,2.18,.48);
  for(const dy of [-.85,.85]) box('127N2 channel '+dy,resin,-12.6,38.86+dy,-30.57,1.86,.3,4.4);

  group='cover';
  plate('12P05 pan',rim,poly([[-11.98,-45.72],[11.98,-45.72],[11.98,-23.56],[-7.71,-23.56],
    [-7.71,-25.1],[-10.62,-25.1],[-10.62,-23.56],[-11.98,-23.56]]),29.33,.42,'y',.04);
  for(const s of [-1,1]) {
    plate('12P05 return '+s,rim,cut(rect(-34.64,30.55,22.16,2.36,.14),
      ...[-42.4,-28.4].map(z=>rect(z,30.64,2.34,1.4,.13))),s<0?-11.69:12.02,.33,'x');
  }
  box('12G6G dustproof sheet',ink,0,28.76,-44.37,20.8,.2,2.34);
  box('12G6G folded lip',ink,0,29.51,-45.84,20.8,1.69,.15);
  box('12H6M retaining tape',tape,0,28.53,-25.96,15.51,.11,3.25);


  // Both tails end on the EVF side. Sockets and inter-board routing belong to the PCB.
  group='panelFlex';
  plate('13J6U folded flex',flex,poly([[-21.21,29.705],[-21.21,29.06],[-21.65,28.61],[-36.14,28.61],
    [-36.14,28.75],[-21.71,28.75],[-21.35,29.12],[-21.35,29.705]]),4.98,9.96,'x');
  box('Panel adhesive',black,0,28.81,-28.2,9.3,.12,5.52);
  box('Panel tail stiffener',brass,0,28.81,-34.33,9.96,.12,3.62);
  const fingers=[];
  for(let i=0;i<22;i++) fingers.push(rect((i-10.5)*.43,-34.83,.24,2.21,.05));
  plate('Panel contact lands',gold,fingers,28.61,.038,'y');
  group='eyeFlex';
  plate('Eye sensor FPC bridge',flex,poly([[-11.84,-24.53],[-11.84,-27],[-9.72,-27],[-9.72,-45.83],
    [-3.44,-45.83],[-3.44,-47.42],[3.42,-47.42],[3.42,-44.05],[-7.64,-44.05],[-7.64,-26.95],
    [-6.57,-26.95],[-6.57,-23.73],[-9.72,-23.73],[-9.72,-24.53]]),46.32,.15,'y');
  plate('Eye sensor FPC drop',flex,poly([[-27,46.17],[-24.53,46.17],[-24.53,30.19],[-25.41,30.19],
    [-25.41,28.86],[-27.42,28.86],[-27.42,32.65],[-27,32.65]]),-12.12,.15,'x');
  box('Eye sensor FPC crease',flex,-11.98,46.24,-25.765,.28,.16,2.47);
  plate('Eye sensor FPC tail',flex,poly([[-12.27,-25.41],[-12.27,-27.48],[-10.64,-27.48],[-10.64,-34.41],
    [-11.66,-34.41],[-11.66,-36.31],[-10.64,-36.31],[-10.64,-37.4],[-8.56,-37.4],[-8.56,-36.31],
    [-7.54,-36.31],[-7.54,-34.41],[-8.56,-34.41],[-8.56,-25.41]]),28.86,.15,'y');
  for(const x of [-9.22,-9.95]) box('Eye sensor land '+x,gold,x,28.684,-36.22,.41,.052,2.05);
  for(const [x,z] of [[-8.31,-25.25],[2.42,-45.7]])
    plate('FPC locator '+x,brass,cut(disk(x,z,.55),disk(x,z,.27)),46.43,.11,'y');
  const added=solid.children.slice(first);
  parts.push(...added);
  return added;
}
