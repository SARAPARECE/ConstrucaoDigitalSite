/* ===========================================================
   Definições gerais do site: menu, contactos e rodapé.
   Edita aqui e a alteração aparece em todas as páginas.
   =========================================================== */

window.CONTEUDO = window.CONTEUDO || {};

window.CONTEUDO.site = {
  nome: 'Comunidade de Construção Digital',
  etiqueta: 'Comunidade',
  email: 'geral@construcaodigital.com',
  locais: 'Sintra · Lisboa',

  /* Menu principal. Para acrescentar uma página, junta uma linha aqui.
     Uma entrada com "sub" abre a lista ao passar o rato. */
  menu: [
    {
      texto: 'Cursos',
      href: '#especializacao',
      sub: [
        { texto: 'Modelação BIM: Revit', href: 'curso-revit/' },
        { texto: 'Modelação BIM: Archicad', href: 'curso-archicad/' },
        { texto: 'BIM para Obra', href: 'curso-bim-obra/' },
        { texto: 'Software para Construção', href: 'curso-software-construcao/' },
        { texto: 'Avaliação do Ciclo de Vida com BIM', href: 'curso-ciclo-vida-bim/' }
      ]
    },
    {
      texto: 'Formação superior',
      href: '#programas',
      sub: [
        { texto: 'Licenciatura', href: '#licenciatura' },
        { texto: 'Mestrado e pós-graduação', href: '#mestrado' }
      ]
    },
    {
      texto: 'Quem somos',
      href: 'quem-somos/',
      sub: [
        { texto: 'Equipa', href: 'quem-somos/#equipa' },
        { texto: 'Formação e projetos', href: 'quem-somos/#projetos' },
        { texto: 'Investigação', href: 'quem-somos/#investigacao' },
        { texto: 'Parceiros', href: 'quem-somos/#parceiros' }
      ]
    },
    { texto: 'Notícias', href: 'noticias/' },
    {
      texto: 'Recursos',
      href: 'recursos/',
      sub: [
        { texto: 'Trabalhos de antigos alunos', href: 'trabalhos/' },
        { texto: 'Biblioteca', href: 'biblioteca/' }
      ]
    },
    { texto: 'Contacto', href: '#contacto', destaque: true }
  ],

  /* Botão azul do topo, visível em todas as páginas, também no telemóvel. */
  subscrever: { texto: 'Subscrever', href: '#novidades', descricao: 'Subscrever as novidades por email' },

  rodape: {
    descricao:
      'Comunidade que liga academia, formação e indústria na transformação digital do setor AECO.',
    ligacoes: [
      { texto: 'Iscte', href: 'https://iscte-iul.pt/', externo: true },
      { texto: 'Iscte-Sintra', href: 'https://iscte-iul.pt/school-applied-digital-technologies', externo: true },
      { texto: 'Iscte-Meta Digital', href: 'https://isctemetadigital.pt/', externo: true }
    ]
  },

  /* Formulário de candidatura e contacto.
     Sem "chaveWeb3forms", o formulário abre o programa de email do visitante já
     com tudo escrito. */
  formulario: {
    /* As mensagens chegam à caixa geral@construcaodigital.com pelo Web3Forms, com a
       chave em "chaveWeb3forms" (pode ser pública). Se o envio falhar, abre-se o
       programa de email do visitante com a mensagem já escrita. */
    destino: 'geral@construcaodigital.com',
    chaveWeb3forms: 'f51516d9-aac6-49cb-bd62-e4ec0d3f5ab4',
    cursos: [
      'Modelação BIM: Revit',
      'Modelação BIM: Archicad',
      'BIM para Obra',
      'Software para Construção',
      'Avaliação do Ciclo de Vida com BIM',
      'Outro assunto'
    ]
  },

  /* Inscrição na lista de emails (página inicial, antes do contacto).
     As inscrições entram na lista "Divulgação" do Mailchimp. "mailchimp" é o endereço
     do formulário "Site construcaodigital.com" (o f_id é obrigatório para o site saber
     se a inscrição correu bem) e "mailchimpConsentimento" o campo onde o Mailchimp
     regista a autorização para enviar emails. Com "mailchimp" vazio, cada inscrição
     chega por email a geral@construcaodigital.com e acrescenta-se à lista à mão. */
  novidades: {
    mailchimp:
      'https://iscte-iul.us18.list-manage.com/subscribe/post?u=49b6e89d4fbc05d621bf63a32&id=eb9c40d610&f_id=0014b2e6f0',
    mailchimpConsentimento: 'gdpr[12965]',
    consentimento:
      'Quero receber por email novidades da Comunidade de Construção Digital. Posso cancelar em qualquer altura.',
    privacidade: 'privacidade/',
    obrigado: 'https://construcaodigital.com/inscricao/'
  },

  /* Números da página inicial */
  numeros: [
    { valor: '2', contar: 2, legenda: 'Cursos de formação superior' },
    { valor: '5', contar: 5, legenda: 'Cursos de especialização' },
    { valor: '100%', contar: 100, sufixo: '%', legenda: 'Foco em competências digitais para a construção' }
  ]
};
