# Trailer v2 assembly: Blender opener, real driving footage (rain -> ASCII),
# views montage, weather stills, locator/portals/Metro, credits card.
# No DC footage anywhere — the portal hop is Anytown -> Chicago.
#
#   python3 trailer/assemble2.py
#
# Inputs: renders/trailer-src/*.mp4, renders/trailer-stills/*.png,
# renders/trailer-voice/line*.wav, renders/trailer/music.wav.
# Output: renders/anytown-trailer-v2.mp4 (1280x720, letterboxed, graded).

import os
import subprocess
import wave

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def p(*parts):
    return os.path.join(ROOT, *parts)


def wav_dur(path):
    with wave.open(path) as w:
        return w.getnframes() / w.getframerate()


LINES = [p("renders/trailer-voice", f"line{i}.wav") for i in range(1, 8)]
durs = [wav_dur(f) + 0.7 for f in LINES]

# (kind, source, dur, texts, trim_start)
SEG = [
    ("clip", "renders/trailer-src/shot-orbit.mp4", durs[0], [], 0),
    ("clip", "renders/trailer-src/drive-rain.mp4", durs[1], ["ANYTOWN, USA"], 0),
]
for name in ["view-normal", "view-pixel", "view-ascii", "view-cyber", "view-cinema"]:
    SEG.append(("still", f"renders/trailer-stills/{name}.png", durs[2] / 5,
                [name.split("-")[1].upper()]))
SEG.append(("still", "renders/trailer-stills/weather-rain.png", durs[3] / 2, ["REAL WEATHER · REAL SKY"]))
SEG.append(("still", "renders/trailer-stills/weather-snow.png", durs[3] / 2, []))
g5 = durs[4]
SEG.append(("still", "renders/trailer-stills/locator.png", g5 * 0.28, ["LIVE RADIO · LIVE FLIGHTS · REAL TRANSIT"]))
SEG.append(("clip", "renders/trailer-src/portal-walk.mp4", 2.4, [], 0))
SEG.append(("still", "renders/trailer-stills/metro-panel.png", g5 * 0.16, []))
SEG.append(("clip", "renders/trailer-src/chicago-drive.mp4", g5 - g5 * 0.28 - 2.4 - g5 * 0.16, [], 0))
SEG.append(("clip", "renders/trailer-src/shot-orbit.mp4", durs[5],
             ["2.7 MB · NO ACCOUNT · WORKS OFFLINE-ISH"], 0))
SEG.append(("still", "renders/trailer-stills/view-ascii.png", durs[6] + 2.5,
             ["ANYTOWN, USA", "Explore the real country, remixed.",
              "Three.js · OpenStreetMap · OpenFreeMap",
              "Open-Meteo · National Weather Service · adsb.lol",
              "Radio Browser · Wikipedia · Vertex City · Blender"]))

total = sum(s[2] for s in SEG)
VO_AT_SEG = {0: 0, 1: 1, 2: 2, 7: 3, 9: 4, 13: 5, 14: 6}
starts = []
acc = 0.0
for i, s in enumerate(SEG):
    if i in VO_AT_SEG:
        starts.append(acc)
    acc += s[2]

FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
inputs, filters, labels = [], [], []
inp = 0
for i, seg in enumerate(SEG):
    kind, src, dur, texts = seg[:4]
    trim0 = seg[4] if len(seg) > 4 else 0
    frames = max(1, int(dur * 30))
    if kind == "clip":
        inputs += ["-i", p(src)]
        src_durs = {"shot-orbit.mp4": 6.0, "drive-rain.mp4": 11.0, "portal-walk.mp4": 2.4, "chicago-drive.mp4": 5.0}
        avail = src_durs.get(os.path.basename(src), dur) - trim0
        pad = max(0.0, dur - avail)
        v = (f"[{inp}:v]trim=start={trim0}:duration={dur:.2f},setpts=PTS-STARTPTS,"
             f"tpad=stop_mode=clone:stop_duration={pad:.2f},fps=30,"
             "scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720")
    else:
        inputs += ["-i", p(src)]
        v = (f"[{inp}:v]scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720,"
             f"zoompan=z='1+0.07*on/{frames}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'"
             f":d={frames}:s=1280x720:fps=30")
    inp += 1
    if i == len(SEG) - 1:
        v += ",eq=brightness=-0.30:saturation=0.55"
    for j, text in enumerate(texts):
        esc = text.replace("'", "").replace(":", "\\:")
        y = 560 if j == 0 else (612 if j == 1 else 250 + j * 40)
        size = 54 if j == 0 else (34 if j == 1 else 27)
        if len(text) > 28 and j == 0:
            size = 38
        if len(texts) > 1:
            alpha = f"if(lt(t,0.5),t*2,if(lt(t,{dur-0.6:.2f}),1,max(0,{dur:.2f}-t)))"
        else:
            alpha = f"if(lt(t,1),t,if(gt(t,{max(0.1, dur-1.2):.2f}),max(0,{dur:.2f}-t),1))"
        v += (f",drawtext=fontfile={FONT}:text='{esc}':fontcolor=white:fontsize={size}"
              f":x=(w-text_w)/2:y={y}:alpha='{alpha}'")
    # blockbuster finish: letterbox bars + vignette + grain, per segment
    v += ",drawbox=x=0:y=0:w=iw:h=58:color=black:t=fill,drawbox=x=0:y=662:w=iw:h=58:color=black:t=fill"
    v += ",vignette=PI/5,noise=alls=3:allf=t"
    filters.append(f"{v},setsar=1[v{i}]")
    labels.append(f"[v{i}]")

audio_idx = []
for line in LINES:
    inputs += ["-i", line]
    audio_idx.append(inp)
    inp += 1
inputs += ["-i", p("renders/trailer/music.wav")]
music_idx = inp

for n, ai in enumerate(audio_idx):
    filters.append(f"[{ai}:a]adelay={int(starts[n]*1000)}|{int(starts[n]*1000)},aresample=44100[vo{n}]")
filters.append("".join(f"[vo{n}]" for n in range(7)) + "amix=inputs=7:normalize=0[voice]")
filters.append(f"[{music_idx}:a]atrim=duration={total:.2f},asetpts=PTS-STARTPTS,volume=0.32,"
               f"afade=t=out:st={max(0,total-3):.2f}:d=3[music]")
filters.append("[voice][music]amix=inputs=2:weights=1 0.55:normalize=0[aout]")
filters.append("".join(labels) + f"concat=n={len(SEG)}:v=1:a=0[vout]")

out_mp4 = p("renders/anytown-trailer-v2.mp4")
cmd = ["ffmpeg", "-y", *inputs, "-filter_complex", ";".join(filters),
       "-map", "[vout]", "-map", "[aout]",
       "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "21", "-preset", "medium",
       "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", out_mp4]
print("total", round(total, 1), "voice starts", [round(s, 1) for s in starts])
subprocess.run(cmd, check=True)
print("wrote", out_mp4)
