"""Imagens do topo do site: o mesmo edifício, do modelo digital à obra acabada.

Uso: python cena.py PASTA QUADROS LARGURA AMOSTRAS [indices...]
Precisa do pacote bpy (Blender como módulo do Python).
"""
import json
import math
import os
import random
import sys

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Vector

# PASTA IMAGENS_DO_CICLO LARGURA AMOSTRAS digital|obra|pronto|ciclo [indices]
PASTA, N, LARG, AMOSTRAS = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4])
ASPETO = 2.2
FUNDO = os.environ.get('FUNDO', 'cidade')
os.makedirs(PASTA, exist_ok=True)

# ---------------------------------------------------------------- geometria
VAO, PISO, PISOS = 5.6, 3.7, 14
LX, LY, ALTO = 6 * VAO, 4 * VAO, PISOS * PISO
# (x inicial, vãos em x, pisos)
CORPOS = [(-LX / 2, 6, PISOS), (LX / 2, 4, 4)]


class Molde:
    """Junta peças por material, com uma matriz que as posiciona."""

    def __init__(self):
        self.d = {}
        self.m = Matrix.Identity(4)

    def em(self, x=0, y=0, z=0, rz=0, ry=0, rx=0, s=1):
        n = Molde()
        n.d = self.d
        n.m = self.m @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Scale(s, 4)
        return n

    def malha(self, mat, vs, fs):
        V, F = self.d.setdefault(mat, ([], []))
        b = len(V)
        V.extend((self.m @ Vector(v))[:] for v in vs)
        F.extend(tuple(b + i for i in f) for f in fs)

    def caixa(self, mat, x, y, z, a, b, c, ch=0):
        """Caixa centrada em (x, y, z); ch = chanfro das arestas verticais e de topo."""
        a, b, c = a / 2, b / 2, c / 2
        if ch <= 0:
            vs = [(x + i * a, y + j * b, z + k * c) for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)]
            self.malha(mat, vs, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)])
            return
        ch = min(ch, a * .9, b * .9, c * .9)
        def anel(aa, bb, zz, k):
            return [(x + sx, y + sy, zz) for sx, sy in ((aa, -bb + k), (aa, bb - k), (aa - k, bb), (-aa + k, bb), (-aa, bb - k), (-aa, -bb + k), (-aa + k, -bb), (aa - k, -bb))]
        aneis = [anel(a - ch, b - ch, z - c, ch * .5), anel(a, b, z - c + ch, ch), anel(a, b, z + c - ch, ch), anel(a - ch, b - ch, z + c, ch * .5)]
        fs = [tuple(range(7, -1, -1)), tuple(range(24, 32))]
        for r in range(3):
            for i in range(8):
                j = (i + 1) % 8
                fs.append((r * 8 + i, r * 8 + j, r * 8 + 8 + j, r * 8 + 8 + i))
        self.malha(mat, [v for an in aneis for v in an], fs)

    def tubo(self, mat, p, q, r, r2=None, n=4):
        p, q = Vector(p), Vector(q)
        e = q - p
        if e.length < 1e-5:
            return
        rot = e.to_track_quat('Z', 'Y')
        r2 = r if r2 is None else r2
        vs = []
        for base, raio in ((p, r), (q, r2)):
            for i in range(n):
                t = 2 * math.pi * (i + .5) / n
                vs.append(base + rot @ Vector((math.cos(t) * raio, math.sin(t) * raio, 0)))
        fs = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))]
        self.malha(mat, vs, fs)

    def perfil(self, mat, pts, y, larg):
        """Extrusão em y de um contorno (x, z)."""
        n = len(pts)
        vs = [(x, y - larg / 2, z) for x, z in pts] + [(x, y + larg / 2, z) for x, z in pts]
        fs = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [((i + 1) % n, i, n + i, n + (i + 1) % n) for i in range(n)]
        self.malha(mat, vs, fs)

    def esfera(self, mat, x, y, z, r, rz=None, n=10):
        rz = rz or r
        vs, fs = [], []
        for i in range(n // 2 + 1):
            f = math.pi * i / (n // 2)
            for j in range(n):
                t = 2 * math.pi * j / n
                vs.append((x + r * math.sin(f) * math.cos(t), y + r * math.sin(f) * math.sin(t), z + rz * math.cos(f)))
        for i in range(n // 2):
            for j in range(n):
                k = (j + 1) % n
                fs.append((i * n + j, (i + 1) * n + j, (i + 1) * n + k, i * n + k))
        self.malha(mat, vs, fs)

    def objetos(self, nome, liso=False, bisel=0):
        for mat, (V, F) in self.d.items():
            me = bpy.data.meshes.new(nome)
            me.from_pydata(V, [], F)
            me.materials.append(MAT[mat])
            me.validate()
            ob = bpy.data.objects.new(f'{nome}-{mat}', me)
            COL.objects.link(ob)
            if liso:
                me.shade_smooth()
                me.set_sharp_from_angle(angle=math.radians(35))


# ---------------------------------------------------------------- materiais
def material(nome, cor=(.5, .5, .5), rug=.6, metal=0, emis=None, forca=0, ruido=0, escala=3, sujo=0, relevo=0, verniz=0):
    m = bpy.data.materials.new(nome)
    m.use_nodes = True
    nt = m.node_tree
    p = nt.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (*cor, 1)
    p.inputs['Roughness'].default_value = rug
    p.inputs['Metallic'].default_value = metal
    p.inputs['Coat Weight'].default_value = verniz
    if emis:
        p.inputs['Emission Color'].default_value = (*emis, 1)
        p.inputs['Emission Strength'].default_value = forca
    if not (ruido or sujo or relevo):
        return m
    geo = nt.nodes.new('ShaderNodeNewGeometry')
    n1 = nt.nodes.new('ShaderNodeTexNoise')
    n1.inputs['Scale'].default_value = escala
    n1.inputs['Detail'].default_value = 8
    n1.inputs['Roughness'].default_value = .65
    nt.links.new(geo.outputs['Position'], n1.inputs['Vector'])
    ramp = nt.nodes.new('ShaderNodeMapRange')
    ramp.inputs['From Min'].default_value, ramp.inputs['From Max'].default_value = .3, .7
    ramp.inputs['To Min'].default_value, ramp.inputs['To Max'].default_value = 1 - ruido, 1 + ruido * .6
    nt.links.new(n1.outputs['Fac'], ramp.inputs['Value'])
    mul = nt.nodes.new('ShaderNodeVectorMath')
    mul.operation = 'SCALE'
    mul.inputs[0].default_value = cor
    nt.links.new(ramp.outputs['Result'], mul.inputs['Scale'])
    saida = mul.outputs['Vector']
    if sujo:
        # pó e lama: mais junto ao chão
        sep = nt.nodes.new('ShaderNodeSeparateXYZ')
        nt.links.new(geo.outputs['Position'], sep.inputs[0])
        alt = nt.nodes.new('ShaderNodeMapRange')
        alt.inputs['From Min'].default_value, alt.inputs['From Max'].default_value = 0, 4
        alt.inputs['To Min'].default_value, alt.inputs['To Max'].default_value = sujo + .3, sujo - .25
        nt.links.new(sep.outputs['Z'], alt.inputs['Value'])
        soma = nt.nodes.new('ShaderNodeMath')
        soma.operation = 'MULTIPLY_ADD'
        soma.use_clamp = True
        nt.links.new(n1.outputs['Fac'], soma.inputs[0])
        soma.inputs[1].default_value = 1.4
        sub = nt.nodes.new('ShaderNodeMath')
        sub.operation = 'SUBTRACT'
        nt.links.new(alt.outputs['Result'], sub.inputs[0])
        sub.inputs[1].default_value = .7
        nt.links.new(sub.outputs[0], soma.inputs[2])
        mix = nt.nodes.new('ShaderNodeMix')
        mix.data_type = 'RGBA'
        mix.inputs['B'].default_value = (.17, .115, .07, 1) if 'B' in mix.inputs else None
        cores = [i for i in mix.inputs if i.type == 'RGBA']
        cores[1].default_value = (.17, .115, .07, 1)
        nt.links.new(soma.outputs[0], mix.inputs[0])
        nt.links.new(saida, cores[0])
        saida = [o for o in mix.outputs if o.type == 'RGBA'][0]
    nt.links.new(saida, p.inputs['Base Color'])
    if relevo:
        b = nt.nodes.new('ShaderNodeBump')
        b.inputs['Strength'].default_value = relevo
        b.inputs['Distance'].default_value = .05
        nt.links.new(n1.outputs['Fac'], b.inputs['Height'])
        nt.links.new(b.outputs['Normal'], p.inputs['Normal'])
    return m


def vidro(nome, tinta, reflexo=.12):
    """Vidro fino: reflete como um vidro real e deixa ver o interior."""
    m = bpy.data.materials.new(nome)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    tr.inputs[0].default_value = (*tinta, 1)
    gl = nt.nodes.new('ShaderNodeBsdfGlossy')
    gl.inputs['Roughness'].default_value = .015
    gl.inputs['Color'].default_value = (.9, .95, 1, 1)
    fr = nt.nodes.new('ShaderNodeLayerWeight')
    fr.inputs['Blend'].default_value = .32
    mr = nt.nodes.new('ShaderNodeMapRange')
    mr.inputs['To Min'].default_value, mr.inputs['To Max'].default_value = reflexo, .95
    nt.links.new(fr.outputs['Fresnel'], mr.inputs['Value'])
    mx = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(mr.outputs[0], mx.inputs[0])
    nt.links.new(tr.outputs[0], mx.inputs[1])
    nt.links.new(gl.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], out.inputs[0])
    return m


NEVOA = (.0045 / .42, .0125 / .42, .032 / .42) if FUNDO == 'digital' else (.085, .115, .15)   # cor do horizonte, no céu e na névoa


def grelha(nt, p, out, geo):
    """O terreno só existe à volta da obra; daí para fora é a grelha do modelo digital."""
    def conta(op, a, b=None):
        n = nt.nodes.new('ShaderNodeMath')
        n.operation = op
        for k, v in enumerate((a, b)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                n.inputs[k].default_value = v
            else:
                nt.links.new(v, n.inputs[k])
        return n.outputs[0]

    def faixa(v, de, ate):
        n = nt.nodes.new('ShaderNodeMapRange')
        n.interpolation_type = 'SMOOTHSTEP'
        n.inputs['From Min'].default_value, n.inputs['From Max'].default_value = de, ate
        nt.links.new(v, n.inputs['Value'])
        return n.outputs[0]

    xyz = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(geo.outputs['Position'], xyz.inputs[0])
    x, y = xyz.outputs[0], xyz.outputs[1]
    linhas = None
    for passo, larg, forca in ((8, .07, .55), (40, .16, 1.0)):
        for c in (x, y):
            perto = conta('MULTIPLY', conta('PINGPONG', conta('DIVIDE', c, passo), .5), passo)
            v = conta('MULTIPLY', conta('LESS_THAN', perto, larg), forca)
            linhas = v if linhas is None else conta('MAXIMUM', linhas, v)
    raio = conta('SQRT', conta('ADD', conta('POWER', conta('SUBTRACT', x, 6), 2), conta('POWER', conta('MULTIPLY', conta('ADD', y, 12), 1.25), 2)))
    longe = faixa(raio, 330, 40)
    e = nt.nodes.new('ShaderNodeEmission')
    e.inputs[0].default_value = (.04, .42, 1, 1)
    nt.links.new(conta('MULTIPLY', conta('MULTIPLY', linhas, longe), .75), e.inputs[1])
    base = nt.nodes.new('ShaderNodeEmission')
    base.inputs[0].default_value = (.0045, .0125, .032, 1)
    soma = nt.nodes.new('ShaderNodeAddShader')
    nt.links.new(e.outputs[0], soma.inputs[0])
    nt.links.new(base.outputs[0], soma.inputs[1])
    mx = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(faixa(raio, 46, 62), mx.inputs[0])
    nt.links.new(p.outputs[0], mx.inputs[1])
    nt.links.new(soma.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], out.inputs[0])


def chao(nome, acabado):
    m = bpy.data.materials.new(nome)
    m.use_nodes = True
    nt = m.node_tree
    p = nt.nodes['Principled BSDF']
    out = nt.nodes['Material Output']
    geo = nt.nodes.new('ShaderNodeNewGeometry')

    def ruido(esc, det=8, sx=1):
        mp = nt.nodes.new('ShaderNodeMapping')
        mp.inputs['Scale'].default_value = (1, sx, 1)
        nt.links.new(geo.outputs['Position'], mp.inputs['Vector'])
        n = nt.nodes.new('ShaderNodeTexNoise')
        n.inputs['Scale'].default_value, n.inputs['Detail'].default_value = esc, det
        nt.links.new(mp.outputs[0], n.inputs['Vector'])
        return n.outputs['Fac']

    def rampa(fac, *pontos):
        r = nt.nodes.new('ShaderNodeValToRGB')
        while len(r.color_ramp.elements) < len(pontos):
            r.color_ramp.elements.new(.5)
        for e, (pos, cor) in zip(r.color_ramp.elements, pontos):
            e.position, e.color = pos, (*cor, 1)
        nt.links.new(fac, r.inputs[0])
        return r.outputs[0]

    grande, fino = ruido(.16, 9), ruido(1.3, 12)
    rodado = ruido(.55, 5, 5.5)  # rastos ao longo do percurso dos camiões
    if acabado:
        cor = rampa(fino, (.3, (.16, .16, .165)), (.7, (.25, .245, .24)))
        nt.links.new(cor, p.inputs['Base Color'])
        p.inputs['Roughness'].default_value = .55
    else:
        cor = rampa(rodado, (.3, (.085, .058, .038)), (.52, (.19, .135, .088)), (.75, (.30, .225, .155)))
        nt.links.new(cor, p.inputs['Base Color'])
        # poças: onde o ruído grande é baixo, o chão fica liso e escuro
        rug = rampa(grande, (.30, (.06, .06, .06)), (.37, (.9, .9, .9)))
        nt.links.new(rug, p.inputs['Roughness'])
        soma = nt.nodes.new('ShaderNodeMath')
        soma.operation = 'MULTIPLY'
        nt.links.new(rug, soma.inputs[0])
        mais = nt.nodes.new('ShaderNodeMath')
        nt.links.new(rodado, mais.inputs[0])
        nt.links.new(fino, mais.inputs[1])
        nt.links.new(mais.outputs[0], soma.inputs[1])
        b = nt.nodes.new('ShaderNodeBump')
        b.inputs['Strength'].default_value = .9
        b.inputs['Distance'].default_value = .28
        nt.links.new(soma.outputs[0], b.inputs['Height'])
        nt.links.new(b.outputs[0], p.inputs['Normal'])
    if FUNDO == 'digital':
        grelha(nt, p, out, geo)
        return m
    if FUNDO == 'cidade':   # fora do terreno é asfalto
        xyz = nt.nodes.new('ShaderNodeSeparateXYZ')
        nt.links.new(geo.outputs['Position'], xyz.inputs[0])
        def passa(saida, op, valor):
            n = nt.nodes.new('ShaderNodeMath')
            n.operation = op
            n.inputs[1].default_value = valor
            nt.links.new(saida, n.inputs[0])
            return n.outputs[0]
        fora = nt.nodes.new('ShaderNodeMath')
        fora.operation = 'MAXIMUM'
        nt.links.new(passa(xyz.outputs[0], 'LESS_THAN', -61), fora.inputs[0])
        nt.links.new(passa(xyz.outputs[1], 'GREATER_THAN', 55), fora.inputs[1])
        asf = nt.nodes.new('ShaderNodeBsdfPrincipled')
        nt.links.new(rampa(fino, (.3, (.022, .023, .025)), (.7, (.045, .046, .048))), asf.inputs['Base Color'])
        asf.inputs['Roughness'].default_value = .42
        mr = nt.nodes.new('ShaderNodeMixShader')
        nt.links.new(fora.outputs[0], mr.inputs[0])
        nt.links.new(p.outputs[0], mr.inputs[1])
        nt.links.new(asf.outputs[0], mr.inputs[2])
        superficie = mr
    else:
        superficie = p
    # névoa com a distância
    cam = nt.nodes.new('ShaderNodeCameraData')
    f = nt.nodes.new('ShaderNodeMapRange')
    f.interpolation_type = 'SMOOTHSTEP'
    f.inputs['From Min'].default_value, f.inputs['From Max'].default_value = 125, 330
    nt.links.new(cam.outputs['View Distance'], f.inputs['Value'])
    em = nt.nodes.new('ShaderNodeEmission')
    em.inputs[0].default_value = (*(c * .38 for c in NEVOA), 1)
    mx = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(f.outputs[0], mx.inputs[0])
    nt.links.new(superficie.outputs[0], mx.inputs[1])
    nt.links.new(em.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], out.inputs[0])
    return m


bpy.ops.wm.read_factory_settings(use_empty=True)
MAT = {
    'betao': material('betao', (.36, .345, .325), .85, ruido=.35, escala=.7, relevo=.25),
    'betaonovo': material('betaonovo', (.27, .265, .255), .8, ruido=.4, escala=.9, relevo=.25),
    'caixilho': material('caixilho', (.035, .038, .043), .35, .8),
    'painel': material('painel', (.52, .51, .49), .5, ruido=.08, escala=.4),
    'teto': material('teto', (.8, .79, .76), .8),
    'parede': material('parede', (.78, .73, .66), .85),
    'pavimento': material('pavimento', (.46, .37, .28), .5),
    'movel': material('movel', (.33, .24, .17), .6),
    'estore': material('estore', (.6, .57, .52), .8),
    'lampada': material('lampada', emis=(1, .74, .44), forca=520),
    'lampadafria': material('lampadafria', emis=(.8, .9, 1), forca=300),
    'obra': material('obra', emis=(1, .66, .33), forca=170),
    'foco': material('foco', emis=(1, .9, .74), forca=60),
    'farol': material('farol', emis=(1, .93, .8), forca=30),
    'farolim': material('farolim', emis=(1, .06, .03), forca=6),
    'aco': material('aco', (.42, .43, .45), .38, .9, ruido=.25, escala=3),
    'ferrugem': material('ferrugem', (.17, .075, .04), .8, .3, ruido=.5, escala=6),
    'andaime': material('andaime', (.45, .46, .47), .42, .85),
    'prancha': material('prancha', (.29, .2, .12), .85, ruido=.4, escala=2),
    'madeira': material('madeira', (.33, .22, .13), .85, ruido=.4, escala=2),
    'cat': material('cat', (.62, .33, .025), .42, ruido=.18, escala=2, sujo=.35, verniz=.2),
    'grua': material('grua', (.60, .36, .05), .45, ruido=.1, escala=2),
    'preto': material('preto', (.02, .02, .022), .6, ruido=.3, escala=4, sujo=.42),
    'pneu': material('pneu', (.022, .021, .02), .9, ruido=.3, escala=5, sujo=.5),
    'cabine': material('cabine', (.58, .58, .57), .3, sujo=.3, ruido=.1, escala=2, verniz=.5),
    'caixacarga': material('caixacarga', (.20, .21, .22), .5, .3, sujo=.45, ruido=.2, escala=2),
    'tambor': material('tambor', (.50, .50, .48), .5, ruido=.2, escala=1.5, sujo=.28),
    'contentor': material('contentor', (.42, .44, .45), .5, ruido=.12, escala=1.5, sujo=.2),
    'contentor2': material('contentor2', (.035, .13, .21), .5, ruido=.15, escala=1.5, sujo=.2),
    'terra': material('terra', (.15, .102, .065), .95, ruido=.5, escala=1.2, relevo=1),
    'tijolo': material('tijolo', (.30, .115, .065), .9, ruido=.35, escala=3),
    'plastico': material('plastico', (.55, .53, .50), .45, sujo=.3, ruido=.15, escala=3),
    'plasticov': material('plasticov', (.42, .05, .03), .45, sujo=.3, ruido=.15, escala=3),
    'colete': material('colete', (.75, .22, .03), .8, emis=(1, .25, .02), forca=.12),
    'ganga': material('ganga', (.03, .04, .07), .9),
    'pele': material('pele', (.38, .22, .15), .6),
    'capacete': material('capacete', (.75, .75, .72), .35),
    'tronco': material('tronco', (.09, .065, .045), .95, ruido=.4, escala=5),
    'folha': material('folha', (.055, .105, .03), .55, ruido=.55, escala=.9),
    'folha2': material('folha2', (.08, .12, .035), .55, ruido=.55, escala=.9),
    'relva': material('relva', (.035, .062, .02), .95, ruido=.6, escala=2.5, relevo=1),
    'montra': material('montra', emis=(1, .72, .42), forca=.55),
    'montra2': material('montra2', emis=(.55, .78, 1), forca=.35),
    'passeio': material('passeio', (.24, .235, .225), .8, ruido=.25, escala=1.5),
    'azul': material('azul', (.02, .12, .22), .3, verniz=.6),
    'longe': material('longe', emis=(.012, .019, .030), forca=1),
    'linha': material('linha', emis=(.03, .46, 1), forca=2.3),
    'linhaf': material('linhaf', emis=(.03, .40, 1), forca=.6),
    'laser': material('laser', emis=(.25, .8, 1), forca=9),
    'vidro': vidro('vidro', (.84, .9, .91), .07),
    'vidrocab': vidro('vidrocab', (.25, .32, .36), .2),
}
def fachada(nome, parede, passo, andar, acesas):
    """Fachada de um prédio vizinho: janelas em grelha, umas acesas e outras não, com névoa."""
    m = bpy.data.materials.new(nome)
    m.use_nodes = True
    m.cycles.emission_sampling = 'NONE'
    nt = m.node_tree
    p, out = nt.nodes['Principled BSDF'], nt.nodes['Material Output']

    def conta(op, a, b=None):
        n = nt.nodes.new('ShaderNodeMath')
        n.operation = op
        for k, v in enumerate((a, b)):
            if isinstance(v, (int, float)):
                n.inputs[k].default_value = v
            elif v is not None:
                nt.links.new(v, n.inputs[k])
        return n.outputs[0]

    geo = nt.nodes.new('ShaderNodeNewGeometry')
    q, n = nt.nodes.new('ShaderNodeSeparateXYZ'), nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(geo.outputs['Position'], q.inputs[0])
    nt.links.new(geo.outputs['Normal'], n.inputs[0])
    u = conta('ADD', conta('MULTIPLY', q.outputs[0], conta('GREATER_THAN', conta('ABSOLUTE', n.outputs[1]), .5)),
              conta('MULTIPLY', q.outputs[1], conta('GREATER_THAN', conta('ABSOLUTE', n.outputs[0]), .5)))
    cu, cz = conta('DIVIDE', u, passo), conta('DIVIDE', q.outputs[2], andar)
    fu, fz = conta('FRACT', cu), conta('FRACT', cz)
    jan = conta('MULTIPLY', conta('LESS_THAN', conta('ABSOLUTE', conta('SUBTRACT', fu, .5)), .33), conta('LESS_THAN', conta('ABSOLUTE', conta('SUBTRACT', fz, .52)), .27))
    jan = conta('MULTIPLY', jan, conta('LESS_THAN', conta('ABSOLUTE', n.outputs[2]), .5))
    cel = nt.nodes.new('ShaderNodeCombineXYZ')
    nt.links.new(conta('FLOOR', cu), cel.inputs[0])
    nt.links.new(conta('FLOOR', cz), cel.inputs[1])
    nt.links.new(conta('MULTIPLY', n.outputs[0], 7), cel.inputs[2])
    al = nt.nodes.new('ShaderNodeTexWhiteNoise')
    nt.links.new(cel.outputs[0], al.inputs['Vector'])
    luz = conta('MULTIPLY', conta('GREATER_THAN', al.outputs['Value'], 1 - acesas), jan)
    cor = nt.nodes.new('ShaderNodeMix')
    cor.data_type = 'RGBA'
    c = [i for i in cor.inputs if i.type == 'RGBA']
    c[0].default_value, c[1].default_value = (*parede, 1), (.01, .014, .02, 1)
    nt.links.new(jan, cor.inputs[0])
    nt.links.new([o for o in cor.outputs if o.type == 'RGBA'][0], p.inputs['Base Color'])
    rug = conta('SUBTRACT', .8, conta('MULTIPLY', jan, .65))
    nt.links.new(rug, p.inputs['Roughness'])
    tom = nt.nodes.new('ShaderNodeValToRGB')
    tom.color_ramp.elements[0].position, tom.color_ramp.elements[0].color = .0, (1, .55, .24, 1)
    tom.color_ramp.elements[1].position, tom.color_ramp.elements[1].color = 1, (.95, .86, .7, 1)
    sc = nt.nodes.new('ShaderNodeSeparateColor')
    nt.links.new(al.outputs['Color'], sc.inputs[0])
    nt.links.new(sc.outputs[1], tom.inputs[0])
    nt.links.new(tom.outputs[0], p.inputs['Emission Color'])
    nt.links.new(conta('MULTIPLY', luz, conta('ADD', .1, conta('MULTIPLY', sc.outputs[2], .4))), p.inputs['Emission Strength'])
    cam = nt.nodes.new('ShaderNodeCameraData')
    f = nt.nodes.new('ShaderNodeMapRange')
    f.inputs['From Min'].default_value, f.inputs['From Max'].default_value, f.inputs['To Max'].default_value = 150, 900, .85
    nt.links.new(cam.outputs['View Distance'], f.inputs['Value'])
    em = nt.nodes.new('ShaderNodeEmission')
    em.inputs[0].default_value = (*(c * .38 for c in NEVOA), 1)
    mx = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(f.outputs[0], mx.inputs[0])
    nt.links.new(p.outputs[0], mx.inputs[1])
    nt.links.new(em.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], out.inputs[0])
    MAT[nome] = m


