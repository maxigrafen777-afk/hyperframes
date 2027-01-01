"""Build audio mix + timing data for Folge 4 "Jürgen von nebenan".

Run from this folder:  python3 build.py
Reads audio/seg/*.wav (finished voice parts) and words.json (word times from the
whisper check of the finished voice track), writes audio/voice.wav, sfx.wav,
music.wav, mix.wav and injects the timing JSON into index.html between /*DATA*/ markers.
"""
import json, re, subprocess, wave
import numpy as np

SR = 44100
# voice parts in story order with the pause after each (same as the approved voice track)
SEQ = [("n1", "N", 0.2), ("a1", "ACHMED", 0.15), ("j1", "JUERGEN", 0.3), ("n2", "N", 0.25), ("c1", "CINDY", 0.3), ("n3", "N", 0.25), ("a2", "ACHMED", 0.15), ("j2", "JUERGEN", 0.45), ("n4", "N", 0)]
TAIL = 1.8  # hold the team card after the last word


def read(p):
    w = wave.open(p)
    assert w.getframerate() == SR and w.getnchannels() == 1
    return np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768


def write(p, x, ch=1):
    x = np.clip(x, -1, 1)
    w = wave.open(p, "wb")
    w.setnchannels(ch)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((x * 32767).astype(np.int16).tobytes())
    w.close()


parts, segs, t = [], [], 0.0
for name, who, gap in SEQ:
    x = read(f"audio/seg/{name}.wav")
    segs.append({"n": name, "who": who, "start": round(t, 3), "end": round(t + len(x) / SR, 3)})
    parts.append(x)
    parts.append(np.zeros(int(round(gap * SR)), np.float32))
    t += len(x) / SR + int(round(gap * SR)) / SR
VOICE_END = t
TOTAL = round(VOICE_END + TAIL, 2)
N = int(TOTAL * SR)
voice = np.zeros(N, np.float32)
v = np.concatenate(parts)
voice[: len(v)] = v
write("audio/voice.wav", voice)

# ---------- words (times from the whisper check; names written as in the script) ----------
W = json.load(open("words.json"))
for i, w in enumerate(W):
    # whisper puts a sentence-initial name right onto the next word: move its start back
    if i + 1 < len(W) and W[i + 1]["t0"] - w["t0"] < 0.15:
        prev_end = W[i - 1]["t1"] if i else 0
        w["t0"] = round(max(prev_end + 0.05, w["t0"] - 0.38), 3)
T = lambda i: W[i]["t0"]
# sanity: the story text must be the script
assert " ".join(w["w"] for w in W).startswith("Cindy und Achmed fahren Cabrio.")

# ---------- sfx (synthesised, free) ----------
rng = np.random.default_rng(7)


def env(n, a=0.005, d=0.3):
    tt = np.arange(n) / SR
    return np.minimum(tt / a, 1) * np.exp(-tt / d)


def tone(f, length, d=0.3, harm=(1, 0.4, 0.15)):
    n = int(length * SR)
    tt = np.arange(n) / SR
    return sum(h * np.sin(2 * np.pi * f * (k + 1) * tt) for k, h in enumerate(harm)) * env(n, 0.004, d)


def pop():
    n = int(0.09 * SR)
    tt = np.arange(n) / SR
    f = 300 + 900 * tt / 0.09
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.002, 0.04) * 0.6


def whoosh(length=0.45):
    n = int(length * SR)
    x = np.convolve(rng.standard_normal(n), np.ones(30) / 30, "same")
    return x * np.sin(np.pi * np.arange(n) / n) * 0.9


def boom(length=0.9):
    n = int(length * SR)
    tt = np.arange(n) / SR
    f = 90 * np.exp(-tt * 3) + 38
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.002, 0.35) * 1.1 + rng.standard_normal(n) * env(n, 0.001, 0.03) * 0.4


def riser(length=0.45):
    n = int(length * SR)
    tt = np.arange(n) / SR
    f = 200 + 900 * (tt / length) ** 2
    x = np.convolve(rng.standard_normal(n), np.ones(12) / 12, "same")
    return (np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.35 + x * 0.5) * (tt / length) ** 1.5 * 0.7


def dundun():
    return np.concatenate([tone(196, 0.22, 0.2, (1, 0.6, 0.3)), tone(185, 0.22, 0.2, (1, 0.6, 0.3)), tone(147, 0.9, 0.5, (1, 0.6, 0.3))]) * 0.55


