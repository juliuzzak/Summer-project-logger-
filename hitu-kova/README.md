# Hitų kova – Lithuanian song guessing game

A party and solo game built on Lithuanian hits. It mixes ideas from four games:

| Source game | What Hitų kova takes from it |
|---|---|
| **Muzikinis žaidimas** (LRT, 2016–17) | Teams competing in a studio-style show: **Kova telefonais** (friends answer on their phones, like Kahoot), **Vakarėlis** (party) and the competitive modes |
| **Songless / Heardle** | A clip that grows longer after each wrong guess: **Dainos gabalėlis** (half a second of a hit from YouTube, on the website) and **Trumpiausias klipas** (your own MP3s) |
| **Bandle** | Layers that are revealed one by one, six tries, a shareable result grid: **Atspėk dainą** and **Dienos daina** |
| **SongTrivia** | 4-option questions: in **Viktorina**, **Greitas raundas** and **Kova telefonais** speed gives extra points; in **Dvikova** and **Muzikinė dvikova** the first right answer wins |

Where it runs:

- **Own website** (planned: https://muzikinis-zaidimas.getlumous.com): everything, including the real songs playing from YouTube inside the game and Kova telefonais. Setup: [deploy/README.md](deploy/README.md).
- **claude.ai** (private to the owner until shared): https://claude.ai/artifact/7D7JPxbmJz3CZWWcPaKNqP. Everything except YouTube (the claude.ai sandbox blocks it) and Kova telefonais (it needs the rooms server). Those modes hide themselves there.

## Look and words (December 2026)

- **One style everywhere, written down in [DESIGN.md](DESIGN.md)** (in Lithuanian): the dark green stage with the spinning vinyl, and on it the paper cards of Laiko juosta. A song is the same card in every game (a green band with the year, the title, the artist), a song nobody knows yet is the same card face down, and answers and clues are cards too, with a letter or a number in the band.
- **Every colour means something:** yellow = now / press here (one yellow button per screen), green = right, red = wrong or time running out. A player's colour is only the ring around the animal. The decades of Laiko juosta and the four answers of the phone quiz used to have a colour each; those are gone, because they meant nothing. The colour under a game's icon says which game it is: each game has its own, and it is the same on its tile, in the notices **Kambarys** and **Tęsti žaidimą**, in the room, the settings and the rules. The one exception is **Tiesa ar netiesa?**: there the colour is the answer, so **Tiesa** is all green and **Netiesa** all red, on the TV and on the phones.
- **One theme:** the phone's or claude.ai's light/dark setting doesn't change it, so the game looks the same on a phone, a laptop and a TV.
- **The home screen is a game menu:** a title, the vinyl, the daily song, then one tile per game (an icon in the game's own colour, a name, 2–4 words) and four small links (join a room, songs, records, rules). About 60 words instead of 225.
- **Rarely changed things sit behind the gear** (**Nustatymai**, top right): bigger text, the genre packs (off by default), **Foninė muzika** (background music in the lobby and in Viktorina) and **Nuo pirmos natos** (songs start from their beginning instead of a place the game picks, usually near the chorus). The sound button stays in the header.
- **Rules come when asked:** every game has three short steps (`HK.HOW` in `js/app.js`), shown by the **?** button on its setup screen and in **Kaip žaisti**, where each game opens on a tap. About 80 words instead of 820. Details stay where they are needed, e.g. the timeline's tokens explain themselves when tapped.

## Game modes

| Mode | Players | How it works |
|---|---|---|
| **Kova telefonais** (phone battle, own website only) | 2–6 phones + a big screen | The TV or computer opens a **room**: a QR code, a 4-letter code, the players and four games to choose from. Friends scan the code and play on their phones. **Dainų spėjimas** (songs from YouTube, guess the title), **Dainos gabalėlis** (everybody guesses the same song from half a second, without a clock, see [With friends](#with-friends-everybody-guesses-at-once)), **Laiko juosta** (turns go round the phones) or **Viktorina** (a different kind of question every time). The room stays open after the game, so the next one can be chosen without joining again. See [How Kova telefonais works](#how-kova-telefonais-works). |
| **Dainos gabalėlis** (song snippet, like Songless; own website only) | 1 or 2–6 (turns) | Half a second of a well-known song. A wrong guess or **Praleisti** plays the same snippet longer: 0.5 → 1 → 2 → 4 → 8 → 15 s. Right on the first try = 6 pts … sixth = 1 pt. Only hits are used (see [Dainos gabalėlis](#dainos-gabalėlis-how-the-snippet-mode-was-designed)), and the snippet always starts at the same place near the chorus. On the home screen it takes the place of Viktorina. |
| **Klausyk ir spėk** (listen and guess, own website only) | | Real songs from YouTube, played inside the game with the video hidden until the answer: |
| · Greitas raundas | 1 or 2–6 (turns) | The song plays, pick the title from 4 options. 100 pts + up to 100 for speed. The timer (10/15/20 s) starts only when the song really plays. Clips start at a slightly different point each time. |
| · Muzikinė dvikova | 2 on one screen | The song plays to its end (**▶ Dar kartą** plays it again); on a phone the middle bar with the buttons and the right answer is shown twice, once upside down, so both players can read it; whoever first presses the right title gets a point, a wrong answer locks you out. No time limit: **Praleisti** moves on. Same keys and layout as **Dvikova**. |
| **Dienos daina** (daily song) | 1 | Same song for everyone each day. 6 clue layers. Keeps streak, best streak and a copyable 🟩⬛🟥 result. |
| **Atspėk dainą** (guess the song) | 1 or 2–6 (turns) | Layers: emoji rebus → year and genre → a fact → another fact → artist → the title in another language (Latvian, Polish, Spanish or German, picked at random). Guess on layer 1 = 6 pts … layer 6 = 1 pt. The facts are different each time the song comes up. |
| **Viktorina** (trivia) | 1 or 2–6 (turns) | 4 options, 100 pts + up to 100 for speed. Timer 10/15/20 s or none. Many kinds of questions, see [Variety](#facts-and-variety). Where songs can play, its home card is replaced by **Dainos gabalėlis**; the questions stay in **Dvikova** and **Kova telefonais**. Without YouTube (claude.ai) the card is still there. |
| **Laiko juosta** (timeline, like Hitster and Muzikinis žaidimas) | 1 or 2–6 | Every player builds their own timeline, starting from one card with its year. The new card is face down with a record on it: **tap the record** to start the song (it plays to its end), tap again to stop. Drag the card to its place by year or press **Čia**. Until **Atversti** it can be moved: hold the placed card (the six dots mark it) and drag it, or press another **Čia**. On a computer or TV the timeline is a row with the oldest song on the left; on a phone it is a column with **the newest on top** and the oldest at the bottom. On a player's first turn the two places say **Anksčiau nei …** and **Vėliau nei …**, so nobody has to guess which way time runs. After the card is turned the timeline shows every place at once: where the player put it, where the challenger put it (yellow) and the right one; the bar at the bottom shows who got the card and their count going up (2 → 3). The cards look like paper with a green year band and big years, so the timeline can be read from across the room (`js/cards.js`). **Tokens** are coins: you start with none (a dashed ring) and can collect as many as you like (up to three are drawn as a pile, more as one coin and ×4). **Žinau dainą +1** opens two fields, song and artist, at any time until the card is turned, also after placing it, and the text can be changed until then. Suggestions in one field never show the other half. Small spelling mistakes and a surname alone are accepted (`HK.guessMatch`). After the card is turned, **Atspėjau dainą +1** gives the coin for a guess said aloud. The same button then says **Atimti žetoną −1**, so it is always clear what a press will do and how to put a wrong press (or a wrong judgement) right; a big +1 or −1 crosses the screen. Spend 2 to skip a song (**Praleisti**, also after placing the card): the skipped card turns over, everybody sees for 3 seconds which song it was (a press ends it sooner), it flies away and a new one is dealt. Or spend 1 to challenge another player's placement (**Iššūkis**: if the challenger is right and the player is not, the challenger gets the card). **Challenges go round the table:** the first to pick a place is the next player who has a token, then the one after, and so on. Example: it is player 3's turn, 1 and 2 have tokens, so 1 picks first and then 2. Each of them can pass (**Perleisti**, no token spent), and nobody can pick a place that is already taken. **Songs from the same year fit on either side of each other:** 2017 2020 **2020** 2022 and 2017 **2020** 2020 2022 are both right, and a green **=** between the two cards shows why. So the player and the challenger can both be right. Then the card goes to the player whose turn it is, and the challenger's coin flies back from the timeline to its owner. If the player is wrong and two challengers are right, the first in the order gets the card and the other one gets the coin back (`HK.tlJudge`, `HK.coinBack`). **Pressed the wrong thing?** **Atgal** in the header takes back one step at a time, see [Undo and unfinished games](#undo-and-unfinished-games). **Which songs come up:** a real shuffle, like a box of cards. The deck is shuffled once and cards are taken from the top, so two cards can be from the same year or one year apart (a same-year card comes up about 5 times in a four-player game to 10). Only the many new songs are balanced: the original card game has about 12 cards per year, while each of the years 2020–2025 has 60–85 songs here, so no year weighs more than 12 songs in the deck (`HK.mixDeck`). 2020+ is 47 % of the songs but 18 % of the cards. Within the same five years, songs nobody has heard yet come first, and better-known ones a little more often. On a wide screen the whole timeline stays in one row: the cards get narrower as it grows (two rows only from 13–15 cards). With friends the first to collect 5, 8 or 10 cards wins; alone: 3 lives and a goal of 10. Without YouTube (claude.ai) the card shows the title but not the year, and there are no tokens. |
| **Dvikova** (duel) | 2 on one screen | Same question for both. The first correct answer gets a point; a wrong answer locks you out. No time limit and no settings besides the packs and the number of questions (**Praleisti** moves on). On a phone the top half is rotated for the opposite player, each half scrolls on its own, both players' taps count even when they touch the screen at the same time, and the header is hidden to make room (**✕** ends the game). |
| **Vakarėlis** (party) | 2–4 teams | Before its turn the team **chooses** what it will do: hum, explain or mime. The choice never changes by itself. One of them sees the song, the others guess. Timer 45/60/90 s. When a team reaches the goal (5/10/15 points), the other teams still play that round (**Paskutinis ratas!**) and then the results are shown; **Baigti žaidimą** ends it earlier. **Nustatymai** changes the time, the goal or the packs in the middle of the game and the points stay. |
| **Mano muzika** (your music) | 1 or 2–6 | Load your own MP3/WAV/OGG/FLAC files. Three audio modes: **Trumpiausias klipas** (0.5 → 1 → 2 → 4 → 8 → 16 s), **Sluoksniai** (bass only → no vocals → muffled → full mix, made with Web Audio filters), **Greitas raundas** (clip + 4 options). Files stay in the browser (IndexedDB) and are never uploaded. |

## Song packs (instead of difficulty levels)

In the settings of every mode you choose **which songs** to play with. Packs can be combined: choosing two gives the songs of both.

The database has **1553 songs** by about 640 artists. The packs and how many songs each one has:

| Pack | Songs | What is inside |
|---|---|---|
| **Visos dainos** | 1553 | everything, the Christmas songs too |
| **Eurovizija** | 27 | Lithuania's Eurovision songs |
| **Lietuviški hitai** | 1433 | songs that were not at Eurovision |
| **Iki 2000** | 214 | classics and the 90s (and any song known only to be from before 2000, `XX a.`) |
| **Po 2000** | 1241 | 2000–2026 |
| **Kalėdinės** | 93 | Christmas and winter-holiday songs (11 of them M1 radio's yearly Christmas songs); they are also part of **Visos dainos**, but not of the other packs |

The genre packs are switched off by default, to keep the setup short. The gear button at the top (**Nustatymai**) has a **Žanrai** switch; with it on, a second row called **Žanrai** appears below the packs:

| Genre pack | Songs | What is inside |
|---|---|---|
| **Pop** | 707 | pop |
| **Rokas** | 258 | rock, punk and metal |
| **Hiphopas** | 149 | hip-hop and rap |
| **Elektronika** | 69 | electronic music |
| **Folk** | 80 | folk, folklore and traditional songs |
| **Estrada** | 173 | estrada |

Packs from both rows can be combined, and they add up. For example, **Iki 2000** + **Rokas** gives every old song plus every rock song (410 songs). Funk (11 songs), jazz (5) and the 8 songs whose genre is not known are in no genre pack. They play in **Visos dainos** and in the other packs.

- **The count on each button is for the chosen game.** Each game can use only some songs:
  - **Atspėk dainą** needs songs with clues (783 of them, 62 for Christmas);
  - **Laiko juosta** needs songs with an exact year;
  - the YouTube modes need songs with a video.
  
  A pack with no suitable songs for that game is not shown. A genre button is shown only if that game has at least 5 of its songs, so the row stays short. With fewer than 5 songs the game does not start and says to add a pack.
- The hand-written trivia questions belong to songs too, so with **Eurovizija** chosen every question is about a Eurovision song.
- **5 songs are in neither Iki 2000 nor Po 2000.** Their release year is not known and could fall on either side of 2000. Examples are "Daina mylimosios belaukiant" by Domantas Razauskas and "Tostas" by Gintautas Litinskas. They play in **Visos dainos**, **Lietuviški hitai** and their genre pack.
- **The wrong options for a Christmas song are Christmas songs too**, or the artists of Christmas songs, so the right answer does not stand out. The options for any other song never include a Christmas song.
- **A wrong option is never right as well.** There are seven different songs called "Kalėdos", and a whole group of stars recorded "Kalėdų naktį tylią". So "Kas atlieka?" never offers an artist who sings a song with that title too (other songs with the same title, and `kiti` in [Adding songs](#adding-songs-the-database-is-meant-to-grow)), and **Tiesa ar netiesa?** names the artist when a title belongs to more than one song.

**Kalėdinės** is a *solo* pack. It is defined in `js/data.js` in two places:

```js
// 1. the pack, in HK.PACKS
{k:'kaledos', name:'Kalėdinės', note:'kalėdinės ir žiemos švenčių dainos', solo:true, test:HK.tagged('kaledos')},

// 2. on every song that belongs to it
{id:'kaleduatvirukas', yt:['cS9fYAByIHc'], t:'Kalėdų atvirukas', a:'The Roop', y:2022, g:'pop', l:'lt', d:1, p:['kaledos']},
```

- `test` decides which songs belong to a pack. `HK.tagged('kaledos')` means "songs whose `p` list contains `kaledos`". It can also be a rule. The genre packs use `HK.genre('rokas', 'metalas')`, which means "songs whose `g` is one of these".
- `grp:'zanras'` puts a pack in the **Žanrai** row.
- `solo:true` keeps the pack's songs out of the other packs (Po 2000, Lietuviški hitai and so on). **Visos dainos** means all songs, so they are in it; to play without Christmas songs, choose **Lietuviški hitai** + **Eurovizija**.
- A new pack works the same way. It needs at least 5 songs to be playable.

## Facts and variety

- **No English translations.** An English translation of the title made the guess too easy, so it is gone from every mode. The only translated title is the last clue of **Atspėk dainą** (and Dienos daina): the title in Latvian, Polish, Spanish or German, picked at random (for the daily song the same language for everyone that day). It replaced the letter boxes. The translations are in `HK.TR` in `js/data.js` (841 songs; `null` where the title would stay the same or almost the same). A song whose title is the same word in every language ("Mantra", "Turbo") has none and stays out of **Atspėk dainą**.
- **Facts.** The first 55 songs have 1–5 short facts each (`f` and `fx` in `js/data.js`), and some artists have facts of their own (`HK.AFX`). A fact never names the song or the artist, so it works as a clue. Facts were checked against the sources listed at the end. Songs without facts of their own still get their artist's facts, if the artist is in `HK.AFX` (40 artists, among them Jessica Shy, SEL, Žemaitukai, Rondo and Solo Ansamblis). After an answer about a song without facts, the game shows no explanation instead of a half sentence. Where the song itself plays (Greitas raundas, Kova telefonais), the answer shows only the song, never a fact.
- **Clues from the song list itself.** Most songs have no hand-written fact, so **Atspėk dainą** makes clue lines from what the data already knows (`HK.notes` in `js/core.js`): the song's album, another album by the artist, the years the artist was at Eurovision, the band's members or the artist's other bands (`HK.ART`, 222 artists), and another well-known song by the same artist. A line is left out if it names the artist or the title, or repeats a fact. Real facts come first; of two such lines the one that gives away less comes first. That is why the game now has 783 songs by about 400 artists instead of 61 songs. Songs that share a title have the same rebus (four different songs are called "Dėl tavęs"), so one game never asks two of them.
- **Which songs go where.** **Atspėk dainą** takes a song if it has an emoji rebus, a translated title and at least one line, a fact or one of the above (`HK.clueSong`). **Dienos daina** is stricter: only songs with their own rebus and facts, so that its order never changes. "Which song is this fact about?" questions use only songs with facts. A guess with the right title counts even if it is somebody else's song with that title ("Rytas perone" by Rondo and by Šeškės): the rebus and the translation are about the title. Every other mode (YouTube, timeline, party, Kova telefonais, Mano muzika) plays any song.
- **The game remembers what you saw.** The songs, facts and questions you met recently are kept in the browser (localStorage key `seen`, the newest 500–600). The game picks what you have not seen for the longest time, so a new game does not start with the same songs and the same facts.
- **Question kinds** in Viktorina and Dvikova, each with several wordings:
  - who sings it; which song is this artist's;
  - which year; which song came out in a given year; which is the oldest;
  - Eurovision: the song of a given year, who sang it, which place, which got the best place, which one was *not* at Eurovision;
  - M.A.M.A. song of the year;
  - emoji rebus; which song or which artist a fact is about (the fact is shown as a quote);
  - which band these people play in; who released this album (well-known artists only);
  - 38 hand-written questions.
  - Wrong options are chosen so that the fact or the question cannot give the answer away. For example, no option shares the year or the Eurovision city named in the fact.
- **Songs by ear** (YouTube modes, Kova telefonais): 70 % "Kokia tai daina?" (pick the title), 30 % "Kas atlieka šią dainą?" (pick the artist).
- **Viktorina over the phones** has its own nine kinds (`js/party-quiz.js`), and the same kind never comes twice in a row: a song from emoji, true or false, listen and guess, which is older, who sings it, a hand-written question, which song is *not* this artist's, a title in another language, and **Kelinti metai?** (a slider; the closer, the more points). The last question is always the year and counts double, so everybody can still win.

## Undo and unfinished games

- **Atgal** (header, or `Ctrl`/`Cmd` + `Z`) works in Laiko juosta, on one screen and with phones. Before every press that changes something (placing or moving the card, turning it, a challenge, skipping, **Atspėjau dainą**, the next turn) the game stores a small picture of the whole table: cards, tokens, score, whose turn it is. **Atgal** puts the last picture back, up to 40 steps, even from the results screen (the records written there are taken back too). A song that keeps playing is not interrupted if the card stays the same.
  - Going back does not make anybody forget what they saw, so after an undone reveal the song can be swapped for free (**Kita daina** instead of **Praleisti**).
  - The deck order is fixed when the game starts. Going back and forward again gives the same next card, so undo cannot be used to fish for an easier song.
- **An unfinished game is kept in the browser** (localStorage key `game`), so closing the page by accident does not lose the cards and tokens. It is written after every step and once more when the page is hidden or closed.
  - Reloaded, or closed and opened again within 2 minutes: Laiko juosta and Atspėk dainą come back by themselves. A reloaded Kova telefonais comes back to its room.
  - Later, up to 24 hours: the home screen shows **Tęsti žaidimą** with the players and their score (✕ throws the game away). The other games always come back this way, so a timer never starts while nobody is looking.
  - Kova telefonais has a card of its own on the home screen: **Kambarys ABCD**, with the players in it. It opens the same room, where the paused game can be continued. The rooms server keeps a room for 3 hours after the big screen has gone; during a game there is no limit.
  - Playing another game on the big screen does not close the room: the phones wait. ✕ on the room's card (or **Uždaryti kambarį** in the room) closes it, and the phones are told at once.
  - One unfinished game is kept; starting another one replaces it. **Mano muzika** games with your own files are not kept. The daily song remembers the tries already made.
  - It stays in that one browser: nothing is sent to the server, and another device does not see it.

## Controls

- **A double click counts as one press.** After the first click the screen has often changed already, so the second one would hit whatever appeared in the same place: a double tap on **Atversti** sometimes also pressed **Atspėjau dainą** and gave a token by accident. A click within half a second in the same place on a different button is now ignored in every game (`js/core.js`); the same button (**+**, **−**, **Praleisti**) can still be pressed quickly. **Toliau** now stands where **Atversti** was.
- **Phone / tablet:** tap. Inputs are at least 16 px so iOS does not zoom.
- **Dragging a card** (Laiko juosta, on one screen and on a player's phone; `HK.tlDrag` in `js/cards.js`):
  - The same finger also scrolls the page, so a placed card lifts only after it has been held for 0.16 s (the phone buzzes). A quick swipe over it scrolls. With a mouse, or by the six dots, it moves at once.
  - Near the top or bottom edge the page scrolls by itself. The place that turns yellow is where the card will land; let go far from the timeline, or over its old place, and nothing changes.
  - Only a copy of the card follows the finger; its own place stays empty. If the big screen redraws the timeline meanwhile, the drag goes on. If the card is no longer there (**Atgal** or **Atversti** on the big screen), it ends by itself.
- **Computer:** mouse, or keyboard: trivia answers `1`–`4` or `A`–`D`; duel player 1 `1`–`4` / `Q W E R`, player 2 `7 8 9 0` / `U I O P`; party `→`/`Enter` = guessed, `←` = skip; `Space`/`P` plays the clip in audio modes; `Ctrl`/`Cmd` + `Z` = **Atgal** in Laiko juosta; `Esc` = back / quit.
- **TV (browser on a smart TV, or a laptop on HDMI):** arrow keys of the remote move focus between buttons (spatial navigation), `OK`/`Enter` presses. The gear button in the header (**Nustatymai**) has **Didesnis tekstas**, which makes all text bigger for sofa distance. **Visas ekranas** = full screen; in full screen the same button says **Sumažinti ekraną**.
  On the own website any TV browser works without logging in. The claude.ai version needs the TV's browser to be logged in to claude.ai. Often easier: a laptop on HDMI or a Chrome tab cast to the TV, with the laptop's arrow keys as the remote.
- **Kova telefonais:** the big screen is the "host" (TV, laptop or tablet), and each player's phone is their buzzer. On the host, **Pauzė** stops the clock and the music; from there you can continue, choose another game or close the room. Pressing a player's chip opens their coins (**−** / **+**) and **Pašalinti**.
- **Install like an app:** on the website, "Add to Home Screen" (iPhone: Share menu; Android Chrome: ⋮ menu) opens the game full-screen with its own icon.

## Where the music comes from

The game never contains the songs themselves (that would break copyright). The sound comes from one of two places:

1. **YouTube's official embedded player** (`js/yt.js`), on the own website.
   - Each song in `js/data.js` lists one or more YouTube videos. For the first 55 songs these are official videos, checked one by one. The 651 later songs were found by YouTube search. Most are the artist's official uploads; some are lyric videos, and a few songs with no studio video (e.g. Inga Valinskienė's "Žvaigždė") use a concert recording. They have not been played on the live site yet, so a few may refuse to play (see below).
   - One hidden player is reused for the whole game. **No video is shown, only sound.** While a song plays, a small card at the bottom shows a spinning record, the title, a progress bar with the time (tap it to jump), a pause button and **Vaizdas**, which opens the video for those who want it.
   - The card never hides the game's buttons. The game measures its height and leaves the same space at the end of the page (the CSS variable `--dockh`). It also sets `scroll-padding-bottom`, so the browser keeps focused buttons above the card. The button that opened the card stays in view, even on iPhones, where a tap does not focus the button.
   - The game notices ads, the iPhone "tap to play" case and dead videos: it tells the players what to do, falls back to the next video or another song, and remembers dead videos.
   - After each answer **▶ Klausyti dainos** plays the whole song in that card. Every song in **Dainų sąrašas** has **▶ Klausyti**.
   - In Kova telefonais the song plays on the big screen only; the phones show the options.
2. **Mano muzika**: the player's own audio files, played locally (works everywhere, also on claude.ai).

On claude.ai the sandbox blocks other sites' players. There the knowledge-clue modes are the main game, and "Klausyti" opens the song's own video on YouTube in a new tab (`HK.ytWatch`: the video pasted with **Kitas įrašas**, otherwise the first one in `yt:[…]`, which is the best version found). A YouTube search opens only for a song that has no video yet, and from the **Kitas įrašas** window. The Spotify link is a search. The game also links to its own website (`HK.SITE`), where the songs play inside the game.

**A wrong or dead video?**

- In the game: **Dainų sąrašas** → **▶ Klausyti** → **Kitas įrašas**, then paste any YouTube link. Add `&t=65` to start the clips at 1:05. This is saved in that browser only.
- For everyone: change the song's `yt:[…]` in `js/data.js` and redeploy.

YouTube's rules expect embedded players to be visible. Playing them hidden is fine for a private game among friends, but a public version should show the video.

## Dainos gabalėlis: how the snippet mode was designed

**What Songless does** (looked up in December 2026). The official site could not be opened from the build machine, so this comes from guides and reviews, and they partly disagree:

- The LessGames version has five daily songs (Top Hits, Pop, Rock, Hip Hop, EDM), with about five guesses each. The first clip is about 0.1 s ("roughly a single drum hit"), then about 0.5 → 2 → 8 → 15 s. Other games with the same name use six tries, for example 0.1 → 0.5 → 1 → 2 → 5 s → the whole song.
- The clip usually comes from the very start of the song. One variant takes it from anywhere in the song.

**What Hitų kova does, and why:**

- **Near the chorus, not at the start.** Songless plays world hits from clean audio files, so even the first drum hit can give a song away. Here the sound comes from YouTube videos, which often open with silence, talking or a logo, and many Lithuanian songs are less famous than world hits. Half a second of an intro is rarely enough; half a second of a chorus often is. There is no data on where each chorus starts, so the game guesses: 30 % into the first video, at least 0:30 and at most 1:30 (`yh`). In a typical 3-minute pop song the first chorus comes a quarter to a third of the way in. The snippet always starts at the same place, and only its length grows, as in Songless.
- **0.5 s, not 0.1 s.** Songless cuts its own audio files to the millisecond. The game cannot touch YouTube's sound: it can only tell the hidden player "play" and "pause", and it checks every 50 ms whether the time is up. A 0.1 s clip would come out anywhere between 0.1 and 0.25 s, but a 0.5 s clip stays close to half a second (0.52 s with the fake player in the tests; the real player adds a little delay). The ladder doubles like Songless and ends at 15 s like the LessGames version.
- **Only hits.** A song counts as a hit if its most-watched video has at least 1 million views (`pv`), or it is marked as known to everyone (`d:1`), or as well known (`d:2`) with at least 300,000 views, because older hits have fewer YouTube views than new ones. That is 690 of the 1553 songs (Eurovizija 10, Iki 2000 64, Po 2000 579, Kalėdinės 47). `d` matters most for songs that everybody hears on the radio but few people look up on YouTube: "Kasmet to laukiu" has 84,000 views and still belongs here. The pack buttons in its setup count only hits. If the chosen packs have fewer hits than the game needs, the most-watched other songs from those packs fill the gap, and the setup screen says so.
- **A bad start can be fixed.** If a snippet starts at a bad place, find the song in **Dainų sąrašas**, press **Kitas įrašas** and paste its YouTube link with the time (`…&t=62s`). That device then uses this start for the song. To fix it for everyone, write the second into `ys` in `js/data.js`.

### With friends: everybody guesses at once

In **Kova telefonais** the big screen plays the snippet and everybody guesses it on their own phone (`js/party-snip.js`).

**What similar games do** (looked up on 24 December 2026, links under [Sources](#sources)):

| Game | How several people play | Used here |
|---|---|---|
| Music Quizly, Microguesser rooms | everybody hears the same tiny clip; a wrong guess or a skip unlocks a longer one; fewer points for a longer clip; the first right guess gets a little more | yes, this is the base |
| Music Assistant's quiz | join by a QR code, answer on your own phone, the shared screen shows the players, the scores and a podium | yes, the room already works like that |
| Name That Tune, "Bid-a-Note" | players bid how few notes they need, then **one** of them guesses | no: the others only watch |
| Buzzer games | the fastest finger answers | no: the same person would win every time |

**The scenario:**

0. Before the first song the big screen and the phones show three steps: **Klausyk**, **Rašyk telefone**, **Nežinai? Praleisk**. **Pradėti** begins.
1. The big screen plays 0.5 s of a hit. Everybody hears the same thing at the same time.
2. Everybody guesses on their own phone: under **Kokia tai daina?** type the start of a title or an artist, tap the song in the list. Spelling does not matter, because the list has every song in the game.
3. A wrong guess or **Praleisti** only means waiting for the next, longer snippet of the same place: 0.5 → 1 → 2 → 4 → 8 → 15 s. It plays when everybody still guessing has had their say. **There is no clock**: the same button on the big screen moves on without waiting, and on the last snippet it says **Rodyti atsakymą**.
4. The steps are the points: 6, 5, 4, 3, 2, 1. Everybody who guesses on the same step gets the same, and only the very first right guess of the song gets one more (⚡): the one who pressed first, even if their message came later.
5. The last snippet comes with **four options**, so that those who do not know the song can still score.
6. Then the answer: the song plays on, the animals stand on the steps where they guessed it, the scoreboard counts up.

**What makes it work for everybody:**

- **No countdown.** The first version gave 20 s per snippet; at the first party (24 December 2026) that was too hard and nobody understood what the game was waiting for. Now it always says so: **galvoja…** next to a player on the big screen, **Laukiam: Ona** on the phones of those who are done, **Visi laukia tavęs** on the last one's phone.
- Nobody drops out and no points are taken away. Party games seldom throw players out, so that people of every skill can stay in.
- Speed matters little (1 point of 7): someone who types slowly gets the same six points on the same step.
- Anybody can have the snippet repeated for all: tap the record on a phone or on the big screen.
- The phone says when a wrong guess was close: **Atlikėjas – tas!** (right artist, another song) or **Pavadinimas – toks!** (same title, another artist). The big screen shows only a ✗, so nothing is given away.
- The same song under a different list of artists counts as right ("Panelė verta milijono" by YVA, or by Remis Retro and YVA).
- Nobody has to wait for a phone that is away. Somebody who pressed nothing during a whole song has probably put the phone down: from the next song on they are waited for only at the last snippet, until they press something again.
- A double tap on **Praleisti** skips once: the button on the big screen rests for 0.65 s, and the one on the phone until the new snippet has sounded.
- The title reaches the phones only with the answer, so it cannot be looked up in the page's traffic.

The ladder is one line in `js/party-snip.js` (`steps`); the points follow from its length.

## Muzikinis žaidimas cards

The years, titles and artists from the Lithuanian card game *Muzikinis žaidimas* were added from photos of all 450 cards (December 2026). Only the songs and their years are in `js/data.js`; the card list itself is not in this repository.

- **The year on the card wins.** The cards were checked by the game's makers, so when a card and a YouTube upload disagree, the card's year is used. For example, "Medžiai be lapų" is 1987 although its YouTube upload says ℗ 1998 (a re-release), and Hiperbolė's "Pamiršk mane" is 1984, not 1982.
- **Names are the official ones.** Where a card spells a name differently from the artist's own verified channel or the official release, the official spelling is used. Examples: **SHWR** (the card says "Shower"), **Moniqué**, **jautì**, **Lukas ir Goda** (card: "Goda & Lukas"), **Girmantė** (card: "Girmantė Vaitkutė"), "Šiąnakt grįžtu" (card: "Šįnakt grįžtu"), "Jūros gilumos akių mergaitė" (card: "…aklų…") and "Sentimentai" (card: "Sentimental").
- **Different versions stay separate songs**, each with its own year and recording. Examples:
  - "Mergaitės nori mylėt": Atlanta's 2001 original and the 2024 remake with Jovani;
  - "Iš lėto leidžiasi saulė": Karališka Erdvė in 1995 and the 2023 version with Jovani and Remis Retro;
  - "Laužai": Hiperbolė in 1983 and Sauben in 2025;
  - "Panelė verta milijono": YVA in 2007 and Remis Retro & YVA in 2022.
- **A card song is added only with a recording that plays.** Each one gets the best version on YouTube:
  - the original release: the artist's own channel, the official clip, or the "Topic" upload whose "Released on" date matches the card;
  - not a live version, cover or remix.

  Every video is checked with the YouTube Data API (`videos.list`). It must be public or unlisted, embeddable, and not blocked in Lithuania (`contentDetails.regionRestriction`). Two uploads failed that check:
  - one copy of "Ramunę baltąją" is blocked in 249 countries, so the song keeps its other copy;
  - every official upload of "Ar mylėsi tu mane?" (the artist's channel and the "Topic" copies) may be watched only in a list of countries that does not include Lithuania, so the game plays a concert recording (London, HMV Forum) instead.
- **When the original cannot be played**, the next best version is used and said here: Džordana Butkutė's own upload of "Išvažiuosiu prie jūros" cannot be embedded, so the game plays her 2024 recording of the same song.
- **How the videos were found:** first in the upload lists of the artists' official channels (`playlistItems.list`, 1 quota unit per 50 videos), then by a web search limited to youtube.com.
- **So far:**
  - 28 years corrected;
  - 294 card songs added, plus "ŽGŽ" by Akli, which is not on a card;
  - 54 cards still wait for a recording.

## How Kova telefonais works

```
 big screen (host)  ──┐                      ┌──  phone 1
                      ├──  /api/…  rooms server  ├──  phone 2 … 6
                      ┘   (server/rooms.py)  └──
```

- `server/rooms.py` is a small Python program (standard library only, no packages to install). It keeps the rooms in memory (room code, who is in it, messages on their way) and passes messages between the big screen and the phones.
- **How news travel: short questions, not one long pipe.** Every screen keeps asking the server "anything new?". The server holds the question open and answers the moment something happens, or after 4 seconds with "nothing"; the screen then asks again. This is called *bounded long polling*. A press on a phone reaches the big screen and comes back in about 0.15 s.
  - Until December 2026 the server pushed messages down one open connection per screen (Server-Sent Events). Such a connection can die **silently**: the Wi-Fi hiccups or the phone goes to sleep, and both ends still believe it is open. The big screen then heard nothing, showed no error, and only reloading it helped.
  - A question with a deadline cannot get stuck like that: no answer within 7 seconds means the connection is dead, so the screen asks over a new one. After about 2.5 seconds of trouble both screens say so (**Silpnas ryšys – jungiamasi…**).
  - Every answer carries the **whole** current picture and its number, not just the change, so a screen that missed something catches up with the next answer.
  - Every press has its own number. If the answer to it got lost, the phone sends it again and the server counts it once. The buttons stay marked (**Siunčiama…**) until the big screen confirms the press.
- **After an update the phones refresh themselves.** Rooms live for hours, so a phone may still show a page from before the update, which does not know a new game (on 24 December 2026 such phones showed "undefined vieta" instead of Dainos gabalėlis).
  - deploy.sh stamps every link with `?v=<version>`. The big screen puts its version in every message; a phone with another one asks the server what is newest and reloads itself, once per version, keeping its place in the room.
  - An old big screen offers **Atnaujinti** in the lobby. If a phone stays old anyway (its page is from before this feature, or a cache keeps giving the old one), the big screen names it: "Ona – perkrauk puslapį telefone".
  - A phone that gets a kind of screen it does not know says **Atnaujink puslapį** instead of drawing nonsense.
- **Away is not gone.** A phone that shows another app (or is locked) keeps its place, its turn and its song; the big screen only marks it as away. The host can press **Praleisti ėjimą**, and a player is removed only when they press **Išeiti iš kambario** or the host removes them.
- The game itself runs on the big screen: it picks the questions and counts the points. The phones send only what was pressed and when.
- **Speed is counted from the moment of the press, not from when the message arrives.** Messages from one phone take 0.05 s, from another 2 s, and every time a different time; counting arrivals gave the points to the better Wi-Fi.
  - The clocks of two devices never agree. So the big screen writes its own time into every message, and the phone learns the difference (`N.clock` in `js/net.js`). A journey can only make the difference look bigger, so the smallest one of the last two minutes is the truest.
  - The big screen never accepts a press later than its arrival, does not count the time of a pause, and waits 0.6 s after the end for presses that are still on their way (`LATE` in `js/party-quiz.js`). A page from before this change sends no time; then the arrival counts, as before.
  - A phone could be made to lie about its time. This is a game among friends, so nothing guards against that.
- A phone that reloads, or loses the connection for a moment, comes back into the same room with its score and the text it was typing. After a restart of the rooms server the big screen brings its room back with the same code, the phones return to their seats, and a press the old server did not manage to take is sent again. The big screen comes back to the same game: after a reload, or when it was closed and opened again, it waits for one press on **Tęsti** (browsers allow sound only after somebody presses something) and goes on from the same card or question, in the middle of a challenge too.
- Limits: 6 phones per room, 100 rooms, messages up to 8 KB. Six, because there are six player colours and every screen was checked with six; the number itself is `MAX_PLAYERS` in `server/rooms.py`, and the pages ask the server for it. **A room never closes while people play.** It closes when the host presses **Uždaryti kambarį**, when the big screen has been away for 3 hours, or after 12 hours once nothing has happened in it for an hour.
- **The room lives longer than a game.** The lobby has everything in one place: the QR code, the players, the four games and their settings. After a game (or from **Pauzė**) **Kitas žaidimas** leads back to it, and the phones stay connected. The home screen, the settings or a one-screen game can be opened meanwhile; the phones then say that a game is being chosen.
- **Name and animal** are chosen on the phone, in the lobby or later by tapping your own name at the top. An animal somebody else has is dimmed. The big screen shows the change at once.
- **Dainų spėjimas and Viktorina** look like a quiz show: a short title card for every question, big coloured tiles, a clock ring, the players' animals jumping up as they answer and landing on the answer they chose, the scoreboard counting up and changing places, a podium at the end.
  - Points: 100 for a right answer + up to 100 for speed, falling evenly until the time is up (with 15 seconds: 6–7 points for each second). The time is counted to 0.1 s and shown beside the points on the big screen and on the phone, so everybody sees what they are for, and equal times give equal points.
  - There is no bonus for right answers in a row. Until 28 December 2026 it was +10 to +50, and 50 points are worth 7.5 seconds of speed: somebody who answered later could get more than the one who was first. In Viktorina the last question counts double; in Dainų spėjimas every question is worth the same. **Kelinti metai?** gives 200 for the exact year down to 20 for ten years off.
  - **Background music** plays in the lobby and in **Viktorina**, never in Dainų spėjimas, Dainos gabalėlis or Laiko juosta. While a song sounds, there is no background music anywhere.
    - `js/music.js` plays it note by note with Web Audio (there is no recording). The gear turns it off for good.
    - `tune()` in `js/party.js` decides for the whole room: silence, unless it is the lobby or the game has its own `tune()`, as Viktorina does. A new game therefore stays silent until somebody asks for music.
    - `startJob()` in `js/yt.js` switches it off when a song starts, on one screen too.
  - In **Viktorina** the song from the question starts by itself after every answer.
  - The next question comes after 12 seconds or on **Toliau**; **Klausyti dainos** stops that countdown.
  - The times are at the top of `server/rooms.py` (`HOST_GONE`, `ROOM_MAX_AGE`, `ROOM_QUIET`). `ROOM` in `js/core.js` must stay a little shorter than `HOST_GONE`, so the big screen never offers a game whose room is gone.
- **Made for a long evening.** A game of Laiko juosta to 10 cards takes about 40–65 turns, an hour or more. With six players, 5 cards (17–23 turns, 20–27 minutes) keep the wait for your own turn short.
  - A phone remembers its place for 12 hours after the last message from the room. Phone browsers often close a page left in the background; opened again, it comes back to the same place.
  - A phone that was locked or showed another app asks for news the moment it is back. The server says how old the picture is, so the countdown on that phone stays right.
  - While the big screen is away, the phones say so and offer **Išeiti**.
- **Laiko juosta over the phones:** the big screen plays the song and shows whose turn it is, that player's timeline, the cards and the coins. **The phones show the same**: the timeline of the player whose turn it is, and tabs with everybody's timelines at any time.
  - On your turn: tap the record to start the song, press **Čia** where the card belongs, then **Atversti**. Until then the card can be moved (hold it and drag, or press another **Čia**), the song and artist can be typed (**Žinau dainą +1**) and the song can be skipped.
  - If others have a coin, their phones ask **Iššūkis!** or **Be iššūkio** (10 seconds, or less when everybody has answered). Everybody is asked at the same time, but they pick their places in turn order, starting from the next player, on that player's timeline on their own phone. Each has 20 seconds, and the coin is spent only when a place is chosen.
  - After the card is turned, the player whose turn it was presses **Toliau** on the phone (or the host does; after 12 seconds it goes on by itself). A guess said aloud: **Atspėjau dainą +1** on that phone or **Atspėjo dainą +1** on the big screen gives the coin, and the button changes to **Atimti žetoną −1**. After either press the countdown waits at least 8 seconds, so there is time to correct it.
  - A skipped song (**Praleisti** on the phone, **Praleisti ėjimą** on the big screen) is shown on the big screen and on every phone for 3 seconds. The new card is already in play: whoever taps the shown card goes on at once.
  - **Klausyti toliau** on the big screen lets the song play on from the same place and stops the countdown to the next turn.
  - There is no limit on coins. By hand the host can also give or take them: press the player's chip, then **+** or **−**.
  - The guess is sent as it is typed but shown to nobody before the card is turned (the big screen only says "spėjimas įrašytas"). The title of a face-down card is never sent to the phones.
  - Turns go in the order of the lobby list, which the host can change by dragging. **Atgal** is on the big screen (any step) and on the phone of the player whose turn it is (only the steps of this turn). Every undo raises a counter that travels with each message, so a press sent just before an undo is ignored instead of landing in the wrong place.
- **Every player has a forest animal** (fox, wolf, bear, hare, moose, owl, boar, hedgehog, squirrel or beaver), shown with their name when their turn comes, on the scoreboard and in the results, in every game with turns. On one device the animal stays with the name (`HK.animalsOf`, saved in the browser); tapping it on the setup screen changes it. In Kova telefonais everybody picks their own on the phone.
- **The order of players** can be changed before the game by dragging the dots at the left of a name (or with the arrow keys on them), on the setup screen and in the phone lobby.
- QR codes are drawn in the browser by `js/vendor/qrcode.js` (qrcode-generator 2.0.4, MIT licence), so no outside QR service sees the room codes. Only the host screen loads it.

## Files

```
hitu-kova/
  index.html        page shell: header, <main id="view">, scripts in order
  manifest.webmanifest  "Add to Home Screen" info (name, colours, icons)
  img/              app icons (SVG + PNG 180/192/512); img/gyvunai/ – the players' animals (WebP, MIT licence inside)
  DESIGN.md         how the game looks and why: colours, cards, buttons, words, what to check after a change (in Lithuanian)
  CLAUDE.md         four lines for Claude Code: read DESIGN.md first, which old browsers the code must run in
  .claude/skills/   five official design skills by Anthropic for Claude Code (Apache 2.0, unchanged; list and sources in its README.md)
  css/style.css     all styles; the colours, corners and shadows of DESIGN.md are named once at the top (:root) and used by name everywhere else
  js/data.js        song database (HK.SONGS, 1553 songs, 93 of them for Christmas), song packs and genre packs (HK.PACKS), artist facts (HK.AFX), artists' bands, members and albums (HK.ART), hand-written trivia (HK.TRIVIA), emoji puzzles (HK.EMO, 782 songs; 75 more have their own), titles in four other languages (HK.TR)
  js/core.js        helpers: storage, random, Lithuanian plurals, sounds, modal, screen router, arrow-key navigation, players/teams, packs, facts, the "recently seen" memory, the Laiko juosta deck and answer check, drag-to-reorder lists, the **Atgal** button, saving unfinished games (`HK.session`)
  js/animals.js     the players' animals and which name has which
  js/yt.js          YouTube player: loading the official API, timed clips (where they start; which songs are hits for Dainos gabalėlis), ads / tap / dead-video handling, the sound-only player card (spinning record, pause, seek, Vaizdas), "Kitas įrašas" override, the three YouTube mode definitions
  js/cards.js       the parts every game shares: the song card (big, face down, in one line), answer texts, the **Praleisti** button, the stairs of Dainos gabalėlis, and how the cards and coins of Laiko juosta move and are dragged
  js/modes.js       question generator, autocomplete, the five built-in games and the daily song
  js/audio.js       "Mano muzika": ID3/MP4 tag reader, IndexedDB library, Web Audio player with layers; growing-clip and quick-round games (for MP3s and YouTube)
  js/music.js       background music for the lobby and Viktorina: two short tunes written as notes, played by the browser (Web Audio)
  js/net.js         Kova telefonais: the connection to the rooms server, shared by both sides (asking for news, sending presses again, noticing a dead connection, one common clock)
  js/party.js       Kova telefonais, the big screen: the room (QR, lobby, players, pause, results, saving) and the screen parts shared by its question games
  js/party-tl.js    Kova telefonais: Laiko juosta (turns, challenges, coins; what the big screen shows and what the phones get)
  js/party-quiz.js  Kova telefonais: Dainų spėjimas and Viktorina (questions, clock, points, the quiz-show screens)
  js/party-snip.js  Kova telefonais: Dainos gabalėlis (snippets, steps, who is waited for, what the phones get)
  js/phone.js       Kova telefonais: the phone (join, name and animal, answers, song search, timelines)
  js/vendor/qrcode.js  QR code generator (MIT), loaded only on the host screen
  js/app.js         home, "Klausyk ir spėk" hub, setup (packs), results, records, rules, song list, header buttons, start-up
  server/rooms.py   rooms server for Kova telefonais (Python standard library)
  deploy/           server setup: README.md (step-by-step guide), deploy.sh (install/update), Nginx and Apache configs, systemd service for the rooms server
```

Plain JavaScript (no build step, no `?.`/`??`, no newest CSS) so it also runs in older smart-TV browsers. Every file is checked as ECMAScript 5.

## Adding songs (the database is meant to grow)

Open `js/data.js` and add one line to `HK.SONGS`:

```js
{id:'unikalus-id', t:'Pavadinimas', a:'Atlikėjas', y:2024, g:'pop', l:'lt', d:2,
 e:'🎵🌙', f:'A fact that does not name the song or the artist.',
 fx:['A second fact.', 'A third fact.'],
 ev:[2024, 14], mama:2024, alb:'Album', yt:['AbCdEfGhIjK'], ys:60},
```

- `id` never changes later: daily results, records and the "recently seen" memory refer to it.
- `y` the release year. For newer artists this is the year the song appeared on YouTube: the upload date, or the "Released on" date of an auto-generated "Topic" video. For older songs the upload date says nothing (YouTube started in 2005), so the year comes from record databases such as Discogs: the first release, or the recording year when the recording came out much later (recorded in 1991 for a play, released in 2009 → `y:1991`). The songs that had only the label `XXI a.` got their years in December 2026 from the YouTube Data API: the earliest date among all of the song's videos (the "Released on" date or the ℗ year in an official description, otherwise the upload date). Such a year counts as exact only when it comes from an official description, or from the artist's or label's own channel in 2013 or later. Fan, TV and live uploads, older uploads, and several songs put up on one day (an old catalogue being uploaded) give an approximate year. Two traps: a video uploaded *before* the stated year proves the year wrong (8 years were corrected this way; Eurovision songs keep the contest year), and a re-recording can be much newer than the song ("Man patinka taip gyvent" by Atlanta came out in 2001; its YouTube versions are a 2025 re-recording). If it is not known exactly:
  - `ya:true` if the year is approximate. Approximate years are shown as "apie 2010 m." and are never used in year questions or in Laiko juosta.
  - `y:null` plus a period label `dec`:
    - `'Klasika'`: before 1990;
    - `'1990-ieji'`, `'2000-ieji'`, `'2010-ieji'`, `'2020-ieji'`: the decade;
    - `'XX a.'`: before 2000, decade unknown;
    - `'XXI a.'`: after 2000, decade unknown.
    - The game never shows `'XX a.'` or `'XXI a.'`; they only decide **Iki 2000** / **Po 2000**. Such a song shows no period at all until its year is known.
  - `y:null` and no `dec` if even that is unknown. The song then stays out of **Iki 2000** and **Po 2000**, and it comes last in the song list.
- `g` genre: pop, rokas, estrada, hiphopas, elektronika, folk, funk, metalas, dziazas. `l` language: lt, en, zem, fr, es, multi, inst (instrumental).
  Leave `g` or `l` out if it is not known. The clue line then skips it, and a song without `g` is in no genre pack.
- `e` emoji rebus and `f` / `fx` facts: optional. With both, the song joins **Dienos daina**, which changes the order of future daily songs. To add a song only to **Atspėk dainą** and the emoji questions, leave `e` out and write the rebus in `HK.EMO` and the translated titles in `HK.TR` (Latvian, Polish, Spanish, German) under the song's `id`. A fact must not contain the title or the artist's name (years and places are fine).
- `d` how well known: 1 everyone knows it, 2 well known, 3 for experts. It decides, together with `pv`, which songs are hits (**Dainos gabalėlis** and the quizzes over the phones play mostly hits), and the daily song comes from songs with `d` ≤ 2.
- `p` (optional) extra packs, e.g. `p:['kaledos']` for a Christmas song. Eurovizija, hits, the two era packs and the genre packs are worked out by themselves from `ev`, `y`, `dec` and `g`.
- `kiti` (optional) other artists of the game who also sing this song or another one with the same title: a group recording, a cover, the same people under another name, e.g. `kiti:['Monika Marija','Dainotas Varnas']` for "Kalėdos kartu" by E.G.O. and HIT. They are never offered as wrong answers to "Kas atlieka?". Songs with the same title that are both in the game are found by themselves.
- `ev` only for Eurovision entries: `[year, place]`, `'SF'` (did not reach the final) or `'X'` (contest cancelled).
- `mama` only if the song won M.A.M.A. "Metų daina" (song of the year).
- `yt` YouTube video IDs: the 11 characters after `v=` in a YouTube link. The first is played; the others are back-ups if it is deleted or blocks embedding. Prefer the artist's official upload.
- `ys` (optional) the second where clips start, if the default (a random point between 0:35 and 1:15) could land on a quiet part. **Dainos gabalėlis** starts exactly there too.
- `pv` the views of the song's most-watched YouTube video, in thousands (December 2026). It decides which songs are hits for **Dainos gabalėlis**. A new song without `pv` counts as a hit only with `d:1`.
- `yh` where the chorus probably starts, in seconds: 30 % of the first video's length, at least 30 and at most 90 (and at least 20 s before the end). It is only a guess from the length; `ys` overrides it.

Facts about an artist (used for every song of theirs) go to `HK.AFX`, under the artist's name exactly as in `a`. What **Atspėk dainą** can turn into clues by itself goes to `HK.ART`: `m` the band's best-known members, `p` the artist's other bands, `al` albums, e.g. `'Foje': {m: ['Andrius Mamontovas', …], al: ['Vandenyje', …]}`. The song list finds songs by these names too: "mamontovas" shows the songs of Foje. Albums have no years there on purpose: the sources disagree about them.

Extra hand-written questions go to `HK.TRIVIA`:

```js
{q:'Question?', a:'Right answer', o:['Wrong 1', 'Wrong 2', 'Wrong 3'], f:'Fact shown after the answer.', id:'unikalus-id'},
```

`id` links the question to a song, so it appears only when that song's pack is being played.

The daily song is chosen in a fixed shuffled order from the songs with `d` ≤ 2, an emoji of their own (`e`) and a fact. Adding a song with all three changes future daily songs, which is fine. Adding songs without them (like the 1,497 added in December 2026) does not change the order: the same song stays on the same day.

## Running it locally

```bash
cd hitu-kova
python3 server/rooms.py --port 8765 --static .
```

- This starts the rooms server **and** serves the game files from this folder (`--static .`; the dot means "the current folder"). Open http://localhost:8765. Every mode works, Kova telefonais included.
- A server is needed (instead of opening the file directly) because browsers restrict some features for `file://` pages, and YouTube refuses to play inside a `file://` page.
- **Phones on the same Wi-Fi:** add `--host 0.0.0.0` (listen on every network card, not only for this computer). Find the computer's address with `hostname -I` (Linux) or `ipconfig` (Windows) and open `http://<that address>:8765` on the big screen, so that the QR code contains an address the phones can reach. Do this only on your home network: the server then answers anyone on that network.
- `python3 -m http.server 8765` (Python's plain file server) also works, for everything except Kova telefonais.
- Add `?yt=0` to the address to test the game as it behaves without YouTube (like on claude.ai).

## Testing that was done

Automated browser play-through (Playwright + Chromium) at **phone 390×844 (touch)**, **desktop 1366×768** and **TV 1920×1080**:
daily song (wrong guess, skip, right guess, share, stored result), Atspėk dainą solo and with 2 players (including the two fact layers being different and the Eurovizija pack giving only Eurovision songs), Viktorina solo (including timer running out and keyboard answers) and with 2 players, Laiko juosta solo (win and lose) and with 2 players, Dvikova (touch and keyboard), Vakarėlis (full game until a winner), Mano muzika (6 test files: tag reading, matching to the database, editing, all 3 audio modes, playback progress, library kept after reload), song packs in the setup, song list search, records, rules, arrow-key navigation and Escape, dark theme, "Didinti" big mode. Result: no JavaScript errors, no horizontal overflow on the phone. The page was also checked inside the claude.ai viewer sandbox (light and dark theme): it starts, fonts load, and automatic keyboard focus waits until the player has touched the page, because the sandbox refuses focus before that.

Question generator: 2,625 generated questions in 7 pack combinations, checked one by one. No fact contains the answer's title or artist, every question has 4 different options with the right answer among them, and every song comes from the chosen packs. 0 problems.

Kova telefonais: a big screen and 4 phones, each in its own browser. Checked:
- joining by the QR code and by typing the code (also in lower case);
- a 5th phone refused, a wrong code explained, the 5th phone joining once a place is free;
- answers with speed points, "Atsakė 3 iš 4", someone not answering, early reveal once everyone has answered;
- a phone reloading before and after answering (no second answer), the big screen reloading (same room, same players);
- removing a player, changing settings in the same room, a winner on every screen, records saved;
- closing the room, a trivia game, the QR code still readable on a phone-size host screen.

Result: 0 errors. The same game ran through the Nginx and the Apache configs from `deploy/`.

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

After the database grew from 55 to 298 songs (December 2026), everything above was run again:

| Check | Result |
|---|---|
| Play-through of every mode at phone, desktop and TV size | 0 JavaScript errors |
| YouTube modes against the fake API | 0 errors |
| Kova telefonais with a big screen and 4 phones | 0 errors |
| Question generator: 3,375 questions in 9 pack combinations, including Kalėdinės alone and Kalėdinės + Iki 2000 | 0 problems |

The generator check also confirmed:

- no Christmas song in any other pack, and no Christmas title among the options there;
- no explanation ending in a half sentence;
- every YouTube ID has 11 characters, and no song is listed twice.

A separate test of the Christmas pack checked:

- the pack buttons in each game (hidden in Atspėk dainą; in Laiko juosta the button counts only the Christmas songs with an exact year, and the game says "too few" below 5);
- a Viktorina and a Greitas raundas game with only Kalėdinės (all 20 options were Christmas songs);
- the song list: 298 songs, sorted by period with unknown periods last; searching "kalėd" finds the 8 Christmas songs.

The daily song pool is the same 43 songs as before, so every day keeps its song (800 days checked). The claude.ai version (no YouTube) starts with all packs and 0 errors.

After the database grew to 679 songs and the genre packs were added (December 2026), everything was run again:

| Check | Result |
|---|---|
| Play-through of every mode at phone, desktop and TV size | 42 checks, 0 JavaScript errors |
| YouTube modes against the fake API | 36 checks, 0 errors |
| Kova telefonais with a big screen and 4 phones | 0 errors |
| Question generator: 5,250 questions in 14 pack combinations, 5 of them with genre packs | 0 problems |
| Christmas pack and song list (679 rows, 12 Christmas songs found by "kalėd") | all passed |
| Daily song pool | the same 43 songs, so every day keeps its song |
| claude.ai version (no YouTube) at phone and TV size | 0 errors, no horizontal overflow |

The generator check found one problem, which is now fixed: a fact containing the word "kartu" (together) could get the song "Kartu" as a wrong option. Fact questions now skip any song whose title appears in the fact.

After the sound-only player, the hidden century labels and 27 more songs (December 2026, second update), everything was run again:

| Check | Result |
|---|---|
| Play-through of every mode at phone, desktop and TV size | 42 checks, 0 JavaScript errors |
| YouTube modes against the fake API, now also the player card: the record spins only while the song plays, pause, jumping on the progress bar, **Vaizdas**, the "tap ▶" help | 42 checks (14 at each size), 0 errors |
| The card does not cover the game: in Greitas raundas on a phone, **Toliau** is pressed while the card is open | passed (it failed before the fix) |
| Kova telefonais with a big screen and 4 phones | 0 errors |
| Question generator: 5,250 questions | 0 problems |
| Christmas pack and song list (706 rows, no century labels left) | all passed |
| Daily song pool | the same 43 songs, so every day keeps its song |
| claude.ai version (no YouTube) | 0 errors |
| Pack chooser at phone and TV size | no horizontal overflow |

After the years of 21 older songs were found in record databases (December 2026; 18 exact, 3 approximate, 3 still unknown), everything was run again:

| Check | Result |
|---|---|
| Question generator: 5,250 questions (now 231 songs with an exact year) | 0 problems |
| Full play-through at phone, desktop and TV size | 42 of 42 steps, 0 page errors |
| Laiko juosta with only Kalėdinės (5 dated songs) | played to the end twice: no mistakes → "Juosta sudėta! Puiku." (4 of 4); one mistake → "Pakete baigėsi dainos su metais." |
| Daily song pool | the same 43 songs, so every day keeps its song |
| claude.ai version (no YouTube) | 0 errors |

After every video was checked through the YouTube Data API (20 December 2026), the years were added and the dead videos replaced:

| Check | Result |
|---|---|
| All 798 videos (`videos.list`, 16 requests) | 783 still online; 21 could not play: 15 deleted, 4 not allowed to play inside other sites, 2 blocked in Lithuania |
| Songs without a single playable video | 18: 14 got new videos (the search was limited to videos that may be embedded and play in Lithuania), 4 were removed, and Mantas got "Paryžius" instead of "Jau ruduo" |
| Songs marked `XXI a.` | 381 of 382 got a year: 299 exact, 82 approximate. "Laisvė" (Monika Marija) stays unknown: its description says ℗ 2007 Rijeka, but it was uploaded in 2022 |
| Older years against the upload dates | 9 songs had a video online before their stated year: 8 years corrected, 1 Eurovision song keeps its contest year |
| Question generator: 5,250 questions (now 532 songs with an exact year) | 0 problems |
| Full play-through at phone, desktop and TV size | 42 of 42 steps, 0 page errors (the Laiko juosta test now knows that two songs from the same year fit either way round) |
| Laiko juosta with only Kalėdinės (11 dated songs) | no mistakes → "Juosta sudėta! Puiku." (10 of 10); one mistake → "Pakete baigėsi dainos su metais." |
| Kova telefonais with a big screen and 4 phones | 0 errors |
| Daily song pool | the same 43 songs, so every day keeps its song |
| claude.ai version (no YouTube) | 0 errors |
| API quota used | about 2,200 of the 10,000 daily units (22 searches at 100 units each; checking all videos costs 16) |

After the duel, Laiko juosta and song changes (20 December 2026), everything was run again:

| Check | Result |
|---|---|
| Full play-through at phone, desktop and TV size | 42 of 42 steps, 0 page errors |
| YouTube flows against the fake API, now with the music duel's **▶ Dar kartą** / **Nežinom – toliau** and the face-down Laiko juosta | 48 of 48 steps (16 at each size), 0 errors |
| Face-down card: title and artist appear nowhere (game screen, player) until the card is turned; the turned card is the song that played; tokens 2 → 3 (named it) → 0 (card without guessing) | passed on phone and TV |
| Every video failing (the fake YouTube answers error 150) | after 3 songs the game switches to face-up cards and goes on |
| Laiko juosta on one device, 2 players, finger drag (phone) and mouse drag (desktop): wrong place, then a challenge to the right one | the card goes to the challenger, whose tokens go 2 → 1 |
| Duel on a 360×640 phone with big text: a swipe in one half | only that half scrolls; the page and the other half stay put |
| Duel: two fingers on the screen at once (one in each half) | both taps count |
| Duel fits without scrolling | always at 390×844 and 412×915; 4 of 6 questions at 360×640 |
| Kova telefonais, Laiko juosta: big screen + 2 phones (fake YouTube) | the face-down title never reaches a phone; challenge from the second phone; token for naming the song; first to 5 cards wins; 0 errors |
| Kova telefonais quiz with 4 phones | 0 errors |
| Laiko juosta with only Kalėdinės (11 dated songs) | no mistakes → 10 of 10; one mistake → "Pakete baigėsi dainos su metais." |
| Question generator: 5,250 questions (922 songs with an exact year, the oldest from 1927) | 0 problems; year options now go back to 1900, so a 1928 song also gets 4 options |
| "Klausyti" links in Dainų sąrašas without YouTube (claude.ai) | open the song's own video (`watch?v=…`), not a search |
| Daily song pool | the same 43 songs, so every day keeps its song |
| claude.ai version (no YouTube) | 0 errors |

After **Dainos gabalėlis** replaced Viktorina on the home screen (20 December 2026), everything was run again:

| Check | Result |
|---|---|
| YouTube flows against the fake API at phone, desktop and TV size | 48 of 48 steps, 0 page errors. The home screen shows **Dainos gabalėlis** right after Atspėk dainą and no Viktorina card; **Klausyk ir spėk** lists only Greitas raundas and Muzikinė dvikova; every song played was a hit and started at its `yh`; the first snippet lasted about 0.52 s; quitting goes back to the home screen |
| Full play-through at phone, desktop and TV size | 42 of 42 steps, 0 page errors (the test opens Viktorina from its setup, because its home card is gone when YouTube works) |
| Laiko juosta with a face-down card by the same artist as the face-up start card | the title stays hidden. (One test run had reported a leak here; it was the test's mistake: the artist's name was on the start card. The test now ignores face-up cards.) |
| Christmas pack and song list | all passed |
| Kova telefonais: quiz with 4 phones, and Laiko juosta with 2 phones | 0 errors |
| Question generator: 5,250 questions, 75 translated titles | 0 problems |
| Daily song pool | the same 43 songs, so every day keeps its song |
| claude.ai version (no YouTube) | 0 errors; the home screen still has Viktorina |

After the Laiko juosta tokens were made harder to earn (21 December 2026):

| Check | Result |
|---|---|
| One screen, face-down cards | no tokens at the start, **Praleisti** and **Be spėjimo** disabled; a right **Žinai dainą?** pick gives +1 when the card is turned, a wrong one nothing; only one pick per card |
| One screen, 2 players | Ona names the song (+1), Jonas places wrong, Ona challenges with her token and wins the card |
| Phones (big screen + 2 phones) | the pick is sent from the phone, checked only at the turn; the result is not shown before; 0 → 1 token; a challenge costs it again (1 → 0); the game runs to a winner |
| Without YouTube | no token badge and no token buttons, only the lives |
| Full play-through, YouTube flows, Christmas pack, phone quiz | 42/42, 48/48 (now with the 2-player challenge), all passed, all passed |

After the token button, the record that starts the song and the drag fix (21 December 2026):

| Check | Result |
|---|---|
| One screen, face-down card | nothing plays until the record is tapped; a tap plays, the next stops, the next plays again; **Žinau dainą** opens the search with the cursor in it; there is no **Be spėjimo**; with 1 token **Praleisti** (2) stays disabled; after the turn a small ▶ button plays the song again |
| Phone size, 13 cards, dragging the card | the page scrolls up as soon as the finger reaches the bottom of the card that stays at the top (1586 → 1106 px in 0.7 s; before, only right under the header, which a finger hardly reaches) and down at the bottom edge; letting go on the card itself cancels; dropping on a **Čia** places the card there |
| Phones (big screen + 2 phones) | the big screen says "paleisk dainą telefone" and stays silent; the record on the phone starts and stops the song on the big screen; the phone's record follows without redrawing the page (text typed in the search stays); a token for naming the song (0 → 1) and a challenge (1 → 0) as before; played to a winner, 0 errors |
| Everything else | full play-through 42/42, YouTube flows 54/54, Christmas pack, phone quiz, daily song pool (the same 43), data check, claude.ai version: all passed, 0 errors |
| After the Garbanotas songs (1140 songs) | data check 0 problems, daily song pool the same 43, claude.ai version 0 errors, phone play-through 14/14 |

After the big Laiko juosta update (21 December 2026; YouTube replaced by a stand-in player):

| Check | Result |
|---|---|
| Song and artist fields | open after the card is placed; a wrong pair changed to the right one before turning counts (+1); the title alone does not; suggestions for the title contain only titles; **Įskaityti** / **Neįskaityti** moves the count 1 → 2 → 1 → 2; skipping after placing costs 2 |
| Song length | still playing after 150 s, stops when the song ends; with **Nuo pirmos natos** every start is 0 s, without it 44–67 s |
| First turn, challenge | "Anksčiau nei …" / "Vėliau nei …" only while a player has one card; the challenger's card is yellow; three places marked after turning, all visible without scrolling |
| Years | 150 simulated games: 23 % of the cards from 2020 or later (47 % of the songs are) |
| Order of players and animals | dragged by touch and by mouse, moved with arrow keys; the animal follows the name into the game; no animal twice |
| Phones (big screen + 2 phones), 23 checks | lobby order decides who starts; card moved after placing; the guess never reaches the other phone; typing survives a state change; coin, challenge, skip after placing; played to a winner |
| Muzikinė dvikova on a phone | both halves show the buttons and the answer, the upper copy upside down |
| Everything else | full play-through 42/42, YouTube flows 66/66 (all three sizes), Christmas pack, phone quiz, daily song pool (the same 43), data check, claude.ai version: all passed, 0 errors |

After **Atgal**, saved games and the challenge order (23 December 2026; YouTube replaced by a stand-in player):

| Check | Result |
|---|---|
| Challenge order on one screen, 3–4 players | player 3's turn, 1 and 2 have tokens: 1 picks first, then 2; passing costs nothing; taken places cannot be picked; the first right one gets the card; the order wraps round from any player |
| **Atgal** on one screen | after placing, moving, dragging, turning, a challenge, skipping, a corrected guess, the next turn and from the results: cards, tokens and records are exactly as before; the same card comes next again; the music goes on when the card stays |
| Reload and close | the same card, place, tokens and typed guess come back; opened after 40 minutes (6 with phones): **Tęsti žaidimą** on the home screen; a damaged record is dropped and the home screen opens; checked for Laiko juosta, Atspėk dainą, the daily song, Viktorina, Dvikova, Vakarėlis and the YouTube rounds |
| Kova telefonais, big screen + 4 phones (73 checks) | the phone that pressed first still waits for the player before it; undo from the big screen and from the phone; an old press after an undo is ignored; the big screen reloaded, closed and opened again, also in the middle of a challenge; a player leaving during a challenge or on their turn; the largest message is 1.4 KB of the 4 KB allowed |
| Kova telefonais, quiz with 4 phones | big screen reloaded in the middle of a question: same room, same question, same scores after **Tęsti žaidimą** |
| Everything else | full play-through 42/42, YouTube flows 66/66 (all three sizes), Laiko juosta with 2 phones, Christmas pack, touch dragging, daily song pool (the same 43), data check, claude.ai version: all passed, 0 errors |

A whole evening (23 December 2026; the clocks of the server and the browsers are moved forward, so hours take seconds):

| Check | Result |
|---|---|
| When a room closes | 2, 5 and 13 hours of play: stays open; big screen away for 21 minutes and 2 h 59 min: stays; 3 h 1 min: closes; 13 hours old and untouched for 61 minutes: closes |
| Laiko juosta to 10 cards, big screen + 4 phones, played by a script to the end (3 games) | 34–46 turns with challenges and **Atgal**; largest message 1.5 KB of 4 KB; memory of the big screen's page stays at 10 MB |
| Phone page closed and opened again 3 h 25 min after joining | same place, same cards (before this change the phone lost its place after 3 hours) |
| Phone locked, its connection dead without any error | connects again when unlocked and shows its turn (before: stuck until reloaded); the seconds left are the same as on the big screen |
| Big screen closed for 2.5 hours | **Tęsti žaidimą**: same song, cards and tokens, all 4 phones still there |
| Unfinished game thrown away or replaced by another one | the phones are told at once; a game running in another tab goes on |
| Long names (16 letters) on a 320 px phone and on the big screen | nothing runs over the edge |

After a play-test with friends (24 December 2026; big screen + 4 phones, YouTube replaced by a stand-in player):

| Check | Result |
|---|---|
| The freeze from the play-test: the connection that brings news to the big screen dies without any error | a new player appears and a press works again by themselves in about 8 s, nothing has to be reloaded |
| Internet gone for everybody, then back | the phone says **Siunčiama…** after 2 s, both screens say that the connection is weak; once it is back, the waiting press arrives in 4 s |
| A phone in another app for 20 s on its own turn | still its turn; the first press after coming back works at once (0.2 s) |
| Rooms server restarted in the middle of a turn, also at the very moment of a press | same room, same places in about 3 s; a press that died with the server is sent again by itself |
| Caddy (HTTPS, password) → Nginx → rooms server, as on the real server | a press on a phone is on the big screen in 0.15 s; largest message 1.3 KB of 8 KB |
| A room that outlives the game | another game, the settings, a one-screen game, a second tab and a reload: the phones stay; only **Uždaryti kambarį** or ✕ lets them go |
| Everything fits without scrolling | big screen at 1280×600, 1366×768 and 1920×1080, timelines up to 15 cards, all nine kinds of Viktorina questions with the longest titles; quiz questions on phones from 320×568 |
| Viktorina's question maker, 330 games (2700 questions) | every question has one right answer among different options, no song twice in a game, no kind twice in a row |
| Vakarėlis | the chosen activity never changes by itself; 40 cards in a row: same size, buttons in the same place; last round, results, settings changed with the points kept |
| Everything else | full play-through 45/45, YouTube flows 69/69, saved games 48/48 (phone, desktop and TV sizes), Christmas pack, touch, daily song pool (the same 43), data check, claude.ai version: all passed, 0 errors |

Six phones in a room instead of four (24 December 2026):

| Check | Result |
|---|---|
| Six phones join | six different colours and animals; the 7th phone is told that the room is full, and gets in once somebody leaves |
| Laiko juosta with six, played by a script to the end (4 games to 10 cards, 3 to 5 cards) | 51–61 turns and 17–23 turns, 0 errors |
| Largest message to the phones: six timelines of 9–10 cards with the longest titles, five challenges at once | 4.7 KB of 8 KB |
| Dainų spėjimas, then Viktorina in the same room with six | the scoreboard is in order after every question, all six are on the podium screen with the right points |
| Everything fits without scrolling | big screen at 1024×768, 1180×700, 1280×600, 1280×720, 1366×768 and 1920×1080, also with 16-letter names; six tabs with the timelines on a 320 px phone |
| Rooms server restarted in the middle of a turn, a press at that very moment | all six back in their places, the press carried out about 2 s later |

Background music (24 December 2026, sound level measured at the browser's audio output):

| Where | Result |
|---|---|
| Lobby; Viktorina questions without a song, with phones and on one screen | it plays, −22 to −26 dB |
| A song sounds: in a question, after the answer, after **Klausyti dainos**, after **Pauzė** → lobby → **Tęsti** | only the song |
| The song after an answer does not start | the background music goes on |
| Dainų spėjimas and Laiko juosta from start to pause, **Pauzė**, results, home screen, a reloaded big screen | silence |

Dainos gabalėlis over the phones (24 December 2026; the YouTube player is a stand-in):

| Check | Result |
|---|---|
| Length of the snippets | 0.52, 1.0, 4.05 and 8.0 s for the 0.5, 1, 4 and 8 s steps; all of them, and the song after the answer, start at the same second |
| Points | 7 / 4 / 3 for guesses on steps 1, 3 and 4; equal points on the same step; +1 only for the first right guess, never for the four options |
| Hints and lists | right artist, same title, other artists' version of the same song; a tried song cannot be picked again; the four options are different for all 382 hits (20 draws each) |
| The answer before its time | the title and the song's id are in none of the messages to the phones, and not on the big screen |
| Typing | news from other players, and the next snippet, leave the text and the keyboard alone; the list ends above the keyboard, and with the keyboard closed above **Praleisti**; **×** clears the text |
| Waiting without a clock | one player thinks, the other waits as long as it takes; when everybody has answered, the next snippet comes after 0.7 s; **Praleisti** pressed four times in 0.4 s skips one snippet; a phone silent for a whole song is not waited for in the next one, except at the four options; with every phone offline the song waits |
| How to play | before the first song on the big screen and the phones, **Pradėti** also with the remote's **OK**; not repeated for the next game, still there after a reload |
| A phone leaves, another joins in the middle of a song, **Pauzė**, a reloaded phone, the big screen reloaded in every phase | the same song, step, guesses and points; nothing is counted twice |
| A recording that does not play | nobody has guessed yet: a spare song; somebody has: straight to the answer |
| Late, repeated and invalid presses | ignored; a late but right guess counts for the current step |
| A snippet stopped at the very moment it ends | it ends once. The first version ended it twice and the game stopped there (`Y.stop` in `js/yt.js`, corrected) |
| Played at random by scripts: 2–6 phones and the big screen press anything at any moment (guesses, silence, **Pauzė**, reloads, broken recordings), 6 games, 31 songs | never stuck; the phones, the steps and the scoreboard always agree on the points |
| Fits without scrolling, six players with long names and the longest titles | big screen at 1024×768, 1180×700, 1280×600, 1280×720, 1366×768 and 1920×1080; phones from 320×568 |
| Largest message | 1 KB of 8 KB |

Phones and big screens with an older page (24 December 2026; the pages are stamped as deploy.sh does it):

| Check | Result |
|---|---|
| A room is open, the game is updated, the big screen is reloaded | both phones reload once by themselves, same seats and names, and can play; the same again in the middle of a game |
| Phones with the pages of the two earlier versions | the big screen names them after 6 s; the one from the day's earlier version can play the new game, the older one shows the error until it is reloaded by hand |
| Phone newer than the big screen | the phone stays; the lobby offers **Atnaujinti**, and the room survives it |
| A cache keeps giving the old page, or the browser forbids storage | no reload loop, the big screen names the phone |
| No version stamps (a copy started without deploy.sh) | no notes, no reloads |

Laiko juosta with new cards, tokens without a limit and the skipped card shown (24 December 2026; YouTube replaced by a stand-in player):

| Check | Result |
|---|---|
| A skipped song, one screen and big screen + 3 phones | the card shows its year, title and artist everywhere and leaves by itself after 2.9 s; the new song's title is on no screen; a tap ends it at once; **Atgal** during and after it brings the same song and both coins back; pause, a reloaded screen or phone, leaving the game and an empty deck in the middle of it do no harm |
| The coin for a named song | the button always says what it will do (**+1** or **Atimti žetoną −1**), on one screen, on the big screen and on the phone; 5 → 6 → 5 → 6; other phones only see that the song was named; pressed with 3 s left, the countdown goes back to 8 s |
| Double clicks on **Atversti**, **Atspėjau dainą**, **Praleisti**, **Praleisti ėjimą** and **Toliau** | one step each. Before the change a double click on **Atversti** also gave a token 5 times out of 12 (window 1280×600), a double tap on a phone 3 times out of 12 |
| A card in the wrong place | it turns over there and flies to the right place (or to the challenger); on narrow screens and with animations switched off the marks are shown at once |
| Without YouTube | the open card shows **?** instead of the year, and its colour does not give the decade away; no tokens |
| Every title in the large card, 1–15 cards in a row, 1–6 players with long names | all 1154 titles fit; up to 10 cards the game fits a 1024×700 and a 1366×768 window without scrolling (with 15 cards up to 82 px are missing, but the buttons at the bottom always stay in view) |
| Played at random by scripts: 2–6 phones and the big screen press anything at any moment (skips, tokens, challenges, **Atgal**, **Pauzė**, reloads), 5 games | never stuck; cards and coins are the same on the big screen and on every phone; no card twice; every timeline in order |
| A new card flying in from the side of a phone | the browser made the page wider and hid the bottom buttons; it now comes from above, and the page may not be made narrower than the screen (`minimum-scale=1`) |

One style in every game (24 December 2026):

| Check | Result |
|---|---|
| The rules of [DESIGN.md](DESIGN.md), checked by a script on every screen of every game: one screen (computer and phone) and rooms (big screen and phones) | colours only from the list, two fonts, one yellow button per screen, text contrast at least 4.5 (large text 3), 44 px for a finger. The first run found three texts a little too pale and small buttons 40 px high; corrected, now nothing is left |
| After an answer nothing jumps on a computer or a TV | Viktorina, Greitas raundas, Dvikova, Muzikinė dvikova and Atspėk dainą 0–1 px, Dainos gabalėlis up to 5 px |
| Every state of every one-screen game without scrolling, 8 window sizes from 1024×768 to 2560×1440, also 1366×625 (a laptop with the browser's bars) | fits. Atspėk dainą with all six clues open was measured with each of its 61 songs; before, none of them fitted 1366×768 |
| Phones from 320×568 to 412×915 | questions fit, except the longest facts on the two smallest sizes; after the answer the page scrolls to **Toliau** by itself; no word is cut off, not even at 320 px |
| **Tiesa ar netiesa?** | all green and all red on the TV and the phones; ✓ and ✗ stay, so the colour is not the only sign |
| Found on the way and corrected | two different things shared one class name (`q`), which cut the green band of a card short; two animations shared one name (`rise`), so the winners' podium no longer rose from below; on phones the page did not move to a card another player had just placed far down a long timeline |
| Everything above again | all one-screen and room suites pass, 0 page errors |
| The big card alone, without a pile of cards drawn under it | 88 screens drawn with the old and the new styles: no element moved, only the strip under the card is different |
| After the answer in Atspėk dainą and Dienos daina the whole phone page scrolls as one piece | the answer used to stay in place (`position: sticky`) and the clues slid under it; now it sticks only on a wide screen, where it stands beside the clues. A new script scrolls every screen of every game to the end (320×568 to 1024×600, rooms and phones too) and looks for text that is covered or can never be seen: nothing left |
| Dienos daina opened again after it is finished | the same six clues as during the game (the sixth one used to change) |
| Every pop-up window and the turn screen with 6 players, 6 sizes including a rotated phone and the larger text | 72 windows, every button can be reached; before, 8 were cut off |
| Every game has its own icon colour | 129 icons on 3 screen sizes: the same game has the same colour in the menu, in the notices **Kambarys** and **Tęsti žaidimą**, in the room, the settings and the rules; the icon stands out from its colour at least 3.4 : 1 |

More well-known Christmas songs, and questions with only one right answer (26 December 2026):

| Check | Result |
|---|---|
| 36,000 generated questions of every kind (one screen and rooms, ordinary and Christmas packs), each searched for a second right answer | none. The old code with the new songs had about 100 unclear ones in 12,000: two right artists, two puzzles with the same emoji, two songs that fit |
| Options for each of the 1198 songs | always three other artists and three other songs, never somebody who also sings a song with that title; picked in 18 ms at most |
| The ten songs of the player's list, **Dainos gabalėlis** with only Kalėdinės chosen | each comes up in about 21 % of the ten-song games; three of them never did before. A player who has already heard the 16 older hits gets only new ones in the next game |
| The 62 videos of the new songs | public, may be embedded, play in Lithuania, no age limit |
| The daily song | the same 43 songs as before |
| All 1198 titles in the large card; the longest questions of every kind on 1366×768 and 1024×700 screens with 390×664 and 320×568 phones | the titles and the questions fit; after the answer only the smallest phone scrolls, by up to 33 px |
| Everything above again | all one-screen and room suites pass, 0 page errors |

Dragging a placed card, the newest song on top, and fair points for speed (28 December 2026):

| Check | Result |
|---|---|
| Three phones answer, and the test knows who pressed first and by how much | before, somebody who pressed 0.9 s **earlier** could get 24 points **less** (+193 against +217), because the other one had a bonus for right answers in a row. Now 0.9 s are worth 6 points every time, and pressing together gives equal points |
| The same while the answers travel for 0 to 3.3 s, over a connection that keeps changing, and with a phone whose clock is 7 minutes wrong | the points are the same as without a delay; before, 3.3 s on the way cost 21 points |
| An answer pressed just before **Pauzė**, or 0.2 s before the end | counts, with the time of the press |
| ⚡ in **Dainos gabalėlis** when the one who pressed 0.5 s earlier has a network that is 1.8 s slower | goes to the one who pressed first, on the TV and on the phones |
| A phone with the page from before this change | its answers are counted by arrival, as before |
| Moving a placed card: phones of 412×830 and 320×568, one screen of 412×830, 700×900, 1180×820 and 1366×768; by finger, by mouse and by the six dots | a quick swipe scrolls, holding lifts the card, it lands on the yellow place, and near an edge the page scrolls by itself up to the newest and down to the oldest song. Dropped on its old place or on the header, or cancelled: nothing changes and **Atgal** gets no extra step |
| The big screen presses **Atgal** or **Atversti** while a card is held on the phone | the card goes back by itself, no error |
| The order of the timeline | phones, and a tablet held upright: newest on top; computer and TV: newest on the right. The arrow keys follow what is seen |
| The result on the phone with the time beside the points; the big screen with six names of up to 16 letters | nothing to scroll on 320×568; no overlap on 1024×768, 1366×768 and 1920×1080 |
| Everything above again | all one-screen, room and network suites pass, 0 page errors |

New songs, exact years and a wider **Atspėk dainą** (31 December 2026):

| Check | Result |
|---|---|
| The song list before and after | 1198 → 1553 songs, songs with an exact year 1039 → 1504, hits 413 → 690; nothing removed, no `id` changed; 34 wrong years corrected |
| A typed title with a small word at the start ("Oi", "Aš", "Ak") or without it, compared across all pairs of songs | counts both ways; only one pair of different songs now match each other: "Nieko nežinau" and "Aš nieko nežinau" |
| Every song that **Atspėk dainą** can ask, 30 random sets of clues each | no line names the artist or the title, repeats a fact or is empty; every song has a rebus and a translated title that differs from the original |
| All 783 of them with all six clues open, the longest lines each song can get, 6 window sizes | nothing to scroll on 1366×625, 1280×720, 1366×768 and 1024×768; nothing cut off on 390×844 and 320×568 (long German words get a smaller font on the smallest phones) |
| Every emoji puzzle in every place that shows one (clues, quiz, big screen, phone), 320–1366 px wide | none cut off; one written as seven digit emoji used to stick out of the phone screen, because a browser does not break such a row |
| A finger held on a song in the list while another player answers and the phone redraws | the press still counts |
| 5,250 generated questions in 14 combinations of packs, with the new kinds (band, album, artist of a fact) | always four different options and one right answer |
| The daily song | the same 43 songs as before |
| Everything above again | all one-screen, room and network suites pass, 0 page errors |

Not checked: real phones being locked, real YouTube sound, how dragging feels under a real finger, how the background music sounds in a room full of people, how half a second sounds from a Bluetooth speaker (some cut the first moment after silence).

## Ideas for later

- **Exact chorus starts** (`ys`) for the 690 hits, wherever the 30 % guess lands in a verse or an intro. A listening pass over the hits would be enough.
- **A daily Dainos gabalėlis**: the same snippet for everyone each day, with a shareable result, like Songless and Dienos daina.

- **Emoji puzzles for the 696 songs without one**, so they can also appear in Atspėk dainą. The well-known ones are done, except names and titles that emoji cannot show ("Karina", "Tada kada"). Use only emoji up to version 13.1: older phones and TVs show newer ones as empty boxes.
- **Exact years** for the 43 songs with an approximate year and the 6 without any. The catalogues and web searches do not have them; the player who asked for the list may know some.
- **Recordings for the 54 Muzikinis žaidimas cards** that are not in the game yet (see "Muzikinis žaidimas cards").
- **The rest of the artist list.** 132 artists from the list are still not in the game (8 of them from the part already listened to). Some are only spelled differently in the list, so each name needs a check against the game first. The YouTube Data API key is now set up (a network secret of the cloud environment: the proxy adds it to requests to youtube.googleapis.com, so it is never in the code), and it can find them through their channels: `channels.list?forHandle=@…` (1 unit) → the uploads playlist → `playlistItems.list`, sorted by `statistics.viewCount`. A `search.list` costs 100 units of the 10,000 a day, so a channel lookup is the cheap way.
- **Checking the new YouTube IDs** before a party without the key: play each song once in **Dainų sąrašas**.
- "Finish the lyric" round in the YouTube modes: the song stops, players pick the next line (needs short self-written paraphrases, not real lyrics, because lyrics are copyrighted).
- Shared leaderboard between friends, kept on the server.

## Sources

**The song list.** The songs without facts were added in two batches in December 2026: 243 songs, then 381 songs by about 200 artists from a list of Lithuanian artists (Kamanių šilelis, Solo Ansamblis, ba., Abudu and Gruodis first). Both were collected with web searches limited to youtube.com.

- **Title, artist and ID.** These come from each video's title and address.
- **Years.** A year is written only when the search showed one for that video or song: an upload or release date, or the album's year. The 5 approximate years carry `ya:true`. In December 2026 the songs that still had no year got one from the YouTube Data API (see `y` under [Adding songs](#adding-songs-the-database-is-meant-to-grow)). Two years were confirmed by news sources: "Didžiojo piršto teorija" (LRT, March 2025) and "Tyliai tyliai" (2024).
- **"Most popular" songs.** LATGA, the authors' rights society, publishes no public list of the most played songs. It has only yearly transparency reports (for example the [2021 report](https://www.latga.lt/wp-content/uploads/Files/Ataskaita_2021.pdf)) and a "most popular author" award. AGATA, the performers' society, names the most played songs on radio ([LRT](https://www.lrt.lt/naujienos/muzika/680/1088134/agata-atlikejams-paskirste-4-44-mln-euru-tarp-populiariausiu-dynoro-baumila-prusaitis), [TV3](https://www.tv3.lt/gaires/agata)); for example, in 2021 The Roop "Discoteque" came first and Sisters on Wire "Mėlyna mėlyna" second. So for each artist the songs were chosen by the order of YouTube search results, official videos and view counts where the search showed them.
- **What was left out:** covers, remixes, TV-show and radio performances, whole-album videos and same-named bands from other countries. A live recording is used only where no studio video was found (a few folk groups).
- **Genres.** Taken from the artist's own description where the search showed one (for example "folk metal from Vilnius" or "dark jazz"). Where it was unclear, the genre or language was left out rather than guessed.
- **Checked on 20 December 2026:** every video, through the YouTube Data API (see [Testing that was done](#testing-that-was-done)). Videos can disappear later, so the check is worth repeating before a party (16 quota units for all of them).

**Well-known songs of popular artists** (December 2026). For the artists with the most YouTube views whose official channel the game already knew, the channel's uploads were read through the YouTube Data API (about 2,000 videos for some 100 quota units), and up to 5 more songs were added for each, by views: 74 songs, among them Jessica Shy, Marijonas Mikutavičius, Adrina, Žemaitukai, GJan, Saulius Prūsaitis and 8 kambarys. Left out: live, teaser, interview, karaoke, remix and cover videos, videos shorter than 1:40 or longer than 8 minutes, and songs the game already had. The year is the upload date on the official channel; it is approximate (`ya:true`) when the channel put up several songs on one day (an old catalogue) or before 2013. Mikutavičius's channel uploaded his older songs in October 2014, so only his later songs with their own upload dates were added. Seven little-known songs without any year were removed (their artists still have other songs in the game).

**Years and 355 more songs** (30–31 December 2026, from a player's wish: find the years of the 159 songs without one, and add songs by as many different artists as possible). The player pointed to [music.lt](https://www.music.lt), which has a page with the year for most Lithuanian songs. Its `robots.txt` closes the site to automated readers, and its song pages ask for a human check, so the site was not read by a program; only what web search shows about it was used. The work was done with other sources, and 155 of the 159 songs now have a year (135 exact, 20 approximate):

- **AGATA's catalogue** ([pakartot.lt](https://www.pakartot.lt), the performers' society; its `robots.txt` allows it): albums and songs by artist, with years.
- **[Deezer](https://www.deezer.com)'s public API**: release dates and ISRC codes.
- **YouTube Data API**: upload dates, views and the ℗ year in official descriptions; every new video is public, may be embedded and plays in Lithuania.
- **The bands' own pages, [Discogs](https://www.discogs.com) and news** for the last ones: for example Verslo Rizikos Rezervas ([Bandcamp](https://verslorizikosrezervas.bandcamp.com/album/arabai-ir-kometa-albumas-raritetas-2003-m), 2003), Turbo Reanimacija ([Discogs](https://www.discogs.com/release/2401104-Turbo-Reanimacija-Daugiau-Skerdienos), 1996), Ekspresas ([Discogs](https://www.discogs.com/master/1331928-Ekspresas-Pirmoji-Naktis), 1994), Kertukai (recorded for television in 1968, [Discogs](https://www.discogs.com/release/14699531-Rokas-Radzevi%C4%8Dius-Lietuvos-Roko-Pionieriai-19651980-Elektronin%C4%97-Enciklopedija-The-Pioneers-Of-Lith)), Ledi-Ais ([interview](https://www.15min.lt/zmones/naujiena/lietuva/po-daugiau-nei-10-metu-atviras-ledi-ais-interviu-asaros-metus-kuryba-bei-bandymas-grizti-i-scena-is-naujo-dainuoti-bandanti-ledi-ais-atvirai-del-jaunysteje-padaryto-sprendimo-iki-siol-asaroja-1050-1356848), 2007) and "Tu ateik į pasimatymą" ([15min](https://www.15min.lt/zmones/naujiena/muzika/erica-jennings-ir-jurgis-didziulis-perdainavo-nelly-paltinienes-1976-uju-hita-1054-191784), 1976).
- **Which year wins:** the earliest that a release proves. A collection album or a digital re-release of an old record gives a later year than the song has, so a year from one source was checked against the others. Where they differ by one year, AGATA's year or the band's own is used: "Raganų puota" by Nerija (AGATA 1980, Discogs 1981), "Neišeiki tu" by Birutė Dambrauskaitė (2008, Discogs 2009), "Arabai ir kometa" (2003, Discogs 2004). "Dar ne ruduo" by Nerija keeps 1980, the year on the original card, though the record is from 1979. Two years came from the player: "Ką man daryt" by Keistuolių teatras (2004) and "Ką daryt?" by Radži (2007).
- **Which songs:** by views, at most a few per artist, artists who were not in the game first (about 190 of them).
- **An upload date is not a release year.** People put up songs years later: "Pasakyk" by Pusbroliai Aliukai was uploaded in 2012 and is from 2000. When nothing but an upload is known, the year is marked `ya:true`: the game says "apie", and **Laiko juosta** leaves the song out.
- **A video title can be "song – artist".** "Palinko liepa – Muzikantas Mindaugas" was once saved the wrong way round. After that, all titles and artists were compared with the video titles, and the songs from channels that are not the artist's were read by eye; no other swap was found.

**Facts about artists** (31 December 2026): Lithuanian and English Wikipedia and LRT news, one search per artist; for example [Žemaitukai](https://www.lrt.lt/naujienos/laisvalaikis/14/2463186/dueto-pradzia-prisimine-zemaitukai-susipazinome-bendrabutyje-dainuodavome-duse), [Jessica Shy](https://www.lrt.lt/naujienos/lrt-paprastai/69/3038069/dainininke-jessica-shy-surenge-du-istorinius-koncertus-vingio-parke), [Rondo](https://lt.wikipedia.org/wiki/Rondo_(grup%C4%97)), [Solo Ansamblis](https://lt.wikipedia.org/wiki/Solo_Ansamblis), [Dynoro](https://en.wikipedia.org/wiki/Dynoro) and [Ten Walls](https://en.wikipedia.org/wiki/Walking_with_Elephants). Where two sources gave different years (when 8 kambarys started), the year was left out.

**How Songless works** (for Dainos gabalėlis, December 2026): [aqviz.com](https://aqviz.com/songless-game/) (which Songless site is which; the LessGames lanes and the 0.13 → 0.53 → 2 → 8 → 15 s ladder), [DEV Community](https://dev.to/songlessanswers/songless-hints-without-spoilers-how-the-daily-music-puzzle-actually-works-1jc8), [heardlegame.github.io](https://heardlegame.github.io/songless) and [dailydles.com](https://dailydles.com/games/songless) (clips from the start of the song), [songless.info](https://songless.info/) (a variant that takes the clip from anywhere in the song). [lessgames.com/songless](https://lessgames.com/songless) itself could not be opened from the build machine.

**Playing it with friends** (24 December 2026). Music Quizly: [Microguesser](https://www.musicquizly.com/microguesser), [FAQ](https://www.musicquizly.com/faq) (points by clip length, rooms) and [events help](https://www.musicquizly.com/events/help) (players can ask for a longer clip); [Songless](https://songless.xyz/blog/what-is-songless-game) (rooms with friends); [Music Assistant's music quiz](https://www.music-assistant.io/plugins/music-quiz/) (QR code, phones, a shared screen); Wikipedia on [Name That Tune](https://en.wikipedia.org/wiki/Name_That_Tune) (Bid-a-Note) and on [party games](https://en.wikipedia.org/wiki/Party_game) (why players are seldom eliminated). Only search results could be read for the Music Quizly, Songless and Music Assistant pages, because the build machine may not open those sites.

**Views** (`pv`) and video lengths (for `yh`) come from the YouTube Data API answers saved when every video was checked (20 December 2026).

**Christmas songs** (21 December 2026). 26 were added to the 12 already there. Candidates came from Lithuanian Christmas-song lists named in web search results (music.lt, tv3.lt and 15min.lt TOP 10 lists, the LRT OPUS Christmas playlist) and from 17 YouTube Data API searches (12 for named songs, 5 general ones such as "lietuviška kalėdinė daina"), about 1,700 quota units. Every chosen video may be embedded and plays in Lithuania. Left out: children's-channel songs (except Tele Bim-Bam's "Kalėdos"), karaoke and lyric copies where an official upload exists, covers (the TV3 stars' 2014 "Palinkėk man gerų Kalėdų", the 2017 charity "Kalėdų naktį tylią"), translated carols such as "Tyli naktis", and new uploads by unknown channels. Years: exact when an official channel premiered the song, a "Topic" upload gives "Released on" (Kardiofonas 1986, Agnė Petravičienė 2007) or the artist's own description says so ("Kalėdų naktį tylią" was recorded in 1990 by Tomas Augulis and other stars). "Velnias, man patinka Kalėdos" first got 1998 as approximate (lists said it was written then); a player noticed it is newer, and the description of the official video on Mikutavičius's channel says it is from his album "Pasveikinkit vieni kitus", 2004 ([AllMusic](https://www.allmusic.com/album/pasveikinkit-vieni-kitus-mw0003674122) dates the album 27 September 2004), so it became 2004. AGATA's catalogue later showed a remix of it on the collection "Kalėdok 2001", so the song is at least that old and the game now has 2001. 6 songs whose videos came years later had no year then; they have one now.

**More well-known Christmas songs** (26 December 2026, from a player's list of ten songs "and others like them"). Six of the ten were in the game already, but three of those ("Kalėdų atvirukas", "Niekada Kalėdos", "Kasmet to laukiu") never came up in **Dainos gabalėlis**, because they did not count as hits. 14 older Christmas songs that people know from the radio now have a better `d`, and 44 songs were added. Two things to remember for the next search:

- The search of 21 December asked YouTube only for videos that may be embedded. The most-watched Lithuanian Christmas song, "Švęsim Kalėdas kartu" by Katažina and Irūna (21 million views), was missed that way: its best-known upload forbids embedding. Other uploads of it do not, and the game plays those. So: search for everything first, then look for an upload that may be embedded.
- YouTube sorts results by its own idea of relevance. "Kalėdos Tventė Tventė" ([ZIP FM, 2020](https://www.youtube.com/watch?v=CgKrU5Ky7WU)) did not show up at all until the search was limited to the weeks before Christmas 2020 (`publishedAfter`, `publishedBefore`). The same was then done for every December from 2008 to 2026 and gave nine more songs.

Candidates also came from RelaxFM's lists of the most beautiful Lithuanian Christmas songs ([1](https://relaxfm.lt/graziausios-lietuviskos-kaledines-dainos-1-dalis/), [2](https://relaxfm.lt/graziausios-lietuviskos-kaledines-dainos-2-dalis/), [3](https://relaxfm.lt/graziausios-lietuviskos-kaledines-dainos-3-dalis/)) and of [2022](https://relaxfm.lt/2022/12/21/lietuviskos-2022-metu-kaledines-dainos/), the TOP 10 lists of [TV3](https://www.tv3.lt/naujiena/gyvenimas/top-10-lietuviu-atlikeju-kalediniu-dainu-n1072895) and [15min](https://www.15min.lt/zmones/naujiena/muzika/top-10-zinomiausiu-ir-naujausiu-lietuviu-atlikeju-kalediniu-dainu-1054-1425672), [LRT's songs of 2022](https://www.lrt.lt/naujienos/muzika/680/1853079/skambios-sventes-isgirskite-10-kalediniu-dainu-kurias-simet-irase-lietuvos-atlikejai) and [music.lt](https://music.lt/kaledines-dainos). The player's "Ant kalėdinės eglutės" is "Kalėdų eglutė" by Kardiofonas. Every video was checked: it may be embedded, plays in Lithuania and has no age limit. Years follow the same rule as everywhere: "Nauji metai" is the 2014 version with Leon Somov and Jazzu ([15min](https://www.15min.lt/zmones/naujiena/lietuva/naujametinis-anties-leono-somovo-ir-jazzu-kurinys-tituline-lietuviskos-komedijos-nepatyres-daina-video-1050-475406)), "Kalėdos" by Kostas Smoriginas is from 2002 (the label's own data) and "Kalėdos" by Andrius Mamontovas from the 2011 album "Elektroninis Dievas"; "Vėl Kalėdos" by Tabasco (a compilation of 2000 has a song with this title and length) and "Kalėdos" by Sportas ([LRT, 2004](https://www.lrt.lt/mediateka/irasas/2000380693/ar-zinote-sia-kaledine-daina-sportas-kaledos)) are only approximate. Who else sings the same songs (`kiti`) comes from the descriptions and titles of about 1,300 videos the searches returned. Left out: children's songs, covers and further versions of a song already here, songs made with AI, and new uploads with few views.

**M1 radio's Christmas songs** (21 December 2026). M1 has released a funny Christmas song almost every year since 2015. All 1,607 videos of the official M1 channel were listed through the YouTube Data API (33 quota units), and the yearly songs were taken from there: "Negers" (2015, with Saulėns), "Įsileisk Kūčinskus į savo namus" (2016), "Ir vėl Kalėdos" (2017), "Kalėdų dvasia" (2018), "Paskutinis besmegenis" (2020), "Kalėdų įtampėlė" (2021), "Geri iki Kalėdų" (2022), "Kalėdos už durų" (2023), "Arčiau (Per Kalėdas)" (2024, with Rokas Yan), "Gruodžio reikalų ministerija" (2025, the song of M1's December project) and "Apklota" (2026, with Gabrielius Vagelis, on his channel). No 2019 song was found on the channel or by search. "Negers" plays M1's own 2020 upload first, then a 2015 copy with more views. Left out: 30-second greetings, and the Čiulpuonėliai New Year songs (2011, 2012).

**Justinas Jarutis and Gabrielė Vilkickytė** (21 December 2026, from a player's notes that their best-known songs were missing). Jarutis's official channel (81 videos) was read and YouTube was searched for both artists' most-watched videos (about 310 quota units). Added: 20 Jarutis songs with about a million views or more, or named as his hits in [LRT](https://www.lrt.lt/naujienos/muzika/680/1819202/nauja-albuma-isleides-justinas-jarutis-viskas-jame-sukasi-apie-meile) news: "Tavęs", "Savęs", "Tavo tavo", "Ten, kur noriu", "Kalbėsimės / mylėsimės", "Skambinau bažnyčiai" (with Rokas Yan), "Žaliai balti dievai" (written for Žalgiris's 80th anniversary), the English songs ("Angel", "Stay With Me", "Anymore", "It's My Fault", "Alright") and his songs with Leon Somov, Jovani and Radistai DJ's ("Before You", "Talk to Me", "Wildest Dreams", "At the Sun"); and 9 Vilkickytė songs, among them "Patalai", "Nusijuoksiu", "Milžinai", "Ramybė" (with Chris Metric) and "Švelnumas". Left out: covers (the "Shallow" duet; Vilkickytė's "Jausmai", a JUNIOR song), remixes, live and TV-show videos. Years are the upload dates on the official channels (all 2013 or later). "Stuku stuku" came out on 26 December 2025, but its video says nothing about Christmas, so it is not in the Christmas pack.

**Garbanotas** (21 December 2026, a player's request). The band was called Garbanotas Bosistas until 2018, when it shortened its name to Garbanotas ([Wikipedia](https://en.wikipedia.org/wiki/Garbanotas_Bosistas), [MIC](https://www.mic.lt/en/database/pop/composers-artists/garbanotasbosistas/)); the band's own 2015 video descriptions still say "Music and lyrics by Garbanotas Bosistas", the 2018 album "Paskutinė saulė" says "GARBANOTAS", and the channel's address is still @garbanotasbosistasgb. All its songs carry one name, Garbanotas: two names for one band could give two right answers to "Kas atlieka?". The old name is the band's fact, worded without the band's name so that "Apie kurią dainą šis faktas?" stays a question. The two songs already in the game were renamed, and "Last Summer's Day" got its views and chorus start. The official channel (55 videos) and two YouTube searches (about 205 quota units) gave 12 more songs: from "Above Us" (2015), "Room for You" (2017) and "Paskutinė saulė" (3 December 2018), the 2022 songs "Upė" and "Tave visą", "Tu tyra" and "Kūnas dangaus" (released 23 February 2023), and "Burės burtas" with Jauti (2025). Left out: the filmed session "Oh, My Brother", "Should Your Name Be Love" (known since 2012 but on an album only in 2017, so its year would be unclear), a cover ("Jie išskrido į kosmosą"), live videos and full-album uploads.

**Giedrė, Abii and "Ūdra"** (21 December 2026, from a player's notes). 12 Giedrė songs were added from her official channel (68 videos), by views: "Šiaurės vėjas" (with Marijonas Mikutavičius), "Užgis iki vestuvių", "Jei Dievui būtų gimusi dukra" and others; years are the first upload there. "Flow calle" was removed: it belongs to another artist called ABII (the channel Abii Music). The Lithuanian Abii has the channel @abii_live, and "Tetonai", "Užaugau Sibire" and "Eglė 1113 Karalienė" (all 2023) come from it. "Ūdra" played a 2020 video that also has a sketch from the radio show "Muštynės kavinėj" (its description says so); it now uses two other uploads of the song by Sportas, 2:56 and 2:39 long instead of 4:39. They were chosen by length and title, not by listening.

**The animals** are from Microsoft's [Fluent Emoji](https://github.com/microsoft/fluentui-emoji) (3D style, MIT licence, text in `img/gyvunai/LICENSE.txt`), taken from the npm package [@lobehub/fluent-emoji-3d](https://www.npmjs.com/package/@lobehub/fluent-emoji-3d). They are pictures, not emoji characters, so they look the same on every device, including TVs without newer emoji.

**The song facts.** LRT (Muzikinis žaidimas; LRT English on Lithuania's Eurovision history; LRT music news on M.A.M.A., Jessica Shy, Justinas Jarutis, Šeškės, Foje, Kitava, G&G Sindikatas), Wikipedia (Lithuania in the Eurovision Song Contest, year by year; Foje, Skamp, Trys milijonai, Hiperbolė, Vytautas Kernagis, Stasys Povilaitis, Jurga Šeduikytė, Jessica Shy, The Roop, The Baltics Are Waking Up), eurovision.tv and eurovision.com, eurovisionworld.com, Eurovoix, Wiwibloggs, mic.lt (Lithuanian Music Information Centre), escxtra.com, 15min.lt (M.A.M.A. 2019/2020), music.lt, popdainos.lt, kworb.net, ytop.lt.
