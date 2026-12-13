"""v159: 高架の本線から分かれて下る側道（オフランプ）を覆っていた平らな床版を、本線の帯と側道の坂に分ける。

症状: 泉田の国道 30 号の高架 b14 の東端 (-515,3905)。PLATEAU では高架の右側の幅 7.5m が端の 96m 手前から地上へ下る側道
      （7.6 → 1.9m）なのに、床版 BK14 は端まで 7.6m の平らなままで、側道の坂の上に板が浮き、端は地上 5m の箱（橋台）になっていた。
      本線の右端の車線は BK14 の左端（幅 2m）を走っているので、床版ごと下ろすと車が傾く。
直し方（場所ごとの値は SITES）: 床版 k を端から S0 m の所で切り、その先を 2 枚の新しい床版にする（番号は末尾に足す。既存の番号は変えない）。
  帯   : 元の中心線から横 M..元の左端（M = 側道の左の縁 + 0.2m。端の MS m 手前から端へ向かって M1 まで寄せる = PLATEAU の高架の路面の縁）。高さは元のまま。欄干は右（側道側）。橋脚・橋台なし。
  側道 : 元の中心線から横 R..帯の縁 − 0.05（R = 側道の右の縁）。高さは PLATEAU の路面（road、横 R+1.5..M-1 の中央値）を 9m でならしたもの。
         継ぎ目では元の高さ。欄干は右。橋脚は床版の下面が地面より 2.5m 以上高い所に PIER m おき。
  継ぎ目の端には橋台を作らない（na。アプリ BridgeKit）。側道は盛土（fill）: 下の地面を床版の厚みぶん掘り下げず、両側の面は地面まで下ろす（擁壁）。橋脚は作らない。
  kill_brail = 帯の端の先に 1 かけらだけ残る PLATEAU の欄干を消す範囲。
使い方: python3 bk_split_ramp.py <data_dir> <site>（2 回流さないこと。SITES の k の床版が切られた後は何もしない）
"""
import os, sys, json
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lane_to_surface as LT

SITES = {
    # 泉田 R30 高架の東行きオフランプ。lat は元の中心線から左が正
    "b14": dict(k=14, S0=98.0, M=2.7, M1=4.15, MS=75.0, R=-5.0, PIER=22.0, kill_brail=(-518, 3906.8, -512.5, 3909.0)),
}


