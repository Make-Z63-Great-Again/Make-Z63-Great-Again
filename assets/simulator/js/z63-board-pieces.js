// V16-PCB.01 — original buildZ63Internals meshes, before any service motion. Units: mm.
function z63BoardPieces(meshes) {
  const byName = new Map(meshes.map(m => [m.name, m])), out = new Map();
  const size = g => (g.index || g.attributes.position).count;
  const part = (name, delta) => ({key: 'pcb/' + name, delta});
  const spread = (x,y,z) => [.7*(x+14), 1.23*(y+5), z];
  function whole(owner, ...names) {
    for (const name of names) {
      const m = byName.get(name);
      out.set(m, [{start:0, count:size(m.geometry), ...owner}]);
    }
  }
  // bar() appends a complete BoxGeometry per item, in construction order.
  function bars(name, owners, lengths=1) {
    const m = byName.get(name);
    let start = 0;
    out.set(m, owners.map((owner,i) => {
      const count = 36*(lengths[i] ?? lengths);
      if (!owner) throw Error('Unmatched '+name+' '+i);
      start += count;
      return {start:start-count, count, ...owner};
    }));
    if (start !== size(m.geometry)) throw Error('Changed batch: '+name);
  }
  function centers(name, make, n=1) {
    const g = byName.get(name).geometry, pos = g.attributes.position, step = 36*n;
    const owners = [];
    for (let i=0; i<size(g); i+=step) {
      let x=0, y=0;
      for (let j=i; j<i+step; j++) {
        const v = g.index ? g.index.getX(j) : j;
        x += pos.getX(v); y += pos.getY(v);
      }
      owners.push(make(Math.round(x/step*1000)/1000, Math.round(y/step*1000)/1000, owners.length));
    }
    bars(name, owners, n);
    return owners;
  }

  const board = part('laminate',[0,0,0]);
  for (const m of meshes) if (m.userData.internal === 'pcb') {
    const screw = m.name.includes('| screw ');
    whole(screw ? part(m.name, spread(m.position.x,m.position.y,-35)) : board, m.name);
  }
  for (const [face,s] of [['rear',-1],['front',1]]) {
    // banks() interleaves the pairs of solder ends across all four body batches.
    const bodies = new Map();
    for (const [type,z] of [['MLCC',9],['resistors',6],['inductors',15],['ferrites',12]]) {
      const name = face+' '+type;
      centers(name, (x,y,i) => {
        const p = part(name+' '+(i+1),spread(x,y,s*z));
        bodies.set(x+','+y,p);
        return p;
      });
    }
    centers(face+' solder fillets', (x,y) => bodies.get(x+','+y), 2);
    const small = centers(face+' small ICs', (x,y,i) => part(face+' IC '+(i+1),spread(x,y,s*18)));
    bars(face+' small IC leads',small,10);

    const chips = meshes.filter(m => m.userData.internal === face && /^(EXPEED|Memory|Shielded|IC |Power component|STM32F)/.test(m.name));
    const packages = centers(face+' package substrates', (x,y,i) => {
      const name = chips[i].name, p = part(name,spread(x,y,s*(i ? 24 : 31)));
      whole(p,name);
      return p;
    });
    bars(face+' pin one indices',packages);
    whole(packages[0], s>0 ? 'STM32 print' : 'EXPEED print');
    if (s>0) bars('Controller pins',[packages[0],packages[3],packages[5]],[40,28,16]);
  }

  const sockets = centers('FPC socket housings',(x,y,i) => part('FPC '+(i+1),spread(x,y,-23)));
  bars('FPC end caps',sockets,2);
  for (const name of ['FPC terminals','FPC socket feet'])
    bars(name,sockets,[19,15,52,37,6,29,35,12,34,30,6,12]);
  const locks = sockets.map(({delta:[x,y]},i) => part('FPC lock '+(i+1),
    [x+(i<2 ? 5 : 0), y+(i<2 ? 0 : i<8 ? 5 : -5), -32]));
  for (const [group,ids] of [['ivory',[0,4,6,7,8,9,11]],['dark',[1,5,10]],['black',[2]],['metal',[3]]])
    bars('FPC locks '+group,ids.map(i => locks[i]));
  whole(part('Harness',[-34,33,-27]),'Harness header','Harness pins');
  whole(part('Cell holder',[-33,-18,18]),'Backup cell | collar','Cell tabs');
  whole(part('Backup cell',[-39,-30,32]),'Backup cell | can','Backup cell | terminal','Cell polarity');
  whole(part('Inductor core',[27,-34,30]),'Inductor | ferrite surround');
  whole(part('Inductor coil',[18,-30,21]),'Inductor winding');

  const shells = [], tongues = [];
  for (const [name,y] of [['USB-C',21],['HDMI',0],['Accessory',-25]]) {
    const shell = part(name+' shell',[43,y,31]), tongue = part(name+' tongue',[31,y,24]);
    whole(shell,name+' | receptacle');
    whole(tongue,name+' | tongue');
    whole(part(name+' housing',[24,y,17]),name+' | housing');
    shells.push(shell); tongues.push(tongue);
  }
  bars('Connector tie downs',shells,2);
  for (const name of ['Port contact tails','Port contact fingers']) bars(name,tongues,[12,19,8]);

  for (const [name,s,dy] of [['SD',-1,-9],['CFexpress',1,14]]) {
    whole(part(name+' cage',[-41,dy,s*26]),name+' | spring cage');
    whole(part(name+' carrier',[-30,dy,s*16]),name+' | contact carrier',name+' solder tails',name+' terminal springs');
    const rails = [-1,1].map(e => part(name+' flange '+e,[-41,dy+e*5,s*20]));
    bars(name+' folded flanges',rails);
    bars(name+' ground legs',rails,3);
  }
  whole(part('CFexpress film',[-22,17,32]),'CFexpress | insulating film');
  whole(part('CFexpress tape',[-6,17,35]),'CFexpress | tape seam');
  if (out.size !== meshes.length) throw Error('Changed PCB mesh set');
  return out;
}