def tick():
    n = int(0.03 * SR)
    return np.diff(rng.standard_normal(n) * env(n, 0.0003, 0.004), prepend=0) * 1.6


def ticks(k=2, gap=0.12):
    out = np.zeros(int((k * gap + 0.05) * SR), np.float32)
    for j in range(k):
        x = tick()
        i = int(j * gap * SR)
        out[i : i + len(x)] += x
    return out


def scratch():
    n = int(0.32 * SR)
    tt = np.arange(n) / SR
    f = 900 * (1 - tt / 0.32) ** 2 + 120
    x = np.convolve(rng.standard_normal(n), np.ones(6) / 6, "same")
    return x * np.abs(np.sin(2 * np.pi * np.cumsum(f) / SR)) * env(n, 0.003, 0.2) * 1.2


def ding():
    return (tone(1568, 0.5, 0.3) + np.pad(tone(2093, 0.42, 0.3), (int(0.09 * SR), 0))[: int(0.5 * SR)]) * 0.35


def splash():
    n = int(0.6 * SR)
    x = np.convolve(rng.standard_normal(n), np.ones(8) / 8, "same") * env(n, 0.002, 0.12)
    bl = np.zeros(n)
    for k in range(4):
        y = tone(500 + 300 * k, 0.12, 0.05, (1,))
        i = int((0.08 + 0.07 * k) * SR)
        bl[i : i + len(y)] += y * 0.3
    return x * 0.9 + bl


def dial():
    one = tone(425, 0.9, 5, (1,)) * np.minimum(1, np.arange(int(0.9 * SR)) / (0.01 * SR))
    one[-int(0.02 * SR) :] *= np.linspace(1, 0, int(0.02 * SR))
    return np.concatenate([one, np.zeros(int(0.4 * SR)), one]) * 0.18


def msgping():
    return (tone(1760, 0.18, 0.08) + np.pad(tone(2349, 0.3, 0.12), (int(0.12 * SR), 0))[: int(0.18 * SR)]) * 0.4


def pingping():
    x = msgping()
    return np.concatenate([x, np.zeros(int(0.12 * SR)), x])


def knock(k=3, gap=0.16):
    out = np.zeros(int((k * gap + 0.2) * SR), np.float32)
    for j in range(k):
        th = tone(120, 0.12, 0.03, (1, 0.5)) * 0.8
        n = int(0.02 * SR)
        c = np.diff(rng.standard_normal(n) * env(n, 0.0005, 0.004), prepend=0) * 2
        i = int(j * gap * SR)
        out[i : i + len(th)] += th
        out[i : i + n] += c
    return out


def honk():
    n = int(0.42 * SR)
    tt = np.arange(n) / SR
    x = np.sign(np.sin(2 * np.pi * 415 * tt)) * 0.5 + np.sign(np.sin(2 * np.pi * 523 * tt)) * 0.5
    x = np.convolve(x, np.ones(6) / 6, "same")
    e = np.minimum(1, tt / 0.01) * np.minimum(1, (0.42 - tt) / 0.03)
    return x * e * 0.35


def hiss(length=0.8):
    n = int(length * SR)
    x = rng.standard_normal(n)
    x = np.diff(x, prepend=0)
    tt = np.arange(n) / n
    return x * np.sin(np.pi * tt) ** 0.7 * 0.18


def kettle(length=2.2):
    n = int(length * SR)
    tt = np.arange(n) / SR
    f = 1900 + 500 * np.minimum(1, tt / length * 1.5) + 40 * np.sin(2 * np.pi * 7 * tt)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.55 + np.sin(2 * np.pi * np.cumsum(f * 1.5) / SR) * 0.12
    e = np.minimum(1, tt / 0.5) * np.minimum(1, (length - tt) / 0.15)
    return x * e * 0.35 + hiss(length) * 0.6


def drill(length=1.6):
    n = int(length * SR)
    tt = np.arange(n) / SR
    f = 150 + 30 * np.sin(2 * np.pi * 3 * tt)
    x = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * 0.4 + rng.standard_normal(n) * 0.25
    x = np.convolve(x, np.ones(4) / 4, "same")
    e = np.minimum(1, tt / 0.03) * np.minimum(1, (length - tt) / 0.05) * (0.75 + 0.25 * np.sign(np.sin(2 * np.pi * 2.5 * tt)))
    return x * e * 0.45


