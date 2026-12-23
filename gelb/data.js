// Inhalte: Vokabeln (Englisch|Lautschrift|Deutsch), Kofferspiel-Themen, Grammatik
const CHAPTERS = [
{id:'1A',topic:'Hello!',words:`
hello|həˈləʊ|hallo
goodbye|ˌɡʊdˈbaɪ|auf Wiedersehen
please|pliːz|bitte
thank you|ˈθæŋk juː|danke
yes|jes|ja
no|nəʊ|nein
sorry|ˈsɒri|Entschuldigung
name|neɪm|der Name
friend|frend|der Freund / die Freundin
boy|bɔɪ|der Junge
girl|ɡɜːl|das Mädchen
man|mæn|der Mann
woman|ˈwʊmən|die Frau
child|tʃaɪld|das Kind
who|huː|wer
what|wɒt|was
where|weə|wo
how|haʊ|wie
good morning|ˌɡʊd ˈmɔːnɪŋ|guten Morgen
good night|ˌɡʊd ˈnaɪt|gute Nacht
welcome|ˈwelkəm|willkommen
language|ˈlæŋɡwɪdʒ|die Sprache
country|ˈkʌntri|das Land
to live|lɪv|wohnen / leben
to speak|spiːk|sprechen`},
{id:'1B',topic:'Numbers and little words',words:`
one|wʌn|eins
two|tuː|zwei
three|θriː|drei
four|fɔː|vier
five|faɪv|fünf
six|sɪks|sechs
seven|ˈsevən|sieben
eight|eɪt|acht
nine|naɪn|neun
ten|ten|zehn
eleven|ɪˈlevən|elf
twelve|twelv|zwölf
twenty|ˈtwenti|zwanzig
hundred|ˈhʌndrəd|hundert
but|bʌt|aber
and|ænd|und
or|ɔː|oder
with|wɪð|mit
because|bɪˈkɒz|weil
here|hɪə|hier
there|ðeə|dort
very|ˈveri|sehr
fast|fɑːst|schnell
also|ˈɔːlsəʊ|auch
always|ˈɔːlweɪz|immer`},
{id:'2A',topic:'My family',words:`
family|ˈfæməli|die Familie
mother|ˈmʌðə|die Mutter
father|ˈfɑːðə|der Vater
parents|ˈpeərənts|die Eltern
brother|ˈbrʌðə|der Bruder
sister|ˈsɪstə|die Schwester
grandmother|ˈɡrænˌmʌðə|die Großmutter
grandfather|ˈɡrænˌfɑːðə|der Großvater
uncle|ˈʌŋkəl|der Onkel
aunt|ɑːnt|die Tante
cousin|ˈkʌzən|der Cousin / die Cousine
son|sʌn|der Sohn
daughter|ˈdɔːtə|die Tochter
baby|ˈbeɪbi|das Baby
dog|dɒɡ|der Hund
cat|kæt|die Katze
old|əʊld|alt
young|jʌŋ|jung
tall|tɔːl|groß
small|smɔːl|klein
nice|naɪs|nett
funny|ˈfʌni|lustig
birthday|ˈbɜːθdeɪ|der Geburtstag
to love|lʌv|lieben
to help|help|helfen`},
{id:'2B',topic:'At home',words:`
house|haʊs|das Haus
flat|flæt|die Wohnung
room|ruːm|das Zimmer
kitchen|ˈkɪtʃɪn|die Küche
bathroom|ˈbɑːθruːm|das Badezimmer
bedroom|ˈbedruːm|das Schlafzimmer
living room|ˈlɪvɪŋ ruːm|das Wohnzimmer
garden|ˈɡɑːdən|der Garten
door|dɔː|die Tür
window|ˈwɪndəʊ|das Fenster
table|ˈteɪbəl|der Tisch
chair|tʃeə|der Stuhl
bed|bed|das Bett
lamp|læmp|die Lampe
wall|wɔːl|die Wand
floor|flɔː|der Fußboden
stairs|steəz|die Treppe
key|kiː|der Schlüssel
mirror|ˈmɪrə|der Spiegel
wardrobe|ˈwɔːdrəʊb|der Kleiderschrank
clean|kliːn|sauber
dirty|ˈdɜːti|schmutzig
to open|ˈəʊpən|öffnen
to close|kləʊz|schließen
to sleep|sliːp|schlafen`},
{id:'3A',topic:'At school',words:`
school|skuːl|die Schule
teacher|ˈtiːtʃə|der Lehrer / die Lehrerin
pupil|ˈpjuːpəl|der Schüler / die Schülerin
classroom|ˈklɑːsruːm|das Klassenzimmer
book|bʊk|das Buch
exercise book|ˈeksəsaɪz bʊk|das Heft
pencil|ˈpensəl|der Bleistift
pen|pen|der Kugelschreiber
rubber|ˈrʌbə|der Radiergummi
ruler|ˈruːlə|das Lineal
scissors|ˈsɪzəz|die Schere
homework|ˈhəʊmwɜːk|die Hausaufgaben
break|breɪk|die Pause
lesson|ˈlesən|die Unterrichtsstunde
subject|ˈsʌbdʒekt|das Schulfach
question|ˈkwestʃən|die Frage
answer|ˈɑːnsə|die Antwort
word|wɜːd|das Wort
mistake|mɪˈsteɪk|der Fehler
easy|ˈiːzi|einfach
difficult|ˈdɪfɪkəlt|schwierig
to learn|lɜːn|lernen
to read|riːd|lesen
to write|raɪt|schreiben
to listen|ˈlɪsən|zuhören`},
{id:'3B',topic:'Days and times',words:`
Monday|ˈmʌndeɪ|Montag
Tuesday|ˈtjuːzdeɪ|Dienstag
Wednesday|ˈwenzdeɪ|Mittwoch
Thursday|ˈθɜːzdeɪ|Donnerstag
Friday|ˈfraɪdeɪ|Freitag
Saturday|ˈsætədeɪ|Samstag
Sunday|ˈsʌndeɪ|Sonntag
today|təˈdeɪ|heute
tomorrow|təˈmɒrəʊ|morgen
yesterday|ˈjestədeɪ|gestern
morning|ˈmɔːnɪŋ|der Vormittag
afternoon|ˌɑːftəˈnuːn|der Nachmittag
evening|ˈiːvnɪŋ|der Abend
night|naɪt|die Nacht
week|wiːk|die Woche
month|mʌnθ|der Monat
year|jɪə|das Jahr
hour|ˈaʊə|die Stunde
minute|ˈmɪnɪt|die Minute
clock|klɒk|die Uhr
early|ˈɜːli|früh
late|leɪt|spät
now|naʊ|jetzt
often|ˈɒfən|oft
never|ˈnevə|nie`},
{id:'4A',topic:'Food and drink',words:`
breakfast|ˈbrekfəst|das Frühstück
lunch|lʌntʃ|das Mittagessen
dinner|ˈdɪnə|das Abendessen
bread|bred|das Brot
butter|ˈbʌtə|die Butter
cheese|tʃiːz|der Käse
egg|eɡ|das Ei
milk|mɪlk|die Milch
water|ˈwɔːtə|das Wasser
juice|dʒuːs|der Saft
tea|tiː|der Tee
apple|ˈæpəl|der Apfel
potato|pəˈteɪtəʊ|die Kartoffel
vegetables|ˈvedʒtəbəlz|das Gemüse
meat|miːt|das Fleisch
fish|fɪʃ|der Fisch
chicken|ˈtʃɪkɪn|das Hähnchen
soup|suːp|die Suppe
sugar|ˈʃʊɡə|der Zucker
salt|sɔːlt|das Salz
hungry|ˈhʌŋɡri|hungrig
thirsty|ˈθɜːsti|durstig
to eat|iːt|essen
to drink|drɪŋk|trinken
to cook|kʊk|kochen`},
{id:'4B',topic:'Going shopping',words:`
shop|ʃɒp|das Geschäft
supermarket|ˈsuːpəˌmɑːkɪt|der Supermarkt
market|ˈmɑːkɪt|der Markt
bakery|ˈbeɪkəri|die Bäckerei
money|ˈmʌni|das Geld
price|praɪs|der Preis
bag|bæɡ|die Tasche
shirt|ʃɜːt|das Hemd
trousers|ˈtraʊzəz|die Hose
dress|dres|das Kleid
skirt|skɜːt|der Rock
shoe|ʃuː|der Schuh
jacket|ˈdʒækɪt|die Jacke
hat|hæt|der Hut
red|red|rot
blue|bluː|blau
green|ɡriːn|grün
yellow|ˈjeləʊ|gelb
black|blæk|schwarz
white|waɪt|weiß
cheap|tʃiːp|billig
expensive|ɪkˈspensɪv|teuer
to buy|baɪ|kaufen
to pay|peɪ|bezahlen
to need|niːd|brauchen`},
{id:'5A',topic:'Hobbies and free time',words:`
hobby|ˈhɒbi|das Hobby
game|ɡeɪm|das Spiel
team|tiːm|die Mannschaft
ball|bɔːl|der Ball
bike|baɪk|das Fahrrad
music|ˈmjuːzɪk|die Musik
song|sɒŋ|das Lied
guitar|ɡɪˈtɑː|die Gitarre
picture|ˈpɪktʃə|das Bild
cinema|ˈsɪnəmə|das Kino
party|ˈpɑːti|die Feier
holidays|ˈhɒlədeɪz|die Ferien
weekend|ˌwiːkˈend|das Wochenende
together|təˈɡeðə|zusammen
great|ɡreɪt|großartig
boring|ˈbɔːrɪŋ|langweilig
exciting|ɪkˈsaɪtɪŋ|aufregend
to play|pleɪ|spielen
to swim|swɪm|schwimmen
to run|rʌn|rennen
to dance|dɑːns|tanzen
to sing|sɪŋ|singen
to draw|drɔː|zeichnen
to meet|miːt|treffen
to win|wɪn|gewinnen`},
{id:'5B',topic:'Body and feelings',words:`
head|hed|der Kopf
hair|heə|die Haare
face|feɪs|das Gesicht
eye|aɪ|das Auge
ear|ɪə|das Ohr
nose|nəʊz|die Nase
mouth|maʊθ|der Mund
tooth|tuːθ|der Zahn
hand|hænd|die Hand
arm|ɑːm|der Arm
leg|leɡ|das Bein
foot|fʊt|der Fuß
back|bæk|der Rücken
heart|hɑːt|das Herz
doctor|ˈdɒktə|der Arzt / die Ärztin
ill|ɪl|krank
healthy|ˈhelθi|gesund
tired|ˈtaɪəd|müde
happy|ˈhæpi|glücklich
sad|sæd|traurig
angry|ˈæŋɡri|wütend
afraid|əˈfreɪd|ängstlich
to laugh|lɑːf|lachen
to cry|kraɪ|weinen
to feel|fiːl|fühlen`},
{id:'6A',topic:'In town',words:`
town|taʊn|die Stadt
village|ˈvɪlɪdʒ|das Dorf
street|striːt|die Straße
bridge|brɪdʒ|die Brücke
church|tʃɜːtʃ|die Kirche
station|ˈsteɪʃən|der Bahnhof
airport|ˈeəpɔːt|der Flughafen
hospital|ˈhɒspɪtəl|das Krankenhaus
library|ˈlaɪbrəri|die Bibliothek
car|kɑː|das Auto
train|treɪn|der Zug
plane|pleɪn|das Flugzeug
ship|ʃɪp|das Schiff
ticket|ˈtɪkɪt|die Fahrkarte
suitcase|ˈsuːtkeɪs|der Koffer
map|mæp|die Landkarte
left|left|links
right|raɪt|rechts
straight on|ˌstreɪt ˈɒn|geradeaus
near|nɪə|nah
far|fɑː|weit
to go|ɡəʊ|gehen
to drive|draɪv|Auto fahren
to travel|ˈtrævəl|reisen
to wait|weɪt|warten`},
{id:'6B',topic:'Weather and nature',words:`
weather|ˈweðə|das Wetter
sun|sʌn|die Sonne
rain|reɪn|der Regen
snow|snəʊ|der Schnee
wind|wɪnd|der Wind
cloud|klaʊd|die Wolke
sky|skaɪ|der Himmel
moon|muːn|der Mond
star|stɑː|der Stern
tree|triː|der Baum
flower|ˈflaʊə|die Blume
forest|ˈfɒrɪst|der Wald
mountain|ˈmaʊntɪn|der Berg
river|ˈrɪvə|der Fluss
sea|siː|das Meer
beach|biːtʃ|der Strand
animal|ˈænɪməl|das Tier
bird|bɜːd|der Vogel
spring|sprɪŋ|der Frühling
summer|ˈsʌmə|der Sommer
autumn|ˈɔːtəm|der Herbst
winter|ˈwɪntə|der Winter
warm|wɔːm|warm
cold|kəʊld|kalt
beautiful|ˈbjuːtɪfəl|schön`}
];
CHAPTERS.forEach(c=>{c.title=`Unit ${c.id[0]} · Part ${c.id[1]}`;
  c.words=c.words.trim().split('\n').map((l,i)=>{const[en,ipa,de]=l.split('|');return{id:c.id+'-'+i,en,ipa,de,ch:c.id}})});
