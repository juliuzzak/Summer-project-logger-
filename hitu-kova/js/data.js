/* Hitų kova – dainų duomenų bazė.
 * Kiekviena daina:
 *   id   – unikalus raktas (nekeisti: pagal jį saugomi rezultatai)
 *   t    – pavadinimas, a – atlikėjas
 *   y    – metai (null, jei nežinomi), ya – true, jei metai apytiksliai
 *   dec  – dešimtmečio etiketė, kai tikslių metų nėra
 *   g    – žanras (raktas iš GENRES), l – kalba (raktas iš LANGS)
 *   d    – kiek daina žinoma (1–3); naudojama tik dienos dainai parinkti
 *   p    – (nebūtina) papildomų paketų raktai, pvz. p:['kaledos'] – žr. HK.PACKS
 *   e    – emodži rebusas
 *   f    – pagrindinis faktas, fx – papildomi faktai (be pavadinimo ir atlikėjo vardo – rodomi kaip užuominos
 *          ir klausimuose „Apie kurią dainą šis faktas?“). Dainos be faktų naudojamos tik ten, kur faktų nereikia.
 *   ev   – Eurovizija: [metai, vieta | 'SF' – nepateko į finalą | 'X' – konkursas atšauktas]
 *   mama – M.A.M.A. „Metų dainos“ metai, alb – albumas
 *   yt   – „YouTube“ vaizdo įrašų ID: pirmas pagrindinis, kiti – atsarginiai, jei pirmo negalima įterpti
 *   ys   – (nebūtina) nuo kurios sekundės groti klipą spėjimo žaidimuose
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

/* Dainų paketai: nustatymuose galima pasirinkti vieną ar kelis (nieko nepasirinkus – visos dainos).
 * Naujas paketas (pvz. kalėdinės dainos): dainoms pridėk p:['kaledos'], o čia –
 *   {k:'kaledos', name:'Kalėdinės', note:'…', solo:true, test:HK.tagged('kaledos')}
 * solo:true – tokio paketo dainos į „Visas dainas“ nepatenka, skamba tik pasirinkus paketą. */
HK.tagged = function (k) { return function (s) { return (s.p || []).indexOf(k) >= 0; }; };
HK.PACKS = [
  {k:'ev', name:'Eurovizija', note:'Lietuvos dainos Eurovizijoje', test:function (s) { return !!s.ev; }},
  {k:'hits', name:'Lietuviški hitai', note:'dainos ne iš Eurovizijos', test:function (s) { return !s.ev; }},
  {k:'old', name:'Iki 2000', note:'klasika ir 10-asis dešimtmetis', test:function (s) { return HK.era(s) < 2000; }},
  {k:'new', name:'Po 2000', note:'2000–2026 m. dainos', test:function (s) { return HK.era(s) >= 2000; }}
];

