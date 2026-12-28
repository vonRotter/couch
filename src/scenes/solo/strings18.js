import { addStrings } from '../../core/i18n.js';

// Strings for your part in the conversations (smalltalk.js): what the villagers ask about you, the news you tell and how
// it travels, and the disagreements where they want your word.

/** What they ask about you: [question, [answers], [what they say to it], [what they say days later]]. */
const ASK_EN = {
  bfast: ['A hard worker needs a proper start. What do you eat in the morning?', ['Bread', 'Porridge', 'Nothing, I am late'], ['Good. With butter, I hope. Butter is not optional.', 'Porridge! The mortar of the soul. Sticks to everything.', 'Nothing? My ears must be full of soil. We will see about that.'], ['I baked bread this morning and saved you the crust. Then I ate it. But I did save it.', 'I tried your porridge. My spoon is still standing in it.', 'I have not forgotten: no breakfast! Here, eat this on the way.']],
  field: ['If this whole meadow were yours, what would you do with it?', ['Flowers everywhere', 'Something to eat', 'A maze'], ['Then the bees would build you a statue.', 'Sensible. You cannot fry a tulip. I have tried.', 'A maze! And who would find me in there? Do not answer that.'], ['The bees asked about your flower meadow. I said you were thinking about it.', 'I dreamed about your meadow full of food. I woke up hungry.', 'I walked in a circle in my own garden today. I thought of your maze.']],
  shop: ['Say you had a shop. What would you sell?', ['Toys', 'Cakes', 'One sock'], ['Then nobody would ever go home. Risky! I like it.', 'You would eat the stock. I know, because I do.', 'One sock. Not a pair? You would be Marlo\'s worst nightmare.'], ['I put a toy boat on the counter, like in your shop. Coach Bo played with it for an hour.', 'I baked for the counter today, like you would. There is nothing left to sell.', 'A customer asked for one sock today. I sent them to you.']],
  dark: ['A keeper asks this of everyone. Are you afraid of the dark?', ['A little', 'No', 'Only of what is in it'], ['So am I, a little. That is why I light a lamp. It works.', 'Good. Then you can hold the lantern for the rest of us.', 'Wise. It is mostly chairs. But wise.'], ['I turned the lamp once extra last night, for those who are a little afraid. It was a good night.', 'It was pitch dark last night, and I thought: somebody I know would not mind.', 'I checked what is in the dark last night. Chairs, as I said. And one cat.']],
  sail: ['Would you rather sail far away, or stay and keep the lamp lit?', ['Sail far away', 'Keep the lamp lit', 'Sail, and come home'], ['Then I will keep it lit for you. Somebody has to be the harbor.', 'Ah. Then I know who gets my chair one day.', 'That is the whole trick, that last part.'], ['A ship passed in the night. I waved, in case it was you.', 'My chair is still taken. But I dusted it for you.', 'The wind was right for sailing today. And for coming home.']],
  pirate: ['Every pirate needs a name! What is yours? Hee!', ['Captain Crumb', 'Stormy Sock', 'The Quiet One'], ['Captain Crumb! Feared by every cookie on the seven seas! Hee hee!', 'Stormy Sock! I can smell the danger already! Hee!', 'The Quiet One... Hee! That is the scariest of all!'], ['Ahoy, Captain Crumb! The biscuits are hiding. They know you are coming! Hee!', 'Ahoy, Stormy Sock! There is a draft on deck. It must be you! Hee!', 'Ahoy, Quiet One! I did not hear you come. Nobody ever does! Hee!']],
  planet: ['I found a planet that has no name yet. What shall we call it?', ['Bob', 'Pancake', 'Mine'], ['Bob! It does look like a Bob. Round and friendly.', 'Pancake? But it is... no, you are right. It is very flat from the side.', 'Planet Mine! Then everybody who lands says "I am on Mine". Confusing! I love it.'], ['Bob was up last night. It blinked at me. I said hello from you.', 'Pancake came up beside the moon last night. The moon looked hungry.', 'I looked at Mine last night. Yours, I mean. This name is hard!']],
  space: ['You may bring one thing to space. One! What is it?', ['A friend', 'A sandwich', 'A blanket'], ['A friend counts as one thing? Then I am packed!', 'The crumbs float. It is beautiful. Bring two.', 'It is minus two hundred and seventy out there. You are ready.'], ['I put two seats in my drawing of the rocket. You know why.', 'I tested a sandwich upside down. The cheese is ready for space. The tomato is not.', 'I slept with my blanket like in space: without a floor. I fell out of bed.']],
  quiet: ['Mrrm. Mumble likes quiet. You like quiet?', ['Yes', 'No, noise!', 'Both'], ['Mrrm. Good. We be quiet. ... That was nice.', 'Noise! Mrrm. Then Mumble sits a bit over there. Still friend.', 'Both. Mrrm. Big head, room for both.'], ['... Mumble was quiet today. Thought of you. Quietly.', 'Mumble tried noise. BOO! Mrrm. Scared Mumble.', 'Mumble did quiet, then boo, then quiet. You are right. Both.']],
  thing: ['The museum has room on one shelf. What of yours should stand there? Hoo!', ['My shoe', 'A drawing', 'My laugh'], ['A shoe! "Left shoe, well traveled." People will come from afar.', 'A drawing, hoo! With the date on it. Museums love dates.', 'A laugh... in a jar, with a tight lid. Leave it to me.'], ['A visitor asked for the shoe today. I said it was still out walking.', 'I have measured the wall for your drawing. Twice. Hoo!', 'I opened the jar with your laugh in it today. Now the whole museum giggles. Hoo hoo!']],
};
const ASK_NO = {
  bfast: ['En som jobber så hardt, trenger en ordentlig start. Hva spiser du om morgenen?', ['Brød', 'Grøt', 'Ingenting, jeg er sen'], ['Bra. Med smør, håper jeg. Smør er ikke valgfritt.', 'Grøt! Sjelens mørtel. Fester seg til alt.', 'Ingenting? Jeg må ha jord i ørene. Det skal vi se på.'], ['Jeg bakte brød i dag og sparte skalken til deg. Så spiste jeg den. Men jeg sparte den.', 'Jeg prøvde grøten din. Skjeen min står i den ennå.', 'Jeg har ikke glemt det: ingen frokost! Her, spis denne på veien.']],
  field: ['Om hele denne enga var din, hva ville du gjort med den?', ['Blomster overalt', 'Noe å spise', 'En labyrint'], ['Da ville biene bygd en statue av deg.', 'Fornuftig. En tulipan kan ikke stekes. Jeg har prøvd.', 'En labyrint! Og hvem skulle funnet meg der inne? Ikke svar på det.'], ['Biene spurte om blomsterenga di. Jeg sa at du tenker på saken.', 'Jeg drømte om enga di full av mat. Jeg våknet sulten.', 'Jeg gikk i ring i min egen hage i dag. Da tenkte jeg på labyrinten din.']],
  shop: ['Si at du hadde en butikk. Hva ville du solgt?', ['Leker', 'Kaker', 'Én sokk'], ['Da ville ingen gått hjem igjen. Risikabelt! Jeg liker det.', 'Du ville spist opp varene. Jeg vet det, for det gjør jeg.', 'Én sokk. Ikke et par? Du ville vært Marlos verste mareritt.'], ['Jeg satte en lekebåt på disken, som i butikken din. Trener Bo lekte med den i en time.', 'Jeg bakte til disken i dag, som du ville gjort. Det er ingenting igjen å selge.', 'En kunde spurte etter én sokk i dag. Jeg sendte dem til deg.']],
  dark: ['En fyrvokter spør alle om dette. Er du redd for mørket?', ['Litt', 'Nei', 'Bare for det som er i det'], ['Det er jeg også, litt. Derfor tenner jeg en lampe. Det virker.', 'Bra. Da kan du holde lykta for oss andre.', 'Klokt. Det er stort sett stoler. Men klokt.'], ['Jeg lot lampa gå en runde ekstra i natt, for dem som er litt redde. Det ble en god natt.', 'Det var bekmørkt i natt, og jeg tenkte: jeg kjenner en som ikke bryr seg om det.', 'Jeg sjekket hva som er i mørket i natt. Stoler, som jeg sa. Og en katt.']],
  sail: ['Ville du helst seilt langt av sted, eller blitt og holdt lampa tent?', ['Seilt langt av sted', 'Holdt lampa tent', 'Seilt, og kommet hjem'], ['Da holder jeg den tent for deg. Noen må være havna.', 'Aha. Da vet jeg hvem som får stolen min en dag.', 'Det er hele kunsten, det siste der.'], ['Et skip gikk forbi i natt. Jeg vinket, i tilfelle det var deg.', 'Stolen min er opptatt ennå. Men jeg har tørket støv av den for deg.', 'Det var god seilvind i dag. Og god vind for å komme hjem.']],
  pirate: ['Alle pirater må ha et navn! Hva er ditt? Hihi!', ['Kaptein Smule', 'Stormsokken', 'Den stille'], ['Kaptein Smule! Fryktet av hver eneste kjeks på de sju hav! Hihihi!', 'Stormsokken! Jeg kjenner lukten av fare allerede! Hihi!', 'Den stille... Hihi! Det er den skumleste av alle!'], ['Ohoi, Kaptein Smule! Kjeksene gjemmer seg. De vet at du kommer! Hihi!', 'Ohoi, Stormsokken! Det trekker på dekk. Det må være deg! Hihi!', 'Ohoi, du stille! Jeg hørte deg ikke komme. Det gjør aldri noen! Hihi!']],
  planet: ['Jeg fant en planet som ikke har noe navn ennå. Hva skal vi kalle den?', ['Bob', 'Pannekake', 'Min'], ['Bob! Den ser ut som en Bob. Rund og snill.', 'Pannekake? Men den er jo... nei, du har rett. Den er veldig flat fra siden.', 'Planeten Min! Da sier alle som lander «jeg er på Min». Forvirrende! Jeg elsker det.'], ['Bob var oppe i natt. Den blunket til meg. Jeg hilste fra deg.', 'Pannekake kom opp ved siden av månen i natt. Månen så sulten ut.', 'Jeg så på Min i natt. Din, mener jeg. Det navnet er vanskelig!']],
  space: ['Du får ta med én ting ut i rommet. Én! Hva blir det?', ['En venn', 'Et smørbrød', 'Et teppe'], ['Teller en venn som én ting? Da har jeg pakket!', 'Smulene svever. Det er nydelig. Ta med to.', 'Det er minus to hundre og sytti der ute. Du er klar.'], ['Jeg har tegnet to seter i raketten. Du vet hvorfor.', 'Jeg testet et smørbrød opp ned. Osten er klar for rommet. Tomaten er ikke det.', 'Jeg sov med teppet som i rommet: uten gulv. Jeg falt ut av senga.']],
  quiet: ['Mrrm. Mumle liker stille. Liker du stille?', ['Ja', 'Nei, bråk!', 'Begge deler'], ['Mrrm. Bra. Vi er stille. ... Det var fint.', 'Bråk! Mrrm. Da sitter Mumle litt der borte. Fortsatt venn.', 'Begge deler. Mrrm. Stort hode, plass til begge.'], ['... Mumle var stille i dag. Tenkte på deg. Stille.', 'Mumle prøvde bråk. BØ! Mrrm. Mumle ble redd.', 'Mumle var stille, så bø, så stille. Du har rett. Begge deler.']],
  thing: ['Museet har plass på én hylle. Hva av ditt skal stå der? Hu!', ['Skoen min', 'En tegning', 'Latteren min'], ['En sko! «Venstre sko, vidt bereist.» Folk vil komme langveisfra.', 'En tegning, hu! Med dato på. Museer elsker datoer.', 'En latter... i et glass, med tett lokk. Overlat det til meg.'], ['En gjest spurte etter skoen i dag. Jeg sa at den er ute og går.', 'Jeg har målt veggen til tegningen din. To ganger. Hu!', 'Jeg åpnet glasset med latteren din i dag. Nå fniser hele museet. Huhu!']],
};

