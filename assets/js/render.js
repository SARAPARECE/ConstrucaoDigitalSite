/* ===========================================================
   Constrói o cabeçalho, o rodapé e as listas a partir dos
   ficheiros da pasta conteudo/. Não é preciso mexer aqui para
   acrescentar uma notícia, um trabalho ou uma página.
   =========================================================== */

(function () {
  const dados = window.CONTEUDO || {};
  const site = dados.site || {};

  function esc(texto) {
    return String(texto == null ? '' : texto)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* Páginas interiores vivem em pastas (ex.: /noticias/), por isso os caminhos
     relativos precisam de subir um nível. O <body data-base="../"> diz qual. */
  const base = (document.body && document.body.dataset.base) || '';

  function caminho(endereco) {
    if (!endereco) return endereco;
    if (/^(https?:|mailto:|tel:|\/)/i.test(endereco)) return endereco;
    return base + endereco;
  }

  const partes = location.pathname.split('/').filter(Boolean);
  const ultima = (partes[partes.length - 1] || '').toLowerCase();
  const paginaAtual = (ultima === 'index.html' ? partes[partes.length - 2] || '' : ultima).toLowerCase();

  /* Páginas de curso indicam qual é com <main data-curso="revit"> */
  const elementoCurso = document.querySelector('[data-curso]');
  if (elementoCurso && dados.cursos) {
    dados.curso = dados.cursos[elementoCurso.dataset.curso] || dados.curso;
  }

  function ehAtual(href) {
    /* Só marca como página atual as ligações a páginas, não as âncoras
       dentro da mesma página: essas ficam a cargo do script.js. */
    if (!href || href.indexOf('#') !== -1 || /^https?:/i.test(href)) return false;
    const alvo = href.replace(/index\.html$/, '').replace(/\/$/, '').replace(/\.html$/, '').toLowerCase();
    return alvo !== '' && alvo === paginaAtual;
  }

  function externo(href) {
    return /^https?:/i.test(href || '');
  }

  function atributosLink(href) {
    return externo(href) ? ' target="_blank" rel="noreferrer"' : '';
  }

  /* ---------- Cabeçalho ---------- */

  function cabecalho() {
    const itens = (site.menu || [])
      .map((item) => {
        const ativo = ehAtual(item.href) ? ' active' : '';
        if (item.sub && item.sub.length) {
          const subAtivo = item.sub.some((s) => ehAtual(s.href));
          const sub = item.sub
            .map((s) => `<a href="${esc(caminho(s.href))}"${ehAtual(s.href) ? ' class="active"' : ''}>${esc(s.texto)}</a>`)
            .join('');
            return `<div class="menu-item has-sub">
              <a class="${ativo || subAtivo ? 'active' : ''}" href="${esc(caminho(item.href))}" aria-haspopup="true" aria-expanded="false">${esc(item.texto)} <i class="ico ico-chevron" aria-hidden="true"></i></a>
              <button class="submenu-toggle" type="button" aria-expanded="false" aria-label="Abrir submenu ${esc(item.texto)}"><i class="ico ico-chevron" aria-hidden="true"></i></button>
              <div class="submenu">${sub}</div>
            </div>`;
        }
        if (item.destaque) {
          return `<a class="menu-cta" href="${esc(caminho(item.href))}">${esc(item.texto)}</a>`;
        }
        return `<a class="${ativo}" href="${esc(caminho(item.href))}">${esc(item.texto)}</a>`;
      })
      .join('\n');

    return `<div class="container nav">
        <a class="brand" href="${base || 'index.html'}" aria-label="${esc(site.nome)}, início">
          <img class="brand-logo logo-light" src="${base}assets/logos/construcao-digital_logo.svg" alt="" width="1665" height="363" />
          <img class="brand-logo logo-dark" src="${base}assets/logos/construcao-digital_logo_negativo_transparente.svg" alt="" width="1665" height="363" />
          <span class="brand-divider" aria-hidden="true"></span>
          <span class="brand-label">${esc(site.etiqueta || '')}</span>
        </a>

        <nav class="menu" id="mainMenu" aria-label="Navegação principal">${itens}</nav>

        <div class="nav-tools">
          ${
            site.subscrever
              ? `<a class="nav-subscrever" href="${esc(caminho(site.subscrever.href))}" aria-label="${esc(site.subscrever.descricao)}">${esc(site.subscrever.texto)}</a>`
              : ''
          }
          <button class="icon-btn menu-toggle" type="button" aria-expanded="false" aria-controls="mainMenu" aria-label="Abrir menu">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
          </button>
        </div>
      </div>`;
  }

  /* ---------- Rodapé ---------- */

  function rodape() {
    const ligacoes = (site.rodape && site.rodape.ligacoes ? site.rodape.ligacoes : [])
      .map((l) => `<a href="${esc(caminho(l.href))}"${atributosLink(l.href)}>${esc(l.texto)} <i class="ico ico-ext" aria-hidden="true"></i></a>`)
      .join('');

    return `<div class="container footer-grid">
        <div class="footer-brand">
          <img src="${base}assets/logos/construcao-digital_logo_negativo_transparente.svg" alt="${esc(site.nome)}" width="1665" height="363" loading="lazy" />
          <p>${esc(site.rodape && site.rodape.descricao)}</p>
        </div>
        <div>
          <h3>Contacto</h3>
          <a href="mailto:${esc(site.email)}">${esc(site.email)}</a>
          <span>${esc(site.locais)}</span>
          <span>Comunidade online</span>
          <a href="${esc(caminho('#novidades'))}">Receber novidades por email</a>
        </div>
        <nav aria-label="Ligações externas">
          <h3>Iscte</h3>
          ${ligacoes}
        </nav>
      </div>
      <div class="container footer-bottom">
        <small>© <span id="year"></span> ${esc(site.nome)}</small>
        <a href="${base}privacidade/">Privacidade</a>
        <a href="#topo">Voltar ao topo <i class="ico ico-up" aria-hidden="true"></i></a>
      </div>`;
  }

  /* ---------- Listas ---------- */

  function botaoLink(item, classe) {
    if (!item.link) return '';
    const icone = externo(item.link) ? 'ico-ext' : 'ico-arrow';
    const texto = item.linkTexto || 'Saber mais';
    return `<a class="${classe}" href="${esc(caminho(item.link))}"${atributosLink(item.link)}>${esc(texto)} <i class="ico ${icone}" aria-hidden="true"></i></a>`;
  }

  const construtores = {
    numeros: (lista) =>
      lista
        .map(
          (n) => `<div class="stat">
            <strong${n.contar ? ` data-count="${esc(n.contar)}"` : ''}${n.sufixo ? ` data-suffix="${esc(n.sufixo)}"` : ''}>${esc(n.valor)}</strong>
            <span>${esc(n.legenda)}</span>
          </div>`
        )
        .join(''),

    destaques: (lista) =>
      `<div class="carousel" aria-roledescription="carrossel" aria-label="Destaques">
        <ul class="carousel-track">
          ${lista
            .map((d, i) => {
              const ficheiroVideo = d.video && /\.(mp4|webm)$/i.test(d.video);
              const idVideo = d.video && !ficheiroVideo ? (d.video.match(/embed\/([\w-]+)/) || [])[1] : '';
              const fundo = d.imagem || (idVideo ? `https://img.youtube.com/vi/${idVideo}/maxresdefault.jpg` : '');
              return `<li class="slide" role="group" aria-roledescription="slide" aria-label="${i + 1} de ${lista.length}">
              <article class="slide-inner"${d.video ? ` data-video="${esc(ficheiroVideo ? caminho(d.video) : d.video)}"` : ''}>
                <div class="slide-media">${
                  fundo
                    ? `<img src="${esc(caminho(fundo))}" alt="" ${i === 0 ? 'fetchpriority="high"' : 'loading="lazy"'}${idVideo ? ` onerror="this.onerror=null;this.src='https://img.youtube.com/vi/${esc(idVideo)}/hqdefault.jpg'"` : ''} />`
                    : ''
                }</div>
                <div class="slide-conteudo">
                  <div class="slide-meta"><span class="tag">${esc(d.tag)}</span>${d.estado ? `<span class="status-tag">${esc(d.estado)}</span>` : ''}</div>
                  <h3>${esc(d.titulo)}</h3>
                  <p>${esc(d.texto)}</p>
                  <div class="slide-acoes">
                    ${d.link ? `<a class="btn btn-primary" href="${esc(d.link)}"${atributosLink(d.link)}>${esc(d.linkTexto || 'Saber mais')} <i class="ico ${externo(d.link) ? 'ico-ext' : 'ico-arrow'}" aria-hidden="true"></i></a>` : ''}
                    ${d.video ? `<button class="btn btn-outline-light slide-play" type="button">Ver o vídeo</button>` : ''}
                  </div>
                </div>
              </article>
            </li>`;
            })
            .join('')}
        </ul>
      </div>
      <div class="carousel-dots" role="tablist" aria-label="Escolher destaque"></div>`,

    programas: (lista) =>
      lista
        .map(
          (p) => `<article class="program reveal"${p.ancora ? ` id="${esc(p.ancora)}"` : ''}>
            <div class="program-meta">
              <span class="tag">${esc(p.tag)}</span>
              <span class="program-status">${p.estado ? `<span class="status-tag">${esc(p.estado)}</span>` : ''}<span class="code">${esc(p.codigo)}</span></span>
            </div>
            <h3>${esc(p.titulo)}</h3>
            <p>${esc(p.texto)}</p>
            <ul class="checks">${(p.pontos || []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
            ${botaoLink({ link: p.link, linkTexto: 'Ver curso oficial' }, 'btn btn-dark')}
          </article>`
        )
        .join(''),

    especializacao: (lista) =>
      lista
        .map((c, i) => {
          /* Um cartão pode referir só { curso: 'revit' }: o resto vem de conteudo/cursos.js */
          const curso = c.curso ? (dados.cursos || {})[c.curso] || {} : {};
          const item = {
            imagem: c.imagem || curso.imagem,
            imagemAjuste: c.imagemAjuste || curso.imagemAjuste,
            titulo: c.titulo || curso.nome,
            texto: c.texto || curso.cartao || curso.resumo,
            etiqueta: c.etiqueta || curso.estado,
            link: c.link || curso.pagina,
            linkTexto: c.linkTexto || (curso.pagina ? 'Ver o programa' : 'Estou interessad@')
          };

          return `<article class="card reveal">
            ${item.imagem ? `<div class="card-media"><img src="${esc(caminho(item.imagem))}" alt=""${item.imagemAjuste ? ` data-ajuste="${esc(item.imagemAjuste)}"` : ''} loading="lazy" /></div>` : ''}
            ${item.etiqueta ? `<span class="card-tag">${esc(item.etiqueta)}</span>` : ''}
            <h3>${esc(item.titulo)}</h3>
            <p>${esc(item.texto)}</p>
            ${botaoLink(item, 'link-arrow')}
          </article>`;
        })
        .join(''),

    'curso-info': (lista) =>
      lista
        .map(
          (i) => `<div class="ficha-item${i.porDefinir ? ' por-definir' : ''}">
            <i class="ico ico-${esc(i.icone || 'info')}" aria-hidden="true"></i>
            <div>
              <span class="ficha-etiqueta">${esc(i.etiqueta)}</span>
              <strong>${esc(i.valor)}</strong>
              ${i.detalhe ? `<span class="ficha-detalhe">${esc(i.detalhe)}</span>` : ''}
            </div>
          </div>`
        )
        .join(''),

    'curso-comum': (comum) =>
      `<div class="modulos">${modulos(comum.modulos)}</div>`,

    'curso-modulos': (lista) => `<div class="modulos">${modulos(lista)}</div>`,

    'curso-sobre': (lista) =>
      lista
        .map(
          (b) => `<article class="bloco-texto reveal${b.itens ? ' bloco-largo' : ''}">
            <h3>${esc(b.titulo)}</h3>
            ${b.texto ? `<p>${esc(b.texto)}</p>` : ''}
            ${b.itens ? `<ul class="checks">${b.itens.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>` : ''}
          </article>`
        )
        .join(''),

    'curso-percursos': (lista) =>
      lista
        .map(
          (p) => `<article class="percurso reveal">
            <span class="tag">${esc(p.etiqueta)}</span>
            <h3>${esc(p.nome)}</h3>
            <p>${esc(p.descricao)}</p>
            <div class="modulos">${modulos(p.modulos)}</div>
          </article>`
        )
        .join(''),

    cartoes: (lista) =>
      lista
        .map(
          (n) => `<article class="news-card reveal">
            <div class="news-media"><img src="${esc(caminho(n.imagem))}" alt="" loading="lazy" onerror="this.onerror=null;this.src='${base}assets/img/destaque-1.svg';" /></div>
            <div class="news-body">
              <div class="news-meta"><span class="tag">${esc(n.tag)}</span><time datetime="${esc(n.dataISO)}">${esc(n.data)}</time></div>
              <h3>${esc(n.titulo)}</h3>
              <p>${esc(n.texto)}</p>
              ${n.link ? botaoLink({ link: n.link, linkTexto: n.linkTexto || 'Ler mais' }, 'link-arrow') : ''}
            </div>
          </article>`
        )
        .join(''),

    formadores: (lista) =>
      lista
        .map(
          (f) => `<article class="teacher reveal">
            <div class="teacher-foto"${f.zoom ? ` style="--zoom: ${esc(f.zoom)}; --foco: ${esc(f.foco || '50% 0%')}"` : ''}>
              <img class="teacher-photo" src="${esc(caminho(f.foto))}" alt="" width="400" height="400" loading="lazy" />
            </div>
            <div class="teacher-body">
              <h3>${esc(f.nome)}</h3>
              ${f.cargo ? `<p class="teacher-role">${esc(f.cargo)}</p>` : ''}
              <div class="teacher-mais">
                <div>
                  ${f.texto ? `<p>${esc(f.texto)}</p>` : ''}
                  <div class="teacher-links">
                    ${f.perfil ? `<a class="link-arrow" href="${esc(f.perfil)}" target="_blank" rel="noreferrer">Perfil científico <i class="ico ico-ext" aria-hidden="true"></i></a>` : ''}
                    ${f.linkedin ? `<a class="link-arrow" href="${esc(f.linkedin)}" target="_blank" rel="noreferrer">LinkedIn <i class="ico ico-ext" aria-hidden="true"></i></a>` : ''}
                  </div>
                </div>
              </div>
            </div>
            <button class="teacher-abrir" type="button" aria-expanded="false" aria-label="Biografia de ${esc(f.nome)}"></button>
          </article>`
        )
        .join(''),

    'curso-formadores': (lista) =>
      lista
        .map(
          (f) => `<a class="course-teacher reveal" href="${esc(f.linkedin || '#')}"${f.linkedin ? ' target="_blank" rel="noreferrer"' : ''} aria-label="${esc(f.nome)} no LinkedIn${f.linkedin ? ' (abre noutro separador)' : ''}">
            <img src="${esc(caminho(f.foto))}" alt="${esc(f.nome)}" width="160" height="160" loading="lazy" />
            <span>${esc(f.nome)}</span>
          </a>`
        )
        .join(''),

    logotipos: (lista) =>
      lista
        .map(
          (p) => `<a class="logo-link" href="${esc(caminho(p.link))}" target="_blank" rel="noreferrer" aria-label="${esc(p.nome)} (abre noutro separador)">
            <img src="${esc(caminho(p.logo))}" alt="${esc(p.nome)}" loading="lazy" />
          </a>`
        )
        .join(''),

    biblioteca: (lista) =>
      lista
        .map(
          (r, i) => `<article class="card reveal">
            <span class="card-num">${String(i + 1).padStart(2, '0')}</span>
            <h3>${esc(r.titulo)}</h3>
            <p>${esc(r.texto)}</p>
            ${botaoLink(r, 'link-arrow')}
          </article>`
        )
        .join(''),

    factos: (lista) =>
      lista
        .map(
          (f) => `<div class="facto reveal">
            <strong>${esc(f.valor)}</strong>
            <span>${esc(f.legenda)}</span>
          </div>`
        )
        .join(''),

    casos: (lista) =>
      lista
        .map(
          (c) => `<article class="card caso reveal">
            <span class="card-tag">${esc(c.tipo)}</span>
            <p class="caso-meta"><strong>${esc(c.entidade)}</strong> · ${esc(c.ano)}</p>
            <h3>${esc(c.titulo)}</h3>
            <p>${esc(c.texto)}</p>
            ${botaoLink(c, 'link-arrow')}
          </article>`
        )
        .join(''),

    linhas: (lista) =>
      lista
        .map(
          (l, i) => `<article class="card reveal">
            <span class="card-num">${String(i + 1).padStart(2, '0')}</span>
            <h3>${esc(l.titulo)}</h3>
            <p>${esc(l.texto)}</p>
          </article>`
        )
        .join(''),

    publicacoes: (lista) =>
      lista
        .map(
          (p) => `<li class="publicacao reveal">
            <span class="publicacao-ano">${esc(p.ano)}</span>
            <div>
              <a href="${esc(p.link)}" target="_blank" rel="noreferrer">${esc(p.titulo)} <i class="ico ico-ext" aria-hidden="true"></i></a>
              <span>${esc(p.autores)} · <em>${esc(p.revista)}</em></span>
            </div>
          </li>`
        )
        .join(''),

    pastilhas: (lista) => lista.map((t) => `<li class="pill">${esc(t)}</li>`).join(''),

    passos: (lista) => lista.map((p) => `<li>${esc(p)}</li>`).join('')
  };

  function modulos(lista) {
    return (lista || [])
      .map(
        (m, i) => `<section class="modulo">
          <header>
            <span class="modulo-num">Módulo ${String(i + 1).padStart(2, '0')}</span>
            ${m.etiqueta ? `<span class="modulo-etiqueta">${esc(m.etiqueta)}</span>` : ''}
            ${m.carga ? `<span class="carga">${esc(m.carga)}</span>` : ''}
          </header>
          <h4>${esc(m.titulo)}</h4>
          <ul>${(m.itens || []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
        </section>`
      )
      .join('');
  }

  function formulario(assunto, tipo) {
    const config = { ...site.formulario };
    if (config.chaveWeb3forms) config.endpoint = 'https://api.web3forms.com/submit';
    const pref = tipo === 'contacto' ? 'c' : 'f';
    const opcoes = (config.cursos || [])
      .map((c) => `<option value="${esc(c)}">${esc(c)}</option>`)
      .join('');

    return `<form class="formulario" data-destino="${esc(config.destino || site.email)}" data-endpoint="${esc(config.endpoint || '')}"${config.endpoint ? ` action="${esc(config.endpoint)}" method="post"` : ''}>
        <input type="hidden" name="_subject" value="${esc(assunto || 'Contacto pelo site')}" />
        ${
          config.endpoint && config.endpoint.indexOf('formsubmit') !== -1
            ? `<input type="hidden" name="_captcha" value="false" />
        <input type="hidden" name="_template" value="table" />
        <input type="hidden" name="_next" value="${esc(config.obrigado || 'https://construcaodigital.com/obrigado/')}" />
        <input type="text" name="_honey" style="display:none" tabindex="-1" autocomplete="off" />`
            : ''
        }
        ${
          config.chaveWeb3forms
            ? `<input type="hidden" name="access_key" value="${esc(config.chaveWeb3forms)}" />
        <input type="hidden" name="from_name" value="Site Construção Digital" />
        <input type="hidden" name="subject" value="${esc(assunto || 'Contacto pelo site')}" />
        <input type="checkbox" name="botcheck" style="display:none" tabindex="-1" autocomplete="off" />`
            : ''
        }
        <div class="campo">
          <label for="${pref}-nome">Nome</label>
          <input id="${pref}-nome" name="nome" type="text" required autocomplete="name" />
        </div>
        <div class="campo">
          <label for="${pref}-email">Email</label>
          <input id="${pref}-email" name="email" type="email" required autocomplete="email" />
        </div>
        <div class="campo">
          <label for="${pref}-telefone">Telefone <span class="opcional">(opcional)</span></label>
          <input id="${pref}-telefone" name="telefone" type="tel" autocomplete="tel" />
        </div>
        ${
          tipo === 'contacto'
            ? `<div class="campo">
          <label for="c-assunto">Assunto</label>
          <select id="c-assunto" name="assunto">
            <option value="Informações sobre cursos">Informações sobre cursos</option>
            <option value="Lecionar um módulo">Lecionar um módulo</option>
            <option value="Propor um curso">Propor um curso</option>
            <option value="Parceria">Parceria</option>
            <option value="Outro assunto">Outro assunto</option>
          </select>
        </div>`
            : `<div class="campo">
          <label for="f-curso">Curso</label>
          <select id="f-curso" name="curso">${opcoes}</select>
        </div>
        <div class="campo">
          <label for="f-percurso">Percurso <span class="opcional">(só para Modelação BIM)</span></label>
          <select id="f-percurso" name="percurso">
            <option value="Ainda não sei">Ainda não sei</option>
            <option value="Revit">Revit</option>
            <option value="Archicad">Archicad</option>
          </select>
        </div>`
        }
        <div class="campo campo-largo">
          <label for="${pref}-mensagem">Mensagem${tipo === 'contacto' ? '' : ' <span class="opcional">(opcional)</span>'}</label>
          <textarea id="${pref}-mensagem" name="mensagem" rows="4" placeholder="${tipo === 'contacto' ? 'Em que podemos ajudar?' : 'Conta-nos o teu percurso ou o que procuras.'}"${tipo === 'contacto' ? ' required' : ''}></textarea>
        </div>
        <div class="campo campo-largo consentimento">
          <label><input type="checkbox" name="consentimento" required /> Autorizo o contacto por email sobre ${tipo === 'contacto' ? 'esta mensagem' : 'esta candidatura'}.</label>
        </div>
        <div class="campo campo-largo">
          <button class="btn btn-primary btn-lg" type="submit">${tipo === 'contacto' ? 'Enviar mensagem' : 'Enviar candidatura'} <i class="ico ico-arrow" aria-hidden="true"></i></button>
          <p class="form-nota" role="status"></p>
        </div>
      </form>`;
  }

  /* Inscrição na lista de emails: vai para o Mailchimp se estiver configurado,
     senão chega por email através do mesmo serviço do formulário de contacto. */
  function novidades() {
    const config = site.novidades || {};
    const geral = site.formulario || {};
    const mailchimp = config.mailchimp || '';
    const destino = mailchimp || geral.endpoint || '';
    if (!destino) return '';

    /* Campo escondido que o Mailchimp usa para apanhar inscrições automáticas. */
    const pedido = new URLSearchParams(mailchimp.split('?')[1] || '');
    const armadilha = 'b_' + pedido.get('u') + '_' + pedido.get('id');
    const autorizacao = mailchimp
      ? `name="${esc(config.mailchimpConsentimento || 'consentimento')}" value="Y"`
      : `name="consentimento" value="${esc(config.consentimento)}"`;

    return `<form class="formulario formulario-novidades" action="${esc(destino)}" method="post" data-obrigado="${esc(caminho(config.obrigado))}">
        ${
          mailchimp
            ? `<div style="position:absolute;left:-5000px" aria-hidden="true"><input type="text" name="${esc(armadilha)}" tabindex="-1" value="" autocomplete="off" /></div>`
            : `<input type="hidden" name="_subject" value="Inscrição na lista de emails" />
        <input type="hidden" name="_captcha" value="false" />
        <input type="hidden" name="_template" value="table" />
        <input type="hidden" name="_next" value="${esc(config.obrigado)}" />
        <input type="text" name="_honey" style="display:none" tabindex="-1" autocomplete="off" />`
        }
        <div class="novidades-barra">
          <div class="campo">
            <label for="n-nome">Nome</label>
            <input id="n-nome" name="${mailchimp ? 'FNAME' : 'nome'}" type="text" required autocomplete="name" placeholder="O teu nome" />
          </div>
          <div class="campo">
            <label for="n-email">Email</label>
            <input id="n-email" name="${mailchimp ? 'EMAIL' : 'email'}" type="email" required autocomplete="email" placeholder="nome@exemplo.pt" />
          </div>
          <button class="btn btn-primary btn-lg" type="submit">Inscrever-me <i class="ico ico-arrow" aria-hidden="true"></i></button>
        </div>
        <div class="novidades-rodape">
          <div class="consentimento">
            <label><input type="checkbox" ${autorizacao} required /> <span>${esc(config.consentimento)}</span></label>
          </div>
          <a class="novidades-privacidade" href="${esc(caminho(config.privacidade))}">Como tratamos os teus dados</a>
        </div>
        <p class="form-nota" role="status"></p>
      </form>`;
  }

  /* ---------- Aplicar ---------- */

  const alvoCabecalho = document.querySelector('[data-componente="cabecalho"]');
  if (alvoCabecalho) alvoCabecalho.innerHTML = cabecalho();

  const alvoRodape = document.querySelector('[data-componente="rodape"]');
  if (alvoRodape) alvoRodape.innerHTML = rodape();

  document.querySelectorAll('[data-componente="formulario"]').forEach((alvo) => {
    alvo.innerHTML = formulario(alvo.dataset.assunto, alvo.dataset.tipo);
  });

  const alvoNovidades = document.querySelector('[data-componente="novidades"]');
  if (alvoNovidades) alvoNovidades.innerHTML = novidades();

  document.querySelectorAll('[data-lista]').forEach((alvo) => {
    const chave = alvo.dataset.lista;
    const tipo = alvo.dataset.tipo || chave;
    let lista = dados[chave];

    if (chave === 'numeros' || chave === 'instituicoes') lista = site[chave];
    if (chave === 'curso-info') lista = (dados.curso || {}).info;
    if (chave === 'curso-comum') lista = (dados.curso || {}).comum;
    if (chave === 'curso-modulos') lista = (dados.curso || {}).modulos;
    if (chave === 'curso-sobre') lista = (dados.curso || {}).sobre;
    if (chave === 'curso-percursos') lista = (dados.curso || {}).percursos;
    if (chave === 'curso-formadores') {
      const nomes = (dados.curso || {}).formadores || [];
      lista = nomes
        .map((nome) => (dados.formadores || []).find((formador) => formador.nome === nome))
        .filter(Boolean);
    }

    /* data-filtro="grupo:carreira" mostra só os itens com esse valor */
    if (lista && alvo.dataset.filtro) {
      const [campo, valor] = alvo.dataset.filtro.split(':');
      lista = lista.filter((item) => String(item[campo]) === valor);
    }

    const construtor = construtores[tipo] || construtores[chave];
    if (!lista || !construtor) return;
    alvo.innerHTML = construtor(lista);
  });

  document.querySelectorAll('[data-imagem]').forEach((alvo) => {
    const partesChave = alvo.dataset.imagem.split('.');
    let valor = dados;
    partesChave.forEach((parte) => (valor = valor && valor[parte]));
    if (typeof valor === 'string') alvo.setAttribute('src', caminho(valor));
    const ajuste = (dados.curso || {}).imagemAjuste;
    if (ajuste) alvo.setAttribute('data-ajuste', ajuste);
  });

  document.querySelectorAll('[data-inscricao]').forEach((alvo) => {
    const destino = (dados.curso || {}).inscricao;
    if (!destino) return;
    alvo.setAttribute('href', destino);
    if (/^https?:/i.test(destino)) {
      alvo.setAttribute('target', '_blank');
      alvo.setAttribute('rel', 'noreferrer');
    }
  });

  document.querySelectorAll('[data-ligacao]').forEach((alvo) => {
    const partesChave = alvo.dataset.ligacao.split('.');
    let valor = dados;
    partesChave.forEach((parte) => (valor = valor && valor[parte]));
    if (valor && valor.href) {
      alvo.setAttribute('href', caminho(valor.href));
      alvo.innerHTML = esc(valor.texto) + ' <i class="ico ico-arrow" aria-hidden="true"></i>';
    }
  });

  document.querySelectorAll('[data-texto]').forEach((alvo) => {
    const partesChave = alvo.dataset.texto.split('.');
    let valor = dados;
    partesChave.forEach((parte) => (valor = valor && valor[parte]));
    if (typeof valor === 'string') alvo.textContent = valor;
  });
})();
