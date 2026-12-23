"""Compacta o modelo do topo: junta vértices iguais e arruma-os por vizinhança.

Uso: python3 compactar.py cena.bin obra.bin.gz

A ordem dos vértices não muda o desenho, mas vértices vizinhos seguidos comprimem
muito melhor. As árvores mantêm a ordem dos triângulos, porque o site desenha só
uma parte das folhas em máquinas lentas."""
import gzip
import json
import struct
import sys

import numpy as np

entrada, saida = sys.argv[1:3]
dados = open(entrada, 'rb').read()
if dados[:2] == b'\x1f\x8b':
    dados = gzip.decompress(dados)
tamanho = struct.unpack('<I', dados[:4])[0]
indice = json.loads(dados[4:4 + tamanho])
octetos = np.frombuffer(dados, np.uint8)[4 + tamanho:]


def ler(off, n, nb):
    d = np.zeros(n, np.uint32)
    for k in range(nb):
        d |= octetos[off + k * n:off + (k + 1) * n].astype(np.uint32) << (8 * k)
    return np.cumsum(d, dtype=np.uint32) & (0xFFFFFFFF if nb == 4 else (1 << 8 * nb) - 1)


def escrever(v, nb):
    d = np.diff(v.astype(np.uint32), prepend=np.uint32(0))
    return b''.join(((d >> (8 * k)) & 255).astype(np.uint8).tobytes() for k in range(nb))


blocos, feitos, total = [], {}, 0


def peca(p, arrumar=True):
    global total
    if p['off'] in feitos:
        p.update(feitos[p['off']])
        return
    antigo, i, n = p['off'], p['off'], p['n']
    colunas = []
    for nb in (2, 2, 2, 1, 1, 1, 1):
        colunas.append(ler(i, n, nb))
        i += nb * n
    ind = ler(i, p['t'], 4 if p['i32'] else 2)
    colunas[6] = np.minimum(np.round(colunas[6] / 8) * 8, 255).astype(np.uint32)
    v, mapa = np.unique(np.stack(colunas, 1), axis=0, return_inverse=True)
    tri = mapa.reshape(-1)[ind].reshape(-1, 3)
    if arrumar:
        centro, normal = v[tri][:, :, :3].mean(1), v[tri[:, 0]][:, 3:6]
        tri = tri[np.lexsort((*centro.T, *normal.T))]
    tri = tri.reshape(-1)
    usados, primeiro = np.unique(tri, return_index=True)
    ordem = usados[np.argsort(primeiro)]
    novo = np.zeros(len(v), np.uint32)
    novo[ordem] = np.arange(len(ordem))
    v, tri = v[ordem], novo[tri]
    largo = len(v) > 65535
    b = b''.join(escrever(v[:, k], nb) for k, nb in enumerate((2, 2, 2, 1, 1, 1, 1))) + escrever(tri, 4 if largo else 2)
    feitos[antigo] = dict(off=total, n=len(v), i32=largo)
    p.update(feitos[antigo])
    blocos.append(b)
    total += len(b)


def percorrer(no, arrumar):
    for p in no['m']:
        peca(p, arrumar)
    for f in no['f']:
        percorrer(f, arrumar)


for partes in indice['grupos'].values():
    for p in partes:
        peca(p)
for nome, no in indice['pecas'].items():
    percorrer(no, not nome.startswith('arvore'))
cabeca = json.dumps(indice, separators=(',', ':')).encode()
fim = struct.pack('<I', len(cabeca)) + cabeca + b''.join(blocos)
with open(saida, 'wb') as f:
    f.write(gzip.compress(fim, 9, mtime=0))
print(f'{len(dados)} -> {len(fim)} octetos; comprimido: {len(gzip.compress(fim, 9))}')