const WORDS=CHAPTERS.flatMap(c=>c.words);

// Kofferspiel: name, Emoji, Farbton, Satzanfang, Gegenstände
const THEMES=[
['A present for Leo','🎁',46,'For his birthday, I give Leo',`🎈|a balloon|bəˈluːn;🚲|a bike|baɪk;📖|a book|bʊk;⚽|a football|ˈfʊtbɔːl;🎸|a guitar|ɡɪˈtɑː;🧸|a teddy bear|ˈtedi beə;⌚|a watch|wɒtʃ;🎧|headphones|ˈhedfəʊnz;🎂|a cake|keɪk;🧩|a puzzle|ˈpʌzəl;🪁|a kite|kaɪt;🤖|a robot|ˈrəʊbɒt`],
['The fruit salad','🥗',4,'In my fruit salad, I put',`🍨|ice cream|ˌaɪs ˈkriːm;🍓|a strawberry|ˈstrɔːbəri;🍈|a melon|ˈmelən;🍌|a banana|bəˈnɑːnə;🍎|an apple|ˈæpəl;🍊|an orange|ˈɒrɪndʒ;🍐|a pear|peə;🍒|cherries|ˈtʃeriz;🍇|grapes|ɡreɪps;🍍|a pineapple|ˈpaɪnæpəl;🍋|a lemon|ˈlemən;🥝|a kiwi|ˈkiːwiː`],
['At the market','🥕',120,'At the market, I buy',`🥕|a carrot|ˈkærət;🍅|a tomato|təˈmɑːtəʊ;🥔|a potato|pəˈteɪtəʊ;🧅|an onion|ˈʌnjən;🥒|a cucumber|ˈkjuːkʌmbə;🥦|broccoli|ˈbrɒkəli;🌽|corn|kɔːn;🍄|a mushroom|ˈmʌʃruːm;🧀|cheese|tʃiːz;🥚|an egg|eɡ;🍞|bread|bred;🍯|honey|ˈhʌni`],
['My suitcase','🧳',215,'In my suitcase, I pack',`👕|a T-shirt|ˈtiːʃɜːt;👖|jeans|dʒiːnz;🧦|socks|sɒks;👗|a dress|dres;👟|trainers|ˈtreɪnəz;🧢|a cap|kæp;🧥|a coat|kəʊt;🕶️|sunglasses|ˈsʌnɡlɑːsɪz;🪥|a toothbrush|ˈtuːθbrʌʃ;🧤|gloves|ɡlʌvz;🧣|a scarf|skɑːf;☂️|an umbrella|ʌmˈbrelə`],
['The class animals','🐾',25,'In our classroom, there is',`🐶|a dog|dɒɡ;🐱|a cat|kæt;🐹|a hamster|ˈhæmstə;🐰|a rabbit|ˈræbɪt;🐭|a mouse|maʊs;🐟|a fish|fɪʃ;🐢|a tortoise|ˈtɔːtəs;🐦|a bird|bɜːd;🐴|a horse|hɔːs;🐷|a pig|pɪɡ;🐸|a frog|frɒɡ;🐌|a snail|sneɪl`],
['My school bag','🎒',42,'In my school bag, there is',`📕|a book|bʊk;✏️|a pencil|ˈpensəl;🖊️|a pen|pen;📏|a ruler|ˈruːlə;✂️|a pair of scissors|ˈsɪzəz;🧮|an abacus|ˈæbəkəs;🍎|an apple|ˈæpəl;🥪|a sandwich|ˈsænwɪdʒ;🔑|a key|kiː;📱|a phone|fəʊn;🖌️|a paintbrush|ˈpeɪntbrʌʃ;💧|water|ˈwɔːtə`],
['My sports','🏅',178,'In my free time, I like',`⚽|football|ˈfʊtbɔːl;🏀|basketball|ˈbɑːskɪtbɔːl;🎾|tennis|ˈtenɪs;🏊|swimming|ˈswɪmɪŋ;🚴|cycling|ˈsaɪklɪŋ;🏃|running|ˈrʌnɪŋ;⛷️|skiing|ˈskiːɪŋ;🏄|surfing|ˈsɜːfɪŋ;🛹|skateboarding|ˈskeɪtbɔːdɪŋ;🥊|boxing|ˈbɒksɪŋ;🏐|volleyball|ˈvɒlibɔːl;🧗|climbing|ˈklaɪmɪŋ`],
['The picnic','🧺',330,'For our picnic, I bring',`🥪|a sandwich|ˈsænwɪdʒ;🍕|a pizza|ˈpiːtsə;🍟|chips|tʃɪps;🧃|juice|dʒuːs;🍪|a biscuit|ˈbɪskɪt;🍉|a watermelon|ˈwɔːtəmelən;🥨|a pretzel|ˈpretsəl;🍫|chocolate|ˈtʃɒklət;🥤|lemonade|ˌleməˈneɪd;🍩|a doughnut|ˈdəʊnʌt;🥗|a salad|ˈsæləd;🍽️|a plate|pleɪt`],
['The world tour','🌍',255,'On my world tour, I travel by',`🚗|car|kɑː;🚆|train|treɪn;✈️|plane|pleɪn;🚢|ship|ʃɪp;🚌|bus|bʌs;🚲|bike|baɪk;🚕|taxi|ˈtæksi;🚁|helicopter|ˈhelɪkɒptə;🚜|tractor|ˈtræktə;🐪|camel|ˈkæməl;🚀|rocket|ˈrɒkɪt;⛵|sailing boat|ˈseɪlɪŋ bəʊt`],
['My bedroom','🛏️',30,'In my bedroom, there is',`🛏️|a bed|bed;🪑|a chair|tʃeə;💡|a lamp|læmp;🪞|a mirror|ˈmɪrə;🪟|a window|ˈwɪndəʊ;🚪|a door|dɔː;⏰|an alarm clock|əˈlɑːm klɒk;🖼️|a picture|ˈpɪktʃə;🧸|a teddy bear|ˈtedi beə;💻|a computer|kəmˈpjuːtə;🪴|a plant|plɑːnt;🎮|a game controller|ˈɡeɪm kənˌtrəʊlə`],
['At the zoo','🦒',95,'At the zoo, I can see',`🦒|a giraffe|dʒɪˈrɑːf;🦁|a lion|ˈlaɪən;🐘|an elephant|ˈelɪfənt;🐒|a monkey|ˈmʌŋki;🐯|a tiger|ˈtaɪɡə;🐧|a penguin|ˈpeŋɡwɪn;🐊|a crocodile|ˈkrɒkədaɪl;🐼|a panda|ˈpændə;🦓|a zebra|ˈzebrə;🐍|a snake|sneɪk;🦘|a kangaroo|ˌkæŋɡəˈruː;🦜|a parrot|ˈpærət`]
].map(([name,icon,hue,start,items],i)=>({i,name,icon,hue,start,items:items.split(';').map(x=>{const[e,w,ipa]=x.split('|');
  const art=(w.match(/^(an?) /)||[])[1]; return{e,w,ipa:(art?(art=='an'?'ən ':'ə '):'')+(w.includes('pair of')?'peər əv ':'')+ipa}})}));

