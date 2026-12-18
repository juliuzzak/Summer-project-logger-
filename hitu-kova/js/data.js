/* Hitų kova – dainų duomenų bazė.
 * Kiekviena daina:
 *   id   – unikalus raktas (nekeisti: pagal jį saugomi rezultatai)
 *   t    – pavadinimas, a – atlikėjas
 *   y    – metai (null, jei nežinomi), ya – true, jei metai apytiksliai
 *   dec  – dešimtmečio etiketė, kai tikslių metų nėra
 *   g    – žanras (raktas iš GENRES), l – kalba (raktas iš LANGS)
 *   d    – sunkumas: 1 žino visi, 2 žinoma, 3 tik žinovams
 *   e    – emodži rebusas, tr – pavadinimo vertimas
 *   f    – faktas (be pavadinimo ir atlikėjo vardo – rodomas kaip užuomina)
 *   ev   – Eurovizija: [metai, vieta | 'SF' – nepateko į finalą | 'X' – konkursas atšauktas]
 *   mama – M.A.M.A. „Metų dainos“ metai, alb – albumas
 * Metai ir faktai patikrinti 2026-12 (Eurovizijos, M.A.M.A., „Radiocentro“ apdovanojimų šaltiniai).
 */
window.HK = window.HK || {};

HK.GENRES = {
  pop: 'Pop', rokas: 'Rokas', estrada: 'Estrada', hiphopas: 'Hiphopas',
  elektronika: 'Elektronika', folk: 'Folk', funk: 'Funk'
};

HK.LANGS = {
  lt: 'lietuvių k.', en: 'anglų k.', zem: 'žemaičių k.', fr: 'prancūzų ir anglų k.',
  es: 'ispaniškas pavadinimas', multi: 'trimis kalbomis'
};

