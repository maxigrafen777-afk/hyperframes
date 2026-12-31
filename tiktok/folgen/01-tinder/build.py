"""Build the audio mix and the timing data (lines, caption groups, sfx) for episode 1.

Run from this folder:  python3 build.py
Writes audio/voice.wav, audio/sfx.wav, audio/music.wav, audio/mix.wav and injects
the timing JSON into index.html between the /*DATA*/ markers.
"""
import json, math, re, subprocess, wave
import numpy as np

SR = 44100
TEMPO, GAP, GAP_SWITCH, LEAD = 1.0, 0.02, 0.05, 0.02  # reference pacing: no pause over 0.35 s; speed comes from the TTS itself, never atempo

L = json.load(open("lines.json"))
# short dramatic beats before the big reveals (the only pauses longer than the reference pacing)
PAUSE = {}  # v14 voices are already tightly paced
TAIL = 2.3  # outro after the last line: crack from the kitchen + teaser for episode 2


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
           "silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.05,areverse,"
           "silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.06,areverse,"
           "silenceremove=stop_periods=-1:stop_duration=0.14:stop_threshold=-42dB:stop_silence=0.1",  # pauses inside a line max ~0.14 s, like the references
           "-ar", str(SR), "-ac", "1", dst)
t = LEAD
prev = None
for r in L:
    if prev is not None:
        t += GAP_SWITCH if r["who"] != prev else GAP
        t += PAUSE.get(r["n"], 0)
    prev = r["who"]
    src, dst = f"audio/trim/{r['n']:02d}.wav", f"audio/fast/{r['n']:02d}.wav"
    tempo = TEMPO
    sh("ffmpeg", "-v", "error", "-y", "-i", src, "-af", f"{'atempo=%s,' % tempo if tempo != 1 else ''}highpass=f=85,equalizer=f=3200:t=q:w=1.2:g=3,equalizer=f=250:t=q:w=1:g=-2", "-ar", str(SR), "-ac", "1", dst)
    d = dur(dst)
    r["start"], r["end"] = round(t, 3), round(t + d, 3)
    t += d
TOTAL = round(t + TAIL, 2)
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


def boom(length=0.9):
    n = int(length * SR)
    t = np.arange(n) / SR
    f = 90 * np.exp(-t * 3) + 38
    return (np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.002, 0.35) * 1.1 + rng.standard_normal(n) * env(n, 0.001, 0.03) * 0.4)


def riser(length=0.45):
    n = int(length * SR)
    t = np.arange(n) / SR
    f = 200 + 900 * (t / length) ** 2
    x = np.convolve(rng.standard_normal(n), np.ones(12) / 12, "same")
    return (np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.35 + x * 0.5) * (t / length) ** 1.5 * 0.7


def dundun():
    return np.concatenate([tone(196, 0.22, 0.2, (1, 0.6, 0.3)), tone(185, 0.22, 0.2, (1, 0.6, 0.3)), tone(147, 0.9, 0.5, (1, 0.6, 0.3))]) * 0.55


def tick():
    n = int(0.03 * SR)
    return np.diff(rng.standard_normal(n) * env(n, 0.0003, 0.004), prepend=0) * 1.6


def scratch():
    n = int(0.32 * SR)
    t = np.arange(n) / SR
    f = 900 * (1 - t / 0.32) ** 2 + 120
    x = np.convolve(rng.standard_normal(n), np.ones(6) / 6, "same")
    return x * np.abs(np.sin(2 * np.pi * np.cumsum(f) / SR)) * env(n, 0.003, 0.2) * 1.2


def kaching():
    return (tone(2093, 0.35, 0.15) + np.pad(tone(2637, 0.3, 0.2), (int(0.06 * SR), 0))[: int(0.35 * SR)]) * 0.4


def pings(count, over):
    out = np.zeros(int((over + 0.5) * SR), np.float32)
    for k in range(count):
        x = tone(1320 + 220 * (k % 3), 0.25, 0.08) * 0.3
        i = int(over * (k / count) ** 1.3 * SR)
        out[i : i + len(x)] += x
    return out


