// Nikon NIKKOR Z 24–120mm f/4 S Repair Manual v3.0. References are printed pages.
// Motion distances are for visibility. The manual leaves the optical assembly intact.
function createLensLesson(T,root,parts,rest) {
  const sections=['拆卸 · 镜头前端','拆卸 · 橡胶环','拆卸 · 卡口','拆卸 · 控制环与电路',
    '拆卸 · 变焦机构','镜头总成','回装 · 变焦机构','回装 · 电路与控制环',
    '回装 · 卡口','回装 · 橡胶环','回装 · 镜头前端','装后检查'];
  const front=[.50,.31,0,0,90,160,140], back=[2.82,.24,0,2,20,138,130];
  const rear=[2.39,.41,0,4,35,182,154], barrel=[-.29,.23,0,0,60,173,158];
  const side=[1.86,.18,0,0,44,222,136], board=[3,.13,0,3,13,110,113];
  const shots={tape:[2.34,.28,0,0,100,113,105],filterFix:[.16,.1,0,0,111,122,115],unitFix:[3.04,.09,0,1,14,120,112],
    filter:[-.70,.72,0,0,86,188,164],mount:[2.33,.33,0,3,26,192,150],mountSet:[2.48,.41,0,0,2,102,95],
    seal:[2.19,.33,0,0,-3,116,99],sheets:[-2.02,-1.04,0,0,61,192,156],zoomUnit:[-2.03,.91,0,0,13,264,184]};
  const remove=[], refit=[];
  // Relative grades only. The manual gives no nominal thickness for a specific lens.
  const grades={
    roller:['滚轮',18,['135TZ','135U0','135U1','135SR','135SS','135ST','135SU','135SV','135SW','135SX']],
    controlShims:['调整垫圈',20,['135PK','135PP','135PL','135PR','135PS','135PM','135PN']]
  };
  function pair(id,section,page,name,action,note,angle,move,refPage,verb,assembly,check) {
    const common={id,angle:shots[id]||angle,move,grades:grades[id]};
    remove.push({...common,section,page,title:name,action,note});
    refit.unshift({...common,section:10-section,page:refPage,title:verb,action:assembly,note:check,returning:true});
  }
  pair('label',0,12,'揭下前铭牌','从外缘处理胶层，沿内缘慢慢提起 137SN，连同背面的双面胶取下。',
    '手册指定从外周注入酒精。避免液体流入镜组，勿用硬工具触碰玻璃。',front,26,
    24,'定位前铭牌','将 137SN 背面的定位柱对准滤镜环上的定位孔，再沿周边压合。','装好后检查铭牌是否贴平，内缘不得侵入光路。');
  pair('tape',0,12,'分离双面胶','翻到前铭牌背面，从定位柱旁的缺口分离环形双面胶 135MZ。','记下缺口的朝向。下步回到镜头前端，查看滤镜环螺钉。',front,-32,
    24,'贴合双面胶','将 135MZ 的缺口套过定位柱，把胶圈贴在前铭牌的背面。','图中胶层厚度为示意。核对实物轮廓和贴合位置。');
  pair('filterFix',0,12,'卸下前端四枚螺钉','只取出标注的 4 枚 6A-17045FA。内缘三个成对排列的螺钉组留在原位。','与变焦环使用相同料号，但两处的回装扭矩不同。',front,17,
    24,'锁紧滤镜环','装入 4 枚 6A-17045FA，规定扭矩为 0.16 N·m。','按第 24 页标示的位置使用 ThreeBond 1401C，勿涂到镜片上。');
  pair('filter',0,12,'取下滤镜环','沿镜头轴线向前取下 135KM，保留滤镜螺纹与遮光罩卡槽的相对方向。','取下前部零件后，注意保护露出的镜片。',[.92,.35,0,0,116,170,145],38,
    24,'对齐滤镜环','把 135KM 外侧的指示点与前镜组座上的菱形标记对齐，再放回滤镜环。','定位后再安装螺钉，避免用螺钉强行拉正。');
  pair('zoomRubber',1,13,'取下变焦胶圈','松开 135MX，逐段翻起胶圈边缘，露出变焦筒上的两张贴片。','动画放大了胶圈的弹性和移动距离。实际拆卸时避免形成永久折痕。',side,-101,
    23,'装回变焦胶圈','按照胶圈截面方向套回 135MX，使边缘与刻度环平齐。','SX720B 的三处位置沿圆周等分，按第 23 页核对。');
  pair('sheets',1,13,'揭下两张贴片','沿变焦筒两侧揭下 2 张长条形 135SC，观察贴片下方的两组开孔。','靠近焦距刻度的三张短封片 130K4 仍留在原位。',barrel,24,
    23,'复位两张贴片','按第 23 页的横向、纵向基准贴回 2 张 135SC。','两张贴片与滚轮上的三张封片位置不同。');
  pair('focusRubber',1,13,'取下手动对焦胶圈','取下较窄的 135MW，记录两端截面方向。','拆卸至此，先将镜头翻到卡口侧。',side,-133,
    23,'装回对焦胶圈','依第 23 页的截面方向安装 135MW。','SX720B 仅施于图示的一处。');
  pair('coverFix',2,14,'分清后盖环螺钉','沿卡口侧壁取下 3 枚 G1-14030FC2 和 1 枚 1K010-858。','点击“翻面”查看另外两处侧孔。单枚螺钉请单独存放，孔位为估形。',rear,23,
    22,'锁紧后盖环','G1-14030FC2 共 3 枚，每枚 0.10 N·m。另 1 枚 1K010-858 为 0.11 N·m。','对照拆前记录复位，避免混装。');
  pair('rearCover',2,14,'取出后盖环','顺着光轴移开 135L0，缺口从触点组件一侧让开。','不要挤压触点和连接在后面的排线。',rear,-32,
    22,'装入后盖环','让 135L0 的开口避开 128UJ 触点座，再对齐侧孔。','确认排线没有受压，再装侧壁螺钉。');
  pair('mountFix',2,14,'卸下四枚卡口螺钉','在金属卡口端面找到 4 枚 131FB，旋松后逐一取出。','拆动卡口前需保留 AF 精度基准，供回装后比较。',back,22,
    22,'锁紧金属卡口','装入 4 枚 131FB，按 0.25 N·m 锁紧。','核实垫片平整、触点座方向正确，卡口贴合无间隙。');
  pair('mount',2,14,'分离金属卡口','将 130ZR 连同密封圈和侧螺钉沿轴线取出。下面的调整垫片留在原位。','记录垫片数量、朝向与位置。随后两步单独展示取下的卡口。',rear,-40,
    '21–22','放回金属卡口','按原标记对正 130ZR，轻放到垫片上，确认定位孔对齐。','第 21 页分别标出 PL-1016EL 和 LEN317A 的使用区域。');
  pair('mountSet',2,14,'取下卡口侧螺钉','在已分离的 130ZR 上取出单枚 1K120-012。','这是卡口侧面的单独零件，与后盖环的四枚螺钉分开放置。',rear,18,
    22,'复位卡口侧螺钉','装回单枚 1K120-012，规定扭矩为 0.12 N·m。','核实螺钉对应的侧孔，随后将整个卡口装回。');
  pair('seal',2,14,'分离卡口密封圈','从 130ZR 外周取下 127FD，注意密封唇的方向。','检查密封圈有无损伤或扭曲。',rear,-22,
    22,'安装密封圈','将 127FD 套回金属卡口的外周，沿整圈检查密封唇。','实物防尘防滴性能无法在模型中验证。');
  pair('mountShim',2,14,'保留卡口调整垫片','回到镜尾，按原来的顺序取下卡口调整垫片，标记朝向并分别保管。','动画以单片示意，厚度与片数须依实物确认。',rear,-30,
    22,'还原卡口垫片','逐片核对拆前记录，按原方向与叠放顺序放回。','这些垫片影响安装距离，不能按模型厚度选配。');
  pair('name',3,15,'断开铭牌筒排线','先松开插座并抽出窄排线，再将 13A3E 铭牌筒与 A/M 开关一起移开。','确认排线已经退出后再提起镜筒。',rear,-43,
    21,'接回铭牌筒排线','对正 13A3E 和开关方向，接回窄排线，确认插座闭合。','放下镜筒前确认排线没有夹在接合面之间。');
  pair('control',3,15,'移开控制环','取下 137S5，保留控制环的安装方向，检查下方垫圈。','此处是靠近卡口的控制环，与变焦环和手动对焦环分开存放。',rear,-55,
    '19–20','装回控制环','核对 137S5 的截面箭头和两侧指定润滑区，再沿轴线放回。','转动检查阻尼。过重时换用较薄的垫圈，过轻时换较厚的，调整后不应有松旷。');
  pair('controlShims',3,15,'区分两种垫圈','先取下选配的调整垫圈，再取下 135TB。记录每片位置和数量。','选配垫圈有 A 至 G 七档厚度。画面中的两层仅表示两类垫圈。',rear,-62,
    20,'选择控制环垫圈','先装 135TB，再按记录放回调整垫圈。更换铭牌筒时，手册建议从中档 135PR 试装。','按图示在垫圈两面整周使用 FG-600T。最终厚度须以手感和间隙检查确定。');
  pair('flex',3,15,'断开镜内排线','按插座位置依次松开四条镜内排线，沿各自的出线方向退出。','模型以橙色标出排线。锁扣构型和隐藏段走向为估形，实际操作须核对插座。',board,1,
    19,'接回镜内排线','逐一将四条镜内排线按原方向插入对应插座并锁定。','检查插入深度和方向，排线不得斜插或被镜筒夹住。');
  pair('contact',3,15,'移开触点组件','断开触点排线，连同 128UJ 触点座一起移开。','触点座的十一枚触点随总成一起取下。',back,-31,
    19,'接回触点组件','装回 128UJ，按图示方向接入触点排线。','核对触点座定位，确认排线无折损。');
  pair('pcbFix',3,15,'卸下主板螺钉','托住环形主板，取下 2 枚 H1-16035FA。','先确认排线均已脱开。主板上的电子元件为示意布局。',board,16,
    19,'固定环形主板','装入 2 枚 H1-16035FA，规定扭矩为 0.16 N·m。','核对第 19 页 ThreeBond 1401C 标注位置，避免进入插座。');
  pair('pcb',3,15,'取出环形主板','从支承柱上提起主板，让后组镜筒穿过中孔。','手册未提供元件清单。请勿依据示意布局判断芯片型号或焊点。',rear,-38,
    19,'对齐主板','让镜组穿过中孔，按螺孔和插座方向将环形主板放到支承柱上。','各条镜内排线应留在板外，避免压进板底。');
  pair('patch',4,16,'揭下三张滚轮封片','沿镜筒一周找到 3 张 130K4，先记录每处位置，再逐一揭下。','第一个孔位于 24 mm 刻度附近。给三个孔编号，回装时按原位配对。',barrel,36,
    18,'贴回滚轮封片','把 3 张 130K4 分别贴回三个孔位，按第 18 页的定位线对齐。','确认贴片平整，不影响变焦环转动。');
  pair('rollerFix',4,16,'取出滚轮螺钉','从三个径向安装孔分别旋出 135NB，共 3 枚。','点“翻面”检查背侧的孔，保留螺钉与原滚轮的对应关系。',barrel,36,
    18,'锁紧滚轮螺钉','各装入 1 枚 135NB，共 3 枚。按 0.14 N·m 锁紧。','检查滚轮坐正，核对变焦操作时的间隙。');
  pair('roller',4,16,'按原位收纳滚轮','取出三个滚轮，分别记录位置和厚度。安装顺序按原位编号保留。','滚轮有 A 至 J 十档厚度。模型不指定实物所用档位。',barrel,39,
    18,'按位置还原滚轮','按拆前记录放回每个滚轮。第 18 页按由薄到厚列出 A 至 J 十档。','先核对位置，再确认配合间隙，不能将三个滚轮任意互换。');
  pair('unitFix',4,16,'卸下变焦环五枚螺钉','从卡口侧依次取出 5 枚 6A-17045FA。留意支承面旁的排线。','单独收好这五枚螺钉。前端滤镜环的四枚需用另一扭矩。',back,21,
    17,'固定变焦环总成','装回 5 枚 6A-17045FA，规定扭矩为 0.20 N·m。','再次确认标记对齐，排线不受挤压。');
  pair('zoomUnit',4,16,'分离变焦环总成','沿轴向移开 13A3D。留意穿过支承面的排线，记下指示线与菱形标记的相对位置。','此处到达手册的拆解边界。剩余光学部分按总成保留。',side,-108,
    17,'对正变焦环总成','将 13A3D 的白色指示线与镜筒上的菱形标记对齐，再套回总成。','核对第 17 页局部放大图，检查排线是否在指定位置。');

  const intro={id:'prepare',section:0,page:'11、25',title:'准备与记录',
    action:'拆动卡口前先记录 AF 精度。关机、取出电池，将镜头与相机分离，卸下遮光罩、滤镜和其他附件。',
    note:'使用洁净柔软的防静电工作垫。演示从裸镜开始，角度、行程与隐蔽尺寸为估计值。',angle:[.89,.43,0,0,62,182,162]};
  const core={id:'core',section:5,page:'8–9、16',title:'保留光学总成',
    action:'镜头维修手册在这里保留 LENS UNIT。下一步从变焦环总成开始回装。',
    note:'逐片展开依据专利示意，不属于尼康维修步骤。查看后点“返回教程”继续回装。',angle:[-.96,.85,0,0,62,179,158]};
  const tests=[
    {id:'afTest',section:11,page:'25–28',title:'复查 AF 精度',angle:intro.angle,
      action:'按第 25–26 页恢复测试条件。使用三脚架、无频闪照明和对焦标板，关闭 AF 微调和机身防抖，使用全开光圈、AF-S 与中央单点。',
      note:'从无穷远重新对焦并拍摄，对照拆前记录。模型无法替代实拍检测。'},
    {id:'ringTest',section:11,page:'29–30',title:'检查控制环响应',angle:rear,
      action:'在机身的 f2 自定义控制（拍摄）中查看控制环分配。转动控制环，确认对焦、光圈、曝光补偿或 ISO 中对应的项目有响应。',
      note:'以光圈为例，选择 A 或 M 档检查数值变化。镜头的实际阻尼和响应需在实物上确认。'}
  ];
  const steps=[intro,...remove,core,...refit,...tests];
  const order=new Map(remove.map((p,i)=>[p.id,i]));
  const stage=new T.Group(), pieces=[];
  stage.name='24–120 mm service';
  stage.visible=false;
  root.add(stage);
  for(const m of parts) {
    if(!m.userData.lens||m.userData.joint==='Hood') continue;
    const info=m.userData.lensService||{step:'core'};
    if(info.step!=='core'&&!order.has(info.step)) throw Error('Unknown lens assembly '+m.name);
    const paint=m.userData.serviceGlass||studio.materials[m.userData.finish]||m.userData.ink;
    const copy=new T.Mesh(m.geometry,paint);
    copy.name=m.name;
    copy.renderOrder=m.renderOrder;
    copy.userData.lensService=info;
    const matrix=rest.get(m);
    matrix.decompose(copy.position,copy.quaternion,copy.scale);
    copy.updateMatrix();
    const center=new T.Box3().setFromBufferAttribute(m.geometry.attributes.position).getCenter(new T.Vector3());
    const flat=m.geometry,bent=flat.attributes.anchor?flat.clone():null;
    pieces.push({m:copy,flat,bent,base:paint,info,rest:matrix,center,world:center.clone().applyMatrix4(matrix)});
    stage.add(copy);
  }
  const smooth=(t,a=0,b=1)=>T.MathUtils.smoothstep(t,a,b);
  const vec=new T.Vector3(), travel=new T.Matrix4();
  const delta=(x,y,z)=>new T.Matrix4().makeTranslation(x,y,z);
  const spin=(p,axis,r)=>delta(p.x,p.y,p.z).multiply(new T.Matrix4().makeRotationAxis(axis,r))
    .multiply(delta(-p.x,-p.y,-p.z));
  const axial=new T.Vector3(0,0,1);
  const mount=new Set(['mount','mountSet','seal']);
  const callouts={label:'137SN',tape:'135MZ',filter:'135KM',zoomRubber:'135MX',focusRubber:'135MW',
    rearCover:'135L0',mount:'130ZR',seal:'127FD',mountShim:'垫片',name:'13A3E',control:'137S5',
    contact:'128UJ',pcb:'主板',zoomUnit:'13A3D'};
  function setup(step,pin) {
    const {id}=step;
    const isolated=id==='seal'||id==='mountSet';
    const at=id==='core'?remove.length:(order.get(id)??-1);
    const marks=new Set();
    const moving=[];
    for(const p of pieces) {
      const {m,info}=p, part=info.step;
      const ringSet=mount.has(part);
      const flex=part==='flex', lead=part==='name'&&info.angle===34;
      const release=info.lock&&(info.angle===34?'name':info.angle===90?'contact':'flex');
      const locked=id===release;
      p.unlatched=release&&at>order.get(release);
      p.selected=Boolean(step.move)&&(part===id||(id==='mount'&&ringSet)||(id==='label'&&part==='tape')||locked);
      p.openCable=flex&&at>order.get('flex');
      p.withZoom=flex&&(info.angle===188||info.angle===352);
      p.pastBoard=at>order.get('pcb');
      p.lead=lead;
      p.locked=locked;
      m.visible=id==='tape'?(part==='label'||part==='tape'):isolated?ringSet&&(part==='mount'||order.get(part)>=at):
        part==='core'||flex||order.get(part)>=at&&(!ringSet||at<=order.get('mount'));
      if(p.withZoom&&at>order.get('zoomUnit')) m.visible=false;
      if(!m.visible) continue;
      m.geometry=p.flat;
      p.rest.decompose(m.position,m.quaternion,m.scale);
      if(p.openCable||p.unlatched||p.selected&&step.move) moving.push(p);
      if(id==='tape'&&m.name==='137SN | locating boss') pin(m,p.center,'定位柱');
      if(id==='filter'&&m.name==='Barrel hood index') pin(m,p.center,'指示点');
      if(id==='filter'&&m.name==='Core | filter register') pin(m,new T.Vector3(0,33.57,109.54),'对位标记');
      if(id==='zoomUnit'&&m.name==='Barrel focal index') pin(m,p.center,'指示线');
      if((id==='zoomUnit'||id==='core')&&m.name==='Core | diamond index')
        pin(m,p.center,'对位标记');
      if(!p.selected||!step.move||locked) continue;
      const basis=m.geometry.attributes.position;
      if(info.screw&&part===id) {
        pin(m,new T.Vector3(0,.45,0),info.code);
      } else if(info.axis&&part===id) {
        const pos=p.center.clone();
        if(id==='patch'||id==='sheets') pos.set(info.axis[0]*37,info.axis[1]*37,pos.z);
        pin(m,pos,info.code);
      } else if((flex||lead)&&m.name.endsWith(' polyimide')) {
        pin(m,vec.fromBufferAttribute(basis,0).clone(),lead?'排线':'');
      } else if(part===id) {
        let code=callouts[id];
        if(id==='controlShims') code=info.key.endsWith('washer')?'135TB':'调整垫圈';
        if(!code||marks.has(code))continue;
        if(id==='pcb'&&!m.name.endsWith(' substrate')||id==='name'&&info.key!=='p102') continue;
        if(id==='zoomUnit'&&info.key!=='lens/zoomDrum')continue;
        marks.add(code);
        const pos=p.center.clone();
        // Pin the material surface of a ring rather than its empty centre.
        if(Math.hypot(p.world.x,p.world.y)<2) {
          let best=-Infinity;
          for(let i=0;i<basis.count;i++) {
            const q=vec.fromBufferAttribute(basis,i).applyMatrix4(p.rest);
            const score=id==='zoomUnit'?q.x+.2*q.y+.54*q.z:
              q.x*.46+q.y*.75+(step.move<0?-.56:.56)*q.z;
            if(score>best){best=score;pos.fromBufferAttribute(basis,i);}
          }
        }
        pin(m,pos,code);
      }
    }
    return moving;
  }
  function pose(p,step,value) {
    const {info,world,m,rest}=p, {id,move}=step;
    let t=step.returning?1-value:value;
    if(id==='flex' && !p.unlatched) {
      const slot=[188,162,301,352].indexOf(info.angle);
      t=T.MathUtils.clamp((t-slot*.18)/.46,0,1);
    }
    const angle=(info.angle||0)*Math.PI/180;
    const axis=new T.Vector3(Math.cos(angle),Math.sin(angle),0);
    const shift=(d,dir=axial)=>travel.makeTranslation(d*dir.x,d*dir.y,d*dir.z);
    if(p.openCable) {
      const clearance=id==='pcb'?smooth(t,.42,.89):Number(p.pastBoard);
      shift(1.87-(p.withZoom?1.87:4.03)*clearance,axis);
      if(p.withZoom&&id==='zoomUnit') travel.elements[14]=move*t;
    } else if(p.locked||p.unlatched) {
      const f=p.unlatched?1:smooth(t,0,.28), pivot=world.clone().addScaledVector(axis,.29);
      pivot.z+=.175;
      travel.copy(spin(pivot,new T.Vector3(-axis.y,axis.x,0),-1.12*f));
      if(id==='pcb') travel.elements[14]+=move*t;
    } else if(id==='flex') shift(1.87*smooth(t,.26,1),axis);
    else if(info.screw&&info.step===id) {
      const v=vec.fromArray(info.axis), progress=smooth(t,0,.73);
      shift(info.length*progress+(move-info.length)*smooth(t,.67,1),v);
      travel.multiply(spin(world,v,progress*Math.PI*5));
    } else if(id==='name'||id==='contact') {
      const lead=p.lead||info.angle===90;
      shift(move*smooth(t,.43,1));
      if(lead) travel.setPosition(vec.copy(axis).multiplyScalar(1.8*smooth(t,.23,.45)).setZ(move*smooth(t,.43,1)));
    } else if(info.axis&&info.step===id) shift(move*t,vec.fromArray(info.axis));
    else if(id==='seal'||id==='zoomRubber'||id==='focusRubber') {
      const stretch=id==='seal' ? .014 : .09;
      const k=1+stretch*smooth(t,0,.23)*(1-smooth(t,.84,1));
      shift(move*smooth(t,.23,.92)).multiply(new T.Matrix4().makeScale(k,k,1));
    } else if(id==='controlShims') {
      const fixed=info.key.endsWith('washer');
      shift(fixed?(move+21)*smooth(t,.36,1):move*smooth(t,0,.65));
    } else shift(move*t);
    if(p.bent) {
      // Cancel radial movement at the fixed tail. Both layers follow the same section weights.
      const g=m.geometry=p.bent, pos=g.attributes.position;
      const {anchor,position}=p.flat.attributes;
      const slide=axis.x*travel.elements[12]+axis.y*travel.elements[13];
      for(let i=0;i<pos.count;i++) pos.setX(i,position.getX(i)-anchor.getX(i)*slide);
      pos.needsUpdate=true;
      g.computeVertexNormals();
      g.boundingBox=g.boundingSphere=null;
    }
    m.matrix.multiplyMatrices(travel,rest);
    m.matrix.decompose(m.position,m.quaternion,m.scale);
  }
  return {steps,sections,stage,pieces,setup,pose};
}
