"""Transforma a cena de cena.py no ficheiro leve que o topo do site usa.

Uso: python exportar.py ../../assets/3d/obra.bin.gz 24
(24 = qualidade das sombras de contacto, calculadas aqui e guardadas no modelo)"""
import gzip, os, sys, struct, json, time
import numpy as np
s = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cena.py'), encoding='utf8').read(); s = s[:s.rindex("main()\n")]
s = s.replace("""                                for q in range(9):
                                    M.caixa('caixilho', bx - 1.45 + q * .36, f - 1.08, bz + .5, .03, .03, .9)
""", """                                M.caixa('vidrocab', bx, f - 1.08, bz + .5, 2.9, .03, .8)
""")
assert "vidrocab', bx" in s
SAIDA, AMO = sys.argv[1], int(sys.argv[2])
sys.argv = ['x', '.', '96', '960', '8', 'x']
exec(compile(s, 'obra', 'exec'))
import bmesh
sc = bpy.context.scene
sc.render.engine = 'CYCLES'; sc.cycles.samples = AMO; sc.cycles.use_denoising = False
sc.world = bpy.data.worlds.new('w'); sc.world.light_settings.distance = 9
partes, blobs, off = [], [], 0
DIV = {'betao': 2.4, 'betaonovo': 2.4, 'parede': 2.6, 'pavimento': 2.4, 'teto': 2.4, 'painel': 4}

def malha(nome, mat, me, liso, ao=None, mundo=None):
    global off
    me.calc_loop_triangles()
    nl = len(me.loops)
    vi = np.empty(nl, np.int32); me.loops.foreach_get('vertex_index', vi)
    co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    no = np.empty(nl * 3, np.float32); me.corner_normals.foreach_get('vector', no); no = no.reshape(-1, 3)
    tr = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('loops', tr)
    a = np.full(nl, 255, np.uint8) if ao is None else ao
    q = np.concatenate([np.round(no * 127).astype(np.int32), a[:, None].astype(np.int32), vi[:, None]], 1)
    _, idx, inv = np.unique(q, axis=0, return_index=True, return_inverse=True)
    inv = inv.reshape(-1)
    P = co[vi[idx]]; lo, hi = P.min(0), P.max(0); d = np.maximum(hi - lo, 1e-6)
    pos = np.round((P - lo) / d * 65535).astype(np.uint16)
    pos4 = np.zeros((len(pos), 4), np.uint16); pos4[:, :3] = pos
    na = np.concatenate([q[idx, :3].astype(np.int8).view(np.uint8), q[idx, 3:4].astype(np.uint8)], 1)
    ind = inv[tr].astype(np.uint32 if len(pos) > 65535 else np.uint16)
    reg = dict(mat=mat, n=len(pos), t=len(ind), lo=lo.round(4).tolist(), d=d.round(4).tolist(), i32=ind.dtype == np.uint32, off=off)
    # cada componente em separado, como diferença para o anterior: assim o gzip comprime muito mais
    def fatias(v, bits):
        v = v.astype(np.int64); dif = np.diff(v, prepend=0) % (1 << bits)
        return b''.join(((dif >> k) & 255).astype(np.uint8).tobytes() for k in range(0, bits, 8))
    b = b''.join(fatias(pos[:, k], 16) for k in range(3)) + b''.join(fatias(na[:, k], 8) for k in range(4))
    b += fatias(ind, 32 if ind.dtype == np.uint32 else 16)
    blobs.append(b); off += len(b)
    return reg

def do_molde(d, nome, liso):
    """Cria objetos na COL a partir de um dicionário de peças."""
    M = Molde(); M.d = d; M.objetos(nome, liso)

def subdivide(me, tam):
    bm = bmesh.new(); bm.from_mesh(me)
    for _ in range(5):
        e = [x for x in bm.edges if x.calc_length() > tam]
        if not e: break
        bmesh.ops.subdivide_edges(bm, edges=e, cuts=1, use_grid_fill=True)
    bm.to_mesh(me); bm.free()

def assar(col, esconder=()):
    r = {}
    for o in list(col.objects):
        if o.type != 'MESH': continue
        me = o.data; mat = me.materials[0].name
        if mat in DIV and col.name != 'cidade': subdivide(me, DIV[mat])
        if mat in ('vidro', 'lampada', 'lampadafria', 'obra', 'foco', 'vidrocab', 'montra', 'montra2', 'laser'):
            o.visible_diffuse = o.visible_shadow = False; continue
        at = me.color_attributes.new('ao', 'BYTE_COLOR', 'CORNER'); me.color_attributes.active_color = at
        for x in bpy.context.selected_objects: x.select_set(False)
        o.select_set(True); bpy.context.view_layer.objects.active = o
        bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
        c = np.empty(len(me.loops) * 4, np.float32); at.data.foreach_get('color_srgb', c)
        r[o.name] = np.clip(c.reshape(-1, 4)[:, 0] * 255, 0, 255).astype(np.uint8)
    return r


