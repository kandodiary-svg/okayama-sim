"""v135f: road_dem.bin（道路のなめらかな面、4m 格子）の点を、指定の高さへ置き直す。
橋の端の先は、road_dem の点が端から 3〜4m 先から始まり、それより手前は走行格子（車線の坂）へ寄せていた。
点の高さが坂の下（地上の高さ）のままだと、端から 3〜5m の所で路面が 0.3〜0.6m 段になって下がっていた（b71 の東の端など）。
アプリ（REPL）で端の先の点ごとに走行の高さ（Car.hAt）を取り（/tmp/w/dempatch.js）、その JSON をここで書き込む。
使い方: python3 dem_patch.py <data_dir> patch.json   （patch: [[段, i, j, 高さcm, 前の高さcm|null, 橋番号], ...]）
"""
import os, sys, json, struct, zlib
import numpy as np


def main():
    DATA = sys.argv[1]; P = json.load(open(sys.argv[2]))
    dp = os.path.join(DATA, "road_dem.bin"); raw = zlib.decompress(open(dp, "rb").read()); nl = struct.unpack("<i", raw[:4])[0]; o = 4; L = []
    for l in range(nl):
        x0, z0, nx, nz, st = struct.unpack("<5i", raw[o:o + 20]); o += 20; nn = nx * nz
        H = np.cumsum(np.frombuffer(raw, "<i2", nn, o).reshape(nz, nx).astype(np.int32), 1); o += 2 * nn
        V = np.unpackbits(np.frombuffer(raw, np.uint8, (nn + 7) // 8, o))[:nn].reshape(nz, nx).astype(bool); o += (nn + 7) // 8
        L.append([x0, z0, nx, nz, st, H, V])
    n = 0
    for li, i, j, cm, old, k in P:
        H, V = L[li][5], L[li][6]
        if old is not None and (not V[j, i] or abs(int(H[j, i]) - old) > 1): print("skip changed", li, i, j); continue
        H[j, i] = cm; V[j, i] = True; n += 1
    out = [struct.pack("<i", nl)]
    for x0, z0, nx, nz, st, H, V in L:
        fill = H.copy()
        for r in range(nz):
            mm = V[r]
            if not mm.any(): continue
            idx = np.where(mm, np.arange(nx), -1); np.maximum.accumulate(idx, out=idx); idx[idx < 0] = np.argmax(mm); fill[r] = fill[r][idx]
        out.append(struct.pack("<5i", x0, z0, nx, nz, st) + np.diff(fill, axis=1, prepend=0).astype("<i2").tobytes() + np.packbits(V.ravel()).tobytes())
    open(dp, "wb").write(zlib.compress(b"".join(out), 9)); print("road_dem points set", n)


if __name__ == "__main__":
    main()
