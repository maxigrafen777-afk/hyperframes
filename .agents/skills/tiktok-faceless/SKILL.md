---
name: tiktok-faceless
description: Plan, script, produce and ship faceless German-language TikTok videos with HyperFrames, aimed at growing an account into the TikTok Creator Rewards Program (10k followers, 100k views/30 days, original videos over 1 minute). Use when the person wants a TikTok/Reels/Shorts episode, a niche or content plan, hooks, a posting schedule, or a check whether a video qualifies for Creator Rewards.
---

# Faceless TikTok → Creator Rewards

Every video is built in HyperFrames (HTML → MP4) with a German voiceover from Fish Audio. No face, no camera, no reused footage. Read `/hyperframes` for the render contract before the first composition. Stand der Regeln: **21.12.2026**. Re-check them (below) when this date is older than about 3 months.

## The hard gates (Creator Rewards, DE)

| Gate         | Value                                                                                                               | What it means here                                                                                                                                   |
| ------------ | ------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Country      | Germany is eligible (one of 8 countries; also US, UK, FR, JP, KR, MX, BR)                                           | Personal account, **not** a business account. Payout via PayPal.                                                                                     |
| Age          | 18+                                                                                                                 | —                                                                                                                                                    |
| Followers    | 10,000 authentic                                                                                                    | No bought followers or engagement pods. They get filtered and can cost you eligibility.                                                              |
| Views        | 100,000 authentic in the last 30 days                                                                               | Across all videos.                                                                                                                                   |
| Video length | **over 1 minute**                                                                                                   | Target **62–90 s**. Never 59–60 s.                                                                                                                   |
| Paid views   | ≥ 1,000 qualified For You views per video, then it earns                                                            | Views under ~5 s and views of non-original posts don't count.                                                                                        |
| Originality  | Your own script, voice, visuals, edit                                                                               | Excluded: reposts, compilations, clips with watermarks, gameplay or film footage under voice, photo-mode slideshows, duets/stitches, looping filler. |
| AI label     | Turn on TikTok's AI-generated content label when the voice is synthetic or a realistic person or scene is generated | The label itself doesn't cut reach. Unlabelled realistic AI can get removed.                                                                         |

Unoriginal-content strikes count against the whole account. One shortcut video can hurt every other video.

To re-check: search "TikTok Creator Rewards Program eligibility" on `support.tiktok.com` and TikTok Creator Academy, and verify the country list, thresholds and minimum length. Update this table and the date when anything changed.

## Niche

The chosen niche and its alternatives are in `references/niches.md` (research of Dec 2026, with sources). AI-native formats (micro-dramas, history POV, AI music personas) and the current AI trend charts are in `references/ai-niches.md`. For the couple series (Cindy & Achmed, chunky 3D toy style) read `references/vorbild-analyse.md` first: beat plan, script rules, voices, cut rate and caption style measured from the reference videos. Topic backlog (debatable cheating, jealousy and fight stories, each with a comment question): `references/themen-cindy-achmed.md`. Default: **"Deutschland in Daten": animated maps and charts that answer one surprising question about money, history or everyday life in under 90 s.** This is what HyperFrames does better than template tools (registry maps, charts, kinetic type), and it sits in the higher-paying finance and education tier. Stay in one niche for the first 60 videos. Switching resets what the algorithm has learnt about your audience.

## Episode workflow

1. **Topic.** Pick from the backlog in `references/niches.md` or find a new one. A good topic is a question the viewer has already wondered about ("Warum ist Butter so teuer geworden?"), with one surprising answer that can be _shown_ on a map or chart. Check facts against a primary source (Destatis, Bundesbank, Eurostat, Wikipedia with sources) and note the source in the caption.
2. **Script.** Use `references/script-formula.md`. 170–230 words of German ≈ 65–85 s. The hook is the first sentence and appears on screen within 0.3 s.
3. **Voiceover.** Run `bash .claude/skills/tiktok-faceless/scripts/fish_tts.sh script.txt assets/voice.mp3`. Keep the same voice on every episode: the voice is the brand.
4. **Timing.** Run `npx hyperframes transcribe assets/voice.mp3` to get word timestamps for captions and beat timing.
5. **Composition.** `npx hyperframes init ep-XXX`, then set the root to **1080×1920, 30 fps**, `data-duration` = voice length + 0.5 s. Keep text and key visuals inside the safe zone: top 160 px and bottom 380 px are covered by TikTok UI, and so is the right 140 px (buttons). Search `/hyperframes-registry` for maps, charts, counters and caption styles before hand-building. Something new must happen every 2–3 s (new number, zoom, map highlight, cut).
6. **Captions.** Burned-in, word-by-word, large (≥ 64 px), high contrast, in the middle third. About 80 % of viewers watch on mute at the start.
7. **Sound.** Quiet music bed under the voice (−18 to −22 dB relative) and small hits on reveals (`/media-use`). Use no copyrighted music in the render. Add a trending sound in the TikTok app at ~1–5 % volume if wanted.
8. **Check and render.** `npx hyperframes lint`, `npx hyperframes check`, then render. Watch frames at 0 s, 1 s, 3 s and the last second. Run `bash .claude/skills/tiktok-faceless/scripts/qualify.sh out.mp4` to confirm length > 60 s and 1080×1920.
9. **Post package.** Write `post.md` next to the project: caption (hook rephrased + question to drive comments + source), 3–5 hashtags (1 broad, 2–3 niche, no #fyp spam), a cover frame time, and a pinned-comment text. Searchable words in the caption and on screen: TikTok is a search engine in DE, so name the topic literally ("Mietpreise München 2026").

## Growth plan

`references/growth-plan.md` has the 90-day plan, posting times and the weekly review. In short: 1–2 videos a day for the first 30 days, then double down on the format of the top 20 %. Every week, read retention (where viewers leave) for the 3 best and 3 worst videos and change one variable at a time.

## Rules for this skill

- Never promise virality or income; report what the data shows.
- No financial, legal or medical advice framed as advice: explain, show sources, say "keine Anlageberatung" where money decisions are touched.
- No real private individuals, no victims' families, no unverified crime claims.
- Do not automate posting, likes, follows or comments. That breaks TikTok's terms. The person uploads by hand (or via TikTok's official scheduler in TikTok Studio).

## Check before posting

Score every script with the `tiktok-viral` skill before producing it, and run `tiktok-video-review` on every render before it is sent or posted.
