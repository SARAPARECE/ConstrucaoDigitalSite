/* Formadores. "grupo": 'carreira' (docentes de carreira do Iscte) ou 'convidado'.
   "perfil" (opcional): página científica, por exemplo no Ciência-Iscte.
   A foto pode ser .jpg ou .png em assets/img.
   "zoom" e "foco" (opcionais): aproximam a foto e escolhem o ponto que fica fixo,
   para as caras terem tamanhos parecidos nos cartões.
   Sem foto, usa um avatar com as iniciais (assets/img/formador-*.svg). */

window.CONTEUDO = window.CONTEUDO || {};

window.CONTEUDO.formadores = [
  {
    nome: 'Leonor Domingos',
    grupo: 'carreira',
    cargo:
      'Professora Auxiliar no Iscte-Sintra · Diretora da licenciatura',
    texto:
      'Investigadora do ISTAR-Iscte e codiretora do mestrado ManagiDiTH. Doutorada em Arquitetura Digital, investiga sustentabilidade de edifícios, eficiência energética, cidades resilientes e transformação digital na educação.',
    foto: 'assets/img/formador-leonor-domingos.jpg',
    linkedin: 'https://www.linkedin.com/in/leonor-domingos-2a748414b/'
  },
  {
    nome: 'Ricardo Resende',
    grupo: 'carreira',
    cargo:
      'Professor Associado · Coordenador do Mestrado e da Pós-graduação em Construção Digital',
    texto:
      'Investigador do ISTAR-Iscte, coordenou a criação da licenciatura e é cofundador da Zumer. Coordenou o projeto SECClasS e integra o Conselho Diretivo da buildingSMART Portugal. Trabalha BIM, automação de processos e análise de ciclo de vida.',
    foto: 'assets/img/formador-ricardo-resende.jpg',
    zoom: 1.4,
    foco: '100% 0%',
    linkedin: 'https://www.linkedin.com/in/rresende/',
    perfil: 'https://ciencia.iscte-iul.pt/authors/ricardo-resende/cv'
  },
  {
    nome: 'Sara Parece',
    grupo: 'convidado',
    cargo:
      'Assistente Convidada no Iscte-Sintra · Investigadora do ISTAR-Iscte',
    texto:
      'Arquiteta, com doutoramento em curso em construção digital. Trabalha avaliação de ciclo de vida a partir de modelos BIM, interoperabilidade IFC e reabilitação de edifícios. Leciona Avaliação do Ciclo de Vida de Edifícios e Introdução ao Ambiente Construído.',
    foto: 'assets/img/formador-sara-parece.jpg',
    zoom: 1.1,
    foco: '72% 0%',
    linkedin: 'https://www.linkedin.com/in/sara-parece-b0a8a1171/'
  },
  {
    nome: 'Tiago Pedro Costa',
    grupo: 'convidado',
    cargo:
      'Professor Auxiliar Convidado no Iscte · Cofundador e COO da Zumer',
    texto:
      'Mais de dez anos entre arquitetura, engenharia e construção, inteligência artificial e desenvolvimento de produto. Na Zumer constrói plataformas que usam IA para melhorar a colaboração e acelerar a sustentabilidade na construção: automação de fluxos de trabalho, inteligência documental e integrações BIM.',
    foto: 'assets/img/formador-tiago-costa.jpg',
    linkedin: 'https://www.linkedin.com/in/tiagopedrocosta/'
  },
  {
    nome: 'Miguel Torres Curado',
    grupo: 'convidado',
    cargo:
      'Professor Auxiliar Convidado no Iscte-Sintra · Investigador do ISTAR-Iscte',
    texto:
      'Engenheiro civil pelo Instituto Superior Técnico e mestre em Ciências Empresariais pelo Iscte, com mais de 35 anos entre consultoria e ensino. Trabalha sustentabilidade na construção, emissões de carbono, economia circular e gestão de projeto.',
    foto: 'assets/img/formador-miguel-curado.jpg',
    zoom: 1.15,
    foco: '58% 0%',
    linkedin: 'https://www.linkedin.com/in/migueltorrescurado/'
  },
  {
    nome: 'Pedro Ferreirinha',
    grupo: 'convidado',
    cargo:
      'Professor Auxiliar Convidado no Iscte-Sintra · Diretor de Inovação e Tecnologia na HCI Construções',
    texto:
      'Arquiteto. Fundou o departamento VDC da HCI e, antes, o departamento BIM da Teixeira Duarte, onde esteve 18 anos. Coordenou a gestão de informação e a construção virtual de obras como a reabilitação do Centro de Arte Moderna da Gulbenkian, a nova sede da CGD e o EXEO Office Campus. Prémio de Excelência BIM em 2017 e 2021.',
    foto: 'assets/img/formador-ferreirinha.png',
    zoom: 1.5,
    foco: '41% 0%',
    linkedin: 'https://www.linkedin.com/in/ferreirinha/'
  },
  {
    nome: 'Sébastien Pinto da França Roux',
    grupo: 'convidado',
    cargo:
      'Professor Auxiliar Convidado no Iscte-Sintra · Sócio fundador e CTO da Limsen',
    texto:
      'Lidera estratégias BIM e de transformação digital na Limsen. Certificado BRE ISO 19650 Project Information Management Practitioner e buildingSMART Certified Professional. Professor convidado no BIM A+ European Master in BIM desde 2018 e docente de BIM na licenciatura do Iscte-Sintra desde 2024.',
    foto: 'assets/img/formador-sebastien-roux.png',
    zoom: 1.15,
    foco: '46% 0%',
    linkedin: 'https://www.linkedin.com/in/s%C3%A9bastien-pinto-da-fran%C3%A7a-roux-77993486/'
  },
  {
    nome: 'Luís Ribeirinho',
    grupo: 'convidado',
    cargo:
      'Diretor do Centro de Inovação da TPF Consultores',
    texto:
      'Engenheiro civil, mestre em Geotecnia pela FEUP. Começou na Cenor, em projetos de barragens de terra e muros de suporte, e integrou a comissão que levou o BIM à empresa. No Centro de Inovação da TPF trabalha automação de processos, adoção do BIM e o uso de drones, câmaras 360 e realidade aumentada.',
    foto: 'assets/img/formador-luis-ribeirinho.png',
    zoom: 1.35,
    foco: '52% 19%',
    linkedin: 'https://www.linkedin.com/in/lu%C3%ADs-ribeirinho-81a011118/'
  }
];