# ---------------------------------------------------------------- escavação e máquinas a mais
POCO = (-57, -27, -8, 24, -4.6)   # x0, x1, y0, y1, fundo
def escavacao():
    M = Molde()
    x0, x1, y0, y1, zf = POCO
    r = random.Random(5)
    # fundo irregular, em grelha
    nx, ny = 24, 24
    def z(x, y):
        ramp = max(0, (x0 + 13 - x) / 13) * -zf if y < y0 + 9 else 0   # rampa de acesso
        return zf + ramp + .16 * math.sin(x * 1.3 + y) + .12 * math.sin(y * 1.9) + .12 * r.random()
    vs = [(x0 + (x1 - x0) * i / nx, y0 + (y1 - y0) * j / ny, z(x0 + (x1 - x0) * i / nx, y0 + (y1 - y0) * j / ny)) for j in range(ny + 1) for i in range(nx + 1)]
    M.malha('terra', vs, [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(ny) for i in range(nx)])
    # parede da frente e do lado direito em terra
    M.caixa('terra', (x0 + x1) / 2, y0 - .4, zf / 2 - .05, x1 - x0 + 1.6, .8, -zf + .1)
    M.caixa('terra', x0 - .4, (y0 + 9 + y1) / 2, zf / 2 - .05, .8, y1 - y0 - 9, -zf + .1)
    # estacas-prancha à direita e atrás, com viga de travamento
    def prancha(p, q, n):
        for i in range(n):
            a = [p[k] + (q[k] - p[k]) * i / n for k in (0, 1)]; b = [p[k] + (q[k] - p[k]) * (i + 1) / n for k in (0, 1)]
            c = .22 if i % 2 else -.22
            dx, dy = (0, c) if p[1] == q[1] else (c, 0)
            m = ((a[0] + b[0]) / 2 + dx, (a[1] + b[1]) / 2 + dy)
            comp = abs(b[0] - a[0]) + abs(b[1] - a[1])
            M.caixa('ferrugem', m[0], m[1], (zf + .5) / 2, comp if dy else .12, .12 if dy else comp, .5 - zf + .1)
            M.caixa('ferrugem', b[0], b[1], (zf + .5) / 2, .12 if dy else .5, .5 if dy else .12, .5 - zf + .1)
    prancha((x0, y1), (x1, y1), 44); prancha((x1, y0), (x1, y1), 46)
    M.caixa('aco', (x0 + x1) / 2, y1 - .5, -1.2, x1 - x0, .4, .45); M.caixa('aco', x1 - .5, (y0 + y1) / 2, -1.2, .4, y1 - y0, .45)
    for i in range(3):
        M.tubo('aco', (x1 - 7 - i * 7, y1 - .6, -1.2), (x1 - .6, y1 - 7 - i * 7, -1.2), .25, n=12)
    # sapatas com armaduras de espera
    for i in range(3):
        for j in range(2):
            x, y = x0 + 5 + i * 5.2, y0 + 15 + j * 6.5
            M.caixa('betaonovo', x, y, zf + .55, 2.4, 2.4, .9, .03)
            for a in (-.45, -.15, .15, .45):
                for b in (-.45, .45):
                    M.tubo('ferrugem', (x + a, y + b, zf + 1), (x + a, y + b, zf + 3), .03)
            for k in range(4):
                for b in (-.46, .46):
                    M.tubo('ferrugem', (x - .47, y + b, zf + 1.3 + k * .42), (x + .47, y + b, zf + 1.3 + k * .42), .018)
    # guarda-corpos à volta
    for (ax, ay), (bx, by), n in (((x0 + 14, y0 - 1.8), (x1 + 1.4, y0 - 1.8), 10), ((x1 + 1.4, y0 - 1.8), (x1 + 1.4, y1 - 4), 14)):
        for i in range(n + 1):
            x, y = ax + (bx - ax) * i / n, ay + (by - ay) * i / n
            M.tubo('plasticov', (x, y, 0), (x, y, 1.1), .035)
        for zz in (.55, 1.1):
            M.tubo('plasticov', (ax, ay, zz), (bx, by, zz), .03)
    # terras já escavadas
    for x, y, a, h in ((-55, 31, 4.8, 3), (-51.5, 37, 4, 2.2)):
        n, vs, fs = 26, [], []
        for j in range(9):
            for i in range(n):
                g, k = 2 * math.pi * i / n, 1 - j / 8
                rr = a * k * (1 + .13 * math.sin(i * 1.9 + x) + .07 * r.random())
                vs.append((x + math.cos(g) * rr, y + math.sin(g) * rr, h * (1 - k ** 1.35) + (.12 * r.random() if j else -.1)))
        for j in range(8):
            for i in range(n):
                k = (i + 1) % n
                fs.append((j * n + i, j * n + k, j * n + n + k, j * n + n + i))
        M.malha('terra', vs, fs)
    # mastro do elevador de obra, na frente da torre
    X, Y, topo = 10, -14.4, ALTO + 3
    for sx in (-.35, .35):
        for sy in (-.35, .35):
            M.tubo('aco', (X + sx, Y + sy, 0), (X + sx, Y + sy, topo), .05)
    for i in range(int(topo / 1.5)):
        zz = i * 1.5
        for a, b in (((-.35, -.35), (.35, -.35)), ((.35, -.35), (.35, .35)), ((.35, .35), (-.35, .35)), ((-.35, .35), (-.35, -.35))):
            M.tubo('aco', (X + a[0], Y + a[1], zz), (X + b[0], Y + b[1], zz + 1.5), .025)
            M.tubo('aco', (X + a[0], Y + a[1], zz), (X + b[0], Y + b[1], zz), .025)
        if i % 5 == 2:
            M.tubo('aco', (X, Y + .35, zz), (X, -11.4, zz), .05)
    M.caixa('betaonovo', X, Y - .6, .15, 4.6, 3.4, .3)
    M.objetos('escavacao', liso=True)


