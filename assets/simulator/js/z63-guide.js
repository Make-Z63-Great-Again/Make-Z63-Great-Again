// Z6III Repair Manual Ver. 2.0, printed pp. 23–45. Camera-local millimetres.
// Only the order and part identities come from the manual. The offsets are illustrative.
function createServiceKit(T,root) {
  const PI=Math.PI;
  const kit=new T.Group();
  kit.name='Removable accessories';
  kit.visible=false;
  root.add(kit);
  // The regular viewer shows the bare hot shoe and fixed strap eyelets.
  function accessory(name,geometry,material,x,y,z) {
    const m=new T.Mesh(geometry,studio.materials[material]);
    m.name=name;
    m.userData.paint=m.material;
    m.position.set(x,y,z);
    m.castShadow=m.receiveShadow=true;
    kit.add(m);
    return m;
  }
  function slab(path,d,b=.09) {
    return new T.ExtrudeGeometry(path,{depth:d,bevelSize:b,bevelThickness:b,bevelSegments:3,curveSegments:16});
  }
  accessory('BS-1 | shoe cover',slab(roundedPath(0,0,17.94,18.92,1.2),1.47).rotateX(-PI/2),'keycap',0,55.3,-30.84);
  accessory('BS-1 | raised grip',slab(roundedPath(0,0,12.12,19.74,.78),1.85).rotateX(-PI/2),'control',0,56.93,-31.25);
  for(let i=0;i<7;i++)
    accessory('BS-1 | grip rib',slab(roundedPath(0,0,10.02,.36,.16),.12,.05).rotateX(-PI/2),'keycap',0,58.91,-39.69+1.22*i);
  for (const [x,y,z] of [[-87.2,32.4,-15.6],[55.5,31.5,-18.6]]) {
    const s=Math.sign(x);
    const profile=[[0,-2.08],[0,2.08],[.68,3.56],[8.97,6.54],[10.7,6.51],[11.82,5.14],
      [11.82,-5.14],[10.7,-6.51],[8.97,-6.54],[.68,-3.56]];
    const path=new T.CatmullRomCurve3(profile.map(([u,v])=>new T.Vector3(s*u,0,v)),true);
    const wire=accessory('1K100-035 | split ring',new T.TubeGeometry(path,112,.64,12,true),'alloy',x,y,z);
    const guard=new T.Shape().moveTo(3.64,-4.09).lineTo(8.85,-5.93).lineTo(8.85,5.93)
      .lineTo(3.64,4.09).quadraticCurveTo(2.93,0,3.64,-4.09);
    guard.holes.push(roundedPath(6.22,0,2.7,6.45,.43));
    const guardMesh=accessory('1K685-799 | ring cover',slab(guard,1.88,.14).rotateX(-PI/2).rotateY(s<0?PI:0),'control',x,y-.99,z);
    for (const m of [wire,guardMesh]) {
      m.geometry.translate(0,m.position.y-y,0);
      m.position.y=y;
      m.rotation.z=-s*.43;
    }
  }
  return kit;
}