for i, (parede, passo, andar, acesas) in enumerate((((.30, .27, .23), 2.6, 3.1, .34), ((.20, .21, .23), 3.4, 3.3, .42),
                                                    ((.34, .25, .19), 2.2, 3.0, .28), ((.13, .15, .18), 1.7, 3.5, .5))):
    fachada(f'vizinho{i}', parede, passo, andar, acesas)

CHAO_OBRA, CHAO_FIM = chao('chao-obra', False), chao('chao-fim', True)
COL = None
MOVEIS = []
OBRAS = ((-122, 146, 50), (-38, 198, 58), (118, 198, 60), (-210, 265, 64), (190, 265, 56))


# ---------------------------------------------------------------- edifício
def suave(a, b, x):
    u = min(1, max(0, (x - a) / (b - a)))
    return u * u * (3 - 2 * u)


def linhas_caixa(M, mat, x, y, z, a, b, c, r):
    X, Y, Z = (x - a / 2, x + a / 2), (y - b / 2, y + b / 2), (z - c / 2, z + c / 2)
    for i in X:
        for j in Y:
            M.tubo(mat, (i, j, Z[0]), (i, j, Z[1]), r)
    for i in X:
        for k in Z:
            M.tubo(mat, (i, Y[0], k), (i, Y[1], k), r)
    for j in Y:
        for k in Z:
            M.tubo(mat, (X[0], j, k), (X[1], j, k), r)