/** News: [what you say, how it is retold, how Grumbleton's version went]. */
const NEWS_EN = {
  win: ['I won {what} together with {who}!', 'I heard it from {teller}: you won {what} together with {who}. Well done, both!', 'Is it true? They say {who} and you won {what} against a hundred pirates! ...Oh. It was Grumbleton who told me.'],
  built: ['We built a {what}!', 'I heard it from {teller}: you have built a {what} with your friends!', 'They say you have built a {what} as tall as the clouds! ...Oh. It was Grumbleton who told me.'],
  letter: ['I got a letter from {who}!', '{who} writes to you, I hear. I got it from {teller}. A real letter! People should do that more.', 'They say {who} sent you a letter in a bottle, by whale! ...Oh. It was Grumbleton who told me.'],
  fish: ['I caught a new fish: {fish}!', 'I heard it from {teller}: a new fish on your hook, {fish}!', 'They say your fish was as long as the pier! {fish}, was it? ...Oh. It was Grumbleton who told me.'],
  record: ['I got {n} in {game}!', 'I heard it from {teller}: {n} in {game}! Is it hard?', 'They say you got a million in {game}! ...{n}? Oh. It was Grumbleton who told me.'],
  harvest: ['I harvested the whole field!', 'I heard it from {teller}: the whole field, in one day!', 'They say you harvested a pumpkin with stairs in it! ...Oh. It was Grumbleton who told me.'],
  trophy: ['I got something new for the shelf: {item}!', 'I heard it from {teller}: there is something new on your shelf. {item}, was it?', 'They say your shelf fell down under all the gold! ...Oh. It was Grumbleton who told me.'],
};
const NEWS_NO = {
  win: ['Jeg vant {what} sammen med {who}!', 'Jeg hørte det av {teller}: du vant {what} sammen med {who}. Godt gjort, begge to!', 'Er det sant? De sier at {who} og du vant {what} mot hundre pirater! ...Å. Det var Grumbleton som fortalte det.'],
  built: ['Vi har bygd {what}!', 'Jeg hørte det av {teller}: du har bygd {what} sammen med vennene dine!', 'De sier at dere har bygd {what} helt opp til skyene! ...Å. Det var Grumbleton som fortalte det.'],
  letter: ['Jeg fikk brev fra {who}!', '{who} skriver til deg, hører jeg. Jeg har det fra {teller}. Et ordentlig brev! Det burde folk gjøre oftere.', 'De sier at {who} sendte deg flaskepost med hval! ...Å. Det var Grumbleton som fortalte det.'],
  fish: ['Jeg fikk en ny fisk: {fish}!', 'Jeg hørte det av {teller}: en ny fisk på kroken, {fish}!', 'De sier at fisken din var så lang som brygga! {fish}, var det det? ...Å. Det var Grumbleton som fortalte det.'],
  record: ['Jeg fikk {n} i {game}!', 'Jeg hørte det av {teller}: {n} i {game}! Er det vanskelig?', 'De sier at du fikk en million i {game}! ...{n}? Å. Det var Grumbleton som fortalte det.'],
  harvest: ['Jeg høstet hele åkeren!', 'Jeg hørte det av {teller}: hele åkeren, på én dag!', 'De sier at du høstet et gresskar med trapp i! ...Å. Det var Grumbleton som fortalte det.'],
  trophy: ['Jeg har fått noe nytt på hylla: {item}!', 'Jeg hørte det av {teller}: det står noe nytt på hylla di. {item}, var det det?', 'De sier at hylla di falt ned av alt gullet! ...Å. Det var Grumbleton som fortalte det.'],
};

