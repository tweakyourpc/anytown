#!/usr/bin/env bash
# Packs the spoken lines of the opening into src/voice-over.js.
#   scripts/make-narration.sh FOLDER     with build.wav, people.wav, ... one per line below
set -euo pipefail
from=$1;out="$(dirname "$0")/../src/voice-over.js";tmp=$(mktemp -d)
# file, chapter, seconds into the chapter
lines='build build 1.0
people people .7
sky sky .7
country country .7
inside inside .7
learn learn .6
radio radio .5
ride arrive .5
arrive arrive 3.0'
{
  echo '// Made by scripts/make-narration.sh. Do not edit by hand.'
  echo 'export const clips=['
  while read -r file chapter at;do
    ffmpeg -v error -y -i "$from/$file.wav" -af "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.12,areverse,highpass=f=70,loudnorm=I=-17:TP=-1.5:LRA=7,aresample=24000" -ac 1 -c:a libmp3lame -b:a 48k "$tmp/$file.mp3" </dev/null
    length=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$tmp/$file.mp3")
    echo "  {chapter:'$chapter',at:$at,length:$length,data:'$(base64 -w0 "$tmp/$file.mp3")'},"
  done <<<"$lines"
  echo ']'
} >"$out"
grep -oE "chapter:'[a-z]+',at:[0-9.]+,length:[0-9.]+" "$out";wc -c "$out"
