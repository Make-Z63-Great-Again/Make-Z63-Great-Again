// V16-I.05 | millimetres in solid space. +Z = lens, -Z = monitor.
// A single closed head, recessed cross and shank. Local -Z is the removal axis.
function z63Screw(T,r,length,hgt=.64,shaft=.79) {
  const root=Math.min(.87,r*.66), corner=Math.atan(.18/root), a=[0,corner,.39,.59,Math.PI/4,Math.PI/2-.59,Math.PI/2-.39,Math.PI/2-corner];
  const n=a.length*4, v=[0,0,-hgt*.52], idx=[];
  for(const [i,[radius,h]] of [[0,-hgt*.52],[0,-hgt],[r-.12,-hgt],[r,-hgt*.81],[r,-hgt*.1],[r-hgt*.1,0],
    [shaft,0],[shaft,length-.16],[shaft-.14,length]].entries()) {
    for(let j=0;j<n;j++) {
      const u=a[j%a.length]+Math.floor(j/a.length)*Math.PI/2, c=Math.cos(u), s=Math.sin(u);
      const d=radius||Math.min(root/Math.max(Math.abs(c),Math.abs(s)),.18/Math.min(Math.abs(c),Math.abs(s)));
      v.push(d*c,d*s,h);
      const k=i*n+j+1, next=i*n+(j+1)%n+1;
      if(i===0) idx.push(0,next,k);
      else idx.push(k-n,next-n,k,next-n,next,k);
    }
  }
  const tip=v.length/3; v.push(0,0,length);
  for(let j=0;j<n;j++) idx.push(tip,tip-n+j,tip-n+(j+1)%n);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(v,3)); g.setIndex(idx);
  const flat=g.toNonIndexed(); flat.computeVertexNormals();
  return flat;
}