/** How each takes your news: [two for what they care most about, two for the rest]. */
const TAKE_EN = {
  hazel: ['Oh, my dear! Sit down and tell me all of it, from the start!', 'That warms an old heart more than soup does.', 'Look at you! I leave you alone for one day...', 'Well, well. And you ate properly too?'],
  rosa: ['No! Really? I will put up a sign in the window!', 'This calls for cake. Most things do, but this does.', 'Good news sells better than pumpkins.', 'I will tell only the customers. So: everybody.'],
  bram: ['Hm! That goes into the log book. In ink.', 'Many years I have looked out from that tower, and that is a good one.', 'Hm. Not bad. Not bad at all.', 'I saw something was going on. The gulls were restless.'],
  grumbleton: ['HEE HEE! I must tell everyone! I will only make it a LITTLE bigger!', 'By my tickle feather! That is the best story since the whale!', 'Hee! And was there treasure in it? There will be, when I tell it!', 'Hee hee! I like the part you have not told me yet!'],
  pip: ['Whoa! That deserves a rocket! Do I have a rocket? I have half a rocket!', 'I am writing that down. In the box marked GREAT.', 'Neat! What happens if you do it upside down?', 'Interesting! And did anything explode?'],
  mumble: ['Mrrm! Mumble happy. This is Mumble\'s happy face. Yes. This one.', 'Mrrm. Good. Tell again. Slow.', 'Mrrm. Big. Good.', 'Mumble tells nobody. Mumble tells one worm.'],
  hoot: ['Hoo! That must be written down, with the date and the hour!', 'Remarkable! In all my books there are only two like it.', 'Hoo. Curious. I shall think about it until Thursday.', 'Is that so? And did you take notes?'],
};
const TAKE_NO = {
  hazel: ['Å, kjære deg! Sett deg ned og fortell alt sammen, fra begynnelsen!', 'Det varmer et gammelt hjerte mer enn suppe.', 'Se på deg! Så lar jeg deg være alene én dag...', 'Ser man det. Og du har spist ordentlig også?'],
  rosa: ['Nei! Er det sant? Det henger jeg opp i vinduet!', 'Dette krever kake. Det gjør det meste, men dette gjør det.', 'Gode nyheter selger bedre enn gresskar.', 'Jeg sier det bare til kundene. Altså: til alle.'],
  bram: ['Hm! Det skal inn i loggboka. Med blekk.', 'I mange år har jeg sett ut fra det tårnet, og den der er god.', 'Hm. Ikke dårlig. Slett ikke dårlig.', 'Jeg så at noe var på gang. Måkene var urolige.'],
  grumbleton: ['HIHI! Dette må jeg fortelle alle! Jeg skal bare gjøre det LITT større!', 'Ved kilefjæra mi! Det er den beste historien siden hvalen!', 'Hihi! Og var det en skatt med? Det blir det når jeg forteller den!', 'Hihihi! Jeg liker den delen du ikke har fortalt ennå!'],
  pip: ['Wow! Det fortjener en rakett! Har jeg en rakett? Jeg har en halv rakett!', 'Det skriver jeg ned. I esken der det står KJEMPEBRA.', 'Kult! Hva skjer om du gjør det opp ned?', 'Interessant! Var det noe som eksploderte?'],
  mumble: ['Mrrm! Mumle glad. Dette er det glade fjeset til Mumle. Ja. Dette.', 'Mrrm. Bra. Fortell en gang til. Sakte.', 'Mrrm. Stort. Bra.', 'Mumle sier det ikke til noen. Mumle sier det til én mark.'],
  hoot: ['Hu! Det må skrives ned, med dato og klokkeslett!', 'Bemerkelsesverdig! I alle bøkene mine finnes det bare to maken.', 'Hu. Merkelig. Jeg skal tenke på det til torsdag.', 'Sier du det? Og tok du notater?'],
};