def cabina_elevador(M):
    for z in (.05, 2.6):
        M.caixa('grua', 0, 0, z, 3, 1.5, .12)
    for x in (-1.45, -.5, .5, 1.45):
        for y in (-.7, .7):
            M.tubo('grua', (x, y, 0), (x, y, 2.6), .045)
    for i in range(13):
        M.tubo('andaime', (-1.4 + i * .233, -.7, .1), (-1.4 + i * .233, -.7, 1.3), .015)
    M.caixa('grua', 0, -.7, 1.3, 3, .05, .08); M.caixa('preto', .9, 0, .5, .8, .8, .8, .05); M.caixa('cat', 0, .2, 2.85, .8, .7, .4, .05)


def lagartas(M, comp, bit):
    for s in (-1, 1):
        y = s * bit
        cont = [(math.cos(a) * .46 + (comp if math.cos(a) > 0 else -comp), .48 + math.sin(a) * .46) for a in [math.pi * 2 * i / 28 for i in range(28)]]
        M.perfil('preto', cont, y, .65)
        for i in range(19):
            for z in (.03, .95):
                M.caixa('preto', -comp + i * comp * 2 / 18, y, z, .13, .7, .06)
        for i in range(7):
            M.tubo('aco', (-comp + .3 + i * (comp * 2 - .6) / 6, y - .35, .27), (-comp + .3 + i * (comp * 2 - .6) / 6, y + .35, .27), .16, n=12)