def bigknack(count, gap):
    x = knack(count, gap) * 1.4
    for k in range(count):
        th = tone(70, 0.12, 0.04, (1,)) * 0.5
        i = int(k * gap * SR)
        x[i : i + len(th)] += th[: len(x) - i]
    return x


S = {r["n"]: r["start"] for r in L}
D = {r["n"]: (L[i + 1]["start"] if i + 1 < len(L) else TOTAL) - r["start"] for i, r in enumerate(L)}
# merged lines: one recorded line carries two shots; the second shot starts at fraction f of the line
for r in L:
    for m in r.get("merge", []):
        S[m["n"]] = S[r["n"]] + D[r["n"]] * m["f"]
        D[m["n"]] = D[r["n"]] * (1 - m["f"])
        D[r["n"]] = D[r["n"]] * m["f"]
cut = lambda n, f: S[n] + D[n] * f  # time of a reaction cut inside line n
OUT = L[-1]["end"] + 0.35
cues = [
    (0.0, boom(1.0) * 1.4), (0.0, scratch()), (0.0, pop()), (cut(0, 0.24), boom(0.5)), (cut(0, 0.24), pop()), (cut(0, 0.52) - 0.12, whoosh(0.14)), (cut(0, 0.52), boom(0.7) * 1.2), (cut(0, 0.52), match()), (S[6], whoosh(0.25)),
    (S[4], boom(0.5) * 0.6),
    (S[7], whoosh()), (S[7] + 0.15, pings(10, 0.6)), (S[7] + 0.4, boom(0.6) * 0.8),
    (S[8], match()), (cut(8, 0.6), pop()),
    (S[12] - 0.05, ding_dong() * 1.8), (cut(12, 0.5), pop()),
    (S[15], bigknack(12, 0.07)), (S[15] + 0.5, pop()),
    (S[21], pop()), (S[23], scratch()),
    (S[24], boom(0.5) * 0.5),
    (S[25] - 0.3, riser(0.3) * 0.7), (S[25], match()),
    (S[26], match()), (cut(26, 0.72), pop()),
    (cut(27, 0.72), pop()),
    (S[34] - 0.42, riser(0.45)), (S[34] + 0.2, boom(1.0)), (S[34] + 0.2, pings(14, 0.9)), (cut(34, 0.45), whoosh(0.2)), (cut(34, 0.75), pop()),
    (cut(35, 0.3), pop()), (cut(35, 0.66), dundun()),
    (S[36], bigknack(10, 0.06)), (S[36] + 0.05, pop()),
    (S[43], boom(0.8)), (S[43], pop()), (S[39], whoosh(0.3)),
    (S[40] + D[40] * 0.1, tick()), (S[40] + D[40] * 0.4, tick()), (S[40] + D[40] * 0.7, tick()),
    (S[42] + (L[-1]["end"] - S[42]) * 0.8, match()),
    (OUT, bigknack(4, 0.09)), (OUT + 0.5, pop()),
]
sfx = np.zeros(N, np.float32)
for at, x in cues:
    i = int(at * SR)
    sfx[i : i + len(x)] += x[: N - i]
write("audio/sfx.wav", sfx)

# ---------- music: self-composed tense "drama" underscore (own work, free to publish), 142 bpm ----------
# D minor, Dm-Bb-Gm-A: pulsing bass 8ths, staccato 16th string ostinato, clock-tick hats,
# heartbeat kick, low drone; layers build up toward the 300-matches reveal
BPM = 142
BEAT = 60 / BPM
def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
def env(n, dec, att=0.004):
    t = np.arange(n) / SR
    e = np.exp(-t / dec)
    a = min(n, max(1, int(att * SR))); e[:a] *= np.linspace(0, 1, a)
    return e
def saw(f, n, harm=10):
    t = np.arange(n) / SR
    return sum(np.sin(2*np.pi*f*h*t) / h for h in range(1, harm + 1) if f * h < 9000)