def edificio(estado):
    """estado: 'digital' (só linhas), 'obra' (estrutura e andaime) ou 'pronto'."""
    H = -.3 if estado == 'digital' else ALTO + 3   # até onde vai a estrutura
    HF = 1e3 if estado == 'pronto' else -1          # até onde vai a fachada
    M, V = Molde(), Molde()
    ac = random.Random(5)
    y0 = -LY / 2
    for c, (x0, nx, np) in enumerate(CORPOS):
        w = nx * VAO
        xc = x0 + w / 2
        topo = min(np, int(max(0, H) // PISO))   # última laje betonada
        for f in range(np + 1):
            z = f * PISO
            aba = 1.0
            if z <= H:
                M.caixa('betao' if z < HF else 'betaonovo', xc, 0, z - .17, w + aba, LY + aba, .34, .03)
            else:
                linhas_caixa(M, 'linha', xc, 0, z - .17, w + aba, LY + aba, .34, .028)
            if f == np:
                break
            for i in range(nx + 1):
                for k in range(5):
                    x, y = x0 + i * VAO, y0 + k * VAO
                    if c and i == 0:
                        continue
                    h = min(PISO, H - z)
                    if h > .1:
                        M.caixa('betao' if z < HF else 'betaonovo', x, y, z + h / 2, .55, .55, h, .03)
                        if h < PISO or f == topo:
                            for dx in (-.18, 0, .18):
                                for dy in (-.18, .18):
                                    M.tubo('ferrugem', (x + dx, y + dy, z + h), (x + dx, y + dy, z + h + 1.1), .018)
                    if h < PISO - .1:
                        borda = i in (0, nx) or k in (0, 4)
                        zz = z + max(0, h)
                        if borda:
                            for dx in (-.27, .27):
                                for dy in (-.27, .27):
                                    M.tubo('linha', (x + dx, y + dy, zz), (x + dx, y + dy, z + PISO), .028)
                        else:
                            M.tubo('linhaf', (x, y, zz), (x, y, z + PISO), .03)
            if z > H:
                for i in range(1, nx):
                    M.tubo('linhaf', (x0 + i * VAO, y0, z), (x0 + i * VAO, -y0, z), .025)
                for k in range(1, 4):
                    M.tubo('linhaf', (x0, y0 + k * VAO, z), (x0 + w, y0 + k * VAO, z), .025)
                # divisão da fachada no modelo
                for q in range(nx * 2):
                    M.tubo('linhaf', (x0 + (q + .5) * VAO / 2, y0 - .3, z), (x0 + (q + .5) * VAO / 2, y0 - .3, z + PISO), .016)
            # núcleo de escadas
            h = min(PISO, H - z)
            if h > .1:
                M.caixa('betao', xc + 2, 3, z + h / 2, 7, 7, h)

            fachada = z + PISO <= HF + .01
            em_obra = not fachada and z + PISO <= H
            if em_obra:
                # escoras, guarda-corpos e luzes de obra
                if f:
                    for i in range(int(w / 1.4)):
                        for k in range(3):
                            M.tubo('andaime', (x0 + .7 + i * 1.4, y0 + .8 + k * 2.9, z), (x0 + .7 + i * 1.4, y0 + .8 + k * 2.9, z + PISO - .34), .03)
                for i in range(nx):
                    if ac.random() < .55:
                        M.caixa('obra', x0 + (i + .5) * VAO, y0 + 4 + ac.random() * 3, z + PISO - .55, .7, .14, .1)
                for i in range(3):
                    M.caixa(ac.choice(['madeira', 'tijolo', 'plastico']), x0 + ac.random() * w, y0 + 1.5 + ac.random() * 2, z + .45, 1.2, .9, .9)
            if z <= H and not fachada:
                for alt in (.55, 1.05):
                    M.tubo('grua', (x0 - .4, y0 - .4, z + alt), (x0 + w + .4, y0 - .4, z + alt), .022)
                    M.tubo('grua', (x0 - .4, y0 - .4, z + alt), (x0 - .4, -y0 + .4, z + alt), .022)
                for q in range(nx * 2 + 1):
                    M.tubo('grua', (x0 + q * VAO / 2, y0 - .4, z), (x0 + q * VAO / 2, y0 - .4, z + 1.1), .022)

            # a semente não depende do quadro: as mesmas salas acendem sempre
            sala = random.Random(100 * c + f)
            if not fachada:
                continue
            M.caixa('teto', xc, 0, z + PISO - .52, w - .4, LY - .4, .05)
            M.caixa('pavimento', xc, 0, z + .03, w - .3, LY - .3, .05)
            fundo = y0 + 5.6
            M.caixa('parede', xc, fundo, z + PISO / 2, w - .5, .12, PISO - .4)

            def modulo(ax, ay, dirx, larg):
                """Vão de vidro com caixilho, a partir de um ponto e ao longo de x ou y."""
                a, b = (larg, .06) if dirx else (.06, larg)
                V.caixa('vidro', ax, ay, z + PISO / 2 - .1, a - .04 if dirx else .02, .02 if dirx else b - .04, PISO - .5)
                e = larg / 2
                p1 = (ax - e, ay) if dirx else (ax, ay - e)
                M.caixa('caixilho', p1[0], p1[1], z + PISO / 2, .055 if dirx else .13, .13 if dirx else .055, PISO)
                M.caixa('caixilho', ax, ay, z + .95, a if dirx else .12, .12 if dirx else b, .06)
                M.caixa('caixilho', ax, ay, z + PISO - .42, a if dirx else .12, .12 if dirx else b, .12)

            i = 0
            while i < nx:
                n = min(sala.choice([1, 1, 2, 2, 3]), nx - i)
                xa, xb = x0 + i * VAO, x0 + (i + n) * VAO
                xm = (xa + xb) / 2
                M.caixa('parede', xb, (y0 + fundo) / 2 + .2, z + PISO / 2, .12, 7, PISO - .4)
                luz = sala.random()
                if luz < (.62 if f else .95):
                    qual = 'lampada' if sala.random() < .78 else 'lampadafria'
                    for q in range(n * 2):
                        for yy in (1.6, 4.4):
                            M.caixa(qual, xa + (q + .5) * VAO / 2, y0 + yy, z + PISO - .58, 1.5, .22, .05)
                for q in range(n * 2):
                    if sala.random() < .8:
                        xd = xa + (q + .5) * VAO / 2
                        M.caixa('movel', xd, y0 + 1.9 + sala.random() * 2, z + .76, 1.6, .8, .05)
                        M.caixa('movel', xd, y0 + 2.3, z + .4, 1.4, .05, .7)
                        M.caixa('preto', xd, y0 + 2, z + 1.05, .6, .05, .38)
                        if sala.random() < .5:
                            M.caixa('movel', xd + .4, fundo - .3, z + 1.1, 1.2, .4, 2)
                    if sala.random() < .3:
                        dh = .6 + sala.random() * 1.8
                        M.caixa('estore', xa + (q + .5) * VAO / 2, y0 + .02, z + PISO - .5 - dh / 2, VAO / 2 - .15, .02, dh)
                i += n
            for q in range(nx * 4):
                modulo(x0 + (q + .5) * VAO / 4, y0 - .22, True, VAO / 4)
            M.caixa('painel', xc, y0 - .4, z + .1, w + 1.1, .5, .62, .04)
            for lado in (-1, 1):
                if (c == 0 and lado == 1 and f < CORPOS[1][2]) or (c == 1 and lado == -1):
                    continue
                xx = x0 - .22 if lado < 0 else x0 + w + .22
                for q in range(16):
                    modulo(xx, y0 + (q + .5) * VAO / 4, False, VAO / 4)
                M.caixa('painel', xx + lado * .18, 0, z + .1, .5, LY + 1.1, .62, .04)
                # salas do lado
                for s in range(4):
                    if sala.random() < .5:
                        M.caixa('lampada', xx - lado * 2.4, y0 + (s + .5) * VAO, z + PISO - .58, .22, 1.8, .05)
                M.caixa('parede', xx - lado * 5, 5, z + PISO / 2, .12, 11, PISO - .4)
        zt = np * PISO
        if estado == 'pronto':
            M.caixa('painel', xc, y0 - .4, zt + .35, w + 1.1, .4, 1.1, .04)
            for lado in (-1, 1):
                M.caixa('painel', x0 - .4 if lado < 0 else x0 + w + .4, 0, zt + .35, .4, LY + 1.1, 1.1, .04)
            M.caixa('painel', xc + 2, 3, zt + 1.7, 9, 8, 3, .05)
            for i in range(4):
                M.caixa('aco', x0 + 4 + i * 3.2, -2, zt + .9, 2.2, 1.8, 1.4, .06)
    # andaime no lado esquerdo e na ponta da frente
    if estado == 'obra':
        ht = ALTO
        n = int(ht // 2)
        for d in (1.3, 2.4):
            for k in range(11):
                y = y0 - .5 + k * 2.35
                M.tubo('andaime', (-LX / 2 - d, y, 0), (-LX / 2 - d, y, n * 2 + 1), .035)
            for j in range(1, n + 1):
                M.tubo('andaime', (-LX / 2 - d, y0 - .5, j * 2), (-LX / 2 - d, -y0 + .5, j * 2), .028)
                M.tubo('andaime', (-LX / 2 - d, y0 - .5, j * 2 + 1), (-LX / 2 - d, -y0 + .5, j * 2 + 1), .02)
        for j in range(1, n + 1):
            M.caixa('prancha', -LX / 2 - 1.85, 0, j * 2 + .04, 1.0, LY + .8, .05)
            k = j % 5 * 2
            M.tubo('andaime', (-LX / 2 - 2.4, y0 - .5 + k * 2.35, j * 2 - 2), (-LX / 2 - 2.4, y0 - .5 + (k + 1) * 2.35, j * 2), .025)
    M.objetos('edificio')
    V.objetos('vidros')


# ---------------------------------------------------------------- máquinas
def roda(M, x, y, r, larg=.5):
    M.tubo('pneu', (x, y - larg / 2, r), (x, y + larg / 2, r), r, n=22)
    s = -1 if y < 0 else 1
    M.tubo('caixacarga', (x, y + s * larg * .3, r), (x, y + s * larg * .53, r), r * .56, r * .5, n=16)
    M.tubo('aco', (x, y + s * larg * .5, r), (x, y + s * larg * .66, r), r * .2, n=10)


def escavadora(M, w):
    for s in (-1, 1):
        y = s * 1.25
        cont = [(math.cos(a) * .46 + (1.75 if math.cos(a) > 0 else -1.75), .48 + math.sin(a) * .46) for a in [math.pi * 2 * i / 28 for i in range(28)]]
        M.perfil('preto', cont, y, .6)
        for i in range(17):
            for z in (.03, .95):
                M.caixa('preto', -1.75 + i * 3.5 / 16, y, z, .13, .66, .06)
        for i in range(6):
            M.tubo('aco', (-1.4 + i * .56, y - .33, .27), (-1.4 + i * .56, y + .33, .27), .16, n=12)
        for x in (-1.75, 1.75):
            M.tubo('aco', (x, y - .34, .48), (x, y + .34, .48), .3, n=16)
    M.caixa('cat', 0, 0, .75, 2.4, 1.9, .5, .08)
    M.tubo('preto', (0, 0, .95), (0, 0, 1.2), .75, n=24)
    U = M.em(rz=-.5 + math.sin(w) * .75)
    U.perfil('cat', [(-2.65, 1.25), (-2.75, 1.6), (-2.6, 2.35), (-2.2, 2.5), (-.4, 2.5), (-.2, 2.05), (1.35, 1.95), (1.45, 1.25)], .0, 2.75)
    U.perfil('preto', [(-2.85, 1.3), (-2.95, 1.6), (-2.8, 2.2), (-2.4, 2.3), (-2.4, 1.3)], 0, 2.55)
    for i in range(6):
        U.caixa('preto', -1.7 + i * .17, -1.385, 1.95, .08, .02, .6)
    U.tubo('preto', (-1.5, .7, 2.5), (-1.5, .7, 3.05), .07, n=10)
    # cabine
    cab = [(-.35, 1.95), (-.35, 3.15), (-.15, 3.3), (.95, 3.3), (1.35, 2.5), (1.35, 1.95)]
    U.perfil('vidrocab', cab, .85, .95)
    for y in (.36, 1.34):
        for a, b in zip(cab, cab[1:] + cab[:1]):
            U.tubo('cat', (a[0], y, a[1]), (b[0], y, b[1]), .06)
        U.tubo('cat', (.45, y, 1.95), (.45, y, 3.3), .05)
    U.caixa('cat', .3, .85, 3.36, 1.5, 1.1, .1, .04)
    U.caixa('preto', .2, .85, 2.3, .5, .5, .7, .1)
    # lança
    e = .1 + math.sin(2 * w) * .15
    B = U.em(1.0, -.25, 1.75, ry=-e)
    B.perfil('cat', [(-.15, -.2), (.4, .5), (2.3, 1.95), (2.9, 2.1), (5.4, 1.05), (5.5, .8), (5.25, .7), (2.8, 1.45), (2.4, 1.3), (.6, -.1), (.1, -.35)], 0, .5)
    for y in (-.36, .36):
        B.tubo('preto', (.35, y, -.55), (1.3, y, .35), .11, n=10)
        B.tubo('aco', (1.3, y, .35), (2.2, y, 1.35), .06, n=10)
    B.tubo('preto', (2.6, 0, 2.3), (3.9, 0, 2.15), .1, n=10)
    B.tubo('aco', (3.9, 0, 2.15), (5.35, 0, 1.75), .055, n=10)
    S = B.em(5.35, 0, .9, ry=.35 + math.sin(2 * w + 1) * .3)
    S.perfil('cat', [(-.1, .85), (.25, .9), (.35, 0), (.2, -2.6), (-.1, -2.65), (-.28, -.1)], 0, .4)
    S.tubo('aco', (.42, 0, .3), (.4, 0, -1.9), .07, n=10)
    K = S.em(.03, 0, -2.6, ry=.5 + math.sin(2 * w + 2) * .4)
    K.perfil('caixacarga', [(.3, .1), (-.3, .12), (-.95, -.3), (-1.1, -.85), (-.8, -1.25), (-.35, -1.3), (-.3, -1.22), (-.72, -1.12), (-.95, -.8), (-.8, -.4), (.1, -.1)], 0, 1.15)
    for y in (-.57, .57):
        K.perfil('caixacarga', [(.3, .1), (-.3, .12), (-.95, -.3), (-1.1, -.85), (-.8, -1.25), (-.35, -1.3), (.15, -.3)], y, .05)
    for i in range(5):
        K.caixa('aco', -.2, -.46 + i * .23, -1.33, .28, .09, .07)
    K.esfera('terra', -.5, 0, -.72, .42, .34)


def cabine_camiao(M, x, mat='cabine'):
    M.perfil(mat, [(x, .75), (x, 3.05), (x + .25, 3.2), (x + 1.55, 3.1), (x + 1.95, 2.05), (x + 2.02, .75)], 0, 2.4)
    M.perfil('vidrocab', [(x + 1.62, 2.98), (x + 1.99, 2.02), (x + 2.0, 2.05), (x + 1.66, 3.0)], 0, 2.15)
    for s in (-1, 1):
        M.perfil('vidrocab', [(x + .55, 2.05), (x + .55, 2.85), (x + 1.45, 2.85), (x + 1.75, 2.05)], s * 1.205, .02)
        M.caixa('preto', x + 1.75, s * 1.42, 2.5, .12, .25, .6, .04)
        M.caixa('farol', x + 2.03, s * .9, 1.1, .05, .36, .2)
        M.caixa('preto', x + .3, s * 1.21, 1.3, .03, .02, 1.6)
    M.caixa('preto', x + 1.98, 0, .78, .25, 2.45, .42, .06)
    M.caixa('preto', x + 2.03, 0, 1.55, .05, 1.5, .5, .02)


def chassis(M, x0, x1, eixos):
    for s in (-1, 1):
        M.caixa('preto', (x0 + x1) / 2, s * .42, .95, x1 - x0, .12, .28)
    for x in eixos:
        for s in (-1, 1):
            roda(M, x, s * 1.02, .52, .42 if x > 1 else .6)
            M.caixa('preto', x, s * 1.05, 1.15, 1.15, .5, .05)
        M.tubo('preto', (x, -.9, .52), (x, .9, .52), .1, n=8)
    M.caixa('preto', (x0 + x1) / 2, 1.05, .85, 1.1, .5, .5, .06)
    M.caixa('aco', (x0 + x1) / 2 + .1, -1.05, .85, 1.2, .5, .5, .1)


def camiao(M):
    chassis(M, -4.2, 3.6, [-3.1, -1.75, 2.75])
    cabine_camiao(M, 1.95)
    M.perfil('caixacarga', [(-4.5, 1.35), (-4.75, 2.75), (1.55, 2.85), (1.6, 1.25)], 0, 2.2)
    for s in (-1, 1):
        M.perfil('caixacarga', [(-4.5, 1.3), (-4.8, 2.95), (1.6, 3.0), (1.65, 1.2)], s * 1.2, .08)
        for i in range(7):
            M.caixa('caixacarga', -4.2 + i * .92, s * 1.27, 2.1, .1, .1, 1.6)
        M.caixa('caixacarga', -1.6, s * 1.27, 2.98, 6.4, .16, .12)
        M.caixa('farolim', -4.25, s * .95, 1.05, .05, .3, .14)
    M.caixa('caixacarga', 1.75, 0, 3.02, .9, 2.4, .08)
    for x, r in ((-3.4, 1.0), (-1.7, 1.15), (0, 1.0)):
        M.esfera('terra', x, 0, 2.75, r * 1.25, r * .62, 14)


def betoneira(M, w):
    chassis(M, -4.4, 3.6, [-3.2, -1.85, 2.75])
    cabine_camiao(M, 1.95)
    T = M.em(-1.5, 0, 2.45, ry=-math.pi / 2 + .24)
    perfil = [(-2.4, .55), (-2.1, .95), (-1.0, 1.2), (.2, 1.22), (1.5, .95), (2.6, .5), (2.75, .55)]
    n = 28
    vs, fs = [], []
    for z, r in perfil:
        for i in range(n):
            a = 2 * math.pi * i / n
            vs.append((math.cos(a) * r, math.sin(a) * r, z))
    for j in range(len(perfil) - 1):
        for i in range(n):
            k = (i + 1) % n
            fs.append((j * n + i, j * n + k, j * n + n + k, j * n + n + i))
    fs += [tuple(range(n - 1, -1, -1)), tuple(range((len(perfil) - 1) * n, len(perfil) * n))]
    T.malha('tambor', vs, fs)
    for s in range(3):   # espiral do tambor
        for i in range(26):
            def pt(u):
                z = -1.9 + u * 3.6
                r = 1.225 - .18 * abs(u - .5) ** 2 * 4
                a = u * 5.2 + s * 2.094 + 3 * w
                return (math.cos(a) * r, math.sin(a) * r, z)
            T.tubo('contentor2', pt(i / 26), pt((i + 1) / 26), .055)
    for s in (-1, 1):
        M.tubo('preto', (-3.9, s * .7, 1.1), (-3.75, s * .45, 3.1), .08)
    M.perfil('aco', [(-4.9, 1.7), (-4.05, 3.1), (-3.85, 3.1), (-4.75, 1.65)], 0, .6)
    M.perfil('cabine', [(-4.4, 3.5), (-3.7, 3.2), (-3.7, 3.75), (-4.4, 4.1)], 0, .9)
    M.tubo('aco', (1.7, .95, 1), (1.7, .95, 3.5), .07, n=10)


def contentores(M):
    for z, mat in ((.15, 'contentor'), (2.85, 'contentor2')):
        M.caixa(mat, 0, 0, z + 1.3, 6.05, 2.4, 2.6)
        for i in range(28):
            for s in (-1, 1):
                if s < 0 and (3 < i < 10 or 13 < i < 24):
                    continue
                M.caixa(mat, -2.9 + i * .215, s * 1.21, z + 1.3, .1, .05, 2.4)
        for x in (-3, 3):
            for y in (-1.2, 1.2):
                M.caixa('preto', x, y, z + 1.3, .16, .16, 2.66)
        for zz in (z, z + 2.6):
            M.caixa('preto', 0, -1.21, zz, 6.1, .08, .16)
        for x in (.35, 1.5):
            M.caixa('caixilho', x, -1.235, z + 1.6, 1.0, .05, 1.0)
            M.caixa('lampada', x, -1.265, z + 1.6, .86, .01, .86)
        M.caixa('caixilho', -1.55, -1.235, z + 1.1, .95, .05, 2.05)
    for i in range(11):
        M.caixa('aco', -4.6 + i * .27, -1.7, .3 + i * .26, .28, .9, .04)
    for y in (-2.15, -1.25):
        M.tubo('aco', (-4.75, y, .1), (-1.9, y, 2.95), .05)
        M.tubo('grua', (-4.75, y, 1.1), (-1.9, y, 3.95), .025)
    M.caixa('aco', -.6, -1.7, 2.92, 2.6, .95, .05)


def pessoa(M, passo=.25, braco=.3):
    for s in (-1, 1):
        M.tubo('ganga', (s * passo, s * .1, .05), (0, s * .09, .88), .075, .095, n=8)
        M.caixa('preto', s * passo + .05, s * .1, .05, .27, .1, .1)
        M.tubo('colete', (0, s * .21, 1.42), (s * braco * .5, s * .27, 1.12), .06, n=8)
        M.tubo('colete', (s * braco * .5, s * .27, 1.12), (s * braco * .4 + .22, s * .24, .95), .05, n=8)
    M.tubo('colete', (0, 0, .85), (.02, 0, 1.48), .165, .2, n=10)
    M.caixa('capacete', .02, 0, 1.12, .35, .37, .05)
    M.esfera('pele', .03, 0, 1.63, .1, .125)
    M.esfera('capacete', .03, 0, 1.7, .135, .11)
    M.caixa('capacete', .1, 0, 1.69, .2, .22, .02)


def drone(M):
    M.caixa('cabine', 0, 0, 0, .7, .45, .22, .06)
    M.esfera('preto', .2, 0, -.2, .13, .13)
    for a, b, cor in ((1, 1, 'laser'), (1, -1, 'laser'), (-1, 1, 'farolim'), (-1, -1, 'farolim')):
        M.tubo('preto', (0, 0, .05), (a * .65, b * .65, .1), .04, n=6)
        M.tubo('vidrocab', (a * .65, b * .65, .17), (a * .65, b * .65, .19), .42, n=14)
        M.esfera(cor, a * .65, b * .65, .02, .1, .08)


def carro(M, mat):
    M.caixa(mat, 0, 0, .62, 4.3, 1.75, .62, .16)
    M.caixa('vidrocab', -.2, 0, 1.12, 2.3, 1.5, .55, .22)
    M.caixa(mat, -.25, 0, 1.4, 1.7, 1.35, .06, .02)
    for a in (-1.35, 1.35):
        for b in (-.8, .8):
            roda(M, a, b, .33, .2)
    for b in (-.6, .6):
        M.caixa('farol', 2.14, b, .68, .06, .34, .16)
        M.caixa('farolim', -2.14, b, .72, .06, .34, .14)


def grua(M, X=None, Y=None, ht=62):
    if X is None:
        X, Y = -LX / 2 + 4, LY / 2 + 5
    e = .95
    n = int(ht / 1.9)
    for j in range(n):
        z, z2 = j * 1.9, (j + 1) * 1.9
        q = [(-e, -e), (e, -e), (e, e), (-e, e)]
        for i in range(4):
            a, b = q[i], q[(i + 1) % 4]
            M.tubo('grua', (X + a[0], Y + a[1], z), (X + a[0], Y + a[1], z2), .085)
            M.tubo('grua', (X + a[0], Y + a[1], z2), (X + b[0], Y + b[1], z2), .05)
            p, r = (a, b) if j % 2 else (b, a)
            M.tubo('grua', (X + p[0], Y + p[1], z), (X + r[0], Y + r[1], z2), .05)
    return X, Y, ht


def lanca_grua(M, w):
    for j in range(-8, 26):
        x, x2 = j * 1.7, (j + 1) * 1.7
        for s in (-.6, .6):
            M.tubo('grua', (x, s, 0), (x2, s, 0), .07)
            M.tubo('grua', (x, s, 0), (x + .85, 0, 1.3), .04)
            M.tubo('grua', (x + .85, 0, 1.3), (x2, s, 0), .04)
        M.tubo('grua', (x - .85, 0, 1.3), (x + .85, 0, 1.3), .07)
        M.tubo('grua', (x, -.6, 0), (x, .6, 0), .04)
    M.caixa('betaonovo', -12.4, 0, -.7, 2.4, 1.2, 2.2, .05)
    M.caixa('cabine', 1.4, -1.2, -.9, 1.5, 1.1, 1.8, .08)
    M.caixa('vidrocab', 2.17, -1.2, -.7, .03, .95, 1.1)
    for s in (-.6, .6):
        M.tubo('grua', (-.6, s, 0), (0, 0, 7), .07)
        M.tubo('grua', (.6, s, 0), (0, 0, 7), .07)
    M.tubo('aco', (0, 0, 7), (30, 0, 1.3), .03)
    M.tubo('aco', (0, 0, 7), (-12, 0, 1.3), .03)
    x = 21 + math.sin(w) * 5
    M.caixa('preto', x, 0, -.2, 1.4, 1.2, .3)
    for s in (-.2, .2):
        M.tubo('preto', (x + s, 0, 0), (x + s, 0, -5), .022)
    M.caixa('grua', x, 0, -5.2, .5, .3, .6, .05)
    for a in (-1.6, 1.6):
        M.tubo('preto', (x, 0, -5.5), (x + a, 0, -7.2), .02)
    M.esfera('farolim', 0, 0, 7.3, .38, .38)
    M.esfera('farolim', 43.5, 0, .5, .3, .3)
    for i in range(6):
        M.tubo('ferrugem', (x - 3, -.3 + i * .12, -7.3), (x + 3, -.3 + i * .12, -7.3), .05)


def arvore(M, sem):
    r = random.Random(sem)
    h = 7.5 + r.random() * 2.5
    M.tubo('tronco', (0, 0, 0), (.1, 0, h * .45), .2, .12, n=8)
    blocos = []
    for i in range(16):
        a, k = r.random() * 6.28, r.random()
        z = h * (.36 + .6 * k)
        d = (1 - abs(k - .4) * 1.1) * h * .27 * (.5 + r.random() * .5)
        c = (math.cos(a) * d, math.sin(a) * d, z)
        M.tubo('tronco', (.05, 0, h * (.25 + .2 * k)), c, .06, .02, n=5)
        blocos.append((c, h * (.10 + .06 * r.random())))
    for c, raio in blocos:
        for i in range(330):
            v = Vector((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, .8))).normalized() * raio * (.55 + .5 * r.random())
            p = Vector(c) + v
            u = Vector((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, 1))).normalized() * .15
            w = u.orthogonal().normalized() * .1
            M.malha('folha' if r.random() < .6 else 'folha2', [p - u, p - w, p + u, p + w], [(0, 1, 2, 3)])


GRUA = 68
FILA_CARROS = ('cabine', 'plasticov', 'azul', 'preto')


def movel(nome, liso=False):
    """Um molde que se desfaz e volta a fazer em cada imagem."""
    m = Molde()
    MOVEIS.append((nome, m, liso))
    return m


def movimento(u):
    """Tudo o que mexe. Um ciclo de u = 0 a 1 acaba como começou."""
    w = 2 * math.pi * u
    MOVEIS.clear()
    escavadora(movel('escavadora', True).em(-10.5, -21, 0, rz=.25, s=1.12), w)
    betoneira(movel('betoneira', True).em(19, -17.5, 0, rz=.06, s=1.08), w)
    camiao(movel('camiao', True).em(4 + math.sin(w) * 9, -29.5, 0, rz=.02, s=1.08))
    lanca_grua(movel('grua').em(-LX / 2 + 4, LY / 2 + 5, GRUA, rz=-.35 + .5 * math.sin(w)), w)
    drone(movel('drone', True).em(52 + 13 * math.cos(w), -14, 37 + 5 * math.sin(2 * w), rz=w + 1.6, s=1.7))
    # trabalhadores: uns andam às voltas, outros ficam no sítio a mexer os braços
    for i, (x, y, raio) in enumerate(((-6, -26, 1.6), (3.5, -21.5, 0), (12.5, -24.5, 2.2), (25, -21, 0), (26.2, -21.4, 0), (-17.5, -21, 1.3), (17, -27, 0), (33, -26, 2))):
        g = (1 if i % 2 else -1) * w + i
        anda = .3 * math.sin((9 if raio else 0) * w + i) or .14
        M = movel(f'pessoa{i}', True)
        dir_ = g + (math.pi / 2 if i % 2 else -math.pi / 2)
        pessoa(M.em(x + math.cos(g) * raio, y + math.sin(g) * raio, 0, rz=dir_ if raio else i * 1.3 + .25 * math.sin(w + i)), anda, .3 + .5 * math.sin((9 if raio else 4) * w + i))
    # as gruas da cidade, cada uma a rodar para seu lado
    for i, (ox, oy, ht) in enumerate(OBRAS):
        lanca_grua(movel(f'grua{i}').em(ox, oy, ht, rz=i * 2.1 + (1 if i % 2 else -1) * (.7 + .15 * (i % 3)) * math.sin(w + i)), w + i)
    # cada carro acaba no lugar do que ia dois à frente, que é da mesma cor
    for i in range(16):
        v = 1 if i % 2 else -1
        x = v * ((i // 2 * 65 + u * 130) % 520 - 260) + 40
        carro(movel('carros').em(x, 64 - v * 3.4, .02, rz=0 if v > 0 else math.pi), FILA_CARROS[(i // 2) % 2 + (i % 2) * 2])
    for i in range(4):
        y = (i * 37.5 + u * 75) % 150 - 95
        carro(movel('carros-rua').em(-66.5, y, .02, rz=math.pi / 2), FILA_CARROS[i % 2 * 2])


def estaleiro():
    M = Molde()
    contentores(M.em(-26.5, -17, 0, rz=.42))
    grua(M, ht=GRUA)
    r = random.Random(3)
    # montes de terra
    for x, y, a, h in ((-4.5, -20, 3.6, 1.9), (-1.8, -21.5, 2.6, 1.3), (34, -19, 4, 2.0)):
        n, vs, fs = 22, [], []
        for j in range(8):
            for i in range(n):
                g = 2 * math.pi * i / n
                k = 1 - j / 7
                rr = a * k * (1 + .16 * math.sin(i * 1.7 + x) + .08 * r.random())
                vs.append((x + math.cos(g) * rr, y + math.sin(g) * rr * .8, h * (1 - k ** 1.35) + (.12 * r.random() if j else -.1)))
        for j in range(7):
            for i in range(n):
                k = (i + 1) % n
                fs.append((j * n + i, j * n + k, j * n + n + k, j * n + n + i))
        M.malha('terra', vs, fs)
    # materiais em palete, varões e tubos
    for x, y, mat, h in ((5, -16, 'tijolo', 1.2), (6.6, -16.1, 'tijolo', 1.2), (8.2, -15.9, 'tijolo', .7), (10.4, -16, 'plastico', 1.0), (28, -16, 'madeira', .8)):
        M.caixa('madeira', x, y, .08, 1.3, 1.1, .14)
        M.caixa(mat, x, y, .16 + h / 2, 1.2, 1.0, h, .02)
    for i in range(16):
        M.tubo('ferrugem', (0 + r.random() * .3, -17.5 + (i % 8) * .13, .15 + i // 8 * .1), (7.5, -18.2 + (i % 8) * .13, .15 + i // 8 * .1), .035)
    for i in range(5):
        M.tubo('betaonovo', (11.5, -21 + i * .85, .42), (14.5, -21 + i * .85, .42), .4, n=18)
    # vedação e barreiras à frente
    for i in range(20):
        x = -27 + i * 3.5
        if 6 < i < 9:
            continue
        for z in (.1, 2.0):
            M.tubo('andaime', (x, -36, z), (x + 3.4, -36, z), .025)
        for j in range(18):
            M.tubo('andaime', (x + j * .2, -36, .1), (x + j * .2, -36, 2), .006)
        for j in range(5):
            M.tubo('andaime', (x, -36, .4 + j * .36), (x + 3.4, -36, .4 + j * .36), .006)
        M.tubo('andaime', (x, -36, 0), (x, -36, 2.1), .035)
        M.caixa('betaonovo', x, -36, .08, .7, .25, .16)
    for i in range(9):
        M.caixa('plastico' if i % 2 else 'plasticov', -26 + i * 2.05, -33.8, .4, 1.9, .42, .8, .12)
    # torres de luz
    for x, y in ((-19, -24), (30, -23)):
        M.caixa('cat', x, y, .7, 2.0, 1.2, .9, .08)
        roda(M.em(x, y, 0), -.2, -.7, .33, .2)
        M.tubo('aco', (x, y, 1), (x, y, 8.5), .07, .05, n=8)
        for dx in (-.55, .55):
            for dz in (0, .5):
                M.caixa('preto', x + dx, y - .02, 8.4 + dz, .75, .2, .42, .04)
                M.caixa('foco', x + dx, y - .13, 8.4 + dz, .62, .02, .3)
    M.objetos('estaleiro', liso=True)
    for x, y in ((-19, -24), (30, -23)):
        luz = bpy.data.lights.new('holofote', 'SPOT')
        luz.energy, luz.color = 26000, (1, .84, .62)
        luz.spot_size, luz.spot_blend, luz.shadow_soft_size = math.radians(125), .7, .35
        ob = bpy.data.objects.new('holofote', luz)
        ob.location = (x, y - .4, 9)
        ob.rotation_euler = (Vector((4, -21, 0)) - ob.location).to_track_quat('-Z', 'Y').to_euler()
        COL.objects.link(ob)


def jardim():
    M = Molde()
    for i, (x, y) in enumerate([(-24, -17), (-15, -21), (-5.5, -20), (4, -22), (14, -20), (24, -22.5), (35, -19), (-27, -5), (45, -8), (45, -20)]):
        arvore(M.em(x, y, .1, rz=i, s=.85 + .07 * (i % 4)), i + 1)
        M.caixa('betao', x, y, .12, 3, 3, .3, .05)
        M.caixa('relva', x, y, .2, 2.7, 2.7, .3, .1)
    M.caixa('relva', 5, -32, .05, 74, 6, .22, .06)
    for i in range(8):
        x = -20 + i * 8
        M.tubo('caixilho', (x, -27.5, 0), (x, -27.5, 3.6), .05, n=8)
        M.caixa('foco', x, -27.5, 3.7, .3, .3, .1)
    for i in range(5):
        M.caixa('madeira', -9 + i * 11, -25.6, .45, 2.4, .5, .08)
        M.caixa('betao', -9 + i * 11, -25.6, .2, 2, .35, .4)
    for x, y, g in ((-2, -25, .4), (-1.2, -24.6, .6), (9, -26, 3), (18, -24, .1), (29, -26, 2.8)):
        P = Molde()
        pessoa(P.em(x, y, 0, rz=g), .2)
        for k, v in P.d.items():
            M.d.setdefault({'colete': 'ganga', 'capacete': 'movel'}.get(k, k), ([], []))
            V, F = M.d[{'colete': 'ganga', 'capacete': 'movel'}.get(k, k)]
            b = len(V)
            V.extend(v[0])
            F.extend(tuple(b + i for i in f) for f in v[1])
    M.objetos('jardim', liso=True)
    for i in range(8):
        luz = bpy.data.lights.new('candeeiro', 'POINT')
        luz.energy, luz.color, luz.shadow_soft_size = 1500, (1, .76, .5), .2
        ob = bpy.data.objects.new('candeeiro', luz)
        ob.location = (-20 + i * 8, -27.5, 3.4)
        COL.objects.link(ob)
    for i in range(7):   # luz rasante na fachada
        luz = bpy.data.lights.new('rasante', 'SPOT')
        luz.energy, luz.color, luz.spot_size, luz.spot_blend, luz.shadow_soft_size = 5200, (1, .8, .58), math.radians(70), 1, .3
        ob = bpy.data.objects.new('rasante', luz)
        ob.location = (-15 + i * 8.5, -19, .5)
        ob.rotation_euler = (Vector((-15 + i * 8.5, -11.5, 14)) - ob.location).to_track_quat('-Z', 'Y').to_euler()
        COL.objects.link(ob)


_COPAS = []


def parque(pontos=None):
    """Alameda e arvoredo à volta do terreno, com candeeiros, sem prédios."""
    if not _COPAS:
        for sem in range(5):
            M = Molde()
            arvore(M, 20 + sem)
            _COPAS.append([(mat, me_de(mat, V, F)) for mat, (V, F) in M.d.items()])
    r = random.Random(4)
    mata = pontos is None
    pontos = pontos or []
    for y0, y1, n in ((48, 75, 75), (75, 130, 110), (130, 240, 170)) if mata else ():
        for _ in range(n):
            y = r.uniform(y0, y1)
            pontos.append((r.uniform(-130 - y * 1.1, 150 + y), y))
    for _ in range(90 if mata else 0):
        pontos.append((r.uniform(-190, -62), r.uniform(-20, 50)))
    if mata:
        pontos += [(-58, y) for y in range(-60, 50, 11)]
    for x, y in pontos:
        rz, e = r.random() * 6.28, r.uniform(1.0, 1.55)
        for mat, me in r.choice(_COPAS):
            ob = bpy.data.objects.new('arvoredo', me)
            ob.location, ob.rotation_euler, ob.scale = (x, y, 0), (0, 0, rz), (e, e, e)
            COL.objects.link(ob)


def cidade():
    """Ruas e quarteirões à volta, mais baixos do que o edifício, com outras obras e gruas a rodar."""
    r = random.Random(12)
    M = Molde()
    obras = OBRAS
    for fila, y in enumerate((92, 140, 195, 260, 340, 440, 560)):
        x = -330 - y * .9
        while x < 620 + y * 1.3:
            larg, prof = r.uniform(16, 34), r.uniform(15, 24)
            pisos = r.choice((4, 5, 6, 7, 8))
            h = pisos * 3.1 + .8 + (fila > 1 and r.random() < .16) * r.uniform(8, 16) + fila * 1.2
            cx, yy = x + larg / 2, y + r.uniform(-3, 3)
            livre = all(abs(cx - ox) > larg / 2 + 13 or abs(yy - oy) > 25 for ox, oy, _ in obras)
            if r.random() > .07 and livre:
                k = r.randrange(4)
                M.caixa(f'vizinho{k}', cx, yy, h / 2, larg, prof, h)
                M.caixa('betao', cx, yy, h + .25, larg + .5, prof + .5, .5)
                M.caixa('betao', x + larg * r.uniform(.3, .7), yy, h + 1.6, 4.5, 4, 2.6)
                if fila < 2:
                    f = yy - prof / 2
                    M.caixa('betao', cx, f - .5, 3.5, larg, 1.0, .25)
                    for q in range(int(larg / 3.6)):   # lojas no rés do chão
                        sorte = r.random()
                        M.caixa('caixilho', x + 2.2 + q * 3.6, f - .05, 1.65, 3, .1, 2.6)
                        if sorte < .5:
                            M.caixa('montra' if sorte < .32 else 'montra2', x + 2.2 + q * 3.6, f - .1, 1.6, 2.7, .06, 2.1)
                    if k != 3:   # varandas
                        for col in range(1, int(larg / 5.2)):
                            for p in range(1, pisos):
                                bx, bz = x + col * 5.2, p * 3.1 + .75
                                M.caixa('betao', bx, f - .55, bz, 3, 1.1, .16)
                                M.caixa('caixilho', bx, f - 1.08, bz + .95, 3, .04, .05)
                                for q in range(9):
                                    M.caixa('caixilho', bx - 1.45 + q * .36, f - 1.08, bz + .5, .03, .03, .9)
            x += larg + r.choice((1.5, 1.5, 1.5, 12))
    # as outras obras: estrutura à vista e grua, cada uma a rodar para seu lado
    for i, (ox, oy, ht) in enumerate(obras):
        pisos = 4 + i % 4
        for p in range(pisos + 1):
            M.caixa('betaonovo', ox + 13, oy, p * 3.3 + .15, 20, 15, .3)
            if p < pisos:
                for a in range(5):
                    for b in (-6.8, 0, 6.8):
                        M.caixa('betaonovo', ox + 3.6 + a * 4.7, oy + b, p * 3.3 + 1.8, .4, .4, 3.1)
                M.caixa('foco', ox + 6 + (p * 5) % 13, oy - 5, p * 3.3 + 3.05, 1.1, .16, .08)
        grua(M, ox, oy, ht)
    # rua em frente aos prédios e rua do lado esquerdo
    M.caixa('passeio', 0, 54, .08, 1500, 4, .16)
    M.caixa('passeio', 0, 75, .08, 1500, 6, .16)
    M.caixa('passeio', -60, 0, .08, 3, 104, .16)
    M.caixa('passeio', -80, 0, .08, 3, 104, .16)
    M.caixa('relva', -190, 0, .06, 217, 104, .2)
    for i in range(70):
        M.caixa('capacete', -280 + i * 8, 64, .02, 3, .16, .02)
    for i in range(13):
        M.caixa('capacete', -70, -50 + i * 8, .02, .16, 3, .02)
    postes = [(-230 + i * 20, 55.2) for i in range(26)] + [(-60.6, -44 + i * 20) for i in range(5)]
    for x, y in postes:
        M.tubo('caixilho', (x, y, 0), (x, y, 7), .07, n=6)
        M.caixa('foco', x, y, 7, .5, .9, .14)
    M.objetos('cidade')
    for x, y in postes:
        if -150 < x < 130:
            luz = bpy.data.lights.new('rua', 'POINT')
            luz.energy, luz.color, luz.shadow_soft_size = 1500, (1, .72, .42), .25
            ob = bpy.data.objects.new('rua', luz)
            ob.location = (x, y, 6.6)
            COL.objects.link(ob)
    r = random.Random(4)
    parque([(-230 + i * 11 + 5, 75) for i in range(46)] + [(r.uniform(-290, -84), r.uniform(-8, 50)) for _ in range(70)])


def me_de(mat, V, F):
    me = bpy.data.meshes.new('copa')
    me.from_pydata(V, [], F)
    me.materials.append(MAT[mat])
    me.use_fake_user = True
    return me


def fundo(pronto):
    me = bpy.data.meshes.new('chao')
    me.from_pydata([(-900, -200, 0), (900, -200, 0), (900, 900, 0), (-900, 900, 0)], [], [(0, 1, 2, 3)])
    me.materials.append(CHAO_FIM if pronto else CHAO_OBRA)
    COL.objects.link(bpy.data.objects.new('chao', me))
    if FUNDO == 'parque':
        parque()
    elif FUNDO == 'cidade':
        cidade()


# ---------------------------------------------------------------- luz e câmara
def preparar():
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    c = s.cycles
    c.samples = AMOSTRAS
    c.seed = 7   # sempre igual, para as zonas paradas não tremerem
    s.render.use_persistent_data = True
    c.use_adaptive_sampling = True
    c.adaptive_threshold = .03
    c.use_denoising = True
    c.filter_width = 1.1
    c.denoiser = 'OPENIMAGEDENOISE'
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.transparent_max_bounces = 5, 3, 3, 12
    c.sample_clamp_indirect = 4
    c.caustics_reflective = c.caustics_refractive = False
    s.render.resolution_x, s.render.resolution_y = LARG, 2 * round(LARG / ASPETO / 2)
    s.render.image_settings.file_format = 'PNG'
    s.view_settings.view_transform = 'AgX'
    s.view_settings.look = 'AgX - Medium High Contrast'
    s.view_settings.exposure = .35
    w = bpy.data.worlds.new('ceu')
    s.world = w
    w.use_nodes = True
    nt = w.node_tree
    tc = nt.nodes.new('ShaderNodeTexCoord')
    sp = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(tc.outputs['Generated'], sp.inputs[0])
    r = nt.nodes.new('ShaderNodeValToRGB')
    pontos = [(0, NEVOA), (.49, NEVOA), (.51, NEVOA), (.57, (.035, .080, .155)), (.68, (.012, .034, .09)), (1, (.004, .010, .032))]
    while len(r.color_ramp.elements) < len(pontos):
        r.color_ramp.elements.new(.5)
    for e, (p, cor) in zip(r.color_ramp.elements, pontos):
        e.position, e.color = p, (*cor, 1)
    m = nt.nodes.new('ShaderNodeMapRange')
    m.inputs['From Min'].default_value = -1
    nt.links.new(sp.outputs['Z'], m.inputs['Value'])
    # o céu é mais fraco na imagem; a névoa do chão acompanha-o
    nt.links.new(m.outputs[0], r.inputs[0])
    # clarão do poente, atrás e à direita, e céu claro atrás da câmara para dar forma às fachadas
    g = nt.nodes.new('ShaderNodeVectorMath')
    g.operation = 'DOT_PRODUCT'
    nt.links.new(tc.outputs['Generated'], g.inputs[0])
    g.inputs[1].default_value = Vector((.62, .78, .06) if FUNDO == 'digital' else (.93, .36, .03)).normalized()
    gm = nt.nodes.new('ShaderNodeMapRange')
    gm.interpolation_type = 'SMOOTHERSTEP'
    gm.inputs['From Min'].default_value, gm.inputs['From Max'].default_value = .60, 1.05
    nt.links.new(g.outputs['Value'], gm.inputs['Value'])
    so = nt.nodes.new('ShaderNodeMix')
    so.data_type, so.blend_type = 'RGBA', 'ADD'
    cores = [i for i in so.inputs if i.type == 'RGBA']
    baixo = nt.nodes.new('ShaderNodeMapRange')   # o clarão fica junto ao horizonte
    baixo.interpolation_type = 'SMOOTHERSTEP'
    baixo.inputs['From Min'].default_value, baixo.inputs['From Max'].default_value = .30, -.02
    nt.links.new(sp.outputs['Z'], baixo.inputs['Value'])
    vezes = nt.nodes.new('ShaderNodeMath')
    vezes.operation = 'MULTIPLY'
    nt.links.new(gm.outputs[0], vezes.inputs[0])
    nt.links.new(baixo.outputs[0], vezes.inputs[1])
    nt.links.new(vezes.outputs[0], so.inputs[0])
    nt.links.new(r.outputs[0], cores[0])
    cores[1].default_value = (.012, .085, .20, 1) if FUNDO == 'digital' else (.55, .20, .07, 1)
    # nuvens baixas, em faixas, acesas pelo poente
    mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (1.6, 1.6, 11)
    nt.links.new(tc.outputs['Generated'], mp.inputs['Vector'])
    nv = nt.nodes.new('ShaderNodeTexNoise')
    nv.inputs['Scale'].default_value, nv.inputs['Detail'].default_value, nv.inputs['Distortion'].default_value = 2.1, 9, .5
    nt.links.new(mp.outputs[0], nv.inputs['Vector'])
    nm = nt.nodes.new('ShaderNodeMapRange')
    nm.interpolation_type = 'SMOOTHSTEP'
    nm.inputs['From Min'].default_value, nm.inputs['From Max'].default_value = .47, .72
    nt.links.new(nv.outputs['Fac'], nm.inputs['Value'])
    alt = nt.nodes.new('ShaderNodeMapRange')
    alt.interpolation_type = 'SMOOTHERSTEP'
    alt.inputs['From Min'].default_value, alt.inputs['From Max'].default_value = .42, .02
    nt.links.new(sp.outputs['Z'], alt.inputs['Value'])
    nf = nt.nodes.new('ShaderNodeMath')
    nf.operation = 'MULTIPLY'
    nt.links.new(nm.outputs[0], nf.inputs[0])
    nt.links.new(alt.outputs[0], nf.inputs[1])
    tom = nt.nodes.new('ShaderNodeMix')
    tom.data_type = 'RGBA'
    ct = [i for i in tom.inputs if i.type == 'RGBA']
    ct[0].default_value, ct[1].default_value = (.045, .062, .095, 1), (.62, .24, .11, 1)
    nt.links.new(gm.outputs[0], tom.inputs[0])
    ju = nt.nodes.new('ShaderNodeMix')
    ju.data_type, ju.blend_type = 'RGBA', 'ADD'
    cj = [i for i in ju.inputs if i.type == 'RGBA']
    if FUNDO != 'digital':
        nt.links.new(nf.outputs[0], ju.inputs[0])
    else:
        ju.inputs[0].default_value = 0
    nt.links.new([o for o in so.outputs if o.type == 'RGBA'][0], cj[0])
    nt.links.new([o for o in tom.outputs if o.type == 'RGBA'][0], cj[1])
    nt.links.new([o for o in ju.outputs if o.type == 'RGBA'][0], nt.nodes['Background'].inputs[0])
    nt.nodes['Background'].inputs[1].default_value = .42
    cam = bpy.data.cameras.new('camara')
    cam.sensor_fit = 'VERTICAL'
    cam.angle_y = math.radians(42.7)
    cam.clip_end = 9000
    ob = bpy.data.objects.new('camara', cam)
    s.collection.objects.link(ob)
    s.camera = ob
    for nome, cor, energia, de, tam in (('ceu-frente', (.62, .78, 1), 105000, (-110, -120, 95), 90), ('poente', (1, .58, .3), 52000, (120, 10, 26), 26)):
        l = bpy.data.lights.new(nome, 'AREA')
        l.energy, l.color, l.size = energia, cor, tam
        o = bpy.data.objects.new(nome, l)
        o.location = de
        o.rotation_euler = (Vector((0, 0, 22)) - o.location).to_track_quat('-Z', 'Y').to_euler()
        o.visible_glossy = False
        s.collection.objects.link(o)
    return ob


def coleccao(nome):
    global COL
    COL = bpy.data.collections.new(nome)
    bpy.context.scene.collection.children.link(COL)
    return COL


def esvaziar(col):
    for o in list(col.objects):
        d = o.data
        bpy.data.objects.remove(o)
        if d.users == 0:
            bpy.data.meshes.remove(d)


def gravar(nome):
    bpy.context.scene.render.filepath = os.path.join(PASTA, nome + '.png')
    bpy.ops.render.render(write_still=True)


def cena_parada(estado):
    coleccao(estado)
    edificio(estado)
    fundo(estado == 'pronto')
    if estado == 'obra':
        estaleiro()
    elif estado == 'digital':   # a grua já lá está, por trás do modelo
        M = Molde()
        grua(M, ht=GRUA)
        M.objetos('mastro')
    elif estado == 'pronto':
        jardim()


def zonas(col, cam):
    """Retângulos da imagem onde há peças em movimento, em píxeis."""
    s = bpy.context.scene
    bpy.context.view_layer.update()
    L, A = s.render.resolution_x, s.render.resolution_y
    caixas = {}
    for o in col.objects:
        c = caixas.setdefault(o['grupo'], [9e9, 9e9, -9e9, -9e9])
        for v in list(o.data.vertices)[::3]:
            p = world_to_camera_view(s, cam, v.co)
            if p.z > 0:
                c[0], c[1], c[2], c[3] = min(c[0], p.x * L), min(c[1], p.y * A), max(c[2], p.x * L), max(c[3], p.y * A)
    sai = []
    for g, (a, b, c, d) in caixas.items():
        m = 45 if g in ('escavadora', 'camiao', 'betoneira') else 14
        q = [max(0, int(a - m)), max(0, int(b - m)), min(L, int(c + m)), min(A, int(d + m))]
        if q[2] - q[0] > 4 and q[3] - q[1] > 4:
            sai.append(q)
    area = lambda q: (q[2] - q[0]) * (q[3] - q[1])
    junto = True
    while junto:
        junto = False
        for i in range(len(sai)):
            for j in range(i):
                p, q = sai[i], sai[j]
                u = [min(p[0], q[0]), min(p[1], q[1]), max(p[2], q[2]), max(p[3], q[3])]
                if area(u) < (area(p) + area(q)) * 1.15 + 6000:
                    sai[j] = u
                    del sai[i]
                    junto = True
                    break
            if junto:
                break
    return sai


def camara_fixa(cam):
    """Câmara nivelada, como numa fotografia de arquitetura."""
    a, d = math.radians(36), 120
    alvo = Vector((7, 0, 0))
    cam.location = (alvo.x - math.sin(a) * d, alvo.y - math.cos(a) * d, 19)
    cam.rotation_euler = (math.pi / 2, 0, -a)
    cam.data.shift_x, cam.data.shift_y = -.53, .165


def main():
    s = bpy.context.scene
    cam = preparar()
    camara_fixa(cam)
    modo = sys.argv[5]
    if modo in ('digital', 'pronto', 'obra'):
        cena_parada(modo)
        gravar(modo)
        return
    cena_parada('obra')
    mexe = coleccao('mexe')
    L, A = s.render.resolution_x, s.render.resolution_y
    for i in [int(x) for x in sys.argv[6:]] or range(N):
        esvaziar(mexe)
        movimento(i / N)
        for nome, m, liso in MOVEIS:
            antes = set(mexe.objects)
            m.objetos(nome, liso)
            for o in set(mexe.objects) - antes:
                o['grupo'] = nome
        s.render.use_border = s.render.use_crop_to_border = True
        info = []
        for k, (a, b, c, d) in enumerate(zonas(mexe, cam)):
            s.render.border_min_x, s.render.border_max_x = a / L, c / L
            s.render.border_min_y, s.render.border_max_y = b / A, d / A
            gravar(f'{i:03d}_{k}')
            info.append([a, A - d, c, A - b])
        with open(os.path.join(PASTA, f'{i:03d}.json'), 'w') as f:
            json.dump(info, f)


main()
