# Hitų kova – dizaino failas

Čia parašyta, kaip žaidimas atrodo ir kodėl. Prieš keisdamas ar kurdamas ekraną, žiūrėk čia: tada nauja dalis atrodys taip pat, kaip visos kitos.
Tikrosios reikšmės guli vienoje vietoje – `css/style.css` viršuje, bloke `:root`. Pakeitei ten – pataisyk ir čia.

**Vienu sakiniu:** vinilo klubas naktį – tamsiai žalia scena, o ant jos popierinės dainų kortelės.

Stilius paimtas iš „Laiko juostos“: ten kortelės ir vinilas atrodė geriausiai. Iš jos paliktos kortelės, o atsisakyta spalvų gausos
(kiekvienas dešimtmetis turėjo savo spalvą).

## 1. Trys taisyklės

1. **Daina visur yra ta pati kortelė.** Popierius, viršuje ar šone žalia juostelė su metais. Kol dainos nežinai – ta pati kortelė užversta.
2. **Spalva ką nors reiškia.** Jei spalva nieko nepasako, jos nereikia. Todėl beveik viskas žalia ir kreminė, geltona, žalia ir raudona pasilieka signalams, o ikonos spalva pasako, kuris tai žaidimas.
3. **Viename ekrane – vienas geltonas mygtukas.** Akis pirmiausia nueina ten, kur ryškiausia, tad geltona visada rodo, ką spausti toliau.

## 2. Iš ko sudėtas ekranas

| Medžiaga | Kaip atrodo | Kas tai yra | Stilius |
| --- | --- | --- | --- |
| **Scena** | tamsiai žalias fonas | viskas, kas aplink | `--bg` |
| **Plokštė** | truputį šviesesnė žalia, plonas ramus rėmelis | meniu plytelės, nustatymai, sąrašai, lentelės | `--card`, `--line` |
| **Užversta kortelė** | žali dryžiai, auksinis rėmelis, geltoni „?“ | daina ar klausimas, kurio dar nežinai | `--back` |
| **Popierinė kortelė** | kreminė su žalia juostele | tai, ką skaitai arba renkiesi | `--pap`, `--band` |

```
   ┌──────────────┐        ┌──────┬────────────────────┐
   │     1999     │        │ 1999 │ Strazdas           │
   ├──────────────┤        │      │ Aistė              │
   │   Strazdas   │        └──────┴────────────────────┘
   │    Aistė     │         ta pati kortelė viena eilute
   └──────────────┘
```

Juostelė pasako, kokia tai kortelė:

| Juostelėje | Kortelė |
| --- | --- |
| metai (`1999`, `apie 2019`; nežinomi – gaidelė ♪) | daina |
| raidė `A–D` arba skaičius `1–4` | atsakymo variantas (raidės sieja televizorių su telefonu) |
| skaičius `1–6` | užuomina |
| geltonas `?` | ko klausiama arba metai, kuriuos reikia atspėti |

## 3. Spalvos

Skliaustuose – kontrastas su fonu, ant kurio spalva dažniausiai būna. Paprastam tekstui reikia bent 4,5, dideliam ir storam – bent 3.

| Vardas | Reikšmė | Kam |
| --- | --- | --- |
| `--bg` / `--bg2` | `#0B2A1F` / `#08221A` | scena |
| `--card` / `--card2` | `#133B2C` / `#194735` | plokštė; pakelta plokštė |
| `--line` | `#24563F` | ramus rėmelis, tuščia vieta, užgesęs dalykas |
| `--ink` | `#FFF5D6` | tekstas ant scenos (14,1), mygtukų ir langų rėmeliai |
| `--mute` | `#B8CDBE` | antraeilis tekstas (9,2) |
| `--pap` / `--pap-ink` / `--pap-mute` | `#FFF5D6` / `#102A1E` / `#4B6658` | popierius; tekstas ant jo (14,1); atlikėjas ir kitos smulkmenos (5,8) |
| `--band` | `#0B6B43` | juostelė; ant jos kreminis tekstas (6,0) |
| `--back1`, `--gold`, `--back` | `#17573F` su dryžiais | užversta kortelė ir jos auksinis rėmelis |

**Signalai**

