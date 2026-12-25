/* Topo da página inicial: uma obra em 3D, desenhada ao vivo no browser (three.js).

   O rato roda a vista e escolhe até onde vai a obra: modelo digital, estrutura com
   andaimes e fachada pronta, piso a piso. Sem rato, a obra avança sozinha.
   O modelo (assets/3d/obra.bin.gz) sai de ferramentas/topo/; ver GUIA.md. */
import {
  ACESFilmicToneMapping, Box3, BoxGeometry, CanvasTexture, Points, PointsMaterial, Raycaster,  HalfFloatType, SpotLight, Vector2, WebGLRenderTarget, BufferAttribute, BufferGeometry, Color, DataTexture, DirectionalLight, DoubleSide, LinearMipmapLinearFilter, RepeatWrapping, Fog, Group, InstancedMesh,
  Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PCFSoftShadowMap, PerspectiveCamera, Plane, PlaneGeometry,
  PMREMGenerator, Quaternion, Vector4, Euler, Scene, ShaderMaterial, SphereGeometry, BackSide, SRGBColorSpace, LinearFilter, TextureLoader, Vector3, WebGLRenderer
} from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

const palco = document.querySelector('[data-obra3d]');
if (palco) {
  const comecar = () => iniciar(palco).catch((e) => { console.warn('Topo 3D:', e); });
  /* Começa logo que a página aparecer: as entradas do texto e da imagem não dependem deste trabalho */
  requestAnimationFrame(() => setTimeout(comecar, 60));
}

