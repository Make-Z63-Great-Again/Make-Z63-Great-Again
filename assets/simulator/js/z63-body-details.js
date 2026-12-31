// V16-FS.03. Millimetres in solid space. Approximate envelopes from Z6III RM (En) 02.
function buildBodyDetails({T, parts, solid, mesh, block, roundedPath: rect, flangeZ}) {
  const first = solid.children.length, materials = new Map();
  const steel=0x9c9fa1, tin=0xc4c2b7, gold=0xd7a040, pcb=0x175539,
    foam=0x424247, resin=0x202126, lead=0x34353b;
  const poly = xy => new T.Shape(xy.map(([x,y]) => new T.Vector2(x,y)));
  const disk = (x,y,r) => new T.Shape().absarc(x,y,r,0,2*Math.PI);
  function cut(shape,...holes) { shape.holes.push(...holes); return shape; }
  function add(name,g,c) {
    if (!materials.has(c)) {
      const metal=[steel,tin,gold,0x5b5b61].includes(c);
      materials.set(c,new T.MeshStandardMaterial({color:c,metalness:metal ? .6 : .06,
        roughness:metal ? .37 : c===foam ? .93 : .57}));
    }
    const m=mesh(g,0,0,0,c);
    m.name=name;
    m.material.dispose();
    m.material=m.userData.ink=materials.get(c);
    m.userData.internal='bodyDetail';
    return m;
  }
  // Side profiles use (-Z,Y), horizontal profiles use (X,Z) with depth down from Y.
  function plate(name,c,shape,start,depth,axis='z') {
    const g=new T.ExtrudeGeometry(shape,{depth,curveSegments:5,bevelEnabled:false});
    if(axis==='x') g.rotateY(Math.PI/2).translate(start,0,0);
    else if(axis==='y') g.rotateX(Math.PI/2).translate(0,start,0);
    else g.translate(0,0,start);
    return add(name,g,c);
  }
  // Adapted from z63-internals.js fastener. Head height and shank stop at the available clearance.
  function screw(code,owner,step,axis,x,y,z,hgt,length,r=1.23,shaft=.69) {
    const flat=z63Screw(T,r,length,hgt,shaft);
    const m=add(code+' | '+owner+' screw',flat,0x5b5b61);
    m.position.set(x,y,z);
    m.quaternion.setFromUnitVectors(new T.Vector3(0,0,-1),new T.Vector3(...axis));
    m.userData.fastener={step,id:code,axis,pin:true};
  }
  function wire(name,c,points,r,steps=40) {
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    const g=new T.TubeGeometry(path,steps,r,8), idx=Array.from(g.index.array);
    const end=steps*9;
    for(let i=1;i<7;i++) idx.push(0,i,i+1,end,end+i+1,end+i);
    g.setIndex(idx);
    add(name,g,c);
  }

  // p. 39. Only 0.15 mm separates the tripod plate and the unmodified grip base.
  for(const x of [-12.67,12.67])
    screw('1A-20050FD2','13J83','tripod',[0,-1,0],x,-40.055,-10.44,.12,4.8,1.6,.85);

  // pp. 8, 39, 99. Two audio windows, a pierced upright and three inward returns.
  const audio=[11.43,-3.22];
  const bracket=poly([[7.48,19.6],[8,20.6],[21,20.6],[22,19.6],[22,16.9],[18.6,16.9],
    [18.6,5.6],[20,4.2],[20,-7.8],[18.6,-7.8],[18.6,-23.5],[17,-25.1],
    [14.9,-25.1],[14.9,-20.8],[16.3,-19.4],[16.3,-10],[14.8,-8.5],[7.55,-8.5],
    [7.55,-6.4],[7.48,-5.4],[7.48,15],[8,15],[8,17.2],[7.48,17.2]]);
  plate('13J87 | port fixing plate',steel,cut(bracket,
    ...audio.map(y=>rect(12.88,y,5.74,6.3,.52)),disk(8.6,7.1,.91),disk(8.6,-6.55,.9),
    disk(18.85,18.7,1.51),disk(13.4,18.67,.73),disk(17.65,2.3,.66),disk(16.8,-22.8,.77)),47.32,.36,'x');
  plate('13J87 | upper folded ear',steel,cut(rect(44.56,18.82,5.5,3.54,.35),disk(44,18.82,.8)), -22,.36);
  plate('13J87 | lower folded ear',steel,cut(rect(44.58,-23.2,5.46,3.61,.32),disk(44,-23.15,.83)), -18.6,.36);
  plate('13J87 | centre folded stay',steel,cut(poly([[47.31,4.1],[43,4.1],[39.6,1],
    [39.6,-2.5],[45.8,-2.5],[47.31,-6.9]]),disk(41.36,-.77,.75)),-20,.36);
  plate('13D4Y | audio port foam gasket',foam,cut(rect(12.88,4.105,5.97,22,.56),
    ...audio.map(y=>disk(12.88,y,2.43))),47.69,.31,'x');
  plate('13Y38 | square stay foam',foam,cut(rect(41.36,-.77,3.24,3.2,.27),disk(41.36,-.77,.87)),-19.63,.84);
  plate('13S77 | round upper cushion',foam,disk(13.4,18.67,1.37),46.11,1.2,'x');

  for(const y of [7.1,-6.55]) screw('138R9','13J87','fixing',[1,0,0],47.69,y,-8.6,.31,2.4);

  // pp. 10, 35, 104-106. WMA strip below the audio ports. Keep the five guides on the IF cover.
  plate('126ZG | antenna adhesive',0x998978,rect(11.5,-17.8,4.17,6.7,.23),47.84,.17,'x');
  plate('127RF | WMA antenna PCB',pcb,rect(11.5,-23.34,5.9,19.6,.2),47.32,.51,'x');
  plate('127RF | matching pads',tin,[-19.6,-20.31,-21.02].map(y=>rect(11.7,y,1.81,.41,.06)),47.23,.08,'x');
  plate('127RF | matching network',resin,[-19.6,-20.31,-21.02].map(y=>rect(11.7,y,1.2,.35,.04)),46.92,.3,'x');
  plate('127RF | coax socket',gold,cut(disk(12.9,-17.2,1.11),disk(12.9,-17.2,.65)),46.68,.63,'x');
  plate('13S7W | right angle plug',gold,disk(12.9,-17.2,.96),46.01,.66,'x');
  plate('13S7W | strain relief',gold,rect(14.77,-17.2,1.78,1.12,.15),46.04,.62,'x');
  wire('13S7W | WMA coax',lead,[[46.36,-17.2,-15.67],[46.36,-17.2,-19],
    [46.36,-15.3,-21.76],[46.36,-7,-21.88],[46.36,7,-21.88],[46.36,14,-23.1],
    [46.36,19.9,-23.1],[46.36,20.7,-24.45],[46.36,19.53,-25.43],
    [46.36,17.96,-25.8],[47.41,17.96,-28.45],[47.65,17.96,-32.32],[47.37,17.96,-33.16],[46.77,17.96,-33.2]],.32,84);
  plate('13S7W | main board plug',gold,disk(45.89,17.96,.84),-33.83,1.41);

  // p. 105. Two guides at the lead-in and three around the return, plus the retaining hook.
  const guides=[[20.92,-14.4],[23.17,-11.8],[21.52,10.7],[24.2,14.9],[24.15,19.2]];
  for(const [i,[u,y]] of guides.entries())
    plate('13J82 | WMA guide '+(i+1),lead,disk(u,y,.56),45.95,2.05,'x');
  plate('13J82 | WMA retaining hook',lead,poly([[45.6,16.64],[48,16.64],[48,17.14],
    [45.95,17.14],[45.95,18.44],[45.6,18.44]]),-26.55,.8);

  // pp. 15, 40, 98. The solid upper grip limits the usable area above the battery well.
  const bosses=[[-77.75,-14.93],[-61.78,-22.48]];
  plate('139RS | battery contact PCB',pcb,cut(poly([[-79.13,-13.27],[-79.13,-16.65],
    [-78.4,-17.5],[-78.4,-22.43],[-76.8,-24.03],[-61.54,-24.03],[-60.27,-22.76],
    [-60.27,-21.28],[-61.57,-20.38],[-61.57,-14.16],[-62.5,-13.27]]),
    ...bosses.map(([x,z])=>disk(x,z,.92))),17.92,.66,'y');
  plate('139RS | plated fixing lands',tin,bosses.map(([x,z])=>cut(disk(x,z,1.34),disk(x,z,.94))),17.97,.04,'y');
  plate('139RS | underside contact carrier',resin,rect(-69.7,-17,10.2,3.69,.46),17.25,.44,'y');
  plate('139RS | contact blades',gold,Array.from({length:5},(_,i)=>rect(-73.7+i*2,-17,.61,3.23,.11)),16.8,.24,'y');
  plate('139RS | harness receptacle',resin,rect(-70,-20.92,12.1,2.34,.23),19.28,1.35,'y');
  plate('139RS | solder tails',tin,Array.from({length:12},(_,i)=>rect(-75.5+i,-19.05,.43,1.35,.05)),18.04,.11,'y');
  plate('139RS | moulded packages',lead,[rect(-74,-15.7,3.5,2.46,.24),rect(-69.9,-15.7,3.6,2.46,.24),
    rect(-63.18,-17.15,2.07,3.05,.24)],19.03,1.1,'y');
  plate('139RS | insulated pad',0xbb9235,poly([[-66.41,-13.72],[-64.95,-15.18],[-66.92,-17.15],[-67.99,-15.69]]),18.27,.34,'y');
  plate('13G2D | battery plug',lead,rect(-70,-20.92,11.96,2.04,.16),20.12,.83,'y');
  screw('6A-17050FD2','139RS','contact',[0,1,0],-77.75,17.98,-14.93,.53,1.42);
  screw('6A-17040FA','139RS','contact',[0,1,0],-61.78,17.98,-22.48,.53,1.42);
  // The rear plug follows the existing twelve-pin Harness header, over the CFexpress cage lip.
  for(let i=0;i<12;i++) {
    const x=-75.5+i, u=-67.54+i;
    wire('13G2D | harness lead '+(i+1),i%2 ? lead : resin,[[x,20.14,-20.92],[x,21.25,-20.92],
      [x+1,22.7,-21.72],[u-3.3,23.86,-24.49],[u,24.34,-27.33],[u,24.32,-32.51],
      [u,24.07,-34.42],[u,23.5,-35.64],[u,22.86,-35.73]],.235);
  }
  plate('13G2D | rear plug',lead,rect(-62.04,21.74,12.76,2.1,.19),-36.37,1.48);

  // pp. 15, 40-41, 97-98. Torsion coil behind the battery catch. Both free legs are modelled.
  const spring=[[-77.24,-37.04,-29.4],[-76.94,-37.04,-29.8],[-75.99,-37.04,-29.8]];
  for(let i=0;i<=108;i++) {
    const a=(i/18-.5)*Math.PI;
    spring.push([-74.93+1.81*Math.cos(a),-37.04+i*.0115,-27.99+1.81*Math.sin(a)]);
  }
  spring.push([-73.93,-35.8,-29.8],[-72.7,-35.8,-29.8],[-72.46,-35.8,-29.44]);
  wire('13E8R | battery lock torsion spring',tin,spring,.153,204);

  // The solid rim separates this axis from the exterior catch. Show the screw inside the coil.
  screw('1K010-830','13E8P','latch',[0,-1,0],-74.93,-36.69,-27.99,.55,2.18,1.35);

  // pp. 14, 42, 96. Stepped return of the small sink below the finder. Foam sits on the IF shoulder.
  plate('13J7T | front body heat sink',steel,cut(poly([[-9,24.18],[-5,24.18],[-5,25],
    [1,25],[1,24.18],[8.5,24.18],[9.14,24.82],[9.14,27.87],[8.14,28.87],
    [-4.74,28.87],[-5.6,28.01],[-5.6,27],[-9,27]]),disk(-7.43,25.59,.88),
    disk(5.8,26.48,.9),disk(-3.74,27.26,.61),disk(3.89,25.41,.54)),flangeZ-19.61,.42);
  plate('13J7T | folded bridge',steel,rect(2.35,-17.59,3.27,3.94,.16),28.86,.42,'y');
  plate('13J7T | return lip',steel,rect(2.35,27.39,3.27,2.07,.16),-19.57,.42);
  plate('13Y47 | IF shoulder foam',foam,rect(43.17,-9.53,7.58,2.27,.22),24.49,1.45,'y');
  for(const [x,y] of [[-7.43,25.59],[5.8,26.48]])
    screw('6A-17040FD2','13J7T','smallSink',[0,0,-1],x,y,flangeZ-19.62,.52,1.28);
  const added=solid.children.slice(first);
  parts.push(...added);
  return added;
}
