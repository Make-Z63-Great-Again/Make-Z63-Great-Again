// COV03.1. Back and top subassemblies in millimetres. Layout from the service illustrations and the loose cover photo.
// Foil thickness, fastener profiles and concealed bends are estimates. No raster images or serial markings.
function buildCoverCircuits({T, parts, solid, mesh, roundedPath: rect}) {
  const first = solid.children.length, materials = new Map();
  const alloy = 0xa8a9a7, zinc = 0xd2c9b7, copper = 0x9a4315, gold = 0xe6a349,
    amber = 0xbc6016, dark = 0x242528, tin = 0xcfccbc, brass = 0xc98a43, board = 0x386f6a;
  let layer = 'backFlex';
  const poly = xy => new T.Shape(xy.map(([x,y])=>new T.Vector2(x,y)));
  const disk = (x,y,r) => new T.Shape().absarc(x,y,r,0,2*Math.PI);
  function holes(shape, ...cuts) { shape.holes.push(...cuts); return shape; }
  function add(name,geo,c) {
    const m=mesh(geo,0,0,0,c);
    if (!materials.has(c)) {
      const metal = [alloy,zinc,gold,tin,brass].includes(c);
      materials.set(c,new T.MeshStandardMaterial({color:c,metalness:metal ? .56 : .09,
        roughness:c===alloy ? .52 : metal ? .32 : [amber,copper,lacquer].includes(c) ? .29 : .56}));
    }
    m.name = name;
    m.material.dispose();
    m.material=m.userData.ink=materials.get(c);
    m.userData.internal=layer;
    return m;
  }
  function flat(name,c,shape,h,d,bevel=0) {
    const g=new T.ExtrudeGeometry(shape,{depth:d,bevelEnabled:bevel>0,bevelSize:bevel,bevelThickness:bevel,
      bevelSegments:2,curveSegments:12}).translate(0,0,h);
    if(layer==='topFlex')g.rotateX(Math.PI/2);
    return add(name,g,c);
  }
  function fasteners(name,xy,h,r) {
    flat(name+' heads',zinc,xy.map(([x,y])=>disk(x,y,r)),h,.27,.041);
    flat(name+' drives',dark,xy.map(([x,y])=>poly([[-.17,.61],[.17,.61],[.17,.17],[.61,.17],[.61,-.17],
      [.17,-.17],[.17,-.61],[-.17,-.61],[-.17,-.17],[-.61,-.17],[-.61,.17],[-.17,.17]]
      .map(([u,v])=>[x+r*u,y+r*v]))),h+.32,.012);
  }
  const cream=0xffebc3, lacquer=0x793610, trace=0xffb548, resin=0x16181c;
  const ring=(x,y,r,b)=>holes(disk(x,y,r),disk(x,y,b));
  const row=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
  function passives(name,xy,h){
    flat(name+' | ferrites',resin,xy.map(([x,y])=>rect(x,y,1.01,.74,.09)),h,.33,.045);
    flat(name+' | plated ends',tin,xy.flatMap(([x,y])=>[-.74,.74].map(u=>rect(x+u,y,.32,.78,.04))),h,.36,.029);
  }
  // The trace and its return run share the same mitred corners.
  function bus(path,n,pitch,width) {
    const points=path.map(([x,y])=>new T.Vector2(x,y));
    const normals=points.slice(1).map((p,i)=>{
      const v=p.clone().sub(points[i]).normalize();return new T.Vector2(-v.y,v.x);
    });
    const offset=points.map((_,i)=>{
      const a=normals[Math.max(0,i-1)],b=normals[Math.min(i,normals.length-1)];
      return a.clone().add(b).multiplyScalar(1/(1+a.dot(b)));
    });
    const edge=d=>points.map((p,i)=>p.clone().addScaledVector(offset[i],d));
    return row(n,i=>{
      const d=(i-(n-1)/2)*pitch;
      return new T.Shape(edge(d-width/2).concat(edge(d+width/2).reverse()));
    });
  }
  // Closed copper strips on the inside of the fold. Use the local normal even on the return leg.
  function tail(name,x,w,yz,pins) {
    const path=new T.CatmullRomCurve3(yz.map(([y,z])=>new T.Vector3(x,y,z))).getPoints(48);
    function edge(d){return path.map((p,i)=>{
      const dir=path[Math.min(path.length-1,i+1)].clone().sub(path[Math.max(0,i-1)]).normalize();
      return [-p.z+d*dir.y,p.y+d*dir.z];
    });}
    function foil(a,b,width){
      return new T.ExtrudeGeometry(poly(edge(a).concat(edge(b).reverse())),{depth:width,bevelEnabled:false})
        .rotateY(Math.PI/2).translate(x-width/2,0,0);
    }
    add(name,foil(-.067,.067,w),copper);
    const g=foil(.078,.095,.15),p=g.attributes.position,verts=[];
    for(let j=0;j<pins;j++){
      const dx=w*((j+.5)/pins-.5);
      for(let i=0;i<p.count;i++)verts.push(p.getX(i)+dx,p.getY(i),p.getZ(i));
    }
    g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.deleteAttribute('uv');g.deleteAttribute('normal');g.computeVertexNormals();
    add(name+' traces',g,trace);
  }
  // Manual pp. 18, 52, 83-84. The two big openings in the rear spreader are real cut-outs.
  const cooler=poly([[-44,19],[-22,19],[-20,17.7],[18,17.7],[20,19.2],[29,19.2],[29,14.4],[31,14.4],
    [31,5.7],[28,5.7],[28,-28.1],[17,-28.1],[15,-24],[0,-24],[-.9,-26],[-21,-26],[-22,-33],
    [-28,-33],[-28,-15],[-33,-15],[-33,-12.4],[-44,-12.4]]);
  flat('Rear heat spreader',alloy,holes(cooler,disk(14.8,11.5,5.38),disk(-29.7,1.03,5.72),
    disk(-39,11,.87),disk(21,-21,1.02),disk(-24.77,-21,1.05)),-38.72,.28,.025);
  // pp.43-45. Inner shanks stop at the back skin. The three outer holes receive 1A-17035FD2.
  const inner=[[30.67,-22.11],[31.66,-35.37],[40.29,-35.61]];
  const outer=[[40.8,15],[40.8,-31.2],[35.8,-32.2]];
  const locators=[[37.38,15.86],[38.42,-29.31]];
  const rail=poly([[30,22.5],[40.1,22.5],[43.18,19.64],[43.18,13.66],[41.69,12.17],[38.7,12.17],
    [38.7,-26.34],[42.83,-29.05],[43.25,-35.55],[41.45,-36.78],[30.46,-36.78],[29.2,-35.49],
    [29.2,-32.72],[32.68,-31.41],[34.8,-28.19],[34.8,-25.13],[29.4,-24.31],[28.75,-22.93],
    [28.75,-20.8],[30.08,-19.62],[34.8,-19.62],[34.8,12.86],[31.58,14.54],[31.58,18.58],[30,19.37]]);
  flat('13G27 | monitor hinge fixing plate',zinc,holes(rail,...inner.map(([x,y])=>disk(x,y,.91)),
    ...outer.map(([x,y])=>disk(x,y,1)),...locators.map(([x,y])=>disk(x,y,.76)),disk(34.48,18.89,1.4),
    rect(36.44,-15.37,1.37,4.91,.65),rect(36.44,1.1,1.37,5.49,.65)),-38.69,.59,.044);
  // Same blind cross recess as the PCB fasteners, facing the other side of the assembly.
  function hingeScrew(id,index){
    const [x,y]=inner[index],length=.711,r=id==='13S78'?1.28:1.48;
    const flat=z63Screw(T,r,length);
    const pos=flat.attributes.position,tint=new Float32Array(pos.count*3).fill(1);
    for(let i=0;i<pos.count;i++)if(pos.getZ(i)<-.32 && Math.hypot(pos.getX(i),pos.getY(i))<1)tint.fill(.058,i*3,i*3+3);
    flat.setAttribute('color',new T.BufferAttribute(tint,3));
    const m=add('13G27 | screw '+id+' '+(index===1?2:1),flat.rotateX(Math.PI),id==='13S78'?dark:alloy);
    m.material=m.userData.ink=m.material.clone();m.material.vertexColors=true;
    m.position.set(x,y,-38.011);
    m.rotation.z=.31*(index+1);
    m.userData.fastener={step:'screenOpen',id,axis:[0,0,1],pin:true};
  }
  hingeScrew('6A-17045FA',0);
  hingeScrew('6A-17045FA',1);
  const fpc=[
    poly([[-63,29.2],[-61.6,31.25],[-48.2,31.25],[-47,27],[-44.4,27],[-44.4,23],[-38.6,23],
      [-38.6,28.5],[-36.9,31.2],[-25.4,31.2],[-25.4,25.6],[-28,22.2],[-28,20.6],[1.1,20.6],[4.4,20.68],
      [19.5,20.68],[24.3,20.6],[24.3,24.8],[26.3,24.8],[26.3,16],[22.1,16],[17.9,17.35],[8.5,17.35],[5.5,16.3],
      [-35.5,16.3],[-38.8,13.7],[-38.8,-5.7],[-20.4,-5.7],[-20.4,-10.14],[-39.9,-10.14],
      [-42.86,-8.53],[-42.86,13.67],[-45.6,16.1],[-48,16.1],[-48,10],[-60.95,10],[-63,13],
      [-63,22.1],[-59.88,23.9],[-59.88,25.3],[-63,25.3]]),
    poly([[-63.8,8.2],[-53.4,8.2],[-50.3,6.25],[-50.3,.1],[-52.2,-1.2],[-52.2,-3.3],[-47.9,-6.58],
      [-42.86,-6.58],[-42.86,-8.53],[-40.75,-9.83],[-47.44,-10],[-47.44,-14.2],[-51.2,-18.66],[-51.2,-20.3],
      [-48.79,-22],[-48.79,-35.7],[-51.2,-37.65],[-67.51,-37.65],[-69.35,-35.5],[-69.35,-22.8],
      [-66.8,-20.48],[-66.8,-18.2],[-70.88,-14.68],[-70.88,-6.49],[-67.83,-3.38],[-63.8,-.85]]),
    poly([[-20.4,-5.58],[-18.35,-3.72],[-6.4,-3.72],[-4.55,-6.25],[16.55,-6.25],[20.64,-7.33],
      [23.79,-10.6],[24.26,-14.3],[24.26,-25.37],[21.85,-28.5],[5.17,-22.16],[-7.46,-22.16],
      [-11.92,-22.16],[-11.92,-25.2],[-20.4,-25.2]]),
    rect(-25.15,-21.6,5.48,22.91,.8),rect(35.28,27.98,22.2,6.34,1.14),
  ];
  holes(fpc[1],disk(-59.39,-29.38,2.14),disk(-68,-10.9,.65),disk(-58.6,5.9,.5));
  holes(fpc[0],rect(-30.4,26.8,1.5,4.1,.7),disk(-60.5,28.8,.64));
  flat('13J7L | rear switch circuit',amber,fpc,-38.335,.135);
  flat('Release mode and delete switch board',board,rect(35.05,27.8,21.3,6.4,1),-38.183,.24);
  const keys=[[-55.95,29.04,2.55],[-35.16,29,2.57],[-55.9,15.01,4.97],[-53.98,3.19,2.32],
    [-59.48,-10.75,2.3],[-54.09,-24.89,2.21],[-64.68,-24.89,2.21],[-54.09,-33.87,2.21],[-64.68,-33.87,2.21]];
  for(const a of [0,Math.PI/2,Math.PI,Math.PI*1.5]) keys.push([-59.48+5.95*Math.cos(a),-10.75+5.95*Math.sin(a),1.71]);
  flat('Rear button backing contacts',brass,keys.map(([x,y,r])=>disk(x,y,r)),-38.19,.077);
  flat('Rear switch diaphragms',zinc,keys.map(([x,y,r])=>disk(x,y,r*.75)),-38.075,.092,.024);
  const bosses=[[-49.66,28.7],[-38.23,27.33],[-27.48,29.86],[-41.94,20.9],[-30.02,19.95],
    [-49.49,11.3],[-51.52,6.52],[-68.87,-13.44],[-68.05,-26.85],[-49.86,-27.19],
    [-36.94,-5.07],[-27.24,-12.86],[-6.88,-5.03],[-8.07,15.86],[6.86,19.2],
    [26.85,15.8],[25.92,28.5],[6.77,-21.92],[22,-26.4]];
  flat('13J7L | 19 locating collars',brass,bosses.map(([x,y])=>ring(x,y,.94,.56)),-37.914,.14);
  flat('13J7L | locating posts',dark,bosses.map(([x,y])=>disk(x,y,.46)),-37.876,.36,.029);
  flat('13J7L | terminal stiffener',gold,poly([[8.12,-20.97],[9.28,-18.04],[21.5,-22.61],[20.39,-25.41]]),-38.152,.083);
  tail('13J7L | folded rear ribbon',-18.3,12.76,[[-23.1,-38.035],[-30,-38.035],[-32.8,-37.91],[-33.8,-37.56],[-34.24,-36.98],
    [-34.13,-35.8],[-33.61,-35.57],[-31.72,-35.5],[-28.23,-34.55],[-26.78,-34.12]],30);
  flat('13J7L | signal fan',trace,[
    ...bus([[-48.2,18.45],[4.7,18.45],[5.25,19],[23,19]],7,.31,.132),
    ...bus([[-40.85,16.8],[-40.85,-5.9],[-38.95,-7.8],[-21.6,-7.8]],8,.34,.15),
    ...bus([[-25.15,-11],[-25.15,-30.8]],11,.39,.15),
    ...bus([[-19.4,-8.4],[-6,-8.4],[-2.7,-11.7],[11.3,-11.7],[18.4,-18.8]],12,.312,.13),
    ...bus([[-17.1,-22.6],[-17.1,-17.5],[-15.1,-15.5],[4,-15.5],[8.5,-20]],9,.38,.162)
  ],-38.185,.016);
  const pair=[[29.37,27.42],[40.19,27.42]];
  flat('13D86 | twin pads',gold,pair.map(([x,y])=>ring(x,y,2.47,1.93)),-37.92,.07);
  flat('13D86 | switch caps',tin,pair.map(([x,y])=>disk(x,y,1.76)),-37.89,.2,.05);
  flat('13J7L | contact lands',gold,row(16,i=>rect(-14+i*.52,-6.24,.26,1.13,.06)),-38.139,.05);
  flat('13J7L | multi selector tension ring',zinc,ring(-59.48,-10.75,8.5,7.91),-37.409,.21,.037);
  flat('13J7L | joystick socket',resin,ring(-55.9,15.01,5.92,4.23),-37.91,.78,.08);
  flat('13J7L | joystick spindle',brass,ring(-55.9,15.01,2.15,1.4),-37.94,1.18);

  // Embossed collars and reinforcing beads in the metal spreader.
  flat('Rear | drawn apertures',zinc,[ring(14.8,11.5,5.82,5.39),ring(-29.7,1.03,6.34,5.74)],-38.39,.17,.018);
  flat('Rear | swage lips',alloy,[ring(14.8,11.5,5.68,5.29),ring(-29.7,1.03,6.15,5.72)],-38.155,.28,.028);
  flat('Rear | pressing ribs',alloy,[rect(-8.14,10.51,21.2,1.01,.5),rect(-9.3,7.6,18.9,1.01,.5),
    rect(26.41,-6.1,.89,27.11,.42),rect(29.04,10.66,.86,6.7,.42)],-38.318,.19,.082);
  flat('Rear | ground spring',zinc,holes(poly([[-36,-10.57],[-30,-10.57],[-30,-13.9],[-31.9,-13.9],[-31.9,-12.2],[-36,-12.2]]),disk(-33.9,-11.37,.45)),-38.35,.38,.036);
  flat('13G27 | hinge return flange',alloy,rect(38.12,-6.44,.71,37.5,.3),-37.98,.89,.06);
  flat('13G27 | hinge leaf stampings',tin,[-22,-7,8].map(y=>rect(36.12,y,1.13,6.1,.54)),-37.98,.18,.048);
  flat('13J7L | button varnish',lacquer,keys.filter((_,i)=>i!==2).map(([x,y,r])=>ring(x,y,r+.46,r+.09)),-38.18,.04);
  flat('13J7L | dome buttons',tin,keys.filter((_,i)=>i!==2).map(([x,y,r])=>disk(x,y,r*.38)),-37.82,.12,.11);
  flat('13J7L | sub-selector spring crown',zinc,ring(-55.9,15.01,5.48,4.66),-37.007,.12,.036);
  flat('13J7L | sub-selector detents',gold,row(8,i=>disk(-55.9+3.36*Math.cos(i*Math.PI/4),15.01+3.36*Math.sin(i*Math.PI/4),.37)),-37.88,.16);
  flat('13J7L | sub-selector core',resin,disk(-55.9,15.01,1.18),-37.85,1.25,.076);
  flat('13J7L | key matrix',trace,[
    ...bus([[-59.23,26],[-59.23,22.1],[-57.5,20.37],[-49.35,20.37],[-47.57,18.59]],4,.36,.136),
    ...bus([[-34.95,25.92],[-34.95,22],[-32.67,19.72]],5,.36,.136),
    ...bus([[-57.34,3.29],[-60.52,.11],[-60.52,-2.05]],4,.34,.142),
    ...bus([[-51.26,-9.21],[-49.79,-7.74],[-42.6,-7.74]],6,.34,.142),
    ...bus([[-59.55,-19.02],[-59.55,-23.84],[-61.18,-25.47],[-61.18,-26.78]],7,.34,.144),
    ...bus([[-61.66,-22.33],[-62.88,-21.11],[-66.22,-21.11],[-68.38,-23.27],[-68.38,-31],[-67.2,-32.18]],3,.31,.132),
    ...bus([[-57.22,-22.51],[-57.22,-26.84],[-55.76,-28.3],[-54.3,-28.3],[-52.83,-29.77],[-52.83,-30.88]],4,.31,.132),
    ...bus([[-56.9,-32.95],[-58.32,-34.37],[-61.84,-34.37]],4,.33,.139)
  ],-38.105,.015);
  const vias=[[-62.1,18.7],[-61.6,21.4],[-47.9,21.3],[-36,23.83],[-58,1],[-50.6,-12.25],[-62.36,-15.17],
    [-56.5,-6.65],[-65.8,-8.24],[-55.1,-13.87],[-58.7,-25.6],[-61.4,-33.1],[17,-9.89],[21.9,-13.2],[21.9,-15.1],[21.9,-17]];
  flat('13J7L | plated vias',gold,vias.map(([x,y])=>ring(x,y,.48,.214)),-37.89,.064);
  flat('13J7L | via centres',lacquer,vias.map(([x,y])=>disk(x,y,.18)),-37.93,.09);
  flat('13J7L | keypad test pads',gold,row(8,i=>rect(-58+i*.86,-20.27,.53,1.05,.12)),-38.06,.045);
  flat('13J7L | angled terminal fingers',tin,row(21,i=>{
    const x=8.65+i*.55,y=-20.48-i*.205;
    return poly([[x,y],[x+.77,y+2.05],[x+1.03,y+1.95],[x+.26,y-.1]]);
  }),-38.052,.045);
  flat('13J7L | control island',lacquer,rect(-10.6,-9.35,15.74,5.64,.72),-38.077,.08);
  flat('13J7L | controller',resin,rect(-11.07,-9.27,5.26,3.44,.34),-37.914,.58,.08);
  flat('13J7L | pin one',alloy,disk(-13,-8.16,.265),-37.24,.026);
  flat('13J7L | controller leads',tin,[-11.61,-6.93].flatMap(y=>row(10,i=>rect(-13.16+i*.465,y,.256,.78,.052))),-37.975,.218);
  passives('13J7L | filter bank',[[-16.1,-8],[-16.1,-9.31],[-16.1,-10.62],[-6.17,-8.52],[-6.17,-10],[-4.14,-10]],-37.89);
  flat('13D86 | retainer',zinc,holes(rect(34.86,27.67,19.28,5.92,.91),...pair.map(([x,y])=>disk(x,y,2.55)),rect(34.88,28.9,3.83,1.21,.39)),-37.411,.31,.04);
  fasteners('13D86 | clamp',[[34.88,26.25]],-36.99,1.08);
  // Top cover viewed from below. The shoe sits between the finder roof and the external shoe bed.
  layer='topFlex';
  const shoe=rect(0,-29.86,17.9,17.1,1.4);
  const anchors=[[-7,-23.7],[7,-23.7],[-7,-36.3],[7,-36.3]];
  flat('Top | accessory shoe circuit',copper,holes(shoe,...anchors.map(([x,z])=>disk(x,z,.83)),disk(0,-24.2,.78)),-51.02,.64,.035);
  flat('Top | shoe base insulator',resin,holes(rect(0,-28.45,19,15.1,1.6),rect(0,-29.18,10,13.24,.6)),-53.36,2.21,.065);
  const shoePads=[[0,-29.9,1.38],[-2.5,-26.6,.83],[-2.5,-35.3,.83],[2.5,-35.3,.83]];
  flat('Top | shoe sockets',gold,shoePads.map(([x,z,r])=>ring(x,z,r+.38,r+.04)),-50.32,.13);
  flat('Top | hot shoe solder points',tin,shoePads.map(([x,z,r])=>disk(x,z,r*.86)),-50.229,.36,.085);
  flat('Top | shoe contact stems',brass,shoePads.map(([x,z,r])=>disk(x,z,r*.48)),-53.39,2.3);
  flat('Top | shoe retainers',zinc,[-7,7].map(x=>holes(rect(x,-30,3.05,15.98,.66),rect(x,-30,1.51,8,.6))),-50.318,.38);
  fasteners('Top | shoe',anchors,-49.88,1.24);
  flat('Top | shoe signal lines',trace,[...bus([[-3,-22],[-3,-23.8],[-4.62,-25.42],[-4.62,-34],[-3.9,-34.72]],4,.32,.15),
    ...bus([[2,-22],[2,-25],[4.13,-27.13],[4.13,-33.35],[3.6,-33.88]],4,.32,.15)],-50.33,.015);
  tail('Top | shoe drop',0,7.9,[[50.68,-21.21],[50.68,-19.65],[49.88,-18.46],[48.41,-18.2],
    [33.42,-18.2],[32.34,-17.97],[31.94,-17.02],[31.94,-15.6]],12);
  const strip=poly([[-76.1,-12.82],[-70.5,-12.74],[-70.5,-9.95],[-58.2,-9.95],[-53.84,-13.6],
    [-47.8,-13.6],[-45.57,-16.8],[-30.13,-16.8],[-27.3,-14.35],[-18.8,-14.35],[-16.06,-17.86],
    [15,-17.86],[19,-15.33],[24.8,-15.33],[27.8,-18.62],[37.5,-18.62],[39.45,-12.91],[43.51,-12.91],
    [43.51,-6.11],[21.66,-6.11],[19.43,-8.81],[17,-8.81],[14.1,-13.75],[-15.5,-13.75],[-18,-10.62],
    [-28.24,-10.62],[-29.69,-11.9],[-43.84,-11.9],[-46.56,-8.26],[-61.46,-8.26],[-66.7,-6.41],[-76.1,-6.41]]);
  flat('Top | cover harness',amber,strip,-31.72,.155);
  flat('Top | shoulder OLED backing',dark,rect(-40.88,-20.3,23.25,19.5,1.54),-33.49,1.48,.076);
  flat('Top | shoulder display bus',copper,rect(-41,-21.76,21.28,10.56,.65),-31.44,.135);
  flat('Top | control board contacts',gold,row(32,i=>rect(-49.09+i*.52,-21.95,.211,4.7,.073)),-31.28,.032);
  flat('Top | shutter button carrier',dark,ring(-64.42,13.91,7.45,2.74),-30.08,.74,.086);
  flat('Top | shutter flexible circuit',amber,poly([[-70.1,10],[-70.1,6.2],[-72.11,3.28],[-77.6,3.28],
    [-77.6,-7.01],[-52.4,-7.01],[-50.77,.27],[-50.64,7.2],[-57.6,7.2],[-60,10]]),-29.15,.13);
  flat('Top | shutter hub',alloy,ring(-64.42,13.91,5.11,3.2),-28.94,.71,.046);
  flat('Top | release plunger',resin,disk(-64.42,13.91,2.51),-30.11,1.89,.087);
  const buttons=[[-73.38,-.67],[-62.71,.4],[-53.1,4.56]];
  flat('Top | exposure switch pads',brass,buttons.map(([x,z])=>disk(x,z,2.34)),-28.99,.16);
  flat('Top | exposure switch domes',tin,buttons.map(([x,z])=>disk(x,z,1.42)),-28.72,.46,.088);
  fasteners('Top | shutter',[[-70.61,15.68],[-58.04,13.78],[-75.66,-4.39],[-54.53,-3.66]],-28.82,1.03);
  flat('Top | mode encoder',dark,ring(34.54,-20.23,9.27,2.26),-31.38,1.77,.12);
  flat('Top | command encoder',dark,ring(-72.47,-31.07,7.69,1.89),-29.89,1.08,.095);
  function encoder(x,z,h,r,n){
    const point=(a,d)=>[x+d*Math.cos(a),z+d*Math.sin(a)];
    flat('Top | encoder track',brass,ring(x,z,r-2.1,r-2.67),h,.092);
    flat('Top | encoder sectors',gold,row(n,i=>{
      const a=2*Math.PI*i/n,b=a+4.3/n;
      return poly([point(a,r-1.8),point(b,r-1.8),point(b,r),point(a,r)]);
    }),h,.075);
    flat('Top | encoder bearing',zinc,ring(x,z,3.54,2.21),h,.49,.068);
    fasteners('Top | encoder',[[x,z]],h+.12,1.87);
  }
  encoder(34.54,-20.23,-29.4,7.91,26);
  encoder(-72.47,-31.07,-28.6,6.77,32);
  flat('Top | clamping bridge',zinc,poly([[-20,-12.18],[-16.91,-16.92],[16.41,-16.92],[19.7,-12.2],
    [23.27,-12.2],[23.27,-9.1],[18.41,-9.1],[15.2,-14.07],[-15.44,-14.07],[-18.47,-9.1],[-23.21,-9.1],[-23.21,-12.18]]),-31.41,.68,.045);
  fasteners('Top | brace',[[-20.4,-10.5],[-10.3,-15.49],[10,-15.49],[21,-10.6]],-30.61,1.28);
  tail('Top | switch harness',-47.21,13.87,[[30.95,-25.26],[30.92,-27.18],[29.11,-29.97],[26.67,-32.66],
    [23.6,-34.47],[18.54,-34.48],[13.67,-33.95]],35);
  // Fold the shutter tongue up to the cross-body harness. A second finger feeds the rear dial.
  tail('Top | release link',-71.1,7.64,[[29.1,-7.14],[29.12,-7.83],[29.63,-8.49],[30.9,-8.74],[31.29,-9.13],[31.38,-10.45]],10);
  flat('Top | command flex',copper,holes(poly([[-76.3,-9.22],[-69.54,-9.22],[-69.54,-14.24],[-66.5,-17.28],
    [-58.99,-17.28],[-55.14,-13.43],[-49.5,-13.43],[-49.5,-16.16],[-54.02,-16.16],[-58.15,-20.29],
    [-66.89,-20.29],[-69,-22.4],[-69,-27],[-75.6,-27],[-75.6,-20.4],[-73.7,-18.5],[-73.7,-14.71],[-76.3,-12.11]]),disk(-71.33,-16.68,.76)),-30.105,.078);
  flat('Top | command film traces',trace,[...bus([[-72,-25.18],[-72,-20.87],[-69.97,-18.84],[-58.58,-18.84],[-54.5,-14.76],[-50.19,-14.76]],6,.343,.146),
    ...bus([[-71.74,-9.42],[-71.74,-12.8],[-68.11,-16.43]],5,.35,.14)],-30.016,.019);
  flat('Top | command bridge',zinc,holes(poly([[-78.22,-11.19],[-74.71,-11.19],[-74.71,-15.06],[-72.13,-17.64],[-72.13,-20.55],
    [-68.56,-20.55],[-68.56,-23.17],[-75.41,-23.17],[-75.41,-18.65],[-78.22,-15.84]]),disk(-76.52,-13.55,.74),disk(-70.38,-21.87,.66)),-29.911,.425,.055);
  fasteners('Top | command bridge',[[-76.52,-13.55],[-70.38,-21.87]],-29.369,1.04);
  flat('Top | shutter tongue',lacquer,holes(rect(-63.55,4.38,6.67,3.01,.58),disk(-65.38,4.38,.55)),-28.97,.074);
  flat('Top | switch routing',trace,[
    ...bus([[-73.14,-6.47],[-73.14,-3.42]],4,.32,.133),
    ...bus([[-70.57,-6.44],[-70.57,-5.11],[-67.98,-2.52],[-64.12,-2.52]],6,.36,.138),
    ...bus([[-68.43,-6.36],[-67.49,-5.42],[-60.4,-5.42],[-55.36,-.38],[-53.25,-.38],[-53.25,1.4]],4,.36,.151),
    ...bus([[-64.46,8.44],[-64.46,7.52],[-61.83,4.89],[-58.4,4.89],[-56.37,2.86]],6,.3,.145)
  ],-28.862,.024);
  flat('Top | shutter lands',gold,row(7,i=>rect(-67.19+i*.57,8.06,.37,1.07,.056)),-28.81,.044);
  flat('Top | switch shield',zinc,holes(poly([[-77.12,-2.88],[-74.31,-2.88],[-74.31,-3.49],[-69.79,-3.59],[-67.85,-5.3],[-59,-5.3],
    [-57,-3.3],[-56.14,-3.3],[-56.14,-2.2],[-53.11,-2.2],[-53.11,-5.4],[-57,-5.4],[-58.61,-7.01],[-68.39,-7.01],
    [-70.1,-5.3],[-73.96,-5.3],[-73.96,-5.84],[-77.12,-5.84]]),disk(-75.66,-4.39,1.14),disk(-54.53,-3.66,1.14),rect(-63.28,-6.14,6.34,.78,.35)),-28.71,.4,.051);
  flat('Top | switch bezels',resin,buttons.map(([x,z])=>ring(x,z,2.68,2.025)),-28.191,.28,.06);
  flat('Top | release indexing',brass,ring(-64.42,13.91,4.66,4.07),-28.16,.094);
  flat('Top | release face',dark,holes(disk(-64.42,13.91,2.15),disk(-64.42,13.91,.89)),-28.08,.16,.038);
  flat('Top | plunger pin',tin,disk(-64.42,13.91,.71),-28.02,.41,.08);
  // Spring clips, ZIF latches and filter parts alongside the OLED backing.
  flat('Top | harness conductors',trace,[...bus([[-49.34,-10.29],[-45.13,-14.5],[-31.62,-14.5],[-29.55,-12.43],[-18.08,-12.43],[-15,-15.51],[15,-15.51],[18.6,-11.91],[28.51,-11.91]],6,.343,.143),
    ...bus([[24.22,-9.97],[28.55,-9.97],[30.69,-12.11],[38.22,-12.11]],4,.35,.134)],-31.528,.026);
  flat('Top | OLED frame',alloy,holes(rect(-40.88,-20.44,22.91,19.24,1.41),rect(-40.88,-20.44,21.4,17.76,.91)),-31.902,.127);
  flat('Top | ZIF bases',resin,[rect(-43.6,-24.2,14.77,1.94,.24),rect(-33.94,-19.54,6.04,2.73,.34)],-31.204,.39,.044);
  flat('Top | ZIF latches',cream,[rect(-43.6,-23.73,13.84,.75,.128),rect(-34.11,-19.84,5.62,1.19,.12)],-30.69,.53,.055);
  flat('Top | ZIF tails',gold,row(10,i=>rect(-36.41+i*.49,-18.32,.24,.97,.06)),-30.73,.128);
  flat('Top | shoulder controller',resin,rect(-40.72,-16.46,5.78,3.94,.43),-31.17,.68,.075);
  flat('Top | OLED leads',tin,[-44.22,-37.22].flatMap(x=>row(7,i=>rect(x,-17.96+i*.5,.91,.23,.048))),-31.12,.21);
  flat('Top | driver mark',alloy,disk(-42.85,-15.13,.25),-30.38,.025);
  passives('Top | bias network',[[-48.26,-16],[-48.26,-17.19],[-48.26,-18.38],[-46.21,-17.19],[-46.21,-18.38],[-32.29,-16.94],[-32.29,-15.63]],-31.12);
  flat('Top | display clips',zinc,[-51.16,-30.11].map(x=>holes(rect(x,-16.04,2.62,8,.36),rect(x,-17,1.12,4.2,.31))),-29.891,.405,.066);
  fasteners('Top | display',[[-51.16,-13.61],[-30.11,-13.61]],-29.29,.976);
  flat('Top | shoulder retainer',zinc,holes(poly([[-47.7,-12.9],[-43.21,-12.9],[-41.78,-11.47],[-36.56,-11.47],[-34.64,-13.39],[-28.42,-13.39],[-28.42,-9.79],[-34.02,-9.79],[-35.58,-8.23],[-42.37,-8.23],[-44.11,-9.97],[-47.7,-9.97]]),rect(-39.31,-9.83,5.55,1.46,.5),disk(-46,-11.51,.57)),-31.11,.48,.055);
  fasteners('Top | retainer',[[-46,-11.51]],-30.49,1.04);
  flat('Top | mode sweep contact',zinc,holes(poly([[23.14,-8.38],[25.73,-8.38],[27.68,-10.33],[30.82,-10.33],[30.82,-14.52],[28.68,-14.52],[28.68,-12.63],[26.74,-12.63],[24.89,-10.78],[23.14,-10.78]]),disk(24.52,-9.57,.6)),-28.99,.39,.06);
  fasteners('Top | mode sweep',[[24.52,-9.57]],-28.48,.934);
  flat('Top | mode pickup',resin,rect(23.13,-14.92,3.98,3.33,.48),-31.28,1.37,.14);
  flat('Top | mode pickup tab',cream,rect(23.13,-14.92,2.23,1.7,.19),-29.71,.59,.059);
  flat('Top | shoe test lands',gold,row(10,i=>rect(-3.465+i*.77,-37.39,.49,.94,.083)),-50.29,.064);
  passives('Top | shoe network',[[-1.15,-32.96],[1.15,-32.96],[1.19,-26.49]],-50.15);
  flat('Top | dial insulator',resin,rect(-72.1,-21.69,8.02,4.23,.23),-30.147,.031);
  // Append to preserve the original mesh indices and the 13J7L ribbon selection.
  layer='backFlex';
  hingeScrew('13S78',2);
  flat('13G27 | outer screw seats',alloy,outer.map(([x,y])=>ring(x,y,1.61,.96)),-38.013,.32,.032);
  flat('13G27 | locating bosses',brass,locators.map(([x,y])=>disk(x,y,.66)),-38.699,1.06,.047);
  flat('13G27 | boss collars',tin,locators.map(([x,y])=>ring(x,y,1.24,.8)),-38.01,.15,.028);
  flat('Rear | pad seats',alloy,[rect(30.85,-9.11,7.38,9.04,.48),rect(32.51,6.74,4.03,5.02,.41)],-38.314,.232,.042);
  const graphite=0x515557,foam=0x323438,pad=0xbdb49e;
  flat('13P0H | heat dissipation sheet',graphite,rect(-59.48,-10.75,7.32,3.54,.33),-37.52,.28,.035);
  flat('12A9R | sheet',resin,rect(-46.69,-8.17,4.71,2.62,.15),-38.05,.13,.019);
  flat('13P0J | heat dissipation sheet',pad,rect(30.42,-9.15,7.57,8.21,.37),-37.96,.59,.062);
  flat('13J95 | sponge',foam,rect(32.56,6.61,3.47,4.23,.31),-37.97,.76,.063);
  flat('13H2X | sponge',foam,disk(34.48,18.89,1.97),-37.946,.88,.086);
  // p.44. The fixed ZIF stays on the switch film. Group only the plug and flexible lead by prefix.
  const tilt=-.356;
  function terminal(name,c,shape,z,d,b=0){
    flat(name,c,shape,z,d,b).geometry.rotateZ(tilt).translate(15,-21.68,0);
  }
  terminal('Display ZIF | socket base',resin,rect(.2,0,13.71,3.56,.22),-37.966,.152,.039);
  terminal('Display ZIF | slide guides',cream,[-1,1].map(s=>rect(.21,s*1.58,13.56,.39,.094)),-37.721,.67,.038);
  terminal('Display ZIF | end stop',cream,rect(-6.26,0,.59,2.39,.102),-37.739,.59,.035);
  terminal('Display ZIF | latch',dark,rect(-.21,0,10.66,2.37,.19),-37.287,.268,.047);
  terminal('Display ZIF | terminals',gold,row(8,i=>rect(-7.09,-1.085+i*.31,.87,.17,.03)),-37.741,.21);
  terminal('13J7F | display plug',amber,rect(1.09,0,13.62,2.44,.09),-37.705,.17);
  terminal('13J7F | contact fingers',gold,row(8,i=>rect(-3.96,-1.085+i*.31,3.24,.168,.038)),-37.524,.03);
  terminal('13J7F | reinforcement',copper,rect(5.98,0,3.71,2.31,.1),-37.52,.121);
  const bend=solid.children.length;
  // The tail turns through the slot in 142SG, then runs under the 13J7J cover.
  tail('13J7F | display flex',0,2.39,[[18.52,-42.04],[18.02,-41.94],[17.61,-41.61],
    [17.39,-41.06],[17.18,-39.53],[16.71,-38.96],[16.05,-38.55],[15.5,-37.93],[14.74,-37.36],[13.36,-37.25],
    [12.5,-37.41],[10.8,-37.62],[7.92,-37.62]],8);
  for(const m of solid.children.slice(bend))m.geometry.rotateZ(tilt-Math.PI/2).translate(15,-21.68,0);
  flat('13J7F | hinge ribbon',copper,poly([[32.02,-29.29],[32.86,-27.08],
    [34.91,-27.2],[37.23,-27.88],[42.42,-27.88],[42.42,-29.78],[36.88,-29.78],[34.54,-29.26]]),-42.118,.128);
  flat('13J7F | hinge ribbon traces',trace,bus([[32.94,-28.18],[34.81,-28.18],[37.11,-28.88],[42.39,-28.88]],8,.196,.063),-42.139,.013);
  flat('13J7F | hinge sleeve',resin,poly([[42.42,-27.88],[44.1,-27.88],[45.32,-28.69],
    [45.32,-30],[43.91,-29.78],[42.42,-29.78]]),-42.118,.128);
  const added = solid.children.slice(first);
  parts.push(...added);
  return added;
}
