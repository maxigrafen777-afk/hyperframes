#!/usr/bin/env bash
# Check a render against the Creator Rewards format: > 60 s, 9:16 (1080x1920), has audio.
# Usage: qualify.sh <video.mp4>
set -euo pipefail
f="${1:?video.mp4}"; ok=1
dur=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$f")
wh=$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=s=x:p=0 "$f")
aud=$(ffprobe -v error -select_streams a -show_entries stream=codec_type -of csv=p=0 "$f" | head -1)
awk -v d="$dur" 'BEGIN{exit !(d>61)}' && echo "ok    length ${dur}s" || { echo "FAIL  length ${dur}s (needs > 61 s for safety)"; ok=0; }
[ "$wh" = "1080x1920" ] && echo "ok    size $wh" || { echo "FAIL  size $wh (needs 1080x1920)"; ok=0; }
[ "$aud" = "audio" ] && echo "ok    audio track" || { echo "FAIL  no audio track"; ok=0; }
[ $ok = 1 ] && echo "qualifies on format. Originality and the AI label are checked by hand." || exit 1
