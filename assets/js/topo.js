/* Topo da página inicial: o edifício passa de modelo digital a obra construída.
   São imagens em sequência (assets/img/topo/00.webp, 01.webp, ...), geradas com
   ferramentas/topo/cena.py. A posição do rato escolhe a imagem, nos dois sentidos. */
(() => {
  const palco = document.querySelector('[data-topo]');
  if (!palco) return;
  const hero = palco.closest('.hero');
  const total = Number(palco.dataset.topo);
  const pasta = palco.dataset.pasta;
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tatil = matchMedia('(hover: none)').matches;
  const estreito = matchMedia('(max-width: 860px)');
  const INICIO = 0.6;
  const EDIFICIO = 0.575; /* onde começa o edifício, da esquerda para a direita da imagem */

  const tela = document.createElement('canvas');
  const ctx = tela.getContext('2d');
  const imagens = new Array(total);
  const inicial = Math.round(INICIO * (total - 1)) / (total - 1);
  let nivel = inicial, alvo = inicial, comando = false, ultimo = -1;
  let visivel = true, pedido = 0, antes = 0, fase = 0, fimTitulo = 0;

  /* ---------- Carregar: primeiro a inicial, depois de 8 em 8, 4 em 4... ---------- */
  function ordem() {
    const lista = [Math.round(INICIO * (total - 1)), 0, total - 1];
    for (const salto of [8, 4, 2, 1]) for (let i = 0; i < total; i += salto) lista.push(i);
    return [...new Set(lista)];
  }
  function carregar(i) {
    const img = new Image();
    img.src = `${pasta}${String(i).padStart(2, '0')}.webp`;
    return img.decode().then(() => { imagens[i] = img; ultimo = -1; continuar(); }, () => {});
  }
  async function carregarTudo() {
    const fila = ordem();
    await carregar(fila.shift());
    desenhar();
    if (!imagens.some(Boolean)) return;
    palco.append(tela);
    hero.classList.add('topo-vivo');
    const linha = async () => { while (fila.length) await carregar(fila.shift()); };
    await Promise.all([linha(), linha(), linha(), linha()]);
  }

  /* ---------- Desenhar ---------- */
  function vizinha(i, passo) {
    for (let k = i; k >= 0 && k < total; k += passo) if (imagens[k]) return k;
    return -1;
  }
  function pintar(img, opacidade) {
    const L = tela.width, A = tela.height, l = img.naturalWidth, a = img.naturalHeight;
    ctx.globalAlpha = opacidade;
    if (estreito.matches) {
      /* Telemóvel: o edifício (à direita na imagem) fica por baixo do texto */
      const alto = parseFloat(getComputedStyle(hero).paddingBottom) * L / palco.clientWidth;
      const escala = Math.max(alto / a, L / (l * 0.48));
      ctx.drawImage(img, L / 2 - l * escala * 0.755, A - a * escala, l * escala, a * escala);
    } else {
      const escala = Math.max(L / l, A / a);
      /* Se o título chegar ao edifício, a imagem desvia-se para a direita e a
         primeira coluna, que só tem céu e chão, estica até à margem */
      const x = Math.max(L - l * escala, fimTitulo * L / palco.clientWidth - l * escala * EDIFICIO);
      const y = A - a * escala;
      if (x > 0) ctx.drawImage(img, 0, 0, 2, a, 0, y, Math.ceil(x) + 1, a * escala);
      ctx.drawImage(img, x, y, l * escala, a * escala);
    }
    ctx.globalAlpha = 1;
  }
  /* No telemóvel o cimo da imagem funde-se com o fundo do topo */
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
    if (nivel === ultimo) return;
    const pos = nivel * (total - 1);
    let baixo = vizinha(Math.floor(pos), -1), cima = vizinha(Math.ceil(pos), 1);
    if (baixo < 0) baixo = cima;
    if (cima < 0) cima = baixo;
    if (baixo < 0) return;
    ultimo = nivel;
    ctx.clearRect(0, 0, tela.width, tela.height);
    pintar(imagens[baixo], 1);
    if (cima !== baixo) pintar(imagens[cima], (pos - baixo) / (cima - baixo));
    if (estreito.matches) esbater();
  }
  function medir() {
    const densidade = Math.min(devicePixelRatio || 1, 2);
    tela.width = Math.round(palco.clientWidth * densidade);
    tela.height = Math.round(palco.clientHeight * densidade);
    const texto = document.createRange();
    texto.selectNodeContents(hero.querySelector('.h1-brand'));
    fimTitulo = texto.getBoundingClientRect().right - palco.getBoundingClientRect().left + 16;
    ultimo = -1;
    desenhar();
  }

  /* ---------- Rato e dedo ---------- */
  /* Um pouco de folga nas pontas, para se chegar ao princípio e ao fim. Quando o
     rato sai, o edifício fica como estava. */
  function seguir(e) {
    const r = hero.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, ((e.clientX - r.left) / r.width - 0.1) / 0.8));
    alvo = Math.round(x * (total - 1)) / (total - 1); /* parar numa imagem certa, sem sobreposição */
    comando = true;
    if (calmo) { nivel = alvo; desenhar(); } else continuar();
  }
  function largar() {
    comando = false;
    if (tatil) { fase = Math.acos(1 - 2 * nivel); continuar(); }
  }
  hero.style.touchAction = 'pan-y';
  hero.addEventListener('pointermove', seguir);
  hero.addEventListener('pointerleave', largar);
  hero.addEventListener('pointercancel', largar);

  function passo(agora) {
    pedido = 0;
    const dt = Math.min(0.05, (agora - antes) / 1000 || 0.016);
    antes = agora;
    if (tatil && !comando) { fase += dt * 0.5; alvo = 0.5 - 0.5 * Math.cos(fase); }
    nivel += (alvo - nivel) * (1 - Math.exp(-dt * 7));
    if (Math.abs(alvo - nivel) < 0.0005) nivel = alvo;
    desenhar();
    if (nivel !== alvo || (tatil && !comando)) continuar();
  }
  function continuar() {
    if (!pedido && visivel && !document.hidden && !calmo) pedido = requestAnimationFrame(passo);
    else if (calmo) desenhar();
  }

  fase = Math.acos(1 - 2 * INICIO);
  new IntersectionObserver((e) => { visivel = e[0].isIntersecting; continuar(); }).observe(hero);
  document.addEventListener('visibilitychange', continuar);
  new ResizeObserver(medir).observe(palco);
  medir();
  document.fonts.ready.then(medir);
  carregarTudo();
})();