def sizzle(length=2.5):
    n = int(length * SR)
    x = np.diff(rng.standard_normal(n), prepend=0) * (0.6 + 0.4 * rng.random(n) ** 8)
    tt = np.arange(n) / n
    return x * np.sin(np.pi * tt) ** 0.3 * 0.12


def crane(length=3.0):
    n = int(length * SR)
    tt = np.arange(n) / SR
    x = np.sin(2 * np.pi * np.cumsum(90 + 20 * np.sin(2 * np.pi * 0.7 * tt)) / SR) * 0.3 + np.convolve(rng.standard_normal(n), np.ones(40) / 40, "same") * 0.8
    e = np.minimum(1, tt / 0.2) * np.minimum(1, (length - tt) / 0.3)
    return x * e * 0.5


def clank():
    a = tone(220, 0.5, 0.15, (1, 0.7, 0.5, 0.3)) * 0.5
    b = boom(0.4) * 0.5
    a[: len(b)] += b[: len(a)]
    return a


def slap():
    n = int(0.08 * SR)
    return np.diff(rng.standard_normal(n), prepend=0) * env(n, 0.001, 0.02) * 0.9


def engine(length):
    n = int(length * SR)
    tt = np.arange(n) / SR
    x = np.sin(2 * np.pi * np.cumsum(38 + 3 * np.sin(2 * np.pi * 0.5 * tt)) / SR)
    x += 0.5 * np.sin(2 * np.pi * np.cumsum(76 + 6 * np.sin(2 * np.pi * 0.5 * tt)) / SR)
    x += np.convolve(rng.standard_normal(n), np.ones(80) / 80, "same") * 1.5
    return x * 0.22


def views():
    out = np.zeros(int(1.6 * SR), np.float32)
    for k in range(14):
        x = tone(1500 + 60 * k, 0.06, 0.02, (1,)) * 0.18
        i = int(1.4 * (k / 14) ** 0.7 * SR)
        out[i : i + len(x)] += x
    return out


def heart():
    return np.concatenate([tone(880, 0.12, 0.06), tone(1320, 0.3, 0.15)]) * 0.35


ROAD_END = T(32) - 0.06
cues = [
    (0.0, boom(1.0) * 1.2), (0.0, whoosh(0.4)), (0.0, engine(ROAD_END)),
    (T(5), whoosh(0.3)), (T(11), pop()),
    (T(13) - 0.05, honk()), (T(14) + 0.1, honk()), (T(15), tick()), (T(15) + 0.12, tick()),
    (T(17), boom(0.5) * 0.6), (T(21), pop()), (T(27), pop()), (T(29), hiss(1.0)),
    (T(32) - 0.15, whoosh(0.3)), (T(39), pop()), (T(44), dundun()),
    (T(50), whoosh(0.25)), (T(54) - 0.05, views()), (T(58), hiss(1.0)),
    (T(62), sizzle(2.6)), (T(67), pop()), (T(67) + 0.2, hiss(0.9)), (T(71), ding()),
    (T(80), drill(1.4)), (T(82), drill(0.9)), (T(84), ticks(2, 0.2)), (T(85), kettle(2.4)),
    (T(93), crane(3.2)), (T(99), clank()), (T(99), boom(0.6)),
    (T(106), scratch()), (T(109), pop()), (T(110), whoosh(0.25)),
]
# each note: slap on the door + pop
for i in (60, 75, 91):
    cues += [(T(i) - 0.05, slap()), (T(i), pop())]
sfx = np.zeros(N, np.float32)
for at, x in cues:
    i = max(0, int(at * SR))
    sfx[i : i + len(x)] += x[: N - i]
write("audio/sfx.wav", sfx)

# ---------- music: self-composed tense underscore (own work, free to publish) ----------
BPM, BEAT = 138, 60 / 138


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def menv(n, dec, att=0.004):
    e = np.exp(-np.arange(n) / SR / dec)
    a = min(n, max(1, int(att * SR)))
    e[:a] *= np.linspace(0, 1, a)
    return e


def saw(f, n, harm=10):
    tt = np.arange(n) / SR
    return sum(np.sin(2 * np.pi * f * h * tt) / h for h in range(1, harm + 1) if f * h < 9000)


def stab(m, dur=0.11):
    n = int(dur * SR)
    return (saw(hz(m), n, 8) * menv(n, 0.05, 0.003) / 1.6).astype(np.float32)


