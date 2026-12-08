"""v135: 橋（bridges.json の BK）の縦断の端を、その先へ続く PLATEAU の路面の高さへなめらかに寄せる。

症状: 首部大橋の西の端 (-2001,-1908)。2 本の床版（上下線）の縦断がどちらも端の近くで平ら（9.1〜9.37m）だったが、
      PLATEAU の路面は北行きが端へ向かって 9.76m まで上り、南行きは 9.07m まで下っていた。床版の端で路面に 0.3〜0.4m の
      段（坂の急な折れと縁の壁）ができ、上下線の間の切れ目も深く見えた。
直し方: 床版の中心線の各点で、PLATEAU の路面（road・bridge、消していないもの）の高さのうち今の縦断から 0.8m 以内で一番高いものを取る。
        端から L m の間、y = 縦断 + w(s)·(路面 − 縦断)（w は端で 1、L m で 0 の smoothstep）。路面の無い点は前後から補う。
使い方: python3 bk_endfit.py <data_dir> 橋番号:start|end[:L[:dy]] ...（L 既定 30）
v135e: dy を付けると、路面を探さずに端を dy m 動かす（L m の間 smoothstep で）。dy はアプリで描いた高さの計測
       （端の外 0.5m の路面 − 端の内 0.5m の床版、/tmp/w/probe.js）から。L は橋の長さの 45% まで。
"""
import os, sys, json
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lane_to_surface as LT


def main():
    DATA = sys.argv[1]; fp = os.path.join(DATA, "bridges.json"); J = json.load(open(fp))
    for arg in sys.argv[2:]:
        a = arg.split(":"); k = int(a[0]); side = a[1]; L = float(a[2]) if len(a) > 2 else 30.0
        b = J["b"][k]; p = np.array(b["p"], float).reshape(-1, 3)
        if side == "start": p = p[::-1]
        s = np.r_[0, np.cumsum(np.hypot(np.diff(p[:, 0]), np.diff(p[:, 2])))]; s = s[-1] - s   # 端からの距離
        L = min(L, 0.45 * s[0])
        if len(a) > 3:
            dy = float(a[3]); t = np.clip(1 - s / L, 0, 1); w = t * t * (3 - 2 * t); y0 = p[:, 1].copy(); p[:, 1] = y0 + w * dy
            print(k, side, "end", round(y0[-1], 2), "->", round(p[-1, 1], 2), "L", round(L, 1))
            if side == "start": p = p[::-1]
            b["p"] = [round(float(v), 2) for v in p.reshape(-1)]; continue
        m = s <= L; box = (p[m, 0].min() - 3, p[m, 2].min() - 3, p[m, 0].max() + 3, p[m, 2].max() + 3)
        RT, _ = LT.raw_tris(DATA, box, layers=("road", "bridge")); RT = [t for t in RT if not t[3]]
        r = np.full(len(p), np.nan)
        for i in np.where(m)[0]:
            c = [v for v in LT.surf_at(RT, p[i, 0], p[i, 2]) if abs(v - p[i, 1]) <= 0.8]
            if c: r[i] = max(c)
        ok = ~np.isnan(r)
        if ok.sum() < 3: print(k, side, "no surface"); continue
        r[m & ~ok] = np.interp(s[m & ~ok], s[ok][::-1], r[ok][::-1])
        t = np.clip(1 - s / L, 0, 1); w = t * t * (3 - 2 * t); y0 = p[:, 1].copy()
        p[m, 1] = y0[m] + w[m] * (r[m] - y0[m])
        print(k, side, "end", round(y0[-1], 2), "->", round(p[-1, 1], 2), "max change", round(float(np.abs(p[:, 1] - y0).max()), 2))
        if side == "start": p = p[::-1]
        b["p"] = [round(float(v), 2) for v in p.reshape(-1)]
    json.dump(J, open(fp, "w"), ensure_ascii=False, separators=(",", ":"))


if __name__ == "__main__":
    main()