| Signalas | Vardas | Reikšmė | Ką sako |
| --- | --- | --- | --- |
| Geltona | `--pri` | `#FFC93C` | dabar; spausk čia; tavo pasirinkimas; pirma vieta |
| Žalia | `--ok`, `--ok-bg` | `#43D18A`, `#0B6B43` | teisingai, gavai taškų |
| Raudona | `--bad`, `--bad-bg` | `#FF6B78`, `#6E1F2B` | klaida arba baigiasi laikas |
| Pilkšva | `--skip` | `#8FA398` | praleista |

- Ant geltonos, žalios ir raudonos visada tamsus tekstas (`--pri-ink`, `--pap-ink`): kontrastas 10,0, 7,8 ir 5,6.
- Spalva niekada nebūna vienintelis ženklas. Prie teisingo yra ✓, prie klaidos ✗, nes ne visi skiria žalią nuo raudonos.
- **Žaidėjo spalva** – tik žiedas aplink gyvūną. Vardai ir eilutės ja nedažomi.
- **„Tiesa ar netiesa?“** – vienintelis klausimas, kur variantai spalvoti visu plotu: „Tiesa“ žalia, „Netiesa“ raudona. Čia spalva ir yra atsakymas.
- Savo spalvas turi tik daiktai: Lietuvos vėliava antraštėje ir vinilo etiketėje, žetono auksas, gyvūnai, baltas QR kodo fonas (kitaip telefonas jo nenuskaito).

**Žaidimų spalvos**

Kiekvienas žaidimas turi savo spalvą, kad jį atpažintum neskaitydamas. Ji nudažo tik ikonos pagrindą, o pati ikona ir jos rėmelis visur kreminiai (kontrastas bent 3,4).
Spalva keliauja kartu su ikona: meniu plytelė, pranešimai „Kambarys“ ir „Tęsti žaidimą“, žaidimo pasirinkimas kambaryje, nustatymai, taisyklės.

| Žaidimas | Spalva | Vardas | Reikšmė |
| --- | --- | --- | --- |
| Dainos gabalėlis | oranžinė | `--g-short` | `#D0620A` |
| Laiko juosta | violetinė | `--g-timeline` | `#8563D7` |
| Klausyk ir spėk, Greitas raundas, Dainų spėjimas | mėlyna | `--g-listen` | `#347EDB` |
| Kova telefonais ir jos kambarys | rožinė | `--g-phones` | `#D04188` |
| Atspėk dainą | jūros žalia | `--g-clue` | `#049088` |
| Dvikova, Muzikinė dvikova | koralinė | `--g-duel` | `#D6483E` |
| Vakarėlis | purpurinė | `--g-party` | `#A94DB8` |
| Mano muzika | žydra | `--g-music` | `#0F8DB3` |
| Viktorina, Dienos daina | žalia, kaip juostelė | `--band` | `#0B6B43` |

- Žaidimo spalva nedažo mygtukų, kortelių ir teksto: ten galioja signalai.
- Naujas žaidimas gauna savo `--g-…`, o ikona – klasę `i-…` (ją prideda `HK.icon`).

## 4. Raidės

| Šriftas | Kur |
| --- | --- |
| **Unbounded** 700–800 (`--disp`) | antraštės, klausimas, skaičiai, juostelė, „Teisingai!“ |
| **Manrope** 500–800 (`--body`) | visa kita: mygtukai, variantai, atlikėjai, paaiškinimai |

- Raidžių dydis `html` elemente auga kartu su ekranu: 16 px telefone, ~18 px nešiojamame kompiuteryje, iki 30 px dideliame televizoriuje. Visi kiti dydžiai rašomi `rem`, todėl didėja kartu.
- Klausimas – didžiausias tekstas ekrane, po jo variantai, tada visa kita.
- Ilgas pavadinimas sumažinamas (klasės `lg`, `long`), o ne nukerpamas.
- Įvedimo laukuose – ne mažiau kaip 16 px, kitaip „iPhone“ priartina visą puslapį.

## 5. Formos

