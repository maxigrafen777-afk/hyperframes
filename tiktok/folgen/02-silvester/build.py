"""Build the audio mix and the timing data (lines, caption groups, sfx) for episode 2.

Run from this folder:  python3 build.py
Writes audio/voice.wav, audio/sfx.wav, audio/music.wav, audio/mix.wav and injects
the timing JSON into index.html between the /*DATA*/ markers.
"""
import json, math, re, subprocess, wave
import numpy as np

SR = 44100
TEMPO, GAP, LEAD = 1.2, 0.08, 0.12

L = json.load(open("lines.json"))


def sh(*a):
    subprocess.run(a, check=True)


def dur(p):
    return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", p]))


# ---------- voice ----------
import os
os.makedirs("audio/trim", exist_ok=True)
os.makedirs("audio/fast", exist_ok=True)
for r in L:
    src, dst = f"audio/{r['n']:02d}.mp3", f"audio/trim/{r['n']:02d}.wav"
    if not os.path.exists(dst):
        sh("ffmpeg", "-v", "error", "-y", "-i", src, "-af",
           "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.03,areverse,"
           "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse",
           "-ar", str(SR), "-ac", "1", dst)
t = LEAD
for r in L:
    src, dst = f"audio/trim/{r['n']:02d}.wav", f"audio/fast/{r['n']:02d}.wav"
    tempo = TEMPO
    sh("ffmpeg", "-v", "error", "-y", "-i", src, "-af", f"atempo={tempo},highpass=f=85,equalizer=f=3200:t=q:w=1.2:g=3,equalizer=f=250:t=q:w=1:g=-2", "-ar", str(SR), "-ac", "1", dst)
    d = dur(dst)
    r["start"], r["end"] = round(t, 3), round(t + d, 3)
    t += d + GAP
TOTAL = round(t + 0.7, 2)
json.dump(L, open("lines.json", "w"), ensure_ascii=False, indent=1)


def read(p):
    w = wave.open(p)
    x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
    return x


def write(p, x):
    x = np.clip(x, -1, 1)
    w = wave.open(p, "wb")
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((x * 32767).astype(np.int16).tobytes())
    w.close()


N = int(TOTAL * SR)
voice = np.zeros(N, np.float32)
for r in L:
    x = read(f"audio/fast/{r['n']:02d}.wav")
    i = int(r["start"] * SR)
    voice[i : i + len(x)] += x[: N - i]
write("audio/voice.wav", voice)

# ---------- sfx (synthesised, free) ----------
rng = np.random.default_rng(7)


def env(n, a=0.005, d=0.3):
    t = np.arange(n) / SR
    return np.minimum(t / a, 1) * np.exp(-t / d)


def tone(f, length, d=0.3, harm=(1, 0.4, 0.15)):
    n = int(length * SR)
    t = np.arange(n) / SR
    return sum(h * np.sin(2 * np.pi * f * (k + 1) * t) for k, h in enumerate(harm)) * env(n, 0.004, d)


def ding_dong():
    return np.concatenate([tone(784, 0.55, 0.5), tone(622, 1.1, 0.7)]) * 0.5


def knack(count=4, gap=0.11):
    out = np.zeros(int((count * gap + 0.1) * SR), np.float32)
    for k in range(count):
        n = int(0.02 * SR)
        c = rng.standard_normal(n) * env(n, 0.0005, 0.004)
        c = np.diff(c, prepend=0) * 2.5  # bright crack
        i = int(k * gap * SR * (0.85 + 0.3 * rng.random()))
        out[i : i + n] += c
    return out * 0.7


def pop():
    n = int(0.09 * SR)
    t = np.arange(n) / SR
    f = 300 + 900 * t / 0.09
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.002, 0.04) * 0.6


def match():
    return (tone(1320, 0.5, 0.25) + np.pad(tone(1760, 0.42, 0.25), (int(0.08 * SR), int(0.5 * SR)))[: int(0.5 * SR)]) * 0.35


def whoosh(length=0.45):
    n = int(length * SR)
    x = rng.standard_normal(n)
    x = np.convolve(x, np.ones(30) / 30, "same")
    t = np.arange(n) / n
    return x * np.sin(np.pi * t) * 0.9


S = {r["n"]: r["start"] for r in L}
def boom(length=1.4):
    n = int(length * SR)
    t = np.arange(n) / SR
    x = rng.standard_normal(n)
    x = np.convolve(x, np.ones(60) / 60, "same") * 3
    thump = np.sin(2 * np.pi * (55 + 40 * np.exp(-t * 8)) * t) * np.exp(-t * 4)
    crackle = (rng.random(n) > 0.9993) * rng.standard_normal(n) * np.exp(-((t - 0.6) ** 2) / 0.08) * 3
    return (x * env(n, 0.003, 0.35) + thump * 0.8 + crackle) * 0.55


