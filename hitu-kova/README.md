# Hitų kova – Lithuanian song guessing game

A party and solo game built on Lithuanian hits. It mixes ideas from four games:

| Source game | What Hitų kova takes from it |
|---|---|
| **Muzikinis žaidimas** (LRT, 2016–17) | Teams competing in a studio-style show: the **Vakarėlis** (party) and **Kova** (competitive) modes |
| **Songless / Heardle** | A clip that grows longer after each wrong guess: **Trumpiausias klipas** (songs from YouTube on the website, or your own MP3s) |
| **Bandle** | Layers that are revealed one by one, six tries, a shareable result grid: **Atspėk dainą** and **Dienos daina** |
| **SongTrivia** | Timed 4-option questions where speed gives extra points: **Viktorina**, **Dvikova**, **Greitas raundas**, **Muzikinė dvikova** |

Where it runs:

- **Own website** (planned: https://muzikinis-zaidimas.getlumos.com): everything, including the real songs playing from YouTube inside the game. Setup: [deploy/README.md](deploy/README.md).
- **claude.ai** (private to the owner until shared): https://claude.ai/artifact/7D7JPxbmJz3CZWWcPaKNqP. Everything except YouTube, which the claude.ai sandbox blocks; the YouTube modes hide themselves there.

## Game modes

| Mode | Players | How it works |
|---|---|---|
| **Klausyk ir spėk** (listen and guess, own website only) | | Real songs from YouTube, played inside the game with the video hidden until the answer: |
| · Trumpiausias klipas | 1 or 2–6 (turns) | The clip grows 1 → 2 → 4 → 7 → 11 → 16 s. Right on the first clip = 6 pts … last clip = 1 pt. Clips start in the middle of the song (0:40–1:00), not at the intro. |
| · Greitas raundas | 1 or 2–6 (turns) | The song plays, pick the title from 4 options. 100 pts + up to 100 for speed. The timer (10/15/20 s) starts only when the song really plays. |
| · Muzikinė dvikova | 2 on one screen | The song plays, whoever first presses the right title wins the round; a wrong answer locks you out. Same keys and rotated top half as **Dvikova**. |
| **Dienos daina** (daily song) | 1 | Same song for everyone each day. 6 clue layers. Keeps streak, best streak and a copyable 🟩⬛🟥 result. |
| **Atspėk dainą** (guess the song) | 1 or 2–6 (turns) | Layers: emoji rebus → year and genre → fact → translated title → artist → letter boxes. Guess on layer 1 = 6 pts … layer 6 = 1 pt. |
| **Viktorina** (trivia) | 1 or 2–6 (turns) | 4 options (some "which came first?" questions have 2). 100 pts + up to 100 for speed. Timer 10/15/20 s or none. |
| **Laiko juosta** (timeline, like Hitster) | 1 or 2–6 | Put each song in the right place by release year. Solo: 3 lives, goal 10. Kova: shared line, 1 pt per correct card. |
| **Dvikova** (duel) | 2 on one screen | Same question for both. First correct answer wins the round; a wrong answer locks you out. On a phone the top half is rotated for the opposite player. |
| **Vakarėlis** (party) | 2–4 teams | Hum / explain / mime a song shown on the phone, the team guesses. Timer 45/60/90 s. First team to 10/15/20 after a full round wins. |
| **Mano muzika** (your music) | 1 or 2–6 | Load your own MP3/WAV/OGG/FLAC files. Three audio modes: **Trumpiausias klipas** (0.5 → 1 → 2 → 4 → 8 → 16 s), **Sluoksniai** (bass only → no vocals → muffled → full mix, made with Web Audio filters), **Greitas raundas** (clip + 4 options). Files stay in the browser (IndexedDB) and are never uploaded. |

Difficulty (**Lengvas / Vidutinis / Žinovas**) picks songs by how well known they are (field `d` in the database).

## Controls

- **Phone / tablet:** tap. Inputs are at least 16 px so iOS does not zoom.
- **Computer:** mouse, or keyboard: trivia answers `1`–`4` or `A`–`D`; duel player 1 `1`–`4` / `Q W E R`, player 2 `7 8 9 0` / `U I O P`; party `→`/`Enter` = guessed, `←` = skip; `Space`/`P` plays the clip in audio modes; `Esc` = back / quit.
- **TV (browser on a smart TV, or a laptop on HDMI):** arrow keys of the remote move focus between buttons (spatial navigation), `OK`/`Enter` presses. The **Didinti** button in the header makes all text bigger for sofa distance. **Visas ekranas** = full screen.
  On the own website any TV browser works without logging in. The claude.ai version needs the TV's browser to be logged in to claude.ai. Often easier: a laptop on HDMI or a Chrome tab cast to the TV, with the laptop's arrow keys as the remote.
- **Install like an app:** on the website, "Add to Home Screen" (iPhone: Share menu; Android Chrome: ⋮ menu) opens the game full-screen with its own icon.

## Where the music comes from

The game never contains the songs themselves (that would break copyright). The sound comes from one of two places:

1. **YouTube's official embedded player** (`js/yt.js`), on the own website.
   - Each song in `js/data.js` lists one or two official YouTube videos.
   - One hidden player is reused for the whole game.
   - The game notices ads, the iPhone "tap to play" case and dead videos: it tells the players what to do, falls back to the next video or another song, and remembers dead videos.
   - After each answer **▶ Žiūrėti ir klausyti** shows the video. Every song in **Dainų sąrašas** has **▶ Klausyti**.
2. **Mano muzika**: the player's own audio files, played locally (works everywhere, also on claude.ai).

On claude.ai the sandbox blocks other sites' players. There the knowledge-clue modes are the main game, and "Klausyti" opens YouTube / Spotify searches in a new tab.

**A wrong or dead video?**

- In the game: **Dainų sąrašas** → **▶ Klausyti** → **Kitas įrašas**, then paste any YouTube link. Add `&t=65` to start the clips at 1:05. This is saved in that browser only.
- For everyone: change the song's `yt:[…]` in `js/data.js` and redeploy.

YouTube's rules expect embedded players to be visible. Playing them hidden is fine for a private game among friends, but a public version should show the video.

## Files

```
hitu-kova/
  index.html        page shell: header, <main id="view">, scripts in order
  manifest.webmanifest  "Add to Home Screen" info (name, colours, icons)
  img/              app icons (SVG + PNG 180/192/512)
  css/style.css     all styles: flag colours (yellow/green/red), light + dark theme, phone/desktop/TV sizes, the YouTube player panel
  js/data.js        song database (HK.SONGS, 55 songs) and hand-written trivia (HK.TRIVIA)
  js/core.js        helpers: storage, random, Lithuanian plurals, sounds, modal, screen router, arrow-key navigation, players/teams
  js/yt.js          YouTube player: loading the official API, timed clips, ads / tap / dead-video handling, "Kitas įrašas" override, the three YouTube mode definitions
  js/modes.js       question generator, autocomplete, the five built-in games and the daily song
  js/audio.js       "Mano muzika": ID3/MP4 tag reader, IndexedDB library, Web Audio player with layers; growing-clip and quick-round games (for MP3s and YouTube)
  js/app.js         home, "Klausyk ir spėk" hub, setup, results, records, rules, song list, header buttons, start-up
  deploy/           server setup: README.md (step-by-step guide), deploy.sh (install/update), Nginx and Apache configs
```

Plain JavaScript (no build step, no `?.`/`??`, no newest CSS) so it also runs in older smart-TV browsers.

## Adding songs (the database is meant to grow)

Open `js/data.js` and add one line to `HK.SONGS`:

```js
{id:'unikalus-id', t:'Pavadinimas', a:'Atlikėjas', y:2024, g:'pop', l:'lt', d:2,
 e:'🎵🌙', tr:'English translation', f:'A fact that does not name the song or the artist.',
 ev:[2024, 14], mama:2024, alb:'Album', yt:['AbCdEfGhIjK'], ys:60},
```

- `id` never changes later: daily results and records refer to it.
- `y: null` plus `dec:'2000-ieji'` if the exact year is not known; `ya:true` if the year is approximate.
- `g` genre: pop, rokas, estrada, hiphopas, elektronika, folk, funk. `l` language: lt, en, zem, fr, es, multi.
- `d` difficulty: 1 everyone knows it, 2 well known, 3 for experts.
- `ev` only for Eurovision entries: `[year, place]`, `'SF'` (did not reach the final) or `'X'` (contest cancelled).
- `mama` only if the song won M.A.M.A. "Metų daina" (song of the year).
- `yt` YouTube video IDs: the 11 characters after `v=` in a YouTube link. The first is played; the others are back-ups if it is deleted or blocks embedding. Prefer the artist's official upload.
- `ys` (optional) the second where clips start, if the default (0:40–1:00) lands on a quiet part.

Trivia questions are generated automatically from these fields (artist, year, Eurovision place and city, M.A.M.A., emoji, translation, "which came first"). Extra hand-written questions go to `HK.TRIVIA`.

The daily song is chosen from songs with `d` ≤ 2 in a fixed shuffled order. Adding songs changes future daily songs, which is fine.

## Running it locally

```bash
cd hitu-kova
python3 -m http.server 8765    # serves this folder at http://localhost:8765
```

`python3 -m http.server` starts Python's built-in static web server in the current folder. A server is needed (instead of opening the file directly) because browsers restrict some features for `file://` pages, and YouTube refuses to play inside a `file://` page. On `http://localhost` the YouTube modes work too. Add `?yt=0` to the address to test the game as it behaves without YouTube (like on claude.ai).

## Testing that was done

Automated browser play-through (Playwright + Chromium) at **phone 390×844 (touch)**, **desktop 1366×768** and **TV 1920×1080**:
daily song (wrong guess, skip, right guess, share, stored result), Atspėk dainą solo and with 2 players, 1,800 generated trivia questions checked for broken options, Viktorina solo (including timer running out and keyboard answers) and with 2 players, Laiko juosta solo (win and lose) and with 2 players, Dvikova (touch and keyboard), Vakarėlis (full game until a winner), Mano muzika (6 test files: tag reading, matching to the database, editing, all 3 audio modes, playback progress, library kept after reload), song list search, records, rules, arrow-key navigation and Escape, dark theme, "Didinti" big mode. Result: no JavaScript errors, no horizontal overflow on the phone. The page was also checked inside the claude.ai viewer sandbox (light and dark theme): it starts, fonts load, and automatic keyboard focus waits until the player has touched the page, because the sandbox refuses focus before that.

YouTube modes:

- **How they were tested.** YouTube itself is not reachable from the build machine, so they were played against a fake YouTube API that behaves like the real one: loading, buffering, playing, pausing, error codes, an ad before the song, and a player that needs a tap.
- **Checked at phone, desktop and TV sizes:**
  - all three modes to the end; clip length and the second clip reusing the player
  - scoring and the reveal panel
  - falling back to a back-up video and to a spare song, with dead videos remembered
  - the ad and tap help panels
  - keyboard play
  - the "Kitas įrašas" link parser
  - the whole game with YouTube blocked: the YouTube modes hide and links are shown
- **Server.** The same flows ran through the Nginx config under the real host name. See [deploy/README.md](deploy/README.md#what-was-tested-and-what-was-not).
- **Not yet checked:** real YouTube playback. Check it once on the live site.

## Ideas for later

- More songs: 2010s radio hits (e.g. Radiocentras / M.A.M.A. nominees), 90s pop, more hip-hop. Each new song needs a `yt` ID for the YouTube modes.
- "Finish the lyric" round in the YouTube modes: the song stops, players pick the next line (needs short self-written paraphrases, not real lyrics).
- Multi-device mode: TV shows the question, phones are buzzers (the claude.ai "room" capability can do real-time presence).
- Shared leaderboard between friends (claude.ai "db" capability).
- Lyrics-based layer ("finish the line") – needs short, self-written paraphrases because lyrics are copyrighted.

## Sources used for the song facts

LRT (Muzikinis žaidimas), Wikipedia (Lithuania in the Eurovision Song Contest; Radiocentro muzikos apdovanojimai), eurovisionworld.com, escxtra.com, 15min.lt (M.A.M.A. 2019/2020), music.lt, popdainos.lt, kworb.net, ytop.lt.