HK.SONGS = [
  // ---------- Eurovizija ----------
  {id:'lopsine', yt:['FSzgNFbwTNQ','zsydlaMAKDg'], t:'Lopšinė mylimai', a:'Ovidijus Vyšniauskas', y:1994, g:'estrada', l:'lt', d:3, e:'💤🎶💕', ev:[1994,25],
   fx:['Žodžius parašė Gintaras Zdebskis, o muziką – pats atlikėjas.', 'Po šio pasirodymo Lietuva į Euroviziją grįžo tik 1999 metais.'],
   f:'Lietuvos debiutas Eurovizijoje Dubline: daina negavo nė vieno taško ir liko paskutinė.'},
  {id:'strazdas', yt:['fXG823PYeDM','OfkY4hjscjw'], t:'Strazdas', a:'Aistė', y:1999, g:'folk', l:'zem', d:3, e:'🐦🎶🌳', ev:[1999,20],
   fx:['Žodžius parašė poetas Sigitas Geda.', 'Gavo 13 taškų – šiandien daugelis ją vadina aplenkusia savo laiką.'],
   f:'Eurovizijoje Jeruzalėje atlikta žemaitiškai ir užėmė 20 vietą.'},
  {id:'yougotstyle', yt:['7vFTcsQZr9w','FHdyyXuDLNI'], t:'You Got Style', a:'Skamp', y:2001, g:'pop', l:'en', d:2, e:'😎✨🕺', ev:[2001,13],
   fx:['Surinko 35 taškus; daugiausia – 10 – skyrė Rusija.', 'Nacionalinėje atrankoje tarp 15 dainų gavo 61,5 % balsų.'],
   f:'Kopenhagos Eurovizijoje užėmė 13 vietą – tuo metu geriausias Lietuvos rezultatas.'},
  {id:'happyyou', yt:['bz1FJq8yaJk','WOmuDaJ_FCc'], t:'Happy You', a:'Aivaras', y:2002, g:'pop', l:'en', d:3, e:'😊🫵', ev:[2002,23],
   fx:['Į Taliną išvyko todėl, kad atrankos nugalėtojai „B\'Avarija“ buvo diskvalifikuoti.', 'Dainą parašė pats atlikėjas; 12 taškų jai skyrė vos trys šalys.'],
   f:'Eurovizijoje Taline užėmė 23 vietą.'},
  {id:'whatshappened', yt:['1VaShQy0sIQ','PMeaU5_s4Cs'], t:"What's Happened to Your Love?", a:'Linas ir Simona', y:2004, g:'pop', l:'en', d:3, e:'❓💔', ev:[2004,'SF'],
   fx:['2004 m. pirmą kartą surengtame pusfinalyje duetas užėmė 16 vietą su 26 taškais.', 'Nacionalinėje atrankoje trijų dainų lygiąsias išsprendė komisija.'],
   f:'Duetas nepateko į Stambulo Eurovizijos finalą.'},
  {id:'littlebylittle', yt:['xjuDAgKN0ks','Z186khVC_u8'], t:'Little by Little', a:'Laura & The Lovers', y:2005, g:'pop', l:'en', d:3, e:'🤏🤏🤏', ev:[2005,'SF'],
   fx:['Muziką sukūrė švedas Bobby Ljunggren.', 'Pusfinalyje pasirodė antra ir surinko 17 taškų.'],
   f:'Kijevo Eurovizijos pusfinalyje liko paskutinė.'},
  {id:'winners', yt:['8ybwJNqmU7w','WdSIraV4Y38'], t:'We Are the Winners', a:'LT United', y:2006, g:'pop', l:'en', d:1, e:'🏆🙌🎉', ev:[2006,6],
   fx:['Grupę sudarė žinomi atlikėjai: Andrius Mamontovas, Marijonas Mikutavičius, Viktoras Diawara ir kiti.', 'Sukėlė ginčų, nes pergalę paskelbė dar prieš konkursą; surinko 162 taškus.'],
   f:'Atėnuose užėmė 6 vietą – iki šiol geriausias Lietuvos rezultatas Eurovizijoje.'},
  {id:'loveorleave', yt:['lVRnngLVSFk','Rebt7qd-HcI'], t:'Love or Leave', a:'4Fun', y:2007, g:'rokas', l:'en', d:3, e:'❤️❓🚪', ev:[2007,21],
   fx:['Surinko 28 taškus – daugiausia iš Airijos (12) ir Latvijos (10).', 'Dainą parašė grupės lyderė Julija Ritčik.'],
   f:'Helsinkio Eurovizijos finale užėmė 21 vietą.'},
  {id:'nomads', yt:['6X6JLkDBZFw','w8cVcGIxMJ8'], t:'Nomads in the Night', a:'Jeronimas Milius', y:2008, g:'pop', l:'en', d:3, e:'🐫🌙✨', ev:[2008,'SF'],
   fx:['Muziką sukūrė Vytautas Diškevičius, o žodžius – pats atlikėjas.', 'Antrajame pusfinalyje surinko 30 taškų ir liko 16-as.'],
   f:'Belgrado Eurovizijoje nepateko į finalą.'},
  {id:'love09', yt:['gmdQSZXnOeg','OJiJMhu1RlM'], t:'Love', a:'Sasha Son', y:2009, g:'pop', l:'en', d:3, e:'❤️', ev:[2009,23],
   fx:['Atlikėjas atidarė finalą – pasirodė pirmas.', 'Atrankoje skambėjo lietuviška versija „Pasiklydęs žmogus“, o Eurovizijoje paskutinės eilutės – rusiškai.'],
   f:'Maskvos Eurovizijos finale užėmė 23 vietą.'},
  {id:'eefunk', yt:['-9YeESZxxjw','sya8OPQEdxw'], t:'Eastern European Funk', a:'InCulto', y:2010, g:'funk', l:'en', d:2, e:'🌍➡️🕺🎷', ev:[2010,'SF'],
   fx:['Prieš konkursą EBU tikrino, ar daina nėra politinė.', 'Scenoje muzikantai vaidino grojantys instrumentais, kurių rankose nebuvo.'],
   f:'Linksma, ironiška daina apie Rytų Europą; Oslo Eurovizijoje nepateko į finalą.'},
  {id:'cestmavie', yt:['BWsuBnfYQBw','D4Tvc9S_1BU'], t:"C'est ma vie", a:'Evelina Sašenko', y:2011, g:'estrada', l:'fr', d:2, e:'👩‍🎤🌹🇫🇷', ev:[2011,19],
   fx:['Antrąjį posmą atlikėja rodė ir gestų kalba.', 'Muziką sukūrė pianistas Paulius Zdanavičius – jis scenoje ir akompanavo.'],
   f:'Diuseldorfo Eurovizijos finale užėmė 19 vietą; pavadinimas – prancūziškas.'},
  {id:'loveisblind', yt:['RTLBOKHJrjw','l5vldrkKqwI'], t:'Love Is Blind', a:'Donny Montell', y:2012, g:'pop', l:'en', d:2, e:'❤️🙈', ev:[2012,14],
   fx:['Pusfinalyje užėmė 3 vietą su 104 taškais.', 'Finale pasirodė paskutinis, 26-as, ir surinko 70 taškų.'],
   f:'Baku Eurovizijoje pasirodymą atlikėjas pradėjo užrištomis akimis; užėmė 14 vietą.'},
  {id:'something', yt:['MCZ6RRwKcIE','EVzarlAIXKE'], t:'Something', a:'Andrius Pojavis', y:2013, g:'pop', l:'en', d:3, e:'❓✨', ev:[2013,22],
   fx:['Dainą vienas parašė ir prodiusavo pats atlikėjas.', 'Pusfinalyje užėmė 9 vietą, o finale gavo 17 taškų.'],
   f:'Malmės Eurovizijos finale užėmė 22 vietą.'},
  {id:'attention', yt:['eHM5nHStrmo','qOGEtw7tmik'], t:'Attention', a:'Vilija Matačiūnaitė', y:2014, g:'pop', l:'en', d:3, e:'⚠️👀', ev:[2014,'SF'],
   fx:['Pusfinalyje liko 11-a – vos viena vieta nuo finalo.', 'Atlikėja dainos žodžius parašė gyvendama Londone.'],
   f:'Kopenhagos Eurovizijoje nepateko į finalą.'},
  {id:'thistime', yt:['oD0XTvKcUk4','r13a2VUTajU'], t:'This Time', a:'Monika Linkytė ir Vaidas Baumila', y:2015, g:'pop', l:'en', d:2, e:'⏰👫', ev:[2015,18],
   fx:['Dainą parašė Vytautas Bikus ir Monika Liubinaitė, vėliau žinoma kaip Monika Liu.', 'Scenoje duetas pasibučiavo – tai vienas įsimintiniausių Lietuvos eurovizinių momentų.'],
   f:'Vienos Eurovizijos finale užėmė 18 vietą; radijuose dar dažniau skambėjo lietuviška versija „Dabar“.'},
  {id:'waiting', yt:['qySBov0EB9A','gOcpPPaCCtU'], t:"I've Been Waiting for This Night", a:'Donny Montell', y:2016, g:'pop', l:'en', d:2, e:'⏳🌃🕺', ev:[2016,9],
   fx:['Pasirodyme atlikėjas atliko šuolį nuo batuto.', 'Dainą parašė Jonas Thander ir Beatrice Robertsson.'],
   f:'Stokholmo Eurovizijoje užėmė 9 vietą; atlikėjui tai buvo jau antras kartas konkurse.'},
  {id:'rainrev', yt:['-7WpnSMEPjc','xQTlg4z1hKQ'], t:'Rain of Revolution', a:'Fusedmarc', y:2017, g:'elektronika', l:'en', d:3, e:'🌧️✊', ev:[2017,'SF'],
   fx:['Dainą parašė Viktorija Ivanovskaja, Denis Zujev ir Michail Levin.', 'Nacionalinę atranką laimėjo ir komisijos, ir žiūrovų balsais.'],
   f:'Kijevo Eurovizijoje elektroninis duetas nepateko į finalą.'},
  {id:'whenwereold', yt:['Ruf5LA39D60','BO-5JYl3ntM'], t:"When We're Old", a:'Ieva Zasimauskaitė', y:2018, g:'pop', l:'en', d:2, e:'👵👴💞', ev:[2018,12],
   fx:['Finale surinko 181 tašką, pusfinalyje – 119.'],
   f:'Lisabonos Eurovizijoje užėmė 12 vietą – švelni baladė apie meilę iki senatvės.'},
  {id:'lions', yt:['5Nb3HMzsfZY','RFOKvqXfP4o'], t:'Run with the Lions', a:'Jurij Veklenko', y:2019, g:'pop', l:'en', d:3, e:'🏃🦁🦁', ev:[2019,'SF'],
   fx:['Iki finalo pritrūko vos vieno taško.', 'Dainą parašė Ashley Hicklin, Eric Lumiere ir Pele Loriano.'],
   f:'Tel Avivo Eurovizijoje nepateko į finalą.'},
  {id:'onfire', yt:['YFzcmH1kDj8','FxPm-Wz8qpY'], t:'On Fire', a:'The Roop', y:2020, g:'pop', l:'en', d:1, e:'🔥🔥🔥', ev:[2020,'X'], mama:2020,
   fx:['Atšaukus konkursą, laimėjo Vokietijos televizijos pakaitinį šou „Eurovision 2020 – das deutsche Finale“.'],
   f:'Turėjo skambėti Eurovizijoje Roterdame, bet konkursas atšauktas dėl pandemijos; M.A.M.A. 2020 metų daina.'},
  {id:'discoteque', yt:['CWqrdzNoBKA','0rsUJWSwb0c'], t:'Discoteque', a:'The Roop', y:2021, g:'pop', l:'en', d:1, e:'🪩💃🕺', ev:[2021,8], mama:2021,
   fx:['Finale surinko 220 taškų.', 'Grupė ją išleido 2021 m. sausį – dar prieš nacionalinę atranką.'],
   f:'Roterdame užėmė 8 vietą; išgarsėjo geltonais kostiumais ir šokio judesiais.'},
  {id:'sentimentai', yt:['acya6UcJP1k','dimG3KsQfFI'], t:'Sentimentai', a:'Monika Liu', y:2022, g:'pop', l:'lt', d:1, e:'🥲💭🎙️', ev:[2022,14], mama:2022,
   fx:['Lietuvių kalba Eurovizijoje vėl nuskambėjo po 23 metų pertraukos.', 'Finale surinko 128 taškus; dainą parašė pati atlikėja.'],
   f:'Turino Eurovizijoje atlikta lietuviškai ir užėmė 14 vietą; M.A.M.A. 2022 metų daina.'},
  {id:'stay', yt:['QsgouAEd34U','g6dUTkgN8K0'], t:'Stay', a:'Monika Linkytė', y:2023, g:'pop', l:'en', d:2, e:'🙏🚪❤️', ev:[2023,11],
   fx:['Dar vadinama „Čiūto tūto“.', 'Pusfinalyje užėmė 4 vietą su 110 taškų, finale surinko 127.', 'Dainą kartu su atlikėja parašė Krists Indrišonoks.'],
   f:'Liverpulio Eurovizijos finale užėmė 11 vietą; atlikėjai tai buvo antras kartas konkurse.'},
  {id:'luktelk', yt:['0_xltSGpAes','N8YuQzJLR_k'], t:'Luktelk', a:'Silvester Belt', y:2024, g:'pop', l:'lt', d:1, e:'✋⏳', ev:[2024,14],
   fx:['Finale surinko 90 taškų, pirmajame pusfinalyje – 119.'],
   f:'Malmės Eurovizijoje užėmė 14 vietą ir tapo klausomiausia Lietuvos eurovizine daina „Spotify“.'},
  {id:'tavoakys', yt:['R2f2aZ6Fy58','rD6eaAh9SLI'], t:'Tavo akys', a:'Katarsis', y:2025, g:'rokas', l:'lt', d:1, e:'👀🫵', ev:[2025,16],
   fx:['Dainą parašė grupės narys Lukas Radzevičius.', 'Grupė sako norinti, kad dainos prasmę kiekvienas klausytojas atrastų pats.'],
   f:'Bazelio Eurovizijoje užėmė 16 vietą – sunkus rokas lietuvių kalba.'},
  {id:'soloquiero', yt:['7vfjX-KkcKs','RYmEt4mm_oU'], t:'Sólo quiero más', a:'Lion Ceccah', y:2026, g:'pop', l:'es', d:2, e:'🦁➕➕', ev:[2026,22],
   fx:['Finale gavo 22 taškus: 12 – iš žiūrovų, 10 – iš komisijų (8 – Suomijos, 2 – Italijos).', 'Tais metais Euroviziją pirmą kartą laimėjo Bulgarija.'],
   f:'Vienos Eurovizijos finale užėmė 22 vietą; pavadinimas – ispanų kalba.'},

  // ---------- Klasika ir 1989–1999 ----------
  {id:'lauzosviesa', yt:['40Pdt-DUXwc','eALbKzvo2XM'], t:'Laužo šviesa', a:'Foje', y:1986, g:'rokas', l:'lt', d:1, e:'🔥🏕️✨',
   f:'Daina iš 1986 m. muzikinio filmo „Kažkas atsitiko“ – ji nufilmuota Vilniaus Kalnų parke.'},
  {id:'geltonikrantai', yt:['ufdP9TdrYng','ZaznfV6YQ1c'], t:'Geltoni krantai', a:'Foje', y:1989, g:'rokas', l:'lt', d:2, e:'💛🏞️🌊', alb:'Geltoni krantai',
   f:'Titulinė 1989 m. albumo daina.'},
  {id:'vaikystesstogas', yt:['8_sMOrrJzGE'], t:'Vaikystės stogas', a:'Foje', y:1989, g:'rokas', l:'lt', d:2, e:'👶🏠⬆️', alb:'Geltoni krantai',
   f:'Nostalgiška daina iš 1989 m. albumo „Geltoni krantai“.'},
  {id:'bundabaltija', yt:['Ftkm7h7wX4s','QqRdvHowzFo'], t:'Bunda jau Baltija', a:'Ž. Bubelis, V. Zemgals, T. Pihlap', y:1989, g:'estrada', l:'multi', d:1, e:'🌅🌊🤝',
   fx:['Muziką sukūrė latvių kompozitorius Boriss Rezņiks – 2019 m. jis išrinktas „Metų rygiečiu“.', 'Visomis trimis kalbomis posmai beveik vienodi – tik pritaikyti rimui.'],
   f:'1989 m. Baltijos kelio daina, dainuojama lietuviškai, latviškai ir estiškai.'},
  {id:'pasiimkmane', yt:['BUiHsZzOoMw','SpA8keeiaT0'], t:'Pasiimk mane', a:'Foje', y:1993, ya:true, g:'rokas', l:'lt', d:2, e:'🤲🙋‍♂️',
   f:'1993 m. pakilo į Lietuvos dainų topų viršūnę.'},
  {id:'meilesnebus', yt:['PofSYasg9gI','Nd04Vo7Uz_I'], t:'Meilės nebus per daug', a:'Foje', y:1995, ya:true, g:'rokas', l:'lt', d:1, e:'❤️♾️',
   f:'Viena labiausiai atpažįstamų 10-ojo dešimtmečio roko grupės dainų.'},
  {id:'summertime', yt:['v9AReuLXhPU','2IPnXZwI1vA'], t:'Summertime', a:'Skamp', y:1998, ya:true, g:'pop', l:'en', d:2, e:'☀️⏰🏖️',
   fx:['Su šia daina grupė prasimušė 1998 m. ir pelnė „Bravo“ geriausio debiuto apdovanojimą.'],
   f:'1998 m. pripažinta geriausia metų daina – vienas pirmųjų grupės hitų.'},
  {id:'musudienos', yt:['VXG9Xu-vgfw','idZJuUap1YM'], t:'Mūsų dienos kaip šventė', a:'Vytautas Kernagis', y:null, dec:'Klasika', g:'estrada', l:'lt', d:2, e:'📅🎉🥳',
   fx:['Atlikėjas laikomas lietuviškos dainuojamosios poezijos pradininku.', 'Tokiu pat pavadinimu LRT rodė laidų ciklą apie senas populiarias dainas.'],
   f:'Vieno mylimiausių Lietuvos bardų daina, dažnai skambanti per šventes.'},
  {id:'pamirskmane', yt:['9kFMib8QbXg'], t:'Pamiršk mane', a:'Hiperbolė', y:null, dec:'Klasika', g:'rokas', l:'lt', d:2, e:'🧠❌🫵',
   fx:['Grupė susikūrė 1974 m. Vilniuje.', '2021 m. LRT laidoje „Maestro“ ją perdainavo reperis Free Finga.'],
   f:'Roko grupės klasika, dažnai minima tarp geriausių visų laikų lietuviškų dainų.'},
  {id:'gimines', yt:['nJolQBPonEg'], t:'Giminės', a:'Stasys Povilaitis', y:null, dec:'Klasika', g:'estrada', l:'lt', d:2, e:'👨‍👩‍👧‍👦🥂',
   fx:['Atlikėjas gimė 1947 m. Kaune ir vadinamas estrados maestro.'],
   f:'Estrados legendos daina, ilgai nesitraukianti iš populiariausių dainų tekstų topų.'},

  // ---------- 2000–2014 ----------
  {id:'trysmilijonai', yt:['upucEgwjiJs'], t:'Trys milijonai', a:'Marijonas Mikutavičius', y:2000, g:'pop', l:'lt', d:1, e:'3️⃣🇱🇹🏀',
   fx:['Įrašyta kartu su trimis klasikiniais dainininkais: baritonu, tenoru ir soprano.', 'Oficialaus klipo neturėjo – LRT ją rodė su Sidnėjaus olimpiečių kovų kadrais.', 'Pelnė 2000 m. „Bravo“ metų dainos apdovanojimą.'],
   f:'Sukurta 2000 m. olimpiečiams, vykusiems į Sidnėjų, ir tapo Lietuvos sporto himnu.'},
  {id:'asarele', yt:['GFQDJURWqHY','TqCEHtVsBXI'], t:'Ašarėlė', a:'Pikaso', y:2001, g:'pop', l:'lt', d:2, e:'💧😢', alb:'Cukrus',
   f:'Iš 2001 m. albumo „Cukrus“; „Radiocentro“ apdovanojimuose pripažinta geriausia metų daina.'},
  {id:'nebijok', yt:['6uTxSompYtg','1nGe9-j9e5w'], t:'Nebijok', a:'Jurga', y:2005, g:'pop', l:'lt', d:1, e:'🙅‍♀️😨',
   fx:['Pirmasis debiutinio albumo „Aukso pieva“ singlas; albumą prodiusavo Andrius Mamontovas.', '8 savaites laikėsi Lietuvos topo viršūnėje.'],
   f:'Debiutinis atlikėjos hitas, išrinktas populiariausia 2005-ųjų lietuviška daina.'},
  {id:'pasaka2broliai', yt:['CqUJgTr0QHs','K1InkN3bB4k'], t:'Pasaka apie 2 brolius', a:'G&G Sindikatas', y:null, dec:'2000-ieji', g:'hiphopas', l:'lt', d:2, e:'📖👬',
   f:'Hiphopo grupės kūrinys, „Bravo“ apdovanojimuose išrinktas metų daina.'},
  {id:'yrakaipyra', yt:['lQBmBs_QvW8','vw_Wd8zZO9g'], t:'Yra kaip yra', a:'Mia', y:2007, ya:true, g:'pop', l:'lt', d:2, e:'🤷‍♀️✅',
   f:'„Radiocentro“ apdovanojimuose 2007 m. išrinkta metų daina.'},
  {id:'dvylika', yt:['kHMpPRQPBbE'], t:'Dvylika savaičių sniego', a:'Marijonas Mikutavičius', y:2007, ya:true, g:'pop', l:'lt', d:2, e:'1️⃣2️⃣📅❄️',
   f:'„Radiocentro“ apdovanojimuose 2008 m. išrinkta metų daina.'},
  {id:'sugalvokinora', yt:['kDWpVQwnPuA'], t:'Sugalvoki norą', a:'Leon Somov & Jazzu', y:2013, g:'elektronika', l:'lt', d:1, e:'🌠🙏', alb:'Lees and Seas',
   f:'Iš 2013 m. albumo „Lees and Seas“ – elektroninio pop dueto klasika.'},

  // ---------- 2015–2026 ----------
  {id:'podangum', yt:['N2KGQv0hX7o','YJ3Buvj-WWs'], t:'Po dangum', a:'Monika Linkytė', y:2015, g:'pop', l:'lt', d:1, e:'⬇️🌌☁️',
   fx:['Dainą sukūrė ir prodiusavo duetas Leon Somov ir Jazzu.', 'Išleista 2015 m. birželį ir Lietuvoje tapo platinine.'],
   f:'2019 m. buvo žiūrimiausia lietuviška daina „YouTube“ – daugiau nei 21 mln. peržiūrų.'},
  {id:'dviese', yt:['6cTUdTfor0M','hRi25VCRLU0'], t:'Dviese', a:'Vaidas Baumila ir Moniqué', y:2016, g:'pop', l:'lt', d:1, e:'👫❤️',
   fx:['Dueto partnerė prieš pat tai buvo laimėjusi „X Faktorių“.'],
   f:'Didžiausias 2016-ųjų hitas Lietuvoje, „YouTube“ surinkęs daugiau nei 18 mln. peržiūrų.'},
  {id:'superstar', yt:['Ju0YMKNW6X0','sO3MI7YlJxs'], t:'Superstar', a:'Beatrich', y:null, dec:'2010-ieji', g:'pop', l:'en', d:2, e:'⭐🦸‍♀️',
   f:'Atlikėjos hitas, M.A.M.A. apdovanojimuose pelnęs „Metų dainos“ titulą.'},
  {id:'ezerodugne', yt:['8211cRVSSIA','xz0lfw_Fc-c'], t:'Ežero dugne', a:'Vidas Bareikis ir 8 kambarys', y:2019, ya:true, g:'rokas', l:'lt', d:2, e:'🏞️⬇️🐟', mama:2019,
   f:'M.A.M.A. 2019 apdovanojimuose išrinkta metų daina.'},
  {id:'dumblas', yt:['sMtU-7fj9wc','PvpYYqRJoC8'], t:'Dumblas', a:'Jazzu', y:2019, ya:true, g:'pop', l:'lt', d:2, e:'🟤💧🪵',
   f:'Nominuota M.A.M.A. 2019 „Metų dainos“ kategorijoje.'},
  {id:'rugpjutis', yt:['TDF8C0yUMd0','qNLr8ZueRdo'], t:'Rugpjūtis', a:'Justinas Jarutis ir Jessica Shy', y:2021, g:'pop', l:'lt', d:1, e:'📅8️⃣☀️',
   fx:['Dainą įkvėpė vasaros meilės istorija – duetas ją pristatė 2021 m. vasarą.'],
   f:'2021 m. duetas, pakilęs į Lietuvos singlų topo viršūnę.'},
  {id:'tupalauk', yt:['1y1D_3XCqe8','TJNXy9yyCmc'], t:'Tu palauk', a:'Justinas Jarutis ir Jessica Shy', y:2021, g:'pop', l:'lt', d:2, e:'🫵✋⏳',
   fx:['Išleista su klipu 2021 m. vasarį, prieš pat Valentino dieną.', 'Klipą kūrė vizualiųjų menų kūrėjas Mikas Zabulionis.'],
   f:'Vienas iš trijų sėkmingų šio dueto kūrinių, išleistų 2021 m.'},
  {id:'tyliai', yt:['mi1eAl2Dz_g'], t:'Tyliai pakuždėk', a:'Jessica Shy ir Nombeko Auguste', y:2022, g:'pop', l:'lt', d:1, e:'🤫👂💬',
   f:'2022 m. klausomiausia lietuviška daina srautinėse platformose ir „YouTube“.'},
  {id:'apkabink', yt:['83YPfm0h-qU'], t:'Apkabink', a:'Jessica Shy', y:2023, g:'pop', l:'lt', d:1, e:'🤗❤️', alb:'Pasaka', mama:2023,
   fx:['Tą vakarą M.A.M.A. atlikėja laimėjo ir metų albumo, ir metų atlikėjos apdovanojimus.', 'Albumas, kuriame ji yra, debiutavo Lietuvos albumų topo viršūnėje.'],
   f:'Iš albumo „Pasaka“; M.A.M.A. 2023 apdovanojimuose išrinkta metų daina.'},
  {id:'geguzis', yt:['unitgDxp9ts'], t:'Gegužis', a:'Rokas Yan, Monika Liu ir Vaidas Baumila', y:2024, g:'pop', l:'lt', d:1, e:'📅5️⃣🌸', mama:2024,
   f:'2024-ųjų vasaros hitas, pelnęs M.A.M.A. „Metų dainos“ apdovanojimą.'},
  {id:'tumanelaikyk', yt:['lZc2DB8Y9bA','kFrWb1pyH3M'], t:'Tu mane laikyk!', a:'Šeškės', y:2025, g:'pop', l:'lt', d:2, e:'🫵🤲🫂',
   fx:['Muziką ir žodžius sukūrė Paulius Vaicekauskas.', 'Pirmą kartą nuskambėjo kaip staigmena grupės koncerte arenoje.'],
   f:'Merginų grupės daina, kurios vaizdo klipas 2025 m. pavasarį nufilmuotas per koncertus didžiosiose Lietuvos arenose.'}
];

