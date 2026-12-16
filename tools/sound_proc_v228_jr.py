# v228: 在来線の車内録音（制作者が用意した月本國「てつおん素材 ～Advance～」の 115系・701系 IGBT・キハ110系）
#   出典: https://gepponkoku.nation.jp/tetsuon/advance.html （配布元の案内: 用途を問わず利用でき、加工・二次配布も可）
# 115系 → ゲームの 115系、701系 IGBT → 227系・223系の代わり、キハ110系 → キハ47 の代わり。
# 素材の作り: 「NN」= その速さを保つ短いループ（50m ぶんの長さ）、「A-B」= A km/h から B km/h へ変わる録音
#   （末尾に B km/h のループが付いていて、配布ファイルに埋め込まれたループ開始位置で終わりがわかる）。
#   キハ110系の a = 力行、i = 惰行。中身は聞いて確かめたものではなく、名前・長さ・ループ位置から判断した。
# 使い方: python3 tools/sound_proc_v228_jr.py <zip を展開したフォルダ> [書き出し先]
import subprocess, numpy as np, wave, os, sys, csv, tempfile
U = sys.argv[1]
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(__file__), '..', 'sfx')
SR = 24000
LOOPSTART = {}
for r in csv.DictReader(open(os.path.join(U, 'audio_manifest.csv'), encoding='utf-8-sig')):
    if r['loop_start_seconds_embedded']: LOOPSTART[r['file']] = float(r['loop_start_seconds_embedded'])
def load(rel, rep=0):
    raw = subprocess.run(['ffmpeg', '-v', 'error'] + (['-stream_loop', str(rep)] if rep else []) + ['-i', os.path.join(U, rel), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)
def db(x): return 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-12)
def pcm(y): return (np.clip(y, -1, 1) * 32767).astype('<i2').tobytes()
def loop(name, rel, gdb):   # 短いループはそのまま（配布元で継ぎ目なしに作られている）。音量だけ変える
    # 3 回つないでから変換し、まん中の 1 回ぶんを使う（変換で端がにじんで継ぎ目が鳴らないように）
    n = len(load(rel)); y = load(rel, 2)[n:2 * n] * 10 ** (gdb / 20)
    with wave.open(os.path.join(OUT, name + '.wav'), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm(y))
    print('%-12s loop %5.2fs %6.1f dB' % (name, len(y) / SR, db(y)))
def shot(name, rel, gdb, tail=0.6):   # 変わる録音: ループ開始位置の少し後まで使い、最後を消す
    x = load(rel) * 10 ** (gdb / 20)
    end = LOOPSTART.get(rel)
    if end is not None: x = x[:min(len(x), int((end + tail) * SR))]
    nf = int(min(tail, 0.6) * SR); x[-nf:] *= np.linspace(1, 0, nf); x[:int(0.004 * SR)] *= np.linspace(0, 1, int(0.004 * SR))
    pk = np.max(np.abs(x))
    if pk > 0.89: x *= 0.89 / pk
    with tempfile.NamedTemporaryFile(suffix='.wav') as tf:
        with wave.open(tf.name, 'wb') as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm(x))
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tf.name, '-c:a', 'libmp3lame', '-b:a', '80k', os.path.join(OUT, name + '.mp3')], check=True)
    print('%-12s shot %5.2fs %6.1f dB' % (name, len(x) / SR, db(x)))
G1, GD = -4.0, 0.0     # 115系・701系はループが約 -16dB、キハ110系は約 -21dB。ほかの録音（約 -20dB）にそろえる
# 115系
for v in (60, 70, 80, 90, 100): loop('y_%d' % v, '115/115_%d.ogg' % v, G1)
loop('y_30', '115/115_30j.ogg', G1)                         # 30km/h は継目入りしかない
shot('y_0_80', '115/115_0-80j.ogg', G1); shot('y_80_90', '115/115_80-90.ogg', G1); shot('y_90_100', '115/115_90-100.ogg', G1)
shot('y_80_0', '115/115_80-0.ogg', G1); shot('y_90_80', '115/115_90-80j.ogg', G1); shot('y_100_90', '115/115_100-90.ogg', G1)
loop('y_stn', '115_shared_SE/stn_aircon2.ogg', G1 + 10)     # 停車中の冷房（元が小さい）
shot('y_door', '115_shared_SE/door2_auto.ogg', G1, 0.4); shot('y_horn', '115/[SE]115_whistle.ogg', G1, 0.05)
# 701系 IGBT（227系・223系の代わり）
loop('v_mid', '701_IGBT/701igbt_mid.ogg', G1); loop('v_top', '701_IGBT/701igbt_top.ogg', G1)
shot('v_go_mid', '701_IGBT/701igbt_go-mid.ogg', G1); shot('v_mid_top', '701_IGBT/701igbt_mid-top.ogg', G1)
shot('v_mid_stop', '701_IGBT/701igbt_mid-stop.ogg', G1); shot('v_top_mid', '701_IGBT/701igbt_top-mid.ogg', G1)
shot('v_door', '701_IGBT/701_chime-door.ogg', G1, 0.4); shot('v_horn', '701_IGBT/[SE]701_whistle.ogg', G1, 0.05)
# キハ110系（キハ47 の代わり）
for v in (60, 65, 70, 75, 80, 85, 90): loop('d_%di' % v, 'KiHa110/dc110_%di.ogg' % v, GD)
for v in (70, 80, 85, 90): loop('d_%da' % v, 'KiHa110/dc110_%da.ogg' % v, GD)
shot('d_go_70', 'KiHa110/dc110_go-70a.ogg', GD); shot('d_70_90', 'KiHa110/dc110_70-90a.ogg', GD); shot('d_stop', 'KiHa110/dc110_stop.ogg', GD)
loop('d_stn', 'KiHa110/dc110_stn.ogg', GD)
shot('d_door', 'KiHa110/dc110_door.ogg', GD, 0.3); shot('d_horn', 'KiHa110/dc110_whistle.ogg', GD, 0.05)