def kiss():
    n = int(0.25 * SR)
    t = np.arange(n) / SR
    x = rng.standard_normal(n) * env(n, 0.002, 0.03)
    return np.convolve(x, np.ones(8) / 8, "same") * 2.2 + np.sin(2 * np.pi * 900 * t) * env(n, 0.002, 0.02) * 0.3


def switch():
    n = int(0.05 * SR)
    return np.diff(rng.standard_normal(n) * env(n, 0.0005, 0.006), prepend=0) * 3


def fuse(length=2.2):
    n = int(length * SR)
    x = rng.standard_normal(n)
    x = x - np.convolve(x, np.ones(6) / 6, "same")
    return x * 0.12 * (0.7 + 0.3 * np.sin(np.arange(n) / SR * 40))


cues = [
    (S[1], pop()), (S[5], whoosh()), (S[7], whoosh()), (S[8], whoosh(0.3)), (S[9], switch()),
    (S[15], kiss()), (S[15] + 0.05, boom()), (S[15] + 0.5, boom(1.2)), (S[16], switch()), (S[16] + 0.05, pop()),
    (S[19], fuse()), (S[23], pop()), (S[29], match()), (S[31], pop()), (S[32], whoosh(0.3)),
    (S[37], knack(10, 0.06)), (S[37] + 0.05, pop()), (S[38], boom()), (S[38] + 0.35, boom(1.2)), (S[38] + 0.7, boom()),
]
sfx = np.zeros(N, np.float32)
for at, x in cues:
    i = int(at * SR)
    sfx[i : i + len(x)] += x[: N - i]
write("audio/sfx.wav", sfx)

# ---------- music: soft plucked loop (Karplus-Strong), 104 bpm ----------
def pluck(f, length, damp=0.996):
    n = int(length * SR)
    p = max(2, int(SR / f))
    buf = rng.uniform(-1, 1, p)
    out = np.zeros(n, np.float32)
    for i in range(n):
        out[i] = buf[i % p]
        buf[i % p] = damp * 0.5 * (buf[i % p] + buf[(i + 1) % p])
    return out