| Kas | Reikšmė |
| --- | --- |
| Kampai | `--r1` 10 px – smulkmenos; `--r2` 16 px – mygtukai, laukai, kortelės, eilutės; `--r3` 24 px – plokštės ir langai; 999 px – ovalai; `--ri` 13 px – kortelės vidus (16 be 3 px rėmelio) |
| Rėmeliai | kreminis – mygtukas, laukas, langas; `--line` – plokštė ir tylus mygtukas; brūkšniuotas – tuščia vieta, į kurią kažkas gali atsidurti; geltonas – pasirinkta |
| Šešėlis | kietas, be suliejimo: `--sh` (3 px) – mygtukams ir kortelėms, `--sh2` (6 px) – dideliems langams. Paspaustas mygtukas nusileidžia 2 px, kaip tikras |

Švytėjimas (suliejimas) tik vienam dalykui ekrane: teisingam atsakymui arba laipteliui, kuris galioja dabar.

## 6. Dalys

### Dainos kortelė

| Pavidalas | Kur | Kaip gauti |
| --- | --- | --- |
| didelė atversta | atsakymas: „Atspėk dainą“, „Dainos gabalėlis“, „Greitas raundas“, telefone | `HK.songFace(daina)` |
| didelė užversta su vinilu | klausomės | `HK.tlBack(…)`, klasės `tl-myst`, `tm-back` |
| viena eilute | atsakymas Viktorinoje ir kambaryje | `HK.songStrip(daina, mygtukas)` |
| maža su metais viršuje ar šone | Laiko juosta | `HK.tlCard(metai, pavadinimas, atlikėjas)` |

### Atsakymo variantas

`.opt` – vienas ekranas, `.ph-o` – televizorius, `.pj-o` – telefonas. Tekstą sudeda `HK.optText`: pavadinimas, po juo mažiau ryškus atlikėjas.

| Būsena | Kaip atrodo |
| --- | --- |
| paprastas | popierinė kortelė, žalia juostelė |
| pasirinktas (telefone) | geltonas rėmelis ir juostelė, kiti užgęsta |
| teisingas | žalias rėmelis ir juostelė, ✓ kampe, švyti |
| klaidingas (tavo spėtas) | raudonas rėmelis ir juostelė, ✗ kampe |
| kiti po atsakymo | užgęsta – virsta tamsia plokšte |

### Ko klausiama

Klausimas – didelėmis raidėmis be rėmo. Jei klausiama *apie ką nors* (faktas, emodži, eilutė, atlikėjas), tas dalykas – popierinėje kortelėje su geltonu „?“:
televizoriuje `.qz-ask`, viename ekrane `.q .q-x` / `.q .q-emoji`, telefone ir dvikovoje – mažesnė, su „?“ šone.

### Mygtukai

| Mygtukas | Klasė | Kada |
| --- | --- | --- |
| geltonas | `btn pri` (`big`) | kitas žingsnis: Pradėti, Toliau, Atversti. Vienas ekrane |
| paprastas | `btn` | kitas dažnas veiksmas: Klausyti dainos, Praleisti |
| tylus | `btn ghost` | Atgal, Nustatymai, Baigti žaidimą |
| ovalai | `.seg button` | pasirinkimas iš kelių; pasirinktas – kreminis |

- „Praleisti“ visur toks pat: ženklas ▶▎ ir po žodžiu maža eilutė, kas bus (`HK.skipText('skambės 4 s')`).
- Pagrindinis mygtukas eilėje paskutinis, dešinėje: „Klausyti dainos“, tada „Toliau“.
- Pasiekiama pirštu: bent 44 px. Mažas mygtukas (`sm`) nupieštas žemesnis, bet jo jautri vieta vis tiek 44 px.

### Kitos dalys

