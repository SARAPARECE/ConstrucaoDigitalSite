# Guia de manutenção do site

Site estático, sem instalações nem comandos. Editas ficheiros de texto e vês
o resultado abrindo `index.html` no browser (duplo clique). Para publicar,
fazes Sync no VS Code e o GitHub Pages atualiza `construcaodigital.com`.

## Onde está cada coisa

```
index.html            página inicial
noticias/index.html   notícias          -> construcaodigital.com/noticias/
curso-revit/          curso de Revit    -> /curso-revit/
curso-archicad/       curso de Archicad
curso-bim-obra/       BIM para obra
curso-software-construcao/
curso-ciclo-vida-bim/
quem-somos/           equipa, formação, projetos, investigação
recursos/             índice de recursos
trabalhos/            trabalhos de antigos alunos
biblioteca/           biblioteca
obrigado/             página de agradecimento do formulário
inscricao/            página de agradecimento da inscrição na lista de emails
privacidade/          como são tratados os dados dos formulários
modelo-pagina/        modelo para criar uma página nova

conteudo/             TODO O CONTEÚDO EDITÁVEL
  site.js             menu, contactos, rodapé, números, formulário, lista de emails
  destaques.js        carrossel da página inicial
  cursos.js           cursos com página própria (programa, ficha, imagem)
  programas.js        licenciatura, mestrado e lista de especialização
  noticias.js         notícias
  formadores.js       formadores (grupo: 'carreira' ou 'convidado')
  quemsomos.js        formação dada, projetos com organizações, investigação, publicações
  parceiros.js        logótipos dos parceiros
  trabalhos.js        trabalhos de antigos alunos
  biblioteca.js       recursos da biblioteca

assets/
  css/style.css       todo o aspeto do site
  js/script.js        menu, carrossel, faixas, formulário
  js/render.js        constrói cabeçalho, rodapé e listas a partir de conteudo/
  img/                imagens e fotografias
  logos/              logótipos da Construção Digital
```

Cada página interior é uma pasta com um `index.html` lá dentro, para o endereço
não ter `.html`: `/noticias/` em vez de `/noticias.html`. Os ficheiros antigos
(`noticias.html` e companhia) ficaram como redirecionamento, para não partir
links já partilhados.

Dentro dessas pastas, os caminhos sobem um nível (`../assets/...`) e o `<body>`
tem `data-base="../"`, que é o que diz ao `render.js` para corrigir os links do
menu e das listas.

Regra simples: **para mudar conteúdo, só mexes na pasta `conteudo/`.**

## Acrescentar uma notícia

Abre `conteudo/noticias.js` e copia um bloco entre chavetas para o topo da lista:

```js
  {
    tag: 'Evento',
    data: '14 out 2026',
    dataISO: '2026-10-14',
    titulo: 'Sessão de abertura do ano letivo',
    texto: 'Uma ou duas linhas sobre a notícia.',
    imagem: 'assets/img/destaque-1.svg',
    link: 'https://exemplo.pt/noticia'
  },
```

- `tag` é a etiqueta azul, `data` o que aparece no ecrã e `dataISO` a data em formato ano-mês-dia.
- `imagem`: põe o ficheiro em `assets/img/` e escreve aqui o caminho.
- `link`: deixa `''` se ainda não houver página para abrir.
- Atenção à vírgula no fim de cada bloco, e às plicas à volta do texto.

O mesmo formato serve para `trabalhos.js`.

## Acrescentar um formador

Em `conteudo/formadores.js`:

```js
  {
    nome: 'Nome da pessoa',
    cargo: 'Cargo, escola ou empresa',
    texto: 'Duas linhas de apresentação.',
    foto: 'assets/img/formador-nome.jpg',
    linkedin: 'https://www.linkedin.com/in/...'
  },
```

Sem fotografia, aponta para um dos avatares de iniciais já existentes em `assets/img/`.

## Acrescentar um parceiro