function createDisassembly(T,root,groups,kit,parts,neutral) {
  const PI=Math.PI, Y=new T.Vector3(0,1,0), Z=new T.Vector3(0,0,1);
  const shift=(x,y,z)=>new T.Matrix4().makeTranslation(x,y,z);
  const turn=(v,axis,a)=>shift(v.x,v.y,v.z).multiply(new T.Matrix4().makeRotationAxis(axis,a)).multiply(shift(-v.x,-v.y,-v.z));
  const clamp=T.MathUtils.clamp;
  const smooth=(v,a=0,b=1)=>T.MathUtils.smoothstep(v,a,b);
  const stage=document.getElementById('guideStage');
  let sections=['外部附件','后盖总成','散热与取景器','底盖与顶盖','接口与主板','前机身','后盖与翻屏'];
  let steps=[];
  // Target identifiers describe a single removable assembly, including every associated paint fill.
  function step(id,section,page,title,action,note,angle,move) {
    steps.push({id,section,page,title,action,note,angle,move});
  }
  step('prepare',0,'23','断电与准备','关闭电源，取出电池和存储卡，卸下镜头、线缆及其他附件。使用洁净、柔软的防静电工作垫。',
    '本演示从空机身开始。拖动模型旋转，滚轮缩放，左右方向键切换步骤。',[2.45,.32,-16,6,-14,188,138]);
  step('shoe',0,'24','移开热靴盖','顺着热靴导轨向机背滑出 BS-1。装有 13F09 线夹时先拆下线夹。',
    '机型若带 140T1 标签，按原图核对翻屏下方位置。此处未装线夹与地区标签。',[2.52,.72,0,48,-36,85,56],[0,0,-26]);
  step('cup',0,'25','向上退出橡胶眼罩','握住眼罩两侧，沿导向槽向上滑出 12U2M-A0V322。观察眼罩下方露出的固定框。',
    '目镜玻璃和眼感应窗仍留在取景器上。',[2.7,.14,0,45,-44,121,102],[0,36,-6]);
  step('cap',0,'25','分离电池舱盖','打开电池舱盖，观察铰链处的释放结构，将 129S9 舱盖从底盖取下。',
    '电池已取出。舱盖与舱内的电池锁杆分属两个零件。',[1.05,-.82,-64,-47,-11,114,90],[0,-18,0]);
  step('badge',0,'25','辨认前部铭牌','找到卡口旁的 1334K 铭牌，沿正面分离。观察铭牌下方的壳面。','模型沿用原机字形，未模拟粘接层的剥离力。',[-.55,.28,37,14,4,76,57],[0,0,16]);
  step('rings',0,'26','取下背带环和护套','依次分离左右两侧的 1K685-799 护套和 1K100-035 背带环。肩部的金属穿带孔留在机身上。',
    '两侧各一套。这里用分开陈列表示拆下后的相对位置。',[.18,.34,-16,25,-15,215,103],[19,0,0]);
  step('diopterCap',0,'26','分离屈光度旋钮盖','12G7R 小盖由双面胶固定。从边缘分离盖片，露出中央固定螺钉。',
    '注意防止划伤旋钮表面。日常屈光调节只需拔出旋钮。',[2.09,.43,-27,39,-38,46,36],[-10,0,0]);
  step('rearBase',1,'27','松开后盖底边螺钉','从底部识别 6 处固定点。按位置区分 134BG × 3、1382U × 2 和 12S2T × 1。',
    '底盖本身的固定螺钉留到第 31 页。',[3.015,-1.27,-16,-37,-20,171,86],[0,-13,0]);
  step('diopter',1,'27','卸下屈光度调节旋钮','先退出轴心的 H1-17060FD2，再将 13H2W 旋钮沿轴线取下。','留意旋钮和调节轴的相对方向。',[2.18,.42,-31,38,-39,66,45],[-15,0,0]);
  step('cardOpen',1,'28','打开卡仓找到隐藏螺钉','滑动卡仓盖并翻开，露出舱口处的 134BG。按图取下这枚螺钉。',
    '卡仓盖仍与后盖相连。完成后先合上卡仓盖。',[1.83,-.21,-79,-4,-22,98,94],[-12,0,0]);
  step('rearSide',1,'28','释放握柄侧固定点','合上卡仓盖后，按图拆下握柄侧两枚 12H45。','保留卡仓盖的铰链与弹片。',[1.9,.1,-76,1,-20,94,105],[-14,0,0]);
  step('rearEye',1,'28','释放目镜框与接口侧','取下目镜框周围的 12S2T × 2 与 134BG × 2。再核对接口侧的 13H19。',
    '查看侧面的固定点可向左拖动模型。',[-2.68,.23,9,21,-40,148,104],[0,0,-14]);
  step('ribbon',1,'29','先断开后盖排线','托住后盖，只留出辨认连接器的间隙。按第 29 页打开锁扣，分离 13J7L 排线，再让开两处定位柱。',
    '不要拉扯软排线。模型放大了间隙，未模拟排线受力。',[2.9,-.735,-18,-31,-46,88,62],[0,0,-28]);
  step('back',1,'29','移开后盖总成','排线分离后，沿机背方向移走后盖、翻屏和卡仓盖。确认目镜框从取景器外围退出。',
    '第 38 步会回到这块后盖，继续分离屏幕。',[2.18,.36,-16,1,-51,244,174],[0,0,-91]);
  step('shieldFix',2,'29','拆下后散热板紧固件','找到 13J80 上的 4 枚螺钉。区分 6A-17045FD2 × 1 与 138R9 × 3。',
    '红色标记的 3 枚 138R9 不可重复使用。',[2.65,.32,-14,-2,-30,165,111],[0,0,-16]);
  step('shield',2,'29–30','取下 13J80 后散热板','避开两处定位柱，移开后散热板。翻转观察处理器上方的接触区和分布在两面的导热片。',
    '按第 30 页记录贴片的面向、位置与厚度。模型未逐片展示剥离过程。',[2.21,.29,-15,1,-45,204,136],[0,0,-69]);
  step('finder',2,'30–31','分离电子取景器','核对 12A8Y 垫片和两条连接。按各自锁扣方向断开后，移出 13T20 取景器。',
    '勿触碰手册标红的目镜窗口、感应区及端子。',[2.46,.34,-4,28,-47,153,112],[0,11,-55]);
  step('bottomFix',3,'31','拆底盖固定螺钉','区分底板上的 12S07 × 2、12U6M × 2，以及电池舱口的 12H47 × 3。',
    '按原孔位分开放置。第 27 页取下的螺钉属于另一组。',[-.12,-1.34,-16,-40,-10,173,96],[0,-13,0]);
  step('plate',3,'32','先移开底部盖板','分离 13J7Z 底部盖板，观察三脚架螺孔与定位孔周围的沉台。',
    '金属三脚架底座仍固定在前机身。',[-.34,-.96,-15,-40,-18,162,103],[0,-27,0]);
  step('bottom',3,'32','拆下底盖总成','沿底面分离 13J7Y，核对电池舱边缘的 13E8S 电源连接器盖。',
    '此处以总成展示，连接器小盖不单独拆出。',[.68,-.49,-16,-20,-11,191,153],[0,-46,0]);
  step('topSide',3,'33','检查顶盖侧面与握柄','按图断开顶盖连接，检查握柄内的 6A-17045FD2 和侧面 12H45。打开麦克风胶盖，露出另一侧固定点。',
    '点“翻面”从电池舱底部看握柄内的螺钉。胶盖绕根部弯折，避免拉扯。',[-2.07,.09,-12,4,-18,171,127],[0,0,0]);
  step('topFix',3,'34','释放顶盖内侧紧固件','从机背方向核对 13J5H × 2、138R9 × 2 及 6A-17045FA × 1。让开与顶盖相连的排线。',
    '这里的两枚 138R9 不可复用。',[-2.94,.095,-14,24,-23,157,88],[0,0,-16]);
  step('top',3,'34','提起顶盖总成','将 13S9K 顶盖连同拨盘、肩屏和快门按钮组件一起向上移开。',
    '留意顶盖和主板间的柔性排线，不要使它挂在壳边。',[2.72,-.24,-16,35,-16,199,183],[0,61,0]);
  step('ports',4,'35','分离接口盖总成','打开两片胶盖，按图断开天线线缆连接并取下两枚 12H45，移开 13J82 接口盖总成。',
    '侧面插座留在机身。胶盖与天线板跟随接口框移出。',[-2.15,.28,31,0,-18,139,101],[48,0,0]);
  step('antenna',4,'35','识别天线板与同轴线','在接口框内侧辨认 127RF 天线板、13S7W 线缆和 126ZG 双面胶。沿走线查看 5 处定位柱与卡钩。',
    '示意图省略胶层厚度及扣合力。',[1.2,-.1,50,-3,-20,90,91],[-17,0,0]);
  step('rubber',4,'36','分别取下两块胶盖','从拆下的框体分离 13D72 端子侧胶盖和 13D73 麦克风侧胶盖。观察两者不同的长度和固定根部。',
    '注意圆形固定端的穿入方向。',[-1.08,.17,60,-2,-19,95,88],[28,0,0]);
  step('fpc',4,'36','逐个核对主板连接器','从机背观察第 36 页的九处连接。先辨认插座结构，带锁扣的排线须先解锁，再按箭头方向退出。',
    '箭头以初始视角为准。提起表示离开板面。锁扣方向和插拔动作请核对原图。',[PI,.035,-15,-4,-31,170,103]);
  step('boardFix',4,'37','解除主板固定','取下 6A-17045FD2 × 1 与 1A-17035FA × 2，确认两处定位柱和周围排线都已让开。',
    '手册中的红圈是定位柱，不能当作螺钉。',[2.75,.28,-17,-4,-32,171,115],[0,0,-14]);
  step('pcb',4,'37','移出主板和双卡座','沿机背方向移出主板。背面可见 EXPEED 和 SD 卡座，转向镜头侧可见 CFexpress 卡座与供电电路。',
    '主板取下后先核对 13E8J 导热片。该片不可重复使用。',[2.15,.32,-15,2,-49,223,149],[0,0,-74]);
  step('sinkFix',4,'37','解除内散热板固定','分离 13E8J，并按图取下 13J86 的 6A-17045FD2 与 138R9。',
    '13E8J 和这枚 138R9 均不可复用。',[2.67,.32,-15,-5,-24,164,108],[0,0,-16]);
  step('sink',4,'37–38','移开 13J86 内散热板','避开两处定位柱和排线，移走内散热板。旋转查看其正反两面的条形导热片和片状缓冲材料。',
    '记录 138NU、1384Y 等材料所在面。下方成像组件只展示相对位置。',[2.25,.31,-14,0,-39,201,144],[0,0,-64]);
  step('tripod',5,'39','拆下三脚架底座','核对两个定位柱，移去 1A-20050FD2 × 2 和 13J83 底座。观察螺套与外部底板孔的同轴位置。',
    '机身螺套在拆下底盖后仍由前机身支撑。',[.43,-.91,-4,-36,-13,114,85],[0,-29,0]);
  step('fixing',5,'39','分离接口侧固定板','分开缓冲材料、两枚 138R9 和 13J87 固定板，观察板边的定位结构。',
    '两枚 138R9 均不可复用。',[-1.98,.22,32,0,-17,123,98],[31,0,0]);
  step('contact',5,'40','检查电池触点组件','对照 139RS 电池触点板与 13G2D 线束，区分 6A-17040FA 和 6A-17050FD2 的安装位置。',
    '勿触碰第 40 页标红的电池触点板区域。',[1.18,1.14,-63,24,-11,86,69],[0,23,0]);
  step('latch',5,'40–41','分开电池锁杆与弹簧','核对 1K010-830 固定位置。观察 13E8P 锁杆和 13E8R 弹簧两端的挂接关系，再依次分离。',
    '弹簧带有预紧力。模型只显示零件位置。',[.65,-1.27,-73,-44,-22,79,59],[0,-14,0]);
  step('grip',5,'41','移开接口侧蒙皮','分离 13J7X 接口侧握持饰件，观察前壳在卡口和接口之间的过渡。',
    '释放键留在前机身，图中位移用来展示饰件轮廓。',[-.87,.18,35,-7,-1,111,103],[19,0,15]);
  step('smallSink',5,'42','核对前机身小散热片','按原图核对 13Y47 缓冲件与两处定位柱。分离 6A-17040FD2 × 2 与 13J7T。',
    '前机身章节到此为止。下一步切换到之前取下的后盖。',[-2.79,.52,2,27,-26,85,64],[0,0,-24]);
  step('screenOpen',6,'43','展开后盖上的翻转屏','取回第 29 页分离的后盖，展开显示屏，核对内侧贴片、缓冲件和铰链端的固定点。',
    '从内侧取下 6A-17045FA × 2 和 13S78 × 1。',[.31,.37,28,-5,-40,260,126],[0,0,0]);
  step('hingeCover',6,'44','取下铰链盖并断开排线','先卸下单枚 12H46，取走 13J7J 铰链盖。翻到内侧，解锁并拔出显示排线。',
    '点“翻面”看内侧插座。排线仍连接时请托住屏幕。',[2.53,.24,37,-8,-45,132,105],[0,0,-16]);
  step('monitor',6,'45','分出显示屏总成','核对 1A-17035FD2 × 3 和两处定位柱，分离 13G27 固定片和 13J7F 显示屏总成。',
    '保留 142SG 后盖及 13F58 贴片。此处结束，未演示显示屏开壳和焊点操作。',[2.53,.34,39,-3,-41,257,139],[32,0,-22]);

  const order=Object.fromEntries(steps.map((s,i)=>[s.id,i]));
  const num=n=>String(n).padStart(2,'0');
  const body={steps,sections};
  let lens, onLens=false;
  function lesson(useLens,i=0) {
    if(!active) return;
    stop();
    onLens=useLens;
    if(onLens) lens??=createLensLesson(T,root,parts,neutral);
    ({steps,sections}=onLens?lens:body);
    if(lens) lens.stage.visible=onLens;
    kit.visible=!onLens;
    for(const g of groups.values()) g.visible=!onLens;
    guideCamera.setAttribute('aria-pressed',!onLens);
    guideLens.setAttribute('aria-pressed',onLens);
    guidePanel.setAttribute('aria-label',(onLens?'NIKKOR Z 24–120mm f/4 S':'Z6III')+' 分步拆解教程');
    guideSource.href='https://ssr.downloadcenter.nikonimglib.com/en_US/download/manual/'+(onLens?21:34)+'.html';
    guideSource.textContent='维修手册 '+(onLens?'3.0':'2.0')+' · 印刷页码';
    guidePage.title=(onLens?'Z 24–120mm f/4 S · Ver. 3.0':'Z6III · Ver. 2.0')+' 印刷页码';
    guideJump.replaceChildren();
    guideProgress.max=steps.length;
    for(const [k,s] of steps.entries()) {
      if(steps[k-1]?.section!==s.section) {
        const group=document.createElement('optgroup');
        group.label=sections[s.section];
        guideJump.append(group);
      }
      guideJump.lastElementChild.append(new Option(num(k+1)+'  '+s.title,String(k)));
    }
    go(i);
  }
  function owner(m) {
    const {layer,joint,fastener,fastenerHole}=m.userData, n=m.name;
    if (fastenerHole?.carrier.startsWith('Port ')) return 'ports';
    if(fastener) return fastener.step;
    if(n.startsWith('BS-1')) return 'shoe';
    if(/^(1K100-035|1K685-799)/.test(n)) return 'rings';
    if(joint==='Battery pack') return 'empty';
    if(joint==='Battery latch'||joint==='Battery door') return 'cap';
    if(joint==='Battery catch'||n.startsWith('13E8R')) return 'latch';
    if(n==='Z badge') return 'badge';
    if(n==='diopter marking'||n.startsWith('12G7R')) return 'diopterCap';
    if(joint==='Diopter') return 'diopter';
    if(n.startsWith('Base plate')) return 'plate';
    if(n.startsWith('13J83')) return 'tripod';
    if(/^(13J87|13D4Y|13S77|13Y38)/.test(n)) return 'fixing';
    if(/^(139RS|13G2D)/.test(n)) return 'contact';
    if(n.startsWith('13J7T')||n.startsWith('13Y47')) return 'smallSink';
    if(n==='Body front rubber') return 'grip';
    if(/^(127RF|13S7W|126ZG)/.test(n)) return 'antenna';
    if(joint==='USB cover'||joint==='Mic cover') return 'rubber';
    if(/^Port (socket|well|contact|insert|shell)$/.test(n)) return 'pcb';
    if(/^(Port |Flap |13J82)/.test(n)) return 'ports';
    if(n.includes('13E8J')) return 'sinkFix';
    return ({topFlex:'top',backFlex:'back'})[layer]||layer;
  }
  const pieces=[], tint=new Map();
  for(const g of [...groups.values(),kit]) for(const m of g.children) {
    if(!m.isMesh) continue;
    m.updateMatrix();
    const {joint,layer,paint}=m.userData;
    const door=joint==='Card door', screen=joint==='Monitor'||joint==='Monitor pivot';
    const lcd=m.name==='Control panel'||m.name==='Rear monitor';
    const base=lcd?studio.materials.screen:paint;
    const part={m,base,layer,joint,screen,door,id:owner(m),rest:m.matrix.clone()};
    part.displayLead=/^13J7F \| (display|reinforcement|contact)/.test(m.name);
    part.displayLock=m.name==='Display ZIF | latch';
    part.tail=m.name.startsWith('13J7L | folded rear ribbon');
    if(part.id==='rubber'||part.tail) {
      // Duplicate only the mutable skin. The service mesh and simulator keep independent poses.
      part.skin=m.geometry.clone();
      part.undeformed=m.geometry;
    }
    pieces.push(part);
  }
  function highlight(base) {
    if(!tint.has(base)) {
      const m=base.clone();
      if(m.emissive) {
        // Keep the copper, PCB mask and engraving legible. Light the silhouettes of the moving pieces.
        m.onBeforeCompile=shader=>{
          base.onBeforeCompile(shader,renderer);
          shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
            'float edgeGlow = pow(1.0 - clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),3.);\n'+
            'outgoingLight += vec3(1.,.49,.055) * (.018 + .62*edgeGlow);\n#include <opaque_fragment>');
        };
        m.customProgramCacheKey=()=>base.customProgramCacheKey()+'-guide';
      } else if(m.color) m.color.setHex(0xffce5c);
      tint.set(base,m);
    }
    return tint.get(base);
  }
  const cardPin=new T.Vector3(cardPivot.x,0,cardPivot.z);
  const capPin=new T.Vector3(-53.91,-41.26,-15.83);
  const rearSet=new Set(['back','backFlex']), portSet=new Set(['ports','antenna','rubber']);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let active=false,index=0,raf=0,stepNow,pins=[],animated=[];
  const pinPos=new T.Vector3(), pt=new T.Vector3(), normal=new T.Vector3();
  const sight=new T.Raycaster(), hits=[];
  let labels=true, stageWidth=0, stageTop=0, stageBottom=0;
  const alignment=document.createElement('span');
  alignment.className='guideAlignment';
  function pin(m,pos,code='') {
    const el=document.createElement('span'), line=document.createElement('i'), label=document.createElement('b');
    el.className='guidePin'+(code==='138R9'||code==='13E8J'?' bad':'');
    if(code) {
      label.textContent=code;
      el.append(line,label);
    }
    stage.append(el);
    pins.push({m,pos,el,line,label,code});
  }
  function project() {
    if(!active||!labels||!pins.length) return;
    const occupied=[];
    for (const p of pins) {
      pinPos.copy(p.pos).applyMatrix4(p.m.matrixWorld);
      // Do not draw the far-side roller or rim screw over the front glass.
      const axis=p.m.userData.lensService?.axis;
      if(axis?.[2]===0) {
        sight.ray.origin.copy(camera.position);
        sight.ray.direction.subVectors(pinPos,camera.position).normalize();
        if(normal.fromArray(axis).transformDirection(lens.stage.matrixWorld).dot(sight.ray.direction)>0) {
          sight.far=camera.position.distanceTo(pinPos)-.04;
          hits.length=0;
          if(lens.stage.children.some(m=>m.visible&&m!==p.m&&sight.intersectObject(m,false,hits).length)) {
            p.el.hidden=true;
            continue;
          }
        }
      }
      pinPos.project(camera);
      const x=p.x=(1+pinPos.x)*innerWidth/2, y=p.y=(1-pinPos.y)*innerHeight/2;
      p.el.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-50%)';
      const facing=model.matrixWorld.elements[10];
      const moved=stepNow.returning?100-Number(guideTravel.value):Number(guideTravel.value);
      const index=p.code==='指示线'||p.code==='指示点'||p.code==='对位标记';
      const hiddenMark=index&&model.matrixWorld.elements[6]<=0||p.code==='对位标记'&&
        (stepNow.id==='zoomUnit'&&moved<23||stepNow.id==='filter'&&moved<34);
      const backSide=hiddenMark||(stepNow.id==='hingeCover'&&(p.code==='屏幕排线'?facing<0:facing>0))
        ||(stepNow.id==='fpc'&&facing>0);
      p.el.hidden=backSide||x<4||y<stageTop-7||x>stageWidth-4||y>stageBottom+7;
      if(!p.el.hidden)occupied.push([x-13,y-13,x+13,y+13]);
    }
    if(alignment.parentNode) {
      const a=pins.find(p=>p.code==='指示线'||p.code==='指示点'), b=pins.find(p=>p.code==='对位标记');
      const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
      alignment.hidden=a.el.hidden||b.el.hidden||len<30;
      if(!alignment.hidden) {
        alignment.style.width=(len-24)+'px';
        alignment.style.transform='translate('+a.x+'px,'+a.y+'px) rotate('+Math.atan2(dy,dx)+'rad) translateX(12px)';
      }
    }
    for(const {x,y,el,line,label,code} of pins) {
      if(!code||el.hidden)continue;
      const compact=innerWidth<=550||innerHeight<=440;
      const units=code.replace(/[^\x00-\x7F]/g,'__').length;
      const w=units*(compact?6.3:7.55)+(compact?13:17), h=compact?21:24;
      let free=false;
      const side=x<stageWidth/2?-1:1, up=y<(stageTop+stageBottom)/2?-1:1;
      // Try the nearest outside corner first, then the opposite side of the part.
      for(const dy of [up*31,-up*31,up*57,-up*57,0,up*84,-up*84]) {
        for(const dx of [side,-side]) {
          const l=x+dx*17-(dx<0?w:0), t=y+dy-h/2, r=l+w, b=t+h;
          if(l<4||t<stageTop||r>stageWidth-4||b>stageBottom) continue;
          if(occupied.some(o=>l<o[2]+3&&r>o[0]-3&&t<o[3]+3&&b>o[1]-3)) continue;
          occupied.push([l,t,r,b]);
          const len=Math.hypot(17,dy), gap=compact?8:10;
          label.style.transform='translate('+(l-x)+'px,'+(t-y)+'px)';
          line.style.width=(len-gap)+'px';
          line.style.transform='rotate('+Math.atan2(dy,dx*17)+'rad) translateX('+gap+'px)';
          free=true;
          break;
        }
        if(free)break;
      }
      label.hidden=line.hidden=!free;
    }
  }
  function fold(p,t) {
    if(p.folded===t)return;
    p.folded=t;
    const src=p.undeformed.attributes, dst=p.skin.attributes;
    for(let i=0;i<src.position.count;i++) {
      pt.fromBufferAttribute(src.position,i);
      normal.fromBufferAttribute(src.normal,i);
      Z63_FLAPS.pose(p.joint,t,pt,normal);
      dst.position.setXYZ(i,pt.x,pt.y,pt.z);
      dst.normal.setXYZ(i,normal.x,normal.y,normal.z);
    }
    dst.position.needsUpdate=dst.normal.needsUpdate=true;
    p.skin.computeBoundingSphere();
  }
  // Keep the contacts at the socket as the back cracks open. Animate the free end
  // of the existing three-dimensional foil and its copper tracks together.
  function unplug(p,t) {
    if(p.unplugged===t)return;
    p.unplugged=t;
    const a=p.undeformed.attributes.position, b=p.skin.attributes.position;
    const lift=3.2*smooth(t,0,.26)*(1-smooth(t,.54,.84));
    const pull=2.65*smooth(t,.26,.54)*(1-smooth(t,.59,.95));
    const angle=1.27*smooth(t,.54,.95);
    for(let i=0;i<a.count;i++) {
      const y=a.getY(i), z=a.getZ(i), tip=smooth(z,-37.91,-35.45);
      const bend=angle*tip*smooth(y,-34.18,-32.61), c=Math.cos(bend), s=Math.sin(bend);
      const dy=y+33.54-pull*tip*smooth(y,-34.22,-28.1), dz=z+35.61;
      b.setXYZ(i,a.getX(i),dy*c-dz*s-33.54,dy*s+dz*c-35.61+lift*tip);
    }
    if(p.tip) {
      const tip=6.76-pull;
      p.tip.set(-18.3,tip*Math.cos(angle)-1.49*Math.sin(angle)-33.54,
        tip*Math.sin(angle)+1.49*Math.cos(angle)-35.61+lift);
    }
    b.needsUpdate=true;
    p.skin.computeVertexNormals();
    p.skin.computeBoundingSphere();
  }
  const latchHinge=new T.Vector3(9.84,-19.76,-37.15), foilBend=new T.Vector3(30.12,-27.29,-38.5);
  const crossAxis=new T.Vector3(Math.sin(.356),Math.cos(.356),0);
  function displayRelease(p,t) {
    if(p.displayLock) return turn(latchHinge,crossAxis,-1.31*smooth(t,0,.38));
    const u=smooth(t,.32,1);
    return shift(2.1*u,-.78*u,.59*u).multiply(turn(foilBend,crossAxis,.81*u));
  }
  function setup() {
    animated=[];
    stage.replaceChildren();
    pins=[];
    const {id,section}=stepNow;
    if(onLens) {
      if(id==='zoomUnit'||id==='filter') stage.append(alignment);
      animated=lens.setup(stepNow,pin);
      for(const {m,base,selected} of lens.pieces) if(m.visible) m.material=selected&&labels?highlight(base):base;
      return;
    }
    for(const p of pieces) {
      const {m,base,layer,rest,joint,screen,door}=p;
      const n=m.name, f=m.userData.fastener;
      let visible=p.id!=='empty'&&!(order[p.id]<index), selected=p.id===id, move=selected;
      if(section===6) {
        visible=rearSet.has(layer)&&(!f||order[f.step]>=index);
        const cover=n==='Monitor hinge cover'||n==='Hinge end cap'||n.startsWith('13J7J');
        const pads=/^(13P0H|12A9R|13P0J|13J95|13H2X)/.test(n);
        if((id==='monitor'&&cover)||(id!=='screenOpen'&&pads))visible=false;
        selected=move=f?f.step===id:(id==='screenOpen'&&(screen||pads))||(id==='hingeCover'&&(cover||p.displayLock||p.displayLead))||
          (id==='monitor'&&(screen||n==='Hinge pin'||n.startsWith('13G27')||n.startsWith('13J7F')));
      } else if(id==='rubber'||id==='antenna') {
        visible=!f&&(p.id==='ports'||p.id==='rubber'||(id==='antenna'&&p.id==='antenna'));
      } else if(id==='ports'&&portSet.has(p.id)) selected=move=true;
      else if(id==='cardOpen'&&door) move=true;
      else if(id==='rearSide'&&door) move=true;
      else if(id==='ribbon'&&rearSet.has(layer)) {
        move=true;
        selected=p.tail;
      } else if(id==='fpc'&&(layer==='flex'||/^FPC (locks|socket housings)/.test(n))) selected=true;
      if(id==='topSide'&&joint==='Mic cover') move=true;
      if(id==='back'&&rearSet.has(layer)) selected=move=true;
      m.visible=visible;
      if(!visible) continue;
      p.selected=selected;
      m.material=selected&&labels ? highlight(base) : base;
      m.matrix.copy(rest);
      if(section===6 && screen && id!=='screenOpen') m.matrix.premultiply(turn(hinge,Y,-3.04));
      if(id==='monitor'&&(p.displayLead||p.displayLock)) m.matrix.premultiply(displayRelease(p,1));
      if(p.tail) {
        m.geometry=(id==='ribbon'||id==='back')?p.skin:p.undeformed;
        if(id==='ribbon'&&n.endsWith('ribbon')) {
          p.tip??=new T.Vector3();
          pin(m,p.tip,'13J7L');
        }
      }
      else if(p.skin) {
        m.geometry=p.skin;
        fold(p,(index>order.topSide&&joint==='Mic cover'&&index<=order.ports)?1:0);
      }
      p.start=m.matrix.clone();
      m.matrix.decompose(m.position,m.quaternion,m.scale);
      if(move) animated.push(p);
      if(f?.step===id && f.pin) {
        const center=m.geometry.boundingBox.getCenter(new T.Vector3());
        p.axis=new T.Vector3(...f.axis);
        p.pivot=center.clone().applyMatrix4(p.start);
        pin(m,m.userData.screw?new T.Vector3(0,0,-.64):center,f.id);
      }
      if(id==='hingeCover'&&p.displayLock) pin(m,m.geometry.boundingBox.getCenter(new T.Vector3()),'屏幕排线');
      if(id==='sinkFix'&&n.includes('13E8J')) pin(m,m.geometry.boundingBox.getCenter(new T.Vector3()),'13E8J');
    }
    if(id==='ribbon') pin(root,new T.Vector3(-18.3,-26.18,-34.13),'插座');
    // The nine callouts on p. 36 exclude the rear-cover socket disconnected on p. 29.
    if(id==='fpc') for(const [x,y,action] of [
      [36.13,11.09,'解锁 ←'],[36.81,-19.36,'解锁 ←'],[27.62,-29.03,'解锁 ↓'],
      [20.31,16.35,'提起'],[-31.93,12.39,'解锁 ↑'],[-37.59,21.33,'解锁 ↑'],
      [-62.04,21.64,'提起'],[-30.4,-29.7,'下抽 ↓'],[-68.67,-28.74,'解锁 ↓']
    ]) pin(root,new T.Vector3(x,y,-34.1),action);
  }

  function pose(t) {
    const {id,move}=stepNow;
    const offset=move&&!onLens?shift(...move.map(v=>v*t)):new T.Matrix4();
    const open=t=>turn(cardPin,Y,2.08*smooth(t,.14,1)).multiply(shift(0,0,-cardPivot.slide*smooth(t,0,.14)));
    for(const p of animated) {
      if(onLens) { lens.pose(p,stepNow,t); continue; }
      const {m,door,joint}=p;
      const f=m.userData.fastener;
      let a=offset;
      if(id==='cap') {
        const ratio=smooth(t,0,.66);
        a=shift(0,-18*smooth(t,.66,1),0).multiply(turn(capPin,Z,1.74*smooth(ratio,.16,1)));
        if(joint==='Battery latch')a.multiply(shift(2.1*smooth(ratio,0,.16)*(1-smooth(ratio,.16,1)),0,0));
      } else if(door&&id==='cardOpen') a=open(smooth(t,0,.6));
      else if(door&&id==='rearSide') a=open(1-smooth(t,0,.53));
      else if(id==='screenOpen') a=p.screen?turn(hinge,Y,-3.04*smooth(t,.18,.68)):shift(0,0,12*smooth(t,0,.28));
      else if(id==='hingeCover') a=p.displayLock||p.displayLead ? displayRelease(p,smooth(t,.62,1)) : shift(0,0,-16*smooth(t,.33,.7));
      else if(id==='monitor') {
        const k=smooth(t,.36,1);
        a=m.name.startsWith('13G27')?shift(-12*k,8*k,42*k):shift(32*k,0,-22*k);
      }
      else if(id==='cup') a=shift(0,36*smooth(t,.18,1),-6*smooth(t,0,.2));
      else if(id==='rings') {
        const cover=m.name.includes('cover'), k=cover?smooth(t,0,.56):smooth(t,.38,1);
        a=shift(Math.sign(m.position.x)*k*(cover?11:18),(cover?13:-3)*k,0);
      } else if(id==='diopter') a=shift(-15*smooth(t,.42,1),0,0);
      else if(id==='ribbon') {
        a=shift(0,0,-3.2*smooth(t,0,.26)-24.8*smooth(t,.54,1));
        if(p.tail) unplug(p,t);
      } else if(id==='back') {
        a=shift(0,0,-28-63*t);
        if(p.tail) unplug(p,1);
      }
      else if(id==='topSide'&&joint==='Mic cover') fold(p,smooth(t,0,.63));
      else if(id==='ports') {
        if(p.skin)fold(p,(joint==='USB cover'?smooth(t,0,.32):1)*(1-smooth(t,.81,1)));
        a=shift(48*smooth(t,.46,.96),0,0);
      } else if(id==='rubber') a=shift(28*t,0,(joint==='USB cover'?-11:11)*t);
      else if(id==='latch') a=shift(0,-14*(m.name.startsWith('13E8R')?smooth(t,.72,1):smooth(t,.38,.77)),0);
      else if(['tripod','fixing','contact','smallSink'].includes(id)) a=shift(...move.map(v=>v*smooth(t,.38,1)));
      if(f?.step===id&&f.role!=='cap') {
        // Release the screws before moving a supported part, or after opening its access door.
        const k=['cardOpen','rearSide','topSide','screenOpen'].includes(id)?smooth(t,.61,1)
          :id==='ports'?smooth(t,.18,.46)
          :['diopter','hingeCover','monitor','tripod','fixing','contact','latch','smallSink'].includes(id)?smooth(t,0,.38):t;
        const d=({diopter:24,ports:64,hingeCover:27,monitor:36,tripod:40,fixing:42,contact:33,latch:24,smallSink:33})[id]||13;
        a=shift(...f.axis.map(n=>n*d*k));
        if(p.axis) a.multiply(turn(p.pivot,p.axis,k*PI*3));
      }
      m.matrix.multiplyMatrices(a,p.start);
      m.matrix.decompose(m.position,m.quaternion,m.scale);
    }
    guideTravel.value=Math.round(100*t);
    guideBefore.textContent=stepNow.returning?(t===0?'装回':'移开'):(t===0?'移开':'原位');
    guideBefore.setAttribute('aria-pressed',String(t===0));
  }
  function stop() { cancelAnimationFrame(raf); raf=0; }
  function playStep() {
    stop();
    let started;
    function tick(now) {
      started??=now;
      const t=clamp((now-started)/(onLens&&stepNow.id==='flex'?2550:stepNow.id==='hingeCover'||stepNow.id==='ribbon'?1950:1250),0,1);
      pose(smooth(t));
      draw();
      raf=t===1?0:requestAnimationFrame(tick);
    }
    pose(0);
    draw();
    raf=requestAnimationFrame(tick);
  }
  function cameraHome() {
    const [a,b,x,y,z]=stepNow.angle;
    view(a,b,x,y,z);
  }
  function scale(w,h,api) {
    const header=document.querySelector('header').getBoundingClientRect();
    const panel=guidePanel.getBoundingClientRect();
    const portrait=panel.width>w*.7;
    const top=header.bottom+8, bottom=portrait?panel.top-9:h-Math.max(10,h*.033);
    const right=portrait?w:panel.left, toolH=guideTools.offsetHeight;
    const height=Math.max(70,bottom-top-toolH-9);
    stageWidth=right-6;
    stageTop=top;
    stageBottom=top+height;
    const fit=Math.min(right*.949/stepNow.angle[5],height/stepNow.angle[6]);
    api.offsetX=(right-w)*.5/(fit*zoom);
    api.offset=(h/2-top-height*.5)/(fit*zoom);
    guideTools.style.left=right/2+'px';
    guideTools.style.bottom=(h-bottom)+'px';
    return fit;
  }
  function go(i) {
    if(!active||!Number.isInteger(i)) return;
    stop();
    index=clamp(i,0,steps.length-1);
    stepNow=steps[index];
    const {section,page,title,action,note}=stepNow;
    guideTitle.textContent=title;
    guideAction.textContent=action;
    guideCaution.textContent=note;
    guideGrades.open=false;
    guideGrades.hidden=!stepNow.grades;
    if(stepNow.grades) {
      const [part,source,codes]=stepNow.grades;
      guideGrades.querySelector('summary').textContent=part+'料号 · 从薄到厚 · P. '+source;
      guideGrades.querySelector('div').replaceChildren(...codes.map((code,i)=>{
        const cell=document.createElement('span');
        cell.textContent=String.fromCharCode(65+i)+' '+code;
        return cell;
      }));
    }
    guideCount.textContent=num(index+1)+' / '+steps.length;
    guideChapter.textContent=sections[section];
    guidePage.textContent='P. '+page;
    guideProgress.value=index+1;
    guideJump.value=String(index);
    guidePrevious.disabled=!index;
    guideNext.textContent=index===steps.length-1?(onLens?'完成教程':'完成并回装'):stepNow.id==='core'?'开始回装':'下一步';
    setup();
    const still=!animated.length||!stepNow.move;
    guideMotion.hidden=still;
    guideOptics.hidden=stepNow.id!=='core';
    guidePanel.scrollTop=0;
    pose(still||reduced.matches?1:0);
    cameraHome();
    if(!still&&!reduced.matches) playStep();
  }
  function open() {
    active=true;
    document.body.classList.add('guiding');
    kit.visible=true;
    for(const g of groups.values()) {
      g.position.set(0,0,0);
      g.visible=true;
      if(g.userData.samples) g.userData.samples.visible=false;
    }
    guidePanel.hidden=guideTools.hidden=false;
    stage.hidden=!labels;
    lesson(false);
  }
  function close() {
    active=false;
    stop();
    kit.visible=false;
    if(lens) lens.stage.visible=false;
    document.body.classList.remove('guiding');
    guidePanel.hidden=guideTools.hidden=stage.hidden=true;
    stage.replaceChildren();
    pins=[];
    for(const {m,rest,undeformed} of pieces) {
      m.visible=true;
      m.material=m.userData.paint;
      if(undeformed)m.geometry=undeformed;
      rest.decompose(m.position,m.quaternion,m.scale);
      m.updateMatrix();
    }
  }
  function key(e) {
    if(!active||e.altKey||e.ctrlKey||e.metaKey||e.isComposing||e.target.matches?.('input,select'))return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight') {
      e.preventDefault();
      go(index+(e.key==='ArrowRight'?1:-1));
    }
  }
  guideGrades.ontoggle=()=>{if(active&&!guideGrades.hidden) resize();};
  guideCamera.onclick=()=>lesson(false);
  guideLens.onclick=()=>lesson(true);
  guideJump.onchange=()=>go(Number(guideJump.value));
  guideNext.onclick=()=>index===steps.length-1?leaveService():go(index+1);
  guidePrevious.onclick=()=>go(index-1);
  guideReplay.onclick=()=>playStep();
  guideBefore.onclick=()=>{stop();pose(guideTravel.value==='0'?1:0);draw();};
  guideTravel.oninput=()=>{stop();pose(+guideTravel.value/100);draw();};
  guideExit.onclick=leaveService;
  guideTags.onclick=()=>{
    labels=!labels;
    stage.hidden=!labels;
    guideTags.setAttribute('aria-pressed',String(labels));
    for(const {m,base,selected} of onLens?lens.pieces:pieces) if(m.visible&&selected) m.material=labels?highlight(base):base;
    draw();
  };
  guideReset.onclick=()=>go(0);
  guideHome.onclick=cameraHome;
  guideFlip.onclick=()=>{
    const [,,x,y,z]=stepNow.angle;
    if (['coverFix','patch','rollerFix','roller'].includes(stepNow.id)) {
      view(-yaw,-pitch,x,y,z,zoom);
    } else if (stepNow.id==='topSide') {
      if (pitch < -1) cameraHome();
      else view(.06,-1.53,-43,3,-4,1.23);
    } else view(yaw+PI,-pitch,x,y,z,zoom);
  };
  guideIn.onclick=()=>{zoom=Math.min(5,zoom*1.25);resize();};
  guideOut.onclick=()=>{zoom=Math.max(.5,zoom*.8);resize();};
  return {open,close,scale,project,go,key,lesson,get onLens(){return onLens;},get index(){return index;},get step(){return stepNow;},get count(){return steps.length;}};
}
