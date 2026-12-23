const root = document.documentElement;
const header = document.querySelector('.site-header');
const menuToggle = document.querySelector('.menu-toggle');
const menu = document.querySelector('.menu');

/* Menu mobile */
function closeMenu() {
  if (!menu || !menuToggle) return;
  menu.classList.remove('open');
  menuToggle.setAttribute('aria-expanded', 'false');
  menuToggle.setAttribute('aria-label', 'Abrir menu');
  menu.querySelectorAll('.menu-item.open').forEach((item) => item.classList.remove('open'));
  menu.querySelectorAll('.submenu-toggle').forEach((toggle) => {
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', toggle.getAttribute('aria-label').replace('Fechar', 'Abrir'));
  });
}

if (menuToggle && menu) {
  menuToggle.addEventListener('click', () => {
    const isOpen = menu.classList.toggle('open');
    menuToggle.setAttribute('aria-expanded', String(isOpen));
    menuToggle.setAttribute('aria-label', isOpen ? 'Fechar menu' : 'Abrir menu');
  });

  menu.querySelectorAll('a').forEach((link) => link.addEventListener('click', closeMenu));

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeMenu();
  });

  menu.querySelectorAll('.submenu-toggle').forEach((toggle) => {
    toggle.addEventListener('click', () => {
      const item = toggle.closest('.menu-item');
      const aberto = item.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(aberto));
      toggle.setAttribute('aria-label', `${aberto ? 'Fechar' : 'Abrir'} submenu ${item.querySelector('a').textContent.trim()}`);
    });
  });
}

/* Sombra do cabeçalho ao fazer scroll */
function updateHeader() {
  if (header) header.classList.toggle('scrolled', window.scrollY > 8);
}
window.addEventListener('scroll', updateHeader, { passive: true });
updateHeader();

/* Link ativo no menu */
const sections = document.querySelectorAll('main section[id]');
const menuLinks = menu ? Array.from(menu.querySelectorAll('a[href^="#"]')) : [];

if ('IntersectionObserver' in window && menuLinks.length) {
  const sectionObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        menuLinks.forEach((link) => {
          link.classList.toggle('active', link.getAttribute('href') === `#${entry.target.id}`);
        });
      });
    },
    { rootMargin: '-45% 0px -50% 0px' }
  );
  sections.forEach((section) => sectionObserver.observe(section));
}

/* Animação de entrada */
document.querySelectorAll('main h2').forEach((h) => h.classList.add('reveal', 'entra-lado'));
/* Textos, caixas e listas que não vêm já marcados com .reveal */
document
  .querySelectorAll(
    'main .section-head > p, main .section-intro, main .prose > *, main .container > p, main .container > ul, main .container > .carousel, main form, main .faixa, main figure, main table, main details, main .btn, .stat, .site-footer .container > *'
  )
  .forEach((el) => {
    if (el.classList.contains('reveal') || el.parentElement.closest('.reveal, .carousel')) return;
    el.classList.add('reveal');
    if (el.matches('p, ul, .btn')) el.classList.add('entra-texto');
  });
const revealElements = document.querySelectorAll('.reveal');
/* Dentro de cada grupo, entram um a seguir ao outro */
revealElements.forEach((el) => {
  const irmaos = [...el.parentElement.children].filter((i) => i.classList.contains('reveal'));
  el.style.setProperty('--ordem', irmaos.indexOf(el) % 4);
});
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12 }
  );
  revealElements.forEach((el) => observer.observe(el));
} else {
  revealElements.forEach((el) => el.classList.add('visible'));
}