def bassn(m, dur=0.2):
    n = int(dur * SR)
    x = saw(hz(m), n, 5) * menv(n, 0.12, 0.003)
    x[-int(0.015 * SR) :] *= np.linspace(1, 0, int(0.015 * SR))
    return (x / 1.5).astype(np.float32)


def kick():
    n = int(0.22 * SR)
    tt = np.arange(n) / SR
    f = 45 + 80 * np.exp(-tt / 0.025)
    return (np.sin(2 * np.pi * np.cumsum(f) / SR) * menv(n, 0.08)).astype(np.float32)


def noise_hit(dur, dec, hp):
    n = int(dur * SR)
    x = rng.uniform(-1, 1, n)
    for _ in range(hp):
        x = np.diff(x, prepend=0)
    return (x / (np.abs(x).max() + 1e-6) * menv(n, dec, 0.001)).astype(np.float32)


TICK, KICK = noise_hit(0.03, 0.006, 3), kick()
prog = [(40, [64, 67, 71]), (36, [64, 67, 72]), (33, [64, 69, 72]), (35, [63, 66, 71])]  # Em C Am B
music = np.zeros(N, np.float32)


def put(at, x, g):
    i = int(at * SR)
    if 0 <= i < N:
        music[i : i + len(x)] += x[: N - i] * g


# builds from day to day, peaks on the find
def level(tt):
    pts = [(0, 1.0), (T(32), 0.8), (T(60), 0.85), (T(85), 0.95), (T(93), 1.0), (TOTAL, 1.0)]
    for (t1, a1), (t2, a2) in zip(pts, pts[1:]):
        if t1 <= tt <= t2:
            return a1 + (a2 - a1) * (tt - t1) / max(1e-6, t2 - t1)
    return 0.9