/* Bendri atlikėjo faktai – tinka visoms jo dainoms (rodomi kaip papildomos užuominos) */
HK.AFX = {
  'Foje': ['Grupę 1983 m. Vilniuje įkūrė dešimtokai; iš pradžių ji vadinosi „Sunki muzika“.', 'Atsisveikinimo koncertą 1997 m. Vingio parke stebėjo apie 60 000 žmonių.'],
  'Skamp': ['Grupės dainininkė – airė Erica Jennings.', 'Grupė susibūrė 1998 m. Vilniuje.'],
  'Pikaso': ['Grupė išgarsėjo 2000 m. pirmuoju hitu „Saulė“, o debiutinio albumo parduota daugiau nei 20 000 kopijų.'],
  'Marijonas Mikutavičius': ['Atlikėjas parašė ir 2011 m. Europos krepšinio čempionato dainą „Celebrate Basketball“.'],
  'Justinas Jarutis ir Jessica Shy': ['Duetas koncertavo Šv. Kotrynos bažnyčioje – bilietai išparduoti per dieną.'],
  'Šeškės': ['Grupė anksčiau vadinosi „69 Danguje“.']
};

/* Rankomis sudaryti viktorinos klausimai: q – klausimas, a – teisingas atsakymas, o – klaidingi, f – paaiškinimas, id – su kuria daina susijęs (pagal jį klausimas atrenkamas į paketą) */
HK.TRIVIA = [
  {q:'Kuriai progai 2000 m. buvo sukurta daina „Trys milijonai“?', a:'Olimpiečių kelionei į Sidnėjų', o:['Eurobasket čempionatui','Dainų šventei','Lietuvos tūkstantmečiui'], f:'Dainą M. Mikutavičius sukūrė Sidnėjaus olimpinėms žaidynėms – vėliau ji tapo sporto himnu.', id:'trysmilijonai'},
  {q:'Kuri daina 1989 m. skambėjo Baltijos kelyje?', a:'Bunda jau Baltija', o:['Laužo šviesa','Trys milijonai','Geltoni krantai'], f:'„Bunda jau Baltija“ dainuojama trimis Baltijos šalių kalbomis.', id:'bundabaltija'},
  {q:'Kokia kalba Eurovizijoje 1999 m. atlikta daina „Strazdas“?', a:'Žemaičių', o:['Latvių','Lietuvių','Anglų'], f:'Aistė Smilgevičiūtė „Strazdą“ Jeruzalėje dainavo žemaitiškai.', id:'strazdas'},
  {q:'Kiek taškų Lietuva gavo savo pirmojoje Eurovizijoje 1994 m.?', a:'0', o:['12','36','57'], f:'„Lopšinė mylimai“ liko paskutinė – be taškų.', id:'lopsine'},
  {q:'Koks geriausias Lietuvos rezultatas Eurovizijos finale?', a:'6 vieta', o:['3 vieta','8 vieta','10 vieta'], f:'LT United su „We Are the Winners“ 2006 m. Atėnuose užėmė 6 vietą.', id:'winners'},
  {q:'Kas atstovavo Lietuvai Eurovizijoje ir 2012, ir 2016 metais?', a:'Donny Montell', o:['Vaidas Baumila','Jurij Veklenko','Andrius Pojavis'], f:'2012 m. – „Love Is Blind“, 2016 m. – „I\u2019ve Been Waiting for This Night“.', id:'loveisblind'},
  {q:'Kokios spalvos kostiumais išgarsėjo „The Roop“ Eurovizijoje 2021 m.?', a:'Geltonos', o:['Raudonos','Žalios','Sidabrinės'], f:'Geltona „Discoteque“ banga nuvilnijo per visą Europą.', id:'discoteque'},
  {q:'Kaip vadinasi lietuviška Eurovizijos dainos „This Time“ versija?', a:'Dabar', o:['Šį kartą','Dar kartą','Dviese'], f:'Monikos Linkytės ir Vaido Baumilos „Dabar“ radijuose skambėjo dažniau nei angliška versija.', id:'thistime'},
  {q:'Kurių metų Eurovizija buvo atšaukta, todėl „On Fire“ scenoje taip ir neskambėjo?', a:'2020 m.', o:['2019 m.','2021 m.','2018 m.'], f:'Dėl pandemijos 2020 m. konkursas neįvyko – „The Roop“ grįžo 2021 m.', id:'onfire'},
  {q:'Kuriame 1986 m. muzikiniame filme skamba „Foje“ daina „Laužo šviesa“?', a:'Kažkas atsitiko', o:['Amžinoji šviesa','Žaibo nušviesti','Ir diena po nakties'], f:'Arturo Pozdniakovo filme „Kažkas atsitiko“ koncertuoja „Foje“, „Antis“ ir Vytautas Kernagis.', id:'lauzosviesa'},
  {q:'Kuriame albume yra Jessicos Shy daina „Apkabink“?', a:'Pasaka', o:['Cukrus','Išvien','Lees and Seas'], f:'„Apkabink“ išleista 2023 m. ir pelnė M.A.M.A. „Metų dainą“.', id:'apkabink'},
  {q:'Kuriame mieste 2021 m. vyko Eurovizija, kurioje „The Roop“ užėmė 8 vietą?', a:'Roterdame', o:['Turine','Liverpulyje','Malmėje'], f:'Roterdamas konkursą surengė 2021 m., po atšaukto 2020-ųjų.', id:'discoteque'},
  {q:'Kokia kalba atlikta 2025 m. Eurovizijos daina „Tavo akys“?', a:'Lietuvių', o:['Anglų','Ispanų','Žemaičių'], f:'„Katarsis“ Bazelyje dainavo lietuviškai ir užėmė 16 vietą.', id:'tavoakys'},
  {q:'Kuri daina 2019 m. buvo žiūrimiausia lietuviška daina „YouTube“?', a:'Po dangum', o:['Dviese','Discoteque','Trys milijonai'], f:'Monikos Linkytės „Po dangum“ tuomet buvo surinkusi daugiau nei 21 mln. peržiūrų.', id:'podangum'},
  {q:'Kas išleido albumą „Lees and Seas“ (2013)?', a:'Leon Somov & Jazzu', o:['Justinas Jarutis ir Jessica Shy','Monika Linkytė ir Vaidas Baumila','Linas ir Simona'], f:'Albume yra ir daina „Sugalvoki norą“.', id:'sugalvokinora'},
  {q:'Kuri grupė Lietuvai atstovavo Eurovizijoje 2025 m.?', a:'Katarsis', o:['The Roop','InCulto','Fusedmarc'], f:'„Katarsis“ su daina „Tavo akys“ užėmė 16 vietą.', id:'tavoakys'},
  {q:'Kuri daina 2021 m. tapo pirmuoju Jessicos Shy Nr. 1 hitu Lietuvos singlų tope?', a:'Rugpjūtis', o:['Apkabink','Tyliai pakuždėk','Gegužis'], f:'„Rugpjūtis“ – duetas su Justinu Jaručiu.', id:'rugpjutis'},
  {q:'Kokia kalba parašytas Lion Ceccah dainos „Sólo quiero más“ pavadinimas?', a:'Ispanų', o:['Italų','Portugalų','Prancūzų'], f:'Lion Ceccah su ja Vienos Eurovizijoje užėmė 22 vietą.', id:'soloquiero'},
  {q:'Kuri daina tapo klausomiausia Lietuvos eurovizine daina „Spotify“, aplenkusi „Discoteque“?', a:'Luktelk', o:['Tavo akys','Sentimentai','Stay'], f:'Silvester Belt „Luktelk“ – 2024 m. Malmės Eurovizijos daina.', id:'luktelk'},
  {q:'Kurioje šalyje vyko Eurovizija 2006 m., kai LT United užėmė 6 vietą?', a:'Graikijoje', o:['Suomijoje','Ukrainoje','Turkijoje'], f:'Konkursas vyko Atėnuose.', id:'winners'},
  {q:'Kuri daina laimėjo M.A.M.A. 2019 „Metų dainos“ apdovanojimą?', a:'Ežero dugne', o:['Dumblas','Discoteque','Po dangum'], f:'Laimėjo Vidas Bareikis ir „8 kambarys“.', id:'ezerodugne'},
  {q:'Kuri Lietuvos daina Eurovizijoje 1999 m. užėmė 20 vietą?', a:'Strazdas', o:['Lopšinė mylimai','You Got Style','Happy You'], f:'Aistės „Strazdas“ – tuo metu geriausias Lietuvos rezultatas.', id:'strazdas'},
  {q:'Kur 1997 m. įvyko paskutinis grupės „Foje“ koncertas?', a:'Vingio parke', o:['Kalnų parke', 'Katedros aikštėje', 'Sereikiškių parke'], f:'1997 m. gegužės 17 d. koncertą Vilniuje stebėjo apie 60 000 žmonių.', id:'meilesnebus'},
  {q:'Kaip iš pradžių vadinosi grupė „Foje“?', a:'Sunki muzika', o:['Antis', 'Bix', 'Rondo'], f:'Grupę 1983 m. Vilniuje įkūrė dešimtokai Andrius Mamontovas, Arnoldas Lukošius ir Darius Tarasevičius.', id:'lauzosviesa'},
  {q:'Iš kurios šalies kilusi grupės „Skamp“ dainininkė Erica Jennings?', a:'Iš Airijos', o:['Iš Didžiosios Britanijos', 'Iš JAV', 'Iš Kanados'], f:'„Skamp“ – trio: Erica Jennings, Viktoras Diawara ir reperis Vilius Alesius.', id:'summertime'},
  {q:'Kas sukūrė „Bunda jau Baltija“ muziką?', a:'Boriss Rezņiks', o:['Raimonds Pauls', 'Andrius Mamontovas', 'Vytautas Kernagis'], f:'Latvių kompozitorius dainą parašė 1989 m. Baltijos keliui.', id:'bundabaltija'},
  {q:'Kiek taškų „Run with the Lions“ 2019 m. pritrūko iki Eurovizijos finalo?', a:'1', o:['5', '12', '25'], f:'Jurij Veklenko Tel Avivo pusfinalyje liko 11-as.', id:'lions'},
  {q:'Kurios šalies televizijos pakaitinį Eurovizijos šou 2020 m. laimėjo „On Fire“?', a:'Vokietijos', o:['Švedijos', 'Nyderlandų', 'Latvijos'], f:'Atšaukus Euroviziją, Vokietijos televizija surengė šou „Eurovision 2020 – das deutsche Finale“.', id:'onfire'},
  {q:'Kuri šalis 2026 m. pirmą kartą laimėjo Euroviziją?', a:'Bulgarija', o:['Suomija', 'Graikija', 'Lenkija'], f:'Lietuvos atstovas Lion Ceccah Vienos finale užėmė 22 vietą.', id:'soloquiero'},
  {q:'Kuris iš šių atlikėjų NEBUVO grupės „LT United“ narys?', a:'Andrius Pojavis', o:['Andrius Mamontovas', 'Marijonas Mikutavičius', 'Viktoras Diawara'], f:'2006 m. LT United sudarė Mamontovas, Mikutavičius, Diawara, Saulius Urbonavičius, Arnoldas Lukošius ir kiti.', id:'winners'},
  {q:'Kodėl Aivaras 2002 m. važiavo į Euroviziją, nors atrankos nelaimėjo?', a:'Nugalėtojai buvo diskvalifikuoti', o:['Nugalėtojai atsisakė važiuoti', 'Taip nusprendė žiūrovai', 'Lietuvai leista siųsti dvi dainas'], f:'Atrankos nugalėtojai „B\'Avarija“ buvo diskvalifikuoti, todėl į Taliną vyko „Happy You“.', id:'happyyou'},
  {q:'Ką Evelina Sašenko įtraukė į „C\'est ma vie“ pasirodymą 2011 m.?', a:'Gestų kalbą', o:['Batutą', 'Užrištas akis', 'Gyvą chorą'], f:'Antrąjį posmą ji rodė ir gestų kalba.', id:'cestmavie'},
  {q:'Kuriais metais Eurovizijoje pirmą kartą surengtas pusfinalis?', a:'2004 m.', o:['1999 m.', '2008 m.', '2001 m.'], f:'Stambule duetas „Linas ir Simona“ pusfinalyje užėmė 16 vietą.', id:'whatshappened'},
  {q:'Kas parašė Eurovizijos dainos „Strazdas“ žodžius?', a:'Sigitas Geda', o:['Justinas Marcinkevičius', 'Marcelijus Martinaitis', 'Gintaras Zdebskis'], f:'„Strazdą“ Aistė 1999 m. Jeruzalėje dainavo žemaitiškai.', id:'strazdas'},
  {q:'Kelintas Sasha Son pasirodė 2009 m. Eurovizijos finale Maskvoje?', a:'Pirmas', o:['Paskutinis', 'Dešimtas', 'Penktas'], f:'Daina „Love“ atidarė finalą ir užėmė 23 vietą.', id:'love09'},
  {q:'Kurį Jurgos albumą 2005 m. prodiusavo Andrius Mamontovas?', a:'Aukso pieva', o:['Cukrus', 'Saulė', 'Pasaka'], f:'Pirmasis albumo singlas „Nebijok“ tapo didžiausiu 2005-ųjų hitu.', id:'nebijok'},
  {q:'Kuo išsiskyrė Donny Montell pasirodymas Stokholme 2016 m.?', a:'Šuoliu nuo batuto', o:['Gestų kalba', 'Geltonais kostiumais', 'Užrištomis akimis'], f:'„I\'ve Been Waiting for This Night“ užėmė 9 vietą.', id:'waiting'},
  {q:'Kuri grupė anksčiau vadinosi „69 Danguje“?', a:'Šeškės', o:['Pikaso', 'Katarsis', '4Fun'], f:'Grupė pavadinimą pakeitė po nesutarimų su prodiuseriu.', id:'tumanelaikyk'}
];