HK.SONGS = [
  // ---------- Eurovizija ----------
  {id:'lopsine', t:'Lopšinė mylimai', a:'Ovidijus Vyšniauskas', y:1994, g:'estrada', l:'lt', d:3, e:'💤🎶💕', tr:'A lullaby for my beloved', ev:[1994,25],
   f:'Lietuvos debiutas Eurovizijoje Dubline: daina negavo nė vieno taško ir liko paskutinė.'},
  {id:'strazdas', t:'Strazdas', a:'Aistė', y:1999, g:'folk', l:'zem', d:3, e:'🐦🎶🌳', tr:'Thrush (a songbird)', ev:[1999,20],
   f:'Eurovizijoje Jeruzalėje atlikta žemaitiškai ir užėmė 20 vietą.'},
  {id:'yougotstyle', t:'You Got Style', a:'Skamp', y:2001, g:'pop', l:'en', d:2, e:'😎✨🕺', tr:'Tu turi stilių', ev:[2001,13],
   f:'Kopenhagos Eurovizijoje užėmė 13 vietą – tuo metu geriausias Lietuvos rezultatas.'},
  {id:'happyyou', t:'Happy You', a:'Aivaras', y:2002, g:'pop', l:'en', d:3, e:'😊🫵', tr:'Laimingas tu', ev:[2002,23],
   f:'Eurovizijoje Taline užėmė 23 vietą.'},
  {id:'whatshappened', t:"What's Happened to Your Love?", a:'Linas ir Simona', y:2004, g:'pop', l:'en', d:3, e:'❓💔', tr:'Kas nutiko tavo meilei?', ev:[2004,'SF'],
   f:'Duetas nepateko į Stambulo Eurovizijos finalą.'},
  {id:'littlebylittle', t:'Little by Little', a:'Laura & The Lovers', y:2005, g:'pop', l:'en', d:3, e:'🤏🤏🤏', tr:'Po truputį', ev:[2005,'SF'],
   f:'Kijevo Eurovizijos pusfinalyje liko paskutinė.'},
  {id:'winners', t:'We Are the Winners', a:'LT United', y:2006, g:'pop', l:'en', d:1, e:'🏆🙌🎉', tr:'Mes – nugalėtojai', ev:[2006,6],
   f:'Atėnuose užėmė 6 vietą – iki šiol geriausias Lietuvos rezultatas Eurovizijoje.'},
  {id:'loveorleave', t:'Love or Leave', a:'4Fun', y:2007, g:'rokas', l:'en', d:3, e:'❤️❓🚪', tr:'Mylėk arba išeik', ev:[2007,21],
   f:'Helsinkio Eurovizijos finale užėmė 21 vietą.'},
  {id:'nomads', t:'Nomads in the Night', a:'Jeronimas Milius', y:2008, g:'pop', l:'en', d:3, e:'🐫🌙✨', tr:'Klajokliai naktyje', ev:[2008,'SF'],
   f:'Belgrado Eurovizijoje nepateko į finalą.'},
  {id:'love09', t:'Love', a:'Sasha Son', y:2009, g:'pop', l:'en', d:3, e:'❤️', tr:'Meilė', ev:[2009,23],
   f:'Maskvos Eurovizijos finale užėmė 23 vietą.'},
  {id:'eefunk', t:'Eastern European Funk', a:'InCulto', y:2010, g:'funk', l:'en', d:2, e:'🌍➡️🕺🎷', tr:'Rytų Europos fankas', ev:[2010,'SF'],
   f:'Linksma, ironiška daina apie Rytų Europą; Oslo Eurovizijoje nepateko į finalą.'},
  {id:'cestmavie', t:"C'est ma vie", a:'Evelina Sašenko', y:2011, g:'estrada', l:'fr', d:2, e:'👩‍🎤🌹🇫🇷', tr:'Tai mano gyvenimas', ev:[2011,19],
   f:'Diuseldorfo Eurovizijos finale užėmė 19 vietą; pavadinimas – prancūziškas.'},
  {id:'loveisblind', t:'Love Is Blind', a:'Donny Montell', y:2012, g:'pop', l:'en', d:2, e:'❤️🙈', tr:'Meilė akla', ev:[2012,14],
   f:'Baku Eurovizijoje pasirodymą atlikėjas pradėjo užrištomis akimis; užėmė 14 vietą.'},
  {id:'something', t:'Something', a:'Andrius Pojavis', y:2013, g:'pop', l:'en', d:3, e:'❓✨', tr:'Kažkas', ev:[2013,22],
   f:'Malmės Eurovizijos finale užėmė 22 vietą.'},
  {id:'attention', t:'Attention', a:'Vilija Matačiūnaitė', y:2014, g:'pop', l:'en', d:3, e:'⚠️👀', tr:'Dėmesio', ev:[2014,'SF'],
   f:'Kopenhagos Eurovizijoje nepateko į finalą.'},
  {id:'thistime', t:'This Time', a:'Monika Linkytė ir Vaidas Baumila', y:2015, g:'pop', l:'en', d:2, e:'⏰👫', tr:'Šį kartą', ev:[2015,18],
   f:'Vienos Eurovizijos finale užėmė 18 vietą; radijuose dar dažniau skambėjo lietuviška versija „Dabar“.'},
  {id:'waiting', t:"I've Been Waiting for This Night", a:'Donny Montell', y:2016, g:'pop', l:'en', d:2, e:'⏳🌃🕺', tr:'Laukiau šios nakties', ev:[2016,9],
   f:'Stokholmo Eurovizijoje užėmė 9 vietą; atlikėjui tai buvo jau antras kartas konkurse.'},
  {id:'rainrev', t:'Rain of Revolution', a:'Fusedmarc', y:2017, g:'elektronika', l:'en', d:3, e:'🌧️✊', tr:'Revoliucijos lietus', ev:[2017,'SF'],
   f:'Kijevo Eurovizijoje elektroninis duetas nepateko į finalą.'},
  {id:'whenwereold', t:"When We're Old", a:'Ieva Zasimauskaitė', y:2018, g:'pop', l:'en', d:2, e:'👵👴💞', tr:'Kai būsim seni', ev:[2018,12],
   f:'Lisabonos Eurovizijoje užėmė 12 vietą – švelni baladė apie meilę iki senatvės.'},
  {id:'lions', t:'Run with the Lions', a:'Jurij Veklenko', y:2019, g:'pop', l:'en', d:3, e:'🏃🦁🦁', tr:'Bėk su liūtais', ev:[2019,'SF'],
   f:'Tel Avivo Eurovizijoje nepateko į finalą.'},
  {id:'onfire', t:'On Fire', a:'The Roop', y:2020, g:'pop', l:'en', d:1, e:'🔥🔥🔥', tr:'Liepsnose', ev:[2020,'X'], mama:2020,
   f:'Turėjo skambėti Eurovizijoje Roterdame, bet konkursas atšauktas dėl pandemijos; M.A.M.A. 2020 metų daina.'},
  {id:'discoteque', t:'Discoteque', a:'The Roop', y:2021, g:'pop', l:'en', d:1, e:'🪩💃🕺', tr:'Diskoteka', ev:[2021,8], mama:2021,
   f:'Roterdame užėmė 8 vietą; išgarsėjo geltonais kostiumais ir šokio judesiais.'},
  {id:'sentimentai', t:'Sentimentai', a:'Monika Liu', y:2022, g:'pop', l:'lt', d:1, e:'🥲💭🎙️', tr:'Sentiments', ev:[2022,14], mama:2022,
   f:'Turino Eurovizijoje atlikta lietuviškai ir užėmė 14 vietą; M.A.M.A. 2022 metų daina.'},
  {id:'stay', t:'Stay', a:'Monika Linkytė', y:2023, g:'pop', l:'en', d:2, e:'🙏🚪❤️', tr:'Pasilik', ev:[2023,11],
   f:'Liverpulio Eurovizijos finale užėmė 11 vietą; atlikėjai tai buvo antras kartas konkurse.'},
  {id:'luktelk', t:'Luktelk', a:'Silvester Belt', y:2024, g:'pop', l:'lt', d:1, e:'✋⏳', tr:'Wait a moment', ev:[2024,14],
   f:'Malmės Eurovizijoje užėmė 14 vietą ir tapo klausomiausia Lietuvos eurovizine daina „Spotify“.'},
  {id:'tavoakys', t:'Tavo akys', a:'Katarsis', y:2025, g:'rokas', l:'lt', d:1, e:'👀🫵', tr:'Your eyes', ev:[2025,16],
   f:'Bazelio Eurovizijoje užėmė 16 vietą – sunkus rokas lietuvių kalba.'},
  {id:'soloquiero', t:'Sólo quiero más', a:'Lion Ceccah', y:2026, g:'pop', l:'es', d:2, e:'🦁➕➕', tr:'Tik noriu daugiau', ev:[2026,22],
   f:'Vienos Eurovizijos finale užėmė 22 vietą; pavadinimas – ispanų kalba.'},

  // ---------- Klasika ir 1989–1999 ----------
  {id:'lauzosviesa', t:'Laužo šviesa', a:'Foje', y:1989, g:'rokas', l:'lt', d:1, e:'🔥🏕️✨', tr:'Campfire light', alb:'Geltoni krantai',
   f:'Daina iš 1989 m. albumo „Geltoni krantai“, tapusi neoficialiu kelių kartų himnu.'},
  {id:'geltonikrantai', t:'Geltoni krantai', a:'Foje', y:1989, g:'rokas', l:'lt', d:2, e:'💛🏞️🌊', tr:'Yellow shores', alb:'Geltoni krantai',
   f:'Titulinė 1989 m. albumo daina.'},
  {id:'vaikystesstogas', t:'Vaikystės stogas', a:'Foje', y:1989, g:'rokas', l:'lt', d:2, e:'👶🏠⬆️', tr:'The roof of childhood', alb:'Geltoni krantai',
   f:'Nostalgiška daina iš 1989 m. albumo „Geltoni krantai“.'},
  {id:'bundabaltija', t:'Bunda jau Baltija', a:'Ž. Bubelis, V. Zemgals, T. Pihlap', y:1989, g:'estrada', l:'multi', d:1, e:'🌅🌊🤝', tr:'The Baltic is waking up',
   f:'1989 m. Baltijos kelio daina, dainuojama lietuviškai, latviškai ir estiškai.'},
  {id:'pasiimkmane', t:'Pasiimk mane', a:'Foje', y:1993, ya:true, g:'rokas', l:'lt', d:2, e:'🤲🙋‍♂️', tr:'Take me',
   f:'1993 m. pakilo į Lietuvos dainų topų viršūnę.'},
  {id:'meilesnebus', t:'Meilės nebus per daug', a:'Foje', y:null, dec:'1990-ieji', g:'rokas', l:'lt', d:1, e:'❤️♾️', tr:'There will never be too much love',
   f:'Viena labiausiai atpažįstamų 10-ojo dešimtmečio roko grupės dainų.'},
  {id:'summertime', t:'Summertime', a:'Skamp', y:1998, ya:true, g:'pop', l:'en', d:2, e:'☀️⏰🏖️', tr:'Vasaros metas',
   f:'1998 m. pripažinta geriausia metų daina – vienas pirmųjų grupės hitų.'},
  {id:'musudienos', t:'Mūsų dienos kaip šventė', a:'Vytautas Kernagis', y:null, dec:'Klasika', g:'estrada', l:'lt', d:2, e:'📅🎉🥳', tr:'Our days are like a celebration',
   f:'Vieno mylimiausių Lietuvos bardų daina, dažnai skambanti per šventes.'},
  {id:'pamirskmane', t:'Pamiršk mane', a:'Hiperbolė', y:null, dec:'Klasika', g:'rokas', l:'lt', d:2, e:'🧠❌🫵', tr:'Forget me',
   f:'Roko grupės klasika, dažnai minima tarp geriausių visų laikų lietuviškų dainų.'},
  {id:'gimines', t:'Giminės', a:'Stasys Povilaitis', y:null, dec:'Klasika', g:'estrada', l:'lt', d:2, e:'👨‍👩‍👧‍👦🥂', tr:'Relatives',
   f:'Estrados legendos daina, ilgai nesitraukianti iš populiariausių dainų tekstų topų.'},

  // ---------- 2000–2014 ----------
  {id:'trysmilijonai', t:'Trys milijonai', a:'Marijonas Mikutavičius', y:2000, g:'pop', l:'lt', d:1, e:'3️⃣🇱🇹🏀', tr:'Three million',
   f:'Sukurta 2000 m. olimpiečiams, vykusiems į Sidnėjų, ir tapo Lietuvos sporto himnu.'},
  {id:'asarele', t:'Ašarėlė', a:'Pikaso', y:2001, g:'pop', l:'lt', d:2, e:'💧😢', tr:'A little tear', alb:'Cukrus',
   f:'Iš 2001 m. albumo „Cukrus“; „Radiocentro“ apdovanojimuose pripažinta geriausia metų daina.'},
  {id:'nebijok', t:'Nebijok', a:'Jurga', y:2005, g:'pop', l:'lt', d:1, e:'🙅‍♀️😨', tr:"Don't be afraid",
   f:'Debiutinis atlikėjos hitas, išrinktas populiariausia 2005-ųjų lietuviška daina.'},
  {id:'pasaka2broliai', t:'Pasaka apie 2 brolius', a:'G&G Sindikatas', y:null, dec:'2000-ieji', g:'hiphopas', l:'lt', d:2, e:'📖👬', tr:'A tale of two brothers',
   f:'Hiphopo grupės kūrinys, „Bravo“ apdovanojimuose išrinktas metų daina.'},
  {id:'yrakaipyra', t:'Yra kaip yra', a:'Mia', y:2007, ya:true, g:'pop', l:'lt', d:2, e:'🤷‍♀️✅', tr:'It is what it is',
   f:'„Radiocentro“ apdovanojimuose 2007 m. išrinkta metų daina.'},
  {id:'dvylika', t:'Dvylika savaičių sniego', a:'Marijonas Mikutavičius', y:2007, ya:true, g:'pop', l:'lt', d:2, e:'1️⃣2️⃣📅❄️', tr:'Twelve weeks of snow',
   f:'„Radiocentro“ apdovanojimuose 2008 m. išrinkta metų daina.'},
  {id:'sugalvokinora', t:'Sugalvoki norą', a:'Leon Somov & Jazzu', y:2013, g:'elektronika', l:'lt', d:1, e:'🌠🙏', tr:'Make a wish', alb:'Lees and Seas',
   f:'Iš 2013 m. albumo „Lees and Seas“ – elektroninio pop dueto klasika.'},

  // ---------- 2015–2026 ----------
  {id:'podangum', t:'Po dangum', a:'Monika Linkytė', y:2015, g:'pop', l:'lt', d:1, e:'⬇️🌌☁️', tr:'Under the sky',
   f:'2019 m. buvo žiūrimiausia lietuviška daina „YouTube“ – daugiau nei 21 mln. peržiūrų.'},
  {id:'dviese', t:'Dviese', a:'Vaidas Baumila ir Moniqué', y:2016, g:'pop', l:'lt', d:1, e:'👫❤️', tr:'The two of us',
   f:'Didžiausias 2016-ųjų hitas Lietuvoje, „YouTube“ surinkęs daugiau nei 18 mln. peržiūrų.'},
  {id:'superstar', t:'Superstar', a:'Beatrich', y:null, dec:'2010-ieji', g:'pop', l:'en', d:2, e:'⭐🦸‍♀️', tr:'Superžvaigždė',
   f:'Atlikėjos hitas, M.A.M.A. apdovanojimuose pelnęs „Metų dainos“ titulą.'},
  {id:'ezerodugne', t:'Ežero dugne', a:'Vidas Bareikis ir 8 kambarys', y:2019, ya:true, g:'rokas', l:'lt', d:2, e:'🏞️⬇️🐟', tr:'At the bottom of the lake', mama:2019,
   f:'M.A.M.A. 2019 apdovanojimuose išrinkta metų daina.'},
  {id:'dumblas', t:'Dumblas', a:'Jazzu', y:2019, ya:true, g:'pop', l:'lt', d:2, e:'🟤💧🪵', tr:'Mud',
   f:'Nominuota M.A.M.A. 2019 „Metų dainos“ kategorijoje.'},
  {id:'rugpjutis', t:'Rugpjūtis', a:'Justinas Jarutis ir Jessica Shy', y:2021, g:'pop', l:'lt', d:1, e:'📅8️⃣☀️', tr:'August',
   f:'2021 m. duetas, pakilęs į Lietuvos singlų topo viršūnę.'},
  {id:'tupalauk', t:'Tu palauk', a:'Justinas Jarutis ir Jessica Shy', y:2021, g:'pop', l:'lt', d:2, e:'🫵✋⏳', tr:'You wait',
   f:'Vienas iš trijų sėkmingų šio dueto kūrinių, išleistų 2021 m.'},
  {id:'tyliai', t:'Tyliai pakuždėk', a:'Jessica Shy ir Nombeko Auguste', y:2022, g:'pop', l:'lt', d:1, e:'🤫👂💬', tr:'Whisper softly',
   f:'2022 m. klausomiausia lietuviška daina srautinėse platformose ir „YouTube“.'},
  {id:'apkabink', t:'Apkabink', a:'Jessica Shy', y:2023, g:'pop', l:'lt', d:1, e:'🤗❤️', tr:'Hug me', alb:'Pasaka', mama:2023,
   f:'Iš albumo „Pasaka“; M.A.M.A. 2023 apdovanojimuose išrinkta metų daina.'},
  {id:'geguzis', t:'Gegužis', a:'Rokas Yan, Monika Liu ir Vaidas Baumila', y:2024, g:'pop', l:'lt', d:1, e:'📅5️⃣🌸', tr:'May', mama:2024,
   f:'2024-ųjų vasaros hitas, pelnęs M.A.M.A. „Metų dainos“ apdovanojimą.'},
  {id:'tumanelaikyk', t:'Tu mane laikyk!', a:'Šeškės', y:2025, g:'pop', l:'lt', d:2, e:'🫵🤲🫂', tr:'Hold me!',
   f:'Merginų grupės daina, kurios vaizdo klipas 2025 m. pavasarį nufilmuotas per koncertus didžiosiose Lietuvos arenose.'}
];