def perfuradora(M):
    lagartas(M, 2.1, 1.45)
    M.caixa('cat', 0, 0, .8, 2.8, 2.3, .5, .08); M.tubo('preto', (0, 0, 1), (0, 0, 1.25), .8, n=24)
    U = M.em(0, 0, 0)
    U.perfil('cat', [(-3.3, 1.3), (-3.4, 1.7), (-3.2, 2.9), (-1.2, 2.9), (-1, 2.2), (1.7, 2.1), (1.8, 1.3)], -.3, 2.4)
    U.perfil('preto', [(-3.5, 1.35), (-3.6, 1.7), (-3.5, 2.6), (-3.1, 2.7), (-3.1, 1.35)], 0, 2.8)
    cab = [(-.2, 2.0), (-.2, 3.3), (0, 3.45), (1.1, 3.45), (1.6, 2.6), (1.6, 2.0)]
    U.perfil('vidrocab', cab, 1.15, .95)
    for y in (.66, 1.64):
        for a, b in zip(cab, cab[1:] + cab[:1]): U.tubo('cat', (a[0], y, a[1]), (b[0], y, b[1]), .06)
    # mastro
    U.caixa('cat', 3.1, -.2, 10.6, .75, .85, 20, .05)
    U.caixa('preto', 3.5, -.2, 10.6, .12, .4, 19.6)
    U.tubo('aco', (.8, -.7, 2.2), (2.8, -.55, 8.4), .12, n=10); U.tubo('aco', (.8, .3, 2.2), (2.8, .15, 8.4), .12, n=10)
    U.tubo('preto', (.8, -.7, 2.2), (1.8, -.62, 5.3), .19, n=10); U.tubo('preto', (.8, .3, 2.2), (1.8, .22, 5.3), .19, n=10)
    U.caixa('cat', 3.6, -.2, 20.9, 2, .7, .5, .05); U.tubo('preto', (4.3, -.5, 21), (4.3, .1, 21), .35, n=16)
    U.tubo('preto', (4.2, -.2, 20.8), (4.2, -.2, 12), .03); U.tubo('preto', (-2, -.2, 3), (2.7, -.2, 20.7), .025)
    # cabeça de rotação e trado, que sobem e descem
    T = U.em(4.2, -.2, 0)
    T.caixa('cat', -.25, 0, 12.2, 1.1, 1.2, 1.3, .08); T.tubo('preto', (0, 0, 11), (0, 0, 13.4), .35, n=14)
    R = T.em(0, 0, 0)
    R.tubo('aco', (0, 0, 1), (0, 0, 11.4), .13, n=10)
    n, vs, fs = 10 * 18, [], []
    for i in range(n + 1):
        a, z = i * 2 * math.pi / 18, .8 + i * 8.6 / n
        for ra in (.13, .48): vs.append((math.cos(a) * ra, math.sin(a) * ra, z))
        for ra in (.13, .48): vs.append((math.cos(a) * ra, math.sin(a) * ra, z - .05))
    for i in range(n):
        k = i * 4
        fs += [(k, k + 1, k + 5, k + 4), (k + 2, k + 6, k + 7, k + 3), (k + 1, k + 3, k + 7, k + 5)]
    R.malha('ferrugem', vs, fs)


def cilindro(M):
    M.perfil('cat', [(-2.6, .8), (-2.7, 1.9), (-1, 2.0), (-.8, 1.2), (.4, 1.1), (.4, .7)], 0, 1.7)
    M.perfil('vidrocab', [(-1, 1.5), (-.95, 3), (.35, 3), (.5, 1.5)], 0, 1.5)
    for y in (-.78, .78):
        for a, b in (((-1, 1.2), (-.95, 3)), ((.5, 1.2), (.35, 3))): M.tubo('cat', (a[0], y, a[1]), (b[0], y, b[1]), .06)
    M.caixa('cat', -.3, 0, 3.05, 1.7, 1.8, .12, .04)
    for y in (-1, 1): M.caixa('cat', 1.6, y * 1.1, .85, 2.6, .14, .3, .03)
    M.caixa('cat', .5, 0, .85, .3, 2.3, .35, .03); M.caixa('cat', 2.9, 0, .85, .15, 2.3, .3, .03)
    F = M.em(1.8, 0, .78); F.tubo('aco', (0, -1.02, 0), (0, 1.02, 0), .78, n=36)
    P = M.em(-1.8, 0, .72)
    for y in (-.8, .8):
        P.tubo('pneu', (0, y - .24, 0), (0, y + .24, 0), .72, n=24); P.tubo('cat', (0, y - .26, 0), (0, y + .26, 0), .3, n=14)


def bomba(M):
    chassis(M, -5, 3.6, [-3.6, -2.2, 2.75]); cabine_camiao(M, 1.95)
    M.caixa('cabine', -1.8, 0, 1.5, 5.6, 1.6, .5, .05); M.caixa('caixacarga', -4.6, 0, 1.5, 1.2, 1.8, 1, .1)
    for x in (-4.2, 1.2):
        for s in (-1, 1):
            M.tubo('grua', (x, s * .8, 1.1), (x + .3, s * 3.1, .9), .14, n=8); M.tubo('aco', (x + .3, s * 3.1, .9), (x + .3, s * 3.1, .1), .09, n=8)
            M.caixa('preto', x + .3, s * 3.1, .06, .7, .7, .1)
    T = M.em(1.0, 0, 1.7)
    T.tubo('grua', (0, 0, 0), (0, 0, 1.6), .42, n=16)
    p, z = T, 1.6
    pos = (0, 0, 1.6)
    for c, l in ((9.5, .42), (8.5, .36), (7.5, .3), (6, .24)):
        p = p.em(*pos)
        p.caixa('grua', c / 2, 0, 0, c, l, l * 1.15, .04)
        p.tubo('caixacarga', (0, l / 2 + .12, 0), (c, l / 2 + .12, 0), .085, n=8)
        p.tubo('preto', (0, -l * .75, 0), (0, l * .75, 0), l * .7, n=12)
        if c > 7: p.tubo('aco', (.6, 0, -l * .9), (c * .4, 0, -l * .55), .08, n=8)
        pos = (c, 0, 0)
    p.em(6, 0, 0).tubo('preto', (0, .3, .1), (0, .3, -3.2), .09, n=10)