bar = 0
while bar * 4 * BEAT < TOTAL:
    t0 = bar * 4 * BEAT
    root, ch = prog[(bar // 2) % 4]
    lv = level(t0)
    for e8 in range(8):
        put(t0 + e8 * BEAT / 2, bassn(root + (12 if e8 % 2 else 0)), 0.5 * (1.0 if e8 % 2 == 0 else 0.7))
    arp = [ch[0], ch[1], ch[2], ch[1] + 12 if lv > 0.85 else ch[1]]
    for s16 in range(16):
        nm = arp[s16 % 4] + (12 if lv >= 0.95 and s16 % 8 >= 4 else 0)
        put(t0 + s16 * BEAT / 4, stab(nm), (0.22 if s16 % 4 == 0 else 0.14) * (0.6 + 0.4 * lv))
    for s16 in range(16):
        put(t0 + s16 * BEAT / 4, TICK, (0.09 if s16 % 2 == 0 else 0.05) * lv)
    for bt in (0, 0.5, 2, 2.5):
        put(t0 + bt * BEAT, KICK, (0.6 if bt % 1 == 0 else 0.4) * (0.5 + 0.5 * lv))
    if bar % 2 == 0:
        n = int(8 * BEAT * SR)
        dr = (saw(hz(root + 12), n, 4) + saw(hz(root + 12) * 1.004, n, 4)) * np.sin(np.linspace(0, np.pi, n)) ** 2
        put(t0, dr.astype(np.float32), 0.07 * lv)
    bar += 1
music /= np.abs(music).max() + 1e-6
gain = np.ones(N, np.float32)


def drop(a, b, lvl=0.0, ramp=0.06):
    i, j, r = int(a * SR), int(b * SR), int(ramp * SR)
    gain[i:j] = np.minimum(gain[i:j], lvl)
    gain[max(0, i - r) : i] = np.minimum(gain[max(0, i - r) : i], np.linspace(1, lvl, i - max(0, i - r)))
    gain[j : j + r] = np.minimum(gain[j : j + r], np.linspace(lvl, 1, len(gain[j : j + r])))


drop(T(39) - 0.1, T(44) - 0.1, 0.25)  # "Achmed, das ist der Opa."
drop(T(44) - 0.05, T(44) + 0.9, 0.0)  # "Das ist Jürgen."
drop(T(106) - 0.05, T(110) - 0.1, 0.2)  # "Mein Baby!" / "Parkverbot."
music *= gain
fade = np.ones(N, np.float32)
fade[-int(1.0 * SR) :] = np.linspace(1, 0, int(1.0 * SR))
write("audio/music.wav", music * fade)

subprocess.run(
    [
        "ffmpeg", "-v", "error", "-y", "-i", "audio/voice.wav", "-i", "audio/sfx.wav", "-i", "audio/music.wav", "-filter_complex",
        "[0]volume=1.0,asplit=3[v][vk][vk2];[1]volume=0.5[s0];[s0][vk]sidechaincompress=threshold=0.02:ratio=8:attack=5:release=300[s];"
        "[2]volume=0.3[m0];[m0][vk2]sidechaincompress=threshold=0.03:ratio=2:attack=10:release=400[m];[v][s][m]amix=inputs=3:normalize=0,"
        "acompressor=threshold=-18dB:ratio=3:attack=5:release=80,loudnorm=I=-13:LRA=7:TP=-1.5,alimiter=limit=0.82:level=false[o]",
        "-map", "[o]", "-ar", str(SR), "-ac", "2", "audio/mix.wav",
    ],
    check=True,
)

# ---------- caption groups: 1-3 words, keyword in yellow ----------
STOP = set("ich du er sie es wir ihr der die das den dem ein eine einer und aber mit auf in im ist hat sein ins bis von wie oder".split())
FORCE = {"cabrio", "kombi", "beige", "dreißig", "gas", "opa", "digga", "tiktok", "rot", "qualmt", "daneben", "jürgen", "nachbar", "video", "millionen", "grillt", "ordnungsamt", "isst", "rächt", "bohrt", "sonntags", "sieben", "wasserkocher", "kran", "dach", "baby", "parkverbot", "team"}
clean = lambda w: re.sub(r"[,.:…]", "", w).strip()
groups, cur = [], []
for i, w in enumerate(W):
    if w["w"] == "Zettel":  # the note number is shown by the counter, not as a caption
        continue
    if i > 0 and W[i - 1]["w"] == "Zettel":
        continue
    cur.append(i)
    txt = " ".join(clean(W[j]["w"]) for j in cur)
    if len(cur) >= 3 or len(txt) >= 14 or re.search(r"[.!?,:]$", w["w"]):
        groups.append(cur)
        cur = []
if cur:
    groups.append(cur)
caps = []
for g in groups:
    disp = [clean(W[j]["w"]) for j in g]
    hi, best = -1, 0
    for k, d in enumerate(disp):
        lw = d.lower().strip("?!")
        sc = (100 if lw in FORCE else 0) + (len(lw) if lw not in STOP and len(lw) >= 5 else 0)
        if sc > best:
            best, hi = sc, k
    caps.append({"t0": T(g[0]), "t1": W[g[-1]]["t1"] + 0.25, "w": disp, "hi": hi})
for a, b in zip(caps, caps[1:]):
    a["t1"] = round(min(a["t1"], b["t0"]), 3)
caps[-1]["t1"] = TOTAL - 0.2

# ---------- mouth opening per frame (30 fps) for the character lines only ----------
fr = SR // 30
nf = int(TOTAL * 30) + 2
rms = np.array([np.sqrt((voice[i * fr : (i + 1) * fr] ** 2).mean()) if (i + 1) * fr <= N else 0.0 for i in range(nf)])
lvl = np.zeros(nf)
for s in segs:
    if s["who"] == "N":
        continue
    a, b = int(s["start"] * 30), min(nf, int(s["end"] * 30) + 2)
    seg = rms[a:b]
    lvl[a:b] = seg / (np.percentile(seg, 97) + 1e-6)
sm, prev = np.zeros(nf), 0.0
for i, v in enumerate(lvl):
    prev = v if v > prev else prev * 0.5 + v * 0.5
    sm[i] = prev
sm = np.roll(sm, -1)
mouth = "".join(str(0 if v < 0.18 else 1 if v < 0.4 else 2 if v < 0.6 else 3 if v < 0.82 else 4) for v in sm)

data = {"total": TOTAL, "segs": segs, "words": [{"w": w["w"], "t0": w["t0"], "t1": w["t1"]} for w in W], "caps": caps, "mouth": mouth}
html = open("index.html").read()
html = re.sub(r"/\*DATA\*/.*?/\*END\*/", lambda m: "/*DATA*/" + json.dumps(data, ensure_ascii=False) + "/*END*/", html, flags=re.S)
html = re.sub(r'data-duration="[0-9.]+"', f'data-duration="{TOTAL}"', html)
open("index.html", "w").write(html)
print("total", TOTAL, "voice end", round(VOICE_END, 2), "caps", len(caps), "segs", segs)
