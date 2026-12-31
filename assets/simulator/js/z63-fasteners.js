// V16-F02. Printed pages. Rest coordinates in solid space (mm), +Z toward lens.
// [part number, x, y, z, outward axis, service layer, hole carrier, original screw, head radius]
const Z63_FASTENER_GROUPS = (() => {
  const D=[0,-1,0], L=[-1,0,0], R=[1,0,0], B=[0,0,-1];
  const plate=(id,x,z)=>[id,x,-42.24,z,D,'bottom','Base plate','Base screw'];
  const grip=(id,y,z,x,layer)=>[id,x,y,z,L,layer,layer==='top'?'Grip shoulder':'Card frame','Grip screw'];
  const eye=(id,x,y)=>[id,x,y,-50.72,B,'back','Eyepiece support'];
  return [
    [26,'diopterCap',['12G7R',-27.48,39.43,-38.66,L,'top','Diopter']],
    [27,'rearBase',
      ['12S2T',-77.82,-42.03,-34.59,D,'bottom','Grip base','Base screw'],
      ['134BG',-61.13,-40.29,-29.47,D,'bottom','Battery well',null,1.19],
      plate('134BG',-42.1,-31.94),plate('1382U',-7.72,-30.67),
      plate('1382U',7.72,-30.67),plate('134BG',41.1,-31.94)],
    [27,'diopter',['H1-17060FD2',-26.32,39.43,-38.66,L,'top','Diopter',null,1.45]],
    [28,'cardOpen',['134BG',-81.05,-14.7,-38.23,L,'back','Card bay rear jamb',null,1.04]],
    [28,'rearSide',grip('12H45',23.94,-13.83,-85.22,'back'),grip('12H45',-30.53,-13.83,-85.22,'back')],
    [28,'rearEye',eye('12S2T',-17.35,46.1),eye('12S2T',17.35,46.1),
      eye('134BG',-19.2,27.16),eye('134BG',19.2,27.16),
      ['13H19',50.97,29.3,-29.19,[1,.085,0],'back','Rear port shoulder','Port screw']],
    [31,'bottomFix',plate('12S07',-42.1,-10.14),plate('12U6M',-12.63,-10.3),
      plate('12U6M',12.63,-10.3),plate('12S07',41.1,-10.14),
      ['12H47',-55.98,-42.02,-3.4,D,'bottom','Grip base','Base screw'],
      ['12H47',-60.85,-40.29,14.53,D,'bottom','Battery well',null,1.1],
      ['12H47',-81.07,-40.29,-5.89,D,'bottom','Battery well',null,1.05]],
    [33,'topSide',grip('12H45',29.21,-8.72,-85.4,'top'),
      ['6A-17045FD2',-69.7,13.78,10.89,D,'body','Battery well floor'],
      ['12H45',51.52,19.72,-12.32,R,'body','Port audio bed',null,1.22]],
    [34,'topFix',['13J5H',9.7,41.6,-18.18,B,'top','Finder housing'],
      ['13J5H',-9.7,41.6,-18.18,B,'top','Finder housing'],
      ['138R9',-23.9,25.18,-34.5,B,'top','Finder housing'],
      ['138R9',-38.25,25.36,-32.85,B,'top','Top tab'],
      ['6A-17045FA',-56.12,26.67,-32.85,B,'top','Top tab']],
    [35,'ports',['12H45',51.52,4.85,-13.45,R,'body','Port audio bed',null,1.15],
      ['12H45',51.52,-16.16,-31.78,R,'body','Port terminal bed',null,1.15]],
  ];
})();