Em `conteudo/parceiros.js`, com o endereço do logótipo ou um ficheiro em `assets/img/`:

```js
  { nome: 'Empresa', logo: 'assets/img/logo-empresa.png', link: 'https://empresa.pt/' },
```

## Mudar um curso que tem página própria

Os cursos de Revit e Archicad vivem em `conteudo/cursos.js`. O cartão na página
inicial vai lá buscar o título, o texto, a imagem, a etiqueta e o link:

```js
window.CONTEUDO.especializacao = [
  { curso: 'revit' },
  { curso: 'archicad' },
```

Ou seja, mudas a imagem ou o nome em `cursos.js` e muda nos dois sítios ao mesmo
tempo. Só precisas de escrever `imagem` ou `titulo` no cartão se quiseres que ali
apareça algo diferente da página do curso.

## Criar uma página nova

1. Duplica a pasta `modelo-pagina` e dá-lhe um nome, por exemplo `eventos` (o ficheiro lá dentro continua a chamar-se `index.html`).
2. Edita o título no topo do ficheiro (`<title>`) e o texto do hero.
3. Acrescenta a página ao menu em `conteudo/site.js`:

```js
    { texto: 'Eventos', href: 'eventos/' },
```

Para a página ficar dentro da lista que abre em Recursos, acrescenta-a ao `sub`
dessa entrada em vez de criares uma nova.

O cabeçalho e o rodapé são iguais em todas as páginas porque são construídos a
partir de `conteudo/site.js`. Mudas o menu num sítio e muda em todo o lado.

## Tema

O site está fixo no tema claro. O tema escuro continua escrito no CSS, por isso
para o voltar a ligar basta pedir: é repor o botão no cabeçalho.

## Publicar

1. Abre o VS Code na pasta.
2. No separador Source Control, escreve uma mensagem e carrega em Commit.
3. Carrega em Sync Changes.
4. Um minuto depois o site está atualizado. Abre com Ctrl+F5 para saltar a cache.

## Se alguma coisa desaparecer da página

É quase sempre uma vírgula a mais ou a menos, ou uma plica por fechar num
ficheiro de `conteudo/`. Abre a página no browser, carrega em F12 e vê a consola:
a mensagem a vermelho diz o ficheiro e a linha do erro.

## Obra em 3D no topo da página inicial

O topo é uma obra em 3D desenhada ao vivo. O rato roda a vista e faz avançar a
obra, do modelo digital ao edifício pronto; sem rato, ou no telemóvel, avança sozinha.
Ao passar o rato por um equipamento ou material aparece uma etiqueta.

- **Mudar os textos das etiquetas:** `conteudo/obra3d.js`.
- `assets/3d/obra.bin.gz` é o modelo e `assets/3d/ceu.webp` o céu (fotografia
  "Spruit Sunrise", de Poly Haven, licença CC0).
- `assets/img/topo/capa.webp` (e `capa-telemovel.webp`) aparece enquanto o 3D carrega e em browsers sem 3D. É o mesmo
  enquadramento do 3D parado: se mudar a câmara, gerar as duas de novo.
- `assets/js/obra3d.js` é gerado: não o editar à mão.

O edifício é inventado e foi modelado para este site. Para mudar o que se move, a luz
ou as cores, editar `ferramentas/topo/obra3d.src.js` e correr, nessa pasta:

```
npm install
npm run compilar
```

Para mudar as formas, editar `cena.py` ou `exportar.py` e correr
`python exportar.py cena.bin 24` (precisa de `pip install bpy`) e depois
`python compactar.py cena.bin ../../assets/3d/obra.bin.gz`, que reduz o ficheiro a metade.

## Depois de mudar o aspeto

Se mudares algo em `assets/css/` ou `assets/js/`, corre `python3 ferramentas/versao.py` antes de
publicar. Assim, quem já tinha o site aberto recebe logo o estilo novo. Para mudar textos em
`conteudo/` não é preciso.
