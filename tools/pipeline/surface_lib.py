"""v107: 画面に描く路面の高さ（道路・橋・標示の三角形＋lift.json の持ち上げ）を Python で求める道具と、
車線 → OSM の道（階層 layer・橋・トンネル）の対応。lane_surface.py・grade_sep.py・tools/tests/surface_check.py が使う。"""
import json, os, zlib, base64, collections, tarfile, io, math
import numpy as np
from scipy import ndimage

HERE = os.path.dirname(os.path.abspath(__file__))


class Geo:
    def __init__(s, data):
        s.D = data; s.S = json.load(open(os.path.join(data, "scene.json"))); s._c = collections.OrderedDict()
    def buf(s, f):
        if f not in s._c:
            fn = s.S["files"][f]["file"]
            s._c[f] = zlib.decompress(base64.b64decode(open(os.path.join(s.D, fn)).read().strip()))
            if len(s._c) > 24: s._c.popitem(last=False)
        return s._c[f]
    def pos(s, c):
        q = np.frombuffer(s.buf(c["file"]), np.int16, c["count"] * 3, c["pos"]).reshape(-1, 3).astype(np.float64)
        return q * c["scale"] + np.array(c["origin"])


class Lift:
    """app.js の Lift.init / Lift.dy と同じ計算"""
    def __init__(s, path):
        s.R = []; s.U = None; s.decks = []
        if not os.path.exists(path): return
        j = json.load(open(path))
        # v107: くぐる道の帯（線分 ax,ay,az,bx,by,bz,hw）と床版
        us = []
        for u in j.get("under", []):
            a = np.array(u["p"]).reshape(-1, 3)
            for k in range(len(a) - 1): us.append(list(a[k]) + list(a[k + 1]) + [u.get("hw", 2.6)])
        if us: s.U = np.array(us)
        # t=1 は舗装の帯（上面だけ、車線より 5cm 下。app.js の buildDecks と同じ）
        s.decks = [(np.array(d["p"]).reshape(-1, 3) + (np.array([0, -0.07, 0]) if d.get("t") else 0), np.array(d["w"]) if d.get("w") else d.get("hw", 1.9)) for d in j.get("decks", [])]
        # v108: 床版の線分を 20m 升に（床版が数千本になると全部を調べるのが遅い）
        s.DG = collections.defaultdict(list)
        for q, hw in s.decks:
            for k in range(len(q) - 1):
                a, b = q[k], q[k + 1]; hk = float(min(hw[k], hw[k + 1])) if isinstance(hw, np.ndarray) else hw
                for i in range(int((min(a[0], b[0]) - hk) // 20), int((max(a[0], b[0]) + hk) // 20) + 1):
                    for jz in range(int((min(a[2], b[2]) - hk) // 20), int((max(a[2], b[2]) + hk) // 20) + 1): s.DG[(i, jz)].append((a, b, hk))
        for r in j.get("rasters", []):
            nx, nz = r["nx"], r["nz"]; D = np.zeros((nz, nx), np.int32); Y = D.copy(); G = D.copy(); A = np.zeros((nz, nx), np.uint8)
            for jj, i0, d, y, g, a in r["rows"]:
                n = len(d); D[jj, i0:i0 + n] = d; Y[jj, i0:i0 + n] = y; G[jj, i0:i0 + n] = g; A[jj, i0:i0 + n] = a
            lab, n = ndimage.label(D != 0)
            if n:
                sz = ndimage.sum(np.ones_like(lab), lab, range(1, n + 1)); D[np.isin(lab, np.where(sz < 30)[0] + 1)] = 0
            lab, n = ndimage.label(D == 0)
            if n:
                sz = ndimage.sum(np.ones_like(lab), lab, range(1, n + 1))
                edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]])).tolist())
                for c in range(1, n + 1):
                    if c in edge or sz[c - 1] >= 60: continue
                    m = lab == c
                    for _ in range(30):
                        todo = m & (D == 0)
                        if not todo.any(): break
                        for jj, ii in zip(*np.where(todo)):
                            sd = sy = sg = sa = cnt = 0
                            for dj, di in ((0, 1), (0, -1), (1, 0), (-1, 0)):
                                q = (jj + dj, ii + di)
                                if 0 <= q[0] < nz and 0 <= q[1] < nx and D[q]:
                                    sd += D[q]; sy += Y[q]; sg += G[q]; sa += A[q]; cnt += 1
                            if cnt: D[jj, ii] = max(1, round(sd / cnt)); Y[jj, ii] = round(sy / cnt); G[jj, ii] = round(sg / cnt); A[jj, ii] = 1 if sa * 2 >= cnt else 0
            s.R.append(dict(x0=r["x0"], z0=r["z0"], nx=nx, nz=nz, D=D, Y=Y, G=G, A=A))
    def under_near(s, x, z):
        """(距離−半幅, 道の高さ) 一番近いくぐる道の線分。無ければ (inf, nan)"""
        if s.U is None: return np.inf, np.nan
        U = s.U; ax, ay, az, bx, by, bz, hw = U.T
        vx = bx - ax; vz = bz - az; L2 = np.maximum(1e-9, vx * vx + vz * vz)
        t = np.clip(((x - ax) * vx + (z - az) * vz) / L2, 0, 1); d = np.hypot(x - ax - vx * t, z - az - vz * t) - hw
        k = int(np.argmin(d)); return d[k], ay[k] + (by[k] - ay[k]) * t[k]
    def dy(s, x, y, z, deep):
        x = np.asarray(x, float); y = np.asarray(y, float); z = np.asarray(z, float); deep = np.asarray(deep, bool)
        out = np.zeros(x.shape); done = np.zeros(x.shape, bool)
        if s.U is not None and x.size:
            d, yl = s.under_near(float(x.flat[0]), float(z.flat[0]))
            if d <= 0: done |= np.abs(y - yl) < 1.2
        if not hasattr(s, "_bb"):
            s._bb = np.array([[r["x0"], r["x0"] + r["nx"], r["z0"], r["z0"] + r["nz"]] for r in s.R]) if s.R else np.zeros((0, 4))
        if not x.size: return out
        bb = s._bb; sel = np.where((bb[:, 0] <= x.max()) & (bb[:, 1] > x.min()) & (bb[:, 2] <= z.max()) & (bb[:, 3] > z.min()))[0]
        for r in (s.R[k] for k in sel):
            i = np.floor(x - r["x0"]).astype(int); j = np.floor(z - r["z0"]).astype(int)
            m = (~done) & (i >= 0) & (j >= 0) & (i < r["nx"]) & (j < r["nz"])
            if not m.any(): continue
            ii = i[m]; jj = j[m]; d = r["D"][jj, ii] / 100; y0 = r["Y"][jj, ii] / 100; g = r["G"][jj, ii] / 100; a = r["A"][jj, ii]
            has = d != 0; yy = y[m]; dp = deep[m]
            top = y0 - np.where(dp & (a == 0), 2.2, 0.8)
            ramp = np.where((a != 0) | (top - g < 0.7), np.clip((yy - (top - 0.5)) / 0.5, 0, None) * d,
                            np.clip((yy - g) / np.maximum(1e-6, top - g), 0, None) * d)
            res = np.where(yy > y0 + 12, 0, np.where(yy >= top, d, ramp))
            idx = np.where(m)[0]; out[idx[has]] = res[has]; done[idx[has]] = True
        return out