/** Disagreements: [A, B, [your three answers], [[A, B] to each]]. */
const DEBATE_EN = {
  waffle: ['Pancakes are better than waffles.', 'Never! Waffles have pockets for the jam.', ['Pancakes', 'Waffles', 'Both, on top of each other'], [['Ha! Somebody with taste!', 'Hmph. No jam for you two.'], ['Betrayed. Over breakfast.', 'Pockets! I told you!'], ['On top of... oh.', 'That is the smartest thing said on this island all week.']]],
  bump: ['Something went BUMP on my roof last night.', 'A gull. Or a very small giant.', ['It was a gull', 'It was a giant', 'It was me'], [['Then it was a gull with boots on.', 'I will leave out some socks for it.'], ['I knew it! I am locking the pantry.', 'Small giants are mostly polite.'], ['YOU? What were you doing on my roof?', 'Never explain. That is what makes it good.']]],
  rain: ['Rain is the best weather there is.', 'You are wet, and you are wrong.', ['Rain', 'Sun', 'First rain, then sun'], [['See? Two against one, and we have boots.', 'Then I will stand here and be dry. Alone.'], ['Sun! What is there to splash in?', 'Thank you. Finally, someone with dry socks.'], ['Then you get a rainbow...', '...and both of us are right. I hate that.']]],
  lose: ['I lost at cards yesterday. I do not like to lose.', 'Nobody does. That is why it is fun to win.', ['Play again at once', 'Be cross first', 'Laugh about it'], [['Yes! Now! Where are the cards?', 'Under your hat. Where you hid them.'], ['May I? How long?', 'Until the soup is ready. Then it is over.'], ['Ha! ...Ha. Oh, it does help.', 'You lost to a hat. It was very funny.']]],
  brave: ['Is it brave to do something if you are not scared of it?', 'Of course! You did it, didn\'t you?', ['You must be scared first', 'Brave is brave', 'Asking for help is brave'], [['That is what I think too. Then I am brave every single day.', 'I was not scared of anything. So I am... not brave? Oh no.'], ['Hm. Then I was brave when I ate the soup.', 'Very. I saw the soup.'], ['I had not thought of that one.', 'Neither had I. Could you help me think about it?']]],
  bigfish: ['If you catch a huge fish, do you keep it?', 'I let it go, and tell everybody it was bigger.', ['Keep it', 'Let it go', 'Take a photo'], [['Exactly. Soup for a week!', 'Poor soup.'], ['But then you have nothing!', 'You have a story. It does not even smell.'], ['Both the fish AND the story!', 'And now I cannot say it was bigger. Hm.']]],
  secret: ['If a friend tells you a secret, may you tell one person?', 'Just one? That hardly counts!', ['No', 'Yes, one', 'If somebody could get hurt'], [['That is what I think. A secret has only one door.', 'Then I must go and ask one person to forget something.'], ['Hm! Then I know who does not get to know about the cake.', 'What cake? Wait. WHAT CAKE?'], ['Yes. Then you tell a grown-up, at once.', 'That one is not gossip. That is being a friend.']]],
  nap: ['It is allowed to sleep in the middle of the day.', 'And waste all that sun?', ['Sleep', 'Be outside', 'Sleep outside'], [['Thank you. I will celebrate with a nap.', 'I will hum. Loudly.'], ['You two can be outside FOR me.', 'Come! There is a lot of outside left today!'], ['In the hammock...', '...in the sun. We should ask you more often.']]],
};
const DEBATE_NO = {
  waffle: ['Pannekaker er bedre enn vafler.', 'Aldri! Vafler har lommer til syltetøyet.', ['Pannekaker', 'Vafler', 'Begge, oppå hverandre'], [['Ha! En med smak!', 'Hmpf. Ikke noe syltetøy på dere to.'], ['Forrådt. Over frokosten.', 'Lommer! Jeg sa det jo!'], ['Oppå... å.', 'Det er det lureste noen har sagt på denne øya hele uka.']]],
  bump: ['Noe sa DUNK på taket mitt i natt.', 'En måke. Eller en veldig liten kjempe.', ['Det var en måke', 'Det var en kjempe', 'Det var meg'], [['Da var det en måke med støvler på.', 'Jeg skal legge ut noen sokker til den.'], ['Jeg visste det! Nå låser jeg spiskammeret.', 'Små kjemper er stort sett høflige.'], ['DEG? Hva gjorde du på taket mitt?', 'Aldri forklar. Det er det som gjør det bra.']]],
  rain: ['Regn er det beste været som finnes.', 'Du er våt, og du tar feil.', ['Regn', 'Sol', 'Først regn, så sol'], [['Ser du? To mot én, og vi har støvler.', 'Da står jeg her og er tørr. Alene.'], ['Sol! Hva skal man plaske i da?', 'Takk. Endelig en med tørre sokker.'], ['Da får du regnbue...', '...og begge har rett. Det liker jeg ikke.']]],
  lose: ['Jeg tapte i kort i går. Jeg liker ikke å tape.', 'Det gjør ingen. Det er derfor det er gøy å vinne.', ['Spill igjen med en gang', 'Vær sur først', 'Le av det'], [['Ja! Nå! Hvor er kortene?', 'Under hatten din. Der du gjemte dem.'], ['Får jeg lov? Hvor lenge?', 'Til suppa er klar. Da er det over.'], ['Ha! ...Ha. Å, det hjelper faktisk.', 'Du tapte mot en hatt. Det var veldig morsomt.']]],
  brave: ['Er det modig å gjøre noe hvis du ikke er redd for det?', 'Selvfølgelig! Du gjorde det jo!', ['Du må være redd først', 'Modig er modig', 'Å be om hjelp er modig'], [['Det synes jeg også. Da er jeg modig hver eneste dag.', 'Jeg var ikke redd for noe. Så jeg er... ikke modig? Å nei.'], ['Hm. Da var jeg modig da jeg spiste suppa.', 'Veldig. Jeg så suppa.'], ['Den hadde jeg ikke tenkt på.', 'Ikke jeg heller. Kan du hjelpe meg å tenke på det?']]],
  bigfish: ['Hvis du får en kjempestor fisk, beholder du den?', 'Jeg slipper den fri, og sier til alle at den var større.', ['Behold den', 'Slipp den fri', 'Ta bilde'], [['Nettopp. Suppe i en uke!', 'Stakkars suppe.'], ['Men da har du jo ingenting!', 'Du har en historie. Den lukter ikke engang.'], ['Både fisken OG historien!', 'Og nå kan jeg ikke si at den var større. Hm.']]],
  secret: ['Hvis en venn forteller deg en hemmelighet, kan du si det til én?', 'Bare én? Det teller jo nesten ikke!', ['Nei', 'Ja, én', 'Hvis noen kan bli skadet'], [['Det synes jeg også. En hemmelighet har bare én dør.', 'Da må jeg gå og be én person om å glemme noe.'], ['Hm! Da vet jeg hvem som ikke får vite om kaka.', 'Hvilken kake? Vent. HVILKEN KAKE?'], ['Ja. Da sier du det til en voksen, med en gang.', 'Det er ikke sladder. Det er å være en venn.']]],
  nap: ['Det er lov å sove midt på dagen.', 'Og kaste bort all den sola?', ['Sov', 'Vær ute', 'Sov ute'], [['Takk. Det feirer jeg med en lur.', 'Jeg skal nynne. Høyt.'], ['Dere to kan være ute FOR meg.', 'Kom! Det er mye ute igjen i dag!'], ['I hengekøya...', '...i sola. Vi burde spørre deg oftere.']]],
};

