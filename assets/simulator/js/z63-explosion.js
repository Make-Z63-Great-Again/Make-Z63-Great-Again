// Explode the neutral service assembly without modifying any interactive meshes.
function createExplosion(T,root,groups,parts,rest,kit,makePoints) {
  const fraction={value:0};
  const entries=[], covered=new Set(), regions=new Map(), stage=new T.Group();
  const labels={all:'全机',lens:'整镜',body:'机身',top:'顶盖',rear:'后盖',base:'底部',cards:'卡仓',
    finder:'取景器',board:'主板',image:'成像',mount:'卡口',lensBoard:'镜头电路',barrel:'镜筒',glass:'光学'};
  stage.name='Exploded view';
  stage.visible=false;
  root.add(stage);
  function copy(m,id,layer) {
    const source=parts[id]||m, panel=source.userData.panels?layer:null;
    const mesh=new T.Mesh(m.geometry,m.userData.paint||m.material);
    if(source.userData.ior) {
      const original=source.userData.serviceGlass||mesh.material;
      mesh.material=new T.ShaderMaterial({vertexShader:original.vertexShader,fragmentShader:original.fragmentShader,
        defines:{...original.defines,EXPLODED_VIEW:1},uniforms:{...original.uniforms,separation:fraction},
        transparent:true,depthWrite:false,side:T.DoubleSide});
      mesh.renderOrder=m.renderOrder;
    }
    mesh.name=m.name;
    mesh.userData={paint:mesh.material,internal:m.userData.internal,inlay:m.userData.inlay};
    m.updateMatrix();
    const matrix=rest.get(source)||m.matrix.clone();
    matrix.decompose(mesh.position,mesh.quaternion,mesh.scale);
    mesh.updateMatrix();
    entries.push({mesh,source,id,layer,panel,matrix});
    if(id!==undefined) covered.add(id);
  }
  for(const g of groups.values()) for(const m of g.children)
    if(m.isMesh) copy(m,m.userData.source,g.userData.layer);
  for(const [i,m] of parts.entries()) if(!covered.has(i)) copy(m,i,m.userData.lens?'lens':'cards');
  for(const m of kit.children) copy(m,undefined,'kit');
  const {units,bindings}=planZ63Pieces(T,entries,parts);
  const shifts=[], position=new T.Vector3();
  for(const {mesh,matrix,layer} of entries) {
    const runs=mesh.userData.runs, section=runs[0].unit.section;
    // The two halves of the mount share a view but only one belongs to the lens.
    const lens=layer==='lens', key=lens&&section==='mount'?'lensMount':section;
    if(!regions.has(key)) {
      const region=new T.Group();
      region.name=section;
      region.userData.lens=lens;
      stage.add(region);
      regions.set(key,region);
    }
    const group=regions.get(key);
    group.add(mesh);
    if(runs.length===1) {
      const home=mesh.position.clone();
      shifts.push(t=>mesh.position.copy(home).addScaledVector(runs[0].unit.delta,t));
      continue;
    }
    // Packed components keep a single draw call. Translate in the mesh's own local frame.
    const geometry=mesh.geometry=mesh.geometry.clone();
    const attr=geometry.attributes.position, base=attr.array.slice(), travel=new Float32Array(base.length);
    const local=new T.Matrix3().setFromMatrix4(matrix).invert();
    const assigned=new Set(), prior=new T.Vector3();
    for(const {start,count,unit} of runs) {
      if(section!==unit.section) throw Error('Misplaced batch '+mesh.name);
      position.copy(unit.delta).applyMatrix3(local);
      for(let j=start;j<start+count;j++) {
        const i=geometry.index?geometry.index.getX(j):j;
        if(assigned.has(i)&&position.distanceTo(prior.fromArray(travel,i*3))>.0002)
          throw Error('Component shares a moved vertex '+mesh.name);
        assigned.add(i);
        position.toArray(travel,i*3);
      }
    }
    attr.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled=false;
    shifts.push(t=>{
      for(let j=0;j<base.length;j++) attr.array[j]=base[j]+travel[j]*t;
      attr.needsUpdate=true;
      geometry.boundingSphere=geometry.boundingBox=null;
    });
  }
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let selected='all', dots=false, raf=0, priorSpread, portrait=false, active=false;
  const visible=[], box=new T.Box3(), center=new T.Vector3(), extent=new T.Vector3();
  const rot=new T.Matrix4(), angle=new T.Euler(), roll=new T.Matrix4().makeRotationZ(-Math.PI/2);
  const header=document.querySelector('header');
  function move(t) {
    fraction.value=t;
    for(const update of shifts) update(t);
  }
  function points(on) {
    dots=on;
    const pending=[...regions.values()].filter(g=>g.visible&&dots&&!g.userData.samples);
    if(pending.length) {
      const t=fraction.value;
      move(0);
      for(const g of pending) {
        for(const m of g.children) m.updateMatrix();
        makePoints(g,fraction);
      }
      move(t);
    }
    for(const g of regions.values()) for(const m of g.children) {
      if(m.isMesh) m.material=dots?depth:m.userData.paint;
      else m.visible=dots;
    }
    resize();
  }
  function orient(obj) {
    if(portrait) obj.rotateOnWorldAxis(Z,-Math.PI/2);
  }
  const Z=new T.Vector3(0,0,1);
  function scale(w,h,api,pointScale) {
    const top=header.getBoundingClientRect().bottom, bottom=serviceControls.getBoundingClientRect().top;
    const height=Math.max(64,bottom-top-18), width=.94*w;
    portrait=height>1.1*w&&['all','lens','glass','barrel','mount'].includes(selected);
    rot.makeRotationFromEuler(angle.set(pitch,yaw,0));
    if(portrait) rot.premultiply(roll);
    box.makeEmpty();
    const b=new T.Box3(), delta=new T.Vector3();
    for(const u of visible) {
      b.copy(u.bounds).translate(delta.copy(u.delta).multiplyScalar(fraction.value)).applyMatrix4(rot);
      box.union(b);
    }
    box.getSize(extent);
    box.getCenter(center).applyMatrix4(rot.transpose());
    focusPoint=center.clone().add(root.position);
    const fit=Math.min(width/extent.x,height/extent.y)*(1-extent.z/(2*camera.position.z))*.977;
    api.offsetX=0;
    api.offset=(h-top-bottom)*.5/(fit*zoom);
    pointScale.value=Math.min(9,Math.max(1,fit*zoom*.53))*renderer.getPixelRatio();
    return fit;
  }
  function update(t) {
    move(t);
    serviceSpread.value=Math.round(100*t);
    serviceSpreadValue.textContent=serviceSpread.value+'%';
    resize();
  }
  let restoring=false;
  function stop() {
    cancelAnimationFrame(raf);
    raf=0;
    if(restoring&&explodeKit.getAttribute('aria-pressed')==='true') {
      explodeKit.textContent='一键复原';
      explodeKit.title='收起所有零件并返回原视图';
    }
    restoring=false;
  }
  function seek(t) { stop(); update(T.MathUtils.clamp(t,0,1)); }
  function animateTo(end) {
    stop();
    const start=fraction.value;
    const finish=()=>{stop();update(end);if(!end)leaveService();};
    if(start===end||reduced.matches) return finish();
    restoring=end===0;
    if(restoring) {
      explodeKit.textContent='一键爆炸';
      explodeKit.title='重新展开所有零件';
    }
    const duration=Math.max(350,Math.abs(start-end)*1450), begin=performance.now();
    function tick(now) {
      if(!active) return;
      const f=Math.min(1,Math.max(0,(now-begin)/duration));
      if(f===1) return finish();
      update(T.MathUtils.lerp(start,end,f*f*(3-2*f)));
      raf=requestAnimationFrame(tick);
    }
    raf=requestAnimationFrame(tick);
  }
  function show(name,part) {
    selected=name;
    visible.length=0;
    const included=(section,lens)=>name==='lens'?lens:name==='all'||section===name;
    for(const u of units.values()) if(included(u.section,u.layer==='lens')) visible.push(u);
    for(const g of regions.values()) g.visible=included(g.name,g.userData.lens);
    for(const b of blastNav.children) b.setAttribute('aria-pressed',b.dataset.region===name);
    serviceFlip.setAttribute('aria-pressed','false');
    serviceName.textContent=(name==='lens'?'Z 24–120mm f/4 S':labels[name])+' · '+visible.length+' 件';
    serviceText.textContent=part?part.title:name==='glass'?'16 片镜片与 9 枚光圈叶片 · 专利结构示意，非逐片维修流程':
      name==='lens'?'镜头侧卡口、镜筒与电路 · 光学结构为示意，点“'+openGuide.textContent+'”查看拆装顺序':
      name==='all'?'点选零件查看所属部位 · 拖动旋转，滚轮缩放':'点选零件查看名称 · 位移为展示距离';
    const [a,b]=({all:[1.24,.46],lens:[1.31,-.27],barrel:[1.455,1.105],glass:[1.25,.135],mount:[1.33,.24],
      lensBoard:[2.985,.22],board:[-2.82,.38],image:[-.95,.3],rear:[-2.7,.28],base:[-.61,-.85],top:[-.48,1.08],
      cards:[-1.11,.48],finder:[-2.1,.46],body:[.76,.29]})[name];
    view(a,b,0,0,0);
    points(dots);
  }
  for(const [key,label] of Object.entries(labels)) {
    const b=document.createElement('button');
    b.dataset.region=key;
    b.textContent=label;
    b.onclick=()=>show(key);
    blastNav.append(b);
  }
  function pick(ray) {
    const targets=[...regions.values()].filter(g=>g.visible).flatMap(g=>g.children.filter(m=>m.isMesh));
    const hit=ray.intersectObjects(targets,false)[0];
    if(!hit) return;
    const run=hit.object.userData.runs.find(r=>r.start<=hit.faceIndex*3&&r.start+r.count>hit.faceIndex*3);
    if(!run) return;
    if(selected==='all') show(run.unit.section,run.unit);
    else serviceText.textContent=run.unit.title;
  }
  function open(on) {
    active=true;
    priorSpread=serviceSpread.value;
    dots=on;
    document.body.classList.add('exploding');
    for(const g of groups.values()) g.visible=false;
    kit.visible=false;
    stage.visible=true;
    blastNav.hidden=serviceRange.hidden=false;
    serviceHome.textContent='全景';
    serviceFlip.textContent='翻面';
    move(reduced.matches?1:0);
    show('all');
    animateTo(1);
  }
  function close() {
    stop();
    active=stage.visible=false;
    blastNav.hidden=true;
    document.body.classList.remove('exploding');
    serviceHome.textContent='复位';
    serviceSpread.value=priorSpread;
    serviceSpreadValue.textContent=priorSpread+'%';
  }
  function restore() {
    if(selected!=='all'&&selected!=='lens') show('all');
    animateTo(restoring?1:0);
  }
  function home() { seek(1); show('all'); }
  function flip() { view(yaw+Math.PI,-pitch,0,0,0,zoom); }
  return {open,close,scale,orient,pick,home,restore,seek,flip,points,units,entries,bindings,stage,
    get amount(){return fraction.value;},get region(){return selected;}};
}
