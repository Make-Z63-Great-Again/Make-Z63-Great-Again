function cardFinishes(finish) {
  return {
    cardFoil: finish("CFexpress satin face", 0xc8c7ca, -.09, .83, "alloy", 12, 3.7, 1.05),
    cardRim: finish("CFexpress end cap", 0x414044, -.08, .27, "poly", 21, 1.6, .32),
    cardSpring: finish("Stamped spring steel", 0x8d8b88, -.11, .81, "alloy", 16, 2.4, .56),
  };
}

// The capture is monochrome. A logarithmic radiance channel preserves the bright softboxes.
function createStudio(T, scene, renderer, redraw) {
  const capture = atob(Z63_FINISHES.light);
  const bytes = new Uint16Array(capture.length * 4);
  for (let i = 0; i < capture.length; i++) {
    const l = T.DataUtils.toHalfFloat(2 ** ((capture.charCodeAt(i) - 140) / 10));
    bytes.set([l, l, l, 15360], i * 4);
  }
  const panorama = new T.DataTexture(bytes, 512, 256, T.RGBAFormat, T.HalfFloatType);
  panorama.mapping = T.EquirectangularReflectionMapping;
  panorama.minFilter = panorama.magFilter = T.LinearFilter;
  panorama.needsUpdate = true;
  const lamps = new T.Group();
  scene.add(lamps);
  function light(x, y, z, tint, intensity) {
    const l = new T.DirectionalLight(tint, intensity);
    l.position.set(x, y, z);
    lamps.add(l);
    return l;
  }
  const key = light(-174, 268, 121, 0xfffcf9, 4.81);
  light(155, 175, -146, 0xfbfaff, 3.2);
  light(133, 90, 173, 0xfff9f4, .71);
  light(-220, 97, -94, 0xfffcf9, 2.45);
  light(15, -128, -130, 0xd7d9e0, .55);
  light(-164, 165, 154, 0xf9fcff, 2.09);
  light(-38, 246, 193, 0xfffefa, 1.37);
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -165, right: 165, top: 165, bottom: -165, near: 40, far: 610 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = 0.21;
  key.shadow.bias = -0.00013;
  const textures = {},
    loader = new T.TextureLoader();
  const ready = Promise.all(
    ["grip", "poly", "alloy", "shell"].map(async (id) => {
      const tile = await loader.loadAsync(Z63_FINISHES[id]);
      tile.wrapS = tile.wrapT = T.RepeatWrapping;
      tile.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      textures[id].value = tile;
      tile.needsUpdate = true;
    }),
  ).then(redraw);
  // Project along all three local axes at millimetre scale, including the contoured grip and thumb pad.
  function finish(name, base, roughness, metalness, id, span, strength, reflectivity = 0.58) {
    const m = new T.MeshStandardMaterial({
      color: base,
      roughness: id ? roughness + 0.5 : roughness,
      metalness,
      envMapIntensity: reflectivity,
    });
    m.name = name;
    if (!id) return m;
    const tile = (textures[id] ??= { value: null });
    const decl = "varying vec3 localPos, localN;\n";
    m.onBeforeCompile = (shader) => {
      shader.uniforms.tile = tile;
      shader.uniforms.span = { value: span };
      shader.uniforms.relief = { value: strength };
      shader.vertexShader =
        decl +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nlocalPos=position;localN=normal;",
        );
      shader.fragmentShader =
        decl +
        "uniform sampler2D tile;uniform float span,relief;uniform mat3 normalMatrix;\n" +
        shader.fragmentShader
          .replace(
            "#include <roughnessmap_fragment>",
            `
          vec3 p=localPos/span;
          vec3 n=normalize(localN);
          vec3 w=pow(abs(n),vec3(5.)); w/=max(0.00001,dot(w,vec3(1.)));
          vec4 xTex=texture2D(tile,p.zy,-.65),yTex=texture2D(tile,p.xz,-.65),zTex=texture2D(tile,p.xy,-.65);
          vec4 surface=w.x*xTex+w.y*yTex+w.z*zTex;
          float roughnessFactor=clamp(roughness+surface.b-.5,.095,.96);
          float grain=clamp(1.+(surface.a-.5)*relief,.16,1.9);
        `,
          )
          .replace(
            "#include <normal_fragment_maps>",
            `
          vec3 a=vec3(0.,xTex.g-.5,xTex.r-.5),b=vec3(yTex.r-.5,0.,yTex.g-.5),c=vec3(zTex.rg-.5,0.);
          vec3 d=a*w.x+b*w.y+c*w.z;
          normal=normalize(normal+normalMatrix*(d-n*dot(n,d))*relief);
        `,
          )
          .replace(
            "#include <opaque_fragment>",
            `#ifdef USE_COLOR
              grain*=.59*vColor.r;
            #endif
            float contrast=mix(.61,1.3,smoothstep(0.,.19,outgoingLight.g));
            outgoingLight*=contrast*grain/(1.+outgoingLight*(2.15-1.8*metalness));
            #include <opaque_fragment>`,
          );
    };
    m.customProgramCacheKey = () => "z63-surface";
    return m;
  }
  const materials = {
    ...cardFinishes(finish),
    ivory: finish("Inlaid paint", 0xe7e6e1, 0.39, 0.08),
    amber: finish("Battery catch", 0xd88515, 0.54, 0),
    blade: finish("Aperture blades", 0x1d2023, 0.52, 0.48, null, 0, 0, 0.1),
    shell: finish("Graphite top coat", 0x171718, -.224, .18, "shell", 34, 4.65, .30),
    grip: finish("Embossed black elastomer", 0x111112, -.142, 0, "grip", 77, 2.92, .19),
    poly: finish("Textured polycarbonate", 0x141516, 0.059, 0.045, "poly", 66, 2.6, 0.39),
    alloy: finish("Satin aluminium", 0x939394, 0.18, 0.88, "alloy", 24, 0.76, 0.65),
    control: finish("Black keycaps", 0x0d0e0f, -0.032, 0.08, "poly", 29, 0.95, 0.22),
    keycap: finish("Satin rear keys", 0x141415, -.146, .095, "poly", 22, 1.52, .29),
    selector: finish("Moulded selectors", 0x151516, -0.064, 0.08, "poly", 23, .93, 0.39),
    wheel: finish("Knurled dial", 0x151517, -0.343, 0.27, "shell", 36, 1.48, 0.5),
    covers: finish("Moulded port covers", 0x121314, 0.101, 0, "poly", 41, 2.1, 0.28),
    terminal: finish('Flexible connector covers', 0x141415, -.125, .025, 'shell', 24, 4.35, .24),
    rubber: finish("Rubber", 0x0d0e0e, .034, 0, "poly", 38, 1.78, .24),
    ribs: finish("Ribbed zoom and focus rings", 0x121314, 0.112, 0, "poly", 54, 1.49, 0.225),
    red: finish("Red trim", 0x96050f, 0.39, 0.07, null, 0, 0, 0.25),
    record: finish("Movie dot", 0xc41c0c, 0.35, 0, null, 0, 0, 0.32),
    dark: finish("Light baffle", 0x050607, 0.76, 0.7, null, 0, 0, 0.06),
    recess: finish('Deep recess', 0x020203, .91, .94, null, 0, 0, .018),
    frontCap: finish('Front keys', 0x181819, -.107, .068, 'poly', 11, 5.6, .23),
    frontPaint: finish('Front control surrounds', 0x1a1a1b, -.24, .175, 'shell', 23, 8.56, .40),
    back: finish('Monitor back', 0x202020, -.121, .16, 'shell', 36, 4.26, .34),
    plate: finish('Printed body label', 0x302f30, .52, .11, null, 0, 0, .19),
    panel: finish("LCD panel", 0x12191d, 0.26, 0.45, null, 0, 0, 0.15),
    screen: finish("Coated LCD", 0x080d11, 0.21, 0.63, null, 0, 0, 0.14),
    retainer: finish('Matte filter thread', 0x28292a, .47, .27, null, 0, 0, .32),
    barrel: finish('Black barrel coating', 0x101011, -.103, .22, 'poly', 46, 1.14, .24),
    assist: finish('AF illuminator', 0x313133, .41, .25, null, 0, 0, .39),
    glass: finish("Eyepiece lens", 0x070f14, 0.19, 0.78, null, 0, 0, 0.17),
    sensor: finish('Eye sensor cover', 0x191d26, .23, .27, null, 0, 0, .26),
    lamp: finish('Card lamp diffuser', 0x24262a, .31, .15, null, 0, 0, .29),
    socket: finish('Eyepiece frame', 0x171718, .049, .09, 'poly', 21, 1.8, .19),
    eyecup: finish('Eyecup elastomer', 0x101011, .132, 0, 'poly', 29, 3.05, .16),
    ocular: finish('Coated eyepiece', 0x060a0e, .17, .1, null, 0, 0, .075),
  };
  // Separate the two coating reflections as the viewer moves past the curved eyepiece.
  Object.assign(materials, bodyMountMaterials());
  materials.ocular.onBeforeCompile = s => {
    const vary = 'varying vec2 ocularPosition, eyeOffset;\n';
    s.vertexShader = vary + s.vertexShader.replace('#include <begin_vertex>',
      `#include <begin_vertex>
       ocularPosition = (position.xy - vec2(0., ${finderY})) / vec2(-8.2, 6.1);
       vec3 eye = normalize((cameraPosition - (modelMatrix * vec4(0.,${finderY},-54.27,1.)).xyz) * mat3(modelMatrix));
       eyeOffset = vec2(-eye.x,eye.y);`);
    s.fragmentShader = vary + s.fragmentShader.replace('#include <opaque_fragment>',
      `vec2 p = ocularPosition * vec2(1., .745);
       // Opposed softboxes recede into the eyepiece as the viewing angle changes.
       vec2 q = vec2(abs(p.x + eyeOffset.x * .72), p.y + eyeOffset.y * .46);
       float falloff = 1. - smoothstep(.48, .92, length(p * vec2(.74, 1.)));
       float strip = exp(-6.5 * length((q - vec2(.91, .04)) * vec2(1.16, .62)));
       float inner = 1. - smoothstep(.01, .42, length((q - vec2(.36, 0.)) * vec2(1., .72)));
       float glint = 0.;
       for (int i = 0; i < 3; i++) {
         float k = float(i);
         vec2 corner = abs(p + eyeOffset * (.39 + .13 * k)) - vec2(.22 + .17 * k, .072 + .106 * k);
         float d = length(max(corner, 0.)) - .245;
         glint += exp(-146. * abs(d)) * smoothstep(.23, .67, q.x);
       }
       vec3 coating = vec3(1., .76, .32) * (.192 * strip + .008 * inner + .023 * glint);
       outgoingLight = .22 * outgoingLight + coating * (.18 + falloff);
       #include <opaque_fragment>`);
  };
  materials.frontCap.vertexColors = true;
  materials.back.vertexColors = true;
  materials.ribs.vertexColors = true;
  materials.blade.vertexColors = true;
  const hood = materials.poly.clone();
  hood.onBeforeCompile = (s) => {
    materials.poly.onBeforeCompile(s);
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <metalnessmap_fragment>",
        "#include <metalnessmap_fragment>\nif(dot(n.xy,localPos.xy)<-12.){diffuseColor.rgb*=.16;roughnessFactor=.91;}",
      )
      .replace(
        "#include <opaque_fragment>",
        "if(dot(n.xy,localPos.xy)<-12.)outgoingLight*=.31+.085*cos(localPos.z*7.1);\n#include <opaque_fragment>",
      );
  };
  hood.customProgramCacheKey = () => "z63-hood";
  materials.hood = hood;
  return {
    ready,
    materials,
    panorama,
    // Expose the bright metalwork separately from the near-black body coating.
    component(m) {
      const metal = m.metalness > .4;
      m.envMapIntensity = metal ? .52 : .19;
      m.onBeforeCompile = shader => {
        shader.uniforms.tile = textures[metal ? 'alloy' : 'poly'];
        shader.vertexShader = 'varying vec3 partPos;\n' + shader.vertexShader.replace(
          '#include <begin_vertex>', '#include <begin_vertex>\npartPos = position;');
        shader.fragmentShader = 'varying vec3 partPos;uniform sampler2D tile;\n' + shader.fragmentShader.replace(
          '#include <opaque_fragment>', `
            vec2 uvPart = partPos.xy + partPos.z * vec2(.37,.73);
            vec4 grain = texture2D(tile,uvPart / 21.,-.75);
            float metal = smoothstep(.25,.5,metalness);
            float relief = 1. + (grain.a - .5) * mix(.72,2.25,metal);
            vec3 lit = max(vec3(0.),outgoingLight * relief * mix(.58,.59,metal));
            outgoingLight = lit / (1. + lit * .69);
            #include <opaque_fragment>`);
      };
      m.customProgramCacheKey = () => 'z63-component';
    },
    set(active) {
      scene.environment = active ? panorama : null;
      lamps.visible = active;
      renderer.shadowMap.enabled = active;
    },
  };
}