/* Rankomis sudaryti viktorinos klausimai: q – klausimas, a – teisingas atsakymas, o – klaidingi, f – paaiškinimas */
HK.TRIVIA = [
  {q:'Kuriai progai 2000 m. buvo sukurta daina „Trys milijonai“?', a:'Olimpiečių kelionei į Sidnėjų', o:['Eurobasket čempionatui','Dainų šventei','Lietuvos tūkstantmečiui'], f:'Dainą M. Mikutavičius sukūrė Sidnėjaus olimpinėms žaidynėms – vėliau ji tapo sporto himnu.'},
  {q:'Kuri daina 1989 m. skambėjo Baltijos kelyje?', a:'Bunda jau Baltija', o:['Laužo šviesa','Trys milijonai','Geltoni krantai'], f:'„Bunda jau Baltija“ dainuojama trimis Baltijos šalių kalbomis.'},
  {q:'Kokia kalba Eurovizijoje 1999 m. atlikta daina „Strazdas“?', a:'Žemaičių', o:['Latvių','Lietuvių','Anglų'], f:'Aistė Smilgevičiūtė „Strazdą“ Jeruzalėje dainavo žemaitiškai.'},
  {q:'Kiek taškų Lietuva gavo savo pirmojoje Eurovizijoje 1994 m.?', a:'0', o:['12','36','57'], f:'„Lopšinė mylimai“ liko paskutinė – be taškų.'},
  {q:'Koks geriausias Lietuvos rezultatas Eurovizijos finale?', a:'6 vieta', o:['3 vieta','8 vieta','10 vieta'], f:'LT United su „We Are the Winners“ 2006 m. Atėnuose užėmė 6 vietą.'},
  {q:'Kas atstovavo Lietuvai Eurovizijoje ir 2012, ir 2016 metais?', a:'Donny Montell', o:['Vaidas Baumila','Jurij Veklenko','Andrius Pojavis'], f:'2012 m. – „Love Is Blind“, 2016 m. – „I\u2019ve Been Waiting for This Night“.'},
  {q:'Kokios spalvos kostiumais išgarsėjo „The Roop“ Eurovizijoje 2021 m.?', a:'Geltonos', o:['Raudonos','Žalios','Sidabrinės'], f:'Geltona „Discoteque“ banga nuvilnijo per visą Europą.'},
  {q:'Kaip vadinasi lietuviška Eurovizijos dainos „This Time“ versija?', a:'Dabar', o:['Šį kartą','Dar kartą','Dviese'], f:'Monikos Linkytės ir Vaido Baumilos „Dabar“ radijuose skambėjo dažniau nei angliška versija.'},
  {q:'Kurių metų Eurovizija buvo atšaukta, todėl „On Fire“ scenoje taip ir neskambėjo?', a:'2020 m.', o:['2019 m.','2021 m.','2018 m.'], f:'Dėl pandemijos 2020 m. konkursas neįvyko – „The Roop“ grįžo 2021 m.'},
  {q:'Kurio Foje albumo daina yra „Laužo šviesa“?', a:'Geltoni krantai', o:['Kitoks pasaulis','Lees and Seas','Pasaka'], f:'Albumas „Geltoni krantai“ išleistas 1989 m.'},
  {q:'Kuriame albume yra Jessicos Shy daina „Apkabink“?', a:'Pasaka', o:['Cukrus','Išvien','Lees and Seas'], f:'„Apkabink“ išleista 2023 m. ir pelnė M.A.M.A. „Metų dainą“.'},
  {q:'Kuriame mieste 2021 m. vyko Eurovizija, kurioje „The Roop“ užėmė 8 vietą?', a:'Roterdame', o:['Turine','Liverpulyje','Malmėje'], f:'Roterdamas konkursą surengė 2021 m., po atšaukto 2020-ųjų.'},
  {q:'Kokia kalba atlikta 2025 m. Eurovizijos daina „Tavo akys“?', a:'Lietuvių', o:['Anglų','Ispanų','Žemaičių'], f:'„Katarsis“ Bazelyje dainavo lietuviškai ir užėmė 16 vietą.'},
  {q:'Kuri daina 2019 m. buvo žiūrimiausia lietuviška daina „YouTube“?', a:'Po dangum', o:['Dviese','Discoteque','Trys milijonai'], f:'Monikos Linkytės „Po dangum“ tuomet buvo surinkusi daugiau nei 21 mln. peržiūrų.'},
  {q:'Kas išleido albumą „Lees and Seas“ (2013)?', a:'Leon Somov & Jazzu', o:['Justinas Jarutis ir Jessica Shy','Monika Linkytė ir Vaidas Baumila','Linas ir Simona'], f:'Albume yra ir daina „Sugalvoki norą“.'},
  {q:'Kuri grupė Lietuvai atstovavo Eurovizijoje 2025 m.?', a:'Katarsis', o:['The Roop','InCulto','Fusedmarc'], f:'„Katarsis“ su daina „Tavo akys“ užėmė 16 vietą.'},
  {q:'Kuri daina 2021 m. tapo pirmuoju Jessicos Shy Nr. 1 hitu Lietuvos singlų tope?', a:'Rugpjūtis', o:['Apkabink','Tyliai pakuždėk','Gegužis'], f:'„Rugpjūtis“ – duetas su Justinu Jaručiu.'},
  {q:'Kokia kalba parašytas Lion Ceccah dainos „Sólo quiero más“ pavadinimas?', a:'Ispanų', o:['Italų','Portugalų','Prancūzų'], f:'Pavadinimas reiškia „Tik noriu daugiau“.'},
  {q:'Kuri daina tapo klausomiausia Lietuvos eurovizine daina „Spotify“, aplenkusi „Discoteque“?', a:'Luktelk', o:['Tavo akys','Sentimentai','Stay'], f:'Silvester Belt „Luktelk“ – 2024 m. Malmės Eurovizijos daina.'},
  {q:'Kurioje šalyje vyko Eurovizija 2006 m., kai LT United užėmė 6 vietą?', a:'Graikijoje', o:['Suomijoje','Ukrainoje','Turkijoje'], f:'Konkursas vyko Atėnuose.'},
  {q:'Kuri daina laimėjo M.A.M.A. 2019 „Metų dainos“ apdovanojimą?', a:'Ežero dugne', o:['Dumblas','Discoteque','Po dangum'], f:'Laimėjo Vidas Bareikis ir „8 kambarys“.'},
  {q:'Kuri Lietuvos daina Eurovizijoje 1999 m. užėmė 20 vietą?', a:'Strazdas', o:['Lopšinė mylimai','You Got Style','Happy You'], f:'Aistės „Strazdas“ – tuo metu geriausias Lietuvos rezultatas.'}
];