def stab(m, dur=0.11):
    n = int(dur * SR)
    x = saw(hz(m), n, 8) * env(n, 0.05, 0.003)
    return (x / 1.6).astype(np.float32)
def bassn(m, dur=0.2):
    n = int(dur * SR)
    x = saw(hz(m), n, 5) * env(n, 0.12, 0.003)
    x[-int(0.015*SR):] *= np.linspace(1, 0, int(0.015*SR))
    return (x / 1.5).astype(np.float32)
def kick():
    n = int(0.22 * SR); t = np.arange(n) / SR
    f = 45 + 80 * np.exp(-t / 0.025)
    return (np.sin(2*np.pi*np.cumsum(f)/SR) * env(n, 0.08)).astype(np.float32)
def noise_hit(dur, dec, hp):
    n = int(dur * SR); x = rng.uniform(-1, 1, n)
    for _ in range(hp): x = np.diff(x, prepend=0)
    return (x / (np.abs(x).max() + 1e-6) * env(n, dec, 0.001)).astype(np.float32)
TICK, KICK = noise_hit(0.03, 0.006, 3), kick()
prog = [(38, [62, 65, 69]), (34, [62, 65, 70]), (31, [62, 67, 70]), (33, [61, 64, 69])]  # Dm Bb Gm A
music = np.zeros(N, np.float32)
def put(at, x, g):
    i = int(at * SR)
    if 0 <= i < N: music[i:i + len(x)] += x[:N - i] * g
# intensity 0..1 over the story: tense start, calmer in the living room, rises with Papa, peak at 300 matches
def level(t):
    pts = [(0, 1.0), (S[6], 0.85), (S[12], 0.75), (S[15], 0.85), (S[24], 0.9), (S[29], 0.95), (S[34], 1.0), (S[39], 0.95), (TOTAL, 0.95)]
    for (t1, a1), (t2, a2) in zip(pts, pts[1:]):
        if t1 <= t <= t2: return a1 + (a2 - a1) * (t - t1) / max(1e-6, t2 - t1)
    return 0.9
