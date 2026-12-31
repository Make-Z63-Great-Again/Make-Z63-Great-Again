// Nikon WO2022259649A1, Example 5, Fig. 9 / Table 5. Zoom endpoints, infinity focus.
// https://patents.google.com/patent/WO2022259649A1/ja
// https://www.photonstophotos.net/GeneralTopics/Lenses/OpticalBench/Data/WO2022-259649_Example05P.txt
// The association with the retail lens is an attribution, not a manufacturer-confirmed prescription.
function buildOptics(T, walls) {
  // Signed radius, following thickness or air gap, refractive index, clear diameter (mm).
  const surfaces = [
    null,
    [61.204, 1.8, 1.90366, 56.53],
    [43.5, 9.29, 1.618, 50.84],
    [599.325, 1.525, 0, 50.84],
    [8892.243, 1.4, 1.77503, 39.76],
    [21.486, 7.77, 0, 29.88],
    [-67.187, 1.5, 1.834, 29],
    [139.906, 0.23, 0, 29],
    [60.17, 4.73, 1.85451, 27.5],
    [-60.17, 1.96, 0, 27.5],
    [-27.165, 1.1, 1.49782, 25.72],
    [-128.171, 24.145, 0, 28.03],
    [null, 0.88, 0, 12.587],
    [34.508, 3.66, 1.59306, 27.36],
    [131.359, 0.2, 0, 27.36],
    [51.576, 2.03, 1.618, 28.1],
    [76.388, 9.007, 0, 28.1],
    [33.398, 5.6, 1.49782, 27.96],
    [-112.939, 1.45, 0, 27.96],
    [51.317, 1.1, 1.90043, 27.16],
    [17.933, 6.55, 1.49782, 24.62],
    [1939.354, 6.277, 0, 24.62],
    [-28.1, 1.1, 1.78472, 24.16],
    [-52.294, 0.2, 0, 26.64],
    [156.708, 4.09, 1.7725, 28.24],
    [-53.421, 2, 0, 28.24],
    [-214.076, 3.8, 1.55332, 29.9],
    [-36.775, 9.107, 0, 29.9],
    [-43.094, 1.3, 1.77503, 29.65],
    [37.433, 3.6, 1.92286, 34.52],
    [81.956, 13.555, 0, 34.52],
  ];
  const aspheres = {
    4: [0.00000678, -9.11e-9, 2.14e-11, -6.61e-15, -7.48e-17, 1.46e-19],
    13: [-0.00000733, 1.12e-9, -3.78e-12, -5.24e-15],
    27: [0.0000169, -8.63e-9, 5.71e-12, -9.88e-15],
    28: [0.00000241, 1.5e-9, -1.37e-10, 6.99e-13, -1.28e-15, -1.88e-19],
  };
  const elements = [
    [1, 1, "G"],
    [2, 1, "G"],
    [4, 2, "AS"],
    [6, 3, "G"],
    [8, 4, "G"],
    [10, 5, "ED"],
    [13, 6, "AS"],
    [15, 7, "G"],
    [17, 8, "ED"],
    [19, 9, "G"],
    [20, 9, "ED"],
    [22, 10, "G"],
    [24, 11, "G"],
    [26, 12, "AS-ED"],
    [28, 13, "AS"],
    [29, 13, "G"],
  ];
  // +Z faces the subject. Z mount flange to image plane is 16 mm.
  const vertex = [];
  let distance = -16;
  for (let i = 30; i >= 1; i--) {
    distance += surfaces[i][1];
    vertex[i] = distance;
  }
  function surfaceZ(i, r) {
    const [R, , , diameter] = surfaces[i];
    const q = Math.min(r, diameter * 0.5) ** 2;
    let sag = q / (R * (1 + Math.sqrt(1 - q / (R * R))));
    if (aspheres[i]) sag += aspheres[i].reduceRight((sum, a) => sum * q + a, 0) * q * q;
    return vertex[i] - sag;
  }
  const assembly = new T.Group(),
    section = new T.Group();
  const glassColor = { G: 0xb6d5e0, ED: 0xf8db64, AS: 0x68bce7, "AS-ED": 0xf19d45 };
  const tau = 2 * Math.PI;
  function turn(profile, mat, name, angle = tau) {
    const geo = new T.LatheGeometry(
      profile.map(([r, h]) => new T.Vector2(r, h)),
      angle === tau ? 96 : 48,
      0,
      angle,
    );
    geo.rotateX(Math.PI / 2);
    if (angle === Math.PI) geo.rotateZ(Math.PI);
    const part = new T.Mesh(geo, mat);
    part.name = name;
    return part;
  }
  function crossSection(profile, color, side) {
    const path = new T.Shape(profile.map(([r, h]) => new T.Vector2(h, side * r)));
    const geo = new T.ShapeGeometry(path);
    geo.rotateY(-Math.PI / 2);
    const fill = new T.Mesh(geo, new T.MeshBasicMaterial({ color, side: T.DoubleSide }));
    fill.position.x = 0.02;
    slice(fill);
    const outline = new T.BufferGeometry().setFromPoints(
      profile.map(([r, h]) => new T.Vector3(0.05, side * r, h)),
    );
    slice(new T.Line(outline, new T.LineBasicMaterial({ color: 0x10222b })));
  }
  function housing(profile, name, color = 0x252c34) {
    const mat = new T.MeshBasicMaterial({ color: 0x0c0e12, side: T.DoubleSide });
    const shell = turn(profile, mat, name);
    if (name === 'Cell 15' || name === 'Cell 16') shell.userData.finish = 'retainer';
    opticalPart(shell);
    slice(
      turn(profile, new T.MeshBasicMaterial({ color: 0x0f151b, side: T.DoubleSide }), name, Math.PI),
    );
    for (const side of [-1, 1]) crossSection(profile, color, side);
  }
  // The patent lists the wide and telephoto stops at infinity. Rows are axial travel from
  // the wide position (mm), from front to rear, then the stop diameter. The intermediate
  // positions are estimates fitted to the paraxial image plane at equal log-focal intervals.
  const motion = [
    [0, 0, 0, 0, 0, 0, 0, 12.587],
    [5.5, 1.122, 3.305, 3.305, 2.248, 1.510, 3.305, 13.63],
    [11, 2.198, 6.746, 6.746, 4.797, 3.622, 6.746, 14.66],
    [16.5, 3.139, 10.248, 10.248, 7.675, 6.298, 10.248, 15.66],
    [22, 4.086, 13.536, 14.141, 10.416, 8.733, 13.536, 16.72],
    [27.499, 5.013, 16.729, 18.194, 13.195, 11.229, 16.729, 17.83],
    [32.999, 5.931, 19.834, 22.347, 16.011, 13.784, 19.834, 18.97],
    [38.499, 6.858, 22.859, 26.559, 18.853, 16.378, 22.859, 20.14],
    [43.999, 7.807, 25.816, 30.794, 21.711, 18.998, 25.816, 21.35],
    [49.499, 8.789, 28.72, 35.018, 24.575, 21.629, 28.72, 22.59],
    [54.999, 9.816, 31.591, 39.198, 27.435, 24.258, 31.592, 23.867],
  ];
  const names = ['Extension', 'Optical unit 2', 'Optical unit 3', 'Optical unit 4',
    'Optical unit 5', 'Optical unit 6', 'Optical unit 7'];
  let unit = -1;
  function slice(...pieces) {
    for (const p of pieces) p.userData.unit = unit;
    section.add(...pieces);
  }
  function opticalPart(p) {
    p.userData.joint = names[unit] || 'Lens';
    assembly.add(p);
  }
  // Each cell travels with its own optical block. A pair of stepped shrouds encloses
  // the changing air space without stretching the glass or showing empty radial gaps.
  for (const [i, [block, a, b, r, s, outer]] of [
    [-1, -4.8, 3.8, 17.9, 18.15, 20.7],
    [-1, 3.8, 51, 18.15, 18.15, 20.68],
    [-1, 51, 91, 21.66, 21.66, 29.97],
    [-1, 91, 103.05, 21.66, 21.66, 30.02],
    [6, -4.66, 5.36, 17.31, 17.35, 17.83],
    [5, 13, 15.8, 15.19, 15.19, 17.8],
    [4, 18.48, 24, 14.34, 14.34, 17.85],
    [3, 28.61, 43.83, 14.31, 14.37, 17.81],
    [2, 51.54, 58.49, 14.24, 14.24, 17.78],
    [1, 83.23, 91.31, 14.97, 14.97, 21.42],
    [1, 91.31, 102.67, 20.17, 20.17, 21.42],
    [0, 80.52, 103.32, 30.34, 30.34, 37.42],
    [0, 103.32, 106, 28.48, 28.7, 37.42],
    [0, 106, 109.72, 28.7, 30, 37.42],
    [0, 111, 114, 30, 36.7, 39.4],
    [0, 114, 118, 36.7, 38.5, 39.4],
  ].entries()) {
    unit = block;
    const wall = i===2 ? [[28.45,a],[28.45,70.75],[29.72,70.75],[outer,71.02],
      [outer,72.32],[29.69,72.5],[29.69,72.91],[outer,73.08],[outer,b]] : [[outer,a],[outer,b]];
    housing([[r,a],...wall,[s,b],[r,a]],"Cell " + (i + 1),i % 2 ? 0x323b44 : 0x222a34);
  }
  for (let i = 0; i < 5; i++) {
    const h = 114.4 + i * 0.7,
      r = 36.6 + i * 0.3;
    housing(
      [
        [r, h],
        [r + 0.8, h - 0.3],
        [r + 0.8, h + 0.27],
        [r, h],
      ],
      "Thread " + i,
      0x6d7781,
    );
  }
  for (const [block, wall] of walls) {
    unit = block;
    slice(turn(wall, new T.MeshBasicMaterial({ color: 0x14191e, side: T.DoubleSide }), 'Sliding wall', Math.PI));
    for (const side of [-1, 1]) crossSection(wall, 0x69737c, side);
  }
  // The entrance pupil moves as the first two groups refract the view of the stop.
  // Each row shares the axial position, surface curvature, index ratio and clear radius
  // with the solid lenses. Reflections use a studio approximation at the local normal.
  const blocks = [3, 11, 16, 21, 25, 27, 30];
  const rayPath = surfaces.slice(1).map(([r, , n, dia], i) =>
    new T.Vector4(vertex[i + 1], r ? 1 / r : 0, (surfaces[i]?.[2] || 1) / (n || 1), dia / 2));
  const pupilPhase = { value: 0 };
  // Use the same even-asphere polynomial and its derivative as the mesh tessellation.
  function polynomial(a) {
    return a.reduceRight((v, k) => '(' + k.toExponential() + ' + q * ' + v + ')', '0.');
  }
  const corrections = Object.entries(aspheres).map(([i, coeff]) =>
    'if (j == ' + (i - 1) + ') { sag += q*q*' + polynomial(coeff) +
    '; slope += q*' + polynomial(coeff.map((a, k) => (4 + 2*k)*a)) + '; }').join('\n');
  const vs = `varying vec3 N,V,axis; varying float h;
    #ifdef ENTRANCE
      varying vec3 rayStart, rayDir, basisX, basisY;
    #endif
    void main(){
      N=normalMatrix*normal;axis=normalMatrix[2];
      vec4 p=modelViewMatrix*vec4(position,1.);
      #ifdef ENTRANCE
        rayStart=position;rayDir=p.xyz*mat3(modelViewMatrix);basisX=normalMatrix[0];basisY=normalMatrix[1];
      #endif
      V=-p.xyz;h=length(position.xy);gl_Position=projectionMatrix*p;
    }`;
  const fs = `varying vec3 N,V,axis; varying float h; uniform float rad,depth,lit;
    #ifdef EXPLODED_VIEW
    uniform float separation;
    #endif
    uniform sampler2D studioLight;
    #ifdef ENTRANCE
    varying vec3 rayStart, rayDir, basisX, basisY;
    uniform vec4 path[30];
    uniform float phase;
    vec3 traceGlass(){
      vec3 p=rayStart, ray=normalize(rayDir), light=vec3(.018,.021,.019);
      mat3 basis=mat3(basisX,basisY,axis);
      vec3 incident=vec3(ray.xy,-ray.z);
      for(int j=0;j<30;j++){
        vec4 s=path[j];
        if(ray.z>-.04) break;
        float z=(s.x-p.z)/ray.z;
        vec2 xy=p.xy+ray.xy*z;
        float slope=0.;
        // Solve the surface intersection from the tangent plane, including aspheres.
        for(int k=0;k<2;k++){
          float q=min(dot(xy,xy),s.w*s.w);
          float denom=sqrt(max(.001,1.-s.y*s.y*q));
          float sag=q*s.y/(1.+denom); slope=s.y/denom;
          ${corrections}
          float residual=p.z+ray.z*z-s.x+sag;
          z-=residual/min(-.04,ray.z+slope*dot(xy,ray.xy));
          xy=p.xy+ray.xy*z;
        }
        p+=ray*z;
        float r=length(p.xy), ratio=r/s.w;
        if(j==11){
          // The nine circular leading edges overlap in the same planes as the leaf meshes.
          float a=mod(atan(p.y,p.x)-phase+.34906585,.6981317)-.34906585;
          float b=20.-s.w;
          float edge=sqrt(r*r+b*b+2.*r*b*cos(a))-20.;
          if(edge>0.){
            // Continue the visible arc of each overlapping blade away from the pupil corner.
            float arc=acos(clamp((400.-r*r-b*b)/(2.*r*b),-1.,1.));
            float width=.6981317, u=mod(a-arc,width);
            float lip=min(u,width-u)*r;
            float blade=.074+.047*u/width+.062*exp(-lip*18.)+.084*exp(-edge*14.);
            float azimuth=atan(p.y,p.x)-u;
            blade*=.81+.19*cos(azimuth+1.2);
            light+=vec3(.85,.9,1.)*blade;break;
          }
          continue;
        }
        vec3 n=normalize(vec3(p.xy*slope,1.));
        vec3 bounce=reflect(ray,n);
        vec3 v=normalize(basis*(bounce-.74*incident)+vec3(0.,0.,.74));
        float l=pow(max(0.,dot(v,normalize(vec3(-.83,.38,.46)))),6.);
        float right=pow(max(0.,dot(v,normalize(vec3(.57,-.43,.63)))),12.);
        float fade=1./(1.+.23*float(j));
        if(ratio>1.){
          float bevel=exp(-28.*(ratio-1.));
          float side=dot(normalize(p.xy),vec2(.78,-.63));
          float box=(.14+.86*pow(abs(side),1.65));
          light+=vec3(.68,.75,.82)*fade*(.019+box*(.72*exp(-10.*(ratio-1.))+.52*bevel));
          break;
        }
        vec2 uv=vec2(.5+atan(v.z,v.x)*.15915494,.5+asin(clamp(v.y,-1.,1.))*.31830989);
        float gain=texture2D(studioLight,uv).g;
        float strip=pow(max(0.,dot(v,normalize(vec3(-.51,.22,.76)))),31.);
        float fleck=pow(max(0.,dot(v,normalize(vec3(.28,.05,.84)))),54.);
        vec3 tint=j==0?vec3(1.,.448,.488):j==1?vec3(.81,.72,.67):j==2?vec3(.42,.62,.89):
            mix(vec3(.009,.21,.28),vec3(.28,.32,.025),.5+.5*sin(2.38*float(j)));
        float edge=smoothstep(.24,1.,ratio);
        float value=(.019+.377*edge)*(l+.048*right)+.037*gain/(gain+4.);
        if (j>0 && j<6){
          vec2 xy=p.xy/max(.001,r);
          float k=dot(xy,vec2(-.75,.661));
          float peak=smoothstep(.52,1.,abs(k));
          float band=smoothstep(.775,.991,ratio);
          light+=vec3(.56,.66,.73)*fade*peak*band*(k<0. ? .28 : .38);
        }
        if(j==0)value+=.086*strip;
        if(j>2)value+=.17*fleck+.07*strip;
        if (j==1 || j==3 || j==4) {
          float sheen=pow(max(0.,dot(v,normalize(vec3(-.56,.48,.63)))),13.);
          light+=vec3(.32,.41,.45)*edge*sheen;
        }
        if (j==6 || j==14) {
          float gold=pow(max(0.,dot(v,normalize(vec3(-.217,.046,.82)))),77.);
          float violet=pow(max(0.,dot(v,normalize(vec3(.186,-.41,.8)))),46.);
          light+=vec3(.236,.241,.011)*gold+vec3(.069,.021,.101)*violet;
        }
        light+=tint*value*fade;
        ray=refract(ray,n,s.z);
      }
      return pow(light/(1.+.23*light),vec3(1.25));
    }
    #endif
    void main(){
      #ifdef EXPLODED_VIEW
        vec3 Nw=normalize(N), eye=normalize(V);
        float grazing=1.-abs(dot(Nw,eye));
        float bevel=smoothstep(.949,1.,h/rad);
        vec3 ref=reflect(-eye,Nw);
        float band=smoothstep(.72,.98,abs(dot(ref,normalize(vec3(-.37,.84,.46)))));
        float pane=smoothstep(.71,.97,dot(ref,normalize(vec3(.61,.29,.7))));
        float fresnel=pow(grazing,2.2);
        vec3 tint=mix(vec3(.1,.56,.59),vec3(.45,.46,.85),.46+.41*sin(depth*1.59+fresnel));
        vec3 surface=mix(.49*tint,vec3(.78,.94,1.),.43*band+.35*pane+.52*bevel+.24*fresnel);
        float fade=smoothstep(.01,.23,separation);
        float alpha=.15+bevel*.49+fresnel*.44+.25*band+.33*pane;
        if(fade>0.){
          gl_FragColor=vec4(surface,mix(.03,alpha,fade)*(gl_FrontFacing?1.:.61));return;
        }
      #endif
      #ifdef ENTRANCE
        if(lit>.5 && dot(N,axis)>.24 && rayDir.z<0.){
          gl_FragColor=vec4(traceGlass(),1.);return;
        }
      #endif
      vec3 n=normalize(N),v=normalize(V);
      vec3 direction=reflect(-v,n);
      float edge=1.-abs(dot(n,v));
      float rim=smoothstep(.954,1.,h/rad);
      float light=max(0.,dot(direction,normalize(vec3(-.52,.71,.46))));
      float box=smoothstep(.95,.98,light);
      float strip=pow(max(0.,dot(direction,normalize(vec3(.6,-.46,.69)))),38.);
      vec3 coating=mix(vec3(.20,.54,.56),vec3(.43,.32,.61),.5+.5*sin(depth*2.4));
      vec3 color=mix(coating,vec3(.86,.975,1.),.7*box);
      float sky=pow(max(0.,dot(direction,normalize(vec3(-.88,.28,-.35)))),14.);
      color+=vec3(.14,.17,.13)*sky;
      float glint=pow(light,14.)*.36+box*.56+strip*.37;
      float opacity=.008+.025*edge+rim*.17+glint*.72+sky*.32;
      if(lit>.5){
        // Coated reflections are evaluated on both curved surfaces of each lens.
        vec2 uv=vec2(.5+atan(direction.z,direction.x)*.15915494,.5+asin(clamp(direction.y,-1.,1.))*.31830989);
        vec3 softbox=texture2D(studioLight,uv).rgb;
        float energy=softbox.g/(softbox.g+5.);
        // A strip light sweeps across the meniscus. Each deeper surface catches it at a different angle.
        vec3 reflectedAxis=reflect(-v,normalize(axis));
        vec3 sweep=normalize(direction-.77*reflectedAxis+vec3(0.,0.,.77));
        float left=pow(max(0.,dot(sweep,normalize(vec3(-.83,.28,.45)))),5.);
        float right=pow(max(0.,dot(sweep,normalize(vec3(.59,-.47,.65)))),9.);
        float arc=smoothstep(.24,1.,h/rad);
        vec3 coat=depth<.5 ? vec3(.99,.58,.66) : depth<1.5 ? vec3(.63,.78,.87)
          : mix(vec3(.12,.62,.54),vec3(.63,.65,.12),.5+.5*sin(2.4*depth+3.*edge));
        color=mix(.32*coat,coat,left+.35*right)+vec3(.23,.27,.3)*energy;
        opacity=.003+.022*edge+.05*rim+.08*energy+(.08+.83*arc)*(left+.29*right);
      }
      gl_FragColor=vec4(color,opacity*(gl_FrontFacing?1.:.45)*mix(.88,.28,depth/16.));
    }`;
  const glassParts = [];
  for (const [i, [first, group, type]] of elements.entries()) {
    const radius = Math.max(surfaces[first][3], surfaces[first + 1][3]) / 2;
    const profile = [];
    if (i > 0) {
      const previous = elements[i - 1][0] + 1;
      const span = Math.min(radius, Math.max(surfaces[previous - 1][3], surfaces[previous][3]) / 2);
      for (let k = 0; k <= 64; k++) {
        const r = (span * k) / 64;
        if (surfaceZ(previous, r) < surfaceZ(first, r) - 1e-6)
          throw Error("Intersecting elements at " + first);
      }
    }
    // Cemented pairs share the same sampled profile up to the smaller clear radius.
    const common = Math.min(...elements.filter(e => e[1] === group)
      .map(([j]) => Math.max(surfaces[j][3], surfaces[j+1][3]) / 2));
    const radii = Array.from({length:33}, (_,j) => common*j/32);
    const rim = Math.ceil((radius-common)*32/common);
    for (let k=1; k<=rim; k++) radii.push(common+(radius-common)*k/rim);
    // Show a nominal 2 μm bond line so coincident faces do not flicker in the 3D view.
    const bond = elements[i+1]?.[1] === group ? .002 : 0;
    for (const r of radii) {
      const front = surfaceZ(first, r),
        rear = surfaceZ(first + 1, r) + bond;
      if (!(front > rear)) throw Error("Invalid thickness on element " + (i + 1));
      profile.push([r, rear]);
    }
    for (const r of radii.reverse()) profile.push([r, surfaceZ(first, r)]);
    const m = new T.ShaderMaterial({
      defines: i ? {} : { ENTRANCE: 1 },
      vertexShader: vs,
      fragmentShader: fs,
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      uniforms: {
        studioLight: { value: null },
        ...(i ? {} : { path: { value: rayPath }, phase: pupilPhase }),
        lit: { value: 0 },
        rad: { value: radius },
        depth: { value: i },
      },
    });
    const name =
      "G" + String(group).padStart(2, "0") + " · E" + String(i + 1).padStart(2, "0") + " · " + type;
    const element = turn(profile, m, name);
    element.userData.ior = surfaces[first][2];
    element.renderOrder = 20 - i;
    unit = blocks.findIndex(last => first < last);
    opticalPart(element);
    glassParts.push(element);
    const half = turn(
      profile,
      new T.MeshBasicMaterial({
        color: glassColor[type],
        transparent: true,
        opacity: 0.29,
        side: T.DoubleSide,
      }),
      name,
      Math.PI,
    );
    slice(half);
    for (const side of [-1, 1]) crossSection(profile, glassColor[type], side);
  }
  // Surface 12 is the aperture stop. Leaf outlines and thickness are illustrative.
  unit = 2;
  const stop = vertex[12], opening = surfaces[12][3] * 0.5, guard = 12.26;
  housing(
    [
      [guard, stop - .69], [20.51, stop - .69], [20.51, stop + .93],
      [guard, stop + .93], [guard, stop + .47], [20.24, stop + .47],
      [20.24, stop - .06], [guard, stop - .06], [guard, stop - .69],
    ],
    "Iris carrier",
    0x616878,
  );
  // A circular leading edge pivots into the iris. Solve for the angle at the desired clear radius.
  const leaves = [], pivot = new T.Vector3(3.37, 14.28, 0), axis = new T.Vector3(0, 0, 1);
  const radius = 20, offset = radius - opening, a = pivot.length(), b = Math.hypot(pivot.x + offset, pivot.y);
  const hingeAngle = (d) => Math.acos((a * a + b * b - d * d) / (2 * a * b));
  const angle = (f) => hingeAngle(offset) - hingeAngle(radius - travel[7] * 2 / f);
  const shape = new T.Shape();
  shape.absarc(-offset, 0, radius, -0.24, 0.821, false);
  shape.quadraticCurveTo(4.6, 15.71, 10.82, 10.52);
  shape.quadraticCurveTo(13.54, 8.17, 13.57, 4.14);
  shape.quadraticCurveTo(12.45, -1.41, -offset + radius * Math.cos(0.24), -radius * Math.sin(0.24));
  shape.closePath();
  for (let i = 0; i < 9; i++) {
    const geo = new T.ExtrudeGeometry(shape, { depth: 0.042, bevelEnabled: false, curveSegments: 24 });
    const phase = (tau * i) / 9;
    // A narrow polished edge on each overlapping leaf catches light through the front elements.
    const pos = geo.attributes.position, colour = new Float32Array(pos.count * 3);
    for (let j = 0; j < pos.count; j++) {
      const distance = Math.hypot(pos.getX(j) + offset, pos.getY(j));
      const shade = (distance < radius + 0.02 ? 1.22 : 0.21) * (0.8 + 0.28 * Math.cos(phase * 4));
      colour.fill(shade, j * 3, j * 3 + 3);
    }
    geo.setAttribute("color", new T.BufferAttribute(colour, 3));
    geo.rotateZ(phase);
    geo.translate(0, 0, stop + 0.046 * i);
    const blade = new T.Mesh(geo, new T.MeshBasicMaterial({ color: [0x222730, 0x191e25, 0x12191f][i % 3] }));
    blade.name = "Diaphragm " + (i + 1);
    blade.userData.joint = blade.name;
    blade.userData.finish = "blade";
    leaves.push({ name: blade.name, center: pivot.clone().applyAxisAngle(axis, phase) });
    assembly.add(blade);
  }
  const indicators = [];
  for (const side of [-1, 1]) {
    const first = section.children.length;
    crossSection([[0, stop], [1, stop], [1, stop + .54], [0, stop + .54]], 0xe5e8ed, side);
    indicators.push([side, section.children.slice(first)]);
  }
  let travel = motion[0];
  function pose(focal, aperture, translate) {
    const t = T.MathUtils.clamp(Math.log(focal / 24) / Math.log(5) * 10, 0, 10);
    const k = Math.min(9, Math.floor(t)), w = t - k;
    travel = motion[k].map((a, i) => T.MathUtils.lerp(a, motion[k + 1][i], w));
    names.forEach((name, i) => translate(name, travel[i]));
    translate('Sleeve', travel[0] / 2);
    translate('Hood', travel[0]);
    for (const p of section.children) p.position.z = p.userData.unit === 8 ? travel[0] / 2 : travel[p.userData.unit] || 0;
    const pupil = travel[7] * 2 / aperture, turn = angle(aperture);
    const cx = pivot.x - (pivot.x + offset) * Math.cos(turn) + pivot.y * Math.sin(turn);
    const cy = pivot.y - (pivot.x + offset) * Math.sin(turn) - pivot.y * Math.cos(turn);
    pupilPhase.value = Math.atan2(-cy, -cx);
    rayPath.forEach((s, i) => { s.x = vertex[i + 1] + travel[blocks.findIndex(end => i < end)] - travel[0]; });
    rayPath[11].w = pupil;
    for (const [side, pieces] of indicators) for (const p of pieces) {
      p.position.y = side * pupil;
      p.scale.y = 14.4 - pupil;
    }
    section.position.z = -57 - travel[0] * .5;
    return { angle: turn, z: travel[2], distance: travel[0] };
  }
  return { assembly, section, glassParts, iris: { leaves, angle, pose } };
}
