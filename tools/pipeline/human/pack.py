"""Pack baked HumanKit characters into data/human/ for the app.
usage: pack.py <bake_out_dir> <dest_dir> name1 name2 ...
Per character: h_<name>.bin (LODs + anim), h_<name>.webp (atlas 2048x1024), h_<name>_s.webp (1024x512).
humans.json: bones, parents, clips, characters (offsets)."""
import sys, os, json, numpy as np
from PIL import Image
src, dst, names = sys.argv[1], sys.argv[2], sys.argv[3:]
os.makedirs(dst, exist_ok=True)
PART_CODE = {"body": 0, "cloth": 1, "shoes": 2, "hair": 3, "brow": 4, "eyes": 5, "bottom": 6, "glasses": 7}
out = {"chars": []}
def fill_holes(a):
    """透明なところを周りの色でうめる（縮小したときに袖口などへ白・黒がにじまないように）"""
    m = (a[..., 3] > 127).astype(np.float32)
    if m.all() or not m.any(): return a
    rgb = a[..., :3] * m[..., None]; lv = [(rgb, m)]
    while min(lv[-1][1].shape) > 2:
        r, w = lv[-1]; h2, w2 = r.shape[0] // 2 * 2, r.shape[1] // 2 * 2
        r = r[:h2, :w2].reshape(h2 // 2, 2, w2 // 2, 2, 3).sum((1, 3)); w = w[:h2, :w2].reshape(h2 // 2, 2, w2 // 2, 2).sum((1, 3))
        lv.append((r, w))
    col = lv[-1][0] / np.maximum(lv[-1][1], 1e-6)[..., None]
    for r, w in reversed(lv[:-1]):
        up = np.repeat(np.repeat(col, 2, 0), 2, 1)
        H, W = w.shape; full = np.zeros((H, W, 3), np.float32); full[:up.shape[0], :up.shape[1]] = up[:H, :W]
        if up.shape[0] < H: full[up.shape[0]:] = full[up.shape[0] - 1]
        if up.shape[1] < W: full[:, up.shape[1]:] = full[:, up.shape[1] - 1:up.shape[1]]
        own = r / np.maximum(w, 1e-6)[..., None]; k = np.clip(w, 0, 1)[..., None]
        col = own * k + full * (1 - k)
    out = a.copy(); out[..., :3] = np.where(m[..., None] > 0, a[..., :3], col); return out

for name in names:
    d = os.path.join(src, name); meta = json.load(open(os.path.join(d, "meta.json")))
    parts = meta["parts"]
    # --- atlas layout: body 1024 cell at left, others 512 cells (brow/eyes 512x256) on the right
    big = [q for q in parts if q["part"] not in ("body", "brow", "eyes")]
    ncell = len(big) + 1                      # + one cell split for brows / eyes
    ncol = (ncell + 1) // 2; AW = 1024 + 512 * ncol; AH = 1024
    free = [(1024 + 512 * (k // 2), 512 * (k % 2)) for k in range(ncol * 2)]
    cells = []; half = []
    for p in parts:
        if p["part"] == "body": cells.append((0, 0, 1024, 1024)); continue
        if p["part"] in ("brow", "eyes"):
            if not half:
                x, y = free.pop(); half = [(x, y, 512, 256), (x, y + 256, 512, 256)]
            cells.append(half.pop(0)); continue
        x, y = free.pop(0); cells.append((x, y, 512, 512))
    atlas = Image.new("RGBA", (AW, AH), (0, 0, 0, 0))
    HC = {"dark": (0.30, 0.25, 0.22), "brown": (0.52, 0.40, 0.31), "grey": (0.78, 0.77, 0.76), "black": (0.2, 0.18, 0.17)}[meta.get("hairCol", "dark")]
    for p, (x, y, w, h) in zip(parts, cells):
        im = Image.open(p["img"]).convert("RGBA").resize((w, h), Image.LANCZOS)
        a = np.array(im).astype(np.float32)
        dc = p.get("dcol") or [1, 1, 1]
        if p["part"] in ("cloth", "bottom", "shoes") and min(dc) > 0.05:   # 素材の基本色（mhmat の diffuseColor）
            for c in range(3): a[..., c] *= min(1.0, dc[c] / max(dc) * (0.85 + 0.15 * max(dc)))
        if p["part"] in ("body", "cloth", "shoes", "eyes", "bottom"): a = fill_holes(a); a[..., 3] = 255
        if p["part"] in ("hair", "brow"):     # 髪は黒〜こげ茶（灰）に: 明るさだけ残して色を付け直す
            L = (a[..., 0] * 0.3 + a[..., 1] * 0.59 + a[..., 2] * 0.11) / 255.0
            L = L / max(0.05, np.percentile(L[a[..., 3] > 128], 90) if (a[..., 3] > 128).any() else 1.0)
            L = np.clip(L, 0, 1.3) ** 1.1
            for c in range(3): a[..., c] = np.clip(L * HC[c] * 255, 0, 255)
        atlas.paste(Image.fromarray(a.astype(np.uint8)), (x, y))
    # bleed: fill empty transparent texels of opaque cells' borders is unnecessary (cells are full)
    atlas.save(os.path.join(dst, f"h_{name}.webp"), "WEBP", quality=88, method=6)
    atlas.resize((AW // 2, AH // 2), Image.LANCZOS).save(os.path.join(dst, f"h_{name}_s.webp"), "WEBP", quality=85, method=6)
    blobs = []; lods = []; off = 0
    def put(arr):
        global off
        b = arr.tobytes(); pad = (-len(b)) % 4; blobs.append(b + b"\0" * pad); o = off; off_add = len(b) + pad
        return o, off_add
    cur = 0
    for li in range(len(meta["lods"])):
        z = np.load(os.path.join(d, f"lod{li}.npz"))
        P, N, UV, J, W, PT, I = z["P"], z["N"], z["UV"], z["J"], z["W"], z["PT"], z["I"]
        uv = UV.copy()
        if (uv.min() < -0.01) or (uv.max() > 1.01): print("warn uv range", name, li, uv.min(), uv.max())
        uv = np.clip(uv, 0, 1)
        A = np.zeros_like(uv)
        for oi, (x, y, w, h) in enumerate(cells):
            m = PT == oi
            # half-texel inset so bilinear filtering never reads the next cell
            u = uv[m, 0] * (w - 1) + 0.5; v = (1 - uv[m, 1]) * (h - 1) + 0.5
            A[m, 0] = (x + u) / AW; A[m, 1] = 1 - (y + v) / AH
        code = np.array([PART_CODE[parts[i]["part"]] for i in PT], np.int8)
        nrm = np.concatenate([np.clip(np.round(N * 127), -127, 127).astype(np.int8), code[:, None]], 1)
        uvq = np.round(A * 65535).astype(np.uint16)
        Wq = np.round(W * 255).astype(np.int32); Wq[:, 0] += 255 - Wq.sum(1); Wq = np.clip(Wq, 0, 255).astype(np.uint8)
        idx = I.astype(np.uint16) if len(P) < 65536 else I.astype(np.uint32)
        rec = {"v": int(len(P)), "i": int(len(I)), "i32": bool(idx.dtype == np.uint32)}
        for k, arr in (("pos", P.astype(np.float32)), ("nrm", nrm), ("uv", uvq), ("j", J.astype(np.uint8)), ("w", Wq), ("idx", idx)):
            b = arr.tobytes(); pad = (-len(b)) % 4; rec[k] = cur; blobs.append(b + b"\0" * pad); cur += len(b) + pad
        lods.append(rec)
    anim = np.fromfile(os.path.join(d, "anim.bin"), np.float16)
    animOff = cur; b = anim.tobytes(); blobs.append(b); cur += len(b)
    open(os.path.join(dst, f"h_{name}.bin"), "wb").write(b"".join(blobs))
    out["bones"] = meta["bones"]; out["parents"] = meta["parents"]; out["fps"] = meta["fps"]; out["clips"] = meta["clips"]; out["rows"] = meta["rows"]
    # 服の素材がほぼ白・灰（彩度が低い）なら色を付け替えてよい
    tintable = False
    for p_, (x, y, w, h) in zip(parts, cells):
        if p_["part"] == "cloth":
            c = np.array(atlas.crop((x, y, x + w, y + h)).convert("RGB")).reshape(-1, 3).astype(np.float32) / 255
            mx = c.max(1); mn = c.min(1); sat = np.where(mx > 0.05, (mx - mn) / np.maximum(mx, 1e-3), 0)
            tintable = bool(np.median(sat) < 0.12 and np.median(mx) > 0.35)
    out["chars"].append({"tintable": tintable, "name": name, "height": meta["height"], "lods": lods, "aw": AW, "anim": animOff, "bytes": cur, "clips": meta["clips"], "rest": meta["rest"], "sex": meta.get("sex"), "tags": meta.get("tags", [])})
    print(name, cur, lods)
json.dump(out, open(os.path.join(dst, "humans.json"), "w"), separators=(",", ":"))
