# v225: 制作者が用意した効果音ラボの音（mp3 10 本。https://soundeffect-lab.info/ ・利用規約: 無料・改変可・出典表示は任意）
# 10 本のうち 6 本（走行中2・発車2・電車のブレーキ・ドアが開く1・通過2・通過3）は v47 で入れた音と同じ録音だったので作り直さない。
# 新しく使うのは 3 本: 停車中（止まっている間の床下の機器の音）・発車1（2 種類目の発車音）・蒸気噴出（空気ブレーキの「プシュー」）。
# 走行中1 は途中で音量が大きく上下する（減速と再加速を含むと推定）ため使わない。中身は聞いて確かめたものではなく、波形とスペクトルから推定した
# 使い方: python3 tools/sound_proc_v225.py <mp3 のあるフォルダ> [書き出し先]
import subprocess, numpy as np, wave, os, sys, math
U = sys.argv[1]
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(__file__), '..', 'sfx')
def find(prefix):
    for f in os.listdir(U):
        if f.startswith(prefix) and f.endswith('.mp3'): return os.path.join(U, f)
    raise SystemExit('missing ' + prefix)
def load(prefix, sr):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', find(prefix), '-ac', '1', '-ar', str(sr), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)
def seg(x, sr, a, b): return x[int(a * sr):int(b * sr)]
def loopify(x, sr, L):
    n = int(L * sr); t = np.linspace(0, 1, n)
    return np.concatenate([x[n:-n], x[-n:] * np.cos(t * np.pi / 2) + x[:n] * np.sin(t * np.pi / 2)])
def fades(x, sr, a, b):
    y = x.copy(); na, nb = int(a * sr), int(b * sr)
    if na: y[:na] *= np.linspace(0, 1, na)
    if nb: y[-nb:] *= np.linspace(1, 0, nb)
    return y
def hp(x, sr, f):   # 2 次バターワースのハイパスを前後 2 回（位相ずれなし）
    w = math.tan(math.pi * f / sr); k = 1 / (1 + math.sqrt(2) * w + w * w)
    b = [k, -2 * k, k]; a1 = 2 * (w * w - 1) * k; a2 = (1 - math.sqrt(2) * w + w * w) * k
    def run(s):
        y = np.zeros_like(s); x1 = x2 = y1 = y2 = 0.0
        for i, v in enumerate(s):
            o = b[0] * v + b[1] * x1 + b[2] * x2 - a1 * y1 - a2 * y2; x2, x1, y2, y1 = x1, v, y1, o; y[i] = o
        return y
    return run(run(x)[::-1])[::-1]
def rms_db(x): return 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-12)
def write(name, x, sr, target, ref=None):
    x = x - np.mean(x); r = rms_db(ref if ref is not None else x); y = x * 10 ** ((target - r) / 20)
    pk = 20 * np.log10(np.max(np.abs(y)) + 1e-12)
    if pk > -2.0: y *= 10 ** ((-2.0 - pk) / 20)
    with wave.open(os.path.join(OUT, name), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes((np.clip(y, -1, 1) * 32767).astype('<i2').tobytes())
    print('%-14s %5.1fs rms %.1f peak %.1f' % (name, len(y) / sr, rms_db(y), 20 * np.log10(np.max(np.abs(y)) + 1e-12)))
S = 32000; L = 24000
# 停車中（42fd634e: 最初の 3 秒は空気の音、その後は 230Hz の一定の唸り）→ 止まっている間のループ
x = hp(load('42fd634e', L), L, 40); write('jr_idle.wav', loopify(seg(x, L, 3.2, 16.4), L, 1.5), L, -24)
# 発車1（6545b082: 27 秒。最初の 2 秒にブレーキを緩める音、その後モーター音が上がって走行）→ 一発再生。終わりは 3 秒かけて消す
x = hp(load('6545b082', L), L, 30); y = fades(seg(x, L, 0.3, 22.0), L, 0.08, 3.0); write('depart2.wav', y, L, -17, ref=seg(y, L, 4.0, 12.0))
# 蒸気噴出（a9950168: 1.5 秒。8kHz 中心の「プシュー」）→ 在来線の空気ブレーキの音
x = hp(load('a9950168', S), S, 80); y = fades(x, S, 0.004, 0.3); write('jr_air.wav', y, S, -20)
