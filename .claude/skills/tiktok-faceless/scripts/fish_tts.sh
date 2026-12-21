#!/usr/bin/env bash
# German voiceover via Fish Audio.
# Usage: fish_tts.sh <script.txt> <out.mp3> [voice_id]
# The voice id defaults to $FISH_VOICE_ID, else a calm German narration voice.
# List German voices: curl -s "https://api.fish.audio/model?language=de&sort_by=score&page_size=20" | jq '.items[] | {_id,title,description}'
# Auth: in a cloud session the proxy adds the key; locally set FISH_API_KEY.
set -euo pipefail
in="${1:?script.txt}"; out="${2:?out.mp3}"
voice="${3:-${FISH_VOICE_ID:-90042f762dbf49baa2e7776d011eee6b}}"
command -v jq >/dev/null || { echo "needs jq" >&2; exit 1; }
words=$(wc -w < "$in")
[ "$words" -lt 160 ] && echo "warning: $words words; under ~160 the video may end before 61 s" >&2
body=$(jq -n --rawfile t "$in" --arg r "$voice" '{text: $t, reference_id: $r, format: "mp3", mp3_bitrate: 192}')
auth=()
[ -n "${FISH_API_KEY:-}" ] && auth=(-H "Authorization: Bearer $FISH_API_KEY")
code=$(curl -sS --max-time 300 -X POST https://api.fish.audio/v1/tts \
  -H "Content-Type: application/json" -H "model: s1" "${auth[@]}" \
  -d "$body" -o "$out" -w "%{http_code}")
[ "$code" = "200" ] || { echo "Fish Audio returned HTTP $code:" >&2; cat "$out" >&2; rm -f "$out"; exit 1; }
dur=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$out" 2>/dev/null || echo "?")
echo "wrote $out ($words words, ${dur}s)"