| Dalis | Taisyklė |
| --- | --- |
| Viršutinė eilutė `HK.gameTop` | kairėje žaidėjai ar taškai, dešinėje „Daina 1 iš 10“ ir taškeliai (`HK.counter`) |
| Laikas | telefone ir viename ekrane – juosta `.timer`, televizoriuje – žiedas `.qz-ring`; paskutinės sekundės raudonos |
| Užuomina `.layer` | atverta – popierinė kortelė; naujausia – geltonas rėmelis; neatverta – brūkšniuota vieta su taškais |
| Laiptai `HK.stairs` | kuo trumpiau klausei, tuo aukščiau; dabartinis geltonas, praleistas užgęsęs, spėta neteisingai – ✗ |
| Žaidėjas `.board-p` | gyvūnas žiede, vardas, taškai; kieno eilė – geltonas |
| Meniu plytelė `.mode` | ikona savo žaidimo spalva, pavadinimas, 2–4 žodžiai |
| Pranešimas `.resume` | „Kambarys“, „Tęsti žaidimą“: ta pati ikona ir spalva kaip meniu, geltonas rėmelis, ✕ dešinėje |
| Langas `.modal` | plokštė su kreminiu rėmeliu ir vienu geltonu mygtuku |
| Žetonas `.tok` | auksinė moneta; tuščia vieta – brūkšniuotas ratukas. Iššūkiui sumokėtas ir grįžtantis žetonas guli prie vardo juostoje (`.bet`) |
| Ženklas „=“ `.tl-eq` | žalias ratukas siūlėje tarp dviejų tų pačių metų kortelių: iš karto aišku, kodėl tiko ir ši pusė. Vietos juostoje neužima |
| Rankenėlė `.grip` | šeši taškeliai: ką su ja matai, tą gali tempti (žaidėjų eilė, padėta kortelė) |

### Tempimas

- **Kur geltona, ten ir nukris.** Pakeltos kortelės vieta lieka tuščia: į ją galima ir grąžinti. Paleista toli nuo juostos kortelė grįžta pati.
- **Pirštu padėtą kortelę reikia palaikyti** (0,16 s), nes tuo pačiu pirštu slenkama ir juosta: brūkštelėjus slenka puslapis, palaikius pakyla kortelė, telefonas suvibruoja. Pele ir už rankenėlės – iš karto.
- Tempti niekada nebūtina: tą patį padaro ir mygtukas („Čia“), nes televizoriaus pultas ir klaviatūra tempti negali.
- Naujam tempimui – `HK.tlDrag` (kortelė į vietą) arba `HK.dragSort` (sąrašo eilė).

### Po atsakymo visur ta pati tvarka

1. „Teisingai! +187“ arba „Neteisingai“; jei taškai priklauso nuo greičio, šalia jų – per kiek atsakyta („1,9 s“)
2. dainos kortelė
3. **▶ Klausyti dainos** ir geltonas **Toliau**

## 7. Judesys

- Juda tik tai, kas ką nors pasako: kortelė apsiverčia (`turn`), dalijama nauja (`deal`), variantai atšoka vienas po kito (`tile-in`), teisingas krusteli (`right`, `right-s`), pliusas pakyla (`gain`, `plus-up`), paskutinės sekundės plaka (`beat`).
- **Kryptis pasako, iš kur ir kam.** Pelnytas žetonas įkrenta iš viršaus (`coin-drop`), atimtas iškrenta žemyn (`coin-out`), o grįžtantis pakyla nuo žymos juostoje ir parskrenda pas žaidėją (`HK.coinBack`). Tada užtenka dviejų žodžių: „Žetonas grįžta“.
- Trunka 0,3–0,75 s (skrydis per visą ekraną – iki 1,1 s). Atšokimas visur tas pats – `var(--hop)`.
- Žaidimas judesio nelaukia: būsena pasikeičia iš karto, animacija ją tik parodo.
- Kas telefone išjungė animacijas („Reduce motion“), jų nemato, o žaidimas veikia lygiai taip pat (`HK.calm()`).
- Vinilas sukasi tik tada, kai daina iš tikrųjų skamba.

## 8. Išdėstymas

