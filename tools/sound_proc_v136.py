# v136: バスの上級者モードの効果音。Freesound の CC0 素材（プレビュー mp3）を切り出し・ループ化・音量合わせして sfx/bx_*.wav に書き出す
# 使い方: python3 tools/sound_proc_v136.py <mp3 の置き場（<id>.mp3）> [出力先]
#   mp3 は https://cdn.freesound.org/previews/<id の上 3 桁>/<id>_<user id>-hq.mp3（下の SRC の URL）から取得
# 中身は波形・スペクトルの解析で切り出し位置を決めた（聞いて確かめたものではない）
import subprocess, numpy as np, wave, os, sys
U = sys.argv[1]
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(__file__), '..', 'sfx')
SRC = {  # id: (作者, 題名, URL)
  453739: ('kyles', 'auto int key in ignition clicks switch button', 'https://cdn.freesound.org/previews/453/453739_612689-hq.mp3'),
  384412: ('Caitlin_100', 'Turning off engine & removing the car key', 'https://cdn.freesound.org/previews/384/384412_5407590-hq.mp3'),
  455736: ('kyles', 'delivery truck engine start close and idle', 'https://cdn.freesound.org/previews/455/455736_612689-hq.mp3'),
  379389: ('13FPanska_Sychra_Petr', 'bus_engine_shutdown_inside', 'https://cdn.freesound.org/previews/379/379389_7024255-hq.mp3'),
  801435: ('okpato123', 'air brake sound effect', 'https://cdn.freesound.org/previews/801/801435_17244242-hq.mp3'),
  825463: ('buzkill', 'Cement Mixer Truck Air Brake', 'https://cdn.freesound.org/previews/825/825463_17172870-hq.mp3'),
  504865: ('rabbydaw', 'air_brakes_loud_fade_out', 'https://cdn.freesound.org/previews/504/504865_7708176-hq.mp3'),
  457294: ('brunoboselli', 'Air (or steam) pressure release', 'https://cdn.freesound.org/previews/457/457294_300738-hq.mp3'),
  630543: ('mincedbeats', 'Classic Car Ford Mustang Gear Stick', 'https://cdn.freesound.org/previews/630/630543_723858-hq.mp3'),
  319500: ('trainyourworld', 'Gear Grind_Crash_5 Secs', 'https://cdn.freesound.org/previews/319/319500_5417584-hq.mp3'),
  123016: ('j1987', 'carclutch2', 'https://cdn.freesound.org/previews/123/123016_367313-hq.mp3'),
  490543: ('alaskajf', 'Hazard Lights - 2012 Toyota Tacoma', 'https://cdn.freesound.org/previews/490/490543_2266926-hq.mp3'),
  461675: ('15HPanska_Ruttner_Jan', '02 Seatbelt', 'https://cdn.freesound.org/previews/461/461675_9679617-hq.mp3'),
  556636: ('cookies+policy', 'Toggle switch On Off', 'https://cdn.freesound.org/previews/556/556636_10713160-hq.mp3'),
  384701: ('bassmosphere', 'Relay and loud click', 'https://cdn.freesound.org/previews/384/384701_1067129-hq.mp3'),
  379372: ('13FPanska_Sychra_Petr', 'bus_door_opening', 'https://cdn.freesound.org/previews/379/379372_7024255-hq.mp3'),
  520753: ('am7', 'Bus Closing Door', 'https://cdn.freesound.org/previews/520/520753_7919821-hq.mp3'),
  379375: ('13FPanska_Sychra_Petr', 'bus_door_alarm', 'https://cdn.freesound.org/previews/379/379375_7024255-hq.mp3'),
  869854: ('fnakez', 'Buzzer', 'https://cdn.freesound.org/previews/869/869854_14599654-hq.mp3'),
  364848: ('RutgerMuller', 'Japan Kashiwa Shrine Dropping Coins in Donation Box', 'https://cdn.freesound.org/previews/364/364848_179538-hq.mp3'),
  339133: ('IndigoRay', 'Beep Touch', 'https://cdn.freesound.org/previews/339/339133_2887210-hq.mp3'),
  178713: ('micadoe', 'Ticket validator', 'https://cdn.freesound.org/previews/178/178713_2235045-hq.mp3'),
  674352: ('Aleksanterisuuri', 'Bus stop button', 'https://cdn.freesound.org/previews/674/674352_10693402-hq.mp3'),
}
def load(i, sr):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(U, '%d.mp3' % i), '-ac', '1', '-ar', str(sr), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)
def seg(x, sr, a, b): return x[int(a * sr):int(b * sr)]
def loopify(x, sr, L):
    n = int(L * sr); t = np.linspace(0, 1, n)
    return np.concatenate([x[n:-n], x[-n:] * np.cos(t * np.pi / 2) + x[:n] * np.sin(t * np.pi / 2)])
def fades(x, sr, a, b):
    y = x.copy(); na, nb = int(a * sr), int(b * sr)
    if na: y[:na] *= np.linspace(0, 1, na)
    if nb: y[-nb:] *= np.linspace(1, 0, nb) ** 1.5
    return y
