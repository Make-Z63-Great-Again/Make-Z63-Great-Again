// Z6III service view. +Z points toward the mount. All source positions stay in millimetres.
function createServiceView(T, model, solid, parts) {
  const root = new T.Group(), rest = new Map(), groups = new Map();
  const skins = new Map();
  const board = ['pcb', 'rear', 'front', 'slots'];
  const imaging = ['imager', 'ibis', 'shutter', 'frame'];
  const layouts = {
    inside: ['机身分层', '拖动旋转，点选组件查看细节', -2.18, .19, null],
    board: ['主板', '机背侧可见 EXPEED 与 SD 卡座，镜头侧可见 CFexpress 卡座', Math.PI, 0, board],
    thermal: ['散热组件', '13J80 后散热板 · 主板 · 13J86 内散热板', -2.35, .29, [...board, 'shield', 'sink']],
    imager: ['成像组件', '快门 · FX 感光面 · 防抖支承，内部机构为估形', -.98, .31, imaging],
    finder: ['电子取景器', '13T20 · 目镜筒、屈光调节凸轮与显示面板', 1.994, .42, ['finder']],
    top: ['顶盖内侧', '13S9K · 快门台、肩屏、热靴与模式拨盘排线', -.12, -1.43, ['top', 'topFlex']],
    back: ['后盖内侧', '142SG · 13J7L 后盖排线与 13G27 铰链固定片', .09, .08, ['back', 'backFlex']],
    body: ['机身内腔', '卡口、承力框、电池触点与天线组件', -2.82, .26, ['body', 'bodyDetail', 'frame', 'bottom']],
  };
  // Offsets are for display, never manufacturing dimensions or repair travel.
  const travel = {
    body: [0, 0, 180], bodyDetail: [0, 0, 180], bottom: [0, -37, 180], top: [0, 48, 174], topFlex: [0, 48, 174],
    frame: [0, 0, 96], shutter: [0, 0, 96], imager: [0, 0, 96], ibis: [0, 0, 96],
    sink: [0, 0, 39], pcb: [0, 0, -32], flex: [0, 0, -32],
    finder: [0, 36, -32], shield: [0, 0, -111], back: [0, 0, -197], backFlex: [0, 0, -197],
    cup: [0, 0, -232],
  };
  const finderTravel = {
    block:[0,0,-50], barrel:[0,0,-30], optics:[0,0,-30], return:[0,0,-30], case:[0,0,0],
    panel:[0,0,22], cam:[-27,0,0], camCase:[-39,0,9], detent:[-27,0,0], cover:[0,-18,0],
    panelFlex:[0,-33,0], eyeFlex:[0,21,0],
  };
  root.position.copy(solid.position);
  root.visible = false;
  model.add(root);
  for (const m of parts) {
    m.updateMatrix();
    rest.set(m, m.matrix.clone());
    // Preserve the 24 mm f/4 ray path with the resting mesh, even after operating the live lens.
    if (m.userData.ior && m.material.uniforms.path) {
      const glass=m.userData.serviceGlass=m.material.clone();
      const {path,lit,studioLight}=m.material.uniforms;
      // ShaderMaterial.clone copies the array, but the live zoom mutates its Vector4 entries.
      glass.uniforms.path.value=path.value.map(surface=>surface.clone());
      Object.assign(glass.uniforms,{lit,studioLight});
    }
    // The simulator bends these vertices in place. Keep neutral geometry for the repair view.
    if (portCovers.some(([name]) => name === m.userData.joint)) skins.set(m,m.geometry.clone());
  }
  const controls = document.getElementById('serviceControls');
  const buttons = [...controls.querySelectorAll('[data-layer]')];
  let kit, selected = 'inside', dotsOn = false, home, pose, fit = 1, dragStart;
  function exterior(m) {
    const {joint, eyepiece} = m.userData, name = m.name;
    if (name.startsWith('Sensor ')) return 'imager';
    if (name === 'Eyepiece support') return 'back';
    if (name === 'Rubber eyecup' || name === 'Eyepiece lower lip') return 'cup';
    if (eyepiece || name.startsWith('Eye sensor ')) return 'finder';
    if (m.userData.serviceLayer) return m.userData.serviceLayer;
    if (/^(CFexpress|SD)( |$)/.test(joint || name)) return null;
    if (/^(Battery door|Battery latch|Battery hinge|Grip base|Tripod socket|Socket floor|Locating recess|Base )/.test(joint || name)) return 'bottom';
    if (/^(Monitor mode|Illuminator|Diopter|Power |Shutter |Exposure compensation|ISO|Record|Mode |Main command|Front command|Right strap|Left strap|Grip shoulder|Finder housing|Accessory shoe|Strap |Dial shelf|focal plane|Control panel|Speaker grille|Z 6III marking)/.test(joint || name) ||
        (!joint && name === 'Nikon marking')) return 'top';
    if (/^(Card door|Card access|Card hinge pin|Monitor|Rear |Hinge |Lower thumb|Joystick |Release |Delete|Display|Sub-selector|AF-ON|Quick menu|Multi-selector|Zoom |Menu|Playback|Photo movie|OK|Camera rating|photo marking|movie marking|\? marking)/.test(joint || name)) return 'back';
    // Unnamed trim, screw slots and the ridges around the glass follow the panel they touch.
    if (!name && !joint) {
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      const b = m.geometry.boundingBox.clone().applyMatrix4(rest.get(m));
      if (b.max.y < -41) return 'bottom';
      if (b.max.z < -50) return 'cup';
      if (b.max.z < -38) return 'back';
      if (b.min.y > 25.6) return 'top';
    }
    return 'body';
  }
  function add(m,key) {
    if (!key) return;
    const layer=key;
    if (!travel[key]) throw Error('Unmapped Z6III assembly ' + key);
    if (key === 'finder') key = 'finder.' + m.userData.finderPart;
    if (!groups.has(key)) {
      const g = new T.Group();
      g.name = key;
      g.userData.layer = layer;
      g.userData.box = new T.Box3();
      root.add(g);
      groups.set(key,g);
    }
    const g = groups.get(key);
    m.updateMatrix();
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    g.userData.box.union(m.geometry.boundingBox.clone().applyMatrix4(m.matrix));
    g.add(m);
    m.castShadow = m.receiveShadow = !m.material.transparent && !m.userData.inlay;
    m.userData.layer = layer;
    m.userData.paint = m.material;
  }
  function build() {
    if (groups.size) return;
    const all = parts.slice(), args = {T, parts: all, solid, mesh, block, roundedPath, flangeZ};
    const inside = [...buildZ63Internals(args), ...buildFinderCore(args), ...buildCoverCircuits(args), ...buildBodyDetails(args)];
    for (const mat of new Set(inside.map(m=>m.material))) studio.component(mat);
    for (const m of inside) {
      const tag = m.userData.internal;
      if (m.userData.screw && !m.userData.fastener) {
        const step=({shield:'shieldFix',pcb:'boardFix',sink:'sinkFix'})[tag];
        m.userData.fastener={step,id:m.userData.screw,axis:[0,0,-1],pin:true};
      }
      add(m, ['rear','front','slots'].includes(tag) ? 'pcb' : tag);
    }
    for (const [i,m] of parts.entries()) {
      if (m.userData.lens) continue;
      const surfaces = m.userData.panels || [[exterior(m)]];
      for (const [key, start, count] of surfaces) {
        if (!key) continue;
        let geo = skins.get(m) || m.geometry;
        if (count) {
          geo = new T.BufferGeometry();
          for (const [attr, data] of Object.entries(m.geometry.attributes)) geo.setAttribute(attr,data);
          geo.setIndex(m.geometry.index);
          geo.setDrawRange(start,count);
          const indices=geo.index.array.subarray(start,start+count), pos=geo.attributes.position, v=new T.Vector3();
          geo.boundingBox=new T.Box3();
          for(const j of indices) geo.boundingBox.expandByPoint(v.fromBufferAttribute(pos,j));
        }
        const material = studio.materials[m.userData.finish] || m.userData.ink;
        const copy = new T.Mesh(geo,material);
        copy.name = m.name || key;
        copy.userData.inlay = m.userData.inlay;
        copy.userData.source = i;
        copy.userData.joint = m.userData.joint;
        copy.userData.fastener = m.userData.fastener;
        copy.userData.fastenerHole = m.userData.fastenerHole;
        if (key === 'finder') copy.userData.finderPart = 'block';
        rest.get(m).decompose(copy.position,copy.quaternion,copy.scale);
        add(copy,key);
      }
    }
  }
  // Sample the same indexed triangles as the physical assembly, including small components and ink floors.
  const pointScale = {value:1};
  const particle = new T.ShaderMaterial({
    uniforms:{diameter:pointScale}, transparent:true, depthWrite:false,
    vertexShader:`
      attribute vec3 pigment;
      uniform float diameter;
      varying vec4 tint;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.);
        vec3 n = normalize(normalMatrix * normal);
        float f = abs(dot(n, normalize(-p.xyz)));
        float edge = pow(1. - clamp(f,0.,1.), 2.);
        float key = max(0., dot(n,normalize(vec3(-.5,.7,.55))));
        tint = vec4(mix(pigment,vec3(.88,.95,1.),.21 + .31 * edge),.6 + .31*key + .08*edge);
        p.z += .19;
        gl_Position = projectionMatrix * p;
        gl_PointSize = diameter * (1. + .42 * edge);
      }`,
    fragmentShader:`
      varying vec4 tint;
      void main() {
        float r = length(gl_PointCoord - vec2(.5));
        gl_FragColor = vec4(tint.rgb,tint.a * (1.-smoothstep(.19,.5,r)));
      }`,
  });
  function makePoints(g, fraction) {
    const shifts = fraction ? [] : null;
    const xyz=[], norm=[], color=[], a=new T.Vector3(), b=a.clone(), c=a.clone(), n=a.clone(), p=a.clone();
    let seed=1963, carry=.5;
    const random=()=> (seed=seed*16807%2147483647)/2147483647;
    for (const m of g.children) {
      const {attributes,index,drawRange} = m.geometry;
      const runs=m.userData.runs;
      let run=0;
      const v=attributes.position, end=Math.min(drawRange.start+drawRange.count,index?.count ?? v.count);
      const read=(i,out)=>out.fromBufferAttribute(v,index ? index.getX(i) : i).applyMatrix4(m.matrix);
      const col=(m.userData.paint.color || new T.Color(0xaabbcc)).clone().convertLinearToSRGB();
      const density=m.userData.inlay ? 24 : m.userData.internal ? 6.8 : 2.8;
      for(let i=drawRange.start;i<end;i+=3) {
        if (shifts) while (runs[run+1]?.start<=i) run++;
        read(i,a);read(i+1,b).sub(a);read(i+2,c).sub(a);
        const area=n.crossVectors(b,c).length()*.5;
        if (!area) continue;
        carry+=density*area;
        n.normalize();
        while (carry>=1) {
          const u=Math.sqrt(random()), k=random();
          p.copy(a).addScaledVector(b,u*(1-k)).addScaledVector(c,u*k);
          xyz.push(p.x,p.y,p.z);
          if (shifts) {
            const d=runs[run].unit.delta;
            shifts.push(d.x,d.y,d.z);
          }
          norm.push(Math.round(n.x*127),Math.round(n.y*127),Math.round(n.z*127));
          color.push(Math.round(col.r*255),Math.round(col.g*255),Math.round(col.b*255));
          carry--;
        }
      }
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geometry.setAttribute('normal',new T.Int8BufferAttribute(norm,3,true));
    geometry.setAttribute('pigment',new T.Uint8BufferAttribute(color,3,true));
    let material=particle;
    if (shifts) {
      geometry.setAttribute('travel',new T.Float32BufferAttribute(shifts,3));
      material=particle.clone();
      material.uniforms={diameter:pointScale, separation:fraction};
      material.vertexShader='attribute vec3 travel; uniform float separation;\n'+
        particle.vertexShader.replace('vec4(position, 1.)','vec4(position + travel * separation, 1.)');
    }
    g.userData.samples = new T.Points(geometry,material);
    if (shifts) g.userData.samples.frustumCulled=false;
    g.userData.samples.renderOrder=2;
    g.add(g.userData.samples);
  }
  function spread(key,g) {
    if (selected === 'finder') return finderTravel[g.children[0].userData.finderPart];
    if (selected === 'inside') return travel[key];
    if (selected === 'thermal') return [0,0,key === 'sink' ? 73 : key === 'shield' ? -73 : 0];
    if (selected === 'imager') return [0,0,({frame:-34, ibis:-14, imager:3, shutter:38})[key]];
    return [0,0,0];
  }
  const portrait = matchMedia('(max-aspect-ratio: 4/5)');
  function layoutInfo() {
    const layout = layouts[selected];
    if (!portrait.matches || selected !== 'inside') return layout;
    return [layout[0],layout[1],-2.94,.91,null];
  }
  portrait.addEventListener('change', () => {
    if (root.visible && selected === 'inside') select(selected);
  });
  function layout() {
    const [, ,a,b,keys] = layoutInfo();
    const rot = new T.Matrix4().makeRotationFromEuler(new T.Euler(b,a,0));
    const bounds = new T.Box3();
    for (const g of groups.values()) {
      const key = g.userData.layer;
      g.visible = !keys || keys.includes(key);
      if (!g.visible) continue;
      g.position.fromArray(spread(key,g)).multiplyScalar(+serviceSpread.value/100);
      const transform = new T.Matrix4(), box = new T.Box3();
      for (const m of g.children) if (m.isMesh) {
        transform.makeTranslation(...g.position.toArray()).multiply(m.matrix).premultiply(rot);
        bounds.union(box.copy(m.geometry.boundingBox).applyMatrix4(transform));
      }
      if (dotsOn && !g.userData.samples) makePoints(g);
      for (const m of g.children) {
        if (m.isPoints) m.visible = dotsOn;
        else m.material = dotsOn ? depth : m.userData.paint;
      }
    }
    const center = bounds.getCenter(new T.Vector3()).applyMatrix4(rot.transpose());
    pose = {center, size:bounds.getSize(new T.Vector3())};
    focusPoint = center.clone().add(root.position);
    serviceSpreadValue.textContent = serviceSpread.value + '%';
  }
  function scale(w,h) {
    if (selected === 'guide') return api.guide.scale(w,h,api);
    if (selected === 'explode') return api.explosion.scale(w,h,api,pointScale);
    api.offsetX = 0;
    const top = document.querySelector('header').getBoundingClientRect().bottom;
    const bottom = controls.getBoundingClientRect().top;
    const {size} = pose;
    fit = Math.min((w * .94) / size.x, Math.max(h * .32, bottom - top - 24) / size.y);
    fit *= 1 - Math.min(.10,size.z / 3500);
    api.offset = .5 * (h - top - bottom) / (fit * zoom);
    if (dotsOn) pointScale.value = Math.min(10,Math.max(1,fit * zoom * .45)) * renderer.getPixelRatio();
    return fit;
  }
  function select(key) {
    if (selected === 'guide') api.guide.close();
    if (selected === 'explode') api.explosion.close();
    selected = key;
    document.body.classList.toggle('service-dots',dotsOn && key !== 'guide');
    if (selected === 'guide') {
      api.guide ??= createDisassembly(T,root,groups,kit ??= createServiceKit(T,root),parts,rest);
      return api.guide.open();
    }
    if (selected === 'explode') {
      api.explosion ??= createExplosion(T,root,groups,parts,rest,kit ??= createServiceKit(T,root),makePoints);
      return api.explosion.open(dotsOn);
    }
    const [name,detail,a,b] = layoutInfo();
    serviceName.textContent = name;
    serviceText.textContent = detail;
    serviceRange.hidden = !['inside','thermal','imager','finder'].includes(key);
    serviceFlip.textContent = key === 'board' ? '翻到镜头侧' : '翻面';
    serviceFlip.setAttribute('aria-pressed','false');
    for (const button of buttons) button.setAttribute('aria-pressed',button.dataset.layer === key);
    layout();
    view(a,b,...pose.center.toArray());
  }
  function open(key) {
    if (!root.visible) {
      home = { yaw,pitch,zoom,focusPoint,phase,playing };
      build();
      root.visible = true;
      serviceInfo.hidden = false;
      document.body.classList.add('servicing');
      document.body.classList.toggle('service-dots',dotsOn);
      controls.hidden = false;
    }
    select(key || 'inside');
  }
  function close() {
    if (!root.visible) return;
    if (selected === 'guide') { api.guide.close(); selected = 'inside'; }
    if (selected === 'explode') { api.explosion.close(); selected = 'inside'; }
    root.visible = false;
    document.body.classList.remove('servicing','service-dots');
    controls.hidden = true;
    serviceInfo.hidden = true;
    ({yaw,pitch,zoom,focusPoint,phase}=home);
    play(home.playing);
  }
  for (const button of buttons) button.onclick = () => select(button.dataset.layer);
  serviceSpread.oninput = () => {
    if (selected==='explode') return api.explosion.seek(+serviceSpread.value/100);
    layout(); resize();
  };
  serviceFlip.onclick = () => {
    const flipped = serviceFlip.getAttribute('aria-pressed') !== 'true';
    serviceFlip.setAttribute('aria-pressed',flipped);
    if (selected === 'explode') return api.explosion.flip();
    if (selected === 'board') serviceFlip.textContent = flipped ? '翻到机背侧' : '翻到镜头侧';
    const [, ,a,b] = layoutInfo();
    view(a+(flipped ? Math.PI : 0), flipped ? -b : b, ...pose.center.toArray(),zoom);
  };
  serviceDots.onclick = () => {
    dotsOn = !dotsOn;
    serviceDots.setAttribute('aria-pressed',dotsOn);
    serviceDots.textContent = dotsOn ? '实体' : '点云';
    document.body.classList.toggle('service-dots',dotsOn);
    if (selected === 'explode') return api.explosion.points(dotsOn);
    layout();resize();
  };
  serviceHome.onclick = () => {
    if (selected === 'explode') return api.explosion.home();
    serviceSpread.value=100; select('inside');
  };
  serviceExit.onclick = leaveService;
  for(const button of controls.querySelectorAll('[data-factor]')) {
    button.onclick = () => { zoom = T.MathUtils.clamp(zoom*Number(button.dataset.factor),.5,5);resize(); };
  }
  const ray = new T.Raycaster(), ndc = new T.Vector2();
  canvas.addEventListener('pointerdown', e => {
    if(root.visible && e.isPrimary && e.button===0) dragStart = [e.clientX,e.clientY];
  });
  canvas.addEventListener('pointerup', e => {
    if(!root.visible || !dragStart || !e.isPrimary) return;
    const [x,y] = dragStart; dragStart = null;
    if(Math.hypot(e.clientX-x,e.clientY-y)>3 || !['inside','explode'].includes(selected)) return;
    ray.setFromCamera(ndc.set(2*x/innerWidth-1,1-2*y/innerHeight),camera);
    if(selected==='explode') return api.explosion.pick(ray);
    const targets = root.children.filter(g => g.visible).flatMap(g => g.children.filter(m => m.isMesh && m.visible));
    const hit = ray.intersectObjects(targets,false)[0];
    if (hit) {
      const k = hit.object.userData.layer;
      select(({ pcb:'board', flex:'board', shield:'thermal', sink:'thermal', topFlex:'top', backFlex:'back',
        cup:'finder',bottom:'body',bodyDetail:'body',frame:'imager',ibis:'imager',shutter:'imager' })[k] || k);
    }
  });
  const api = {root, groups, travel, finderTravel, build, scale, open, close, select, offset:0, offsetX:0, guide:null, get active(){return root.visible;}, get layer(){return selected;}};
  return api;
}
