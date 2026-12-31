// NIKKOR Z 24-120mm f/4 S, repair manual v3, printed pp. 8–24.
// The seating face is z=0 in this builder. Bore positions and hidden wall sections are estimated.
function installLensService(T,solid,parts,flangeZ) {
  const V=T.Vector3, axis=new V(0,1,0), deg=Math.PI/180, tau=2*Math.PI;
  const xy=(r,a)=>[r*Math.cos(a*deg),r*Math.sin(a*deg)];
  const radial=a=>[...xy(1,a),0];
  const front=[0,0,1], rear=[0,0,-1];
  const black=new T.MeshBasicMaterial({color:0x101319});
  function tag(m,step,key,label,options={}) {
    m.userData.lensService={step,key,label,...options};
    return m;
  }
  function add(m,step,key,label,joint='Lens',options) {
    m.position.z+=flangeZ;
    m.userData.lens=true;
    m.userData.joint=joint;
    solid.add(m);
    parts.push(m);
    return tag(m,step,key,label,options);
  }
  function component(name,geo,finish,...info) {
    const m=new T.Mesh(geo,black);
    m.name=name;
    m.userData.finish=finish;
    return add(m,...info);
  }
  function original(ids,step,label,key='p'+ids[0]) {
    for(const i of ids) {
      const m=parts[i];
      if(!m?.userData.lens) throw Error('Unexpected barrel part '+i);
      tag(m,step,key,label);
      for(const [fill] of m.userData.fills||[]) tag(parts[fill],step,key,label);
    }
  }
  function ringShape(r,R,holes=[]) {
    const shape=new T.Shape().absarc(0,0,R,0,tau);
    shape.holes.push(new T.Path().absarc(0,0,r,0,tau,true));
    for(const [x,y,bore] of holes) shape.holes.push(new T.Path().absarc(x,y,bore,0,tau,true));
    return shape;
  }
  function plate(r,R,lo,hi,holes) {
    return new T.ExtrudeGeometry(ringShape(r,R,holes),
      {depth:hi-lo,bevelEnabled:false,curveSegments:64}).translate(0,0,lo);
  }
  function turn(r,R,lo,hi,n=144) {
    const profile=[[r,lo],[R,lo],[R,hi],[r,hi],[r,lo]].map(v=>new T.Vector2(...v));
    return new T.LatheGeometry(profile,n).rotateX(Math.PI/2);
  }
  function sheet(r,R,lo,hi,a,size) {
    const s=new T.Shape().absarc(0,0,R,(a-size)*deg,(a+size)*deg)
      .absarc(0,0,r,(a+size)*deg,(a-size)*deg,true).closePath();
    return new T.ExtrudeGeometry(s,{depth:hi-lo,curveSegments:Math.max(18,Math.ceil(size/2)),bevelEnabled:false}).translate(0,0,lo);
  }
  // Sweep both walls through the same transverse coordinates to leave true circular radial bores.
  function drilled(r,R,lo,hi,z,angles,bore,from=0,to=360,slots=[]) {
    const xyz=[], quad=(a,b,c,d)=>xyz.push(...a,...b,...c,...a,...c,...d);
    const point=(radius,t,z)=>[radius*Math.cos(t),radius*Math.sin(t),z];
    let prev;
    function column(a,b,k,pair=false) {
      const row=[lo,z-k,z+k,hi];
      // Two access windows under each long 135SC strip. Preserve the web between them.
      if(slots.length) row.splice(1,2,...(pair?[57-1.46*k,57+1.46*k,72-k,72+k]:[z-k,z+k,72,72]));
      const inner=row.map(h=>point(r,a,h)), outer=row.map(h=>point(R,b,h));
      if(prev) {
        const [i,o]=prev;
        for(let n=0;n<row.length;n+=2) {
          quad(o[n],outer[n],outer[n+1],o[n+1]);
          quad(i[n+1],inner[n+1],inner[n],i[n]);
        }
        quad(i[0],inner[0],outer[0],o[0]);
        const end=row.length-1;
        quad(o[end],outer[end],inner[end],i[end]);
        for(let n=1;n<end;n+=2) if(row[n]!==row[n+1]||o[n][2]!==o[n+1][2]) {
          quad(o[n],outer[n],inner[n],i[n]);
          quad(i[n+1],inner[n+1],outer[n+1],o[n+1]);
        }
      } else if(to-from<360) {
        quad(inner[0],outer[0],outer[1],inner[1]);
        quad(inner[2],outer[2],outer[3],inner[3]);
      }
      prev=[inner,outer];
    }
    let t=from*deg;
    column(t,t,0);
    for(const a of [...angles,...slots].sort((a,b)=>a-b).concat(null)) {
      const edge=a==null?to*deg:a*deg-Math.asin(bore/r);
      const n=Math.max(1,Math.ceil((edge-t)/.036));
      for(let j=1;j<n;j++) {
        const p=t+(edge-t)*j/n;
        column(p,p,0);
      }
      if(a==null) {column(edge,edge,0);break;}
      for(let j=0;j<=24;j++) {
        const phi=Math.PI*j/24, x=-bore*Math.cos(phi);
        column(a*deg+Math.asin(x/r),a*deg+Math.asin(x/R),j&&j<24?bore*Math.sin(phi):0,slots.includes(a));
      }
      t=a*deg+Math.asin(bore/r);
    }
    if(to-from<360) {
      const [i,o]=prev;
      quad(i[3],o[3],o[2],i[2]);
      quad(i[1],o[1],o[0],i[0]);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.computeVertexNormals();
    return g;
  }
  function screw(step,code,n,at,dir,length,r=1.34,joint='Lens',id) {
    const key=id===undefined?'lens/'+step+'/'+n:'p'+id, label=code+' · '+n;
    const m=id===undefined?new T.Mesh(undefined,black):parts[id];
    m.geometry=z63ScrewGeometry(T,r,length);
    m.position.fromArray(at);
    m.quaternion.setFromUnitVectors(axis,new V(...dir));
    m.rotateY(.43+n*.71);
    const options={code,axis:dir,screw:true,length};
    if(id===undefined) {
      m.name=code+' | lens screw '+step+' '+n;
      m.userData.finish=step==='mountSet'||step==='pcbFix'?'alloy':'control';
      add(m,step,key,label,joint,options);
    } else {
      m.position.z+=flangeZ;
      tag(m,step,key,label,options);
    }
  }
  // Keep the original engraved front cone, the engraved scale and all moving controls.
  original([149,318,319],'hood','HB-102 遮光罩');
  original([676,331,332,333,334,335],'label','137SN 前铭牌');
  original([109,317,349,350,677,678,679,680,681,682],'filter','135KM 滤镜环');
  original([106],'zoomRubber','135MX 变焦胶圈');
  original([108],'focusRubber','135MW 对焦胶圈');
  original([645],'rearCover','135L0 后盖环');
  original([633,634,636,638,640,644,646,647,648,649],'mount','130ZR 卡口');
  original([642],'seal','127FD 密封圈');
  original([643],'name','13A3E 镜尾座');
  original([102,310,330,345],'name','13A3E 铭牌筒');
  original([120],'name','对焦模式开关座');
  original([121,327],'name','A/M 切换拨片');
  original([103,325],'control','137S5 控制环');
  original([650],'contact','128UJ 触点组件');
  for(let i=651;i<=661;i++) original([i],'contact','128UJ 触点 '+(i-650));
  original([104,311,312,346],'zoomUnit','13A3D 开关镜筒');
  original([105,313],'zoomUnit','13A3D 焦距刻度环');
  original([123],'zoomUnit','L-Fn 按钮');
  original([326],'zoomUnit','L-Fn 按钮座');
  original([107,314,315,347],'core','固定镜筒环');
  original([348,316],'core','前套环');
  original([581],'core','变焦中间套筒');
  original([582],'core','前组伸缩筒');
  original([583],'core','伸缩筒外密封环');
  original([584],'core','伸缩筒内密封环');
  for(let i=662;i<=675;i++) original([i],'core','镜组支承筒 '+(i-661));
  original([699],'core','光圈座');

  // Free the engraved nameplate from the barrel. Keep the 22 engraved floors unchanged.
  const face=parts[676].geometry, pos=face.attributes.position;
  for(let i=0;i<pos.count;i++) {
    const x=pos.getX(i), y=pos.getY(i), radius=Math.hypot(x,y);
    if(radius<36) continue;
    const scale=(radius<38?36.25:36.46)/radius;
    pos.setXY(i,x*scale,y*scale);
    if(pos.getZ(i)>113.9) pos.setZ(i,113.8);
  }
  face.computeVertexNormals();
  face.computeBoundingBox();
  face.computeBoundingSphere();
  const frontBolts=[40,140,230,320].map(a=>xy(34.36,a));
  const retainers=[55,65,175,185,295,305];
  const retainerBolts=retainers.map(a=>xy(31.85,a));
  const bores=r=>frontBolts.map(p=>[...p,r]);
  // A stepped filter flange sits under the label. The four counterbores clear the screw heads.
  const frontRing=(name,geo,finish,step,key,title)=>component(name,geo,finish,step,key,title,'Extension');
  frontRing('135KM | inner shoulder',turn(36.53,39.4,111,113.995),'retainer','filter','p109','135KM 滤镜环');
  // The key on the back of 137SN passes through the open notch of 135MZ (p. 24).
  const adhesive=ringShape(31.2,36.3), split=Math.asin(1/31.2);
  adhesive.holes[0]=new T.Path().absarc(0,0,31.2,-tau/4-split,-tau/4+split,true)
    .lineTo(1,-33.55).absarc(0,-33.55,1,0,-Math.PI,true).closePath();
  frontRing('135MZ | adhesive',new T.ExtrudeGeometry(adhesive,{depth:.07,bevelEnabled:false,curveSegments:64})
    .translate(0,0,110.92),'recess','tape','lens/adhesive','135MZ 双面胶');
  frontRing('137SN | locating boss',new T.CylinderGeometry(.67,.55,.9,32).rotateX(Math.PI/2)
    .translate(0,-33.48,110.55),'control','label','p676','137SN 前铭牌');

  // Leave the three pairs of unnumbered heads on the optical unit (p. 12).
  function lip(lo,hi,bore) {
    const rim=ringShape(30.1,37.39,[...bores(bore),[0,-33.48,.93],[33.58,0,.71]]);
    const inner=new T.Path();
    let from=0;
    for(const a of retainers) {
      const q=a*deg, half=Math.asin(1.66/30.1);
      inner.absarc(0,0,30.1,from,q-half).absarc(...xy(31.85,a),1.66,q-tau/4,q+tau/4);
      from=q+half;
    }
    rim.holes[0]=inner.absarc(0,0,30.1,from,tau).closePath();
    return new T.ExtrudeGeometry(rim,{depth:hi-lo,bevelEnabled:false,curveSegments:28}).translate(0,0,lo);
  }
  frontRing('135KM | filter lip',lip(109.75,110.36,.86),'control','filter','p109','135KM 滤镜环');
  frontRing('135KM | counterbores',lip(110.36,110.9,1.56),'recess','filter','p109','135KM 滤镜环');
  for(const [i,p] of frontBolts.entries())
    screw('filterFix','6A-17045FA',i+1,[...p,110.38],front,4.24,1.38,'Extension');
  // The filter index meets a recessed diamond on the front cell (p. 24).
  const seatHoles=[...bores(.83),...retainerBolts.map(p=>[...p,.82])];
  parts[675].geometry=plate(30,37.42,106,109.54,seatHoles);
  const seatFace=ringShape(30,37.42,seatHoles);
  seatFace.holes.push(new T.Path().moveTo(0,32.28).lineTo(-1.18,33.57)
    .lineTo(0,34.86).lineTo(1.18,33.57).closePath());
  frontRing('Core | filter register',new T.ExtrudeGeometry(seatFace,{depth:.18,bevelEnabled:false,curveSegments:64})
    .translate(0,0,109.54),'retainer','core','p675','镜组支承筒 14');
  for(const [i,p] of retainerBolts.entries()) {
    const head=frontRing('Core | retainer '+(i+1),z63ScrewGeometry(T,1.36,3.05),'alloy','core',
      'lens/retainer/'+i,'镜组固定螺钉 '+(i+1)+' · 保持原位');
    head.position.set(...p,flangeZ+109.71);
    head.rotation.set(Math.PI/2,.62*i,0);
  }
  // The rear cover clears the stationary contact block. Its four screws are radial.
  const rearAngles=[130,202,281,376], mountAngle=171;
  parts[645].geometry=drilled(20.85,23.62,-4.83,1.59,-2.12,rearAngles,1.01,126,414);
  // A narrow return closes the rim over the contact opening without obstructing the contact saddle.
  component('135L0 | contact return',sheet(20.77,20.846,-4.81,1.55,90,35.98),
    'control','rearCover','p645','135L0 后盖环');
  const outerAngles=[rearAngles[0],mountAngle,...rearAngles.slice(1)];
  component('130ZR | bayonet drum',drilled(23.75,25.885,-4.79,.01,-2.12,outerAngles,1.28,126,414),
    'alloy','mount','p633','130ZR 卡口');
  component('130ZR | terminal bridge',sheet(25.21,25.885,-4.79,.01,90,35.94),
    'alloy','mount','p633','130ZR 卡口');
  for(const [i,a] of rearAngles.entries())
    screw('coverFix',i?'G1-14030FC2':'1K010-858',i+1,[...xy(25.43,a),-2.12],radial(a),3.89,1.12);
  screw('mountSet','1K120-012',1,[...xy(25.43,mountAngle),-2.12],radial(mountAngle),1.63,1.12);
  const bolts=[25,102,202,292].map(a=>xy(30.22,a));
  const shimHoles=bolts.map(p=>[...p,1.13]);
  for(const [i,p] of bolts.entries()) {
    const id=635+2*i;
    // Reuse the stock screw IDs. An annular shoulder remains inside the socket when a screw leaves.
    const seat=parts[id-1];
    seat.position.set(...p,flangeZ);
    seat.quaternion.identity();
    seat.geometry=turn(.86,1.55,.59,1.48,36);
    screw('mountFix','131FB',i+1,[...p,.56],rear,8.94,1.34,'Lens',id);
  }
  parts[643].geometry=turn(32.61,34.61,1.82,2.68);
  component('Mount | adjustment shim',plate(28.57,32.33,1.74,1.89,shimHoles),
    'alloy','mountShim','lens/mountShim','卡口调整垫片');
  const barrel=(name,geo,step,key,title,finish='control')=>component(name,geo,finish,step,key,title);
  barrel('13A3E | inner wall',turn(32.68,34.69,2.69,20.88),'name','p102','13A3E 铭牌筒');
  for(const [i,p] of bolts.entries()) {
    const boss=barrel('13A3E | bolt guide '+(i+1),turn(.86,1.42,1.93,9.88,36),
      'name','p102','13A3E 铭牌筒','recess');
    boss.position.x=p[0];boss.position.y=p[1];
  }
  barrel('137S5 | control retainer',turn(32.49,34.57,21.14,27.67),'control','p103','137S5 控制环');
  barrel('135TB | washer',turn(32.52,34.54,27.73,27.88),'controlShims','lens/washer','135TB 垫圈','alloy');
  barrel('Control | adjustment shim',turn(32.52,34.54,27.91,28.09),'controlShims',
    'lens/thickness','控制环调整垫圈 · 规格依实物','mountGold');

  // Main PCB and flex tails, ring operation and zoom mechanism.
  const pcbHoles=buildLensCircuit(T,(m,step,key,label)=>{
    m.userData.circuit=true;
    const a=/^lens-(socket|latch|fpc)-/.test(key)?Number(key.split('-').at(-1)):undefined;
    if(step==='flex'&&a===34) step='name';
    add(m,step,'lens/pcb/'+key,label,'Lens',{angle:a,lock:m.name.endsWith(' lock')});
  });
  const tail=component('128UJ | contact ribbon',new T.BoxGeometry(8.1,.14,8.04).translate(0,24.75,-.83),
    'mountGold','contact','lens/pcb/lens-fpc-90','镜尾触点排线');
  tail.userData.circuit=true;
  for(const [i,p] of pcbHoles.entries()) {
    screw('pcbFix','H1-16035FA',i+1,[...p,5.49],rear,3.12,1.42);
    const post=barrel('Main PCB | standoff '+(i+1),turn(.86,1.52,6.79,9.93,36),
      'zoomUnit','lens/zoomBase','变焦环支承座','alloy');
    post.position.x=p[0]; post.position.y=p[1];
  }
  const anglesOnBase=[15,81,151,225,288], hub=anglesOnBase.map(a=>xy(26.8,a));
  const hubHoles=r=>hub.map(p=>[...p,r]);
  // Inward mounting ears leave the pass-throughs for the two stationary flex tails.
  function rim(z,depth,bore) {
    const rim=ringShape(30.2,32.22,hubHoles(bore));
    const opening=new T.Path();
    for(let i=0;i<360;i++) {
      let radius=30.2;
      if(anglesOnBase.some(a=>Math.abs(a-i)<=6)) radius=23.95;
      else if([61,232].some(a=>Math.abs(a-i)<=5)) radius=26.45;
      if(!i)opening.moveTo(...xy(radius,i));
      else opening.lineTo(...xy(radius,i));
    }
    rim.holes[0]=opening.closePath();
    return new T.ExtrudeGeometry(rim,{depth,bevelEnabled:false,curveSegments:64}).translate(0,0,z);
  }
  barrel('13A3D | seat',rim(9.96,.69,1.59),
    'zoomUnit','lens/zoomBase','13A3D 变焦环支承座');
  barrel('13A3D | base',rim(10.65,.70,.86),
    'zoomUnit','lens/zoomBase','13A3D 变焦环支承座');
  // The mounting face and register visible after 13A3D slides off (pp. 16–17).
  const seat=(name,geo,finish='control')=>barrel('Core | '+name,geo,'core','lens/corePlate','镜组止推板',finish);
  seat('thrust plate',plate(20.8,29.98,11.96,15.32,hubHoles(.85)));
  seat('inner register',turn(20.84,22.66,10.58,11.95),'barrel');
  seat('register step',turn(22.69,23.5,11.39,11.95),'dark');
  for(const [i,p] of hub.entries()) {
    const boss=seat('pilot '+(i+1),turn(.85,2.04,11.38,11.95,48),'barrel');
    boss.position.x=p[0]; boss.position.y=p[1];
  }
  for(const a of [162,301]) seat('ribbon land '+a,sheet(26.45,29.96,11.38,11.95,a,4.75));
  for(const a of [32,56,96,120,190,208,255,270,328,349])
    seat('stiffener '+a,sheet(23.63,29.45,11.46,11.95,a,2.24),'barrel');
  for(const [i,p] of hub.entries())
    screw('unitFix','6A-17045FA',i+1,[...p,10.62],rear,4.55,1.37);
  const shellProfile=[[27.57,15.35],[29.94,15.35],[29.94,17.25],[29.25,17.81],[29.25,21.17],
    [29.81,21.65],[29.81,26.28],[29.26,26.5],[29.26,27.12],[29.95,27.4],[29.95,50.97],[27.57,50.97],[27.57,15.35]];
  barrel('Core | rear drum',new T.LatheGeometry(shellProfile.map(p=>new T.Vector2(...p)),144).rotateX(Math.PI/2),
    'core','lens/rearCore','镜组后筒','barrel');
  for(const a of [10,67,98,172,236,279,327])
    barrel('Core | skirt rib '+a,sheet(29.26,29.87,17.81,21.17,a,1.9),'core','lens/rearCore','镜组后筒');
  const shoulder=(name,geo,finish='barrel')=>barrel('Core | '+name,geo,'core','p664','镜组支承筒 3',finish);
  shoulder('window surround',sheet(28.48,29.97,51.06,70.71,217,157));
  shoulder('window trim',sheet(28.48,29.95,67.16,70.71,37,22.98));
  for(const a of [18,27,36,45,54])
    shoulder('window rib '+a,sheet(28.49,29.54,51.22,67.13,a,.82),'control');
  shoulder('guide strip',sheet(28.51,29.33,63.84,66.43,22,2.81),'mountGold');
  shoulder('diamond index',new T.CylinderGeometry(1.28,1.4,.14,4)
    .translate(0,30.05,62.18),'ivory');
  for(const [i,a] of [20,99,156,237,304].entries())
    barrel('Core | guide rib '+(i+1),sheet(21,27.45,15.4,50.76,a,2.6),'core','lens/rearCore','镜组后筒','dark');
  barrel('13A3D | inner sleeve',turn(30.35,32.28,11.38,45.79),'zoomUnit','lens/zoomBase','13A3D 变焦环内筒');
  barrel('13A3D | thrust rim',turn(32.37,34.71,28.37,45.74),'zoomUnit','p104','13A3D 开关镜筒','recess');
  // The first roller sits under 24, next to the registration diamond (pp. 16, 18).
  const angles=[97,217,337], strips=[233,353], rollerZ=55.18;
  const zoomPiece=(name,geo,finish,step,key,label,options)=>component(name,geo,finish,step,key,label,'Zoom ring',options);
  zoomPiece('13A3D | zoom drum',drilled(34.46,36.91,46.02,78.83,rollerZ,angles,2.49,0,360,strips),
    'barrel','zoomUnit','lens/zoomDrum','13A3D 变焦筒');
  zoomPiece('13A3D | cam sleeve',drilled(30.5,33.84,46.02,78.63,rollerZ,angles,2.48),
    'dark','zoomUnit','lens/zoomCam','变焦凸轮套筒');
  for(const [i,a] of angles.entries()) {
    const v=radial(a), num=i+1;
    zoomPiece('130K4 | seal '+num,sheet(36.94,37.054,51.39,58.96,a,7.79),'recess',
      'patch','lens/patch/'+num,'130K4 贴片 '+num,{axis:v,code:'130K4'});
    screw('rollerFix','135NB',num,[...xy(36.38,a),rollerZ],v,5.99,1.61,'Zoom ring');
    const roller=zoomPiece('Zoom | roller '+num,turn(.87,2.19,-2.56,2.56,52),'ivory',
      'roller','lens/roller/'+num,'滚轮 '+num+' · 厚度依原位',{axis:v,code:'滚轮 '+num});
    roller.quaternion.setFromUnitVectors(new V(...front),new V(...v));
    roller.position.set(...xy(33.65,a),rollerZ+flangeZ);
  }
  for(const [i,a] of strips.entries())
    zoomPiece('135SC | sheet '+(i+1),sheet(36.94,37.054,51.44,78.08,a,6.85),'recess',
      'sheets','lens/sheet/'+i,'135SC 贴片 '+(i+1),{axis:radial(a),code:'135SC'});
  const land=(name,g,finish='control')=>zoomPiece('13A3D | '+name,g,finish,'zoomUnit','lens/zoomDrum','13A3D 变焦筒');
  // Shallow moulded lands and the corner next to the tape datum on the bare drum.
  for(const a of [37,83,254,302]) land('pad '+a,sheet(36.93,37.04,63.58,74.74,a,9.72));
  land('datum foot',sheet(36.93,37.04,59.08,59.62,91.24,2.84));
  land('datum upright',sheet(36.93,37.04,57.58,59.05,88.73,.36));
  land('datum diamond',new T.CylinderGeometry(1.39,1.48,.09,4)
    .translate(0,36.99,56.09).rotateZ(17.47*deg),'recess');
  barrel('Core | focus collar',turn(38.73,39.39,90.64,102.55),'core','lens/focusBase','手动对焦环座','barrel').userData.joint='Focus ring';
}
