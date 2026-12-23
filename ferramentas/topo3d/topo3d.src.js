/* Edifício interativo do topo da página inicial (three.js).
   Gera assets/js/topo3d.js. Para recompilar, ver GUIA.md. */
import {
  AdditiveBlending, BackSide, BoxGeometry, BufferGeometry, CanvasTexture, Color, DirectionalLight, Float32BufferAttribute,
  Group, HemisphereLight, IcosahedronGeometry, InstancedMesh, LineBasicMaterial, LineSegments, Matrix4, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, PCFSoftShadowMap, PerspectiveCamera, Plane, PlaneGeometry, PMREMGenerator, PointLight, Points,
  PointsMaterial, Quaternion, Scene, ShaderMaterial, SphereGeometry, SRGBColorSpace, ACESFilmicToneMapping, Vector3, WebGLRenderer
} from 'three';

const palco = document.querySelector('[data-topo3d]');
if (palco) iniciar(palco);

function iniciar(palco) {
  const hero = palco.closest('.hero');
  const cursor = hero.querySelector('.topo-cursor input');
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let render;
  try {
    render = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (erro) {
    hero.classList.add('topo-fixo'); /* sem WebGL fica a imagem */
    return;
  }
  render.localClippingEnabled = true;
  render.shadowMap.enabled = true;
  render.shadowMap.type = PCFSoftShadowMap;
  render.shadowMap.autoUpdate = false;
  render.toneMapping = ACESFilmicToneMapping;
  render.toneMappingExposure = 1.12;
  palco.append(render.domElement);

  let semente = 11;
  const acaso = () => (semente = (semente * 16807) % 2147483647) / 2147483647;

  const cena = new Scene();
  const camara = new PerspectiveCamera(30, 1, 1, 600);

  /* Ambiente para os reflexos dos vidros: céu ao anoitecer */
  const ceu = new Scene();
  ceu.add(new Mesh(new SphereGeometry(50, 24, 16), new ShaderMaterial({
    side: BackSide,
    vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 p;void main(){float h=p.y;vec3 c=mix(vec3(.10,.34,.62),vec3(.02,.05,.14),smoothstep(0.,.7,h));c+=vec3(1.1,.5,.2)*exp(-abs(h-.03)*14.)*smoothstep(-.1,.9,p.x);c=mix(vec3(.01,.015,.03),c,smoothstep(-.04,.02,h));gl_FragColor=vec4(c,1.);}'
  })));
  const pmrem = new PMREMGenerator(render);
  cena.environment = pmrem.fromScene(ceu, 0.02).texture;
  cena.environmentIntensity = 0.6;

  cena.add(new HemisphereLight('#93aed6', '#0a0d16', 0.5));
  const luz = new DirectionalLight('#d3e4fb', 2.0);
  luz.position.set(-50, 85, 60);
  luz.castShadow = true;
  luz.shadow.mapSize.set(1024, 1024);
  Object.assign(luz.shadow.camera, { left: -55, right: 55, top: 65, bottom: -45, far: 240 });
  luz.shadow.bias = -0.0008;
  luz.shadow.normalBias = 0.05;
  cena.add(luz);
  const quente = new DirectionalLight('#ff9a55', 1.5);
  quente.position.set(80, 22, -30);
  cena.add(quente);

  /* ---------- Medidas ---------- */
  const vao = 5.6, piso = 3.7, pisos = 14, nx = 6, nz = 4;
  const larg = nx * vao, prof = nz * vao, alto = pisos * piso;
  const volumes = [
    { x: 0, z: 0, nx, nz, n: pisos },
    { x: larg / 2 + 2 * vao, z: 0, nx: 4, nz, n: 4 }
  ];

  /* Planos de corte: estrutura até "obra", fachada uns pisos abaixo, linhas digitais acima */
  const ate = () => new Plane(new Vector3(0, -1, 0), 0);
  const pEstrutura = ate(), pFachada = ate(), pLinhas = new Plane(new Vector3(0, 1, 0), 0);

  const betao = new MeshStandardMaterial({ color: '#d3cdc4', roughness: 0.82, clippingPlanes: [pEstrutura], clipShadows: true });
  const metal = new MeshStandardMaterial({ color: '#d8d6d2', roughness: 0.4, metalness: 0.6, clippingPlanes: [pFachada] });
  const folhas = new MeshStandardMaterial({ color: '#2f7a55', roughness: 0.9, clippingPlanes: [pFachada] });
  const caixa = new BoxGeometry(1, 1, 1);

  const m4 = new Matrix4(), q0 = new Quaternion();
  const junta = (geo, mat, itens, sombra) => {
    const malha = new InstancedMesh(geo, mat, itens.length);
    itens.forEach((i, n) => malha.setMatrixAt(n, m4.compose(new Vector3(i[0], i[1], i[2]), q0, new Vector3(i[3], i[4], i[5]))));
    malha.castShadow = malha.receiveShadow = !!sombra;
    malha.frustumCulled = false;
    edificio.add(malha);
  };
  const edificio = new Group();
  cena.add(edificio);

  /* Interiores vistos pelas janelas */
  const interiores = Array.from({ length: 10 }, (_, n) => {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 160;
    const g = c.getContext('2d');
    const morno = n < 9;
    const grad = g.createLinearGradient(0, 0, 0, 160);
    grad.addColorStop(0, morno ? '#fff0d6' : '#cfeaff');
    grad.addColorStop(0.14, morno ? '#f3c68c' : '#6fa9d2');
    grad.addColorStop(1, morno ? '#7a4c26' : '#1d4060');
    g.fillStyle = grad; g.fillRect(0, 0, 128, 160);
    g.fillStyle = 'rgba(255,248,228,.95)';
    for (let i = 0; i < 3; i++) g.fillRect(12 + i * 40, 7, 24, 3);
    g.fillStyle = 'rgba(24,14,8,.7)';
    for (let i = 0; i < 3; i++) { const h = 18 + acaso() * 30; g.fillRect(acaso() * 100, 160 - h, 10 + acaso() * 26, h); }
    if (acaso() > 0.4) { const x = 20 + acaso() * 80; g.beginPath(); g.arc(x, 94, 6, 0, 7); g.fill(); g.fillRect(x - 7, 101, 14, 59); }
    if (acaso() > 0.55) { g.fillStyle = 'rgba(30,20,14,.45)'; for (let y = 0; y < 30 + acaso() * 50; y += 5) g.fillRect(0, y, 128, 3); }
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
    return new MeshStandardMaterial({ color: '#0a0d14', emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.4 + acaso() * 0.55, roughness: 0.08, metalness: 0.2, clippingPlanes: [pFachada] });
  });
  const vidroEscuro = new MeshStandardMaterial({ color: '#4f86bd', emissive: '#0b2747', emissiveIntensity: 0.55, roughness: 0.06, metalness: 0.95, clippingPlanes: [pFachada] });

  /* ---------- Construção ---------- */
  const blocos = [], perfis = [], verdes = [], linhas = [], contorno = [];
  const vidros = Array.from({ length: 11 }, () => []);
  const L = (a, x1, y1, z1, x2, y2, z2) => a.push(x1, y1, z1, x2, y2, z2);
  const arestas = (a, x, y, z, w, h, d) => {
    const X = [x - w / 2, x + w / 2], Y = [y - h / 2, y + h / 2], Z = [z - d / 2, z + d / 2];
    for (const i of X) for (const j of Y) L(a, i, j, Z[0], i, j, Z[1]);
    for (const i of X) for (const k of Z) L(a, i, Y[0], k, i, Y[1], k);
    for (const j of Y) for (const k of Z) L(a, X[0], j, k, X[1], j, k);
  };

  volumes.forEach((v, nv) => {
    const w = v.nx * vao, d = v.nz * vao, x0 = v.x - w / 2, z0 = v.z - d / 2;
    for (let f = 0; f <= v.n; f++) {
      const y = f * piso;
      const aba = nv ? 0.8 : 1.6;
      blocos.push([v.x, y, v.z, w + aba, 0.4, d + aba]);
      arestas(linhas, v.x, y, v.z, w + aba, 0.4, d + aba);
      if (f === v.n) break;
      for (let i = 0; i <= v.nx; i++) for (let k = 0; k <= v.nz; k++) {
        const x = x0 + i * vao, z = z0 + k * vao;
        blocos.push([x, y + piso / 2, z, 0.6, piso, 0.6]);
        if (i === 0 || i === v.nx || k === 0 || k === v.nz) arestas(linhas, x, y + piso / 2, z, 0.6, piso, 0.6);
      }
      for (let i = 0; i <= v.nx; i++) L(linhas, x0 + i * vao, y, z0, x0 + i * vao, y, z0 + d);
      if (f % 2 === 0) {
        for (let k = 0; k < v.nz; k++) { L(linhas, x0, y, z0 + k * vao, x0, y + piso, z0 + (k + 1) * vao); }
        L(linhas, x0, y, z0 + d, x0 + vao, y + piso, z0 + d);
        L(linhas, x0 + w - vao, y + piso, z0 + d, x0 + w, y, z0 + d);
      }
      /* Fachada: frente, lado esquerdo e lado direito */
      let aceso = 0, resto = 0; /* as luzes acendem em salas de várias janelas */
      const janela = (x, z, dx, dz) => {
        if (resto-- <= 0) { aceso = acaso() < (f === 0 ? 0.95 : 0.4); resto = 1 + Math.floor(acaso() * 4); }
        const alvo = aceso ? Math.floor(acaso() * 10) : 10;
        vidros[alvo].push([x, y + piso / 2, z, dx, piso - 0.4, dz]);
      };
      for (let q = 0; q < v.nx * 2; q++) {
        const x = x0 + (q + 0.5) * vao / 2;
        janela(x, z0 + d + 0.18, vao / 2 - 0.12, 0.06);
        perfis.push([x + vao / 4, y + piso / 2, z0 + d + 0.36, 0.12, piso, 0.42]);
      }
      for (let q = 0; q < v.nz * 2; q++) {
        const z = z0 + (q + 0.5) * vao / 2;
        for (const lado of [-1, 1]) {
          if (nv === 0 && lado === 1 && f < volumes[1].n) continue;
          if (nv === 1 && lado === -1) continue;
          const x = v.x + lado * (w / 2 + 0.18);
          janela(x, z, 0.06, vao / 2 - 0.12);
          perfis.push([x + lado * 0.18, y + piso / 2, z + vao / 4, 0.42, piso, 0.12]);
        }
      }
    }
    blocos.push([v.x + (nv ? 4 : 3), v.n * piso / 2 + (nv ? 0.6 : 1.6), v.z - 2, 6, v.n * piso + (nv ? 1.2 : 3.2), 6]);
    /* Cobertura ajardinada no corpo baixo */
    if (nv) for (let i = 0; i < 26; i++) {
      const s = 0.7 + acaso() * 1.3;
      verdes.push([x0 + 1.6 + acaso() * (w - 3), v.n * piso + 0.3 + s * 0.55, z0 + d - 1.2 - acaso() * 9, s, s * (0.8 + acaso() * 0.7), s]);
    }
  });

  junta(caixa, betao, blocos, true);
  junta(caixa, metal, perfis);
  junta(new IcosahedronGeometry(1, 1), folhas, verdes);
  vidros.forEach((v, i) => v.length && junta(caixa, i === 10 ? vidroEscuro : interiores[i], v));

  const traco = (pontos, cor, opacidade, planos) => {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pontos, 3));
    const o = new LineSegments(g, new LineBasicMaterial({ color: cor, transparent: true, opacity: opacidade, blending: AdditiveBlending, depthWrite: false, clippingPlanes: planos || [] }));
    o.frustumCulled = false;
    return o;
  };
  edificio.add(traco(linhas, '#37c3ff', 0.5, [pLinhas]));

  /* Grua */
  const g1 = [], gx = -larg / 2 + 7, gz = -prof / 2 - 5, gh = alto + 9;
  for (let y = 0; y < gh; y += 2.2) {
    arestas(g1, gx, y + 1.1, gz, 1.8, 2.2, 1.8);
    L(g1, gx - 0.9, y, gz + 0.9, gx + 0.9, y + 2.2, gz + 0.9);
  }
  const lanca = new Group(), g2 = [];
  for (let i = -7; i < 19; i++) {
    const u = i * 1.8;
    for (const s of [-0.7, 0.7]) { L(g2, u, 0, s, u + 1.8, 0, s); L(g2, u, 0, s, u + 0.9, 1.6, 0); L(g2, u + 0.9, 1.6, 0, u + 1.8, 0, s); }
    L(g2, u - 0.9, 1.6, 0, u + 0.9, 1.6, 0);
  }
  L(g2, 0, 7, 0, 30, 1.6, 0); L(g2, 0, 7, 0, -11, 1.6, 0); L(g2, -0.7, 0, 0, 0, 7, 0); L(g2, 0.7, 0, 0, 0, 7, 0);
  L(g2, 24, 0, 0, 24, -8, 0); arestas(g2, 24, -8.6, 0, 3, 0.5, 1);
  lanca.position.set(gx, gh, gz);
  lanca.add(traco(g2, '#ffb868', 0.85));
  edificio.add(traco(g1, '#ffb868', 0.6), lanca);

  /* Luzes de obra nos pisos em construção */
  const luzes = [0, 1].map((i) => { const p = new PointLight('#ffb25e', 120, 24, 1.7); p.position.set(i ? 8 : -7, 0, 4); edificio.add(p); return p; });

  /* Plano de varrimento, no ponto onde o digital passa a obra */
  const varre = new Group();
  const lv = [];
  const vw = larg + 3.4, vd = prof + 3.4;
  L(lv, -vw / 2, 0, vd / 2, vw / 2, 0, vd / 2); L(lv, -vw / 2, 0, -vd / 2, vw / 2, 0, -vd / 2);
  L(lv, -vw / 2, 0, -vd / 2, -vw / 2, 0, vd / 2); L(lv, vw / 2, 0, -vd / 2, vw / 2, 0, vd / 2);
  const folha = new Mesh(new PlaneGeometry(vw, vd), new MeshBasicMaterial({ color: '#00a7e1', transparent: true, opacity: 0.16, blending: AdditiveBlending, depthWrite: false, side: 2 }));
  folha.rotation.x = -Math.PI / 2;
  varre.add(folha, traco(lv, '#8fe3ff', 1));
  edificio.add(varre);

  /* Chão: malha que se desvanece, com brilho por baixo do edifício */
  const chao = new Mesh(new PlaneGeometry(260, 260), new ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 p;
      float malha(float t){vec2 g=abs(fract(p/t-.5)-.5)/fwidth(p/t);return 1.-min(min(g.x,g.y),1.);}
      void main(){float d=length(p-vec2(8.,0.));float f=exp(-d*d/3600.);
      float a=malha(5.6)*.30*f+malha(28.)*.30*f;
      vec2 q=max(abs(p-vec2(11.,0.))-vec2(28.,11.5),0.);float b=exp(-length(q)*.13)*.34;
      gl_FragColor=vec4(mix(vec3(.0,.62,.95),vec3(1.,.62,.28),b*.9),a+b*.55);}`
  }));
  chao.rotation.x = -Math.PI / 2;
  chao.position.y = -0.25;
  chao.renderOrder = -1;
  edificio.add(chao);

  /* Nuvem de pontos do levantamento, a subir do modelo */
  const np = 1500, pp = new Float32Array(np * 3), base = [];
  for (let i = 0; i < np; i++) {
    const frente = acaso() < 0.5;
    base.push([(frente ? acaso() - 0.5 : acaso() > 0.5 ? 0.5 : -0.5) * (larg + 2), acaso(), (frente ? (acaso() > 0.5 ? 0.5 : -0.5) : acaso() - 0.5) * (prof + 2), 0.5 + acaso()]);
  }
  const gp = new BufferGeometry();
  gp.setAttribute('position', new Float32BufferAttribute(pp, 3));
  const nuvem = new Points(gp, new PointsMaterial({ color: '#7fdcff', size: 0.26, transparent: true, opacity: 0.8, blending: AdditiveBlending, depthWrite: false }));
  nuvem.frustumCulled = false;
  edificio.add(nuvem);

  /* ---------- Estado ---------- */
  const estado = { nivel: calmo ? alvoCursor() : 0, alvo: alvoCursor(), giro: 0, giroAlvo: 0, incl: 0, inclAlvo: 0, t: 0 };
  function alvoCursor() { return (cursor ? Number(cursor.value) : 62) / 100; }

  let sombraEm = -1;
  function aplicar() {
    const y = estado.nivel * (alto + 5) - 0.3;
    pEstrutura.constant = y;
    pFachada.constant = estado.nivel > 0.985 ? 1e3 : y - piso * 3.4 * Math.min(1, (1 - estado.nivel) * 6);
    pLinhas.constant = -y;
    varre.position.y = y;
    varre.visible = estado.nivel > 0.01 && estado.nivel < 0.985;
    luzes.forEach((p, i) => { p.position.y = Math.max(1, y - piso * (1.2 + i * 1.3)); p.intensity = estado.nivel > 0.08 && estado.nivel < 0.97 ? 120 : 0; });
    const topo = alto + 13;
    const a = gp.attributes.position.array;
    for (let i = 0; i < np; i++) {
      const b = base[i];
      const s = (b[1] + estado.t * 0.012 * b[3]) % 1;
      const py = y + s * (topo - y);
      const abre = 1 + s * s * 0.5;
      a[i * 3] = b[0] * abre; a[i * 3 + 1] = py; a[i * 3 + 2] = b[2] * abre;
    }
    gp.attributes.position.needsUpdate = true;
    nuvem.material.opacity = 0.8 * Math.min(1, (1 - estado.nivel) * 5);
    lanca.rotation.y = -0.25 + Math.sin(estado.t * 0.16) * 0.45;
    if (Math.abs(estado.nivel - sombraEm) > 0.0005) { sombraEm = estado.nivel; render.shadowMap.needsUpdate = true; }
  }

  const foco = new Vector3();
  document.fonts?.ready.then(() => { enquadrar(); desenhar(); });
  function enquadrar() {
    const W = palco.clientWidth, H = palco.clientHeight;
    if (!W || !H) return;
    const estreito = W < 861;
    render.setPixelRatio(Math.min(devicePixelRatio || 1, estreito ? 1.75 : 2));
    render.setSize(W, H, false);
    camara.aspect = W / H;
    /* No computador o edifício fica à direita do texto; no telemóvel, por baixo */
    camara.fov = 28;
    let dx = 0, dy, dist;
    if (estreito) {
      const corte = H * Number(getComputedStyle(hero).getPropertyValue('--corte')) / 100;
      dist = 182 * H / 410;
      dy = -(H / 2 - 178 - corte);
    } else {
      /* Cabe entre o fim do título e a margem direita */
      const texto = document.createRange();
      texto.selectNodeContents(hero.querySelector('.h1-brand'));
      const fim = texto.getBoundingClientRect().right - palco.getBoundingClientRect().left + 24;
      const livre = Math.min(W - fim - 24, 760);
      const larguraEdificio = 62;
      dist = Math.max(176, H * larguraEdificio / (2 * Math.tan(camara.fov * Math.PI / 360) * livre));
      dx = -(fim + livre / 2 - W / 2);
      dy = H * 0.055;
    }
    camara.userData.dist = dist;
    camara.setViewOffset(W, H, dx, dy, W, H);
    camara.userData.estreito = estreito;
    camara.updateProjectionMatrix();
  }

  function desenhar() {
    const a = -0.62 + estado.giro, dist = camara.userData.dist, alt = 0.1 + estado.incl;
    foco.set(camara.userData.estreito ? 11 : 9, alto * 0.47, 0);
    camara.position.set(foco.x + Math.sin(a) * dist * Math.cos(alt), foco.y + Math.sin(alt) * dist, Math.cos(a) * dist * Math.cos(alt));
    camara.lookAt(foco);
    aplicar();
    render.render(cena, camara);
  }

  /* ---------- Interação ---------- */
  hero.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    const r = hero.getBoundingClientRect();
    estado.giroAlvo = ((e.clientX - r.left) / r.width - 0.5) * -0.75;
    estado.inclAlvo = ((e.clientY - r.top) / r.height - 0.5) * 0.16;
    if (calmo) { estado.giro = estado.giroAlvo; estado.incl = estado.inclAlvo; desenhar(); }
  });
  hero.addEventListener('pointerleave', () => { estado.giroAlvo = estado.inclAlvo = 0; });
  if (cursor) {
    const mover = () => {
      cursor.style.setProperty('--valor', cursor.value + '%');
      estado.alvo = alvoCursor();
      estado.mexeu = true;
      if (calmo) { estado.nivel = estado.alvo; desenhar(); }
    };
    cursor.addEventListener('input', mover);
    cursor.style.setProperty('--valor', cursor.value + '%');
  }

  let visivel = true, pedido = 0, antes = 0;
  function passo(agora) {
    pedido = 0;
    const dt = Math.min(0.05, (agora - antes) / 1000 || 0.016);
    antes = agora;
    estado.t += dt;
    const suave = 1 - Math.exp(-dt * (estado.mexeu ? 7 : 1.5));
    estado.nivel += (estado.alvo - estado.nivel) * suave;
    estado.giro += (estado.giroAlvo + Math.sin(estado.t * 0.22) * 0.07 - estado.giro) * (1 - Math.exp(-dt * 3));
    estado.incl += (estado.inclAlvo - estado.incl) * (1 - Math.exp(-dt * 3));
    desenhar();
    continuar();
  }
  function continuar() {
    if (!pedido && visivel && !document.hidden && !calmo) pedido = requestAnimationFrame(passo);
  }
  new IntersectionObserver((e) => { visivel = e[0].isIntersecting; continuar(); }).observe(hero);
  document.addEventListener('visibilitychange', continuar);
  new ResizeObserver(() => { enquadrar(); desenhar(); }).observe(palco);

  render.domElement.addEventListener('webglcontextlost', () => { hero.classList.remove('topo-vivo'); hero.classList.add('topo-fixo'); });
  enquadrar();
  desenhar();
  hero.classList.add('topo-vivo');
  continuar();

  /* Usado só para gerar a imagem de reserva e nos testes */
  palco.topo3d = { estado, desenhar, foto: () => { desenhar(); return render.domElement.toDataURL('image/png'); } };
}
