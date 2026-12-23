"""Cria três imagens intermédias entre cada par de imagens da cena (36 -> 141).

Uso: python intermedias.py MODELO.onnx PASTA_ENTRADA PASTA_SAIDA
Precisa de `pip install onnxruntime numpy pillow` e do modelo RIFE 4.9
(rife49_ensemble_True_scale_1_sim.onnx, em huggingface.co/yuvraj108c/rife-onnx).
"""
import sys
from pathlib import Path

import numpy as np
import onnxruntime
from PIL import Image

L, A = 1920, 872
modelo, entrada, saida = sys.argv[1], Path(sys.argv[2]), Path(sys.argv[3])
sessao = onnxruntime.InferenceSession(modelo, providers=['CPUExecutionProvider'])
saida.mkdir(parents=True, exist_ok=True)


def ler(ficheiro):
    img = Image.open(ficheiro).convert('RGB').resize((L, A), Image.LANCZOS)
    m = np.asarray(img, np.float32) / 255
    # O modelo pede lados múltiplos de 64
    m = np.pad(m, ((0, -A % 64), (0, -L % 64), (0, 0)), 'edge')
    return m.transpose(2, 0, 1)[None]


def gravar(m, n):
    m = m[0, :, :A, :L].transpose(1, 2, 0).clip(0, 1)
    Image.fromarray((m * 255 + 0.5).astype(np.uint8)).save(saida / f'{n:03d}.png')


cenas = sorted(entrada.glob('*.png'))
for i, (p, q) in enumerate(zip(cenas, cenas[1:])):
    a, b = ler(p), ler(q)
    gravar(a, i * 4)
    for k in (1, 2, 3):
        t = np.array([k / 4], np.float32)
        gravar(sessao.run(None, {'img0': a, 'img1': b, 'timestep': t})[0], i * 4 + k)
gravar(ler(cenas[-1]), (len(cenas) - 1) * 4)
