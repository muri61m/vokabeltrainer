// Selbst geschriebener Zusatzinhalt. Vokabelzeile: Englisch|Lautschrift|Deutsch · Gespräch: Person|deutsch|deine Antwort|deutsch
const EXTRA=[
// hear: beim Öffnen ist der Hörtest eingestellt; pair: Nachbarzeilen klingen ähnlich und werden zusammen angeboten
{id:'laute-1',l:'A2',s:'Aussprache · genau hinhören',e:'👂',t:'Ähnliche Wörter: Vokale',hear:'mc',pair:1,w:`
ship|ʃɪp|das Schiff
sheep|ʃiːp|das Schaf
live|lɪv|wohnen
leave|liːv|weggehen
bad|bæd|schlecht
bed|bed|das Bett
man|mæn|der Mann
men|men|die Männer
full|fʊl|voll
fool|fuːl|der Dummkopf
cat|kæt|die Katze
cut|kʌt|schneiden
hat|hæt|der Hut
hut|hʌt|die Hütte
walk|wɔːk|zu Fuß gehen
work|wɜːk|arbeiten
bird|bɜːd|der Vogel
beard|bɪəd|der Bart
hot|hɒt|heiß
hurt|hɜːt|verletzen
coat|kəʊt|der Mantel
caught|kɔːt|gefangen
pen|pen|der Kugelschreiber
pan|pæn|die Pfanne`},
{id:'laute-2',l:'B1',s:'Aussprache · genau hinhören',e:'👅',t:'Ähnliche Wörter: th, v, w',hear:'mc',pair:1,w:`
think|θɪŋk|denken
sink|sɪŋk|sinken
three|θriː|drei
free|friː|frei
mouth|maʊθ|der Mund
mouse|maʊs|die Maus
thick|θɪk|dick
sick|sɪk|krank
they|ðeɪ|sie (Mehrzahl)
day|deɪ|der Tag
then|ðen|dann
ten|ten|zehn
vest|vest|das Unterhemd
west|west|der Westen
vine|vaɪn|die Weinrebe
wine|waɪn|der Wein
worse|wɜːs|schlechter
verse|vɜːs|die Strophe
thing|θɪŋ|das Ding
sing|sɪŋ|singen`},
{id:'laute-3',l:'B1',s:'Aussprache · genau hinhören',e:'🎧',t:'Ähnliche Wörter: Wortende',hear:'mc',pair:1,w:`
bag|bæɡ|die Tasche
back|bæk|der Rücken
dog|dɒɡ|der Hund
dock|dɒk|das Hafenbecken
eyes|aɪz|die Augen
ice|aɪs|das Eis
prize|praɪz|der Gewinn
price|praɪs|der Preis
lose|luːz|verlieren
loose|luːs|locker
pig|pɪɡ|das Schwein
pick|pɪk|pflücken
cab|kæb|das Taxi
cap|kæp|die Mütze
bed|bed|das Bett
bet|bet|wetten
ride|raɪd|reiten
right|raɪt|richtig
chain|tʃeɪn|die Kette
Jane|dʒeɪn|Jane (Name)`},
{id:'diktat-1',l:'A1',s:'Hören und schreiben',e:'✍️',t:'Kurzdiktat A1',hear:'wr',w:`
I have two brothers.||Ich habe zwei Brüder.
She is very tired.||Sie ist sehr müde.
We live in a small house.||Wir wohnen in einem kleinen Haus.
Where is my bag?||Wo ist meine Tasche?
He drinks tea every morning.||Er trinkt jeden Morgen Tee.
It is cold today.||Es ist heute kalt.
Can you help me?||Kannst du mir helfen?
The shop is closed.||Das Geschäft ist geschlossen.
My sister likes music.||Meine Schwester mag Musik.
What time is it?||Wie spät ist es?
I am from Germany.||Ich komme aus Deutschland.
They play football on Sunday.||Sie spielen am Sonntag Fußball.
There is a book on the table.||Auf dem Tisch liegt ein Buch.
How much is this shirt?||Wie viel kostet dieses Hemd?
See you tomorrow.||Bis morgen.`},
{id:'diktat-2',l:'A2',s:'Hören und schreiben',e:'✍️',t:'Kurzdiktat A2',hear:'wr',w:`
We went to the cinema last night.||Wir sind gestern Abend ins Kino gegangen.
I have never been to London.||Ich war noch nie in London.
Turn left at the traffic lights.||Biegen Sie an der Ampel links ab.
She is looking for a new job.||Sie sucht eine neue Arbeit.
The train leaves at half past nine.||Der Zug fährt um halb zehn ab.
Could you open the window, please?||Könnten Sie bitte das Fenster öffnen?
It was raining when we arrived.||Es regnete, als wir ankamen.
I need to buy some bread.||Ich muss etwas Brot kaufen.
This bag is cheaper than that one.||Diese Tasche ist billiger als die dort.
We are going to visit my aunt.||Wir werden meine Tante besuchen.
He doesn't eat meat.||Er isst kein Fleisch.
Did you sleep well?||Hast du gut geschlafen?
I will call you later.||Ich rufe dich später an.
You should see a doctor.||Du solltest zum Arzt gehen.
My phone is broken.||Mein Handy ist kaputt.`},
{id:'diktat-3',l:'B1',s:'Hören und schreiben',e:'✍️',t:'Kurzdiktat B1',hear:'wr',w:`
I have been learning English for two years.||Ich lerne seit zwei Jahren Englisch.
If I had more time, I would travel more.||Wenn ich mehr Zeit hätte, würde ich mehr reisen.
The letter was sent last week.||Der Brief wurde letzte Woche verschickt.
She told me that she was busy.||Sie sagte mir, dass sie beschäftigt war.
We should have booked a table.||Wir hätten einen Tisch reservieren sollen.
I am looking forward to your answer.||Ich freue mich auf Ihre Antwort.
He stopped smoking three years ago.||Er hat vor drei Jahren mit dem Rauchen aufgehört.
Although it was late, we kept working.||Obwohl es spät war, arbeiteten wir weiter.
The meeting has been cancelled.||Die Besprechung ist abgesagt worden.
You don't have to pay in advance.||Du musst nicht im Voraus bezahlen.
I used to live near the station.||Früher wohnte ich in der Nähe des Bahnhofs.
Do you mind if I sit here?||Stört es Sie, wenn ich hier sitze?
She is the woman who helped me.||Sie ist die Frau, die mir geholfen hat.
We have run out of paper.||Uns ist das Papier ausgegangen.
Let me know if you need anything.||Sag mir Bescheid, wenn du etwas brauchst.`},
{id:'mail-1',l:'Uni',s:'E-Mails schreiben',e:'📧',t:'E-Mail: Anfang und Schluss',w:`
Dear Sir or Madam,||Sehr geehrte Damen und Herren,
Dear Dr Smith,||Sehr geehrter Herr Dr. Smith, / Sehr geehrte Frau Dr. Smith,
Thank you for your email.||Vielen Dank für Ihre E-Mail.
Thank you for your quick reply.||Vielen Dank für Ihre schnelle Antwort.
I am writing to ask about my application.||Ich schreibe Ihnen, weil ich eine Frage zu meiner Bewerbung habe.
I hope you are well.||Ich hoffe, es geht Ihnen gut.
I look forward to hearing from you.||Ich freue mich auf Ihre Antwort.
Please let me know if you have any questions.||Bitte melden Sie sich, wenn Sie Fragen haben.
Thank you for your help.||Vielen Dank für Ihre Hilfe.
Sorry for the late reply.||Entschuldigen Sie die späte Antwort.
Kind regards,||Mit freundlichen Grüßen
Best wishes,||Viele Grüße`},
{id:'mail-2',l:'Uni',s:'E-Mails schreiben',e:'📨',t:'E-Mail: Bitten und Termine',w:`
Please find attached my documents.||Im Anhang finden Sie meine Unterlagen.
Could you please confirm that you have received this?||Könnten Sie bitte bestätigen, dass Sie das erhalten haben?
Could you send me the form, please?||Könnten Sie mir bitte das Formular schicken?
I would like to make an appointment.||Ich möchte gern einen Termin vereinbaren.
Would Tuesday at ten suit you?||Passt Ihnen Dienstag um zehn Uhr?
Unfortunately, I can't come tomorrow.||Leider kann ich morgen nicht kommen.
Could we move the meeting to Friday?||Könnten wir die Besprechung auf Freitag verschieben?
I forgot to attach the file.||Ich habe vergessen, die Datei anzuhängen.
Please reply by Monday.||Bitte antworten Sie bis Montag.
I will get back to you soon.||Ich melde mich bald bei Ihnen.
As we discussed, I am sending you the list.||Wie besprochen schicke ich Ihnen die Liste.
Your request has been forwarded to my colleague.||Ihre Anfrage wurde an meine Kollegin weitergeleitet.`}
];
const TALKS=[
['A1','☕ Im Café',`Hello! What would you like?|Hallo! Was möchten Sie?|I'd like a coffee, please.|Ich hätte gern einen Kaffee, bitte.
With milk?|Mit Milch?|Yes, please. And no sugar.|Ja, bitte. Und ohne Zucker.
Anything else?|Sonst noch etwas?|A piece of apple cake, please.|Ein Stück Apfelkuchen, bitte.
For here or to take away?|Zum Hieressen oder zum Mitnehmen?|For here, please.|Zum Hieressen, bitte.
That's six pounds fifty.|Das macht sechs Pfund fünfzig.|Can I pay by card?|Kann ich mit Karte zahlen?
Of course. Here you are.|Natürlich. Bitte schön.|Thank you. Have a nice day!|Danke. Einen schönen Tag noch!`],
['A1','🛍️ Im Kleidungsgeschäft',`Can I help you?|Kann ich Ihnen helfen?|Yes, I'm looking for a jacket.|Ja, ich suche eine Jacke.
What size are you?|Welche Größe haben Sie?|I'm a medium.|Ich habe Größe M.
What colour would you like?|Welche Farbe möchten Sie?|Blue or black, please.|Blau oder schwarz, bitte.
How about this one?|Wie wäre es mit dieser?|It's nice. Can I try it on?|Sie ist schön. Kann ich sie anprobieren?
Sure. The changing room is over there.|Sicher. Die Umkleide ist dort drüben.|Thank you. It's a bit too big.|Danke. Sie ist ein bisschen zu groß.
I can bring you a smaller one.|Ich kann Ihnen eine kleinere bringen.|That fits. I'll take it.|Die passt. Ich nehme sie.`],
['A2','🩺 Beim Arzt',`Good morning. What's the matter?|Guten Morgen. Was fehlt Ihnen?|I have a sore throat and a headache.|Ich habe Halsschmerzen und Kopfschmerzen.
How long have you felt like this?|Wie lange geht es Ihnen schon so?|For three days.|Seit drei Tagen.
Do you have a temperature?|Haben Sie Fieber?|Yes, I had a temperature last night.|Ja, ich hatte gestern Abend Fieber.
Are you allergic to anything?|Sind Sie gegen etwas allergisch?|Yes, I'm allergic to penicillin.|Ja, ich bin gegen Penicillin allergisch.
You need to rest for a few days.|Sie müssen sich ein paar Tage ausruhen.|Could you write me a sick note?|Könnten Sie mir eine Krankschreibung geben?
Yes, of course.|Ja, natürlich.|Thank you, doctor.|Danke, Herr Doktor. / Danke, Frau Doktor.`],
['A2','🚆 Am Bahnhof',`Hello, where would you like to go?|Hallo, wohin möchten Sie fahren?|A ticket to Oxford, please.|Eine Fahrkarte nach Oxford, bitte.
Single or return?|Einfach oder hin und zurück?|Return, please.|Hin und zurück, bitte.
When are you coming back?|Wann kommen Sie zurück?|On Sunday evening.|Am Sonntagabend.
That's thirty-two pounds.|Das macht zweiunddreißig Pfund.|Which platform does the train leave from?|Von welchem Gleis fährt der Zug ab?
Platform four.|Von Gleis vier.|Do I have to change?|Muss ich umsteigen?
No, it's a direct train.|Nein, es ist ein direkter Zug.|Great, thank you.|Super, danke.`],
['A2','🍽️ Im Restaurant',`Good evening. Do you have a reservation?|Guten Abend. Haben Sie reserviert?|Yes, a table for two at seven.|Ja, einen Tisch für zwei um sieben.
Are you ready to order?|Möchten Sie bestellen?|Not yet. What do you recommend?|Noch nicht. Was empfehlen Sie?
The fish is very good today.|Der Fisch ist heute sehr gut.|Then I'll have the fish, please.|Dann nehme ich bitte den Fisch.
And to drink?|Und zu trinken?|A glass of water, please.|Ein Glas Wasser, bitte.
Was everything all right?|War alles in Ordnung?|Yes, it was delicious.|Ja, es war köstlich.
Can I bring you anything else?|Kann ich Ihnen noch etwas bringen?|Just the bill, please.|Nur die Rechnung, bitte.`],
['A2','🧭 Nach dem Weg fragen',`You look lost. Can I help?|Sie sehen aus, als hätten Sie sich verlaufen. Kann ich helfen?|Yes, please. How do I get to the museum?|Ja, bitte. Wie komme ich zum Museum?
Go straight on and turn left at the bank.|Gehen Sie geradeaus und an der Bank links.|Left at the bank, OK. Is it far?|An der Bank links, okay. Ist es weit?
About ten minutes on foot.|Ungefähr zehn Minuten zu Fuß.|Is there a bus?|Gibt es einen Bus?
Yes, the number 12 stops over there.|Ja, die Linie 12 hält dort drüben.|Where do I get off?|Wo muss ich aussteigen?
At the third stop.|An der dritten Haltestelle.|Thank you for your help.|Danke für Ihre Hilfe.`],
['B1','🏠 Wohnungssuche',`Hello, you're calling about the flat?|Hallo, Sie rufen wegen der Wohnung an?|Yes. Is it still available?|Ja. Ist sie noch frei?
Yes, it is. It has two rooms.|Ja, das ist sie. Sie hat zwei Zimmer.|How much is the rent?|Wie hoch ist die Miete?
Nine hundred euros a month.|Neunhundert Euro im Monat.|Are the bills included?|Sind die Nebenkosten inbegriffen?
Heating is included, electricity isn't.|Die Heizung ist inbegriffen, der Strom nicht.|How much is the deposit?|Wie hoch ist die Kaution?
Two months' rent.|Zwei Monatsmieten.|When could I come and see it?|Wann könnte ich sie mir ansehen?
How about Thursday at five?|Wie wäre es mit Donnerstag um fünf?|That suits me. What's the address?|Das passt mir. Wie ist die Adresse?`],
['B1','💼 Vorstellungsgespräch',`Tell me a little about yourself.|Erzählen Sie mir ein wenig über sich.|I've worked in an office for five years.|Ich arbeite seit fünf Jahren in einem Büro.
Why do you want to work for us?|Warum möchten Sie bei uns arbeiten?|I enjoy working with people from different countries.|Ich arbeite gern mit Menschen aus verschiedenen Ländern.
What are your strengths?|Was sind Ihre Stärken?|I'm organised and I stay calm under pressure.|Ich bin gut organisiert und bleibe unter Druck ruhig.
Can you give me an example?|Können Sie mir ein Beispiel nennen?|Last year I trained two new colleagues.|Letztes Jahr habe ich zwei neue Kollegen eingearbeitet.
When could you start?|Wann könnten Sie anfangen?|I could start in two months.|Ich könnte in zwei Monaten anfangen.
Do you have any questions?|Haben Sie noch Fragen?|Yes. What does a typical day look like?|Ja. Wie sieht ein typischer Arbeitstag aus?`],
['B1','🛎️ Problem im Hotel',`Reception, how can I help you?|Rezeption, wie kann ich Ihnen helfen?|There's a problem with my room.|Es gibt ein Problem mit meinem Zimmer.
Oh, I'm sorry. What's wrong?|Oh, das tut mir leid. Was stimmt denn nicht?|The heating doesn't work and it's very cold.|Die Heizung funktioniert nicht und es ist sehr kalt.
I'll send someone up.|Ich schicke jemanden hoch.|How long will that take?|Wie lange wird das dauern?
About an hour.|Ungefähr eine Stunde.|Could I have another room instead?|Könnte ich stattdessen ein anderes Zimmer haben?
Yes, room 214 is free.|Ja, Zimmer 214 ist frei.|That would be great. Thank you.|Das wäre toll. Danke.`],
['B1','📞 Am Telefon',`Good morning, Miller and Partners.|Guten Morgen, Miller und Partner.|Good morning. Could I speak to Ms Brown, please?|Guten Morgen. Könnte ich bitte mit Frau Brown sprechen?
Who's calling, please?|Wer spricht, bitte?|My name is Alex Weber.|Mein Name ist Alex Weber.
I'm afraid she's in a meeting.|Sie ist leider in einer Besprechung.|Could I leave a message?|Könnte ich eine Nachricht hinterlassen?
Of course. Go ahead.|Natürlich. Bitte.|Please ask her to call me back.|Bitte sagen Sie ihr, dass sie mich zurückrufen soll.
Can I have your number?|Kann ich Ihre Nummer haben?|Yes, it's 0151 555 0199.|Ja, sie lautet 0151 555 0199.
I'll pass it on.|Ich gebe es weiter.|Thank you. Goodbye.|Danke. Auf Wiederhören.`]
].map(([l,t,x],i)=>({id:'alltag-'+(i+1),l,g:'Gespräche im Alltag',t,s:x.split('\n').length+' Schritte',seq:1,rule:'Lies, was die andere Person sagt, und antworte laut auf Englisch. Dann dreh die Karte um.',ex:[],c:x.split('\n').map(z=>{const[f,d,b,e]=z.split('|');return[f,d,b,e]})}));
// Weitere Themen für das Kofferspiel
const MORETHEMES=[
['In the kitchen','🍳',18,'In the kitchen, I need',`🍳|a frying pan|ˈfraɪɪŋ pæn;🔪|a knife|naɪf;🍴|a fork|fɔːk;🥄|a spoon|spuːn;🥣|a bowl|bəʊl;🫖|a teapot|ˈtiːpɒt;☕|a cup|kʌp;🧂|salt|sɔːlt;🧈|butter|ˈbʌtə;🥛|milk|mɪlk;🧽|a sponge|spʌndʒ;🍶|a bottle|ˈbɒtəl`],
['At the office','🖇️',205,'On my desk, there is',`💻|a laptop|ˈlæptɒp;🖨️|a printer|ˈprɪntə;📎|a paper clip|ˈpeɪpə klɪp;📅|a calendar|ˈkælɪndə;📞|a telephone|ˈtelɪfəʊn;✉️|an envelope|ˈenvələʊp;🗑️|a bin|bɪn;📁|a folder|ˈfəʊldə;📌|a pin|pɪn;🖱️|a computer mouse|kəmˈpjuːtə maʊs;☕|a coffee|ˈkɒfi;🔋|a battery|ˈbætəri`],
['Jobs','👷',35,'When I grow up, I want to be',`👩‍⚕️|a doctor|ˈdɒktə;👨‍🍳|a cook|kʊk;👩‍🏫|a teacher|ˈtiːtʃə;👨‍🚒|a firefighter|ˈfaɪəˌfaɪtə;👮|a police officer|pəˈliːs ˌɒfɪsə;👩‍🌾|a farmer|ˈfɑːmə;👨‍🎤|a singer|ˈsɪŋə;👩‍✈️|a pilot|ˈpaɪlət;👨‍🚀|an astronaut|ˈæstrənɔːt;👩‍🎨|an artist|ˈɑːtɪst;👩‍🔬|a scientist|ˈsaɪəntɪst;👨‍⚖️|a judge|dʒʌdʒ`],
['My body','🦵',10,'The robot has got',`👁️|an eye|aɪ;👂|an ear|ɪə;👃|a nose|nəʊz;👄|a mouth|maʊθ;👅|a tongue|tʌŋ;🦷|a tooth|tuːθ;✋|a hand|hænd;💪|an arm|ɑːm;🦵|a leg|leɡ;🦶|a foot|fʊt;🧠|a brain|breɪn;🫀|a heart|hɑːt`],
['Weather and nature','⛅',195,'From my window, I can see',`☀️|the sun|sʌn;🌧️|the rain|reɪn;❄️|a snowflake|ˈsnəʊfleɪk;🌈|a rainbow|ˈreɪnbəʊ;🌙|the moon|muːn;⭐|a star|stɑː;🌳|a tree|triː;🌻|a sunflower|ˈsʌnˌflaʊə;🍁|a leaf|liːf;⛰️|a mountain|ˈmaʊntɪn;🌊|a wave|weɪv;⚡|lightning|ˈlaɪtnɪŋ`]
];