/** How they end it when nobody says anything (each its own way). */
const LET_EN = {
  waffle: 'I am going home to make both. For science.',
  bump: 'I will leave the ladder out tonight. Then we will know.',
  rain: 'Look, a cloud. It could go either way.',
  lose: 'Same time tomorrow? I will bring the cards. And a hat.',
  brave: 'I will think about it tonight. In the dark. On purpose.',
  bigfish: 'First we have to catch one.',
  secret: 'Forget I asked. No, wait. Do not tell anybody I asked.',
  nap: 'I had an answer to that, but I fell asleep.',
};
const LET_NO = {
  waffle: 'Jeg går hjem og lager begge deler. For vitenskapen.',
  bump: 'Jeg lar stigen stå ute i natt. Så får vi vite det.',
  rain: 'Se, en sky. Den kan gå begge veier.',
  lose: 'Samme tid i morgen? Jeg tar med kortene. Og en hatt.',
  brave: 'Jeg skal tenke på det i natt. I mørket. Med vilje.',
  bigfish: 'Først må vi få en.',
  secret: 'Glem at jeg spurte. Nei, vent. Ikke si til noen at jeg spurte.',
  nap: 'Jeg hadde et svar på det, men jeg sovnet.',
};

export const ASK_KEYS = Object.keys(ASK_EN), DEBATES = Object.keys(DEBATE_EN);

