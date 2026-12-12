#!/usr/bin/env python3
"""v149: 駅の放送の音（接近メロディ・発車メロディ・発車ベル・ブザー）を合成して sfx/st_*.mp3 に書き出す。

著作権について:
  ・「桃太郎」（岡野貞一 作曲、1911 年。作曲者は 1941 年没）と「線路は続くよどこまでも」（アメリカ民謡
    "I've Been Working on the Railroad"）は著作権の切れた旋律。編曲・音色はここで作ったもの。
  ・それ以外（新幹線の発車メロディ・接近チャイム・1 番のりば・瀬戸大橋線のりば・入線メロディ・小さな駅の接近チャイム）は
    この作品のためのオリジナル。実在の駅メロディ（銀河鉄道999・いい日旅立ち・瀬戸の花嫁・JR の標準メロディなど）や
    その録音は使っていない。鳴る場面・長さ・順番だけを実物に合わせている。
  ・ブザー・ベルは単純な電子音（周波数・断続のしかただけを実物の録音の分析に合わせた）。

使い方: python3 tools/sound_station_v149.py   （numpy と ffmpeg が要る）
"""
import numpy as np, subprocess, os, sys

SR = 44100
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "sfx")
rng = np.random.default_rng(149)

NOTE = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}
def hz(n):
    """'C#5' → 周波数"""
    p = NOTE[n[0]]; i = 1
    while i < len(n) and n[i] in "#b": p += 1 if n[i] == "#" else -1; i += 1
    o = int(n[i:])
    return 440.0 * 2 ** ((p + 12 * (o + 1) - 69) / 12)

def env_adsr(n, a, d, s, r, sus_len):
    """a,d,r は秒。sus_len は鳴っている長さ（秒）"""
    t = np.arange(n) / SR
    e = np.zeros(n)
    e = np.where(t < a, t / max(a, 1e-4), e)
    m = (t >= a) & (t < a + d); e[m] = 1 - (1 - s) * (t[m] - a) / max(d, 1e-4)
    m = (t >= a + d) & (t < sus_len); e[m] = s
    m = t >= max(sus_len, a + d); e[m] = s * np.exp(-(t[m] - max(sus_len, a + d)) / max(r, 1e-4))
    return e

# ---- 音色 ----
def bell(f, dur, vel=1.0, ratio=3.5, idx=2.2, decay=1.6, tail=1.8):
    """FM のベル（チャイム・ビブラフォン系）"""
    n = int((dur + tail) * SR); t = np.arange(n) / SR
    ie = idx * np.exp(-t / (decay * 0.35))
    mod = ie * np.sin(2 * np.pi * f * ratio * t)
    a = np.exp(-t / decay) * np.minimum(1, t / 0.002)
    rel = np.where(t > dur, np.exp(-(t - dur) / 0.25), 1.0)
    return vel * a * rel * np.sin(2 * np.pi * f * t + mod)

def marimba(f, dur, vel=1.0):
    n = int((dur + 0.6) * SR); t = np.arange(n) / SR
    a = np.exp(-t / 0.45) * np.minimum(1, t / 0.0015)
    x = np.sin(2 * np.pi * f * t) + 0.35 * np.exp(-t / 0.06) * np.sin(2 * np.pi * f * 4.0 * t) + 0.12 * np.sin(2 * np.pi * f * 2 * t)
    rel = np.where(t > dur + 0.05, np.exp(-(t - dur - 0.05) / 0.12), 1.0)
    return vel * a * rel * x

def epiano(f, dur, vel=1.0):
    n = int((dur + 0.9) * SR); t = np.arange(n) / SR
    ie = 1.6 * np.exp(-t / 0.35) + 0.25
    x = np.sin(2 * np.pi * f * t + ie * np.sin(2 * np.pi * f * t)) + 0.2 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t / 0.4)
    e = env_adsr(n, 0.003, 0.6, 0.45, 0.35, dur)
    return vel * e * x

def lead(f, dur, vel=1.0, bright=1.0):
    """明るいシンセのリード（帯域を制限したのこぎり波＋少しの揺れ）"""
    n = int((dur + 0.4) * SR); t = np.arange(n) / SR
    vib = 1 + 0.004 * np.sin(2 * np.pi * 5.5 * t) * np.minimum(1, t / 0.35)
    ph = 2 * np.pi * f * np.cumsum(vib) / SR
    x = np.zeros(n)
    for k in range(1, 14):
        if f * k > 9000: break
        x += (bright ** (k - 1)) * np.sin(k * ph) / k
    x += 0.6 * np.sin(ph + 0.4 * np.sin(2 * ph))  # 芯
    e = env_adsr(n, 0.012, 0.18, 0.7, 0.12, dur)
    return vel * 0.45 * e * x