chao_me = bpy.data.meshes.new('chao'); chao_me.from_pydata([(-300, -300, 0), (300, -300, 0), (300, 300, 0), (-300, 300, 0)], [], [(0, 1, 2, 3)])
chao_o = bpy.data.objects.new('chao', chao_me); sc.collection.objects.link(chao_o)
grupos = {}
ARV = []
def parque(p=None): ARV.extend(p or [])
_arv = arvore; JAR = []
def arvore(M, sem):   # no jardim, só se guarda a posição
    t = M.m.to_translation(); JAR.append([round(t.x, 2), round(t.y, 2), M.m.to_scale().x])
for g in ('digital', 'obra', 'pronto', 'estaleiro', 'escavacao', 'jardim', 'cidade'):
    t0 = time.time()
    col = coleccao(g)
    if g in ('digital', 'obra', 'pronto'): edificio(g)
    else: {'estaleiro': estaleiro, 'escavacao': escavacao, 'jardim': jardim, 'cidade': cidade}[g]()
    for l in [o for o in col.objects if o.type == 'LIGHT']: bpy.data.objects.remove(l)
    chao_o.hide_render = g == 'escavacao'
    bpy.context.view_layer.update()
    ao = {} if g == 'digital' else assar(col)
    grupos[g] = [malha(g, o.data.materials[0].name, o.data, False, ao.get(o.name)) for o in col.objects if o.type == 'MESH']
    print('OK', g, sum(x['n'] for x in grupos[g]), sum(x['t'] for x in grupos[g]) // 3, round(time.time() - t0, 1), flush=True)
    sc.collection.children.unlink(col)
# peças móveis, com a hierarquia dos encaixes
_em = Molde.em
def em(self, x=0, y=0, z=0, rz=0, ry=0, rx=0, s=1):
    n = Molde(); n.tr = [x, y, z, rz, ry, rx, s]; n.fil = []
    self.__dict__.setdefault('fil', []).append(n); return n
def no(M, nome):
    global COL
    col = coleccao('p')
    M.objetos(nome, True)
    r = dict(m=[malha(nome, o.data.materials[0].name, o.data, True) for o in col.objects], tr=getattr(M, 'tr', None), f=[no(f, nome) for f in getattr(M, 'fil', [])])
    sc.collection.children.unlink(col); return r
pecas = {}
Molde.em = em
def peca(nome, f, *a):
    M = Molde(); f(M, *a); pecas[nome] = no(M, nome)
peca('escavadora', escavadora, 0); peca('betoneira', betoneira, 0); peca('camiao', camiao); peca('lanca', lanca_grua, 0); peca('drone', drone); peca('perfuradora', perfuradora); peca('cilindro', cilindro); peca('bomba', bomba); peca('cabina', cabina_elevador)
for i, p in enumerate((.3, .1, -.3, -.1)): peca(f'pessoa{i}', pessoa, p, .3 + p)
for i, c in enumerate(FILA_CARROS): peca(f'carro{i}', carro, c)
Molde.em = _em
for i in range(3):
    M = Molde(); _arv(M, 21 + i)
    V, F = [], []
    for m in ('folha', 'folha2'):
        v, f = M.d[m]
        for k in range(0, len(f), 3):   # menos folhas, maiores
            q = [Vector(v[j]) for j in f[k]]; c = sum(q, Vector()) / 4; b = len(V)
            V += [c + (p - c) * 1.9 for p in q]; F.append((b, b + 1, b + 2, b + 3))
    M.d = {'tronco': M.d['tronco'], 'folha': (V, F)}
    col = coleccao('a'); M.objetos('arv'); pecas[f'arvore{i}'] = dict(m=[malha('a', o.data.materials[0].name, o.data, False) for o in col.objects], f=[], tr=None)
    sc.collection.children.unlink(col)
cab = json.dumps(dict(grupos=grupos, pecas=pecas, arvores=[[round(a, 1), round(b, 1)] for a, b in ARV], jardim=JAR, obras=OBRAS, poco=POCO), separators=(',', ':')).encode()
cab += b' ' * (-len(cab) % 4)
with gzip.open(SAIDA, 'wb', 9) as f:
    f.write(struct.pack('<I', len(cab)) + cab + b''.join(blobs))
print('FIM', off, len(ARV), JAR[:2])