notes = {"C4": 261.6, "E4": 329.6, "G4": 392.0, "A4": 440.0, "B3": 246.9, "D4": 293.7, "F4": 349.2, "C5": 523.3, "A3": 220.0, "F3": 174.6, "G3": 196.0, "C3": 130.8}
chords = [["C4", "E4", "G4", "C5"], ["B3", "D4", "G4", "D4"], ["A3", "C4", "E4", "A4"], ["F3", "A3", "C4", "F4"]]
bass = ["C3", "G3", "A3", "F3"]
beat = 60 / 104 / 2
cache = {}
music = np.zeros(N, np.float32)
k = 0
pos = 0.0
while pos < TOTAL:
    ch = chords[(k // 8) % 4]
    nm = ch[k % 4]
    key = nm
    if key not in cache:
        cache[key] = pluck(notes[nm], 0.6)
    x = cache[key] * (0.9 if k % 2 == 0 else 0.6)
    i = int(pos * SR)
    music[i : i + len(x)] += x[: N - i]
    if k % 8 == 0:
        b = bass[(k // 8) % 4]
        if b not in cache:
            cache[b] = pluck(notes[b], 1.6, 0.998)
        music[i : i + len(cache[b])] += cache[b][: N - i] * 1.2
    pos += beat
    k += 1
music /= np.abs(music).max() + 1e-6
fade = np.ones(N, np.float32)
fade[-int(0.8 * SR) :] = np.linspace(1, 0, int(0.8 * SR))
write("audio/music.wav", music * fade)

# ---------- mix ----------
sh(
    "ffmpeg", "-v", "error", "-y", "-i", "audio/voice.wav", "-i", "audio/sfx.wav", "-i", "audio/music.wav",
    "-filter_complex",
    "[0]volume=1.0[v];[1]volume=0.45[s];[2]volume=0.055[m];[v][s][m]amix=inputs=3:normalize=0,"
    "acompressor=threshold=-18dB:ratio=3:attack=5:release=80,loudnorm=I=-12:LRA=6:TP=-1[o]",
    "-map", "[o]", "-ar", str(SR), "-ac", "2", "audio/mix.wav",
)

# ---------- caption groups ----------
STOP = set("ich du er sie es wir ihr der die das den dem ein eine einer und aber mit auf in im ist hat mein meine meinem ihre ihr dir da noch nur was ob von vom mich doch auch hab nie zu".split())
FORCE = {"silvester", "mitternacht", "regel", "kuss", "pünktlich", "schluss", "raketen", "boxtrainer", "zwanzig", "stockdunkel", "stimmung", "zehn", "neun", "acht", "haare", "zeit", "drei", "zwei", "eins", "küsse", "licht", "mama", "neues", "rakete", "dunkel", "locken", "recht", "passiert", "gefreut", "cindy?", "story", "denn", "kevin", "ex", "schatz", "sagen", "geküsst", "guter", "richtungen", "gleichzeitig", "sofa", "allein", "chill", "tinder", "gestern", "eltern", "boxtrainer", "wetter-app", "matches", "vanessa", "reisen", "urlaub", "löschen", "geisel", "klingelt", "früh", "fingern", "zwölfmal", "zeig", "nix", "männer", "gefreut", "moment", "denn", "match", "ernstes", "vierzehn", "luft", "altes", "jacke", "richtung", "rezepte", "dreihundert", "boxclub", "allem", "schreien", "hand", "beide", "drei", "keiner", "chill"}


def clean(w):
    return re.sub(r"[,.:…]", "", w).strip()


groups = []
for r in L:
    words = [w for w in r["text"].replace("…", " … ").split() if w != "…"]
    chunks, cur = [], []
    for w in words:
        cur.append(w)
        txt = " ".join(clean(x) for x in cur)
        if len(cur) >= 3 or len(txt) >= 15 or re.search(r"[.!?,:]$", w):
            chunks.append(cur)
            cur = []
    if cur:
        chunks.append(cur)
    weights = [sum(len(clean(w)) + 2 for w in c) for c in chunks]
    span = r["end"] - r["start"]
    t0 = r["start"]
    for c, wt in zip(chunks, weights):
        d = span * wt / sum(weights)
        disp = [clean(w) for w in c if clean(w)]
        hi = -1
        best = 0
        for i, w in enumerate(disp):
            lw = w.lower().strip("?!")
            sc = (100 if lw in FORCE else 0) + (len(lw) if lw not in STOP and len(lw) >= 5 else 0)
            if sc > best:
                best, hi = sc, i
        groups.append({"t0": round(t0, 3), "t1": round(t0 + d, 3), "w": disp, "hi": hi, "line": r["n"]})
        t0 += d
for a, b in zip(groups, groups[1:]):
    a["t1"] = b["t0"]
groups[-1]["t1"] = TOTAL - 0.3

# mouth opening per frame (30 fps), 0 = closed .. 4 = wide, from the voice loudness of each line
fr = SR // 30
nf = int(TOTAL * 30) + 2
rms = np.array([np.sqrt((voice[i * fr : (i + 1) * fr] ** 2).mean()) if (i + 1) * fr <= N else 0.0 for i in range(nf)])
lvl = np.zeros(nf)
for r in L:
    a, b = int(r["start"] * 30), min(nf, int(r["end"] * 30) + 2)
    seg = rms[a:b]
    if len(seg):
        lvl[a:b] = seg / (np.percentile(seg, 97) + 1e-6)
sm, prev = np.zeros(nf), 0.0
for i, v in enumerate(lvl):
    prev = v if v > prev else prev * 0.5 + v * 0.5
    sm[i] = prev
sm = np.roll(sm, -1)
mouth = "".join(str(0 if v < 0.18 else 1 if v < 0.4 else 2 if v < 0.6 else 3 if v < 0.82 else 4) for v in sm)
data = {"mouth": mouth, "total": TOTAL, "lines": [{k: r[k] for k in ("n", "who", "start", "end")} for r in L], "caps": groups}
html = open("index.html").read()
html = re.sub(r"/\*DATA\*/.*?/\*END\*/", "/*DATA*/" + json.dumps(data, ensure_ascii=False) + "/*END*/", html, flags=re.S)
html = re.sub(r'data-duration="[0-9.]+"(?= data-width)', f'data-duration="{TOTAL}"', html)
html = re.sub(r'(id="stage" class="clip" data-start="0" data-duration=")[0-9.]+', rf"\g<1>{TOTAL}", html)
html = re.sub(r'(id="ui" class="clip" data-start="0" data-duration=")[0-9.]+', rf"\g<1>{TOTAL}", html)
html = re.sub(r'(id="mix" src="audio/mix.wav" class="clip" data-start="0" data-duration=")[0-9.]+', rf"\g<1>{TOTAL}", html)
open("index.html", "w").write(html)
print("total", TOTAL, "groups", len(groups))