/* Números: contam até ao valor quando a faixa aparece */
(function () {
  if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const contar = (el) => {
    const fim = Number(el.dataset.count);
    const final = el.dataset.final;
    let inicio = null;
    const passo = (agora) => {
      if (inicio === null) inicio = agora;
      const u = Math.min(1, (agora - inicio) / 1600);
      el.textContent = u < 1 ? `${Math.round(fim * (1 - (1 - u) ** 3))}${el.dataset.suffix || ''}` : final;
      if (u < 1) requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  };
  const vista = new IntersectionObserver((entradas) => {
    entradas.forEach((e) => {
      if (!e.isIntersecting) return;
      vista.unobserve(e.target);
      contar(e.target);
    });
  }, { threshold: 0.4 });
  document.querySelectorAll('[data-count]').forEach((el) => {
    el.dataset.final = el.textContent;
    el.textContent = `0${el.dataset.suffix || ''}`;
    vista.observe(el);
  });
})();

/* Destaques: rotação automática, setas e indicadores. */
(function () {
  const carousel = document.querySelector('.highlights .carousel');
  if (!carousel) return;

  const track = carousel.querySelector('.carousel-track');
  const slides = Array.from(carousel.querySelectorAll('.slide'));
  const previous = document.querySelector('.highlights .carousel-prev');
  const next = document.querySelector('.highlights .carousel-next');
  const dots = document.querySelector('.highlights .carousel-dots');
  if (!track || slides.length < 2) return;

  /* tempo que cada destaque fica antes de passar ao seguinte */
  const TEMPO_SLIDE = 14000;

  let current = 0;
  let timer;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (dots) {
    slides.forEach((_, index) => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.setAttribute('role', 'tab');
      dot.setAttribute('aria-label', `Mostrar destaque ${index + 1}`);
      dot.addEventListener('click', () => {
        show(index);
        restart();
      });
      dots.appendChild(dot);
    });
  }

  /* Fecha o vídeo que estiver a tocar e volta à imagem do destaque */
  function fecharVideo(painel) {
    const media = painel.querySelector('.slide-media');
    const video = media && media.querySelector('video');
    if (video) video.pause();
    if (media && painel._fundo !== undefined) media.innerHTML = painel._fundo;
    painel.classList.remove('a-tocar');
  }

  function show(index) {
    carousel.querySelectorAll('.a-tocar').forEach(fecharVideo);
    current = (index + slides.length) % slides.length;
    track.style.transform = `translateX(-${current * 100}%)`;
    slides.forEach((slide, position) => {
      slide.setAttribute('aria-hidden', String(position !== current));
      slide.querySelectorAll('a, button').forEach((alvo) => {
        if (position === current) alvo.removeAttribute('tabindex');
        else alvo.setAttribute('tabindex', '-1');
      });
    });
    if (dots) {
      Array.from(dots.children).forEach((dot, position) => {
        dot.setAttribute('aria-selected', String(position === current));
        /* reinicia a barra de progresso do indicador ativo */
        dot.classList.remove('sem-animacao');
        void dot.offsetWidth;
        if (!timer) dot.classList.add('sem-animacao');
      });
    }
  }

  function parar() {
    window.clearInterval(timer);
    timer = null;
    if (dots) Array.from(dots.children).forEach((dot) => dot.classList.add('sem-animacao'));
  }

  function restart() {
    window.clearInterval(timer);
    if (carousel.querySelector('.a-tocar')) return parar();
    if (reducedMotion) return parar();
    if (dots) Array.from(dots.children).forEach((dot) => dot.classList.remove('sem-animacao'));
    timer = window.setInterval(() => show(current + 1), TEMPO_SLIDE);
  }

  if (previous) previous.addEventListener('click', () => { show(current - 1); restart(); });
  if (next) next.addEventListener('click', () => { show(current + 1); restart(); });
  carousel.addEventListener('mouseenter', parar);
  carousel.addEventListener('mouseleave', restart);
  carousel.addEventListener('focusin', parar);
  carousel.addEventListener('focusout', restart);
  document.addEventListener('visibilitychange', () => (document.hidden ? parar() : restart()));

  /* Ver o vídeo: troca a imagem de fundo pelo vídeo e pára a rotação */
  carousel.addEventListener('click', (evento) => {
    const botao = evento.target.closest('.slide-play');
    if (!botao) return;
    const painel = botao.closest('.slide-inner');
    const endereco = painel && painel.dataset.video;
    if (!painel || !endereco) return;
    const media = painel.querySelector('.slide-media');
    painel._fundo = media.innerHTML;
    if (/\.(mp4|webm)(\?|$)/i.test(endereco)) {
      media.innerHTML = '<video controls autoplay playsinline preload="auto" src="' + endereco + '"></video>';
    } else {
      media.innerHTML =
        '<iframe src="' + endereco + '?autoplay=1&rel=0&playsinline=1" title="Vídeo do destaque" ' +
        'allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>';
    }
    painel.classList.add('a-tocar');
    parar();
  });

  /* Quando o vídeo acaba, volta à imagem e passa ao destaque seguinte */
  carousel.addEventListener('ended', (evento) => {
    const painel = evento.target.closest && evento.target.closest('.slide-inner');
    if (!painel) return;
    fecharVideo(painel);
    show(current + 1);
    restart();
  }, true);

  /* Arrastar com o dedo */
  let inicioX = null;
  carousel.addEventListener('pointerdown', (evento) => {
    if (evento.target.closest('video, button, a')) return;
    inicioX = evento.clientX;
    parar();
  });
  carousel.addEventListener('pointerup', (evento) => {
    if (inicioX === null) return;
    const delta = evento.clientX - inicioX;
    if (Math.abs(delta) > 45) show(current + (delta < 0 ? 1 : -1));
    inicioX = null;
    restart();
  });
  carousel.addEventListener('pointercancel', () => { inicioX = null; restart(); });

  show(0);
  restart();
})();

