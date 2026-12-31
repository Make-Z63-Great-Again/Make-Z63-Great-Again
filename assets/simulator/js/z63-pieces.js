// The neutral meshes are in camera millimetres. All excursions below are display offsets.
function planZ63Pieces(T, entries, parts) {
  const V=T.Vector3, units=new Map(), bindings=new Map();
  const byName=new Map(parts.map((p,i)=>[p.name,i]));
  // An engraving shares its carrier, including on the three cuts of the original casting.
  const parent=new Map();
  for(const [i,p] of parts.entries()) for(const [child] of p.userData.fills||[]) parent.set(child,i);
  function fixed(host,...ids) { for(const i of ids) parent.set(i,host); }
  fixed(0,12,13,93,213,214,215,216,217,218,219,223,224,225,298,299,300,301,305,342,343,344,374,375);
  fixed(3,4,5,6);
  fixed(17,24); fixed(25,320,376,377,378); fixed(44,45); fixed(72,281,282,283,284,285,286,287,288);
  fixed(86,98,99,100); fixed(709,321);
  fixed(253,257); fixed(151,302,303); fixed(379,295,296,297);
  fixed(36,382); fixed(385,386); fixed(426,427);
  fixed(429,430,431); fixed(433,434,435); fixed(441,442,443,444,445); fixed(453,454,455,456,457);
  fixed(459,468); fixed(488,489); fixed(498,499); fixed(542,544); fixed(92,559);
  fixed(575,576,577); fixed(578,579,580);
  fixed(589,597,599,601,603); fixed(609,610,612);
  for(let i=260;i<=280;i++) fixed(72,i);
  // A machined seat is part of the wall. Never attach it to the removable screw.
  for(const [i,p] of parts.entries()) {
    const hole=p.userData.fastenerHole;
    if (!hole) continue;
    const host=hole.carrier==='Diopter'?byName.get('13H2W | Diopter knob'):
      hole.carrier==='Rear port shoulder'?0:
      hole.carrier==='Top tab'?byName.get('Top tab | '+hole.key+' tab'):byName.get(hole.carrier);
    if (host==null) throw Error('Missing seat carrier '+hole.carrier);
    if(i!==host) parent.set(i,host);
  }
  const board=entries.filter(e=>e.layer==='pcb').map(e=>e.source);
  const electrical=z63BoardPieces(board);
  const lookup = name => name.replace(/\s+/g,' ').trim();
  const rootName={body:'前机身',top:'顶盖',back:'后盖'};
  const lensName={102:'后镜筒',104:'开关镜筒',107:'固定镜筒环'};
  function physical(e) {
    const meta=e.source.userData.lensService;
    if(meta) return [meta.key,meta.label,/^p\d+$/.test(meta.key)?Number(meta.key.slice(1)):e.id];
    let i=e.id;
    while(parent.has(i)) i=parent.get(i);
    if(i===0) {
      const panel=e.panel||([258,259,298,299,300,301].includes(e.id)?'back':
        [49,247,12,13,213,214,215,216,217,218,219,223,224,225,305,342,343,344,374,375].includes(e.id)?'top':'body');
      return ['shell.'+panel,rootName[panel],i,panel];
    }
    const p=parts[i];
    return ['p'+i,lookup(p.name)||lensName[i]||p.userData.joint||'机身饰件',i];
  }
  const point=new V();
  function add(e,start,count,key,title,id,panel,preferred) {
    const geo=e.mesh.geometry, pos=geo.attributes.position, index=geo.index;
    let unit=units.get(key);
    if (!unit) {
      unit={key,title,id,panel,layer:e.layer,part:e.source,bounds:new T.Box3(),preferred,items:[]};
      units.set(key,unit);
    }
    const run={start,count,unit};
    e.mesh.userData.runs.push(run);
    unit.items.push({e,start,count});
    if(!preferred && (e.id===id || e.mesh.name===title)) {
      unit.layer=e.layer;
      unit.part=e.source;
    }
    // drawRange matters for the three panels and for the paint floors.
    for(let i=start,end=i+count;i<end;i++) {
      point.fromBufferAttribute(pos,index?index.getX(i):i).applyMatrix4(e.matrix);
      unit.bounds.expandByPoint(point);
    }
  }
  const all=(e,...meta)=>{
    const {attributes,index,drawRange}=e.mesh.geometry, start=drawRange.start;
    add(e,start,Math.min(drawRange.count,(index?.count??attributes.position.count)-start),...meta);
  };
  // ExtrudeGeometry emits cap/wall groups per profile. Packed bars use 36 indices per box.
  function split(e,n,token) {
    const g=e.mesh.geometry, profiles=g.groups;
    const length=g.index?.count??g.attributes.position.count;
    const count=profiles.length ? profiles.length/(2*n) : length/(36*n);
    if(!Number.isInteger(count)||count<1)throw Error('Bad subpart count '+e.mesh.name);
    for(let i=0;i<count;i++) {
      const start=profiles.length?profiles[2*n*i].start:i*36*n;
      const end=profiles.length?(profiles[2*n*(i+1)]?.start??length):start+36*n;
      add(e,start,end-start,token+'.'+i,e.mesh.name+' '+(i+1));
    }
  }
  const counters=new Map();
  for(const e of entries) {
    const m=e.source, name=m.name, section=e.layer;
    e.mesh.userData.runs=[];
    if (e.id!==undefined) { all(e,...physical(e)); continue; }
    if (section==='kit') {
      const grip=name.startsWith('BS-1');
      all(e,grip?'BS-1':name+Math.sign(m.position.x),grip?'BS-1 热靴盖':name);
      continue;
    }
    const rows=electrical.get(m);
    if (rows) {
      for(const r of rows) add(e,r.start,r.count,'board.'+r.key,name,undefined,undefined,r.delta);
      continue;
    }
    const index=counters.get(name)||0;
    counters.set(name,index+1);
    const token=section+'/'+name+'/'+index;
    if(/ (heads|drives)$/.test(name)) {
      split(e,name.endsWith('drives')&&m.geometry.index?2:1,token.replace(/ drives\//,' heads/'));
    } else if(/ \| (ferrites|plated ends)$/.test(name)) {
      split(e,name.endsWith('ends')?2:1,token.replace('plated ends/','ferrites/'));
    } else if(/(guide bushings|guide posts|blade pivots|19 locating collars|locating posts|switch diaphragms|dome buttons|exposure switch domes|shoe contact stems|display clips|readout packages|contact blades|moulded packages|twin pads|switch caps|clamp pads|ZIF bases|ZIF latches|decoupling)$/.test(name)) {
      split(e,1,token);
    } else {
      const bond=name.replace(/ (film|conductors)$/,'').replace(/ traces$/,'')
        .replace(/^(EVF 6A-17040FD2 \w+) stem /,'$1 ')
        .replace(/^13J7F \| contact fingers$/,'13J7F | display plug')
        .replace(/^13J7L \| (signal fan|plated vias|via centres|keypad test pads|button varnish|key matrix)$/,'13J7L | rear switch circuit')
        .replace(/^13J7L \| (pin one|controller leads)$/,'13J7L | controller')
        .replace(/^Top \| (OLED leads|driver mark)$/,'Top | shoulder controller')
        .replace(/^Top \| command film$/,'Top | command flex')
        .replace(/^13G27 \| (outer screw seats|locating bosses|boss collars)$/,'13G27 | monitor hinge fixing plate')
        .replace(/^127RF \| matching pads$/,'127RF | WMA antenna PCB')
        .replace(/^139RS \| plated fixing lands$/,'139RS | battery contact PCB');
      all(e,section+'/'+bond+'/'+index,bond);
    }
  }
  for (const u of units.values()) {
    u.center=u.bounds.getCenter(new V());
    u.size=u.bounds.getSize(new V());
    u.delta=new V();
  }

  // Two coaxial rows for the nested barrels. Leave space under the adhesive for four screws.
  const stack = (ids,z,air) => {
    const out=new Map();
    for (const i of ids) {
      const u=units.get(typeof i==='number'?'p'+i:i);
      out.set(u.key,z+u.size.z/2);
      z+=u.size.z+air+(i===109?10:0);
    }
    return out;
  };
  const casing=stack([102,103,'lens/thickness','lens/washer',104,105,'lens/zoomDrum',106,107,
    'lens/focusBase',108,348,583,584,109,'lens/adhesive',676,149],280,10);
  const cells=stack([662,'lens/corePlate',663,'lens/rearCore','lens/zoomBase','lens/zoomCam',
    664,665,581,582,673,674,675],272,13);
  const optic=stack([666,667,668,669,670,699,671,672],318,30);
  const mount=stack([605,606,101,585,586,594,589,645,633,642,643],143,8);
  const glassZ=i=>323+(698-i)*21.5+(i<=690?50:0)+Math.max(0,686-i)*6;
  const irisZ=(glassZ(690)+glassZ(691))*.5;
  function place(u) {
    const {id:i,panel,layer:s,part:m,delta:d,center:c}=u, {x,y,z}=c;
    const n=m.name, f=m.userData.fastener, joint=m.userData.joint;
    const at=(key,dx,dy,dz)=>{u.section=key;d.set(dx,dy,dz);};
    const dest=(key,a,b,h)=>at(key,a-x,b-y,h-z);
    const lens=m.userData.lensService;
    if(casing.has(u.key)) dest('barrel',0,130,casing.get(u.key));
    else if(cells.has(u.key)) dest('barrel',0,-140,cells.get(u.key));
    else if(lens && u.key.startsWith('lens/')) {
      const {step,axis}=lens;
      const steps={coverFix:262,mountSet:237,mountShim:278};
      if(steps[step]) dest('mount',x*1.87,y*1.87,steps[step]);
      else if(m.userData.circuit || step==='pcbFix') {
        const main=u.key.endsWith('pcb-ring'), tail=u.key.includes('lens-fpc-');
        const scale=main?1:tail?1.91:1.6;
        dest('lensBoard',x*scale,-146+y*scale,step==='pcbFix'?146:main?198:tail?226:lens.lock?155:169);
      } else if(step==='filterFix') dest('barrel',x*1.25,130+y*1.25,casing.get('p109')+14);
      else if(step==='unitFix') dest('barrel',x*1.4,-140+y*1.4,258);
      else if(step==='core') dest('barrel',x*1.5,-140+y*1.5,cells.get('p675')+13);
      else if(axis) {
        const r=step==='patch'?79:step==='rollerFix'?64:51;
        dest('barrel',axis[0]*r,130+axis[1]*r,casing.get('lens/zoomDrum')+(step==='sheets'?12:0));
      } else throw Error('Missing lens position '+u.key);
    } else if (s==='kit') {
      if(n.startsWith('BS-1')) dest('top',0,243,48);
      else at('top',Math.sign(x)*(n.startsWith('1K100')?63:87),155,50);
    } else if (s==='pcb') {
      const [a,b,h]=u.preferred||[.42*(x+14),.61*y,Math.sign(z+32)*14];
      at('board',a,b,-146+h);
    } else if(mount.has(u.key)) {
      dest('mount',0,0,mount.get(u.key));
    } else if(m.userData.lens) {
      if (i>=683&&i<=698) dest('glass',0,0,glassZ(i));
      else if (i>=700&&i<=708) {
        const a=Math.atan2(y,x);
        dest('glass',46*Math.cos(a),46*Math.sin(a),irisZ+.65*(i-704));
      } else if (optic.has(u.key)) dest('glass',0,-76,optic.get(u.key));
      else if (i>=633) dest('mount',x*1.72,y*1.83,({644:271,650:276})[i]|| (i>=651?294:i>=646?242:261));
      else {
        const sw=i===120||i===121;
        const scale=i===120||i===326?1.48:1.86;
        dest('barrel',x*scale,130+y*scale,casing.get(sw?'p102':'p104'));
      }
    } else if (i===101 || (i>=585&&i<=631&&!n.startsWith('Sensor'))) {
      dest('mount',x*1.67,1.75*y,i>=614&&i<625?205:i===625?184:i>=607?173:217);
    } else if (s==='finder'||s==='cup'||n.startsWith('EVF ')) {
      const type=m.userData.finderPart || (s==='cup'?'cup':'block');
      const lane=({cup:-374,block:-325,barrel:-269,optics:-227,return:-245,case:-196,
        panel:-131,cam:-201,camCase:-200,detent:-200,cover:-195,panelFlex:-131,eyeFlex:-276})[type]??-205;
      const side=({cam:-61,camCase:-92,detent:-65})[type]||0;
      dest('finder',x*1.95+side,137+(y-38)*2.4,lane+(z+38)*2);
    } else if(s==='shield'||s==='sink'||s==='flex') {
      const rear=s==='shield';
      const base=rear?-245:s==='sink'?-104:-138;
      const face=rear?-36:s==='sink'?-25:-32;
      at('board',x*.27,y*.43+(s==='flex'?-107:0),base+8*(z-face));
    } else if(s==='imager'||s==='ibis'||s==='shutter'||s==='frame'&&!n.startsWith('13J83')) {
      const lane=({ibis:-75,imager:-33,shutter:14,frame:49})[s];
      const focal=({ibis:-17,imager:-13,shutter:-10,frame:-15})[s];
      dest('image',x*1.58,y*1.75,lane+(z-focal)*4.5);
    } else if(s==='bodyDetail') {
      if (/^(13J87|13D4Y|13Y38|13S77|138R9|126ZG|127RF|13S7W|13J82)/.test(n))
        at('body',74,(y+1)*.69,-32+1.44*(z+19));
      else if (/13J7T|13Y47/.test(n)) at('image',x*.48,51,49);
      else at('base',x*.41,-151,58+z*.96);
    } else if(panel==='top'||s==='top'||s==='topFlex'||i===709||i===8||i===321) {
      if(panel==='top') at('top',0,123,83);
      else if(s==='topFlex') at('top',(x+15)*.75,67+(y-29)*.67,59+z);
      else at('top',(x+15)*.48,133+(y-28)*1.26,94+(z+16)*1.17);
    } else if(s==='bottom'||n.startsWith('13J83')||/^Battery|^EN-EL/.test(n)) {
      if(i===497) at('base',0,-86,119);
      else if(joint==='Battery pack') at('base',-44,-133,183);
      else at('base',(x+18)*.48,-123+(y+40)*.54,107+(z+10)*1.7);
    } else if(/^Card |^CFexpress|^SD /.test(n)||joint==='Card door'||(i>=423&&i<=493)) {
      at('cards',-80+(x+73)*2.38,-94+y*.53,-203+(z+31)*4.9);
    } else if(s==='backFlex') {
      at('rear',(x+16)*.54,y*.64,-278+6.4*(z+38));
    } else if (panel==='back'||s==='back') {
      if(panel==='back') at('rear',0,0,-338);
      else if(joint==='Monitor'||joint==='Monitor pivot'||/^(Monitor|Hinge |13J7F)/.test(n))
        at('rear',(x+5)*.13,y*.18,-400+(z+43)*6);
      else at('rear',(x+15)*.61,y*.7,-349+(z+42)*4.2);
    } else if (/^(Port |Flap |Mic cover|USB cover)/.test(n)||joint==='Mic cover'||joint==='USB cover') {
      at('body',100+(x-46)*3.2,y*.92,50+(z+20)*3);
    } else if(panel==='body') at('body',0,0,118);
    else at('body',(x+15)*.67,y*.76,130+z*.68);
    if(f?.pin&&f.role!=='cap'&&!u.preferred) d.addScaledVector(new V(...f.axis),28);
    if (u.section!=='board' || !u.preferred) {
      d.x+=.014*x;
      d.y+=.014*y;
      d.z+=.014*z;
    }
  }
  for(const u of units.values()) place(u);
  // Reserve the large assemblies first. Slide smaller pieces into the nearest free interval
  // along a local axis, using their true bounds, so coaxial and nested parts also separate.
  const placed=[];
  const priority=u=> u.preferred?1e9: u.section==='glass'||u.section==='barrel'||u.panel?1e8:u.size.lengthSq();
  for(const u of [...units.values()].sort((a,b)=>priority(b)-priority(a))) {
    const b=u.box=u.bounds.clone().translate(u.delta);
    const margin=u.preferred?.012:Math.min(1.7,.48+u.size.length()*.032);
    b.expandByScalar(margin);
    if(placed.some(o=>o.intersectsBox(b))) {
      let nearest=Infinity, move=0, axis;
      for(const a of ['z','y','x']) {
        const [j,k]=a==='z'?['x','y']:a==='y'?['z','x']:['y','z'];
        const intervals=[];
        for(const o of placed) {
          if(o.min[j]>b.max[j]||o.max[j]<b.min[j]||o.min[k]>b.max[k]||o.max[k]<b.min[k])continue;
          intervals.push([o.min[a]-b.max[a]-.01,o.max[a]-b.min[a]+.01]);
        }
        intervals.sort((p,q)=>p[0]-q[0]);
        let left=Infinity, right=-Infinity;
        for (const [lo,hi] of intervals) {
          if (lo>right) {
            if (right>=0) break;
            left=lo;
          }
          right=Math.max(right,hi);
        }
        const v=Math.abs(left)<right?left:right;
        if(Math.abs(v)<nearest) {nearest=Math.abs(v);axis=a;move=v;}
      }
      u.delta[axis]+=move;
      b.min[axis]+=move; b.max[axis]+=move;
    }
    placed.push(b);
  }
  for(const e of entries) {
    const rows=e.mesh.userData.runs.map(({start,count,unit})=>({start,count,key:unit.key,delta:unit.delta.toArray()}));
    const geo=e.mesh.geometry, start=geo.drawRange.start;
    let offset=start;
    for(const r of rows) {
      if(r.start!==offset || !r.count || r.count%3) throw Error('Invalid part range '+e.mesh.name);
      offset+=r.count;
    }
    if(offset!==Math.min(start+geo.drawRange.count,geo.index?.count??geo.attributes.position.count))
      throw Error('Missing part range '+e.mesh.name);
    const {key,delta}=rows[0];
    const binding=rows.length===1?{key,delta}:{key,delta,ranges:rows};
    if (e.panel) {
      if(!bindings.has(e.source)) bindings.set(e.source,{});
      bindings.get(e.source)[e.panel]=binding;
    } else bindings.set(e.source,binding);
  }
  return {units,bindings};
}