// Grammatik: g(Gruppe) id, Titel, Untertitel, Unit, Regel, Merke, Beispiele, Karten "Frage=>Antwort"
const GRAMMAR=[
{id:'G1',g:'Artikel und Mengenangaben',t:'a, an',s:'the indefinite article',u:1,
 rule:'Der unbestimmte Artikel heißt <b>a</b> vor einem gesprochenen Konsonanten und <b>an</b> vor einem gesprochenen Vokal.',
 note:'Es zählt der Klang, nicht der Buchstabe: <i>an hour</i>, aber <i>a uniform</i>.',
 ex:[['This is Nina. She is [a] friend.','Das ist Nina. Sie ist eine Freundin.'],['I have got [an] apple.','Ich habe einen Apfel.']],
 c:['… girl=>a girl','… egg=>an egg','… orange=>an orange','… house=>a house','… hour=>an hour','… uniform=>a uniform']},
{id:'G3',g:'Artikel und Mengenangaben',t:'the',s:'the definite article',u:1,
 rule:'Der bestimmte Artikel ist immer <b>the</b> – egal ob der, die, das oder Mehrzahl.',
 note:'Vor Vokalklang spricht man <i>the</i> wie [ðiː], sonst [ðə].',
 ex:[['[The] dog is in [the] garden.','Der Hund ist im Garten.'],['[The] children are happy.','Die Kinder sind glücklich.']],
 c:['der Mann=>the man','die Frau=>the woman','das Kind=>the child','die Bücher=>the books','die Sonne=>the sun','das Ei=>the egg']},
{id:'G5',g:'Artikel und Mengenangaben',t:'one dog, two dogs',s:'the plural of nouns',u:2,
 rule:'Die Mehrzahl bildest du meist mit <b>-s</b>. Nach Zischlauten kommt <b>-es</b>, aus Konsonant + y wird <b>-ies</b>.',
 note:'Einige Wörter sind unregelmäßig: <i>man – men, child – children, foot – feet</i>.',
 ex:[['I have got two [cats].','Ich habe zwei Katzen.'],['The [children] eat [strawberries].','Die Kinder essen Erdbeeren.']],
 c:['one book – two …=>two books','one bus – two …=>two buses','one baby – two …=>two babies','one child – two …=>two children','one woman – two …=>two women','one foot – two …=>two feet']},
{id:'G10',g:'Artikel und Mengenangaben',t:'some, any',s:'quantities',u:4,
 rule:'<b>some</b> steht in bejahten Aussagen, <b>any</b> in Verneinungen und den meisten Fragen.',
 note:'Wenn du etwas anbietest oder um etwas bittest, nimmst du auch in Fragen <i>some</i>: <i>Would you like some tea?</i>',
 ex:[['There is [some] milk.','Es gibt etwas Milch.'],['We haven\'t got [any] bread.','Wir haben kein Brot.']],
 c:['I have got … apples.=>I have got some apples.','There isn\'t … water.=>There isn\'t any water.','Have you got … pets?=>Have you got any pets?','Would you like … juice?=>Would you like some juice?','We need … eggs.=>We need some eggs.','I don\'t have … money.=>I don\'t have any money.']},
{id:'G11',g:'Artikel und Mengenangaben',t:'much, many, a lot of',s:'countable and uncountable',u:4,
 rule:'<b>many</b> steht bei zählbaren Dingen, <b>much</b> bei nicht zählbaren. <b>a lot of</b> passt immer.',
 note:'<i>money</i> ist im Englischen nicht zählbar: <i>How much money?</i>',
 ex:[['How [many] books have you got?','Wie viele Bücher hast du?'],['How [much] water do you drink?','Wie viel Wasser trinkst du?']],
 c:['How … friends?=>How many friends?','How … sugar?=>How much sugar?','How … eggs?=>How many eggs?','How … money?=>How much money?','How … milk?=>How much milk?','How … pupils?=>How many pupils?']},
{id:'G2',g:'Verbformen',t:'I am, you are …',s:'the verb to be',u:1,
 rule:'<b>I am</b>, <b>you are</b>, <b>he / she / it is</b>, <b>we are</b>, <b>they are</b>. Kurz: I\'m, you\'re, he\'s …',
 note:'Verneint wird mit <i>not</i>: I\'m not, you aren\'t, she isn\'t.',
 ex:[['I [am] Tom and this [is] my sister.','Ich bin Tom und das ist meine Schwester.'],['We [are] at school.','Wir sind in der Schule.']],
 c:['I … happy.=>I am happy.','She … my friend.=>She is my friend.','They … at home.=>They are at home.','It … cold.=>It is cold.','We … hungry.=>We are hungry.','You … late.=>You are late.']},
{id:'G4',g:'Verbformen',t:'I have got, he has got',s:'the verb to have',u:2,
 rule:'Besitz drückst du mit <b>have got</b> aus. Bei he, she, it heißt es <b>has got</b>.',
 note:'Fragen stellst du um: <i>Have you got a dog?</i>',
 ex:[['I [have got] two brothers.','Ich habe zwei Brüder.'],['She [has got] a new bike.','Sie hat ein neues Fahrrad.']],
 c:['I … a cat.=>I have got a cat.','He … a sister.=>He has got a sister.','We … a garden.=>We have got a garden.','Mia … a guitar.=>Mia has got a guitar.','They … a car.=>They have got a car.','The dog … a ball.=>The dog has got a ball.']},
{id:'G6',g:'Verbformen',t:'he plays, she goes',s:'the simple present',u:3,
 rule:'Für Gewohnheiten nimmst du das simple present. Bei <b>he, she, it</b> kommt ein <b>-s</b> an das Verb.',
 note:'„He, she, it – das s muss mit.“ Und: go → goes, watch → watches, study → studies.',
 ex:[['Ben [plays] football every day.','Ben spielt jeden Tag Fußball.'],['She [goes] to school by bus.','Sie fährt mit dem Bus zur Schule.']],
 c:['He (read) a book.=>He reads a book.','We (live) in Bonn.=>We live in Bonn.','She (go) home.=>She goes home.','It (rain) a lot.=>It rains a lot.','They (like) music.=>They like music.','Tom (watch) TV.=>Tom watches TV.']},
{id:'G8',g:'Verbformen',t:'don\'t, doesn\'t',s:'negation and questions with do',u:3,
 rule:'Verneinen und fragen kannst du mit <b>do / don\'t</b>, bei he, she, it mit <b>does / doesn\'t</b>.',
 note:'Nach <i>does</i> und <i>doesn\'t</i> verliert das Verb sein -s: <i>She doesn\'t like tea.</i>',
 ex:[['I [don\'t] like fish.','Ich mag keinen Fisch.'],['[Does] he speak English?','Spricht er Englisch?']],
 c:['I … like milk. (–)=>I don\'t like milk.','She … eat meat. (–)=>She doesn\'t eat meat.','… you play tennis?=>Do you play tennis?','… he live here?=>Does he live here?','We … know. (–)=>We don\'t know.','… they sing?=>Do they sing?']},
{id:'G14',g:'Verbformen',t:'I am reading',s:'the present progressive',u:5,
 rule:'Was gerade jetzt passiert, steht im present progressive: <b>am / is / are</b> + Verb mit <b>-ing</b>.',
 note:'Signalwörter sind <i>now, at the moment, Look!</i>',
 ex:[['Look! It [is raining].','Schau! Es regnet gerade.'],['I [am reading] a book now.','Ich lese gerade ein Buch.']],
 c:['I (cook) now.=>I am cooking now.','She (sleep).=>She is sleeping.','They (dance).=>They are dancing.','He (write) a letter.=>He is writing a letter.','We (run).=>We are running.','You (sing).=>You are singing.']},
{id:'G16',g:'Verbformen',t:'I played, I went',s:'the simple past',u:6,
 rule:'Vergangenes und Abgeschlossenes steht im simple past: Verb + <b>-ed</b>. Unregelmäßige Verben lernst du auswendig.',
 note:'Signalwörter sind <i>yesterday, last week, two years ago</i>.',
 ex:[['We [played] tennis yesterday.','Wir haben gestern Tennis gespielt.'],['I [went] to London last year.','Ich bin letztes Jahr nach London gefahren.']],
 c:['play=>played','go=>went','see=>saw','have=>had','stop=>stopped','eat=>ate']},
{id:'G7',g:'Pronomen und Begleiter',t:'my, your, his, her',s:'possessive determiners',u:2,
 rule:'<b>my, your, his, her, its, our, their</b> zeigen, wem etwas gehört. Sie verändern sich nie.',
 note:'<i>his</i> gehört zu einem Jungen oder Mann, <i>her</i> zu einem Mädchen oder einer Frau.',
 ex:[['This is Tom and [his] dog.','Das ist Tom und sein Hund.'],['Anna loves [her] cat.','Anna liebt ihre Katze.']],
 c:['ich → … book=>my book','Tom → … bike=>his bike','Lisa → … room=>her room','wir → … house=>our house','sie (Mehrzahl) → … car=>their car','du → … name=>your name']},
{id:'G9',g:'Pronomen und Begleiter',t:'this, that, these, those',s:'demonstratives',u:4,
 rule:'Nah bei dir: <b>this</b> (Einzahl), <b>these</b> (Mehrzahl). Weiter weg: <b>that</b> und <b>those</b>.',
 note:'Denk an die Paare: this – these, that – those.',
 ex:[['[This] apple here is red.','Dieser Apfel hier ist rot.'],['[Those] shoes there are expensive.','Die Schuhe dort sind teuer.']],
 c:['… book here=>this book here','… books here=>these books here','… house there=>that house there','… houses there=>those houses there','… shoes here=>these shoes here','… man there=>that man there']},
{id:'G15',g:'Vergleichen und Einordnen',t:'big, bigger, the biggest',s:'comparison of adjectives',u:5,
 rule:'Kurze Adjektive steigerst du mit <b>-er / the -est</b>, lange mit <b>more / the most</b>.',
 note:'Unregelmäßig sind <i>good – better – the best</i> und <i>bad – worse – the worst</i>.',
 ex:[['My dog is [bigger] than your cat.','Mein Hund ist größer als deine Katze.'],['This is the [most beautiful] beach.','Das ist der schönste Strand.']],
 c:['small – …=>smaller – the smallest','big – …=>bigger – the biggest','happy – …=>happier – the happiest','good – …=>better – the best','bad – …=>worse – the worst','expensive – …=>more expensive – the most expensive']},
{id:'G17',g:'Vergleichen und Einordnen',t:'in, on, at',s:'prepositions of time',u:6,
 rule:'<b>at</b> bei Uhrzeiten, <b>on</b> bei Tagen und Daten, <b>in</b> bei Monaten, Jahreszeiten und Jahren.',
 note:'Feste Wendungen sind <i>at night, at the weekend, in the morning</i>.',
 ex:[['School starts [at] eight o\'clock.','Die Schule beginnt um acht Uhr.'],['My birthday is [in] July.','Mein Geburtstag ist im Juli.']],
 c:['… Monday=>on Monday','… six o\'clock=>at six o\'clock','… summer=>in summer','… night=>at night','… 2020=>in 2020','… the morning=>in the morning']}
];
