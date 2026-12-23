"""Marca os estilos e os scripts com a sua versão em todas as páginas.

Uso, na pasta do site: python3 ferramentas/versao.py

O browser guarda os ficheiros durante alguns minutos. Sem isto, quem já tinha o site
aberto pode ver a página nova com o estilo antigo. Correr sempre que se mudar algo em
assets/css/ ou assets/js/, antes de publicar.
"""

import hashlib
import re
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
LIGACAO = re.compile(r'((?:href|src)="(?:\.\./)*)(assets/(?:css|js)/[\w.-]+\.(?:css|js))(?:\?v=\w+)?"')


def versao(caminho):
    return hashlib.sha256((RAIZ / caminho).read_bytes()).hexdigest()[:8]


for pagina in RAIZ.rglob('*.html'):
    texto = pagina.read_text(encoding='utf-8')
    novo = LIGACAO.sub(lambda m: f'{m[1]}{m[2]}?v={versao(m[2])}"', texto)
    if novo != texto:
        pagina.write_text(novo, encoding='utf-8')
        print(pagina.relative_to(RAIZ))