async function iniciar(palco) {
  const hero = palco.closest('.hero');
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const estreito = matchMedia('(max-width: 860px)');
  const leve = matchMedia('(max-width: 860px), (pointer: coarse)').matches;

  /* Telemóveis e placas integradas desenham diretamente no ecrã, sem o brilho das luzes: é muito mais leve */
  const placa = leve ? '' : (() => {
    const g = document.createElement('canvas').getContext('webgl2');
    if (!g) return '';
    const x = g.getExtension('WEBGL_debug_renderer_info'), nome = String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER));
    g.getExtension('WEBGL_lose_context')?.loseContext();
    return nome;
  })();
  const direto = leve || /intel(?!.*arc)|uhd|iris|radeon\(tm\) graphics|vega \d+ |mali|adreno|swiftshader|basic render/i.test(placa);
  const render = new WebGLRenderer({ antialias: direto, powerPreference: 'high-performance' });
  render.debug.checkShaderErrors = false;
  render.localClippingEnabled = true;
  render.shadowMap.enabled = true;
  render.shadowMap.type = PCFSoftShadowMap;
  render.toneMapping = ACESFilmicToneMapping;
  render.toneMappingExposure = 0.95;

  const pasta = palco.dataset.pasta;
  const [dados, ceuTex] = await Promise.all([
    fetch(`${pasta}obra.bin.gz`).then(async (r) => {
      if (!r.ok) throw new Error(r.status);
      const b = await r.arrayBuffer(), [x, y] = new Uint8Array(b, 0, 2);
      if (x !== 0x1f || y !== 0x8b) return b;   /* há servidores que já o entregam descomprimido */
      return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    }),
    new TextureLoader().loadAsync(`${pasta}ceu.webp`)
  ]);
  const tamanho = new DataView(dados).getUint32(0, true);
  const indice = JSON.parse(new TextDecoder().decode(new Uint8Array(dados, 4, tamanho)));
  const base = 4 + tamanho, octetos = new Uint8Array(dados);

  /* ---------- Medidas (metros, z para cima; o grupo "mundo" roda tudo para o three.js) ---------- */
  const PISO = 3.7, ALTO = 14 * PISO, BASE = 2 * PISO, CIMO = ALTO + 5;
  const LX = 33.6, LY = 22.4, GRUA = 68;
  const cena = new Scene();
  const mundo = new Group();
  mundo.rotation.x = -Math.PI / 2;
  cena.add(mundo);

  /* ---------- Céu e luz ---------- */
  ceuTex.colorSpace = SRGBColorSpace;
  ceuTex.minFilter = LinearFilter;
  ceuTex.generateMipmaps = false;
  const SOL = new Vector3(-0.68, 0.70, 0.27).normalize();        /* em coordenadas da obra */
  const solMundo = new Vector3(SOL.x, SOL.z, -SOL.y);
  const giro = 0.603 + Math.atan2(SOL.x, SOL.y) / (2 * Math.PI);  /* onde está o sol na fotografia */
  const ceu = (forca) => new ShaderMaterial({
    side: BackSide, depthWrite: false, toneMapped: true, fog: false,
    uniforms: { t: { value: ceuTex }, g: { value: giro }, f: { value: forca } },
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D t;uniform float g,f;varying vec3 d;
      void main(){vec3 n=normalize(d);float u=g-atan(n.x,-n.z)/6.2831853;float el=asin(n.y);
        vec3 c=texture2D(t,vec2(fract(u),(f>0.?el:max(el,.52))/3.14159265+.5)).rgb;
        if(f>0.)c*=1.+f*pow(max(max(c.r,c.g),c.b),6.);
        else{for(int i=-6;i<7;i++)if(i!=0)c+=texture2D(t,vec2(fract(u+float(i)*.006),max(el,.52)/3.14159265+.5)).rgb;c/=13.;float ds=abs(fract(u-.603+.5)-.5);float q=smoothstep(.62,-.02,el);
          vec3 hz=mix(vec3(.30,.27,.33),vec3(1.5,.62,.22),exp(-ds*ds*38.));
          c=mix(c*vec3(.42,.47,.62),hz,q*q*.92);}
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const esfera = new SphereGeometry(900, 48, 32);
  const fora = new Scene();
  const ceuEnv = new Mesh(new SphereGeometry(50, 48, 32), ceu(9));
  ceuEnv.material.toneMapped = false;
  fora.add(ceuEnv);
  const pmrem = new PMREMGenerator(render);
  cena.environment = pmrem.fromScene(fora, 0, 1, 100).texture;
  cena.environmentIntensity = 0.36;
  const abobada = new Mesh(esfera, ceu(0));
  cena.add(abobada);
  const NEVOA = new Color(0.2, 0.18, 0.235);
  cena.fog = new Fog(NEVOA, 140, 560);

  const sol = new DirectionalLight('#ffb27c', 4.6);
  sol.castShadow = true;
  const MAPA = leve ? 1024 : 2048;
  sol.shadow.mapSize.set(MAPA, MAPA);
  Object.assign(sol.shadow.camera, { left: -78, right: 78, top: 66, bottom: -52, near: 10, far: 330 });
  sol.shadow.bias = -0.0004;
  sol.shadow.normalBias = 0.06;
  sol.position.copy(solMundo).multiplyScalar(170);
  cena.add(sol, sol.target);
  /* Projetores do estaleiro */
  const projetores = [[-24, -36, 13, -6, -20, 0], [40, -36, 13, 16, -20, 0]].map(([x, y, z, a, b, c]) => {
    const l = new SpotLight('#ffd7a0', 900, 60, 0.7, 1, 1.7);
    l.position.set(x, z, -y); l.target.position.set(a, c, -b);
    cena.add(l, l.target);
    return l;
  });

  /* ---------- Planos que cortam o edifício piso a piso ---------- */
  const acima = (z) => new Plane(new Vector3(0, 1, 0), -z);
  const abaixo = (z) => new Plane(new Vector3(0, -1, 0), z);
  /* Todos com dois planos, mesmo que um não corte nada, para partilharem o mesmo programa na placa gráfica */
  const nada = () => acima(-9999);
  const cortes = {
    digital: [acima(0), nada()], obra: [abaixo(0), acima(0)], pronto: [abaixo(0), nada()],
    estaleiro: [abaixo(0), nada()], escavacao: [abaixo(0), nada()], jardim: [abaixo(0), nada()], livre: [nada(), nada()]
  };

  /* ---------- Materiais ---------- */
  const M = (cor, rugosidade, metal = 0, extra = {}) => ({ cor, rugosidade, metal, ...extra });
  const RECEITAS = {
    betao: M([.43, .415, .39], .85, 0, { manchas: .22 }), betaonovo: M([.36, .352, .335], .82, 0, { manchas: .28, sala: 1.1 }),
    caixilho: M([.045, .048, .054], .38, .6), painel: M([.6, .585, .56], .5, 0, { manchas: .06 }),
    teto: M([.8, .79, .76], .85, 0, { sala: 2.6 }), parede: M([.76, .71, .64], .9, 0, { sala: 2 }), pavimento: M([.40, .31, .22], .5, 0, { sala: 1.4 }), movel: M([.33, .24, .17], .6, 0, { sala: .8 }),
    estore: M([.62, .59, .54], .8), lampada: M([1, .74, .44], 1, 0, { luz: 5 }), lampadafria: M([.85, .93, 1], 1, 0, { luz: 3 }),
    obra: M([1, .68, .36], 1, 0, { luz: 4 }), foco: M([1, .9, .74], 1, 0, { luz: 3 }), farol: M([1, .95, .85], 1, 0, { luz: 4 }),
    farolim: M([1, .08, .04], 1, 0, { luz: 3 }),
    aco: M([.5, .51, .53], .38, .9, { manchas: .1 }), ferrugem: M([.19, .085, .045], .85, .2, { manchas: .3 }),
    andaime: M([.55, .56, .57], .42, .8), prancha: M([.36, .25, .15], .85, 0, { manchas: .3 }), madeira: M([.40, .27, .16], .85, 0, { manchas: .3 }),
    cat: M([.72, .40, .03], .42, 0, { manchas: .18 }), grua: M([.74, .47, .05], .48), preto: M([.025, .025, .028], .6),
    pneu: M([.025, .024, .023], .9), cabine: M([.68, .68, .67], .28), caixacarga: M([.20, .21, .22], .5, .3, { manchas: .3 }),
    tambor: M([.56, .56, .54], .45, 0, { manchas: .22 }), contentor: M([.52, .54, .55], .5, 0, { manchas: .14 }),
    contentor2: M([.035, .15, .25], .5, 0, { manchas: .16 }), terra: M([.21, .145, .095], .95, 0, { manchas: .35 }),
    tijolo: M([.36, .145, .08], .9, 0, { manchas: .3 }), plastico: M([.6, .58, .55], .45, 0, { manchas: .12 }), plasticov: M([.48, .05, .03], .4),
    colete: M([.95, .32, .03], .8), ganga: M([.04, .055, .1], .9), pele: M([.42, .25, .17], .6), capacete: M([.85, .85, .82], .35),
    tronco: M([.12, .085, .06], .95), folha: M([.10, .165, .045], .75, 0, { manchas: .35, dois: true }), relva: M([.085, .13, .04], .95, 0, { manchas: .4 }),
    montra: M([1, .74, .45], 1, 0, { luz: .9 }), montra2: M([.6, .8, 1], 1, 0, { luz: .6 }), passeio: M([.32, .31, .3], .85, 0, { manchas: .15 }),
    azul: M([.02, .13, .25], .25), laser: M([.3, .8, 1], 1, 0, { traco: 2 }), linha: M([.10, .52, 1], 1, 0, { traco: 1.6 }), linhaf: M([.08, .42, .9], 1, 0, { traco: .75 }),
    vidro: M([.05, .075, .085], .04, 0, { vidro: .34 }), vidrocab: M([.05, .07, .08], .06, 0, { vidro: .55 }),
    vizinho0: M([.52, .46, .39], .85, 0, { janelas: [2.6, 3.1, .30] }), vizinho1: M([.38, .39, .41], .8, 0, { janelas: [3.4, 3.3, .38] }),
    vizinho2: M([.56, .42, .32], .85, 0, { janelas: [2.2, 3, .26] }), vizinho3: M([.22, .25, .29], .6, 0, { janelas: [1.7, 3.5, .45] })
  };
  /* Textura de ruído que se repete: manchas no betão, na terra e no asfalto sem as calcular ponto a ponto */
  const LADO = 256, ruido = new Uint8Array(LADO * LADO * 4);
  {
    let sem = 91;
    const ale = () => (sem = (sem * 16807) % 2147483647) / 2147483647;
    const soma = new Float32Array(LADO * LADO);
    for (const [n, peso] of [[8, 0.5], [16, 0.27], [32, 0.15], [64, 0.08]]) {
      const g = Float32Array.from({ length: n * n }, ale), passo = LADO / n;
      for (let y = 0; y < LADO; y++) for (let x = 0; x < LADO; x++) {
        const gx = Math.floor(x / passo), gy = Math.floor(y / passo);
        let u = x / passo - gx, v = y / passo - gy;
        u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
        const a = g[gy * n + gx], b = g[gy * n + ((gx + 1) % n)], c = g[((gy + 1) % n) * n + gx], d = g[((gy + 1) % n) * n + ((gx + 1) % n)];
        soma[y * LADO + x] += peso * (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v);
      }
    }
    soma.forEach((v, k) => { ruido[k * 4] = ruido[k * 4 + 1] = ruido[k * 4 + 2] = v * 255; ruido[k * 4 + 3] = 255; });
  }
  const texRuido = new DataTexture(ruido, LADO, LADO);
  texRuido.wrapS = texRuido.wrapT = RepeatWrapping;
  texRuido.magFilter = LinearFilter; texRuido.minFilter = LinearMipmapLinearFilter;
  texRuido.generateMipmaps = true; texRuido.anisotropy = 4; texRuido.needsUpdate = true;
  const uRuido = { value: texRuido };
  const RUIDO = `
    uniform sampler2D tRuido;
    float ac(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
    float fb(vec3 p){return texture2D(tRuido,(p.xy+p.z*vec2(.73,.61))*.125).r;}`;

  function material(nome, corte = 'livre', fixo = true) {
    const r = RECEITAS[nome];
    if (!r) throw new Error(`material ${nome}`);
    const planos = cortes[corte];
    if (r.luz || r.traco) {
      return new MeshBasicMaterial({ color: new Color(...r.cor).multiplyScalar(r.luz || r.traco), clippingPlanes: planos });
    }
    const m = new MeshStandardMaterial({ color: new Color(...r.cor), roughness: r.rugosidade, metalness: r.metal, clippingPlanes: planos, clipShadows: true });
    if (r.dois) m.side = DoubleSide;
    if (r.vidro) { m.transparent = true; m.opacity = r.vidro; m.depthWrite = false; m.envMapIntensity = 1.5; }
    const manchas = fixo ? r.manchas || 0 : 0, sala = fixo ? r.sala || 0 : 0;
    const [passo, andar, acesas] = r.janelas || [1, 1, 0];
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { tRuido: uRuido, uM: { value: new Vector4(manchas, sala, r.vidro || 0, corte === 'obra' ? 0.62 : 0.34) }, uJ: { value: new Vector3(passo, andar, acesas) } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float ao;varying float vAo;varying vec3 vP,vN;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vAo=ao;vec4 q=vec4(position,1.);vec3 nq=normal;
          #ifdef USE_INSTANCING
            q=instanceMatrix*q;nq=mat3(instanceMatrix)*nq;
          #endif
          vP=q.xyz;vN=nq;`);
      let cor = '', emite = '';
      cor += `if(uM.x>0.){float k=fb(vP*vec3(.55,.55,.35));float k2=fb(vP*6.);diffuseColor.rgb*=1.+uM.x*2.*(k-.5+(k2-.5)*.6);}`;
      emite = `if(uM.y>0.){vec3 c3=floor(vec3((vP.x+16.8)/5.6,(vP.y+11.2)/5.6,vP.z/3.7+.04));float on=step(uM.w,ac(c3+.37));
        float quente=ac(c3+5.1);totalEmissiveRadiance+=diffuseColor.rgb*on*mix(vec3(1.,.50,.18),vec3(1.,.76,.50),quente)*uM.y*vAo*step(3.,vP.z+3.);}`;
      if (r.janelas) {
        cor += `vec3 an=abs(normalize(vN));float h=an.x>.5?vP.y:vP.x;vec2 c=vec2(h/uJ.x,vP.z/uJ.y);vec2 f=abs(fract(c)-vec2(.5,.52));
          vec2 w=fwidth(c)*.75;float ja=(1.-smoothstep(.33-w.x,.33+w.x,f.x))*(1.-smoothstep(.27-w.y,.27+w.y,f.y))*step(an.z,.5);
          float al=ac(vec3(floor(c),floor(vN.x*3.)+vP.x*0.));
          diffuseColor.rgb=mix(diffuseColor.rgb*(.9+.2*fb(vP*.4)),vec3(.03,.04,.05)+.05*al,ja);`;
      }
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vAo;varying vec3 vP,vN;uniform vec4 uM;uniform vec3 uJ;${RUIDO}`)
        .replace('#include <color_fragment>', `#include <color_fragment>\n${r.janelas ? 'float jaG=0.,alG=0.;' : ''}{${cor}${r.janelas ? 'jaG=ja;alG=al;' : ''}}`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${r.janelas ? 'roughnessFactor=mix(roughnessFactor,.08,jaG);' : ''}`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${r.janelas ? `totalEmissiveRadiance+=jaG*step(1.-uJ.z,alG)*mix(vec3(1.,.42,.13),vec3(1.,.74,.42),fract(alG*37.))*(.7+2.2*fract(alG*91.)*fract(alG*91.));` : emite}`)
        .replace('#include <aomap_fragment>', `float oc=mix(.06,1.,vAo);reflectedLight.indirectDiffuse*=oc;
          reflectedLight.indirectSpecular*=mix(1.,oc,.8);reflectedLight.directDiffuse*=mix(.7,1.,vAo);`);
      if (r.vidro) {
        s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
          float fr=pow(1.-saturate(abs(dot(normalize(normal),normalize(vViewPosition)))),4.);
          diffuseColor.a=clamp(mix(uM.z,.96,fr)+dot(reflectedLight.indirectSpecular,vec3(.25)),0.,1.);
          outgoingLight-=reflectedLight.directSpecular*.93;
          #include <opaque_fragment>`);
      }
    };
    m.customProgramCacheKey = () => `obra-${!!r.janelas}-${!!r.vidro}`;
    return m;
  }
  const guardados = new Map();
  function materialDe(nome, corte, fixo) {
    const chave = `${nome}|${corte}|${fixo}`;
    if (!guardados.has(chave)) guardados.set(chave, material(nome, corte, fixo));
    return guardados.get(chave);
  }

  /* ---------- Geometria ---------- */
  const feitas = new Map();
  function geometria(p) {
    if (feitas.has(p.off)) return feitas.get(p.off);
    const g = new BufferGeometry();
    feitas.set(p.off, g);
    let o = base + p.off;
    /* Os números vêm às fatias, um byte de cada vez, como diferença para o anterior */
    const ler = (n, bytes, saida, passo, desvio, escala = 1, soma = 0) => {
      const mascara = bytes === 1 ? 255 : bytes === 2 ? 65535 : -1;
      let v = 0;
      for (let i = 0; i < n; i++) {
        let d = octetos[o + i];
        if (bytes > 1) d |= octetos[o + n + i] << 8;
        if (bytes > 2) d |= (octetos[o + 2 * n + i] << 16) | (octetos[o + 3 * n + i] << 24);
        v = (v + d) & mascara;
        saida[i * passo + desvio] = v * escala + soma;
      }
      o += n * bytes;
    };
    const pos = new Float32Array(p.n * 3), nor = new Int8Array(p.n * 4), ao = new Uint8Array(p.n);
    for (let k = 0; k < 3; k++) ler(p.n, 2, pos, 3, k, p.d[k] / 65535, p.lo[k]);
    for (let k = 0; k < 3; k++) ler(p.n, 1, nor, 4, k);
    ler(p.n, 1, ao, 1, 0);
    const ind = p.i32 ? new Uint32Array(p.t) : new Uint16Array(p.t);
    ler(p.t, p.i32 ? 4 : 2, ind, 1, 0);
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('normal', new BufferAttribute(nor, 4, true));
    g.setAttribute('ao', new BufferAttribute(ao, 1, true));
    g.setIndex(new BufferAttribute(ind, 1));
    return g;
  }
  const SEM_SOMBRA = new Set(['vidro', 'vidrocab', 'lampada', 'lampadafria', 'obra', 'foco', 'farol', 'farolim', 'montra', 'montra2', 'linha', 'linhaf']);
  function preparar(malha, mat, sombra) {
    malha.castShadow = sombra && !SEM_SOMBRA.has(mat);
    malha.receiveShadow = true;
    if (RECEITAS[mat].vidro) malha.renderOrder = 2;
    return malha;
  }
  const grupos = {};
  for (const [nome, partes] of Object.entries(indice.grupos)) {
    const g = grupos[nome] = new Group();
    for (const p of partes) {
      const m = preparar(new Mesh(geometria(p), materialDe(p.mat, nome in cortes ? nome : 'livre', true)), p.mat, nome !== 'cidade');
      m.frustumCulled = false;
      g.add(m);
    }
    mundo.add(g);
  }

  /* Peças com articulações: cada encaixe é um grupo */
  function montar(no, corte) {
    const g = new Group();
    g.rotation.order = 'ZYX';
    if (no.tr) {
      const [x, y, z, rz, ry, rx, s] = no.tr;
      g.position.set(x, y, z); g.rotation.set(rx, ry, rz); g.scale.setScalar(s);
    }
    for (const p of no.m) g.add(preparar(new Mesh(geometria(p), materialDe(p.mat, corte, false)), p.mat, true));
    g.encaixes = no.f.map((f) => { const n = montar(f, corte); g.add(n); return n; });
    return g;
  }
  /* A mesma peça muitas vezes: árvores, carros, gruas ao longe */
  const _m = new Matrix4(), _q = new Quaternion(), _e = new Euler(0, 0, 0, 'ZYX'), _v = new Vector3(), _s = new Vector3();
  const copas = [];   /* folhas das árvores ao longe, para aliviar máquinas lentas */
  function repetir(peca, n, corte, sombra, folhas = 1) {
    const malhas = [];
    const percorrer = (no, pai) => {
      const t = pai.clone();
      if (no.tr) {
        const [x, y, z, rz, ry, rx, s] = no.tr;
        t.multiply(new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(rx, ry, rz, 'ZYX')), new Vector3(s, s, s)));
      }
      for (const p of no.m) {
        const m = preparar(new InstancedMesh(geometria(p).clone().applyMatrix4(t), materialDe(p.mat, corte, false), n), p.mat, sombra);
        if (p.mat === 'folha' && folhas < 1) { m.geometry.setDrawRange(0, Math.floor((p.t * folhas) / 6) * 6); copas.push([m.geometry, p.t]); }
        m.frustumCulled = false;
        malhas.push(m); mundo.add(m);
      }
      no.f.forEach((f) => percorrer(f, t));
    };
    percorrer(peca, new Matrix4());
    return (i, x, y, z, rz, s = 1) => {
      _m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(0, 0, rz)), _s.set(s, s, s));
      for (const m of malhas) { m.setMatrixAt(i, _m); m.instanceMatrix.needsUpdate = true; }
    };
  }
  const { pecas } = indice;
  let semente = 7;
  const acaso = () => (semente = (semente * 16807) % 2147483647) / 2147483647;
  for (let t = 0; t < 3; t++) {
    const lista = indice.arvores.filter((_, i) => i % 3 === t);
    const por = repetir(pecas[`arvore${t}`], lista.length, 'livre', false, 0.5);
    lista.forEach(([x, y], i) => por(i, x, y, 0, acaso() * 6.28, 1 + acaso() * 0.5));
    const novas = indice.jardim.filter((_, i) => i % 3 === t);
    const plantar = repetir(pecas[`arvore${t}`], novas.length, 'jardim', true);
    novas.forEach(([x, y, s], i) => plantar(i, x, y, 0, acaso() * 6.28, s));
  }
  const carros = [0, 1, 2, 3].map((k) => repetir(pecas[`carro${k}`], 6, 'livre', false));
  const gruasLonge = repetir(pecas.lanca, indice.obras.length, 'livre', false);

  const escavadora = montar(pecas.escavadora, 'estaleiro');
  const betoneira = montar(pecas.betoneira, 'estaleiro');
  const camiao = montar(pecas.camiao, 'estaleiro');
  const lanca = montar(pecas.lanca, 'estaleiro');
  const drone = montar(pecas.drone, 'livre');
  /* Escavação: uma escavadora carrega um camião, outra trabalha no fundo */
  const carregadora = montar(pecas.escavadora, 'estaleiro');
  const doFundo = montar(pecas.escavadora, 'estaleiro');
  const basculante = montar(pecas.camiao, 'estaleiro');
  const perfuradora = montar(pecas.perfuradora, 'estaleiro');
  const cilindro = montar(pecas.cilindro, 'estaleiro');
  const bomba = montar(pecas.bomba, 'estaleiro');
  const cabina = montar(pecas.cabina, 'estaleiro');
  carregadora.position.set(-44, 27.6, 0); carregadora.scale.setScalar(1.2);
  doFundo.position.set(-41, -1.5, indice.poco[4]); doFundo.rotation.z = 2.4; doFundo.scale.setScalar(1.12);
  basculante.scale.setScalar(1.12);
  perfuradora.position.set(-32, 8, indice.poco[4]); perfuradora.rotation.z = -0.7; perfuradora.scale.setScalar(1.1);
  bomba.position.set(28, -27.5, 0); bomba.rotation.z = 0.05;
  const carga = basculante.children.find((m) => m.isMesh && m.material === materialDe('terra', 'estaleiro', false));
  const maquinas = [carregadora, doFundo, basculante, perfuradora, cilindro, bomba, cabina];
  mundo.add(...maquinas);
  escavadora.position.set(-10.5, -21, 0); escavadora.rotation.z = 0.25; escavadora.scale.setScalar(1.12);
  betoneira.position.set(19, -17.5, 0); betoneira.rotation.z = 0.06; betoneira.scale.setScalar(1.08);
  camiao.position.set(4, -29.5, 0); camiao.scale.setScalar(1.08);
  lanca.position.set(-LX / 2 + 4, LY / 2 + 5, GRUA);
  drone.scale.setScalar(1.7);
  mundo.add(escavadora, betoneira, camiao, lanca, drone);
  const LUGARES = [[-6, -26, 1.6], [3.5, -21.5, 0], [12.5, -24.5, 2.2], [25, -21, 0], [26.2, -21.4, 0], [-17.5, -21, 1.3], [17, -27, 0], [40, -25, 2], [-31, -11.4, 0], [-60, 4, 1.4], [-25, 4, 0]];
  const pessoas = LUGARES.map((l, i) => {
    const poses = [0, 1, 2, 3].map((k) => montar(pecas[`pessoa${k}`], 'estaleiro'));
    const g = new Group();
    g.add(...poses); mundo.add(g);
    return { g, poses, l, i };
  });

  /* Pó onde se escava */
  const POS = 26;
  const poGeo = new BufferGeometry();
  poGeo.setAttribute('position', new BufferAttribute(new Float32Array(POS * 3), 3));
  const mancha = document.createElement('canvas');
  mancha.width = mancha.height = 64;
  {
    const c = mancha.getContext('2d'), g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  }
  const po = new Points(poGeo, new PointsMaterial({ map: new CanvasTexture(mancha), color: '#b08a66', size: 4.5, transparent: true, opacity: 0.1, depthWrite: false }));
  po.frustumCulled = false;
  mundo.add(po);

  /* Prédios ao longe, para a cidade não acabar quando a vista roda */
  {
    const lote = new BoxGeometry(1, 1, 1);
    lote.setAttribute('ao', new BufferAttribute(new Uint8Array(24).fill(255), 1, true));
    const sitios = [[], [], [], []];
    for (let a = 0; a < 1600 && sitios.flat().length < 320; a++) {
      const x = -480 + acaso() * 1010, y = -60 + acaso() * 560;
      if (y < 330 && x > -270 && x < 225 && !(x > 165 && y < 45) && !(x < -150 && y < 95)) continue;
      const larg = 16 + acaso() * 22, alto = 12 + acaso() ** 2 * 44;
      if (sitios.flat().some((s) => Math.abs(s[0] - x) < 34 && Math.abs(s[1] - y) < 25)) continue;
      sitios[Math.floor(acaso() * 4)].push([x, y, larg, 13 + acaso() * 6, alto]);
    }
    sitios.forEach((lista, k) => {
      const m = new InstancedMesh(lote, materialDe(`vizinho${k}`, 'livre', false), lista.length);
      lista.forEach(([x, y, l, p, h], i) => m.setMatrixAt(i, _m.compose(_v.set(x, y, h / 2), _q.identity(), _s.set(l, p, h))));
      m.frustumCulled = false;
      mundo.add(m);
    });
  }

  /* ---------- Chão ---------- */
  const uChao = { fim: { value: 0 }, digital: { value: 1 }, aberto: { value: 0 } };
  const [px0, px1, py0, py1] = indice.poco;
  const chao = new MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 });
  chao.onBeforeCompile = (s) => {
    s.uniforms.tRuido = uRuido; s.uniforms.uFim = uChao.fim; s.uniforms.uDig = uChao.digital; s.uniforms.uAb = uChao.aberto;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vP;uniform float uFim,uDig,uAb;${RUIDO}
      float risca(float x,float w){float f=fwidth(x);return 1.-smoothstep(w,w+f*1.5,abs(x));}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 p=vP;
        {vec2 q=abs(p.xy-vec2(${((px0 + px1) / 2).toFixed(2)},${((py0 + py1) / 2).toFixed(2)}))/vec2(${((px1 - px0) / 2).toFixed(2)},${((py1 - py0) / 2).toFixed(2)});if(max(q.x,q.y)<uAb)discard;}
        float g=fb(p*.16),f=fb(p*1.3),r=fb(p*vec3(.35,1.3,1.));
        float rua=max(step(p.x,-61.),step(55.,p.y));
        vec3 terra=mix(vec3(.10,.076,.054),vec3(.30,.245,.18),smoothstep(.3,.75,r*.4+f*.25+g*.35));
        float poca=1.-smoothstep(.36,.4,g);
        terra*=mix(1.,.5,poca);
        vec2 l=abs(fract(p.xy/1.6)-.5);float jt=smoothstep(.485,.495,max(l.x,l.y));
        vec3 pedra=vec3(.42,.405,.38)*(.88+.24*f)*(1.-.35*jt)*(.92+.16*ac(floor(vec3(p.xy/1.6,1.))));
        vec3 asf=vec3(.055,.056,.06)*(.75+.5*f);
        float eixo=risca(p.y-64.,.08)*step(.5,fract(p.x/6.))*step(55.,p.y);
        eixo=max(eixo,risca(p.x+66.5,.08)*step(.5,fract(p.y/6.))*step(p.x,-61.));
        asf=mix(asf,vec3(.6),eixo);
        diffuseColor.rgb=mix(mix(terra,pedra,uFim),asf,rua);
        float liso=mix(poca*(1.-uFim)*(1.-rua),0.,uDig);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(.95,.6,uFim),.05,liso);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {float a=(1.-rua)*(1.-uFim)*(1.-liso)*.10;float e=.35;float h0=fb(p*vec3(.45,1.1,1.));
         vec3 dn=vec3(fb((p+vec3(e,0,0))*vec3(.45,1.1,1.))-h0,fb((p+vec3(0,e,0))*vec3(.45,1.1,1.))-h0,0.)/e;
         normal=normalize(normal-(viewMatrix*vec4(dn.x,0.,-dn.y,0.)).xyz*a);}`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
        {vec2 q=p.xy/4.;vec2 w=fwidth(q);vec2 t=abs(fract(q-.5)-.5)/w;float li=1.-min(min(t.x,t.y),1.);
         float lt=exp(-dot(p.xy-vec2(7.,0.),p.xy-vec2(7.,0.))/2600.);
         gl_FragColor.rgb=mix(gl_FragColor.rgb,gl_FragColor.rgb*.35+vec3(.05,.32,.75)*li*.7*lt+vec3(.0,.02,.05)*lt,uDig*(1.-rua));}`);
  };
  const terreno = new Mesh(new PlaneGeometry(1800, 1800), chao);
  terreno.receiveShadow = true;
  mundo.add(terreno);

  /* ---------- Câmara ---------- */
  let maxPontos = 3e6, margem = 0, largura = 1, altoPalco = 1;   /* medidos só quando a janela muda */
  const camara = new PerspectiveCamera(42.7, 2, 2, 1400);
  const olhar = { x: 0, y: 0, ax: 0, ay: 0 };
  function apontar() {
    const l = largura, a = altoPalco;
    const giroV = (36 + olhar.x * 26) * Math.PI / 180;
    const dist = 120, z = 19 - olhar.y * 9;
    let dx = 0.53, dy = 0.165 - ((z - 19) / dist) * 1.279, abre = 42.7;   /* a base do edifício não sai do sítio */
    if (estreito.matches) {
      const alto = margem / a;   /* o edifício fica por baixo do texto */
      abre = 2 * Math.atan(Math.tan(21.35 * Math.PI / 180) / Math.max(alto, 0.3)) * 180 / Math.PI;
      dx = 0; dy = 0.5 - alto * 0.33;
    }
    camara.fov = abre; camara.aspect = l / a;
    camara.position.set(7 - Math.sin(giroV) * dist, z, Math.cos(giroV) * dist);
    camara.lookAt(7, z, 0);
    camara.updateProjectionMatrix();
    /* Desvio da lente: põe o edifício à direita sem entortar as verticais */
    camara.projectionMatrix.elements[8] -= (2 * dx) / camara.aspect;
    camara.projectionMatrix.elements[9] += 2 * dy;
    camara.projectionMatrixInverse.copy(camara.projectionMatrix).invert();
    abobada.position.copy(camara.position);
  }

  /* ---------- Estado da obra ---------- */
  const entre = (a, b, v) => Math.min(1, Math.max(0, (v - a) / (b - a)));
  const suave = (u) => u * u * (3 - 2 * u);
  function altura(u) {
    const pisos = (u * (CIMO - BASE)) / PISO;
    return BASE + (Math.floor(pisos) + suave(entre(0.15, 0.85, pisos % 1))) * PISO;
  }
  let zEstrutura = 0, zFachada = 0;
  function pousar(u) {
    const entrar = suave(entre(0.02, 0.14, u)), sair = suave(entre(0.88, 0.985, u));
    const zObra = u <= 0.02 ? -1 : altura(entre(0.06, 0.8, u)) - (1 - entrar) * (BASE + 1);
    const zFim = altura(entre(0.3, 0.92, u)) * suave(entre(0.26, 0.34, u)) - 0.5 + (u > 0.97 ? 20 : 0);
    cortes.digital[0].constant = -zObra;
    cortes.obra[0].constant = zObra; cortes.obra[1].constant = -zFim;
    cortes.pronto[0].constant = zFim;
    cortes.estaleiro[0].constant = entrar * 80 * (1 - sair) - 0.4;
    cortes.jardim[0].constant = sair * 16 - 0.4;
    cortes.escavacao[0].constant = Math.min(entrar * 80 * (1 - sair) - 0.4, Math.max(zObra + 2, 4));
    uChao.aberto.value = entrar * (1 - sair);
    uChao.digital.value = 1 - entrar; uChao.fim.value = sair;
    grupos.digital.visible = zObra < CIMO;
    grupos.pronto.visible = zFim > 0; grupos.obra.visible = zObra > 0;
    grupos.jardim.visible = sair > 0;
    const ha = entrar > 0 && sair < 1;
    grupos.estaleiro.visible = grupos.escavacao.visible = po.visible = ha;
    zEstrutura = zObra; zFachada = zFim;
    for (const l of projetores) l.intensity = 900 * entrar * (1 - 0.7 * sair);
    for (const o of [escavadora, betoneira, camiao, lanca, ...maquinas, ...pessoas.map((p) => p.g)]) o.visible = ha;
  }
  function mexer(t) {
    const w = t * 0.55;
    const [torre] = escavadora.encaixes;
    if (torre) {
      torre.rotation.z = -0.5 + Math.sin(w) * 0.75;
      const [lancaE] = torre.encaixes; lancaE.rotation.y = -(0.1 + Math.sin(2 * w) * 0.15);
      const [braco] = lancaE.encaixes; braco.rotation.y = 0.35 + Math.sin(2 * w + 1) * 0.3;
      const [balde] = braco.encaixes; balde.rotation.y = 0.5 + Math.sin(2 * w + 2) * 0.4;
    }
    const [tambor] = betoneira.encaixes;
    if (tambor) {
      tambor.quaternion.setFromEuler(_e.set(0, -Math.PI / 2 + 0.24, 0));
      tambor.quaternion.multiply(_q.setFromAxisAngle(_v.set(0, 0, 1), t * 1.4));
    }
    /* Ciclo de carga: escava, sobe, roda, despeja e volta */
    {
      const P = 8, volta = (t / P) % 5, p = (t / P) % 1, cheia = volta < 4;
      const chave = (lista) => {
        for (let i = 1; i < lista.length; i++) {
          const [a, x] = lista[i - 1], [b, y] = lista[i];
          if (p <= b) return x + (y - x) * suave(entre(a, b, p));
        }
        return lista[lista.length - 1][1];
      };
      const parada = cheia ? 1 : 0;
      const [u] = carregadora.encaixes, [l] = u.encaixes, [b] = l.encaixes, [k] = b.encaixes;
      const lado = chave([[0, -1.45], [0.34, -1.45], [0.52, 0.08], [0.68, 0.08], [0.9, -1.45], [1, -1.45]]);
      u.rotation.z = parada ? lado : -1.45;
      l.rotation.y = parada ? chave([[0, 0.42], [0.22, 0.34], [0.38, -0.32], [0.7, -0.32], [0.92, 0.42], [1, 0.42]]) : 0.1;
      b.rotation.y = chave([[0, -0.2], [0.22, 0.75], [0.5, 0.45], [0.62, 0.05], [0.9, -0.2], [1, -0.2]]);
      k.rotation.y = chave([[0, -0.1], [0.24, 1.35], [0.53, 1.35], [0.62, -0.5], [0.9, -0.1], [1, -0.1]]);
      /* O camião enche em quatro baldes, sai e volta vazio */
      const f = volta - 4;
      const fora = cheia ? 0 : f < 0.5 ? suave(entre(0.04, 0.5, f)) : 1 - suave(entre(0.5, 0.96, f));
      basculante.position.set(-33 + fora * 110, 28.6, 0);
      const nivelCarga = cheia ? Math.min(4, Math.floor(volta) + suave(entre(0.56, 0.68, p))) / 4 : f < 0.5 ? 1 : 0;
      carga.scale.z = Math.max(0.02, nivelCarga); carga.position.z = 2.25 * (1 - carga.scale.z);
      carga.visible = nivelCarga > 0.02;
      const a = poGeo.attributes.position;
      for (let i = 0; i < POS; i++) {
        const v = (t * 0.16 + i / POS) % 1, onde = i % 2;
        const x = onde ? -43 : -38 - (i % 7) * 1.2, y = onde ? 20 : -3;
        a.setXYZ(i, x + Math.sin(i * 7.3) * 3 + v * 7, y + Math.cos(i * 5.1) * 2.5, (onde ? -2 : -4) + v * 7);
      }
      a.needsUpdate = true;
    }
    {
      const [u] = doFundo.encaixes, [l] = u.encaixes, [b] = l.encaixes, [k] = b.encaixes, v = t * 0.6 + 2;
      u.rotation.z = Math.sin(v) * 0.9; l.rotation.y = -0.05 - Math.sin(2 * v) * 0.22;
      b.rotation.y = 0.35 + Math.sin(2 * v + 1) * 0.35; k.rotation.y = 0.5 + Math.sin(2 * v + 2) * 0.5;
    }
    {
      const [u] = perfuradora.encaixes, [cabeca] = u.encaixes, [trado] = cabeca.encaixes;
      const v = (t / 22) % 1;
      cabeca.position.z = -8.5 * (v < 0.6 ? suave(v / 0.6) : 1 - suave((v - 0.6) / 0.4));
      trado.rotation.z = -t * (v < 0.6 ? 4 : 1.2);
    }
    {
      const x = -45 + Math.sin(t * 0.17) * 11;
      cilindro.position.set(x, -14.5, 0);
      for (const r of cilindro.encaixes) r.rotation.y = x / 0.76;
    }
    {
      const base = bomba.encaixes.at(-1);
      base.rotation.z = 1.42 + Math.sin(t * 0.21) * 0.28;
      let braco = base;
      [-1.32, 0.52, 0.6, 0.52].forEach((g, i) => { [braco] = braco.encaixes; braco.rotation.y = g + Math.sin(t * 0.3 + i) * 0.05; });
    }
    {
      const v = (t / 26) % 1, sobe = v < 0.4 ? suave(v / 0.4) : v < 0.5 ? 1 : v < 0.9 ? 1 - suave((v - 0.5) / 0.4) : 0;
      cabina.position.set(12.1, -14.4, 0.3 + sobe * Math.max(3, Math.min(zEstrutura - 4.2, ALTO - 4)));
    }
    camiao.position.x = 4 + Math.sin(w * 0.8) * 9;
    lanca.rotation.z = -0.35 + 0.8 * Math.sin(t * 0.16);
    drone.position.set(52 + 13 * Math.cos(w * 0.7), -14, 37 + 5 * Math.sin(w * 1.4)); drone.rotation.z = w * 0.7 + 1.6;
    for (const { g, poses, l: [x, y, raio], i } of pessoas) {
      const a = (i % 2 ? 1 : -1) * t * 0.5 + i;
      g.position.set(x + Math.cos(a) * raio, y + Math.sin(a) * raio, 0);
      g.rotation.z = raio ? a + (i % 2 ? Math.PI / 2 : -Math.PI / 2) : i * 1.3 + 0.25 * Math.sin(t * 0.6 + i);
      const k = raio ? Math.floor(t * 6 + i) % 4 : Math.floor(t * 0.7 + i) % 4;
      poses.forEach((p, j) => { p.visible = j === k; });
    }
    indice.obras.forEach(([x, y, z], i) => gruasLonge(i, x, y, z, i * 2.1 + (i % 2 ? 1 : -1) * 1.1 * Math.sin(t * 0.13 + i)));
    const conta = [0, 0, 0, 0];
    for (let i = 0; i < 16; i++) {
      const v = i % 2 ? 1 : -1, k = (i >> 1) % 2 + (i % 2) * 2;
      const x = v * ((((i >> 1) * 65 + t * 9) % 520) - 260) + 40;
      carros[k](conta[k]++, x, 64 - v * 3.4, 0.02, v > 0 ? 0 : Math.PI);
    }
    for (let i = 0; i < 4; i++) { const k = (i % 2) * 2; carros[k](conta[k]++, -66.5, ((i * 37.5 + t * 7) % 150) - 95, 0.02, Math.PI / 2); }
    conta.forEach((n, k) => { for (; n < 6; n++) carros[k](n, 0, 0, -50, 0); });
  }

  /* ---------- Etiquetas: o que está debaixo do rato ---------- */
  const { etiquetas = {}, dica = '' } = window.CONTEUDO?.obra3d || {};
  const caixa = (x0, x1, y0, y1, z0, z1) => new Box3(new Vector3(x0, y0, z0), new Vector3(x1, y1, z1));
  const _inv = new Matrix4(), _b = new Box3();
  function caixaDe(no, fundo = true) {
    no.updateWorldMatrix(true, true);
    _inv.copy(no.matrixWorld).invert();
    const b = new Box3();
    const juntar = (o) => {
      if (o.isMesh) {
        o.geometry.computeBoundingBox();
        b.union(_b.copy(o.geometry.boundingBox).applyMatrix4(_m.multiplyMatrices(_inv, o.matrixWorld)));
      }
      if (fundo || o === no) o.children.forEach((c) => { if (fundo || c.isMesh) juntar(c); });
    };
    juntar(no);
    return b.expandByScalar(0.35);
  }
  const alvos = [];
  const marcar = (nome, o, b, ponto = false) => { if (etiquetas[nome]) alvos.push({ nome, o, b, ponto }); };
  mexer(1.2);   /* pose de repouso, para medir as caixas */
  for (const [m, p] of [[carregadora, true], [doFundo, false], [escavadora, true]]) {
    marcar('escavadora', m.encaixes[0], caixaDe(m.encaixes[0]), p);
    marcar('escavadora', m, caixaDe(m, false));
  }
  marcar('camiao', basculante, caixaDe(basculante), true);
  marcar('camiao', camiao, caixaDe(camiao));
  marcar('perfuradora', perfuradora, caixaDe(perfuradora), true);
  marcar('cilindro', cilindro, caixaDe(cilindro), true);
  marcar('betoneira', betoneira, caixaDe(betoneira), true);
  marcar('bomba', bomba, caixaDe(bomba, false), true);
  for (let b = bomba.encaixes.at(-1).encaixes[0]; b; [b] = b.encaixes) marcar('bomba', b, caixaDe(b, false));
  marcar('grua', lanca, caixa(-14, 44, -1.4, 1.4, -2, 7.5), true);
  marcar('grua', mundo, caixa(-LX / 2 + 2.6, -LX / 2 + 5.4, LY / 2 + 3.6, LY / 2 + 6.4, 0, GRUA));
  marcar('drone', drone, caixaDe(drone).expandByScalar(0.8), true);
  marcar('elevador', cabina, caixaDe(cabina), true);
  marcar('elevador', mundo, caixa(9.3, 10.7, -15.1, -13.7, 0, 40));
  for (const { g, poses } of pessoas) marcar('equipa', g, caixaDe(poses[0]).expandByScalar(0.3));
  marcar('iluminacao', mundo, caixa(-20, -18, -24.8, -23.2, 0, 9.6));
  marcar('iluminacao', mundo, caixa(29, 31, -23.8, -22.2, 0, 9.6));
  marcar('tijolo', mundo, caixa(4.2, 9, -16.8, -15.2, 0, 1.7));
  marcar('varoes', mundo, caixa(-0.2, 7.6, -18.6, -16.9, 0, 0.7));
  marcar('tubos', mundo, caixa(11.3, 14.7, -21.6, -17.1, 0, 1.1));
  marcar('terras', mundo, caixa(-8.2, 1, -24, -16.8, 0, 2));
  marcar('terras', mundo, caixa(-60, -47.5, 26, 41, 0, 3.2));
  marcar('contencao', mundo, caixa(px0, px1, py1 - 0.6, py1 + 0.5, indice.poco[4], 0.6), true);
  marcar('contencao', mundo, caixa(px1 - 0.6, px1 + 0.5, py0, py1, indice.poco[4], 0.6));
  marcar('fundacoes', mundo, caixa(px0 + 3, px0 + 17, py0 + 13, py1 - 8, indice.poco[4], -1.5));
  /* As partes do edifício mudam de altura com a obra */
  const partes = [
    ['modelo', () => [zEstrutura, ALTO + 0.4]], ['estrutura', () => [zFachada, zEstrutura]], ['fachada', () => [0, zFachada]]
  ].flatMap(([nome, zs]) => [[-LX / 2 - 1.2, LX / 2 + 1.2, ALTO + 0.6], [LX / 2 + 1.2, 40.4, 4 * PISO + 1.2]].map(([x0, x1, topo]) => ({
    nome, o: mundo, b: caixa(x0, x1, -LY / 2 - 1.2, LY / 2 + 1.2, 0, 1), zs, topo
  })));
  partes.push({ nome: 'andaime', o: mundo, b: caixa(-LX / 2 - 3.4, -LX / 2 - 1.2, -LY / 2 - 1, LY / 2 + 1, 0, 1), zs: () => [zFachada, zEstrutura], topo: ALTO });
  for (const p of partes) if (etiquetas[p.nome]) alvos.push(p);

  const raio = new Raycaster(), rLocal = raio.ray.clone(), _p = new Vector3(), _c = new Vector3(), _t = new Vector3();
  function existe(a) {
    if (a.zs) {
      const [z0, z1] = a.zs();
      a.b.min.z = Math.max(0, z0); a.b.max.z = Math.min(a.topo, z1);
      return a.b.max.z - a.b.min.z > 1;
    }
    if (a.o === mundo) return uChao.aberto.value > 0.95;
    for (let o = a.o; o; o = o.parent) if (!o.visible) return false;
    return a.nome === 'drone' || uChao.aberto.value > 0.95;
  }
  function apanhar(x, y, folga = 0) {
    raio.setFromCamera(_v2.set(x * 2 - 1, 1 - y * 2), camara);
    let melhor = null, perto = Infinity;
    for (const a of alvos) {
      if (!existe(a)) continue;
      rLocal.copy(raio.ray).applyMatrix4(_inv.copy(a.o.matrixWorld).invert());
      _b.copy(a.b);
      if (folga && !a.zs) _b.expandByScalar(folga);
      if (!rLocal.intersectBox(_b, _p)) continue;
      const d = _p.applyMatrix4(a.o.matrixWorld).distanceTo(raio.ray.origin);
      if (d < perto) { perto = d; melhor = a; }
    }
    return melhor;
  }
  const _v2 = new Vector2();

  /* Cantos azuis à volta do elemento, como uma seleção num programa BIM */
  const moldura = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial({ color: new Color(0.12, 0.75, 1.7), depthTest: false, transparent: true, fog: false }), 24);
  moldura.frustumCulled = false; moldura.renderOrder = 10; moldura.visible = false; moldura.matrixAutoUpdate = false;
  cena.add(moldura);
  function emoldurar(a) {
    const { min, max } = a.b;
    moldura.matrix.copy(a.o.matrixWorld); moldura.matrixWorldNeedsUpdate = true;
    const escala = _s.setFromMatrixScale(a.o.matrixWorld).x;
    const g = (_c.setFromMatrixPosition(a.o === mundo ? camara.matrixWorld : a.o.matrixWorld).distanceTo(a.o === mundo ? _t.set(7, 19, 0) : camara.position) * 0.0011) / escala;
    let n = 0;
    const lados = ['x', 'y', 'z'];
    for (let i = 0; i < 8; i++) {
      const canto = { x: i & 1 ? max.x : min.x, y: i & 2 ? max.y : min.y, z: i & 4 ? max.z : min.z };
      lados.forEach((l, k) => {
        const tam = Math.min((max[l] - min[l]) * 0.3, 3.2 / escala), sinal = i & (1 << k) ? -1 : 1;
        _v.set(canto.x, canto.y, canto.z); _v[l] += (sinal * tam) / 2;
        _s.set(g, g, g); _s[l] = tam + g;
        moldura.setMatrixAt(n++, _m.compose(_v, _q.identity(), _s));
      });
    }
    moldura.instanceMatrix.needsUpdate = true;
  }

  const ficha = document.createElement('div');
  ficha.className = 'obra-ficha';
  ficha.setAttribute('aria-hidden', 'true');
  ficha.innerHTML = '<span class="obra-ficha-tipo"></span><strong></strong><p></p>';
  const pista = document.createElement('div');
  pista.className = 'obra-pista';
  pista.setAttribute('aria-hidden', 'true');
  pista.textContent = dica;
  hero.append(ficha);
  if (matchMedia('(hover: hover)').matches && !estreito.matches) hero.append(pista);   /* sem rato não há aviso */
  const pontos = alvos.filter((a) => a.ponto).map((a) => {
    const e = document.createElement('i');
    e.className = 'obra-ponto';
    palco.append(e);
    return { a, e };
  });
  function noEcra(a, saida) {
    a.b.getCenter(saida); saida.z = a.b.max.z;
    if (a.nome === 'grua' && a.o === lanca) saida.set(1.4, -1.2, 0);
    if (a.zs) saida.z = (a.b.min.z + a.b.max.z) / 2;
    saida.applyMatrix4(a.o.matrixWorld).project(camara);
    saida.x = (saida.x * 0.5 + 0.5) * largura; saida.y = (0.5 - saida.y * 0.5) * altoPalco;
    return saida;
  }
  /* Um ponto atrás do edifício não se mostra */
  function tapado(a) {
    if (a.o === lanca) return false;
    a.b.getCenter(_p); _p.z = a.b.max.z; _p.applyMatrix4(a.o.matrixWorld);
    raio.ray.origin.copy(camara.position);
    raio.ray.direction.copy(_p).sub(camara.position);
    const longe = raio.ray.direction.length() - 1;
    raio.ray.direction.normalize();
    rLocal.copy(raio.ray).applyMatrix4(_inv.copy(mundo.matrixWorld).invert());
    return partes.some((q) => q.nome !== 'andaime' && existe(q) && rLocal.intersectBox(q.b, _c) && _c.applyMatrix4(mundo.matrixWorld).distanceTo(camara.position) < longe);
  }
  let escolhido = null, preso = 0, tamFicha = [290, 150];
  function escolher(a) {
    if (a === escolhido) return;
    const mudou = a?.nome !== escolhido?.nome;
    escolhido = a;
    moldura.visible = !!a;
    ficha.classList.toggle('visivel', !!a);
    if (a) pista.classList.add('vista');
    if (a && mudou) {
      const { tipo, titulo, texto } = etiquetas[a.nome];
      const [k, h, p] = ficha.children;
      k.textContent = tipo; h.textContent = titulo; p.textContent = texto;
      tamFicha = [ficha.offsetWidth, ficha.offsetHeight];
    }
  }
  function anotar() {
    const l = largura, h = altoPalco, baixo = estreito.matches;
    const livreY = baixo ? h - margem : 0;
    for (const { a, e } of pontos) {
      const { x, y, z } = noEcra(a, _t);
      const ver = existe(a) && !tapado(a) && a !== escolhido && z < 1 && x > (baixo ? 12 : l * 0.5) && x < l - 12 && y > livreY + 10 && y < h - 30;
      e.classList.toggle('visivel', ver);
      if (ver) e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    }
    if (!escolhido) return;
    if (!existe(escolhido)) { escolher(null); return; }
    emoldurar(escolhido);
    /* Largura que o elemento ocupa no ecrã, para a etiqueta ficar ao lado */
    let esq = Infinity, dir = -Infinity;
    for (let i = 0; i < 8; i++) {
      const { min, max } = escolhido.b;
      _p.set(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z).applyMatrix4(escolhido.o.matrixWorld).project(camara);
      esq = Math.min(esq, (_p.x * 0.5 + 0.5) * l); dir = Math.max(dir, (_p.x * 0.5 + 0.5) * l);
    }
    const { y } = noEcra(escolhido, _t);
    const [fl, fa] = tamFicha;
    let fx = esq - fl - 22;                                  /* de preferência à esquerda do elemento */
    if (baixo) fx = (l - fl) / 2;
    else if (fx < l * 0.42) fx = Math.min(dir + 22, l - fl - 16);
    let fy = baixo ? livreY + 8 : escolhido.zs && fx > esq ? 70 : y - fa / 2;
    fy = Math.max(baixo ? 0 : 16, Math.min(fy, h - fa - 40));
    ficha.style.transform = `translate(${fx.toFixed(1)}px, ${fy.toFixed(1)}px)`;
  }

  /* ---------- Ciclo ---------- */
  const INICIO = 0.56;
  let nivel = INICIO, alvo = INICIO, comando = false, visivel = true, pronto = false, pedido = 0, antes = 0, relogio = 4, quadro = 0, arranque = 0, nitidez = 1;
  let fase = Math.acos(1 - 2 * INICIO);
  let compositor, brilho;
  if (!direto) {
    compositor = new EffectComposer(render, new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: 4 }));
    compositor.addPass(new RenderPass(cena, camara));
    brilho = new UnrealBloomPass(new Vector2(4, 4), 0.28, 0.55, 1.1);
    compositor.addPass(brilho);
    compositor.addPass(new OutputPass());
  }
  function desenhar() {
    pousar(nivel); apontar();
    cena.updateMatrixWorld(); camara.updateMatrixWorld();
    anotar();
    if (direto) render.render(cena, camara); else compositor.render();
  }
  function medir() {
    margem = parseFloat(getComputedStyle(hero).paddingBottom);
    largura = palco.clientWidth; altoPalco = palco.clientHeight;
    const densidade = Math.min(Math.min(devicePixelRatio || 1, 1.5) * nitidez, Math.sqrt(maxPontos / (largura * altoPalco || 1)));
    render.setPixelRatio(densidade);
    render.setSize(largura, altoPalco, false);
    if (compositor) {
      compositor.setPixelRatio(render.getPixelRatio());
      compositor.setSize(largura, altoPalco);
      brilho.setSize((largura * densidade) / 2, (altoPalco * densidade) / 2);
    }
    desenhar();
  }
  /* Se a máquina não acompanha, a qualidade baixa sozinha, por degraus. Um degrau que não ajuda é desfeito.
     n: nitidez; pontos: milhões de pontos desenhados, no máximo. */
  const DEGRAUS = direto ? [
    { n: 1, pontos: 1.9, sombra: 6, folhas: 0.3 },
    { n: 0.9, pontos: 1.3, sombra: 10, folhas: 0.2 },
    { n: 0.8, pontos: 0.9, sombra: 24, folhas: 0.15 }
  ] : [
    { n: 1, pontos: 3.2, amostras: 4, sombra: 3, folhas: 0.5 },
    { n: 0.9, pontos: 1.8, amostras: 2, sombra: 5, folhas: 0.35, semBrilho: true },
    { n: 0.8, pontos: 1.1, amostras: 2, sombra: 12, folhas: 0.2, semBrilho: true }
  ];
  let degrau = 0;
  let degrauAntes = degrau, sombraCada = 3, mediaAntes = Infinity, fixo = false, tempos = [], somaTempos = 0, aquecer = 1500;
  function ajustar(d) {
    nitidez = d.n; maxPontos = d.pontos * 1e6; sombraCada = d.sombra;
    if (compositor) {
      brilho.enabled = !d.semBrilho;
      for (const r of [compositor.renderTarget1, compositor.renderTarget2]) { r.samples = d.amostras; r.dispose(); }
    }
    for (const [g, n] of copas) g.setDrawRange(0, Math.floor((n * d.folhas) / 6) * 6);
    medir();
  }
  function vigiar(ms) {
    /* Os primeiros quadros, e os que se seguem a uma mudança, são sempre lentos */
    if (fixo || ms > 1000) return;
    if (aquecer > 0) { aquecer -= ms; return; }
    tempos.push(ms); somaTempos += ms;
    if (somaTempos < 900) return;
    const media = tempos.sort((a, b) => a - b)[Math.floor(tempos.length * 0.6)];
    tempos = []; somaTempos = 0;
    if (media > mediaAntes * 0.92) { fixo = true; degrau = degrauAntes; ajustar(DEGRAUS[degrau]); return; }
    mediaAntes = Infinity;
    if (media < 24 || degrau === DEGRAUS.length - 1) return;
    mediaAntes = media; degrauAntes = degrau; aquecer = 400;
    degrau = Math.min(DEGRAUS.length - 1, degrau + (media > 45 ? 2 : 1));
    ajustar(DEGRAUS[degrau]);
  }
  function passo(agora) {
    pedido = 0;
    vigiar(agora - antes);
    const dt = Math.min(0.05, (agora - antes) / 1000 || 0.016);
    antes = agora;
    /* Arranca suavemente, a partir da posição da imagem parada, enquanto o 3D surge por cima dela */
    arranque = Math.min(1, arranque + dt / 0.7);
    const ritmo = arranque * arranque * (3 - 2 * arranque);
    relogio += dt * ritmo;
    if (preso) { comando = true; alvo = nivel; if (relogio > preso) { preso = 0; escolher(null); largar(); } }
    if (!comando) { fase += dt * 0.22 * ritmo; alvo = 0.5 - 0.5 * Math.cos(fase); olhar.ax = Math.sin(relogio * 0.18) * 0.55; }
    nivel += (alvo - nivel) * (1 - Math.exp(-dt * 5));
    olhar.x += (olhar.ax - olhar.x) * (1 - Math.exp(-dt * 3 * ritmo));
    olhar.y += (olhar.ay - olhar.y) * (1 - Math.exp(-dt * 3));
    mexer(relogio);
    render.shadowMap.autoUpdate = false;
    render.shadowMap.needsUpdate = quadro++ % sombraCada === 0;
    desenhar();
    continuar();
  }
  function continuar() {
    if (pronto && visivel && !document.hidden && !calmo && !pedido && !palco.dataset.parado) pedido = requestAnimationFrame(passo);
  }
  hero.style.touchAction = 'pan-y';
  const posicao = (e) => {
    const r = palco.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
  };
  hero.addEventListener('pointermove', (e) => {
    const [x, y] = posicao(e);
    if (e.pointerType === 'mouse') {
      escolher(e.target.closest('a, button, h1, p') ? null : apanhar(x, y, 0.4));
      comando = true;
      /* Com um elemento escolhido a vista fica quieta, para se poder ler */
      if (escolhido && !escolhido.zs) { alvo = nivel; olhar.ax = olhar.x; olhar.ay = olhar.y; return; }
    }
    alvo = entre(0.1, 0.9, x); olhar.ax = x * 2 - 1; olhar.ay = y * 2 - 1;
    comando = true;
    if (calmo) { nivel = alvo; olhar.x = olhar.ax; desenhar(); }
  });
  /* No telemóvel, um toque escolhe e outro, fora, fecha */
  hero.addEventListener('click', (e) => {
    if (e.target.closest('a, button')) return;
    escolher(apanhar(...posicao(e), leve ? 1.2 : 0.4));
    if (leve && escolhido) { preso = relogio + 7; alvo = nivel; olhar.ax = olhar.x; comando = true; }
    if (calmo) desenhar();
  });
  const largar = (e) => {
    comando = false; olhar.ay = 0; fase = Math.acos(1 - 2 * nivel);
    if (e?.pointerType === 'mouse') escolher(null);
  };
  hero.addEventListener('pointerleave', largar);
  hero.addEventListener('pointercancel', largar);
  new IntersectionObserver((e) => { visivel = e[0].isIntersecting; continuar(); }).observe(hero);
  document.addEventListener('visibilitychange', continuar);

  cena.matrixWorldAutoUpdate = false;   /* é feito uma vez por quadro, em desenhar() */
  mundo.traverse((o) => { if (o.isMesh && o !== carga && o !== abobada && !o.isPoints) { o.updateMatrix(); o.matrixAutoUpdate = false; } });
  /* Compila todos os materiais em paralelo antes do primeiro quadro. Um a um, no Windows, são mais de 3 segundos parados.
     O three.js conta os planos de corte pelo último objeto desenhado: por isso todos têm dois e desenha-se antes um triângulo com dois. */
  const dois = [nada(), nada()];
  cena.traverse((o) => { if (o.material && !o.material.clippingPlanes) o.material.clippingPlanes = dois; });
  const amostra = new Scene();
  amostra.add(new Mesh(new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(9), 3)), new ShaderMaterial({
    clippingPlanes: dois, vertexShader: 'void main(){gl_Position=vec4(0.);}', fragmentShader: 'void main(){gl_FragColor=vec4(0.);}'
  })));
  amostra.children[0].frustumCulled = false;
  if (compositor) render.setRenderTarget(compositor.renderTarget1);
  render.render(amostra, camara);
  const compilado = render.compileAsync(cena, camara);
  render.setRenderTarget(null);
  await compilado;
  mexer(relogio);
  ajustar(DEGRAUS[degrau]);
  /* ajustar() já desenhou o primeiro quadro, com tudo compilado: mostra-se logo e em movimento */
  palco.append(render.domElement);
  hero.classList.add('topo-vivo');
  pronto = true;
  new ResizeObserver(() => { if (palco.clientWidth !== largura || palco.clientHeight !== altoPalco) medir(); }).observe(palco);
  /* Para os testes: desenha um instante certo */
  palco.instante = (u, ox = 0, oy = 0, t = 4) => { nivel = u; olhar.x = ox; olhar.y = oy; mexer(t); render.shadowMap.needsUpdate = true; desenhar(); return render.info.render; };
  palco.estado = () => ({ degrau, fixo, mediaAntes, placa, direto, programas: render.info.programs.length });
  palco.ajustar = (d) => { fixo = true; ajustar(d); };
  palco.DEGRAUS = DEGRAUS;
  palco.apanhar = (x, y) => { const a = apanhar(x, y, 0.4); escolher(a); desenhar(); return a?.nome; };
  palco.pontos = () => alvos.filter(existe).map((a) => { const { x, y } = noEcra(a, _t); return [a.nome, Math.round(x), Math.round(y)]; });
  continuar();
}