function flat(ask, news, take, debate) {
  const out = {};
  for (const [k, [q, a, r, l]] of Object.entries(ask)) { out[`sm.q.${k}`] = q; a.forEach((x, i) => { out[`sm.a.${k}.${i}`] = x; }); r.forEach((x, i) => { out[`sm.r.${k}.${i}`] = x; }); l.forEach((x, i) => { out[`sm.l.${k}.${i}`] = x; }); }
  for (const [k, [n, g, x]] of Object.entries(news)) { out[`sm.n.${k}`] = n; out[`sm.g.${k}`] = g; out[`sm.x.${k}`] = x; }
  for (const [k, l] of Object.entries(take)) l.forEach((x, i) => { out[`sm.t.${k}.${i}`] = x; });
  for (const [k, [a, b, c, r]] of Object.entries(debate)) { out[`vc.d.${k}.1`] = a; out[`vc.d.${k}.2`] = b; c.forEach((x, i) => { out[`sm.d.${k}.${i}`] = x; }); r.forEach((q, i) => { out[`sm.d.${k}.${i}.a`] = q[0]; out[`sm.d.${k}.${i}.b`] = q[1]; }); }
  return out;
}

addStrings({
  en: {
    ...flat(ASK_EN, NEWS_EN, TAKE_EN, DEBATE_EN), ...Object.fromEntries(Object.entries(LET_EN).map(([k, v]) => [`sm.d.${k}.x`, v])),
    'sm.ask.1': 'And you? Anything new with you?', 'sm.ask.2': 'You look like somebody with something to tell.', 'sm.ask.3': 'Tell me something. I have talked enough.', 'sm.nothing': 'Nothing today',
    'sm.join': '[B] say what you think', 'sm.say': 'What do you say, {name}?',
    'sm.b.fire': 'campfire', 'sm.b.stage': 'stage', 'sm.b.tree': 'treehouse', 'sm.b.bridge': 'bridge',
  },
  no: {
    ...flat(ASK_NO, NEWS_NO, TAKE_NO, DEBATE_NO), ...Object.fromEntries(Object.entries(LET_NO).map(([k, v]) => [`sm.d.${k}.x`, v])),
    'sm.ask.1': 'Og du? Noe nytt hos deg?', 'sm.ask.2': 'Du ser ut som en som har noe å fortelle.', 'sm.ask.3': 'Fortell meg noe. Jeg har snakket nok.', 'sm.nothing': 'Ingenting i dag',
    'sm.join': '[B] si hva du mener', 'sm.say': 'Hva sier du, {name}?',
    'sm.b.fire': 'et bål', 'sm.b.stage': 'en scene', 'sm.b.tree': 'en trehytte', 'sm.b.bridge': 'ei bru',
  },
});