def bass(f, dur, vel=1.0):
    n = int((dur + 0.25) * SR); t = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * t) + 0.3 * np.sin(4 * np.pi * f * t) + 0.12 * np.sin(6 * np.pi * f * t)
    e = env_adsr(n, 0.006, 0.25, 0.6, 0.08, dur)
    return vel * e * x

def pad(fs, dur, vel=1.0):
    n = int((dur + 0.6) * SR); t = np.arange(n) / SR
    x = np.zeros(n)
    for f in fs:
        for dt in (-0.003, 0.003):
            x += np.sin(2 * np.pi * f * (1 + dt) * t + rng.uniform(0, 6))
    e = env_adsr(n, 0.25, 0.5, 0.8, 0.4, dur)
    return vel * e * x / (2 * len(fs))

def hat(vel=1.0):
    n = int(0.06 * SR); t = np.arange(n) / SR
    x = rng.standard_normal(n); x = np.diff(np.concatenate([[0], x]))  # 高域
    return vel * 0.25 * np.exp(-t / 0.012) * x

def mix(*xs):
    n = max(len(x) for x in xs); y = np.zeros(n)
    for x in xs: y[:len(x)] += x
    return y

def place(buf, x, at):
    i = int(at * SR)
    if i + len(x) > len(buf): x = x[:len(buf) - i]
    buf[i:i + len(x)] += x

# ---- 響き（駅の構内・ホームの屋根の下） ----
def reverb(x, rt=1.4, wet=0.22, pre=0.018, bright=0.5):
    n = int(rt * SR * 1.2); t = np.arange(n) / SR
    ir = rng.standard_normal(n) * np.exp(-6.9 * t / rt)
    # 高い音ほど早く消える
    k = int(0.0015 * SR * (2 - bright)) + 1
    ir = np.convolve(ir, np.ones(k) / k, mode="same")
    ir[: int(pre * SR)] = 0
    ir /= np.sqrt((ir ** 2).sum())
    L = len(x) + n
    N = 1 << int(np.ceil(np.log2(L)))
    y = np.fft.irfft(np.fft.rfft(x, N) * np.fft.rfft(ir, N), N)[:L]
    out = np.zeros(L); out[:len(x)] += x
    return out + wet * y * 0.8

def speaker(x, lo=180, hi=6500):
    """構内放送のスピーカー（低い音・高い音を切る）"""
    N = 1 << int(np.ceil(np.log2(len(x) + 1)))
    X = np.fft.rfft(x, N); f = np.fft.rfftfreq(N, 1 / SR)
    H = 1 / np.sqrt(1 + (lo / np.maximum(f, 1)) ** 4) / np.sqrt(1 + (f / hi) ** 4)
    H *= 1 + 0.25 * np.exp(-((f - 2200) / 900) ** 2)  # 少し前に出る帯域
    return np.fft.irfft(X * H, N)[:len(x)]

def finish(x, name, peak=0.89, fade_in=0.004, fade_out=0.25, trim=True):
    x = np.asarray(x, float)
    if trim:
        thr = np.abs(x).max() * 10 ** (-62 / 20)
        nz = np.nonzero(np.abs(x) > thr)[0]
        if len(nz): x = x[:nz[-1] + 1]
    fi = int(fade_in * SR); fo = int(fade_out * SR)
    if fi: x[:fi] *= np.linspace(0, 1, fi)
    if fo and fo < len(x): x[-fo:] *= np.linspace(1, 0, fo) ** 2
    x = x / (np.abs(x).max() + 1e-9) * peak
    pcm = (np.clip(x, -1, 1) * 32767).astype("<i2").tobytes()
    path = os.path.join(OUT, name + ".mp3")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "s16le", "-ar", str(SR), "-ac", "1", "-i", "-",
                    "-codec:a", "libmp3lame", "-b:a", "96k", path], input=pcm, check=True)
    print(f"{name}.mp3  {len(x)/SR:5.2f} s  {os.path.getsize(path)//1024} KB")
    return len(x) / SR