- **Žaidimas telpa į vieną ekraną.** Kompiuteryje (nuo 900 px) ir televizoriuje slinkti nereikia; vieta atsakymui palikta iš anksto, todėl atsakius niekas nepašoka.
- **Telefone** atsakymas ir „Toliau“ svarbiau už viską: arba jie viršuje, arba puslapis pats pavažiuoja iki jų (`HK.intoView`).
- **Laiko juosta** kompiuteryje ir televizoriuje – eilute: seniausios kairėje, naujausios dešinėje. Telefone – stulpeliu: **naujausios viršuje**, seniausios apačioje. Puslapyje kortelės visada surašytos nuo seniausios, o apverčia tik stilius (`.tl`, `column-reverse`). Rodyklės ◀ ▶ ▲ ▼ rodo tikrą kryptį tame ekrane.
- **Prilipti (`position: sticky`) gali tik tai, kas stovi šalia.** Kompiuteryje atsakymas prilimpa šalia užuominų. Telefone stulpelis vienas, todėl prilipęs blokas liktų vietoje, o kiti pavažiuotų po juo.
- **Langas aukštesnis už ekraną slenka pats** (`.modal`, `.splash`): centruojama `margin: auto`, nes `align-items: center` nukerpa viršų, ir iki jo nebenuslinksi.
- Aukštis skaičiuojamas `vh` su mažiausia ir didžiausia riba (`clamp`), nes nešiojamo kompiuterio ekranas platus, bet žemas.
- Tikrinti dydžius: 320×568, 390×664, 390×844 (telefonai), 1366×625 ir 1366×768 (nešiojamas), 1920×1080 (televizorius). Kiekvieną ekraną dar ir paslinkti iki galo: kai kurios klaidos matomos tik slenkant.

## 9. Žodžiai

| Rašom | Nerašom |
| --- | --- |
| Toliau | Tęsti, Kitas klausimas, Pirmyn |
| Praleisti – ir smulkiai, kas bus | Nežinom – toliau |
| Klausyti dainos | Paleisti įrašą |
| Daina 1 iš 10 | Raundas 1/10 |
| 5 tšk. | 5 taškai iš viso |
| Teisingai! +187 / Neteisingai / Laikas baigėsi | Šaunu, tu atspėjai! |

- Mygtukas pasako, kas įvyks. Ilgas aiškinimas slepiasi už „?“.
- Žaidėjų lyties nespėjam: „Kortelė atitenka: Ona“, „Žetonas grįžta: Jonas“, o ne „Ona gavo ją pats“.
- Jei ekraną reikia paaiškinti sakiniu – pirma paprastinam ekraną.

## 10. Taip ir ne taip

| Taip | Ne taip |
| --- | --- |
| naujas žaidimas sudedamas iš šių dalių | nauja kortelė ar mygtukas „tik šiam žaidimui“ |
| spalva per vardą: `var(--pri)` | spalva ranka: `#FFC93C` |
| vienas geltonas mygtukas | trys ryškūs mygtukai greta |
| viena didelė kortelė | kortelių krūvelė po ja |
| kiekviena spalva turi reikšmę | spalva, kad būtų linksmiau |
| užgesinti tai, kas nebegalioja | paslėpti, kad visi kiti dalykai pašoktų |

## 11. Kaip pakeisti ir patikrinti

`--pri`, `--band` ir kiti vardai su dviem brūkšniais yra **dizaino vardai** (angliškai *design tokens*). Spalva parašyta vieną kartą, o visur kitur minimas tik jos vardas.
Todėl pakeitus vieną eilutę pasikeičia visi žaidimai. Pabandyk savo kompiuteryje:

```bash
cd hitu-kova                                        # įeina į žaidimo katalogą
python3 server/rooms.py --port 8080 --static .      # paleidžia žaidimą šiame kompiuteryje (sustabdyti – Ctrl+C)
```

Atidaryk `http://localhost:8080`, faile `css/style.css` pakeisk `--band: #0B6B43` į `--band: #1D4E89` ir perkrauk puslapį: visos juostelės taps mėlynos.

Prieš įkeliant pakeitimą:

- [ ] ekranas telpa visuose 8 skyriaus dydžiuose
- [ ] ekrane vienas geltonas mygtukas
- [ ] teksto kontrastas bent 4,5 (dideliam – 3)
- [ ] viskas pasiekiama klaviatūra ir matyti, kas pažymėta (kreminis rėmelis)
- [ ] veikia ir su išjungtomis animacijomis
- [ ] nė vienos naujos spalvos ranka – tik vardai iš `:root`

Tikrinti padeda dizaino įgūdžiai kataloge [`.claude/skills`](.claude/skills/README.md): `design-critique` peržiūri ekraną, `accessibility-review` – kontrastą ir mygtukų dydį, `design-system` – ar niekas nenukrypo nuo šio failo.
