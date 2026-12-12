"""v148: 集めた画素 → 建物ごとの屋根の色（0..255 RGB）。木（緑）・影・白飛びを除き、もやを取り、色を少し濃く"""
import numpy as np
def estimate(pix, seed=0, flat=False):
    p = pix.astype(float); r, g, b = p[:, 0], p[:, 1], p[:, 2]; lum = 0.3 * r + 0.59 * g + 0.11 * b
    veg = (g > r + 4) & (g > b + 2) & (g - np.minimum(r, b) > 10)
    ok = ~veg & (lum > 35) & (lum < 245)
    rng = np.random.default_rng(seed)
    if ok.sum() < max(5, 0.3 * len(p)):
        # 木に隠れた屋根: よくある屋根の色（いぶし瓦・スレート・茶）から
        pal = np.array([[70, 72, 76], [88, 86, 84], [96, 78, 64], [60, 62, 66]], float)
        if flat: return np.array([150, 150, 146.0]), 0   # 平らな屋上（コンクリート・防水の灰色）
        return pal[rng.integers(len(pal))], 0
    q = p[ok]; ql = lum[ok]
    lo, hi = np.percentile(ql, [15, 85]); m = (ql >= lo) & (ql <= hi)
    c = np.median(q[m] if m.sum() >= 3 else q, 0)
    c = c * np.array([1.0, 0.985, 1.02])   # 航空写真の緑・黄みを取る（灰色の屋根の平均から）
    # もや取り（航空写真は空気の青白い光が足されている）
    A = np.array([38, 42, 48.0]); c = np.clip((c - A) / (1 - A / 255), 0, 255)
    L = c @ [0.3, 0.59, 0.11]
    ch = np.abs(c - L).max()
    c = L + (c - L) * (0.55 if ch < 14 else 1.25)   # 灰色はより灰色に、色のある屋根（赤・青・茶）は少し濃く
    if flat: c = c * 0.9   # 平らな屋上は写真で日が当たって明るく写る分を少し戻す（画面で日が当たるので二重に明るくなる）
    return np.clip(c, 0, 255), 1
