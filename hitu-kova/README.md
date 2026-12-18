# Hitų kova – Lithuanian song guessing game

A party and solo game built on Lithuanian hits. It mixes ideas from four games:

| Source game | What Hitų kova takes from it |
|---|---|
| **Muzikinis žaidimas** (LRT, 2016–17) | Teams competing in a studio-style show: the **Vakarėlis** (party) and **Kova** (competitive) modes |
| **Songless / Heardle** | A clip that grows longer after each wrong guess: **Trumpiausias klipas** (with your own MP3s) |
| **Bandle** | Layers that are revealed one by one, six tries, a shareable result grid: **Atspėk dainą** and **Dienos daina** |
| **SongTrivia** | Timed 4-option questions where speed gives extra points: **Viktorina**, **Dvikova**, **Greitas raundas** |

Live version (private to the owner until shared): https://claude.ai/artifact/7D7JPxbmJz3CZWWcPaKNqP

## Game modes

| Mode | Players | How it works |
|---|---|---|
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
  The page lives on claude.ai, so the TV's browser must be logged in to claude.ai. Usually easier: a laptop connected by HDMI, or casting a Chrome tab to the TV, with a wireless keyboard or the laptop's arrow keys as the remote.

## Why the built-in modes have no audio

1. The claude.ai page sandbox blocks loading media, YouTube or Spotify players from other sites.
2. Copying the actual songs into the game would break copyright.

So the built-in modes use knowledge clues, and every answer has "Klausyti YouTube / Spotify" search links that open outside. Real audio comes from **Mano muzika**, with files the player already owns, played locally.

## Files

```
hitu-kova/
  index.html        page shell: header, <main id="view">, scripts in order
  css/style.css     all styles: flag colours (yellow/green/red), light + dark theme, phone/desktop/TV sizes
  js/data.js        song database (HK.SONGS, 55 songs) and hand-written trivia (HK.TRIVIA)
  js/core.js        helpers: storage, random, Lithuanian plurals, sounds, modal, screen router, arrow-key navigation, players/teams
  js/modes.js       question generator, autocomplete, the five built-in games and the daily song
  js/audio.js       "Mano muzika": ID3/MP4 tag reader, IndexedDB library, Web Audio player with layers, three audio games
  js/app.js         home, setup, results, records, rules, song list, header buttons, start-up
```

Plain JavaScript (no build step, no `?.`/`??`, no newest CSS) so it also runs in older smart-TV browsers.

## Adding songs (the database is meant to grow)

Open `js/data.js` and add one line to `HK.SONGS`:

```js
{id:'unikalus-id', t:'Pavadinimas', a:'Atlikėjas', y:2024, g:'pop', l:'lt', d:2,
 e:'🎵🌙', tr:'English translation', f:'A fact that does not name the song or the artist.',
 ev:[2024, 14], mama:2024, alb:'Album'},
```

- `id` never changes later: daily results and records refer to it.
- `y: null` plus `dec:'2000-ieji'` if the exact year is not known; `ya:true` if the year is approximate.
- `g` genre: pop, rokas, estrada, hiphopas, elektronika, folk, funk. `l` language: lt, en, zem, fr, es, multi.
- `d` difficulty: 1 everyone knows it, 2 well known, 3 for experts.
- `ev` only for Eurovision entries: `[year, place]`, `'SF'` (did not reach the final) or `'X'` (contest cancelled).
- `mama` only if the song won M.A.M.A. "Metų daina" (song of the year).

Trivia questions are generated automatically from these fields (artist, year, Eurovision place and city, M.A.M.A., emoji, translation, "which came first"). Extra hand-written questions go to `HK.TRIVIA`.

The daily song is chosen from songs with `d` ≤ 2 in a fixed shuffled order. Adding songs changes future daily songs, which is fine.

## Running it locally

```bash
cd hitu-kova
python3 -m http.server 8765    # serves this folder at http://localhost:8765
```

`python3 -m http.server` starts Python's built-in static web server in the current folder. A server is needed (instead of opening the file directly) because browsers restrict some features for `file://` pages.

## Testing that was done

Automated browser play-through (Playwright + Chromium) at **phone 390×844 (touch)**, **desktop 1366×768** and **TV 1920×1080**:
daily song (wrong guess, skip, right guess, share, stored result), Atspėk dainą solo and with 2 players, 1,800 generated trivia questions checked for broken options, Viktorina solo (including timer running out and keyboard answers) and with 2 players, Laiko juosta solo (win and lose) and with 2 players, Dvikova (touch and keyboard), Vakarėlis (full game until a winner), Mano muzika (6 test files: tag reading, matching to the database, editing, all 3 audio modes, playback progress, library kept after reload), song list search, records, rules, arrow-key navigation and Escape, dark theme, "Didinti" big mode. Result: no JavaScript errors, no horizontal overflow on the phone. The page was also checked inside the claude.ai viewer sandbox (light and dark theme): it starts, fonts load, and automatic keyboard focus waits until the player has touched the page, because the sandbox refuses focus before that.

## Ideas for later

- More songs: 2010s radio hits (e.g. Radiocentras / M.A.M.A. nominees), 90s pop, more hip-hop.
- Multi-device mode: TV shows the question, phones are buzzers (the claude.ai "room" capability can do real-time presence).
- Shared leaderboard between friends (claude.ai "db" capability).
- Lyrics-based layer ("finish the line") – needs short, self-written paraphrases because lyrics are copyrighted.

## Sources used for the song facts

LRT (Muzikinis žaidimas), Wikipedia (Lithuania in the Eurovision Song Contest; Radiocentro muzikos apdovanojimai), eurovisionworld.com, escxtra.com, 15min.lt (M.A.M.A. 2019/2020), music.lt, popdainos.lt, kworb.net, ytop.lt.