function buildZ63Internals({ T, parts, solid, mesh, block, roundedPath, flangeZ }) {
  const first = solid.children.length, back = -32.29, front = -31.69, fx = flangeZ - 16;
  const green = 0x50783d, mask = 0x173e27, ink = 0x23232b, resin = 0x383740,
    tin = 0xc0b9aa, steel = 0xa2a5a5, nickel = 0xd4c6ad, brass = 0xdb9b43,
    copper = 0xbf672a, flex = 0xa54c12, amber = 0xf7ad36, ivory = 0xf1e3be,
    black = 0x14161c, casting = 0x555b61, pad = 0xdccfb6, ceramic = 0xb59460;
  const metals = new Set([tin, steel, nickel, brass, copper, casting]);
  const materials = new Map(), batches = new Map(), cube = new T.BoxGeometry();
  const rect = roundedPath;
  const poly = pts => new T.Shape(pts.map(([x,y]) => new T.Vector2(x,y)));
  const circle = (x,y,r,n=20) => poly(Array.from({length:n}, (_,i) => {
    const t = Math.PI * 2 * i / n;
    return [x + Math.cos(t)*r, y + Math.sin(t)*r];
  }));
  function cut(shape, ...holes) { shape.holes.push(...holes); return shape; }
  function relief(shape, d, bevel=0) {
    return new T.ExtrudeGeometry(shape, {depth:d, curveSegments:3, bevelEnabled:bevel>0,
      bevelSize:bevel, bevelThickness:bevel, bevelSegments:1});
  }
  function tag(m, layer, name, color) {
    if (!materials.has(color)) {
      const metal = metals.has(color);
      materials.set(color, new T.MeshStandardMaterial({color, metalness:metal ? .52 : .08,
        roughness:metal ? .39 : .62}));
    }
    m.name = name;
    m.userData.internal = layer;
    if (layer === 'shield' || layer === 'sink') m.userData.heatSink = name.slice(0,5);
    m.material.dispose();
    m.material = m.userData.ink = materials.get(color);
    return m;
  }
  function plate(layer,name,c,shape,z,d,b=0) {
    return tag(mesh(relief(shape,d,b),0,0,z,c),layer,name,c);
  }
  function box(layer,name,c,x,y,z,w,h,d) {
    return tag(block(x,y,z,w,h,d,c),layer,name,c);
  }
  // Pack each set of small metal lands, passives or engraving into one indexed draw.
  function bar(layer,name,c,x,y,z,w,h,d,angle=0) {
    const key = layer + '/' + name + '/' + c;
    if (!batches.has(key)) batches.set(key,{layer,name,c,v:[],idx:[]});
    const {v,idx} = batches.get(key), base = v.length/3;
    const p = cube.attributes.position, co = Math.cos(angle), si = Math.sin(angle);
    for (let i=0; i<p.count; i++) {
      const a = w*p.getX(i), b = h*p.getY(i);
      v.push(x+a*co-b*si, y+a*si+b*co, z+d*p.getZ(i));
    }
    for (const i of cube.index.array) idx.push(i + base);
  }
  function stroke(layer,name,c,z,points,width,d) {
    for (let i=1; i<points.length; i++) {
      const [x,y] = points[i-1], [a,b] = points[i];
      bar(layer,name,c,(a+x)/2,(b+y)/2,z,Math.hypot(a-x,b-y),width,d,Math.atan2(b-y,a-x));
    }
  }
  function screws(layer,name,points,z,s,r=1.25) {
    plate(layer,name+' heads',casting,points.map(([x,y])=>circle(x,y,r)),z+s*.0551+Math.min(0,.48*s),.48,.055);
    for (const [x,y] of points) for (const a of [.33,1.901])
      bar(layer,name+' drives',black,x,y,z+.6102*s,1.25*r,.28*r,.04,a);
  }

  // Pages 29 and 37: a blind cross recess, head and shank form one removable solid per fastener.
  function fastener(layer,owner,code,number,[x,y],z,length) {
    const r=code==='138R9'?1.39:1.46;
    const flat=z63Screw(T,r,length);
    const m=tag(mesh(flat,x,y,z,casting),layer,owner+' | screw '+code+' '+number,casting);
    m.rotation.z=.29*number;
    m.userData.screw=code;
  }

  // One board shared by both faces. Plated tabs and the small edge rebates are through geometry.
  const outline = poly([[-77.9,25.65],[-77.1,26.48],[-71.5,26.48],[-70.9,25.7],[-70.9,23.56],
    [-51.7,23.56],[-50.6,22.84],[-47,22.84],[-46,23.52],[-28.7,23.52],[-27.7,22.78],
    [-24.4,22.78],[-23.47,23.51],[-16.1,23.51],[-15.2,22.43],[-8.36,22.43],[-7.4,23.51],
    [13.9,23.51],[14.72,23.08],[35,23.08],[35.72,22.58],[40.1,22.58],[40.55,23.04],
    [46.7,23.04],[46.7,16.99],[45.2,16.99],[45.2,6.04],[46.65,5.4],[46.65,2.55],
    [45.18,2.14],[45.18,-.9],[47.2,-1.21],[47.2,-16.42],[45.02,-16.42],[44.2,-17.14],
    [44.2,-21.75],[45.28,-22.6],[47.25,-22.6],[47.25,-29.04],[45.78,-29.88],
    [45.78,-32.2],[47.25,-32.2],[47.25,-35.22],[42.39,-35.22],[41.1,-34.15],
    [39.42,-34.15],[37.1,-36.46],[19.42,-36.46],[17.68,-32.43],[11.92,-32.43],
    [10.91,-33.34],[10.91,-35.52],[-12.35,-35.52],[-13.29,-34.48],[-17.63,-34.48],
    [-18.68,-35.47],[-26.88,-35.47],[-27.31,-38.18],[-39.61,-38.18],[-40.72,-34.68],
    [-44.1,-34.68],[-47.1,-36.57],[-62.9,-36.57],[-62.9,-34.31],[-73.86,-34.31],
    [-74.53,-33.4],[-76.98,-32.36],[-77.91,-30.6],[-77.91,-29.23],[-76.49,-27.62],
    [-76.49,21.88],[-77.9,22.31]]);
  const holes = [[-76.1,24.28,.96],[-73.05,24.65,1.06],[44.12,20.6,1.02],[33.83,3.8,1.12],
    [-36.45,-35.47,1.04],[-75.89,-30.42,1.02],[38.95,-31.97,1.02],[42.24,-32.07,1.04]];
  // Heights from the laminate in mm. Traces, ground, annuli and lands sit under the 0.05 mm standoff.
  const vias=[];
  for(const [x,y,n,dx,dy] of [[-51.32,19.64,2,0,1.5],[-53.02,19.64,2,0,1.5],[-55.17,19.64,2,0,1.5],
    [38.45,-26.63,3,0,-1.36],[36.98,-26.63,3,0,-1.36],[-5.92,-23.13,2,1.42,0],
    [32.84,-.5,2,1.07,0],[-13.54,-30.91,3,1.28,0],[23.21,-2.29,3,0,1.06],
    [-5.54,12.5,2,1.27,0],[29.65,2.44,3,0,1.17],[24.07,7.61,2,1.37,0],[41.44,-15.23,2,1.32,0]])
    for(let i=0;i<n;i++) vias.push([x+i*dx,y+i*dy]);
  plate('pcb','Main PCB | routed laminate',green,cut(outline,...holes.map(a=>circle(...a)),
    ...vias.map(([x,y])=>circle(x,y,.18,10))),back,front-back);
  for (const s of [-1,1]) {
    const face = s>0 ? 'Front' : 'Rear', z = s>0 ? front : back;
    plate('pcb',face+' exposed copper vias',brass,
      vias.map(([x,y])=>cut(circle(x,y,.39,12),circle(x,y,.18,10))),z+s*.0193+Math.min(0,s*.014),.014);
    const lands = [rect(-74.37,24.38,6.72,3.72,.52),rect(43.49,20.08,6.07,5.62,.42),
      rect(34.25,3.82,8.13,6.02,.87),rect(-36.07,-34.97,6.62,6.15,.74),
      rect(-75.46,-30.31,4.04,4.18,1.47),rect(41.12,-31.6,8.3,4.63,.39)];
    holes.forEach(([x,y,r],i)=>lands[[0,0,1,2,3,4,5,5][i]].holes.push(circle(x,y,r)));
    plate('pcb',face+' copper ground tabs',brass,lands,z+s*.0082+Math.min(0,s*.011),.011);
    plate('pcb',face+' plated hole rims',tin,holes.map(([x,y,r])=>cut(circle(x,y,r+.21),circle(x,y,r))),
      z+s*.0193+Math.min(0,s*.014),.014);
  }
  // Fan-outs are representative surface artwork, not a circuit netlist.
  function bus(s,points,n,pitch,dx=0,dy=1,width=.105) {
    const face = s>0 ? 'Front' : 'Rear', z = (s>0 ? front : back)+s*.0041;
    for (let i=0;i<n;i++) stroke('pcb',face+' mask traces',mask,z,
      points.map(([x,y])=>[x+dx*pitch*i,y+dy*pitch*i]),width,.008);
  }
  bus(-1,[[35,19],[31,19],[30,20],[9,20],[7,21],[-16,21],[-19,19],[-28,19],[-31,16],[-38,16]],7,.25);
  bus(-1,[[25,14],[25,7],[17,-1],[13,-1]],14,.47,-1,0);
  bus(-1,[[37,-23],[20,-23],[17,-20],[12,-20],[6,-26],[-5,-26],[-9,-30],[-25,-30]],7,.32);
  bus(-1,[[35,-17],[30,-17],[25,-12],[16,-12]],6,.28);
  bus(-1,[[10,-12],[10,-14],[6,-18],[6,-21],[1,-26]],8,.43,-1,0);
  bus(-1,[[-3,3],[-7,3],[-10,6],[-13,6]],7,.38);
  bus(-1,[[-4,-9],[-7,-9],[-12,-14],[-15,-14]],8,.34);
  bus(-1,[[-35,12],[-39,12],[-42,15],[-51,15],[-56,10],[-62,10]],6,.28);
  bus(-1,[[-43,-11],[-41,-13],[-41,-17],[-35,-23],[-32,-23]],5,.25);
  bus(1,[[-42,-13],[-33,-13],[-31,-15],[-10,-15],[-4,-9],[2,-9]],9,1.76);
  bus(1,[[-41,-21],[-26,-21],[-23,-24],[-15,-24],[-9,-18],[2,-18]],7,.35);
  bus(1,[[5,8],[12,8],[14,10],[23,10],[25,9],[35,9],[39,13],[45,13]],8,.32);
  bus(1,[[-50,-31],[-43,-31],[-42,-30],[-34,-30],[-30,-33],[6,-33],[8,-31],[15,-31]],6,.27);
  bus(1,[[-33,18],[-24,18],[-21,21],[-8,21],[-7,20],[7,20]],5,.31);
  bus(1,[[16,-16],[22,-16],[29,-9],[36,-9],[39,-6],[42,-6]],6,.29);
  bus(1,[[-55,-23],[-55,-27],[-51,-31]],7,.3,1,0);
  for (const s of [-1,1]) {
    const points=[];
    for(const [x,y,n,dx,dy] of [[-42.2,17.53,5,1.24,0],[41,-24,4,0,-1.2],
      [25,6,6,0,-1.38],[-8.4,-23,3,.97,0],[-24,-11,4,0,-1.34],[38,-11,6,0,-.92]])
      for(let i=0;i<n;i++) points.push(circle(x+i*dx,y+i*dy,.26,9));
    plate('pcb',(s>0?'Front':'Rear')+' test lands',nickel,points,(s>0?front+.0334:back-.0414),.008);
  }
  function chip(s,name,x,y,w,h,t,c=resin) {
    const layer = s>0 ? 'front':'rear', z = s>0 ? front:back;
    const base = z + s*.16;
    bar(layer,layer+' package substrates',black,x,y,z+s*.07,w+.14,h+.14,.0398);
    plate(layer,name,c,rect(x,y,w-.14,h-.14,.27),base+Math.min(0,s*t),t,.07);
    bar(layer,layer+' pin one indices',steel,x-s*(w/2-.36),y+h/2-.36,z+s*(t+.2501),.42,.42,.04,Math.PI/4);
  }
  chip(-1,'EXPEED 7 | heat spreader',5.12,-4.18,18.03,18.03,1.87,nickel);
  chip(-1,'Memory | upper',-16.27,4.46,10.17,14.67,1.07);
  chip(-1,'Memory | lower',-16.27,-14.22,10.17,14.67,1.07);
  chip(-1,'Shielded module | I-O side',34.74,-9.34,7.5,7.82,1.12,tin);
  chip(-1,'IC | lower',-30.67,-22.23,5.42,5.09,.79,ink);
  chip(-1,'IC | header',-57.43,10.83,4.3,4.36,.83,ink);
  chip(-1,'Power component | corner',-69.43,15.89,7.03,7.09,2.76,steel);
  chip(1,'STM32F412 | controller',-46.14,-23.18,10.52,10.59,1.15);
  chip(1,'IC | terminal side',29.04,16.97,11.2,8.96,1.18);
  chip(1,'IC | upper centre',8.71,13.02,7.95,6,.96);
  chip(1,'IC | terminal upper',27.01,-15.11,7.51,7.36,.85);
  chip(1,'IC | terminal lower',26.12,-23.04,5.38,5.26,.8);
  chip(1,'IC | logic lower centre',10.17,-25.71,5.26,5.22,.87);
  chip(1,'IC | logic lower left',-4.13,-24.07,5.12,5.11,.86);
  // Close-contact ink survives mesh export without fonts, bitmaps or UVs.
  const glyphs = {
    E:[[[1,1],[0,1],[0,0],[1,0]],[[0,.5],[.8,.5]]], X:[[[0,0],[1,1]],[[0,1],[1,0]]],
    P:[[[0,0],[0,1],[.84,1],[1,.8],[1,.61],[.8,.46],[0,.46]]],
    D:[[[0,0],[0,1],[.72,1],[1,.77],[1,.22],[.72,0],[0,0]]],
    7:[[[0,1],[1,1],[.32,0]]], S:[[[1,1],[0,1],[0,.5],[1,.5],[1,0],[0,0]]],
    T:[[[0,1],[1,1]],[[.5,1],[.5,0]]], M:[[[0,0],[0,1],[.5,.39],[1,1],[1,0]]],
    3:[[[0,1],[1,1],[1,0],[0,0]],[[.18,.5],[1,.5]]], 2:[[[0,1],[1,1],[1,.5],[0,.5],[0,0],[1,0]]],
  };
  for (const [i,k] of [...'EXPEED7'].entries()) for(const line of glyphs[k])
    stroke('rear','EXPEED print',0xf5ebd1,back-2.1061,
      line.map(([u,v])=>[5.74-1.82*v,1.83-i*1.81-1.24*u-.34*v]),.19,.012);
  for (const [i,k] of [...'STM32'].entries()) for(const line of glyphs[k])
    stroke('front','STM32 print',tin,front+1.3861,
      line.map(([u,v])=>[-49.82+i*1.53+1.02*u+.21*v,-22.64+1.53*v]),.135,.012);

  // Millimetre positions of populated component strips. Separate terminals from the ceramic bodies.
  function banks(s,rows) {
    const layer = s>0?'front':'rear', z = s>0?front:back;
    for (const [x,y,n,dx,dy,size,kind=0] of rows) {
      const vert = Math.abs(dx)>Math.abs(dy), w=size*1.65, t=size*.74;
      for (let i=0;i<n;i++) {
        const a=x+dx*i, b=y+dy*i;
        const c = [ceramic,ink,0x958a79,0x50443b][kind];
        bar(layer,layer+[' MLCC',' resistors',' inductors',' ferrites'][kind],c,a,b,z+s*(.096+t/2),w*.7,size,t,vert?Math.PI/2:0);
        for(const e of [-1,1]) bar(layer,layer+' solder fillets',tin,a+(vert?0:e*w*.435),b+(vert?e*w*.435:0),
          z+s*(.086+t/2),.17*w,1.035*size,t+.072,vert?Math.PI/2:0);
      }
    }
  }
  banks(-1,[
    [44.9,-4.6,4,0,-1.08,.84],[42,-13.46,2,0,-.87,.64,1],[40.79,-14.12,4,-1.02,0,.79],
    [36.5,-14.38,6,-.9,0,.55,1],[29.75,-5.61,4,0,-1.93,1.24,3],[27.76,-6.4,4,0,-1.71,.96],
    [28.12,-1.65,1,0,0,2.12,2],[25.51,-6.64,2,0,-2.3,1.49,1],[24.4,-11.28,1,0,0,1.72,2],
    [20.32,-10.02,2,0,2.96,2.11,2],[17.62,-10.34,2,-1.29,0,.91],[17.62,-7.7,2,-1.29,0,.94],
    [18.02,-21.69,2,-1.3,0,.9,3],[22.25,-20.3,1,2,0,2.19,2],[14.49,-21.85,1,0,-1.76,1.48,1],
    [10,-20.32,1,1,0,2.07,2],[12.28,-16.61,4,-1.34,0,.97,3],[5.6,-22.83,14,-.76,0,.43,1],
    [14.1,9.37,1,0,0,2.19,2],[11.02,12.33,4,-1.28,0,.89],[9.41,9.1,5,-.77,0,.49,1],
    [3.22,8.02,7,-1.22,0,.7],[-10.13,15.1,3,-1.07,0,.77],[-8.51,4.88,4,0,-1.13,.61,1],
    [-23,5.34,6,0,-1.03,.74],[-23.08,-10.99,7,0,-1.02,.69],[-24.47,14.81,6,0,-.78,.59,1],
    [-25.28,-.88,4,0,-1.79,1.17,1],[-26.18,-13.23,1,2,0,2.09,2],[-26.87,-8.15,3,-1.45,0,.94],
    [-29.9,7.78,3,0,-1.66,1.15,1],[-32.47,1.66,4,0,-1.91,1.38,3],[-31.42,-10.76,1,2,0,1.73,2],
    [-32.7,-14.02,4,-1.05,0,.7],[-34.16,5.75,3,-1.29,0,.96],[-36.6,1,4,0,-1.42,.87,1],
    [-38,-9.36,2,0,-1.7,1.42,1],[-42.54,-11.69,4,0,-2.39,1.73,2],[-40.55,7.1,4,0,-1.97,1.3,1],
    [-44,8.31,3,0,-1.66,1.04,2],[-43.76,-1.5,2,0,-1.56,.94,1],[-43.76,-6.18,2,0,-1.56,.94,1],
    [-36.55,-24.14,4,0,-1.38,1],[-40.46,-28.73,4,-1.23,0,.95,3],[-46.28,-30.96,4,0,1.33,1,1],
    [-49.21,-28.17,1,1,0,2.12,2],[-49.77,-31.74,4,0,-1.06,.86],[-61.34,16.88,3,0,-2,1.36,2],
    [-59.67,6.84,3,0,-.94,.66,1],[-66.25,7.75,3,-2.72,0,1.92,1],[-55.63,16.74,1,0,1,1.66,2],
    [-63.65,-25.92,6,-1.24,0,.77,1]
  ]);
  banks(1,[
    [-66.64,-13.38,4,0,-1.37,1.02,1],[-64.89,-17.72,4,0,-1.14,.77],[-64.45,-21.98,4,0,-1.22,.79,1],
    [-62.73,-19.07,5,0,-1.59,1.16,1],[-59.88,-21.56,4,0,-1.09,.79],[-56.77,-23.39,5,0,-.93,.67,1],
    [-55.93,-17.72,3,0,-1,.69,2],[-54.08,-14.78,4,0,-1.48,1,1],[-38.75,-25.36,5,0,1.11,.79,1],
    [-35.43,-19.25,4,0,-1.33,.92],[-32.14,-20.93,2,0,-1.45,1,1],[-32.41,-23.78,3,0,-1.66,1.17,2],
    [-30.04,-13.24,4,0,-1.09,.87,1],[-27.39,-16.57,5,0,-1.29,.92],[-27.94,-1.02,8,0,-1.16,.83,1],
    [-25.72,3.34,4,0,-2.16,1.21],[-27.3,8.88,4,0,-1.29,.86,3],[-29.12,12.96,3,0,2.44,1.7,1],
    [-24.15,15.03,2,0,3.44,2.39,1],[-20.32,14.91,4,0,1.32,.97],[-16.39,15.2,2,0,2.27,1.84,2],
    [-10.02,19.74,3,0,-2.3,1.73,2],[-6.21,16.8,3,0,-2.77,2.08,2],[-3.95,21.25,8,1.22,0,.81],
    [-1.33,15.8,3,0,1.98,1.41,2],[1.41,12.15,2,0,2.22,1.65,2],[5.83,19,6,1.43,0,.94,3],
    [14.54,12.32,2,0,2.79,1.86,2],[16.81,17.3,7,0,.81,.57,1],[19.23,13.21,2,0,2.33,1.64,2],
    [20.58,20.94,5,0,-1.03,.68],[2,-3.42,13,0,.72,.46],[4,4.35,6,.92,0,.53,1],
    [5.63,-9.42,10,0,.82,.53],[8.14,-6.33,7,0,.82,.59,1],[10.13,-7.94,6,0,.77,.48],
    [12.03,-3.25,5,0,1.55,1.08],[15.03,-6.37,3,0,2.34,1.54,2],[16.55,-10.03,4,1.35,0,.97],
    [20.03,-5.19,4,0,-1.12,.77,1],[22.17,.21,4,0,-1.21,.86],[25.05,-2.97,3,0,-2.25,1.49,2],
    [29.34,-4.04,3,0,-2.25,1.45,1],[33.67,-.95,6,0,-1.57,1.16,1],[33.35,-11.33,3,1.21,0,.87],
    [32.8,-15.49,4,0,-1.25,.86,1],[33.04,-25.27,7,0,.76,.58],[19.41,-24.98,5,0,-1.54,1.07,1],
    [16.24,-19.03,6,1.01,0,.62],[14.53,-12.41,6,-1.04,0,.74,1],[3.89,-13.94,8,0,-1.1,.79,1],
    [.27,-22.87,2,0,-2.58,1.69,2],[-12.46,-26.65,3,0,1.63,1.25,3],[-19.03,-27.31,5,0,1.4,1]
  ]);
  // Connector mouths, latches and both rows of contacts face away from the laminate.
  const sockets = [ // centre, contact span, contact count, opening direction, shell colour
    [36.13,11.09,7.49,19,1,ivory],[36.81,-19.36,5.93,15,1,resin],
    [20.31,16.35,23.57,52,0,ink],[-.26,15.86,15.19,37,0,steel],
    [-19.96,17.62,3.14,6,0,ivory],[-31.93,12.39,11.56,29,0,resin],
    [-47.21,13.05,14.7,35,0,ivory],[-37.59,21.33,5.25,12,0,ivory],
    [27.62,-29.03,14.15,34,2,ivory],[-18.3,-26.18,13.12,30,2,ivory],
    [-30.4,-29.7,3.66,6,2,resin],[-68.67,-28.74,7,12,2,ivory]
  ];
  for (const [x,y,w,n,dir,c] of sockets) {
    const a=-dir*Math.PI/2, co=Math.cos(a), si=Math.sin(a);
    const tab=(name,col,u,v,d,l,h,t)=>bar('rear',name,col,x+u*co-v*si,y+u*si+v*co,back-d,l,h,t,a);
    tab('FPC socket housings',ink,0,0,.6974,w+.20,3.06,1.2948);
    tab('FPC locks '+(c===ivory?'ivory':c===steel?'metal':c===ink?'black':'dark'),c,0,-.48,1.65,w+.20,1.93,.61);
    for (const e of [-1,1]) tab('FPC end caps',tin,e*(w/2+.29),0,1.16,.37,3.26,1.13);
    for(let i=0;i<n;i++) {
      const u=(i-(n-1)/2)*w/n;
      tab('FPC terminals',brass,u,1.05,1.4075,.165,.96,.125);
      tab('FPC socket feet',tin,u,-1.84,.18,.2,.61,.26);
    }
  }
  box('rear','Harness header',ink,-62.04,21.64,back-1.245,13.78,3.7,2.39);
  for(let i=0;i<12;i++) bar('rear','Harness pins',brass,-67.54+i,21.73,back-2.501,.43,2.08,.12);
  for (const [x,y] of [[-46.14,-23.18],[27.01,-15.11],[10.17,-25.71]]) {
    const r=x<0?5.607:x>20?4.08:2.94;
    for(let i=0;i<Math.floor(2*r)-1;i++) for(const s of [-1,1]) {
      bar('front','Controller pins',tin,x+r*s,y-r+1+i,front+.16,.46,.32,.17);
      bar('front','Controller pins',tin,x-r+1+i,y+r*s,front+.16,.32,.46,.17);
    }
  }
  plate('front','Backup cell | collar',black,circle(-70.73,-22.54,4.19,40),front+.14,.8499,.09);
  plate('front','Backup cell | can',tin,circle(-70.73,-22.54,3.82,40),front+1.21,1.4,.13);
  plate('front','Backup cell | terminal',nickel,circle(-70.73,-22.54,3.36,36),front+2.7401,.1099);
  plate('front','Cell polarity',casting,poly([[-.12,-.71],[.12,-.71],[.12,-.12],[.71,-.12],[.71,.12],
    [.12,.12],[.12,.71],[-.12,.71],[-.12,.12],[-.71,.12],[-.71,-.12],[-.12,-.12]]
    .map(([x,y])=>[x-69.3,y-23.97])),front+2.85,.046);
  for(const x of [-71.56,-69.9]) bar('front','Cell tabs',tin,x,-27.82,front+.331,1,2.05,.56);
  plate('front','Inductor | ferrite surround',resin,cut(rect(26.4,-30.1,6.95,6.81,.55),rect(26.4,-30.1,4.94,4.82,.44)),front+.15,2.91,.1);
  for(let i=0;i<9;i++) bar('front','Inductor winding',copper,26.4,-31.96+i*.46,front+1.31,4.67,.42,2.46);
  // The shell module owns the exterior faces at X=51.67. These sockets stop inside the wall.
  for (const [name,x,y,z,w,h,r,n] of [['USB-C',42.69,11.94,-29.86,3.21,9.12,1.46,12],
    ['HDMI',38.34,-5.02,-28.47,5.52,14.74,.94,19],['Accessory',41.18,-24.12,-29.15,3.84,6.93,.7,8]]) {
    const d=49.86-x;
    const body=cut(rect(0,0,w,h,r),rect(0,0,w-.68,h-.68,r-.34));
    const m=plate('front',name+' | receptacle',steel,body,z,d,.076);
    m.rotation.y=Math.PI/2; m.position.x=x;
    const housing=plate('front',name+' | housing',black,rect(0,0,w-.85,h-.85,r-.425),z,1.31);
    housing.rotation.y=Math.PI/2; housing.position.set(x-.095,y,z);
    box('front',name+' | tongue',resin,x+d/2+.385,y,z,d-1.67,h-2.13,.44);
    m.position.y=y;
    for(let i=0;i<n;i++) {
      const v=y+(i-(n-1)/2)*(h-2.35)/n;
      bar('front','Port contact tails',tin,x-.94,v,front+.24,1.68,.24,.36);
      bar('front','Port contact fingers',brass,47.61,v,z+.261,2.37,.19,.081);
    }
    for(const e of [-1,1]) bar('front','Connector tie downs',tin,x+1,y+e*h/2,front+.311,2,.52,.52);
  }
  // Stamped card cages wrap the outside of the existing guides. Keep the -X ends open.
  for (const [type,s,stop,y,hw,face] of [['SD',-1,-48.03,-10.62,12.96,-36.1],
    ['CFexpress',1,-41.53,6.77,15.79,-26.21]]) {
    const x=-78.56, base=(s>0?front:back)+s*.05, hi=y+hw, lo=y-hw, w=stop-x;
    const lid=poly([[x,hi+.2],[x+1.84,hi+.2],[x+1.84,hi+.71],[x+6,hi+.71],[x+6,hi+.22],
      [stop-1,hi+.22],[stop+.23,hi-.8],[stop+.23,lo+.95],[stop-.73,lo-.17],
      [stop-9,lo-.17],[stop-9,lo+.49],[stop-11,lo+.49],[stop-11,lo-.17],
      [x+8,lo-.17],[x+8,lo+.48],[x+5,lo+.48],[x+5,lo-.17],[x,lo-.17],
      [x,y-7.7],[x+.83,y-6.15],[x+.83,y+6.22],[x,y+7.81]]);
    for(const e of [-1,1]) {
      const b=y+e*(hw-2.94);
      lid.holes.push(poly([[x+3.14,b+1.28],[x+11.54,b+1.61],[x+11.54,b-1.61],
        [x+3.14,b-1.28],[x+3.14,b-.92],[x+10.76,b-.49],[x+10.76,b+.49],[x+3.14,b+.92]].reverse()));
      bar('slots',type+' folded flanges',steel,x+w/2,y+e*hw,(face+base)/2,w,.28,Math.abs(face-base)-.0002);
      for (const u of [x+2.7,x+w*.5,stop-2])
        bar('slots',type+' ground legs',tin,u,y+e*(hw+.531),base+s*.18,2.33,.78,.36);
    }
    lid.holes.push(rect(x+10.26,lo+1.02,5.12,.44,.24));
    if(s<0) lid.holes.push(rect(stop-9.97,hi-1.97,12.37,1.68,.28));
    plate('slots',type+' | spring cage',tin,lid,face+Math.min(0,s*.22),.22);
    box('slots',type+' | contact carrier',black,stop+.57,y,(face+base)/2,1.12,hw*2-.27,Math.abs(face-base));
    const n=s>0?38:17;
    for(let i=0;i<n;i++) {
      const v=y+(i-(n-1)/2)*(2*hw-3)/n;
      bar('slots',type+' solder tails',nickel,stop+1.731,v,base+s*.18,1.2,.37,.31);
      bar('slots',type+' terminal springs',brass,stop-.079,v,base+s*1.33,.15,.34,1.39);
    }
  }
  plate('slots','CFexpress | insulating film',ink,poly([[-51,22.04],[-40.09,22.04],[-38.5,20.45],
    [-32.72,20.45],[-32.72,12.24],[-37.55,12.24],[-38.92,10.61],[-38.92,2.41],
    [-37.28,.73],[-33.26,.73],[-33.26,-8.35],[-51,-8.35]]),-25.98,.12);
  box('slots','CFexpress | tape seam',resin,-45.88,6.82,-25.8374,2.2,30.31,.045);

  // 13J80 rests on the processor lid and the two memory packages, under the rear shell.
  const studs80 = [[-46.2,8.4],[-31.82,-34.22],[23.38,15.11],[20.51,-30.3]];
  const guard = poly([[-48.46,9.93],[-43.71,9.93],[-43.71,9.02],[-34.7,9.02],[-32.27,11.26],
    [-15.31,11.26],[-13,9.3],[14.42,9.3],[17.04,11.77],[20.63,11.77],[20.63,16.89],
    [25.77,16.89],[25.77,11.97],[27.66,10.6],[27.66,7.87],[34.7,7.87],[36,6.62],
    [36,3.59],[28.48,3.59],[26.53,1.71],[26.53,-16.95],[22.52,-16.95],[22.52,-32.18],
    [17.89,-32.18],[17.89,-22.91],[15.88,-20.26],[12.73,-20.26],[12.73,-18.06],
    [8.1,-18.06],[7.2,-20.19],[.04,-20.19],[-2.14,-18.12],[-5.91,-18.12],[-7.8,-20.45],
    [-22.8,-20.45],[-22.8,-18.81],[-29.77,-18.81],[-29.77,-36.02],[-33.84,-36.02],
    [-33.84,-3.02],[-35.41,-1.51],[-40.38,-1.51],[-40.38,6.81],[-48.46,6.81]]);
  cut(guard,...studs80.map(([x,y])=>circle(x,y,1.02)),circle(22.4,-13.71,.91),circle(-27.3,-15.66,.91),
    rect(5.12,-4.18,17.98,17.98,1.58),rect(24.2,9.1,2.26,2.38,.47));
  plate('shield','13J80 | rear heat sink',steel,guard,-36.52,.62,.055);
  plate('shield','13J80 | drawn lip',tin,cut(rect(5.12,-4.18,19.7,19.7,1.7),rect(5.12,-4.18,17.3,17.3,1.14)),-36.7991,.19,.034);
  plate('shield','13J80 | processor seat',nickel,rect(5.12,-4.18,17.84,17.84,1.53),-36.53,.89);
  plate('shield','13J80 | 132C8 thermal sheet',pad,rect(5.12,-4.18,16.69,16.69,.64),-35.64,1.213);
  for(const [i,y] of [[1,3.8],[2,-10.22]])
    plate('shield','13J80 | 132C9 sheet '+i,pad,rect(-16.27,y,9.8,13.91,.3),-35.84,2.2);
  box('shield','13J80 | 13P0K pad',pad,-39.1,4.26,-35.49,2.1,3.54,.71);
  box('shield','13J80 | 13G2U pad',pad,32.32,5.88,-36.82,3.84,2.66,.47);
  fastener('shield','13J80','6A-17045FD2',1,studs80[0],-36.5751,1.76);
  for(let i=1;i<=3;i++) fastener('shield','13J80','138R9',i,studs80[i],-36.5751,1.61);

  // 13J86 is a separate stepped sheet ahead of the board. The window clears the card end.
  const studs86 = [[-54.06,-28.1],[-50.21,17.68],[-28.62,19.08],[25.5,18.75],[33.48,-29.6]];
  const sink = poly([[-56.44,15.42],[-52.12,15.42],[-52.12,19.48],[-48.35,19.48],[-48.35,16.04],
    [-39.06,16.04],[-39.06,13.83],[-35.35,13.83],[-35.35,17.02],[-30.89,17.02],
    [-30.89,21.02],[-26.66,21.02],[-26.66,17.06],[-17.21,17.06],[-17.21,15.42],
    [17.61,15.42],[17.61,17.04],[23.49,17.04],[23.49,20.81],[27.56,20.81],[27.56,15.42],
    [31.41,15.42],[31.41,12.78],[36.2,12.78],[36.2,8.11],[33.39,8.11],[33.39,4.28],
    [37.33,4.28],[37.33,-1.81],[34.7,-1.81],[34.7,-8.44],[37.33,-8.44],[37.33,-19.7],
    [31.47,-19.7],[31.47,-22.16],[35.53,-22.16],[35.53,-31.7],[31.21,-31.7],
    [31.21,-26.21],[18.37,-26.21],[18.37,-28.89],[13.11,-28.89],[13.11,-26.21],
    [-23.88,-26.21],[-23.88,-29.16],[-28.52,-29.16],[-28.52,-26.21],[-52.02,-26.21],
    [-52.02,-30.06],[-56.44,-30.06]]);
  cut(sink,...studs86.map(([x,y])=>circle(x,y,1.05)),rect(-47.15,-2.81,12.91,24.37,1.47),
    ...[-20.2,-9.31,10.1,29.13].map(x=>circle(x,-21.61,.91)),circle(29,10.85,.93),circle(-33.4,9.55,.92));
  plate('sink','13J86 | inner heat sink',steel,sink,-24.75,.71,.067);
  for(const x of [-37.5,-34.99]) box('sink','13J86 | pressed rib '+(x<-36?'outer':'inner'),tin,x,-5.55,-23.7079,1.14,36.27,.53);
  plate('sink','13J86 | 1384Y thermal sheet',0x717883,rect(.6,-3.31,20.8,24.12,.57),-25.93,1.11);
  plate('sink','13J86 | 138NU thermal sheet',pad,rect(.6,-3.31,19.3,18.01,.53),-23.96,1.94);
  for(const [i,x,id] of [[0,-32.61,'13E8H'],[1,-29.24,'1428S'],[2,-25.85,'13J9F']])
    bar('sink','13J86 | '+id+' strip',i===1?pad:0x605563,x,-3.93,-23.7,3.17,32.96,.49);
  plate('sink','13J86 | 13E8J interface sheet',0x717883,rect(-46.27,-20,11.96,7.62,.47),-25.82,1);
  fastener('pcb','Main PCB','1A-17035FA',1,holes[2],back-.0334,3.5);
  fastener('pcb','Main PCB','1A-17035FA',2,holes[7],back-.0334,3.5);
  fastener('pcb','Main PCB','6A-17045FD2',1,holes[5],back-.0334,4.5);
  fastener('sink','13J86','6A-17045FD2',1,studs86[1],-24.8171,4.5);
  fastener('sink','13J86','138R9',1,studs86[2],-24.8171,2.36);
  // Each folded flex is a closed extrusion of its YZ or XZ cross-section, with a constant-width web.
  function ribbon(name,centre,width,path,side=false) {
    const p=path.map(([u,v])=>new T.Vector2(u,v));
    const offsets=p.map((q,i)=>{
      const a=p[Math.max(i-1,0)], b=p[Math.min(i+1,p.length-1)];
      const incoming=q.clone().sub(a).normalize(), outgoing=b.clone().sub(q).normalize();
      const normal=incoming.clone().add(outgoing).normalize();
      normal.multiplyScalar(1/normal.dot(i?incoming:outgoing));
      return new T.Vector2(-normal.y,normal.x);
    });
    const edge=d=>p.map((q,i)=>q.clone().addScaledVector(offsets[i],d));
    function web(lo,hi){return new T.Shape(edge(lo).concat(edge(hi).reverse()));}
    const film=relief(web(-.10,.10),width), tracks=[];
    const n=Math.max(4,Math.round(width/.68)), pitch=width/n;
    const trace=relief(web(-.123,-.1001),.17);
    for(let i=0;i<n;i++) {
      const g=trace.attributes.position;
      for(let j=0;j<g.count;j++) tracks.push(g.getX(j),g.getY(j),g.getZ(j)+(i+.5)*pitch-.085);
    }
    const wires=new T.BufferGeometry();
    wires.setAttribute('position',new T.Float32BufferAttribute(tracks,3));wires.computeVertexNormals();
    for(const [g,col,suffix] of [[film,flex,' film'],[wires,amber,' conductors']]) {
      g.translate(0,0,centre-width/2);
      if(side) g.rotateX(Math.PI/2).translate(0,2*centre,0);
      else g.rotateX(Math.PI/2).rotateZ(Math.PI/2);
      tag(mesh(g,0,0,0,col),'flex',name+suffix,col);
    }
  }
  ribbon('Imager upper flex',20.31,22.87,[[17.08,-33.95],[18.2,-34.78],[19,-34.96],[23.4,-34.96],
    [24.06,-34.73],[24.54,-34.11],[24.74,-33.33],[24.74,-22.45],[24.46,-21.75],
    [23.94,-21.23],[22.86,-20.96],[16.78,-20.96],[16.34,-20.71],[16.11,-20.38],[16.11,-19.94]]);
  plate('flex','Imager upper flex stiffener',0xce7827,rect(20.31,19.7,22.83,2.92,.46),-35.1471,.064);
  ribbon('Side upper flex',40.19,4.76,[[11.2,-33.82],[12.16,-34.05],[20.73,-34.05],
    [23.66,-33.88],[24.16,-33.45],[24.38,-32.85],[24.38,-24.82],[24.12,-24.25],[23.32,-23.9],[16.44,-23.9]]);
  ribbon('Side elbow',11.15,6.23,[[36.87,-33.96],[38.31,-34.58],[39.15,-34.6],[40.33,-34.61],[41.47,-34.45],[42.29,-34.295]],true);
  ribbon('Side lower flex',-18.51,4.08,[[37.45,-33.96],[38.82,-34.2],[44.08,-34.2],[45.15,-33.95],
    [45.73,-33.22],[45.73,-28],[45.37,-27.3],[44.49,-26.91],[39.2,-26.91]],true);
  ribbon('Lower return',27.6,13.57,[[-29.72,-33.96],[-30.93,-34.5],[-36.26,-34.5],[-37.13,-34.3],
    [-37.71,-33.8],[-37.91,-32.8],[-37.91,-22.7],[-37.51,-21.87],[-36.49,-21.55],[-28.1,-21.55]]);
  ribbon('Chassis sense flex',-30.41,2.87,[[-30.58,-33.96],[-31.49,-34.25],[-38.36,-34.25],[-38.89,-33.89],
    [-39.24,-33.28],[-39.24,-25.36],[-38.6,-24.48],[-37.53,-24.02],[-32.63,-24.02]]);
  ribbon('Grip return',-68.7,5.84,[[-29.76,-33.96],[-31.34,-34.31],[-34.71,-34.31],[-35.51,-33.68],
    [-35.72,-32.78],[-35.72,-27.12],[-35.1,-26.67],[-28.71,-26.67]]);
  // The repair manual stops at the body unit. Internal sub-parts below are illustrative.
  // The existing six Sensor meshes own the filter stack and the active FX surface.
  plate('imager','FX | ceramic package',0x4c545d,rect(-.39,0,44.62,31.98,1.88),fx-1.65,.75,.062);
  const carrier = poly([[-23.31,14.65],[-21.91,16.05],[-16.8,16.05],[-15.49,17.29],[16.16,17.29],
    [17.4,15.97],[21.63,15.97],[22.68,14.92],[22.68,-12.02],[20.62,-14.08],[20.62,-16.71],
    [15.13,-16.71],[13.83,-17.99],[-14,-17.99],[-15.67,-16.55],[-21.53,-16.55],[-23.31,-14.83]]);
  const mounts = [[-20.63,13.7],[20.19,13.7],[17.51,-14.05],[-20.27,-13.76]];
  plate('imager','FX | sensor PCB',0x214f40,cut(carrier,...mounts.map(([x,y])=>circle(x,y,.76))),fx-2.68,.93);
  plate('imager','FX | copper spreader',copper,rect(-.39,0,30.26,22.27,1.12),fx-3.38,.64,.04);
  plate('imager','FX | thermal bridge',casting,rect(-.39,0,21.95,18.9,1.12),fx-5.48,1.9999,.06);
  plate('imager','FX | graphite interface',0x32363b,rect(-.39,0,20.93,18.07,.84),fx-5.82,.27);
  for(const s of [-1,1]) {
    for(let i=0;i<26;i++) {
      const y=-10.16+i*.814;
      bar('imager','FX | bonding pads',brass,18.35*s,y,fx-2.753,2.1,.4,.14);
      bar('imager','FX | decoupling',ceramic,20.82*s,y,fx-2.981,1.66,.48,.55);
    }
    for(let i=0;i<5;i++) bar('imager','FX | readout packages',ink,-13+i*6.24,s*13.52,fx-3.34,5.33,2.81,1.21);
  }
  screws('imager','FX | retainer',mounts,fx-2.68,-1,1.04);
  box('imager','FX | flex termination',ink,13.82,15.89,fx-3.99,14.2,1.88,2.54);
  for(let i=0;i<21;i++) bar('imager','FX | flex contacts',brass,7.61+i*.62,15.86,fx-5.316,.28,1.67,.11);

  const centres = [[-27.12,1.13,6.73,18.47],[26.66,1.13,6.73,18.47],[-.39,-21.87,22.3,6.53]];
  const points = [[-27.52,15.65],[26.47,15.65],[-26.85,-18.32],[26.11,-18.32]];
  const sled = poly([[-31.22,15.21],[-27.22,19.21],[26.74,19.21],[30.79,15.16],[30.79,-17.73],
    [26.22,-22.3],[16.67,-22.3],[13.17,-25.8],[-14.05,-25.8],[-17.55,-22.3],[-27.26,-22.3],[-31.22,-18.34]]);
  cut(sled,rect(-.39,-.42,47.1,35.95,2.62),...centres.map(([x,y,w,h])=>rect(x,y,w-.8,h-.8,2.68)),
    ...points.map(([x,y])=>circle(x,y,1.86)));
  plate('ibis','IBIS | floating cradle',casting,sled,fx-4.27,1.73,.09);
  for (const [i,[x,y,w,h]] of centres.entries()) {
    const loc=['grip side','I-O side','lower'][i];
    plate('ibis','IBIS | '+loc+' return yoke',ink,rect(x,y,w+.38,h+.65,2.85),fx-6.21,.8009,.079);
    plate('ibis','IBIS | '+loc+' magnet',steel,rect(x,y,w-.65,h-.65,2.33),fx-5.29,.77,.04);
    const loops=[];
    for(let turn=0;turn<5;turn++) {
      const ww=w-turn*.68, hh=h-turn*.68;
      loops.push(cut(rect(x,y,ww,hh,3.06-turn*.34),rect(x,y,ww-.56,hh-.56,2.78-turn*.34)));
    }
    plate('ibis','IBIS | '+loc+' voice coil',copper,loops,fx-2.4498,.88);
    plate('ibis','IBIS | '+loc+' bobbin',black,rect(x,y,w-3.52,h-3.52,1.28),fx-4.31,2.77);
    for(const e of [-1,1]) bar('ibis','IBIS | terminal tabs',brass,x+e*.75,y+h/2+.30,fx-2.39,.84,.57,.10);
  }
  plate('ibis','IBIS | guide bushings',brass,points.map(([x,y])=>cut(circle(x,y,1.73),circle(x,y,.967))),fx-5.68,3.77,.033);
  plate('ibis','IBIS | guide posts',steel,points.map(([x,y])=>circle(x,y,.88)),fx-6.51,4.99,.04);
  for(const [x,y] of points) {
    bar('ibis','IBIS | stops',black,x-Math.sign(x)*.28,y+2.28,fx-1.94,3.41,.93,1.0198);
    bar('ibis','IBIS | sensor tabs',brass,x,y-2.36,fx-2.29,2.18,.65,.31);
  }
  // Fold behind the movable cradle, meeting the broad upper return inside the body.
  ribbon('Imager tail',13.9,13.31,[[16.11,-19.9399],[16.11,fx-5.39]]);
  // Front and rear aperture shoes sit in the existing 43.3 x 31.16 chamber opening.
  const windowShape = () => rect(-.39,0,37.66,25.36,.34);
  const pivots=[[-20.34,13.45],[19.86,13.45],[-20.34,-13.45],[19.86,-13.45]];
  for(const [face,z] of [['rear',2.03],['front',3.14]]) {
    const mask=cut(rect(-.13,0,42.55,30.51,1.16),windowShape(),...pivots.map(([x,y])=>circle(x,y,.57)));
    plate('shutter','Shutter | '+face+' aperture plate',face==='front'?ink:casting,mask,fx+z,.21,.028);
  }
  for(const s of [-1,1]) {
    for(let i=0;i<4;i++) {
      const y=12.39+i*.45;
      const blade=poly([[-19.79,s*(y+.12)],[-18.57,s*y],[17.99,s*y],[19.31,s*(y+.2)],
        [19.31,s*(y+.74)],[17.73,s*(y+.98)],[-18.14,s*(y+.98)],[-19.79,s*(y+.65)]]);
      plate('shutter','Shutter | parked '+(s>0?'upper ':'lower ')+(i+1),i%2?resin:black,blade,fx+2.34+i*.18,.137);
    }
    bar('shutter','Shutter | side channels',black,s*20.13,0,fx+2.69,1.55,23.74,.76);
    for(const k of [-1,1]) bar('shutter','Shutter | link arms',steel,s*19.99,k*9.24,fx+3.42,.46,7.16,.074,s*k*.076);
  }
  plate('shutter','Shutter | blade pivots',tin,pivots.map(([x,y])=>circle(x,y,.49,14)),fx+1.97,1.55);
  // Keep the driver outboard of the existing circular throat and the rear group of the lens.
  plate('shutter','Shutter | drive bracket',ink,cut(rect(-37.48,-.13,9.41,36.6,2.2),
    rect(-37.52,1.9,6.06,10.48,.83),circle(-37.48,15.2,1.07),circle(-37.48,-15.35,1.07)),fx+1.08,2.33,.12);
  for(const y of [10.52,-8.72]) {
    plate('shutter','Shutter | '+(y>0?'upper':'lower')+' cam',steel,cut(circle(-37.45,y,3.09,28),circle(-37.45,y,.94)),fx+3.58,.65,.04);
    for(let i=0;i<14;i++) {
      const a=Math.PI*i/7;
      bar('shutter','Shutter | cam teeth',steel,-37.45+Math.cos(a)*3.346,y+Math.sin(a)*3.346,fx+3.89,.43,.63,.58,a);
    }
  }
  box('shutter','Shutter | solenoid',copper,-37.51,1.92,fx+2.1,5.66,9.16,3.86);
  for(let i=0;i<10;i++) bar('shutter','Shutter | drive winding',brass,-37.5,-2.08+i*.87,fx+4.121,5.68,.28,.18);

  const framePosts=[[-34.94,19.28],[33.83,19.28],[-34.34,-24.1],[34.3,-24.1],[-17.25,-30.27],[17.25,-30.27]];
  const frame=poly([[-41.06,18.12],[-35.77,23.41],[-15.73,23.41],[-14.16,21.84],[14.16,21.84],[15.73,23.41],
    [33.53,23.41],[37.26,19.68],[37.26,-24.55],[32.41,-29.4],[23.52,-29.4],[19.58,-33.18],
    [-19.58,-33.18],[-23.52,-29.4],[-33.86,-29.4],[-41.06,-22.2]]);
  cut(frame,poly([[-31.96,15.71],[-27.67,20],[27.15,20],[31.52,15.63],[31.52,-18.17],[26.72,-22.97],
    [17.16,-22.97],[13.56,-26.57],[-14.46,-26.57],[-18.06,-22.97],[-27.62,-22.97],[-31.96,-18.63]].reverse()),
    ...framePosts.map(([x,y])=>circle(x,y,1.13)),rect(-36.73,.41,5.34,27.74,1.23),rect(34.44,0,2.98,26.4,.94),
    rect(0,-29.83,21.72,2.38,.67));
  plate('frame','Body | aperture chassis',casting,frame,fx-6.9,5.31,.14);
  plate('frame','Body | chassis bosses',steel,framePosts.map(([x,y])=>cut(circle(x,y,2.34),circle(x,y,1.08))),fx-1.3779,.9157,.072);
  screws('frame','Body | frame',framePosts,fx-.39,1,1.48);
  for(const s of [-1,1]) {
    bar('frame','Body | lower webs',steel,s*17.21,-34.985,fx-4.28,3.08,3.3298,3.85);
    bar('frame','Body | upper webs',steel,s*22.76,21.7,fx-7.66,12.04,1.45,1.2398);
  }
  // Section in XZ, centred on the host tripod socket (0, -13).
  const foot=cut(poly([[-20,-16],[-15,-20],[-11,-20],[-8,-23],[8,-23],[11,-20],[15,-20],[20,-16],
    [20,-9],[15,-6],[8,-6],[6,-4],[-6,-4],[-8,-6],[-15,-6],[-20,-9]]),circle(0,-13,3.32,32),
    ...[-1,1].map(s=>circle(12.67*s,-10.44,1.13)),...[-1,1].map(s=>rect(s*8.25,-17.14,5.7,2.61,.85)));
  const footPart=plate('frame','13J83 | tripod base unit',steel,foot,0,3.13,.13);
  footPart.rotation.x=Math.PI/2; footPart.position.y=-36.78;
  const bush=plate('frame','13J83 | thread boss',casting,cut(circle(0,-13,5.07,32),circle(0,-13,3.22,32)),0,3.07,.07);
  bush.rotation.x=Math.PI/2; bush.position.y=-33.48;
  // Small groups at the boundaries of the large, comparatively bare routing areas.
  banks(-1,[
    [36.11,18.67,6,-.74,0,.43,1],[34.92,16.86,4,-.65,0,.34],[42.34,-4.13,7,0,.71,.46,1],
    [39.87,-12.73,5,0,.85,.52,1],[36.24,-4.74,5,-.79,0,.48,1],[31.47,-3.29,5,0,.95,.46,3],
    [28.52,-14.19,6,-.87,0,.54,1],[23.34,-5.35,4,0,.68,.43,1],[20.3,-5.32,6,-.81,0,.53],
    [15.07,-11.96,9,0,.94,.55,1],[16.88,-13.93,6,.71,0,.5],[21.8,-15.1,6,0,-.61,.37,1],
    [26.33,-21.81,9,0,.69,.4,1],[35.97,-23.44,5,-.83,0,.49],[39.23,-17.03,4,0,-.81,.47,3],
    [23.72,-25.63,8,-.93,0,.51,1],[13.68,-14.14,6,-.66,0,.41],[11.08,-17.99,2,-.64,0,.37,1],
    [11.83,6.46,6,-.82,0,.48,1],[8.81,7.53,4,-.73,0,.43],[6.02,12.01,4,0,-.75,.39],
    [5.12,6.63,7,0,.83,.54,1],[-3.31,5.31,4,0,.62,.41],[-7.68,12.97,6,-.84,0,.45,1],
    [-10.42,7.96,6,0,-1.91,.55],[-10.48,-9.12,7,0,-1.79,.48],[-13.33,-4.23,6,-1.21,0,.45,1],
    [-13.17,-5.88,5,-1.49,0,.51],[-21.99,10.32,6,0,-.68,.42,1],[-22.07,-18.11,5,0,-.72,.44],
    [-25.3,14.87,10,0,-.78,.33,1],[-23.11,16.84,4,0,-.84,.52],[-27.48,9.73,6,-.79,0,.48,1],
    [-29.76,3.22,4,0,-.84,.55],[-28.67,-2.21,5,0,-.7,.41,1],[-29.06,-9.22,4,0,-.72,.42,1],
    [-23.78,-8.15,5,0,.68,.44],[-27.91,-12.06,6,0,-.85,.59,1],[-30.14,-14.02,5,0,-.73,.44],
    [-31.32,-18.91,5,.76,0,.46,1],[-34.39,-21.18,5,0,-.76,.45,1],[-29.2,-25.96,4,-.85,0,.51],
    [-40.61,9.39,6,-.9,0,.54,1],[-38.39,6.19,2,-.75,0,.45],[-42.53,3.25,4,-.78,0,.42,3],
    [-34.71,-.28,5,0,-.75,.48],[-33.07,-8.19,6,-.76,0,.47,1],[-36.61,-17.12,5,-.84,0,.53],
    [-44.47,-8.51,6,0,-.8,.47],[-38.41,-20.16,6,0,-.62,.36,1],[-39.26,-25.37,7,-.8,0,.44],
    [-51.27,-26.19,5,-.7,0,.42,1],[-56.57,7.71,5,-.84,0,.57,1],[-59.62,13.88,4,-.71,0,.28],
    [-62.23,11.25,4,0,-.76,.46,1],[-64.4,14.18,4,0,-.91,.52],[-49.28,6.81,6,-.79,0,.44]
  ]);
  banks(1,[
    [-70.79,-13.85,5,.74,0,.45,1],[-67.87,-28.12,5,.78,0,.44],[-63.83,-14.93,6,.77,0,.51,1],
    [-60.84,-17.19,7,0,-.61,.34],[-60.84,-25.85,5,.78,0,.45,1],[-54.93,-21.67,7,0,-.74,.44],
    [-47.16,-15.55,8,.74,0,.43],[-39.58,-17.93,5,.8,0,.43,1],[-36.82,-24.72,4,0,-.99,.56,1],
    [-31.69,10.48,6,0,-.7,.45],[-30.67,3.93,6,0,-.67,.41,1],[-29.24,-6.35,6,0,-.79,.52],
    [-27.84,-10.92,6,.74,0,.44,1],[-26.05,5.26,6,.75,0,.49],[-23.04,12.09,5,.96,0,.48,1],
    [-21.22,21.35,5,.84,0,.53,1],[-18.94,13.47,5,0,.7,.41],[-14.06,17.36,6,0,-.74,.45,1],
    [-12.43,20.27,6,0,-.89,.53],[-9.89,13.25,3,.77,0,.46,1],[-3.68,14.14,7,0,-.72,.45],
    [-2.99,19.81,1,.83,0,.5,1],[.33,19.81,2,.83,0,.5,1],[2.63,16.62,7,.81,0,.47,1],
    [6.53,21.61,7,.78,0,.47],[9.4,17.64,8,.74,0,.46],[13.97,20.81,4,0,-.78,.44,1],
    [13.97,16.91,1,0,-.78,.44,1],[16.49,10.75,6,.83,0,.42,3],[17.94,21.4,8,0,-.58,.37,1],
    [21.84,19.61,7,0,-.64,.39,1],[23.83,11.59,11,.9,0,.53],[-2.37,6.2,6,0,-.73,.46,1],
    [.31,2.1,10,0,-.73,.47],[2.84,6.66,7,.82,0,.53],[4.08,2.62,8,0,-.7,.4,1],
    [6.47,2.7,5,0,-.73,.49],[7.21,-.63,4,.76,0,.48,1],[6.93,-7.92,8,0,.76,.42],
    [9.02,-1.96,7,0,-.76,.39],[5.11,-10.73,8,.76,0,.45,1],[11.64,5.59,5,.88,0,.53],
    [14.47,4.34,5,0,-.72,.48,1],[16.05,-.09,6,.77,0,.42],[17.76,-3.7,7,0,-.66,.41],
    [19.91,2.31,6,0,.68,.44,1],[24.14,5.24,7,.69,0,.46],[28.06,4.04,6,0,-.77,.43],
    [31.51,-1.73,7,0,-.86,.57,3],[35.81,-6.12,5,0,-.78,.47,1],[26.61,-10.33,6,.91,0,.53],
    [22.05,-13.31,8,0,-.75,.44,1],[30.82,-19.64,6,0,-.8,.51],[34.46,-18.1,6,.87,0,.47,1],
    [21.56,-22.05,5,0,-1,.55,3],[13.99,-20.47,5,0,-.87,.53],[15.19,-27.2,8,0,.7,.47,1],
    [8.35,-21.73,5,.83,0,.54],[3.84,-29.32,7,.75,0,.43,1],[-8.51,-21.25,6,0,-1.11,.65,1],
    [-7.24,-20.45,6,.86,0,.51],[-20.45,-26.2,5,0,.95,.61,1]
  ]);
  // Only the visible package outlines are known for these smaller ICs.
  for (const [s,locations] of [[-1,[[42.13,-12.09,1.98],[13.31,-19.34,3.36],[9.11,10.54,1.89],
    [-27.22,4.66,2.04],[-37.29,7.63,2.05],[-38.14,-13.41,3.12],[-43.11,-4.61,1.96],[-43.39,-32.06,1.83]]],
    [1,[[-61.94,-30.1,2.83],[-36.91,8.96,2.49],[-31.28,-11.23,2.14],[-17.57,7.56,1.81],
      [-16.81,-27.5,2.08],[-.99,7.65,2.25],[19.1,-14.17,2.2],[11.67,-16.51,2.47],[34.57,-30.08,3.85]]]]) {
    const layer=s>0?'front':'rear', z=s>0?front:back;
    for(const [x,y,w] of locations) {
      bar(layer,layer+' small ICs',ink,x,y,z+s*.47,w,w*.92,.84);
      for(let i=-2;i<=2;i++) for(const side of [-1,1])
        bar(layer,layer+' small IC leads',tin,x+side*(w*.5+.131),y+i*w*.17,z+s*.2,.26,.15,.3);
    }
  }
  // Parallel groups follow the turns visible at the BGA, memory, card and lower edge.
  for(const [s,routes] of [[-1,[
    [[14.12,14],[14.12,9.68],[12.55,8.11],[12.55,4.47]],
    [[4.77,14.41],[4.77,11.64],[2.65,9.52],[2.65,5.44],[1.3,4.09]],
    [[-3.86,14.29],[-3.86,12.82],[-5.64,11.04],[-5.64,6.06],[-3.58,4]],
    [[-7.31,3.47],[-7.31,-.06],[-10.82,-3.57],[-16.3,-3.57]],
    [[-2.59,-12.55],[-2.59,-15.65],[-5.96,-19.02],[-5.96,-23.38]],
    [[3.74,-13.01],[3.74,-16.42],[1.4,-18.76],[1.4,-21.85]],
    [[-7.27,-15.84],[-7.27,-23.64],[-4.51,-26.4],[1.49,-26.4]],
    [[34.48,11.65],[32.2,11.65],[30.51,9.96],[30.51,5.9],[29.31,4.7]],
    [[39.71,3.98],[39.71,2.33],[42.55,-.51],[42.55,-7.42]],
    [[21.61,-30.27],[21.61,-27.19],[18.82,-24.4],[18.82,-21.32]],
    [[-12.57,-25.44],[-12.57,-28.05],[-10.78,-29.84],[-5.85,-29.84]],
    [[-34.88,12],[-34.88,9.81],[-33.26,8.19],[-33.26,3.69]],
    [[-25.86,8.24],[-25.86,3.87],[-24.36,2.37],[-24.36,-1.15]],
    [[-42,-1.24],[-42,-8.62],[-39.43,-11.19],[-39.43,-16.39]],
    [[-43.05,-17.11],[-43.05,-20.31],[-46.17,-23.43],[-46.17,-26.32]],
    [[-35.48,-14.68],[-35.48,-19.56],[-33.68,-21.36],[-33.68,-24.05]]
  ]],[1,[
    [[-51.07,-27.34],[-51.07,-30.28],[-50.04,-31.31],[-41.64,-31.31]],
    [[-43.42,-18.29],[-43.42,-15.18],[-41.08,-12.84],[-41.08,-8.81]],
    [[-32.68,-15.6],[-32.68,-23.44],[-28.28,-27.84],[-20.41,-27.84]],
    [[-26.09,14.77],[-26.09,10.56],[-24.18,8.65],[-15.97,8.65]],
    [[-8.44,12.84],[-8.44,8.57],[-5.06,5.19],[-1.64,5.19]],
    [[8.18,10.6],[8.18,7.3],[9.94,5.54],[9.94,.13]],
    [[14.36,9.43],[14.36,6.2],[11.6,3.44],[11.6,-1.72]],
    [[23.42,7.46],[23.42,3.83],[21.21,1.62],[21.21,-3.47]],
    [[16.92,-3.47],[16.92,-11.7],[15.61,-13.01],[15.61,-18.32]],
    [[10.19,-23.23],[10.19,-20.31],[6.94,-17.06],[6.94,-12.83]],
    [[-5.17,-22.47],[-5.17,-18.42],[-2.02,-15.27],[-2.02,-9.19]],
    [[25.15,-26.32],[25.15,-19.68],[26.69,-18.14],[26.69,-15.4]],
    [[22.52,-16.48],[22.52,-23.32],[20.02,-25.82],[20.02,-30.64]]
  ]]]) for(const points of routes) bus(s,points,6,.247,1,0,.086);
  bus(-1,[[31,-19.43],[25.26,-19.43],[19.23,-13.4],[16.55,-13.4],[14.73,-11.58]],6,.32);
  bus(-1,[[13.31,-14.9],[8.64,-14.9],[7.26,-16.28],[4.91,-16.28],[2.82,-14.19]],5,.23);
  bus(-1,[[41.16,-21.3],[37.31,-21.3],[34.94,-18.93],[31.16,-18.93],[27.61,-15.38]],5,.29);
  bus(1,[[13.17,-26.51],[16.14,-26.51],[17.56,-25.09],[17.56,-22],[21,-18.56],[24.45,-18.56]],5,.26);
  bus(1,[[-61.48,-11.35],[-54.72,-11.35],[-52.07,-14],[-49.01,-14],[-46.16,-16.85]],5,.27);
  bus(1,[[-39.71,-26.47],[-36.39,-26.47],[-32.46,-30.4],[-26.11,-30.4],[-24.07,-28.36]],6,.21);
  for(const [s,runs] of [[-1,[[3.78,6.25,9,.83,0],[-8.27,-2.57,4,0,-1.11],[.34,-20.85,12,.85,0],
    [28.98,-15.38,9,0,-.71],[-23.96,-19.4,7,0,.84],[-39.66,3.88,6,.84,0],[-27.87,8.19,7,0,-.7]]],
    [1,[[-7.28,-.97,7,.72,0],[-7.48,-5.2,7,.77,0],[-8.34,-8.36,7,.94,0],[-7.61,-11.6,7,.81,0],
      [4.69,2.19,12,0,-.76],[9.25,4.62,5,0,-.77],[12.66,-9.38,7,0,.73],[14.36,-27.42,9,0,.8],
      [29.48,-28.1,7,0,.91],[22.07,-1.33,7,0,.82]]]]) {
    for(const [x,y,n,dx,dy] of runs) for(let i=0;i<n;i++)
      bar('pcb',(s>0?'Front':'Rear')+' exposed lands',nickel,x+i*dx,y+i*dy,(s>0?front:back)+s*.0455,
        dx ? .31 : .61,dx ? .56 : .31,.008);
  }
  for(const {layer,name,c,v,idx} of batches.values()) {
    const g = new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(v,3));
    g.setIndex(idx);
    g.computeVertexNormals();
    tag(mesh(g,0,0,0,c),layer,name,c);
  }
  cube.dispose();
  const added = solid.children.slice(first);
  parts.push(...added);
  return added;
}