/* Cartões dos formadores: a biografia abre ao tocar no cartão ou com o botão. Com rato, abre ao passar por cima */
document.querySelectorAll('.teacher').forEach((cartao) => {
  const botao = cartao.querySelector('.teacher-abrir');
  if (!botao) return;
  const abrir = (sim) => {
    cartao.classList.toggle('aberto', sim);
    botao.setAttribute('aria-expanded', String(sim));
  };
  cartao.addEventListener('click', (evento) => {
    if (evento.target.closest('a')) return;
    const sim = !cartao.classList.contains('aberto');
    document.querySelectorAll('.teacher.aberto .teacher-abrir').forEach((outro) => {
      outro.setAttribute('aria-expanded', 'false');
      outro.closest('.teacher').classList.remove('aberto');
    });
    abrir(sim);
  });
  cartao.addEventListener('keydown', (evento) => {
    if (evento.key === 'Escape') abrir(false);
  });
});

/* Faixas horizontais de cartões */
(function () {
  document.querySelectorAll('.faixa').forEach((faixa) => {
    const cabecalho = faixa.previousElementSibling;
    const anterior = cabecalho && cabecalho.querySelector('.faixa-anterior');
    const seguinte = cabecalho && cabecalho.querySelector('.faixa-seguinte');

    function passo() {
      const primeiro = faixa.firstElementChild;
      if (!primeiro) return faixa.clientWidth;
      const estilo = window.getComputedStyle(faixa);
      return primeiro.getBoundingClientRect().width + parseFloat(estilo.columnGap || estilo.gap || 24);
    }

    function mover(direcao) {
      faixa.scrollBy({ left: direcao * passo(), behavior: 'smooth' });
    }

    if (anterior) anterior.addEventListener('click', () => mover(-1));
    if (seguinte) seguinte.addEventListener('click', () => mover(1));

    function estado() {
      const fim = faixa.scrollWidth - faixa.clientWidth - 2;
      if (anterior) anterior.disabled = faixa.scrollLeft <= 2;
      if (seguinte) seguinte.disabled = faixa.scrollLeft >= fim;
    }

    faixa.addEventListener('scroll', estado, { passive: true });
    window.addEventListener('resize', estado);
    estado();

    faixa.addEventListener('keydown', (evento) => {
      if (evento.key === 'ArrowRight') { evento.preventDefault(); mover(1); }
      if (evento.key === 'ArrowLeft') { evento.preventDefault(); mover(-1); }
    });
  });
})();

