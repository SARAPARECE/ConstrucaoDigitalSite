/* Topo da página inicial: o edifício passa de modelo digital a obra construída.
   São dois vídeos em assets/video/, feitos com ferramentas/topo/:
   - topo.mp4 (computador): a posição do rato escolhe o instante, nos dois sentidos;
   - topo-telemovel.mp4: só a zona do edifício, ida e volta, em repetição.
   Se o vídeo não carregar, fica a imagem fixa definida no CSS. */
(() => {
  const palco = document.querySelector('[data-topo]');
  if (!palco) return;
  const hero = palco.closest('.hero');
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const estreito = matchMedia('(max-width: 860px)');
  const telemovel = matchMedia('(max-width: 600px)').matches;
  if (telemovel && calmo) return;

  const INICIO = 0.6;
  /* Tamanho da cena completa e onde começa, na horizontal, o recorte do telemóvel */
  const CENA = { l: 1920, a: 872 };
  const RECORTE = telemovel ? 920 : 0;

  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.setAttribute('muted', '');
  video.setAttribute('playsinline', '');
  video.preload = 'auto';
  video.loop = telemovel;

  const tela = document.createElement('canvas');
  const ctx = tela.getContext('2d');
  let nivel = INICIO, alvo = INICIO, comando = false, pronto = false;
  let visivel = true, pedido = 0, antes = 0, fase = Math.acos(1 - 2 * INICIO);

  /* ---------- Desenhar ---------- */
  function pintar() {
    const L = tela.width, A = tela.height, { l, a } = CENA;
    let escala, x, y;
    if (estreito.matches) {
      /* Ecrã estreito: o edifício (à direita na cena) fica por baixo do texto */
      const alto = parseFloat(getComputedStyle(hero).paddingBottom) * L / palco.clientWidth;
      escala = Math.max(alto / (l * 0.37), L / l);
      x = Math.max(L - l * escala, L / 2 - l * escala * 0.75);
      y = A - a * escala;
    } else {
      escala = Math.max(L / l, A / a);
      x = L - l * escala;
      /* Em janelas muito largas e baixas, desce um pouco para não cortar o último piso */
      y = A - a * escala + Math.min(L * 0.02, Math.max(0, L / 2.75 - A));
    }
    ctx.drawImage(video, x + RECORTE * escala, y, (l - RECORTE) * escala, a * escala);
  }
  /* Em ecrã estreito, o cimo da imagem funde-se com o fundo do topo */
  function esbater() {
    const alto = parseFloat(getComputedStyle(hero).paddingBottom) * tela.width / palco.clientWidth;
    const y = tela.height - alto;
    const g = ctx.createLinearGradient(0, y, 0, y + alto * 0.12);
    g.addColorStop(0, '#000');
    g.addColorStop(1, 'transparent');
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, tela.width, y + alto * 0.12);
    ctx.globalCompositeOperation = 'source-over';
  }
  function desenhar() {
    if (!pronto || video.readyState < 2) return;
    ctx.clearRect(0, 0, tela.width, tela.height);
    pintar();
    if (estreito.matches) esbater();
  }
  function medir() {
    const densidade = Math.min(devicePixelRatio || 1, 2);
    tela.width = Math.round(palco.clientWidth * densidade);
    tela.height = Math.round(palco.clientHeight * densidade);
    desenhar();
  }

  /* ---------- Computador: o vídeo segue o rato ---------- */
  /* Só se pede um instante novo quando o anterior já apareceu, para não encravar. */
  function procurar() {
    if (!pronto || video.seeking) return;
    const t = nivel * (video.duration - 0.05);
    if (Math.abs(t - video.currentTime) > 0.01) video.currentTime = t;
  }
  /* Folga nas pontas, para se chegar ao princípio e ao fim. Quando o rato sai do
     topo, a obra segue sozinha. */
  function seguir(e) {
    const r = hero.getBoundingClientRect();
    alvo = Math.min(1, Math.max(0, ((e.clientX - r.left) / r.width - 0.1) / 0.8));
    comando = true;
    if (calmo) { nivel = alvo; procurar(); } else continuar();
  }
  function largar() {
    comando = false;
    fase = Math.acos(1 - 2 * nivel);
    continuar();
  }
  function passo(agora) {
    pedido = 0;
    const dt = Math.min(0.05, (agora - antes) / 1000 || 0.016);
    antes = agora;
    if (!comando) { fase += dt * 0.35; alvo = 0.5 - 0.5 * Math.cos(fase); }
    nivel += (alvo - nivel) * (1 - Math.exp(-dt * 7));
    if (Math.abs(alvo - nivel) < 0.0005) nivel = alvo;
    procurar();
    if (nivel !== alvo || !comando) continuar();
  }

  /* ---------- Telemóvel: o vídeo corre em repetição ---------- */
  function correr() {
    pedido = 0;
    desenhar();
    continuar();
  }

  function continuar() {
    const ativo = pronto && visivel && !document.hidden && !calmo;
    if (telemovel) {
      if (!ativo) video.pause();
      else if (video.paused) video.play().catch(() => {});
    }
    if (ativo && !pedido) pedido = requestAnimationFrame(telemovel ? correr : passo);
  }

  /* ---------- Começar ---------- */
  function abrir(origem) {
    return new Promise((certo, erro) => {
      video.onloadeddata = certo;
      video.onerror = erro;
      video.src = origem;
      video.load();
    });
  }
  /* Descarrega-se inteiro, para o rato poder saltar logo para qualquer instante */
  async function descarregar(origem) {
    const resposta = await fetch(origem);
    if (!resposta.ok) throw new Error(resposta.status);
    return URL.createObjectURL(await resposta.blob());
  }
  async function carregar() {
    if (telemovel) await abrir(palco.dataset.videoTelemovel);
    else await descarregar(palco.dataset.video).then(abrir).catch(() => abrir(palco.dataset.video));
    if (telemovel) {
      await video.play();
    } else {
      video.currentTime = INICIO * (video.duration - 0.05);
      await new Promise((certo) => video.addEventListener('seeked', certo, { once: true }));
      video.addEventListener('seeked', () => { desenhar(); if (comando) procurar(); });
    }
    pronto = true;
    medir();
    palco.append(tela);
    hero.classList.add('topo-vivo');
    continuar();
  }

  if (!telemovel) {
    hero.addEventListener('pointermove', seguir);
    hero.addEventListener('pointerleave', largar);
    hero.addEventListener('pointercancel', largar);
    hero.style.touchAction = 'pan-y';
  }
  new IntersectionObserver((e) => { visivel = e[0].isIntersecting; continuar(); }).observe(hero);
  document.addEventListener('visibilitychange', continuar);
  new ResizeObserver(medir).observe(palco);
  carregar().catch(() => {});
})();
