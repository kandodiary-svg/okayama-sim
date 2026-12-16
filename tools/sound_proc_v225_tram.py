# v225: 路面電車の走行音（制作者が用意した streetcar_*.ogg。出典: 月本國「てつおん素材 ～Advance～」路面電車（吊り掛け駆動）
#   https://gepponkoku.nation.jp/tetsuon/advance.html 「用途や開発環境を問わず、誰でも御自由に御利用になれます」「加工二次配布もOKです」）
# 素材は「止まる→ゆっくり（slow）→中速（middle）→高速（top）」の段階ごとのループと、段階の間をつなぐ録音の組。
# 中身は聞いて確かめたものではなく、波形とスペクトルから推定した:
#   サイトの説明: slow_a = 低速を保つ（力行）/ slow_i = 低速の惰行 / middle = 中速 / top = 高速の惰行 / top_a-i = 高速を保つ（力行）
#   top_a-i の前半（約 810Hz のモーター音）を力行のうなりとして使う / go-slow = 発車 / slow-stop = 低速からの停車（最後に減速して止まる）
# 使い方: python3 tools/sound_proc_v225_tram.py <ogg のあるフォルダ> [書き出し先]
import subprocess, numpy as np, wave, os, sys
U = sys.argv[1]
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(__file__), '..', 'sfx')
SR = 32000
def find(name):   # アップロードで付いた先頭の id・末尾の「 (2)」「__2_」は無視して名前がちょうど一致するもの
    import re
    for f in sorted(os.listdir(U)):
        m = re.match(r'^(?:[0-9a-f]{8}-)?streetcar_(.+?)(?:\s*\(\d+\)|__\d+_)?\.ogg$', f)
        if m and m.group(1) == name: return os.path.join(U, f)
    raise SystemExit('missing ' + name)
def load(name):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', find(name), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)
def seg(x, a, b): return x[int(a * SR):int(b * SR)]
def loopify(x, L):
    n = int(L * SR); t = np.linspace(0, 1, n)
    return np.concatenate([x[n:-n], x[-n:] * np.cos(t * np.pi / 2) + x[:n] * np.sin(t * np.pi / 2)])
def fades(x, a, b):
    y = x.copy(); na, nb = int(a * SR), int(b * SR)
    if na: y[:na] *= np.linspace(0, 1, na)
    if nb: y[-nb:] *= np.linspace(1, 0, nb)
    return y
def rms_db(x): return 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-12)
def write(name, x, target):
    x = x - np.mean(x); y = x * 10 ** ((target - rms_db(x)) / 20)
    pk = 20 * np.log10(np.max(np.abs(y)) + 1e-12)
    if pk > -2.0: y *= 10 ** ((-2.0 - pk) / 20)
    with wave.open(os.path.join(OUT, name), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(y, -1, 1) * 32767).astype('<i2').tobytes())
    print('%-14s %5.2fs rms %.1f' % (name, len(y) / SR, rms_db(y)))
# 段階ごとのループ（どれも元の音量はほぼ同じなので、同じ大きさにそろえる）
write('tr_coast.wav', loopify(load('slow_i'), 0.2), -20)     # 惰行・低い転動音
write('tr_slow.wav',  loopify(load('slow_a'), 0.2), -20)     # 低速の力行
write('tr_mid.wav',   loopify(load('middle'), 0.2), -20)     # 中速
write('tr_top.wav',   loopify(load('top'), 0.15), -20)       # 高速
write('tr_whine.wav', loopify(seg(load('top_a-i'), 0.3, 3.4), 0.2), -20)   # 高速の力行（モーター音）
# 一発再生
write('tr_go.wav',   fades(seg(load('go-slow'), 0.0, 7.0), 0.01, 2.0), -20)       # 発車
write('tr_bell.wav', fades(load('bell'), 0.002, 0.2), -20)                       # ベル（降車ボタン）
write('tr_stop.wav', fades(seg(load('slow-stop'), 2.8, 7.0), 0.4, 0.15), -20)    # 低速から止まるまで