// One connected, closed screw. The cruciform is a recessed surface, not two floating bars.
function z63ScrewGeometry(T,r,length,h=.45) {
  const pos=[], index=[], n=48;
  const profile=[[0,-length],[.58,-length],[.72,.16-length],[.72,h-.41],
    [r-.12,h-.41],[r,h-.32],[r,h-.11],[r-.105,h],[0,h],[0,h-.21]];
  for(const [i,[radius,y]] of profile.entries()) for(let j=0;j<n;j++) {
    const t=j*2*Math.PI/n, c=Math.cos(t), s=Math.sin(t);
    const a=i<8?radius:r*Math.min(.64/Math.max(Math.abs(c),Math.abs(s)),.14/Math.min(Math.abs(c),Math.abs(s)));
    pos.push(a*c,y,a*s);
    const k=i*n+j,l=i*n+(j+1)%n;
    if(i>1) index.push(k-n,k,l-n);
    if(i>0) index.push(l-n,k,l);
    if(i===profile.length-1) index.push(profile.length*n,l,k);
  }
  // The drive is concave. A fan from an arm crosses the adjacent recess.
  pos.push(0,h-.21,0);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setIndex(index);
  const flat=g.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}
// Install once after fitLegends and after collecting parts, before material and joint setup.
function installZ63Fasteners(T, solid, parts) {
  const V=T.Vector3, up=new V(0,1,0), stock=parts.filter(m=>m.parent===solid&&!m.userData.lens);
  const wheel=solid.getObjectByName('Diopter'), legend=solid.getObjectByName('diopter marking');
  if (wheel.userData.fastener?.key==='diopterCap-1') return;
  const lathe=profile=>new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),48);
  const ink=new T.MeshBasicMaterial({color:0x070809}), steel=new T.MeshBasicMaterial({color:0x282a2c});
  function add(geometry,material) {
    const m=new T.Mesh(geometry,material);
    solid.add(m);
    parts.push(m);
    return m;
  }
  // Keep the entire original index buffer, including the engraved floor and fills range.
  // Turn the back of the old casting into the underside of the adhesive cap.
  function splitCap(meta) {
    const g=wheel.geometry, p=g.attributes.position;
    if(!g.index || !wheel.userData.fills?.length) throw Error('Expected engraved Diopter carrier');
    for(let i=0;i<p.count;i++) {
      const x=p.getX(i), y=p.getY(i), z=p.getZ(i), r=Math.hypot(x,z);
      if(y>3.09 && r<3.105) continue;
      const [radius,h]=r<2 ? [r,2.82+.01*(y+5.43)] :
        y<0 ? [2.98+(r-3.62)*.4,2.89+(r-3.62)*.24] :
        r>3.72 ? [3.08,2.98] : r>3.63 ? [3.09,3.01] :
        r>3.3 ? [3.09,3.04] : r>3.16 ? [3.09,3.07] : [3.09,3.095];
      const k=r?radius/r:1;
      p.setXYZ(i,x*k,h,z*k);
    }
    g.computeVertexNormals(); g.computeBoundingBox(); g.computeBoundingSphere();
    wheel.userData.fastener={...meta,pin:true};
    legend.userData.fastener={...meta,pin:false};
    const knob=add(lathe([[.85,-5.43],[1.54,-5.43],[1.77,-5.19],[1.77,-1.34],
      [3.55,-1.34],[3.61,-1.16],[3.61,2.94],[3.60,3.09],[3.57,3.16],
      [3.18,3.16],[3.14,3.12],[3.14,2.77],[1.88,2.77],[1.88,1.96],[.85,1.96],[.85,-5.43]]),steel);
    knob.position.copy(wheel.position); knob.quaternion.copy(wheel.quaternion);
    knob.name='13H2W | Diopter knob';
    knob.userData.joint='Diopter'; knob.userData.finish='control';
  }
  const locations=[];
  for(const [page,step,...rows] of Z63_FASTENER_GROUPS) for(const [i,row] of rows.entries()) {
    const [id,x,y,z,direction,layer,carrier,old,r=1.43]=row;
    const at=new V(x,y,z), normal=new V(...direction).normalize(), axis=normal.toArray();
    const key=step+'-'+(i+1), role=step==='diopterCap'?'cap':'screw';
    const meta={page,step,key,id,axis,layer,carrier,role,xyz:at.toArray(),nonReusable:id==='138R9',estimated:true};
    locations.push(meta);
    if(role==='cap') { splitCap(meta); continue; }
    const original=old && stock.find(m=>m.name===old && m.position.distanceTo(at)<.6);
    if(old && !original) throw Error('Missing '+old+' at '+key);
    const trim=old ? stock.filter(m=>!m.name && !m.userData.joint && m.position.distanceTo(at)<.7) : [];
    if(old && trim.length!==(old==='Port screw'?1:3)) throw Error('Unexpected screw trim at '+key);
    const plate=carrier==='Base plate', h=plate ? .18:step==='diopter' ? .61:carrier==='Battery well' ? .36:.45;
    // The 13J83 fasteners sit behind the 12U6M pair. Clip the hidden tips to the available depth.
    const length=step==='diopter'?6:id==='12U6M'?1.88:id==='6A-17045FD2'?4.5:id==='12S2T'?4.9:3.5;
    meta.cut={headRadius:r,shaftRadius:.72,headHeight:h,shaftLength:length,
      seatRadius:+(r+.30).toFixed(3),seatDepth:.44,drillRadius:.83,drillDepth:+(length+.08).toFixed(3),outside:1.2};
    const geometry=z63ScrewGeometry(T,r,length,h), head=original||add(geometry,steel);
    const place=m=>{
      m.position.copy(at);
      m.quaternion.setFromUnitVectors(up,normal);
      m.userData.serviceLayer=layer;
      if(step==='diopter') m.userData.joint='Diopter';
    };
    place(head);
    head.rotateY(.37+i*.65);
    head.geometry=geometry;
    head.name=id+' | screw '+key;
    head.userData.fastener={...meta,pin:true};
    head.userData.finish=step==='topFix'||step==='diopter'?'alloy':'control';
    const hole={...meta,role:'hole'};

    // The bore stays open. Reuse the old drive bars as annular surfaces to keep carrier indices.
    const lip=r+.25, floor=h-.48;
    const rim=[[r+.07,h-.29],[lip,h-.29],[lip,h-.15],[r+.19,h-.07],
      [r+.10,h-.07],[r+.07,h-.13],[r+.07,h-.29]];
    const inner=[[.80,floor-.08],[1.01,floor-.08],[1.01,floor],[.86,floor],[.80,floor-.05],[.80,floor-.08]];
    const wall=[[1.02,floor-.08],[lip,floor-.08],[lip,h-.296],[r+.07,h-.296],
      [r+.07,floor],[1.02,floor],[1.02,floor-.08]];
    const pieces=trim.length===3?[rim,wall,inner]:[[[.8,floor-.08],[lip,floor-.08],...rim.slice(2,6),
      [r+.07,floor],[.86,floor],[.8,floor-.05],[.8,floor-.08]]];
    function seat(m,suffix) {
      place(m);
      m.name=carrier+' | '+key+' '+suffix;
      m.userData.fastenerHole=hole;
      m.userData.finish=suffix==='rim'?'dark' : 'recess';
    }
    for(const [j,profile] of pieces.entries()) {
      const g=lathe(profile), m=trim[j]||add(g,ink);
      m.geometry=g;
      seat(m,['rim','seat','bore'][j]);
    }
    if(carrier==='Top tab') {
      const tab=new T.Shape();
      tab.moveTo(-1.9,-1.65).lineTo(1.9,-1.65).lineTo(1.9,31.87-y).lineTo(-1.9,31.87-y).closePath();
      tab.holes.push(new T.Path().absarc(0,0,.85,0,Math.PI*2));
      const web=new T.ExtrudeGeometry(tab,{depth:1.47,bevelEnabled:false,curveSegments:24});
      seat(add(web.rotateX(Math.PI/2).translate(0,-.14,0),ink),'tab');
    }
  }
  return locations;
}
