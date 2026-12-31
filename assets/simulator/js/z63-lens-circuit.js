// V16-LC-01 · Z 24–120/4 S, repair manual pp. 15, 17–21. Rear view, mm.
// Board outline and connector positions estimated from the drawings. Packages,
// pins, copper and concealed folds are illustrative only, with no circuit data.
function buildLensCircuit(T, add) {
  const rad = Math.PI / 180;
  const xy = (a, r) => [r * Math.cos(a * rad), r * Math.sin(a * rad)];
  const holes = [61, 232].map(a => xy(a, 28.15));
  const mat = (color, metalness = .08, roughness = .52) =>
    new T.MeshStandardMaterial({color, metalness, roughness});
  const green = mat(0x126143), mask = mat(0x34805c), ivory = mat(0xe9d9a8),
    black = mat(0x24272b), latch = mat(0x574735), ceramic = mat(0xb48e60),
    tin = mat(0xbfc1b8, .64, .34), gold = mat(0xf2bc56, .56, .32),
    amber = mat(0xbd5c0d, .13, .36), copper = mat(0xe58b28, .32, .35);

  // Local x points out of the socket, y follows the rim. Each key moves as one.
  function part(key, label, angle, step = 'pcb') {
    return (name, geometry, material) => {
      geometry.computeBoundingBox();
      const mesh = new T.Mesh(geometry, material);
      geometry.boundingBox.getCenter(mesh.position);
      geometry.translate(-mesh.position.x, -mesh.position.y, -mesh.position.z);
      mesh.rotation.z = angle * rad;
      mesh.position.applyQuaternion(mesh.quaternion);
      mesh.name = 'Lens ' + key + ' ' + name;
      add(mesh, step, 'lens-' + key, label);
    };
  }
  const flat = (shapes, z, depth) => new T.ExtrudeGeometry(shapes,
    {depth, bevelEnabled:false, curveSegments:8}).translate(0, 0, z);
  const rect = (x,y,w,h) => new T.Shape().moveTo(x,y).lineTo(x+w,y)
    .lineTo(x+w,y+h).lineTo(x,y+h).closePath();
  const disk = (x,y,r) => new T.Shape().absarc(x,y,r,0,2*Math.PI);
  const row = (n, fn) => Array.from({length:n}, (_,i) => fn(i));
  const board = part('pcb-ring', '环形主板（示意）', 0);
  const outline = new T.Shape();
  // Recesses for the barrel bosses and the four mount screws on the 30.22 circle.
  for (const [start,end,r] of [[0,20,30.5],[20,30,28.35],[30,37,30.15],[37,40,28.6],
    [40,55,26.45],[55,97,30.8],[97,107,28.35],[107,118,30.1],[118,124,29.2],
    [124,149,26.6],[149,174,30.45],[174,197,30.05],[197,207,28.35],[207,226,26.6],
    [226,246,30.65],[246,287,30.2],[287,297,28.35],[297,311,30.35],[311,329,26.6],
    [329,360,30.5]]) {
    if (!start) outline.moveTo(r,0);
    else outline.lineTo(...xy(start,r));
    const n = Math.ceil((end-start)/2.5);
    for (let i=1; i<=n; i++) outline.lineTo(...xy((start+(end-start)*i/n)%360,r));
  }
  function bore(x,y,r,n) {
    // Circumscribe the nominal bore so polygon chords never clip a shaft.
    return new T.Path(row(n, i => {
      const [u,v] = xy(i*360/n,r/Math.cos(Math.PI/n));
      return new T.Vector2(x+u,y+v);
    }));
  }
  outline.holes.push(bore(0,0,21.55,128), ...holes.map(([x,y])=>bore(x,y,1,48)));
  board('substrate', flat(outline,6,.75), green);
  board('plated seats', flat(holes.map(([x,y]) => {
    const seat = disk(x,y,2.04);
    seat.holes.push(bore(x,y,1.71,32));
    return seat;
  }),5.976,.024), gold);
  board('test pads', flat([5,9,50,54,67,70,119,123,146,173,176,214,218,222,239,242,293,296,332,336]
    .map(a=>disk(...xy(a,22.46),.29)),5.975,.025), gold);
  const arcs = [];
  for (const [a,b] of [[-18,19],[62,78],[104,121],[150,194],[245,283],[335,340]]) {
    for (const r of [21.8,22.05]) arcs.push(new T.Shape()
      .absarc(0,0,r,a*rad,b*rad,false).absarc(0,0,r+.1,b*rad,a*rad,true).closePath());
  }
  board('mask relief', flat(arcs,5.986,.014), mask);

  // The manual omits the electronics. Keep the rear face sparse and unmarked.
  for (const [angle,r,w,h,n] of [[259,26.1,5.1,5.4,9],[280,25.9,3.15,4,6],
    [136,24.1,2.6,3.4,4],[320,24.15,2.65,3.25,4]]) {
    const ic = part('package-'+angle, '芯片（示意）', angle);
    ic('moulding', flat(rect(r-w/2,-h/2,w,h),5.12,.88), black);
    ic('leads', flat(row(n,i=>[-1,1].map(s=>rect(r+s*(w/2+.25)-.25,
      (i+.5)*h/n-h/2-.12,.5,.24))).flat(),5.73,.27), tin);
    ic('orientation mark', flat(disk(r-w/2+.46,-h/2+.46,.16),5.096,.024), ivory);
  }
  for (const [a,r,w,h,color] of [[16,25.3,1.95,6.35,ivory],[113,24.8,2.1,3.55,ivory],
    ...[1,4,69,73,119,123,145,172,176,211,215,239,243,247,270,274,289,293,333,337]
      .map((a,i)=>[a,24.15+i%2*.4,1.55,.83,i%3 ? ceramic : black])]) {
    const chip = part('smd-'+a, '贴片元件（示意）', a);
    chip('body', flat(rect(r-w/2,-h/2,w,h),5.47,.53), color);
    chip('terminations', flat([rect(r-w/2-.24,-h/2,.24,h),rect(r+w/2,-h/2,.24,h)],5.44,.56), tin);
  }

  // Loft closed strips through radial/axial stations. The same sections carry
  // the copper over the bend, including the side offsets and reduced tail widths.
  function strip(sections, width, low, high, lanes=1) {
    const vertices = [], faces = [], anchors = [];
    for (let k=0; k<lanes; k++) {
      const mid = width*((k+.5)/lanes-.5), half = lanes===1 ? width/2 : .075;
      for (const [i,[x,z,a,shift,scale,anchor=0]] of sections.entries()) {
        const j = vertices.length/3;
        anchors.push(anchor,anchor,anchor,anchor);
        for (const [y,d] of [[mid-half,low],[mid+half,low],[mid+half,high],[mid-half,high]])
          vertices.push(x-d*Math.sin(a*rad),shift+y*scale,z+d*Math.cos(a*rad));
        if (!i) faces.push(j,j+2,j+1, j,j+3,j+2);
        else for (let q=0; q<4; q++) {
          const u=j+q, v=j+(q+1)%4;
          faces.push(u-4,v-4,v, u-4,v,u);
        }
        if (i===sections.length-1) faces.push(j,j+1,j+2, j,j+2,j+3);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    g.setAttribute('anchor',new T.Float32BufferAttribute(anchors,1));
    g.setIndex(faces);
    const solid = g.toNonIndexed();
    solid.computeVertexNormals();
    return solid;
  }
  // Azimuth, socket mouth, tongue width, bend radius, tail radius, lateral offset,
  // width ratio, end height. The narrow name-ring lead is shown on pp. 15 and 21.
  for (const [a,m,w,b,r,dy,t,end,label] of [
    [188,27.15,7.25,.67,31.12,-.55,.78,9.95,'镜内宽排线'],
    [162,25.9,3.65,.48,31.42,.38,1,11.37,'镜内短排线'],
    [301,28.12,3.1,.56,31.14,.65,.84,11.37,'镜内窄排线'],
    [352,25.38,4.25,.82,31.32,-.95,.72,9.95,'镜内折排线'],
    [34,24.85,1.65,.44,30.5,-.35,.95,8.52,'铭牌环排线'],
    [90,28.15,8.1,.8,29.24,0,1,3.2,'镜尾触点排线']]) {
    const contact = a===90, count = Math.round(w/.53);
    const socket = part('socket-'+a, label+'座', a);
    const cable = part('fpc-'+a, label, a, contact ? 'contact' : 'flex');
    const left = -w/2-.51, span = w+1.02;
    socket('base', flat(rect(m-2.23,left,2.23,span),5.5,.5),ivory);
    socket('slot walls', flat([rect(m-2.23,left,.6,span),rect(m-1.63,left,1.63,.38),
      rect(m-1.63,w/2+.13,1.63,.38)],5.17,.33), ivory);
    socket('cap', flat(rect(m-2.23,left,1.65,span),4.91,.26),ivory);
    part('latch-'+a, label+'座锁扣', a)('lock', flat(rect(m-.58,left,.58,span),4.82,.35),latch);
    const fingers = (x,len) => row(count,i => rect(x,w*((i+.5)/count-.5)-.13,len,.26));
    socket('solder tails', flat(fingers(m-2.62,.39),5.81,.19),tin);
    socket('springs', flat(fingers(m-1.29,1.15),5.42,.08),gold);
    cable('fingers', flat(fingers(m-1.32,1.52),5.256,.024),gold);
    const path = [[m-1.4,5.35,0,0,1],[m+.2,5.35,0,0,1]];
    if (contact) {
      // Return over the lock before dropping toward the contact bridge at +Y.
      for (let i=0;i<=12;i++) {
        const u=i*15;
        path.push([r+b*Math.sin(u*rad),5.35-b+b*Math.cos(u*rad),-u,0,1]);
      }
      for (let i=0;i<=6;i++) {
        const u=i*15;
        path.push([25.2-.45*Math.sin(u*rad),3.3+.45*Math.cos(u*rad),-180+u,0,1,1]);
      }
      path.push([24.75,end,-90,0,1,1]);
    } else {
      path.push([m+.54,5.35,0,0,1]);
      for (let i=0;i<=6;i++) {
        const u=i*15;
        path.push([r-b+b*Math.sin(u*rad),5.35+b-b*Math.cos(u*rad),u,dy,t]);
      }
      // The tip can slide out of the socket while the other end stays on its support.
      const anchor = a===34 ? 32.54 : a===162||a===301 ? r-2.16 : r;
      path.push([r,7.16,90,dy,t]);
      if (a===162||a===301) path.push([anchor,9.87,90,dy*1.6,t,1]);
      path.push([anchor,end,90,dy*1.6,t,1]);
    }
    cable('polyimide',strip(path,w,-.07,.07),amber);
    cable('conductors',strip(path.slice(1),w,-.092,-.071,Math.min(count,6)),copper);
  }
  return holes;
}