/* Formulário de candidatura */
document.querySelectorAll('.formulario:not(.formulario-novidades)').forEach(function (form) {
  const nota = form.querySelector('.form-nota');
  const endpoint = form.dataset.endpoint;
  const destino = form.dataset.destino;

  /* Curso pré-escolhido pelo link: candidatura.html?curso=... */
  const parametros = new URLSearchParams(location.search);
  const cursoPedido = parametros.get('curso');
  const percursoPedido = parametros.get('percurso');
  const campoCurso = form.querySelector('[name="curso"]');
  const campoPercurso = form.querySelector('[name="percurso"]');

  function escolher(campo, valor) {
    if (!campo || !valor) return;
    const opcao = Array.from(campo.options).find(
      (o) => o.value.toLowerCase() === valor.toLowerCase()
    );
    if (opcao) campo.value = opcao.value;
  }

  escolher(campoCurso, cursoPedido);
  escolher(campoPercurso, percursoPedido);

  /* Com o Web3Forms ou o FormSubmit, envia sem sair do site. Se o serviço não responder ou
     recusar, abre o programa de email já preenchido, para a mensagem não se perder.
     Sem endpoint configurado, abre logo o programa de email. */
  const formsubmit = endpoint && endpoint.indexOf('https://formsubmit.co/') === 0;
  const web3forms = endpoint === 'https://api.web3forms.com/submit';
  if (endpoint && !formsubmit && !web3forms) return;

  const botao = form.querySelector('button[type="submit"]');

  form.addEventListener('submit', (evento) => {
    evento.preventDefault();
    if (!form.reportValidity() || (botao && botao.disabled)) return;

    const dados = new FormData(form);
    if (!endpoint) {
      abrirEmail(dados);
      return;
    }

    if (botao) botao.disabled = true;
    avisar('A enviar...');

    const cancelar = new AbortController();
    const limite = setTimeout(() => cancelar.abort(), 15000);

    fetch(endpoint.replace('formsubmit.co/', 'formsubmit.co/ajax/'), {
      method: 'POST',
      headers: { Accept: 'application/json' },
      body: dados,
      signal: cancelar.signal
    })
      .then((resposta) => resposta.json())
      .then((resultado) => {
        if (String(resultado.success) !== 'true') throw new Error(resultado.message);
        window.location.href = dados.get('_next') || 'https://construcaodigital.com/obrigado/';
      })
      .catch(() => {
        abrirEmail(dados);
        avisar(
          'Não conseguimos enviar por aqui. Abrimos o teu programa de email com a mensagem escrita; ' +
            'se não abrir, escreve para ' + destino + '.'
        );
      })
      .finally(() => {
        clearTimeout(limite);
        if (botao) botao.disabled = false;
      });
  });

  function avisar(texto) {
    if (!nota) return;
    nota.textContent = texto;
    nota.classList.add('visivel');
  }

  function abrirEmail(dados) {
    const assunto = dados.get('assunto') || dados.get('_subject') || 'Contacto pelo site';
    const linhas = [
      'Nome: ' + (dados.get('nome') || ''),
      'Email: ' + (dados.get('email') || ''),
      'Telefone: ' + (dados.get('telefone') || '')
    ];
    if (dados.get('curso')) linhas.push('Curso: ' + dados.get('curso'));
    if (dados.get('percurso')) linhas.push('Percurso: ' + dados.get('percurso'));
    if (dados.get('mensagem')) linhas.push('', dados.get('mensagem'));

    const url =
      'mailto:' +
      destino +
      '?subject=' +
      encodeURIComponent(assunto) +
      '&body=' +
      encodeURIComponent(linhas.join('\n'));

    window.location.href = url;

    avisar('Abrimos o teu programa de email com a mensagem escrita. Falta só carregares em enviar.');
  }
});

const year = document.getElementById('year');
if (year) year.textContent = new Date().getFullYear();

/* Monograma do fundo: desliza devagar enquanto se faz scroll pelo topo. */
(function () {
  const marca = document.querySelector('.hero-marca');
  const topo = document.querySelector('.hero');
  if (!marca || !topo) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  let pedido = null;

  function mover() {
    pedido = null;
    const r = topo.getBoundingClientRect();
    if (r.bottom < 0 || r.top > window.innerHeight) return;
    const andamento = Math.min(Math.max(-r.top / Math.max(r.height, 1), 0), 1);
    marca.style.transform =
      'translateY(calc(-50% + ' + (andamento * 70).toFixed(1) + 'px)) translateX(' +
      (andamento * -46).toFixed(1) + 'px)';
  }

  window.addEventListener(
    'scroll',
    function () {
      if (pedido === null) pedido = window.requestAnimationFrame(mover);
    },
    { passive: true }
  );
  mover();
})();

/* ---------- Inscrição na lista de emails ---------- */

/* O Mailchimp responde ao site, que abre a nossa página de confirmação. Se pedir uma
   verificação extra ou não responder, o formulário segue para a página do Mailchimp. */
document.querySelectorAll('.formulario-novidades[action*="list-manage.com/subscribe/post?"]').forEach(function (form) {
  const botao = form.querySelector('button[type="submit"]');
  const nota = form.querySelector('.form-nota');

  function avisar(texto) {
    nota.textContent = texto;
    nota.classList.toggle('visivel', Boolean(texto));
  }

  form.addEventListener('submit', (evento) => {
    evento.preventDefault();
    if (botao.disabled) return;
    botao.disabled = true;
    avisar('A inscrever...');

    const nome = 'inscricao' + Date.now();
    const pedido = document.createElement('script');
    const limite = setTimeout(seguir, 12000);

    function terminar() {
      clearTimeout(limite);
      window[nome] = () => {};
      pedido.remove();
      botao.disabled = false;
    }
    function seguir() {
      terminar();
      form.submit();
    }

    window[nome] = (resposta) => {
      if (resposta.result === 'success') {
        terminar();
        window.location.href = form.dataset.obrigado;
      } else if (/^0 - /.test(resposta.msg || '')) {
        terminar();
        avisar('Confirma o endereço de email: parece ter um erro.');
        form.querySelector('[type="email"]').focus();
      } else {
        seguir();
      }
    };
    pedido.onerror = seguir;
    pedido.src =
      form.action.replace('/subscribe/post?', '/subscribe/post-json?') +
      '&' + new URLSearchParams(new FormData(form)) + '&c=' + nome;
    document.head.append(pedido);
  });
});
