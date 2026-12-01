'use strict';

const securityWords = (() => {
  const size = 5;
  const maxGuesses = 6;
  const dateParts = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Prague', year: 'numeric', month: '2-digit', day: '2-digit',
  });
  const dateLabel = new Intl.DateTimeFormat('cs-CZ', {
    timeZone: 'Europe/Prague', year: 'numeric', month: 'long', day: 'numeric',
  });

  function normalize(word) {
    return word.trim().normalize('NFD').replace(/\p{M}/gu, '').toUpperCase();
  }

  function words(list) {
    return list.trim().split(/\s+/).map(normalize).filter(word => /^[A-Z]{5}$/.test(word));
  }

  const answers = [...new Set(words(`
    alarm album anděl balík balon barva batoh bazén brána břehy cihla cípek
    čepel čidlo činka dárek dávka deník deset dílek divák dívka dojem domek dráha dřevo
    duben filtr forma fotka halda herna hlava hlína hotel houba hrana hrnek hroch hřbet
    jehla jelen jemný kámen kamna kapka kaple karta kašna keška klika klíče kniha koláč
    kolík kočka kopec kopie kořen košík kotle koule kouty krása kráva křída krtek kufry
    lahev lampa lávka lesík levák linka liška louka lyžař malba maska máslo měsíc
    mince místo mléko mobil model mokro mozek mraky mrkev náboj nákup nález nálet nápoj
    nápis náraz násyp návod návrh nátěr nemoc nožík oblak oblek obrys obvod odhoz okraj
    okres okruh olovo opice opora osada osoba ostří otisk otvor palba palec panel papír
    pásek pasta pátek patro pauza pecka pěvec pilot písek písmo plášť plech plody plena
    popis potah potok povel požár práce prach prase prkno proud ptáci půvab radar rádio
    ranec rébus režim rodák rovný rozum rožek rubín ruční ruiny rybka rýček říční říjen
    římsa řízek sáček salát samet sedák sedlo sirka skála skica skluz skoky skřet sleva
    sláma slepý slina slova slovo smola snaha sněhy socha sokol splav sport spona srnec
    start stisk stoly strom strop střep strup suchý sucho šálek šatna šepot šifra šípek
    šířka škála škoda škola štika tábor tácek talíř tanec těsto ticho tílko tráva trhák
    triko trnka tunel tvary tužka učení úloha umění úplet úroda ústav ústup úsvit úkoly
    úsměv válec válka vánek včela vedro velín věnec větev větve víčko vidle video vítěz
    vjezd vláda vlaky vlasy vloha volba volný vrána vrata vrchy vtipy výbor výběr výkon
    výnos výpar výška výtah vývar vývoz vzkaz vzlet zábal záhon záběr zájem zákal zákon
    zálet zámek západ zápal zápas zápis závěs závoj závod zebra zimní zlatý zlato změna
    zrnko zvony zvrat žebro želva živel život žlutý
  `))];

  const guesses = new Set([...answers, ...words(`
    akcie aktér akord alias altán améba aréna atlas aukce autor babka balit banán
    banka barák barel básně bázeň bavit běhat běžet bílek bičík biják blána blíže
    bludy bobek bobry bomba botka boxem božím brada brady braní brčka brzda
    buben býval černá černé černí černý červi česat česky česká české český
    čipem číslu čísla číslo čítat čolka čtivo datum dečka dědek dělat dětem délka
    děvče děsně dílna dílny dílům dlaha dluhy dnech dobou dobrá dobré dobrý
    dojít dolit dopad dopis dosah dosud dotaz dovoz drápy drátu dráty držák držet
    dubem důkaz důraz dýmek dýmka dýchá edice efekt elita eroze esejí facka facky
    farma fábor fixem fondy fórum fráze fréza fukar garda gólem grant grafy gumou
    hadem hadrů hadry hajný hádat háčků háčky halit hbitý hebká hebký hejno herci
    herec herní hlasy hlavu hlavě hlízy hlíza hlídá hloup hluch hodit hodna hodně
    holky holou holub honit horní hosté hostů hosty hotov houby houpe hrábě hráči
    hráče hradu hrady hraní hráti hrbol hrůza hrůzy hřeby huben hudba hudbu hudeb
    hučet chata chaty chlad chleb chléb chlap chmel chrám chlup chrup chápe chyba
    chyby chytá ikona index jinde jinou jistá jistě jistý jídel jídla jídlo jízdy
    jízdě jména jméno jmění jedle jeden jedno jedny jemuž jenom jevit ježek ježci
    jmelí jurta kabát kalba kalit kalné kalný kamer kapat kapku kapři kašel kašle
    kajak kajut kazet klece klest klíny klony kloub kluci kluka kněze knihy kojit
    kolen kolem komik komín konat konec koním konta konto konve kopat kopce koprů
    kosit kosou kostí kotel kotva kovem krach králů krásy krávy krmit kroje kroky
    krtci kručí kruhů kruhy kryje krytí kvést květy kytar kytka labuť lámat laser
    látek látka látky ledem ledům lekce lékem lékům lesem lesům letci letět letmo
    letní levou ležet lidem lidmi lilek linie lisem listů listy litro litru litrů
    litry líbat líhně lítat lodní loket loknu lomem lopat losos lovem lovit lupou
    lýtka madlo malém malou malým mapou mařit masem masiv masek měkký měkčí medem
    medik menší měrná měnit město městě městů metat minut mírný mířit místa místě
    mladá mladý mlčet mnoho modrá modré modrý močál mokrá mokré mokrý motor mrazy
    mrtvý mumie muška mužem myčka našel naším našli navíc něco neměl nikam nikdo
    nijak nohou nosit nosní novým novin nudle nutná nutné nutný obědů obědy občas
    obsah očima oddat odhad odlet odliv odpad odsun ohněm oknem okovy omylů omyly
    opatů osudu ostny otcův ovoce padat paměť panák panem pánem panny parka pasem
    pátým peklo pěšky pevná pevné pevno pevný plete plíce ploty plyny počet podat
    podíl pohyb pokrm pokus pokyn polem ponor pozdě pravá právě pravé pravý první
    prutů prsty pršet pukem pultu pultů pyšný rukou rumem řekla řekli sadit sázet
    sazba sborů sbory sešit sekat slabá slabé slabý směna smích spojů spoje staří
    stehů stehy stojí sudem světů světy sýrem šatů tajný tajně tance tapet teďka
    tenká tenké tenký tento testy tísně tlačí točit topit trasa trest trefa unést
    varna varný velká velké velký venku větší vidět vínem vlevo vodní vodou vzadu
    žádný ženou
  `), ...words('Alena Cyril David Karel Petra')]);

  if (typeof securityCzechWords !== 'undefined') {
    for (const word of securityCzechWords) guesses.add(word);
  }

  // A fixed shuffle gives each answer a turn before the calendar repeats.
  let seed = 0x4ab276c3;
  for (let i = answers.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const index = seed % (i + 1);
    [answers[i], answers[index]] = [answers[index], answers[i]];
  }

  function daily(now = new Date()) {
    const parts = Object.fromEntries(dateParts.formatToParts(now).map(({type, value}) => [type, value]));
    const day = [parts.year, parts.month, parts.day].join('-');
    const serial = Date.UTC(+parts.year, +parts.month - 1, +parts.day) / 86400000;
    const index = ((serial % answers.length) + answers.length) % answers.length;
    return {day, label: dateLabel.format(now), answer: answers[index]};
  }

  function mark(guess, answer) {
    const states = Array(size).fill('absent');
    const remaining = new Map();
    for (let i = 0; i < size; i++) {
      if (guess[i] === answer[i]) states[i] = 'exact';
      else remaining.set(answer[i], (remaining.get(answer[i]) ?? 0) + 1);
    }
    for (let i = 0; i < size; i++) {
      const count = remaining.get(guess[i]) ?? 0;
      if (states[i] !== 'exact' && count > 0) {
        states[i] = 'present';
        remaining.set(guess[i], count - 1);
      }
    }
    return states;
  }

  return {size, maxGuesses, normalize, daily, mark, accepts: word => guesses.has(word)};
})();
