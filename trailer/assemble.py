# Assemble the Anytown trailer from Blender clips, game stills, voiceover
# lines and procedural music. Run after sessions for captures/VO exist:
#
#   python3 trailer/assemble.py
#
# Inputs (renders/): trailer-src/{shot-orbit.mp4,shot-monument.mp4},
# trailer-stills/*.png, trailer-voice/line*.wav, trailer/music.wav.
# Output: renders/anytown-trailer.mp4 (1280x720, loudness-normalized).

import os
import subprocess
import sys
import wave

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def p(*parts):
    return os.path.join(ROOT, *parts)


def wav_dur(path):
    with wave.open(path) as w:
        return w.getnframes() / w.getframerate()


LINES = [p("renders/trailer-voice", f"line{i}.wav") for i in range(1, 8)]
durs = [wav_dur(f) + 0.7 for f in LINES]
SEG = []  # (kind, source, seconds, [drawtext strings])
SEG.append(("clip", p("renders/trailer-src/shot-orbit.mp4"), durs[0], []))
SEG.append(("still", p("renders/trailer-stills/view-normal.png"), durs[1],
             ["ANYTOWN, USA"]))
for i, name in enumerate(["view-normal", "view-pixel", "view-ascii", "view-cyber", "view-cinema"]):
    SEG.append(("still", p(f"renders/trailer-stills/{name}.png"), durs[2] / 5,
                [name.split("-")[1].upper()]))
SEG.append(("still", p("renders/trailer-stills/weather-rain.png"), durs[3] / 2, ["REAL WEATHER · REAL SKY"]))
SEG.append(("still", p("renders/trailer-stills/weather-snow.png"), durs[3] / 2, []))
SEG.append(("still", p("renders/trailer-stills/locator.png"), durs[4] / 3, ["LIVE RADIO · LIVE FLIGHTS · REAL TRANSIT"]))
SEG.append(("still", p("renders/trailer-stills/metro-panel.png"), durs[4] / 3, []))
SEG.append(("still", p("renders/trailer-stills/metro-arrival.png"), durs[4] / 3, []))
SEG.append(("clip", p("renders/trailer-src/shot-monument.mp4"), durs[5],
             ["2.7 MB · NO ACCOUNT · WORKS OFFLINE-ISH"]))
SEG.append(("still", p("renders/trailer-stills/view-ascii.png"), durs[6] + 2.5,
             ["ANYTOWN, USA", "Explore the real country, remixed.",
              "Three.js · OpenStreetMap · OpenFreeMap",
              "Open-Meteo · National Weather Service · adsb.lol",
              "Radio Browser · Wikipedia · Vertex City · Blender"]))

total = sum(s[2] for s in SEG)
inputs, filters, labels = [], [], []
vo_starts = []
cursor = 0.0
line_starts = {}
acc = 0.0
for d in durs:
    line_starts[len(line_starts)] = acc
    acc += d

# segment index -> voice line index (segments 0..7 groups)
seg_voice = {0: 0, 1: 1, 2: 2, 7: 3, 9: 4, 12: 5, 13: 6}

inp_idx = 0
for i, (kind, src, dur, texts) in enumerate(SEG):
    frames = max(1, int(dur * 30))
    if kind == "clip":
        inputs += ["-i", src]
        v = f"[{inp_idx}:v]trim=duration={dur:.2f},setpts=PTS-STARTPTS,fps=30,scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720"
    else:
        inputs += ["-i", src]
        v = f"[{inp_idx}:v]scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720,zoompan=z='1+0.07*on/{frames}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={frames}:s=1280x720:fps=30"
    inp_idx += 1
    if i == len(SEG) - 1:
        v += ",eq=brightness=-0.30:saturation=0.55"
    for j, text in enumerate(texts):
        esc = text.replace("'", "").replace(":", "\\:")
        y = 560 if j == 0 else (612 if j == 1 else 250 + j * 40)
        size = 54 if j == 0 else (34 if j == 1 else 27)
        v += (f",drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf:text='{esc}'"
              f":fontcolor=white:fontsize={size}:x=(w-text_w)/2:y={y}"
              f":alpha='if(lt(t,0.5),t*2,if(lt(t,{dur-0.6:.2f}),1,max(0,{dur:.2f}-t)))'"
              if len(texts) > 1 else
              f",drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf:text='{esc}'"
              f":fontcolor=white:fontsize={size}:x=(w-text_w)/2:y={y}:alpha='if(lt(t,1),t,if(gt(t,{max(0.1,dur-1.2):.2f}),max(0,{dur:.2f}-t),1))'")
    filters.append(f"{v},setsar=1[v{i}]")
    labels.append(f"[v{i}]")

audio_inputs = []
for i, line in enumerate(LINES):
    inputs += ["-i", line]
    audio_inputs.append(inp_idx); inp_idx += 1
inputs += ["-i", p("renders/trailer/music.wav")]
music_idx = inp_idx

# VO placement at segment starts
starts = []
acc = 0.0
seg_groups = [(0, durs[0]), (1, durs[1]), (2, durs[2]), (7, durs[3]), (9, durs[4]), (12, durs[5]), (13, durs[6] + 2.5)]
for seg_i, seg_dur in seg_groups:
    starts.append(sum(s[2] for s in SEG[:seg_i]))
mix = []
for n, ai in enumerate(audio_inputs):
    mix.append(f"[{ai}:a]adelay={int(starts[n]*1000)}|{int(starts[n]*1000)},aresample=44100[vo{n}]")
allv = "".join(f"[vo{n}]" for n in range(len(audio_inputs)))
filters += mix
filters.append(f"{allv}amix=inputs={len(audio_inputs)}:normalize=0[voice]")
filters.append(f"[{music_idx}:a]atrim=duration={total:.2f},asetpts=PTS-STARTPTS,volume=0.34,afade=t=out:st={max(0,total-3):.2f}:d=3[music]")
filters.append("[voice][music]amix=inputs=2:weights=1 0.55:normalize=0[aout]")
filters.append("".join(labels) + f"concat=n={len(SEG)}:v=1:a=0[vout]")

out_mp4 = p("renders/anytown-trailer.mp4")
cmd = ["ffmpeg", "-y", *inputs,
       "-filter_complex", ";".join(filters),
       "-map", "[vout]", "-map", "[aout]",
       "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "17", "-preset", "medium",
       "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", out_mp4]
print("segments:", [(s[0], round(s[2], 1)) for s in SEG], "total", round(total, 1))
print("voice starts:", [round(s, 1) for s in starts])
subprocess.run(cmd, check=True)
print("wrote", out_mp4)