def hp(x, sr, f):
    from scipy.signal import butter, sosfiltfilt
    return sosfiltfilt(butter(2, f, 'highpass', fs=sr, output='sos'), x)
def rms_db(x): return 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-12)
def peak_db(x): return 20 * np.log10(np.max(np.abs(x)) + 1e-12)
def write(name, x, sr, peak):   # 一発の音はピークで合わせる（短い音の大きさの揃え方。再生の音量はアプリで決める）
    x = x - np.mean(x); y = x * 10 ** ((peak - peak_db(x)) / 20)
    with wave.open(os.path.join(OUT, name), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes((np.clip(y, -1, 1) * 32767).astype('<i2').tobytes())
    print('%-20s %5.2fs rms %.1f peak %.1f' % (name, len(y) / sr, rms_db(y), peak_db(y)))
def one(name, i, a, b, fi=0.004, fo=0.05, sr=32000, hpf=40, peak=-3.0):
    x = hp(load(i, sr), sr, hpf); write(name, fades(seg(x, sr, a, b), sr, fi, fo), sr, peak)
S = 32000
# 鍵: 差し込んで ON へ回す「カチャ・カチッ」/ OFF の「カチッ」
one('bx_key_on.wav', 453739, 0.0, 0.85, fo=0.08)
one('bx_key_off.wav', 384412, 0.62, 1.05, fo=0.08, peak=-6)
# セル（スターター）: 0.30〜1.02 秒の回り続ける部分をループに / 始動（1.03 秒で掛かり、吹け上がってアイドルへ）
x = hp(load(455736, S), S, 30); write('bx_crank.wav', loopify(seg(x, S, 0.28, 1.04), S, 0.12), S, -4)
write('bx_catch.wav', fades(seg(x, S, 1.02, 3.2), S, 0.01, 0.9), S, -3)
# エンジン停止（バスの車内で録った、アイドルが止まっていく音）
one('bx_shutdown.wav', 379389, 0.0, 2.55, fi=0.05, fo=0.3, hpf=30)
# 空気の音: パーキングブレーキを掛ける「プシュッ」/ 解除の「シュッ」/ エアドライヤーの排気 / ニーリング（下げる・戻す）
one('bx_pb_on.wav', 801435, 0.985, 1.56, fi=0.002, fo=0.12)
one('bx_pb_off.wav', 504865, 0.0, 1.25, fi=0.002, fo=0.5, peak=-5)
one('bx_purge.wav', 825463, 1.70, 2.95, fi=0.002, fo=0.5, peak=-4)
one('bx_kneel_dn.wav', 457294, 0.0, 4.4, fi=0.01, fo=1.2, peak=-4)
one('bx_kneel_up.wav', 504865, 0.9, 3.6, fi=0.25, fo=0.6, peak=-9)
# 変速レバーが入る「ガコッ」2 種類 / ギア鳴り / クラッチペダル
one('bx_lever1.wav', 630543, 0.20, 1.20, fo=0.25)
one('bx_lever2.wav', 630543, 1.55, 2.45, fo=0.25)
one('bx_grind.wav', 319500, 0.68, 1.50, fi=0.01, fo=0.12, peak=-5)
one('bx_clutch.wav', 123016, 0.05, 0.78, fi=0.01, fo=0.12, peak=-6)
# ウインカー・ハザードのリレー（1 回の「カチ」）/ シートベルト / スイッチ / 重いスイッチ（継電器）
one('bx_tick.wav', 490543, 0.125, 0.33, fi=0.001, fo=0.06)
one('bx_belt.wav', 461675, 0.30, 1.05, fo=0.1)
one('bx_sw_on.wav', 556636, 0.04, 0.32, fi=0.002, fo=0.08)
one('bx_sw_off.wav', 556636, 0.42, 0.61, fi=0.002, fo=0.06)
one('bx_relay.wav', 384701, 0.0, 0.58, fi=0.002, fo=0.15, peak=-6)
# 中扉（引戸）の開く音・閉まる「ドン」/ 扉の警報音（ピポ ピポ）
one('bx_mdoor_open.wav', 379372, 0.0, 2.0, fo=0.12)
one('bx_mdoor_close.wav', 520753, 4.95, 5.85, fi=0.02, fo=0.2)
one('bx_door_warn.wav', 379375, 0.0, 1.04, fi=0.01, fo=0.08, peak=-6)
# 空気圧の低下などの警報ブザー（ループ）
x = hp(load(869854, S), S, 60); write('bx_buzzer.wav', loopify(seg(x, S, 0.15, 1.35), S, 0.05), S, -8)
# 運賃箱に硬貨が落ちる音 / IC カードの「ピッ」/ 整理券の発券 / 降車ボタンのチャイム
one('bx_coin.wav', 364848, 0.0, 0.95, fo=0.15, peak=-5)
one('bx_ic.wav', 339133, 0.0, 0.25, fi=0.002, fo=0.05, peak=-8)
one('bx_ticket.wav', 178713, 0.0, 0.75, fi=0.002, fo=0.3, peak=-7)
one('bx_chime.wav', 674352, 4.43, 5.35, fi=0.01, fo=0.3, hpf=300, peak=-5)
