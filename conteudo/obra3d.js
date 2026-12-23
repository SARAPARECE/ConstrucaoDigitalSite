/* ===========================================================
   Etiquetas da obra em 3D do topo da página inicial.
   Aparecem ao passar o rato (ou ao tocar) em cada elemento.

   Para mudar um texto, edita o título ou o texto entre plicas.
   Não mudes o nome antes dos dois pontos (grua, escavadora...):
   é ele que liga a etiqueta ao elemento do modelo.
   =========================================================== */

window.CONTEUDO = window.CONTEUDO || {};

window.CONTEUDO.obra3d = {
  dica: 'Passa o rato pela obra e descobre o que lá está',
  dicaToque: 'Toca nos pontos para saberes o que são',

  etiquetas: {
    /* ---------- Equipamentos ---------- */
    grua: {
      tipo: 'Equipamento',
      titulo: 'Grua-torre',
      texto: 'Eleva cargas pesadas a todos os pisos. No modelo BIM planeia-se onde fica, o que alcança e se choca com outras gruas.'
    },
    escavadora: {
      tipo: 'Equipamento',
      titulo: 'Escavadora hidráulica',
      texto: 'Abre a escavação e carrega os camiões. Com um sistema de guiamento 3D, o balde segue as cotas do modelo digital do terreno.'
    },
    camiao: {
      tipo: 'Equipamento',
      titulo: 'Camião basculante',
      texto: 'Transporta as terras escavadas. O volume a retirar calcula-se no modelo e define quantas viagens são precisas.'
    },
    perfuradora: {
      tipo: 'Equipamento',
      titulo: 'Perfuradora de estacas',
      texto: 'Fura o solo com um trado para fazer fundações profundas. A posição de cada estaca pode vir diretamente do projeto digital.'
    },
    cilindro: {
      tipo: 'Equipamento',
      titulo: 'Cilindro compactador',
      texto: 'Compacta o terreno por camadas. Há sistemas que registam num mapa o número de passagens em cada zona.'
    },
    betoneira: {
      tipo: 'Equipamento',
      titulo: 'Camião-betoneira',
      texto: 'Traz o betão da central, com o tambor a rodar para não o deixar endurecer nem separar pelo caminho.'
    },
    bomba: {
      tipo: 'Equipamento',
      titulo: 'Bomba de betão',
      texto: 'Leva o betão até à laje por uma lança articulada. A simulação da obra ajuda a escolher o sítio onde estaciona.'
    },
    elevador: {
      tipo: 'Equipamento',
      titulo: 'Elevador de obra',
      texto: 'Leva pessoas e materiais aos pisos em construção. É instalado e desmontado conforme o planeamento 4D da obra.'
    },
    drone: {
      tipo: 'Equipamento',
      titulo: 'Drone',
      texto: 'Fotografa a obra do ar. Com fotogrametria, as imagens tornam-se um modelo 3D que se compara com o projeto.'
    },
    iluminacao: {
      tipo: 'Equipamento',
      titulo: 'Torre de iluminação',
      texto: 'Ilumina o estaleiro quando falta a luz do dia, para se trabalhar e circular em segurança.'
    },

    /* ---------- Materiais e elementos da obra ---------- */
    modelo: {
      tipo: 'Modelo digital',
      titulo: 'Modelo BIM',
      texto: 'Antes de existir, o edifício já está construído em digital, com a geometria e a informação de cada elemento.'
    },
    estrutura: {
      tipo: 'Material',
      titulo: 'Betão armado',
      texto: 'O betão resiste à compressão e o aço à tração. Do modelo tiram-se as quantidades de ambos, piso a piso.'
    },
    fachada: {
      tipo: 'Produto',
      titulo: 'Fachada envidraçada',
      texto: 'Vidro e caixilharia decidem boa parte da luz natural e do conforto. O modelo permite simular a energia antes de construir.'
    },
    andaime: {
      tipo: 'Equipamento',
      titulo: 'Andaime',
      texto: 'Dá acesso seguro à fachada durante a obra. Modelado em BIM, sabe-se quando montar, quando retirar e quantas peças pedir.'
    },
    tijolo: {
      tipo: 'Material',
      titulo: 'Tijolo cerâmico',
      texto: 'Usado nas paredes que não suportam o edifício. A quantidade sai das áreas de parede do modelo.'
    },
    varoes: {
      tipo: 'Material',
      titulo: 'Varões de aço',
      texto: 'São as armaduras do betão armado. O corte e a dobragem podem ser preparados a partir do modelo, com menos desperdício.'
    },
    tubos: {
      tipo: 'Produto',
      titulo: 'Tubos de betão',
      texto: 'Servem para as redes de drenagem enterradas. No modelo verifica-se se chocam com fundações e outras redes.'
    },
    contencao: {
      tipo: 'Elemento de obra',
      titulo: 'Contenção com estacas-prancha',
      texto: 'Perfis de aço cravados no solo, que seguram as terras enquanto se escava. Podem ser retirados e usados noutra obra.'
    },
    fundacoes: {
      tipo: 'Elemento de obra',
      titulo: 'Sapatas',
      texto: 'Passam o peso do edifício para o terreno. Os varões que saem do betão ligam a sapata ao futuro pilar.'
    },
    terras: {
      tipo: 'Material',
      titulo: 'Terras escavadas',
      texto: 'Parte pode voltar a ser usada em aterros. Um levantamento por drone mede o volume de cada monte.'
    },
    equipa: {
      tipo: 'Segurança',
      titulo: 'Equipa em obra',
      texto: 'Capacete, colete de alta visibilidade e botas de proteção. O planeamento digital também antecipa riscos.'
    }
  }
};