bar = 0
while bar * 4 * BEAT < TOTAL:
    t0 = bar * 4 * BEAT
    root, ch = prog[(bar // 2) % 4]  # two bars per chord
    lv = level(t0)
    for e8 in range(8):  # driving bass 8ths, octave jump on the offbeats
        put(t0 + e8 * BEAT / 2, bassn(root + (12 if e8 % 2 else 0)), 0.5 * (1.0 if e8 % 2 == 0 else 0.7))
    arp = [ch[0], ch[1], ch[2], ch[1] + 12 if lv > 0.85 else ch[1]]
    for s16 in range(16):  # staccato string ostinato
        nm = arp[s16 % 4] + (12 if lv >= 0.95 and s16 % 8 >= 4 else 0)
        put(t0 + s16 * BEAT / 4, stab(nm), (0.22 if s16 % 4 == 0 else 0.14) * (0.6 + 0.4 * lv))
    for s16 in range(16):  # clock ticks
        put(t0 + s16 * BEAT / 4, TICK, (0.09 if s16 % 2 == 0 else 0.05) * lv)
    for bt in (0, 0.5, 2, 2.5):  # heartbeat ba-bum
        put(t0 + bt * BEAT, KICK, (0.6 if bt % 1 == 0 else 0.4) * (0.5 + 0.5 * lv))
    # low drone on the chord root, swells over the 2-bar chord
    if bar % 2 == 0:
        n = int(8 * BEAT * SR)
        dr = (saw(hz(root + 12), n, 4) + saw(hz(root + 12) * 1.004, n, 4)) * np.sin(np.linspace(0, np.pi, n)) ** 2
        put(t0, dr.astype(np.float32), 0.07 * lv)
    bar += 1
music /= np.abs(music).max() + 1e-6
# mood: music drops out on the reveals, gets soft and muffled on the sofa, back for the outro
gain = np.ones(N, np.float32)
def drop(a, b, lvl=0.0, ramp=0.06):
    i, j, r = int(a * SR), int(b * SR), int(ramp * SR)
    gain[i:j] = np.minimum(gain[i:j], lvl)
    gain[max(0, i - r):i] = np.minimum(gain[max(0, i - r):i], np.linspace(1, lvl, i - max(0, i - r)))
    gain[j:j + r] = np.minimum(gain[j:j + r], np.linspace(lvl, 1, len(gain[j:j + r])))
drop(cut(12, 0.0), cut(12, 0.5))
drop(S[24], S[25] + 0.4)
drop(S[34] - 0.42, S[34] + 0.9)
drop(cut(35, 0.66), S[43])
soft = int(S[39] * SR), int(OUT * SR)
y = music[soft[0]:soft[1]].copy()
for i in range(1, len(y)):
    y[i] = y[i - 1] + 0.12 * (y[i] - y[i - 1])  # muffled
music[soft[0]:soft[1]] = y * 2.2
drop(OUT, OUT + 0.4)
music *= gain
fade = np.ones(N, np.float32)
fade[-int(0.8 * SR) :] = np.linspace(1, 0, int(0.8 * SR))
write("audio/music.wav", music * fade)

# ---------- mix ----------
sh(
    "ffmpeg", "-v", "error", "-y", "-i", "audio/voice.wav", "-i", "audio/sfx.wav", "-i", "audio/music.wav",
    "-filter_complex",
    "[0]volume=1.0,asplit=3[v][vk][vk2];[1]volume=0.5[s0];[s0][vk]sidechaincompress=threshold=0.02:ratio=8:attack=5:release=300[s];"
    "[2]volume=0.34[m0];[m0][vk2]sidechaincompress=threshold=0.03:ratio=2:attack=10:release=400[m];[v][s][m]amix=inputs=3:normalize=0,"  # effects and music duck under the voice
    "acompressor=threshold=-18dB:ratio=3:attack=5:release=80,loudnorm=I=-12:LRA=6:TP=-1[o]",
    "-map", "[o]", "-ar", str(SR), "-ac", "2", "audio/mix.wav",
)

# ---------- caption groups ----------
STOP = set("ich du er sie es wir ihr der die das den dem ein eine einer und aber mit auf in im ist hat mein meine meinem ihre ihr dir da noch nur was ob von vom mich doch auch hab nie zu".split())
FORCE = {"tinder", "gestern", "eltern", "boxtrainer", "wetter-app", "matches", "vanessa", "reisen", "urlaub", "löschen", "geisel", "klingelt", "früh", "fingern", "zwölfmal", "zeig", "nix", "männer", "gefreut", "moment", "denn", "match", "ernstes", "vierzehn", "luft", "altes", "jacke", "richtung", "rezepte", "dreihundert", "boxclub", "küche", "dragan", "sparringspartner", "tochter", "knacken", "wort", "hand", "beide", "drei", "keiner", "chill"}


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
data = {"mouth": mouth, "total": TOTAL, "lines": [{**{k: r[k] for k in ("n", "who", "start", "end")}, **({"merge": r["merge"]} if r.get("merge") else {})} for r in L], "caps": groups}
html = open("index.html").read()
html = re.sub(r"/\*DATA\*/.*?/\*END\*/", "/*DATA*/" + json.dumps(data, ensure_ascii=False) + "/*END*/", html, flags=re.S)
html = re.sub(r'data-duration="[0-9.]+"(?= data-width)', f'data-duration="{TOTAL}"', html)
html = re.sub(r'(id="stage" class="clip" data-start="0" data-duration=")[0-9.]+', rf"\g<1>{TOTAL}", html)
html = re.sub(r'(id="ui" class="clip" data-start="0" data-duration=")[0-9.]+', rf"\g<1>{TOTAL}", html)
html = re.sub(r'(id="mix" src="audio/mix.wav" class="clip" data-start="0" data-duration=")[0-9.]+', rf"\g<1>{TOTAL}", html)
open("index.html", "w").write(html)
print("total", TOTAL, "groups", len(groups))