# ---- 譜面を鳴らす ----
def render_song(mel, chords, bpm, voice="bell", bass_on=True, pad_on=True, hats=False, swing=0.0,
                mel_vel=1.0, oct_double=None, tail=2.0, lead_bright=0.82):
    """mel: [(音名 or None, 拍), …]  chords: [(拍の位置, [音名…], 拍の長さ), …]"""
    spb = 60 / bpm
    total = sum(d for _, d in mel)
    buf = np.zeros(int((total * spb + tail + 1) * SR))
    t = 0.0
    for n, d in mel:
        at = t
        if swing and abs((t % 1) - 0.5) < 1e-6: at = t + swing   # はねるリズム（裏拍を遅らせる）
        if n:
            f = hz(n); dur = d * spb * 0.92
            if voice == "bell": x = bell(f, dur, mel_vel, ratio=3.5, idx=1.6, decay=1.1)
            elif voice == "vib": x = mix(bell(f, dur, mel_vel, ratio=4.0, idx=0.9, decay=1.4), 0.3 * bell(f * 2, dur, mel_vel, ratio=1, idx=0.3, decay=0.5))
            elif voice == "marimba": x = marimba(f, dur, mel_vel)
            elif voice == "ep": x = epiano(f, dur, mel_vel)
            elif voice == "lead": x = mix(lead(f, dur, mel_vel, lead_bright), 0.35 * bell(f * 2, min(dur, 0.4), mel_vel, ratio=3.5, idx=1.2, decay=0.5))
            place(buf, x, at * spb)
            if oct_double:
                place(buf, oct_double[1] * (bell(f * oct_double[0], dur, mel_vel, ratio=3.5, idx=1.0, decay=0.8)), at * spb)
        t += d
    for at, notes, d in chords:
        if pad_on:
            place(buf, 0.55 * pad([hz(n) for n in notes[1:]], d * spb, 1.0), at * spb)
        if bass_on:
            f0 = hz(notes[0])
            steps = int(round(d)) if d >= 1 else 1
            for k in range(steps):
                place(buf, 0.42 * bass(f0 if k % 2 == 0 else f0 * 1.5 if k % 4 == 1 else f0, spb * 0.9), (at + k) * spb)
    if hats:
        for k in range(int(total * 2)):
            place(buf, hat(0.8 if k % 2 else 0.5), (k * 0.5 + (swing if k % 2 else 0)) * spb)
    return buf