R0, R1 = 1.6, 2.2   # v114: 面からこの範囲の頂点を置く（R0 まではそのまま、R1 まで少しずつ）


class Drape:
    """v114: app.js の GroundDrape と同じ（data/road_dem.bin。dem_pack.py）。路面の頂点を、いちばん近い段のなめらかな面から 1.2m 以内なら面へ"""
    def __init__(s, path):
        s.H = None; s.L = []
        if not os.path.exists(path): return
        import struct
        raw = zlib.decompress(open(path, "rb").read()); nl = struct.unpack("<i", raw[:4])[0]; o = 4
        for _ in range(nl):
            x0, z0, nx, nz, st = struct.unpack("<5i", raw[o:o + 20]); o += 20; n = nx * nz
            d = np.frombuffer(raw, "<i2", n, o).reshape(nz, nx).astype(np.int32); o += 2 * n
            V = np.unpackbits(np.frombuffer(raw, "u1", (n + 7) // 8, o))[:n].reshape(nz, nx).astype(bool); o += (n + 7) // 8
            s.L.append((x0, z0, nx, nz, st, np.cumsum(d, axis=1) / 100.0, V))
        s.H = True if s.L else None
    def _at(s, l, x, z):
        x0, z0, nx, nz, st, H, V = l; out = np.full(x.shape, np.nan)
        fx = (x - x0) / st; fz = (z - z0) / st; i = np.floor(fx).astype(int); j = np.floor(fz).astype(int)
        ok = (i >= 0) & (j >= 0) & (i < nx - 1) & (j < nz - 1); i = np.where(ok, i, 0); j = np.where(ok, j, 0)
        ok &= V[j, i] & V[j, i + 1] & V[j + 1, i] & V[j + 1, i + 1]
        tx = fx - i; tz = fz - j
        h = (H[j, i] * (1 - tx) + H[j, i + 1] * tx) * (1 - tz) + (H[j + 1, i] * (1 - tx) + H[j + 1, i + 1] * tx) * tz
        out[ok] = h[ok]; return out
    def at(s, x, z, y=None):
        x = np.atleast_1d(np.asarray(x, float)); z = np.atleast_1d(np.asarray(z, float))
        y = np.zeros(x.shape) if y is None else np.atleast_1d(np.asarray(y, float))
        best = np.full(x.shape, np.nan); bd = np.full(x.shape, np.inf)
        for l in s.L:
            D = s._at(l, x, z); m = np.isfinite(D) & (np.abs(y - D) < bd); best[m] = D[m]; bd[m] = np.abs(y - D)[m]
        return best
    def adj_many(s, x, z, y, up=0.0):
        y = np.asarray(y, float).copy()
        if s.H is None or not y.size: return y
        D = s.at(x, z, y); a = np.abs(y - D); w = np.where(a <= R0, 1.0, np.clip((R1 - a) / (R1 - R0), 0, 1)); w = np.where(np.isfinite(D), w, 0)
        return y + w * (np.nan_to_num(D) + up - y)


class Conform:
    """v108: app.js の Conform と同じ（data/conform.bin。conform.py）"""
    def __init__(s, path):
        s.M = {}; s.DR = Drape(os.path.join(os.path.dirname(path), "road_dem.bin"))
        if not os.path.exists(path): return
        import struct
        raw = zlib.decompress(open(path, "rb").read()); n, m = struct.unpack("<ii", raw[:8]); o = 8
        keys = np.frombuffer(raw, "<i4", n, o); o += 4 * n
        lv = np.frombuffer(raw, "<i2", m, o); o += 2 * m
        dl = np.frombuffer(raw, "<i2", m, o); o += 2 * m
        cnt = np.frombuffer(raw, "u1", n, o); o += n
        w = np.frombuffer(raw, "u1", m, o)
        off = np.r_[0, np.cumsum(cnt)]
        for k in range(n): s.M[int(keys[k])] = [(lv[e] / 100, dl[e] / 100, w[e] / 100) for e in range(off[k], off[k + 1])]
        s.K = keys.astype(np.int64); s.OFF = off.astype(np.int64); s.CNT = cnt.astype(int); s.LV = lv / 100; s.DL = dl / 100; s.W = w / 100
    def adj_many(s, x, z, y, surface=True):
        """adj を配列で（同じ計算）"""
        x = np.asarray(x, float); z = np.asarray(z, float); y = np.asarray(y, float).copy()
        if not s.M or not x.size: return y
        key = (np.floor(z).astype(np.int64) + 16384) * 32768 + np.floor(x).astype(np.int64) + 16384
        pos = np.searchsorted(s.K, key); pos = np.minimum(pos, len(s.K) - 1); hit = s.K[pos] == key
        best = np.full(len(x), -1); bd = np.full(len(x), np.inf)
        for e in range(3):
            m = hit & (s.CNT[pos] > e); ei = s.OFF[pos] + e
            ei = np.where(m, ei, 0); lv = s.LV[ei]
            ok = m & (lv - 3.2 <= y) & (y <= lv + 1.5) & (np.abs(y - lv) < bd)
            best = np.where(ok, ei, best).astype(np.int64); bd = np.where(ok, np.abs(y - lv), bd)
        h = best >= 0; b = best[h]; lv = s.LV[b]; dl = s.DL[b]; w = s.W[b]; yy = y[h]
        if not surface: y[h] = yy + w * dl; return y
        f = np.clip((np.abs(yy - lv) - 0.15) / 0.2, 0, 1)
        y[h] = yy + w * ((1 - f) * dl + f * (lv + dl - yy)); return y
    def adj(s, x, z, y, surface=True):
        e = s.M.get((int(np.floor(z)) + 16384) * 32768 + int(np.floor(x)) + 16384)
        if not e: return y
        best = None
        for lv, dl, w in e:
            if lv - 3.2 <= y <= lv + 1.5 and (best is None or abs(y - lv) < abs(y - best[0])): best = (lv, dl, w)
        if best is None: return y
        lv, dl, w = best
        if not surface: return y + w * dl
        f = min(1.0, max(0.0, (abs(y - lv) - 0.15) / 0.2))
        return y + w * ((1 - f) * dl + f * (lv + dl - y))


class Surf:
    """(x,z) の路面の段（m、低い順）"""
    LAYERS = {"road", "bridge", "mark"}
    def __init__(s, data, lift=True, conform=True):
        s.G = Geo(data); s.LF = Lift(os.path.join(data, "lift.json")) if lift else None; s.cache = collections.OrderedDict()
        s.CF = Conform(os.path.join(data, "conform.bin")) if conform else None
        if s.CF is not None and not s.CF.M: s.CF = None
        # v108: 画面と同じく clear.json で消した三角形は除く
        cp = os.path.join(data, "clear.json"); s.CL = json.load(open(cp)).get("chunks", {}) if os.path.exists(cp) else {}
        import sys; sys.path.insert(0, HERE); import rfpack; s.RF = rfpack.load(data)   # v120: tri は roadfix_tri.bin
    def tile(s, tk):
        if tk in s.cache: return s.cache[tk]
        f = "road@" + tk; tris = []; deep = []
        if f in s.G.S["files"]:
            for c in s.G.S["chunks"]:
                if c["file"] != f or c["layer"] not in s.LAYERS: continue
                V = s.G.pos(c); V = V[:len(V) // 3 * 3].reshape(-1, 3, 3)
                kl = s.CL.get(c["file"] + ":" + str(c["pos"]))
                if kl: keep = np.ones(len(V), bool); kl = np.array(kl); keep[kl[kl < len(V)]] = False; V = V[keep]
                if c["layer"] == "bridge":
                    n = np.cross(V[:, 1] - V[:, 0], V[:, 2] - V[:, 0]); ny = np.abs(n[:, 1]) / np.maximum(1e-9, np.linalg.norm(n, axis=1)); V = V[ny > 0.7]
                tris.append(V); deep.append(np.full(len(V), 1 if c["layer"] == "bridge" else 0))
        # v109: 穴埋めの帯（roadfix.json、screen=1 は画面の高さそのもの）も画面の路面
        if s.RF and f in s.RF.get("files", {}):
            hw = s.RF.get("hw", 1.6); out = []
            for a in s.RF["files"][f]:
                q = np.array(a, float).reshape(-1, 3); n = len(q)
                if n < 2: continue
                t = np.gradient(q[:, [0, 2]], axis=0); t /= np.maximum(1e-9, np.linalg.norm(t, axis=1))[:, None]
                Lp = q.copy(); Rp = q.copy(); Lp[:, 0] -= t[:, 1] * hw; Lp[:, 2] += t[:, 0] * hw; Rp[:, 0] += t[:, 1] * hw; Rp[:, 2] -= t[:, 0] * hw
                for i in range(n - 1): out += [[Lp[i], Rp[i], Rp[i + 1]], [Lp[i], Rp[i + 1], Lp[i + 1]]]
            if out:
                W = np.array(out)
                if not s.RF.get("screen") and s.LF is not None and s.LF.R:
                    W = W.reshape(-1, 3); W[:, 1] += s.LF.dy(W[:, 0], W[:, 1], W[:, 2], np.zeros(len(W), bool)); W = W.reshape(-1, 3, 3)
                tris.append(W); deep.append(np.full(len(W), 2))
        if s.RF and f in s.RF.get("tri", {}):   # v109: 穴埋めの三角形（hole_fill.py、画面の高さ）
            W = np.array(s.RF["tri"][f], float).reshape(-1, 3, 3); tris.append(W); deep.append(np.full(len(W), 2))
        if not tris: s.cache[tk] = None; return None
        V = np.concatenate(tris); dp = np.concatenate(deep)
        mn = np.floor(V[:, :, [0, 2]].min(1) / 2).astype(int); mx = np.floor(V[:, :, [0, 2]].max(1) / 2).astype(int)
        idx = collections.defaultdict(list)
        for t in range(len(V)):
            if (mx[t] - mn[t]).max() > 60: continue
            for a in range(mn[t, 0], mx[t, 0] + 1):
                for b in range(mn[t, 1], mx[t, 1] + 1): idx[(a, b)].append(t)
        idx = {k: np.array(v) for k, v in idx.items()}
        s.cache[tk] = (V, dp, idx)
        if len(s.cache) > 10: s.cache.popitem(last=False)
        return s.cache[tk]
    def levels(s, x, z, raw=False):
        tk = f"{int(np.floor(x / 800))}_{int(np.floor(z / 800))}"; t = s.tile(tk)
        if t is None: return np.zeros(0)
        V, dp, idx = t; cand = idx.get((int(np.floor(x / 2)), int(np.floor(z / 2))))
        if cand is None: return np.zeros(0)
        T = V[cand]; a = T[:, 0]; b = T[:, 1]; c = T[:, 2]
        v0 = c[:, [0, 2]] - a[:, [0, 2]]; v1 = b[:, [0, 2]] - a[:, [0, 2]]; v2 = np.array([x, z]) - a[:, [0, 2]]
        d00 = (v0 * v0).sum(1); d01 = (v0 * v1).sum(1); d11 = (v1 * v1).sum(1); d20 = (v2 * v0).sum(1); d21 = (v2 * v1).sum(1)
        den = d00 * d11 - d01 * d01; den = np.where(np.abs(den) < 1e-12, 1e-12, den)
        u = (d11 * d20 - d01 * d21) / den; v = (d00 * d21 - d01 * d20) / den
        ins = (u >= -1e-6) & (v >= -1e-6) & (u + v <= 1 + 1e-6)
        if not ins.any(): return np.zeros(0)
        yo = a[ins, 1] + u[ins] * (c[ins, 1] - a[ins, 1]) + v[ins] * (b[ins, 1] - a[ins, 1])
        kd = dp[cand[ins]]; rf = kd == 2   # 2: 穴埋めの帯（持ち上げ・合わせ込みをしない）
        if s.LF is not None and s.LF.R: yo = np.where(rf, yo, yo + s.LF.dy(np.full(len(yo), x), yo, np.full(len(yo), z), kd == 1))
        if s.CF is not None: yo = np.array([v if r else s.CF.adj(x, z, v) for v, r in zip(yo, rf)])
        if s.CF is not None and s.CF.DR.H is not None:   # v114: 地上の路面をなめらかな面へ（橋は除く。穴埋めは 2cm 下）
            nb = kd != 1; yo[nb] = s.CF.DR.adj_many(np.full(nb.sum(), x), np.full(nb.sum(), z), yo[nb]) - np.where(rf[nb], 0.02, 0)
        yo = np.sort(yo)
        if s.LF is not None and s.LF.decks:
            ex = []
            for a, b, hw in s.LF.DG.get((int(x // 20), int(z // 20)), ()):
                v = b - a; L2 = max(1e-9, v[0] ** 2 + v[2] ** 2)
                t = min(1.0, max(0.0, ((x - a[0]) * v[0] + (z - a[2]) * v[2]) / L2))
                if math.hypot(x - a[0] - v[0] * t, z - a[2] - v[2] * t) <= hw: ex.append(a[1] + v[1] * t + 0.02)
            if ex: yo = np.sort(np.r_[yo, ex])
        if raw: return yo
        out = [yo[0]]
        for y in yo[1:]:
            if y - out[-1] > 0.25: out.append(y)
            else: out[-1] = max(out[-1], y)
        return np.array(out)


class Waymap:
    """traffic.json の車線（fr/to の OSM ノード）→ OSM の道。ways.json が無ければ tools/osm の圧縮ファイルから作る"""
    def __init__(s, path=None):
        path = path or "/tmp/osm_ways_v107.json"
        if not os.path.exists(path): s.build(path)
        W = json.load(open(path))
        s.n2w = collections.defaultdict(set); s.T = {}
        for w in W:
            s.T[w["id"]] = w["tags"]
            for n in w["nodes"]: s.n2w[str(n)].add(w["id"])
    @staticmethod
    def build(path):
        ways = {}
        for fn in ("osm_v30_fetch.tar.xz", "osm_core.tar.xz"):
            with tarfile.open(os.path.join(HERE, "../osm", fn)) as tf:
                for m in tf.getmembers():
                    if not m.name.endswith(".json"): continue
                    try: d = json.load(tf.extractfile(m))
                    except Exception: continue
                    for e in (d.get("elements", []) if isinstance(d, dict) else []):
                        if e.get("type") != "way" or "nodes" not in e: continue
                        t = e.get("tags", {})
                        if "highway" not in t: continue
                        k = int(e["id"])
                        if k not in ways: ways[k] = dict(id=k, nodes=[int(n) for n in e["nodes"]], tags=t, geometry=e.get("geometry"))
        json.dump(list(ways.values()), open(path, "w"))
    def lane_ways(s, e):
        return {w for w in (s.n2w.get(e["fr"], set()) & s.n2w.get(e["to"], set()))}
    def layer(s, w):
        t = s.T[w]; l = t.get("layer")
        try: return int(l)
        except Exception: pass
        if t.get("bridge") and t.get("bridge") != "no": return 1
        if t.get("tunnel") and t.get("tunnel") != "no": return -1
        return 0