def main():
    DATA, site = sys.argv[1], sys.argv[2]; C = SITES[site]
    fp = os.path.join(DATA, "bridges.json"); J = json.load(open(fp)); B = J["b"][C["k"]]
    if B.get("split"): print("already split"); return
    p = np.array(B["p"], float).reshape(-1, 3); n = len(p)
    s = np.r_[0, np.cumsum(np.hypot(np.diff(p[:, 0]), np.diff(p[:, 2])))]; se = s[-1] - s
    t = np.gradient(p[:, [0, 2]], axis=0); t /= np.hypot(t[:, 0], t[:, 1])[:, None]; u = np.c_[-t[:, 1], t[:, 0]]   # 左向き
    i0 = int(np.where(se <= C["S0"])[0][0]); idx = np.arange(i0, n); M, R = C["M"], C["R"]
    wl = np.array(B["wl"], float)[idx] / 100; g = [B["g"][i] for i in idx]

    def off(lat): return np.c_[p[idx, 0] + u[idx, 0] * lat, p[idx, 1], p[idx, 2] + u[idx, 1] * lat]

    def entry(P, WL, WR, pier, na):
        z = [0] * len(P)
        return dict(n=B.get("n", ""), ids=B.get("ids", []), kind=B["kind"], d=B["d"], rl=0, rr=1, tol=B.get("tol", 2.5), na=na,
                    p=[round(float(v), 2) for v in P.reshape(-1)], wl=[int(round(v * 100)) for v in WL], wr=[int(round(v * 100)) for v in WR],
                    g=list(g), pier=pier, sl=list(z), sr=list(z), ol=list(z), **{"or": list(z)})

    # 帯（本線の右端。高さは元のまま）
    # 端へ向かって本線の床の縁は左へ寄り（PLATEAU の高架の路面の縁）。側道の左の縁は帯の縁に接する: 端の MS m 手前から M → M1
    fe = np.clip(1 - se[idx] / C.get("MS", 1.0), 0, 1) if C.get("M1") else np.zeros(len(idx))
    Mv = M + (C.get("M1", M) - M) * fe; RLv = Mv - 0.05   # 坂の左の縁は帯の縁に接する（すき間があるとアプリの穴埋めが床の高さで埋め、縁から坂へ歯のような壁が下りた）
    cs = (Mv + wl) / 2; hs = np.maximum((wl - Mv) / 2, 0.15)
    Ps = np.c_[p[idx, 0] + u[idx, 0] * cs, p[idx, 1], p[idx, 2] + u[idx, 1] * cs]
    strip = entry(Ps, hs, hs, [], 3)
    strip["fill"] = 2   # 右（坂の側）の面は地面まで（坂の下の空間・本線の橋脚の頭が坂から見えないように）
    # 側道（PLATEAU の路面の高さへ）
    crv = (R + RLv) / 2; hrv = (RLv - R) / 2; cr = float(crv.mean())
    Pr = np.c_[p[idx, 0] + u[idx, 0] * crv, p[idx, 1], p[idx, 2] + u[idx, 1] * crv]
    box = (p[idx, 0].min() - 12, p[idx, 2].min() - 12, p[idx, 0].max() + 12, p[idx, 2].max() + 12)
    RT, _ = LT.raw_tris(DATA, box, layers=("road",)); RT = [q for q in RT if not q[3]]
    y = np.full(len(idx), np.nan)
    for j, i in enumerate(idx):
        c = []
        for lat in np.arange(R + 1.5, M - 1.0 + 1e-6, 0.5):
            v = [a for a in LT.surf_at(RT, p[i, 0] + u[i, 0] * lat, p[i, 2] + u[i, 1] * lat) if a <= p[i, 1] + 0.5]
            if v: c.append(max(v))
        if c: y[j] = np.median(c)
    ok = np.isfinite(y); sj = se[idx]
    y = np.interp(-sj, -sj[ok], y[ok]); k = 4; y = np.convolve(np.pad(y, k, mode="edge"), np.ones(2 * k + 1) / (2 * k + 1), "valid")
    y = np.minimum(y, p[idx, 1]); w = np.clip((C["S0"] - sj) / 8.0, 0, 1); w = w * w * (3 - 2 * w); y = p[idx, 1] + w * (y - p[idx, 1])
    # 坂の終わりは、その先の地上の路面（端の 1〜3m 先の中央値）へ 12m でなじませる
    te = t[-1]; ce = [v for dd in (1.0, 2.0, 3.0) for lat in (cr - 2, cr, cr + 2) for v in LT.surf_at(RT, p[-1, 0] + te[0] * dd + u[-1, 0] * lat, p[-1, 2] + te[1] * dd + u[-1, 1] * lat) if v < y[-1] + 1.0]
    if ce: w2 = np.clip(1 - sj / 12.0, 0, 1); w2 = w2 * w2 * (3 - 2 * w2); y = y + w2 * (float(np.median(ce)) - y[-1])
    Pr[:, 1] = y
    pier = []; last = -1e9
    for j in range(2, len(idx) - 2):
        if y[j] - B["d"] - g[j] / 100 > 2.5 and (C["S0"] - sj[j]) - last >= C["PIER"]: pier.append(j); last = C["S0"] - sj[j]
    ramp = entry(Pr, hrv, hrv, pier, 1)
    ramp["pier"] = []; ramp["fill"] = 3; ramp["tol"] = 2.5   # tol: 坂の範囲に張り出した本線の PLATEAU の路面（坂より 1.5〜2.5m 高い）も坂の高さへ寄せ、縁から地面までの壁を立てない   # 盛土の坂: 地面を床版の厚みぶん掘り下げない（アプリ BridgeKit.clampGround）
    # 元の床版は継ぎ目まで
    m = i0 + 1
    B["p"] = B["p"][:m * 3]
    for key in ("wl", "wr", "g", "sl", "sr", "ol", "or"): B[key] = B[key][:m]
    B["pier"] = [i for i in B["pier"] if i < m - 1]; B["na"] = (B.get("na", 0) | 2); B["split"] = [len(J["b"]), len(J["b"]) + 1]
    J["b"] += [strip, ramp]
    json.dump(J, open(fp, "w"), ensure_ascii=False, separators=(",", ":"))
    # 帯の端の先に 1 かけらだけ残る PLATEAU の欄干（前後は床版の範囲で消える）を消す
    if C.get("kill_brail"):
        BT, CL = LT.raw_tris(DATA, C["kill_brail"], layers=("brail",)); nb = 0
        for lay, key, k, killed, P in BT:
            if not killed: CL["chunks"].setdefault(key, []).append(int(k)); nb += 1
        json.dump(CL, open(os.path.join(DATA, "clear.json"), "w"), separators=(",", ":")); print("old railing triangles killed", nb)
    print("split BK%d at i=%d (%.0f m from the end): strip BK%d (%.1f..%.1f m), ramp BK%d (%.1f..%.1f m, y %.2f -> %.2f, piers %s)" % (
        C["k"], i0, se[i0], len(J["b"]) - 2, M, wl.mean(), len(J["b"]) - 1, R, float(RLv[-1]), y[0], y[-1], pier))
    print("ramp y:", [round(float(v), 2) for v in y[::5]])


if __name__ == "__main__":
    main()