def main():
    os.makedirs(OUT, exist_ok=True)
    out = {}

    # ===== 新幹線の発車メロディ（オリジナル）。下り（21・22 番）= 盛り上がる方、上り（23・24 番）= 落ち着いた方 =====
    mel_dn = [("A4", .5), ("D5", .5), ("F#5", 1), ("E5", .5), ("D5", .5), ("E5", 1),
              ("F#5", 1.5), ("A5", .5), ("G5", 1), ("F#5", 1),
              ("E5", .5), ("F#5", .5), ("G5", 1), ("B5", 1), ("A5", 1),
              ("F#5", 2), ("D5", .5), ("E5", .5), ("F#5", 1),
              ("B4", .5), ("D5", .5), ("G5", 1), ("F#5", .5), ("E5", .5), ("D5", 1),
              ("E5", 1.5), ("F#5", .5), ("E5", 1), ("D5", 1),
              ("C#5", .5), ("D5", .5), ("E5", 1), ("A5", 1), ("G5", .5), ("F#5", .5),
              ("E5", 1), ("C#5", 1), ("D5", 2)]
    ch_dn = [(0, ["D3", "D4", "F#4", "A4"], 4), (4, ["B2", "B3", "D4", "F#4"], 4), (8, ["G2", "G3", "B3", "D4"], 2), (10, ["A2", "A3", "C#4", "E4"], 2),
             (12, ["D3", "D4", "F#4", "A4"], 4), (16, ["G2", "G3", "B3", "D4"], 4), (20, ["E3", "E4", "G4", "B4"], 2), (22, ["A2", "A3", "C#4", "E4"], 2),
             (24, ["F#2", "F#3", "A3", "C#4"], 2), (26, ["B2", "B3", "D4", "F#4"], 2), (28, ["A2", "A3", "C#4", "E4"], 2), (30, ["D3", "D4", "F#4", "A4"], 2)]
    x = render_song(mel_dn, ch_dn, 138, voice="lead", hats=True, oct_double=(2, 0.18))
    out["st_hs_dep_dn"] = finish(speaker(reverb(x, 1.6, 0.26)), "st_hs_dep_dn")

    mel_up = [("E5", 1), ("C#5", .5), ("E5", .5), ("F#5", 1), ("E5", 1),
              ("A4", .5), ("B4", .5), ("C#5", 1), ("B4", 2),
              ("C#5", 1), ("A4", .5), ("C#5", .5), ("E5", 1), ("F#5", .5), ("E5", .5),
              ("D5", 3), (None, 1),
              ("D5", 1), ("B4", .5), ("D5", .5), ("E5", 1), ("D5", 1),
              ("C#5", .5), ("B4", .5), ("A4", 1), ("F#4", 2),
              ("B4", 1), ("C#5", .5), ("D5", .5), ("E5", 1), ("G#5", 1),
              ("A5", 3), (None, 1)]
    ch_up = [(0, ["A2", "A3", "C#4", "E4"], 4), (4, ["F#2", "F#3", "A3", "C#4"], 2), (6, ["E2", "E3", "G#3", "B3"], 2),
             (8, ["A2", "A3", "C#4", "E4"], 4), (12, ["D3", "D4", "F#4", "A4"], 4), (16, ["B2", "B3", "D4", "F#4"], 4),
             (20, ["A2", "A3", "C#4", "E4"], 2), (22, ["F#2", "F#3", "A3", "C#4"], 2), (24, ["B2", "B3", "D4", "F#4"], 2), (26, ["E2", "E3", "G#3", "B3"], 2),
             (28, ["A2", "A3", "C#4", "E4"], 4)]
    x = render_song(mel_up, ch_up, 124, voice="lead", hats=True, oct_double=(2, 0.2), lead_bright=0.78)
    out["st_hs_dep_up"] = finish(speaker(reverb(x, 1.6, 0.26)), "st_hs_dep_up")

    # ===== 新幹線の接近放送の前のチャイム（オリジナル。昔の特急のチャイムのような、ゆっくりの 5 音） =====
    ch = [("E5", .5), ("G#5", .5), ("B5", .5), ("E6", .5), ("B5", 1.5)]
    x = render_song(ch, [], 132, voice="vib", bass_on=False, pad_on=False, tail=2.5)
    out["st_hs_app"] = finish(speaker(reverb(x, 1.8, 0.3)), "st_hs_app")

    # ===== 在来線 岡山駅の接近メロディ =====
    # 9・10 番のりば（津山線・吉備線）「桃太郎」（岡野貞一 作曲・1911 年・著作権切れ）。旋律は楽譜どおり、伴奏はここで付けたもの
    # 1 オクターブ上で鳴らす（4 → 5、C5 → C6）
    momo = [((n[:-1] + str(int(n[-1]) + 1)) if n else None, d) for n, d in
            [("G4", 1.5), ("A4", .5), ("G4", .5), ("G4", .5), ("E4", 1),
             ("G4", .5), ("G4", .5), ("E4", .5), ("C4", .5), ("D4", 1.5), (None, .5),
             ("C4", .5), ("C4", .5), ("D4", .5), ("D4", .5), ("E4", .5), ("E4", .5), ("D4", 1),
             ("E4", .5), ("E4", .5), ("A4", .5), ("A4", .5), ("G4", 1.5), (None, .5),
             ("C5", .5), ("C5", .5), ("G4", 1), ("E4", .5), ("E4", .5), ("A4", .5), ("A4", .5),
             ("G4", .5), ("G4", .5), ("E4", .5), ("D4", .5), ("C4", 1.5), (None, .5)]]
    ch_momo = [(0, ["C3", "C4", "E4", "G4"], 4), (4, ["G2", "G3", "B3", "D4"], 4),
               (8, ["C3", "C4", "E4", "G4"], 1), (9, ["D3", "D4", "F4", "A4"], 1), (10, ["C3", "C4", "E4", "G4"], 1), (11, ["G2", "G3", "B3", "D4"], 1),
               (12, ["C3", "C4", "E4", "G4"], 2), (14, ["D3", "D4", "F4", "A4"], 1), (15, ["G2", "G3", "B3", "D4"], 1),
               (16, ["C3", "C4", "E4", "G4"], 2), (18, ["F2", "F3", "A3", "C4"], 2),
               (20, ["C3", "C4", "E4", "G4"], 1), (21, ["G2", "G3", "B3", "D4"], 1), (22, ["C3", "C4", "E4", "G4"], 2)]
    x = render_song(momo, ch_momo, 116, voice="marimba", swing=0.12, oct_double=(2, 0.22))
    out["st_app_momotaro"] = finish(speaker(reverb(x, 1.3, 0.22)), "st_app_momotaro")

    # 3・4 番のりば（山陽本線 上り）「線路は続くよどこまでも」（アメリカ民謡・著作権切れ）。前半 8 小節
    rr = [("C5", 1.5), ("G4", .5), ("C5", .75), ("G4", .25), ("C5", .75), ("D5", .25),
          ("E5", 2), ("C5", 2),
          ("F5", 1.5), ("F5", .5), ("C5", 1), ("D5", 1),
          ("E5", 3), (None, 1),
          ("C5", 1.5), ("G4", .5), ("C5", .75), ("G4", .25), ("C5", .75), ("D5", .25),
          ("E5", 2), ("C5", 2),
          ("D5", 1.5), ("D5", .5), ("D5", 1), ("E5", 1),
          ("D5", 3), (None, 1)]
    ch_rr = [(0, ["C3", "C4", "E4", "G4"], 4), (4, ["C3", "C4", "E4", "G4"], 4), (8, ["F2", "F3", "A3", "C4"], 4), (12, ["C3", "C4", "E4", "G4"], 4),
             (16, ["C3", "C4", "E4", "G4"], 4), (20, ["C3", "C4", "E4", "G4"], 4), (24, ["D3", "D4", "F#4", "A4"], 4), (28, ["G2", "G3", "B3", "D4"], 4)]
    x = render_song(rr, ch_rr, 132, voice="bell", oct_double=(1, 0.0))
    out["st_app_senro"] = finish(speaker(reverb(x, 1.3, 0.22)), "st_app_senro")

    # 1 番のりば（山陽本線 下り・伯備線）: オリジナル（ゆったりした旅立ちの曲調）
    p1 = [("D5", 1), ("B4", .5), ("A4", .5), ("G4", 1), ("A4", 1),
          ("B4", 1.5), ("D5", .5), ("E5", 2),
          ("D5", 1), ("B4", .5), ("D5", .5), ("G5", 1), ("F#5", .5), ("E5", .5),
          ("D5", 3), (None, 1),
          ("E5", 1), ("D5", .5), ("B4", .5), ("A4", 1), ("B4", 1),
          ("G4", 3), (None, 1)]
    ch1 = [(0, ["G2", "G3", "B3", "D4"], 4), (4, ["E2", "E3", "G3", "B3"], 2), (6, ["C3", "C4", "E4", "G4"], 2), (8, ["G2", "G3", "B3", "D4"], 2), (10, ["C3", "C4", "E4", "G4"], 2),
           (12, ["D3", "D4", "F#4", "A4"], 4), (16, ["C3", "C4", "E4", "G4"], 2), (18, ["D3", "D4", "F#4", "A4"], 2), (20, ["G2", "G3", "B3", "D4"], 4)]
    x = render_song(p1, ch1, 104, voice="ep")
    out["st_app_p1"] = finish(speaker(reverb(x, 1.4, 0.24)), "st_app_p1")

    # 5・7・8 番のりば（瀬戸大橋線・宇野線）: オリジナル（瀬戸内の海のような 3 拍子）
    p7 = [("C5", 1), ("A4", 1), ("C5", 1), ("F5", 2), ("E5", 1),
          ("D5", 1), ("C5", 1), ("A4", 1), ("C5", 3),
          ("A#4", 1), ("A4", 1), ("G4", 1), ("A4", 2), ("C5", 1),
          ("G4", 3), (None, 3),
          ("C5", 1), ("A4", 1), ("C5", 1), ("F5", 2), ("G5", 1),
          ("A5", 1), ("G5", 1), ("E5", 1), ("F5", 3)]
    ch7 = [(0, ["F2", "F3", "A3", "C4"], 3), (3, ["A#2", "A#3", "D4", "F4"], 3), (6, ["F2", "F3", "A3", "C4"], 3), (9, ["F2", "F3", "A3", "C4"], 3),
           (12, ["G2", "G3", "A#3", "D4"], 3), (15, ["D3", "D4", "F4", "A4"], 3), (18, ["C3", "C4", "E4", "G4"], 6),
           (24, ["F2", "F3", "A3", "C4"], 3), (27, ["A#2", "A#3", "D4", "F4"], 3), (30, ["C3", "C4", "E4", "G4"], 3), (33, ["F2", "F3", "A3", "C4"], 3)]
    x = render_song(p7, ch7, 150, voice="vib")
    out["st_app_seto"] = finish(speaker(reverb(x, 1.5, 0.26)), "st_app_seto")

    # 入線メロディ（接近放送のあと、列車が止まるまでくり返す短い音型。オリジナル。継ぎ目なくループできる長さで切る）
    spb = 60 / 120
    loopx = np.zeros(int(4 * spb * SR) + SR * 2)
    for k, n in enumerate(["E5", "G5", "C6", "G5", "D5", "G5", "B5", "G5"]):
        place(loopx, 0.8 * bell(hz(n), spb * 0.45, 1.0, ratio=3.5, idx=1.0, decay=0.5, tail=0.7), k * spb * 0.5)
    L = int(4 * spb * SR)
    seam = loopx[:L].copy(); seam[:len(loopx) - L] += loopx[L:]   # 尾をループの頭に重ねる
    out["st_arr_loop"] = finish(speaker(seam), "st_arr_loop", fade_in=0, fade_out=0, trim=False)

    # 小さな駅の接近チャイム（オリジナル。短い 4 音）
    x = render_song([("G5", .5), ("E5", .5), ("C5", .5), ("G5", 1.5)], [], 126, voice="vib", bass_on=False, pad_on=False, tail=2)
    out["st_app_small"] = finish(speaker(reverb(x, 1.0, 0.18)), "st_app_small")

    # ===== 在来線の発車ベル（電子ベル。2 つの音を細かく交互に鳴らす。約 6 秒、ボタンを離すと止まる） =====
    T = 6.0; t = np.arange(int(T * SR)) / SR
    gate = (np.sin(2 * np.pi * 16 * t) > 0).astype(float)
    gate = np.convolve(gate, np.ones(60) / 60, mode="same")
    f = np.where(gate > 0.5, 1046.5, 880.0)
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = (np.sin(ph) + 0.35 * np.sin(3 * ph) + 0.15 * np.sin(5 * ph)) * (0.6 + 0.4 * gate)
    x *= np.minimum(1, t / 0.02)
    out["st_bell"] = finish(speaker(reverb(x, 1.2, 0.2)), "st_bell", fade_out=0.08)

    # ===== 新幹線 入線警告音（ブザー。ループ用 2 秒） =====
    T = 2.0; t = np.arange(int(T * SR)) / SR
    x = np.zeros_like(t)
    for k, a in [(1, 1), (3, 0.45), (5, 0.25), (7, 0.12)]: x += a * np.sin(2 * np.pi * 523.25 * k * t) / k * 2
    x *= 1 + 0.25 * np.sin(2 * np.pi * 24 * t)
    out["st_hs_buzz"] = finish(speaker(x), "st_hs_buzz", fade_in=0, fade_out=0, trim=False)

    # ===== 新幹線 戸閉め予告（車両のブザー。2.40kHz と 2.43kHz の 2 音が唸る。約 3.6 秒） =====
    T = 3.6; t = np.arange(int(T * SR)) / SR
    x = np.sin(2 * np.pi * 2398 * t) + 0.9 * np.sin(2 * np.pi * 2426 * t) + 0.25 * np.sin(2 * np.pi * 1199 * t)
    x *= np.minimum(1, t / 0.01)
    out["st_hs_doorbz"] = finish(reverb(x, 0.9, 0.15), "st_hs_doorbz", fade_out=0.05)

    # ===== ホーム柵（可動柵）の閉まる合図（1.56kHz の断続音、約 3.4 秒） =====
    T = 3.4; t = np.arange(int(T * SR)) / SR
    g = (np.mod(t, 0.36) < 0.27).astype(float); g = np.convolve(g, np.ones(80) / 80, mode="same")
    ph = 2 * np.pi * 1559 * t
    x = (np.sin(ph) + 0.4 * np.sin(2 * ph) + 0.25 * np.sin(3 * ph)) * g
    out["st_psd"] = finish(speaker(reverb(x, 1.0, 0.18)), "st_psd", fade_out=0.05)

    print(out)

if __name__ == "__main__":
    main()
