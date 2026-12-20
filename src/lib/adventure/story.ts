import type { FrogTraitId } from '@/lib/frogTraits';

export const STORY_TRAIT_GAIN = 1.2;

export type StoryChoiceId = 'a' | 'b';

export type StoryChoice = {
  id: StoryChoiceId;
  label: string;
  trait: FrogTraitId;
  reaction: string;
  next: string;
};

export type StoryEpisode = {
  id: string;
  hint: string;
  teaser: string;
  story: string;
  question: string;
  choices: [StoryChoice, StoryChoice];
};

export type StoryPick = { episode: string; choice: StoryChoiceId };

export const TRAIN_STORY: StoryEpisode[] = [
  {
    id: 'train-01',
    hint: "That's a very long beak.",
    teaser: "I met my match.",
    story: "A heron sat in my window seat. I tried to tell her with my eyes. A whole field of cows went by while we stared.",
    question: "What would you do next time?",
    choices: [
      {
        id: 'a',
        label: "Hold my ground",
        trait: 'confidence',
        reaction: "I can do that. I might even use words.",
        next: "I looked the heron in the eye and asked for my seat. She scooted over. Turns out we both fit.",
      },
      {
        id: 'b',
        label: "Pick another seat",
        trait: 'security',
        reaction: "I do like the aisle. That's where the biscuits go by.",
        next: "I took the aisle this time. The heron leaned all the way across it to show me a calf.",
      },
    ],
  },
  {
    id: 'train-02',
    hint: "Our conductor leaves a trail.",
    teaser: "I timed a snail.",
    story: "Our conductor was a snail. By the time he'd checked my ticket, the beetle behind me had sighed eleven times. I nearly joined in.",
    question: "What helps you wait?",
    choices: [
      {
        id: 'a',
        label: "Remember he's doing his best",
        trait: 'compassion',
        reaction: "He did take care to punch a little heart in mine.",
        next: "I thanked the snail for taking his time. He showed me the tiny stars he cuts for night trains.",
      },
      {
        id: 'b',
        label: "Figure out how long it'll take",
        trait: 'logic',
        reaction: "A little arithmetic would give my brain something to chew on.",
        next: "I counted seats and stops for the beetle. He set his watch by my estimate. We were off by one sigh.",
      },
    ],
  },
  {
    id: 'train-03',
    hint: "Is that luggage humming?",
    teaser: "My seat hummed.",
    story: "A little suitcase hummed under my seat the whole way. When I hummed back, something inside changed key.",
    question: "If I meet its owner, what should I try?",
    choices: [
      {
        id: 'a',
        label: "Ask for a peek inside",
        trait: 'curiosity',
        reaction: "Oh good. I've been dying to know who sang the high bit.",
        next: "A moth opened her case for me. A dozen sleepy fireflies blinked in harmony. I knew that tune!",
      },
      {
        id: 'b',
        label: "Take it to the conductor",
        trait: 'security',
        reaction: "I'd want my bag somewhere safe too. Mine has my good socks.",
        next: "I gave the case to the snail. Its owner, a moth, thanked us with a firefly concert right there on his hat.",
      },
    ],
  },
  {
    id: 'train-04',
    hint: "It's getting dark up ahead.",
    teaser: "I froze in the tunnel.",
    story: "The lights went out in a tunnel. A little tadpole two rows back started crying. I wanted to help, but I froze until we were out.",
    question: "What could I try next time?",
    choices: [
      {
        id: 'a',
        label: "Sit beside them",
        trait: 'compassion',
        reaction: "I don't have to find the perfect words. I could just be there.",
        next: "In the tunnel I sat beside the tadpole. We held hands all the way through. I think it helped us both.",
      },
      {
        id: 'b',
        label: "Sing something silly",
        trait: 'confidence',
        reaction: "I know a song about a fly in a pie. I can almost hit the last note.",
        next: "I sang my pie song in the tunnel. The tadpole stopped crying. Three other passengers started.",
      },
    ],
  },
  {
    id: 'train-05',
    hint: "These seats are very soft…",
    teaser: "I missed my stop.",
    story: "I woke up three stops late with a leaf stuck to my cheek. The sign said Buttercup. I'd never been there. I felt lost and a little bit lucky.",
    question: "Which feeling would you follow?",
    choices: [
      {
        id: 'a',
        label: "Curiosity. Have a look around.",
        trait: 'curiosity',
        reaction: "Maybe a wrong stop could be a place I like going.",
        next: "I left time to explore Buttercup. There's a library inside a log. I got a card!",
      },
      {
        id: 'b',
        label: "Relief. Get straight back home.",
        trait: 'resilience',
        reaction: "Yes. Sometimes getting back on track is plenty for one day.",
        next: "I set an alarm for the ride home. I woke up right on time, along with most of carriage four.",
      },
    ],
  },
  {
    id: 'train-06',
    hint: "I smell cricket cookies.",
    teaser: "One cookie. Two friends.",
    story: "The heron and I reached for the last cricket cookie at the same time. While we were being terribly polite, the cart rolled away.",
    question: "How should we settle it next time?",
    choices: [
      {
        id: 'a',
        label: "Half each",
        trait: 'compassion',
        reaction: "I'd like having someone to eat with. Even if I get the half with fewer legs.",
        next: "We split the last cookie. The heron broke it with her beak and slid the bigger bit to me.",
      },
      {
        id: 'b',
        label: "Flip a pebble for it",
        trait: 'logic',
        reaction: "A fair chance. I'll need a pebble with two different sides.",
        next: "We flipped a pebble. It landed on its edge in the icing. The ladybird declared a draw.",
      },
    ],
  },
  {
    id: 'train-07',
    hint: "I think it's raining inside.",
    teaser: "I had my own raincloud.",
    story: "A drop fell through the roof onto my head every six seconds. Just my head. By the river I could tell when to blink.",
    question: "How do you handle a day like that?",
    choices: [
      {
        id: 'a',
        label: "Find the funny bit",
        trait: 'resilience',
        reaction: "Six seconds is just enough time to introduce the next drop.",
        next: "I announced each drip like a circus act. The beetle stayed for the encore, under his umbrella.",
      },
      {
        id: 'b',
        label: "Find a fix",
        trait: 'logic',
        reaction: "That tea tin under the cart suddenly looks very useful.",
        next: "I put a tin under the leak. Dry head! Then the crickets asked if I'd play percussion.",
      },
    ],
  },
  {
    id: 'train-08',
    hint: "Where did the shore go?",
    teaser: "I wish you'd seen it.",
    story: "We passed a lake so wide the sky seemed to start under the train. Everyone else was asleep. I pressed my nose to the glass until it hurt.",
    question: "What do you do when you see something beautiful?",
    choices: [
      {
        id: 'a',
        label: "Tell everyone right away",
        trait: 'confidence',
        reaction: "I want to be there when someone else sees it for the first time.",
        next: "I woke the others for the lake. The snail saw his first rainbow upside down.",
      },
      {
        id: 'b',
        label: "Keep a little of it for yourself",
        trait: 'security',
        reaction: "I like that. A whole lake I can visit just by closing my eyes.",
        next: "I watched the lake quietly again. This time I noticed the little moon riding along in it.",
      },
    ],
  },
  {
    id: 'train-09',
    hint: "One light's moving on its own.",
    teaser: "I lost a tiny light.",
    story: "The moth dozed off while I watched her fireflies. One slipped out. By the time it flew back, I'd checked inside both my shoes.",
    question: "What would make you feel better next time?",
    choices: [
      {
        id: 'a',
        label: "Keep looking until I find it",
        trait: 'resilience',
        reaction: "I can be patient. There are only so many shoes on a train.",
        next: "I followed the runaway glow all the way to the tea cart. Little Trouble likes to sleep in the sugar bowl.",
      },
      {
        id: 'b',
        label: "Wake her and tell her",
        trait: 'confidence',
        reaction: "Admitting I lost one sounds scary. Less scary than looking alone, though.",
        next: "I woke the moth when a light went missing. She called out “Trouble!” and it flew straight to her.",
      },
    ],
  },
  {
    id: 'train-10',
    hint: "There's a dot past the last stop.",
    teaser: "I found a mystery.",
    story: "The map ended in a little blue dot. Every other stop had a name. Somebody had rubbed the paper thin right there with a fingertip.",
    question: "Where would you start looking for answers?",
    choices: [
      {
        id: 'a',
        label: "Ask around",
        trait: 'curiosity',
        reaction: "I bet everyone has a different story about that dot.",
        next: "I asked six passengers about the dot. I got seven answers. The heron changed her mind halfway through.",
      },
      {
        id: 'b',
        label: "Count the stops",
        trait: 'logic',
        reaction: "If I know when to look up, maybe I can see it for myself.",
        next: "I counted the stops. After the last bell there was one extra little ding, right by the reeds.",
      },
    ],
  },
  {
    id: 'train-11',
    hint: "Someone's clutching a ticket.",
    teaser: "I know that look.",
    story: "A toad curled up in my seat with a brand new ticket clutched in both hands. I remembered how big the train had looked on my first ride.",
    question: "What helps you in a new place?",
    choices: [
      {
        id: 'a',
        label: "A little space to settle in",
        trait: 'compassion',
        reaction: "I'd like him to know he can keep that seat as long as he needs.",
        next: "I left the toad the whole window seat. By the next stop he'd unfolded enough to wave at me.",
      },
      {
        id: 'b',
        label: "Someone familiar nearby",
        trait: 'security',
        reaction: "I can sit across from him. I'm quite a familiar shade of green.",
        next: "I sat near the toad. He moved one seat closer at every stop until our knees touched.",
      },
    ],
  },
  {
    id: 'train-12',
    hint: "Quite a pile of leaves out there.",
    teaser: "We had two hours to spare.",
    story: "Leaves blocked the track for two hours. The station had one bench, a locked door and a very busy line of ants. My feet got restless.",
    question: "What do you like to do with unexpected free time?",
    choices: [
      {
        id: 'a',
        label: "Explore a bit",
        trait: 'curiosity',
        reaction: "Those ants seemed to know somewhere worth going.",
        next: "During another delay I followed the ants around the station. Wild strawberries! I saved a seat for them on the way back.",
      },
      {
        id: 'b',
        label: "Let the time pass",
        trait: 'resilience',
        reaction: "It would feel nice to have nowhere else to be for a while.",
        next: "I spent the wait on the bench. By the end, a sparrow had decided I was part of it.",
      },
    ],
  },
  {
    id: 'train-13',
    hint: "The snail's looking for a helper.",
    teaser: "I got to wear the hat!",
    story: "The snail let me try his ticket punch. I made one perfect star. In the brim of his hat. He still asked if I'd help again.",
    question: "How would you approach another shift?",
    choices: [
      {
        id: 'a',
        label: "Take on the whole carriage",
        trait: 'confidence',
        reaction: "He trusts me with forty tickets. Maybe I can trust myself with two hands.",
        next: "I punched every ticket in carriage four. The snail gave me a hat with a star-shaped hole. My size.",
      },
      {
        id: 'b',
        label: "Ask for a lesson first",
        trait: 'logic',
        reaction: "There must be a way to aim that thing without closing one eye.",
        next: "The snail taught me to line up the corners. My stars came out in a row like a tiny constellation.",
      },
    ],
  },
  {
    id: 'train-14',
    hint: "We're slowing down by the reeds.",
    teaser: "We found the blue dot.",
    story: "We finally reached the dot on the map. One still pond, one warm rock. I sat there until the whistle blew. The stop still needed a name.",
    question: "Which name feels right to you?",
    choices: [
      {
        id: 'a',
        label: "Far Enough",
        trait: 'resilience',
        reaction: "I like hearing that I've come far enough. I forget sometimes.",
        next: "I wrote Far Enough on a scrap of map. The beetle saw it and took his first afternoon off in years.",
      },
      {
        id: 'b',
        label: "Home Too",
        trait: 'security',
        reaction: "I didn't know you could miss home and feel at home somewhere else.",
        next: "I showed the toad my name for the pond, Home Too. He brought a little mat for the rock.",
      },
    ],
  },
  {
    id: 'train-15',
    hint: "What's that pencil tied to?",
    teaser: "There's a talent show!",
    story: "A notice went up for talent night in carriage four. I held the sign-up pencil so long I left a little green dent in it. The page stayed blank.",
    question: "How do you find the nerve to join in?",
    choices: [
      {
        id: 'a',
        label: "Be the first to put my name down",
        trait: 'confidence',
        reaction: "Someone has to make that first mark. My name's quite short.",
        next: "I signed up first. When I turned around, there was a queue behind me. Even the pencil looked relieved.",
      },
      {
        id: 'b',
        label: "See who's joining first",
        trait: 'logic',
        reaction: "Knowing who I'll be up there with would settle my stomach.",
        next: "I checked the list and signed up beside the crickets. They've offered me a drumroll.",
      },
    ],
  },
  {
    id: 'train-16',
    hint: "Can you juggle on a train?",
    teaser: "My teacup survived.",
    story: "I tried juggling two pebbles while balancing a teacup and croaking. The cup survived. The tea ended up in my pockets.",
    question: "Which part would you want to see on stage?",
    choices: [
      {
        id: 'a',
        label: "Something I've never tried before",
        trait: 'curiosity',
        reaction: "Maybe I could make music with the cup. Once I've dried off.",
        next: "I tapped a tune on three teacups. The ladybird poured a little tea into the high one to tune it.",
      },
      {
        id: 'b',
        label: "A good old-fashioned croak",
        trait: 'security',
        reaction: "That's the one thing I can do even when my knees wobble.",
        next: "I tried my deepest croak in the empty carriage. A frog across the river answered in the same key.",
      },
    ],
  },
  {
    id: 'train-17',
    hint: "Is that whistle coming from a nose?",
    teaser: "My friend has a gift.",
    story: "The toad told me he had no talent. Then he whistled a whole waltz through one nostril while tying his shoe.",
    question: "How could I help him believe in it?",
    choices: [
      {
        id: 'a',
        label: "Tell him that's an act all by itself",
        trait: 'compassion',
        reaction: "I'd pay good crumbs to hear that waltz again. He should know that.",
        next: "I told the toad how much I loved his waltz. He signed up under “Solo Nose.”",
      },
      {
        id: 'b',
        label: "Offer to go on with him",
        trait: 'security',
        reaction: "Two nervous frogs might make one quite brave duet.",
        next: "I offered to join the toad. We practised taking a bow together and bumped heads on the way up.",
      },
    ],
  },
  {
    id: 'train-18',
    hint: "Rehearsal sounds loud today.",
    teaser: "I forgot the whole act.",
    story: "Halfway through rehearsal my mind went blank. I bowed to an empty seat and walked into the curtain. I could feel my ears getting hot.",
    question: "What helps after a rough first try?",
    choices: [
      {
        id: 'a',
        label: "Go again while I'm still there",
        trait: 'resilience',
        reaction: "I want another ending to remember besides the curtain.",
        next: "I tried the act twice in a row. The second time the heron clapped so hard she dropped a feather.",
      },
      {
        id: 'b',
        label: "Take it apart and find the snag",
        trait: 'logic',
        reaction: "It was right after the whistle. Maybe that's a clue.",
        next: "I rehearsed through three station whistles. Now I use the noise as my cue for the next bit.",
      },
    ],
  },
  {
    id: 'train-19',
    hint: "Twelve pages for one song?",
    teaser: "I met the band.",
    story: "The cricket band played so fast their music slid off the stand. They finished the song staring at page one. It had twelve pages.",
    question: "What sounds fun about helping a band?",
    choices: [
      {
        id: 'a',
        label: "Turning pages for them",
        trait: 'compassion',
        reaction: "I love the idea of having my own small part in a big sound.",
        next: "I turned all twelve pages for the crickets. At the end they made room for me in the band photo.",
      },
      {
        id: 'b',
        label: "Learning how the song works",
        trait: 'curiosity',
        reaction: "I've been wondering how six crickets all know when to stop.",
        next: "I asked about the last note. Turns out they all watch the smallest cricket's left eyebrow.",
      },
    ],
  },
  {
    id: 'train-20',
    hint: "My nose is glowing.",
    teaser: "Trouble picked me.",
    story: "Trouble, the little firefly, landed on my nose every time I rehearsed. When I bowed, she flashed twice. I think she wanted top billing.",
    question: "Would you want company in the spotlight?",
    choices: [
      {
        id: 'a',
        label: "See what she can do",
        trait: 'curiosity',
        reaction: "A light that knows the steps could make quite a dance partner.",
        next: "I let Trouble lead rehearsal. She wrote my name in light, backwards, for everyone outside the train.",
      },
      {
        id: 'b',
        label: "Keep the act solo",
        trait: 'confidence',
        reaction: "I want to know what it feels like to hold a room on my own.",
        next: "I asked Trouble for a solo run. She watched from the front row, flashing her applause.",
      },
    ],
  },
  {
    id: 'train-21',
    hint: "Something gold in the prize box…",
    teaser: "I got a bit competitive.",
    story: "The snail unveiled a golden ticket punch for the talent show winner. I caught myself practising my acceptance speech in the window.",
    question: "What would you be looking forward to most?",
    choices: [
      {
        id: 'a',
        label: "Going for gold",
        trait: 'confidence',
        reaction: "I do want to win. It feels good to say that out loud.",
        next: "I practised my hardest bit until I got it right. I even managed a bow without checking who was watching.",
      },
      {
        id: 'b',
        label: "Having a good time",
        trait: 'security',
        reaction: "I miss laughing through rehearsals. I want that bit back.",
        next: "I rehearsed with the toad for fun. We spent half the ride trying to make each other miss a note.",
      },
    ],
  },
  {
    id: 'train-22',
    hint: "That's a lot of tiny print.",
    teaser: "I tried so hard to stay awake.",
    story: "The beetle read the entire timetable for his act. I woke up somewhere between the weekday and weekend services. He asked for feedback at dinner.",
    question: "How do you give a friend a tricky review?",
    choices: [
      {
        id: 'a',
        label: "Be honest and kind",
        trait: 'compassion',
        reaction: "I really did love his station voices. I can start there.",
        next: "I told the beetle I loved his voices but got sleepy. He did his impression of me snoring. Spot on.",
      },
      {
        id: 'b',
        label: "Suggest a shorter version",
        trait: 'logic',
        reaction: "Three departures might be enough to tell a whole story.",
        next: "We cut the timetable down to three stops and a dramatic cancellation. The beetle got a laugh at the first one.",
      },
    ],
  },
  {
    id: 'train-23',
    hint: "My knees are doing a dance.",
    teaser: "Even my toes got nervous.",
    story: "Two stops before the dress rehearsal, my legs went stiff. I knew every note. My toes apparently wanted to go home.",
    question: "What helps when your body gets nervous?",
    choices: [
      {
        id: 'a',
        label: "Take a breath and start small",
        trait: 'resilience',
        reaction: "One breath, one note. That sounds small enough for my toes.",
        next: "I took a long breath and sang one tiny note. The next one came out all by itself.",
      },
      {
        id: 'b',
        label: "Tell someone I trust",
        trait: 'security',
        reaction: "I think the toad would understand. His nose shakes before a solo.",
        next: "I told the toad about my legs. We made a deal to wiggle our toes at each other before going on.",
      },
    ],
  },
  {
    id: 'train-24',
    hint: "The tea cart never stops.",
    teaser: "Someone might miss the show.",
    story: "The ladybird served tea through every rehearsal. Her cart wouldn't fit through the door to the stage. She asked me to tell her how the show went.",
    question: "How could we include her on show night?",
    choices: [
      {
        id: 'a',
        label: "Take the show to the cart",
        trait: 'compassion',
        reaction: "A little travelling stage! She deserves a front row seat.",
        next: "We did our opening numbers beside the cart. The ladybird tapped along with her best teaspoon.",
      },
      {
        id: 'b',
        label: "Give her a view with a mirror",
        trait: 'logic',
        reaction: "The mirror over the luggage rack might be just the right height.",
        next: "We angled a mirror over the cart. The ladybird saw the whole stage and caught me sneaking a biscuit.",
      },
    ],
  },
  {
    id: 'train-25',
    hint: "I can hear the audience!",
    teaser: "They called my name.",
    story: "On talent night the toad whistled and the beetle read three departures. Then they called my name. I made it through my act! The start was a blur.",
    question: "How would you start an encore?",
    choices: [
      {
        id: 'a',
        label: "Make a grand entrance",
        trait: 'confidence',
        reaction: "I fancy a leap from behind the curtain. A small, well-aimed leap.",
        next: "I leapt out for the encore. My hat arrived a second later to its own round of applause.",
      },
      {
        id: 'b',
        label: "Wave to friends first",
        trait: 'security',
        reaction: "One friendly face would make that whole crowd feel smaller.",
        next: "I waved to the toad before the encore. Forty little waves came back. I remember every second this time.",
      },
    ],
  },
  {
    id: 'train-26',
    hint: "The judges have an envelope.",
    teaser: "My prize came in a bag.",
    story: "The crickets won the golden punch. I came second and got a paper bag full of cake crumbs. I felt proud and a bit disappointed at the same time.",
    question: "What would you want to do with a prize like mine?",
    choices: [
      {
        id: 'a',
        label: "Keep it as a reminder",
        trait: 'resilience',
        reaction: "I got on that stage. I want to remember how much that took.",
        next: "I pinned the empty prize bag over my seat. A little frog asked for my autograph on hers.",
      },
      {
        id: 'b',
        label: "Share it with the others",
        trait: 'compassion',
        reaction: "There are enough crumbs for every friend who helped me get up there.",
        next: "I shared my prize with the band. The smallest cricket made a whole layer cake out of three crumbs.",
      },
    ],
  },
  {
    id: 'train-27',
    hint: "Is that snow on the glass?",
    teaser: "The heater gave up.",
    story: "The first snow covered every window. Our heater made one hopeful click and went quiet. My toes tucked themselves under each other.",
    question: "What's your first move on a cold morning?",
    choices: [
      {
        id: 'a',
        label: "Get moving",
        trait: 'resilience',
        reaction: "I still remember a few steps from talent night. So do my toes.",
        next: "I led a little warm-up in the aisle. By stop three even the snail was doing star jumps. Just the one.",
      },
      {
        id: 'b',
        label: "Find out what's wrong",
        trait: 'logic',
        reaction: "I'm curious about that click. I'll ask the conductor.",
        next: "The snail and I traced the click to a loose dial. He sent a drawing to the repair crew, complete with shivering frog.",
      },
    ],
  },
  {
    id: 'train-28',
    hint: "There's wool rolling down the aisle.",
    teaser: "We're all getting one scarf.",
    story: "The moth started knitting one long scarf for all forty seats. By the end of the ride she'd reached seat three. I was in seat thirty-nine.",
    question: "What would you like to try with her?",
    choices: [
      {
        id: 'a',
        label: "Learn a stitch",
        trait: 'curiosity',
        reaction: "I like being a beginner when someone's happy to teach me.",
        next: "The moth taught me to knit. My first square came out shaped like a very small country.",
      },
      {
        id: 'b',
        label: "Hold the wool for her",
        trait: 'compassion',
        reaction: "I'm good at sitting still with my arms out. For a frog.",
        next: "I held the wool while the moth knitted. She told me where every colour came from, even the odd bit of sock.",
      },
    ],
  },
  {
    id: 'train-29',
    hint: "The platform's all sparkly.",
    teaser: "The snail took a tumble.",
    story: "The snail slid on the icy platform and landed in his hat. He was fine, but he took tiny, careful steps the rest of the way.",
    question: "What kind of help would you appreciate?",
    choices: [
      {
        id: 'a',
        label: "A lift to the train",
        trait: 'compassion',
        reaction: "I'll ask first. He's very proud of how far he walks.",
        next: "I offered the snail a lift. He rode on my shoulder and whispered “faster” the whole way.",
      },
      {
        id: 'b',
        label: "A less slippery path",
        trait: 'logic',
        reaction: "A little grit might make the walk easier for everyone.",
        next: "We sprinkled grit along the platform. The snail walked aboard on his own and left a perfect zigzag.",
      },
    ],
  },
  {
    id: 'train-30',
    hint: "The window's a drawing board.",
    teaser: "I met a royal frog.",
    story: "I drew a frog on the foggy window. The tadpole drew a much bigger frog next to mine and gave it a crown. Suddenly mine looked underdressed.",
    question: "What's your idea of a good drawing game?",
    choices: [
      {
        id: 'a',
        label: "Make the crown even bigger",
        trait: 'confidence',
        reaction: "I have plans for a crown that needs two windows.",
        next: "My crown stretched across two panes. The tadpole added a tiny door for the king to get in.",
      },
      {
        id: 'b',
        label: "Ask for a drawing lesson",
        trait: 'curiosity',
        reaction: "I wonder how they got all those points so even.",
        next: "The tadpole showed me a trick with three fingertips. We left a whole royal family on the glass.",
      },
    ],
  },
  {
    id: 'train-31',
    hint: "I can't see past that snowbank.",
    teaser: "We ran out of tea.",
    story: "A snowdrift held us between stations until dusk. The cart had only hot water left. We wrapped our hands around the cups and listened to the wind.",
    question: "What would you want on a long wait like that?",
    choices: [
      {
        id: 'a',
        label: "Someone to tell a story",
        trait: 'confidence',
        reaction: "I could tell them about the pond at the end of the line.",
        next: "I told the carriage about our secret pond. By the end everyone had added a creature. It has two dragons now.",
      },
      {
        id: 'b',
        label: "A quiet spot to get cosy",
        trait: 'security',
        reaction: "Just thinking about a warm cup and a soft seat makes my shoulders drop.",
        next: "I made a nook with my coat. The toad joined me and we watched the snow fall without saying a word.",
      },
    ],
  },
  {
    id: 'train-32',
    hint: "That ball of wool looks tiny.",
    teaser: "We ran out halfway.",
    story: "The scarf reached seat twenty just as the wool ran out. The moth kept smoothing the last row. I had a lap full of practice knots.",
    question: "How would you get us moving again?",
    choices: [
      {
        id: 'a',
        label: "Ask the whole carriage for wool",
        trait: 'confidence',
        reaction: "I forget I can ask forty people instead of solving it all myself.",
        next: "I asked for spare wool. We got six colours and one lonely striped sock. The moth loved the sock.",
      },
      {
        id: 'b',
        label: "Untangle the practice knots",
        trait: 'resilience',
        reaction: "I can try again with the same bit of wool. That's a relief.",
        next: "I worked my knots loose one by one. The last one gave us enough wool to reach the beetle's knees.",
      },
    ],
  },
  {
    id: 'train-33',
    hint: "A very prickly shadow just got on.",
    teaser: "I met a chilly traveller.",
    story: "A hedgehog boarded at the snowy stop with no ticket and no coins. She tried to hide behind a newspaper. Her spikes poked right through.",
    question: "What would help you feel welcome first?",
    choices: [
      {
        id: 'a',
        label: "Someone making room beside me",
        trait: 'compassion',
        reaction: "I'd be glad to share my seat. I'll leave a little space for the spikes.",
        next: "I slid over for the hedgehog. She lent me her newspaper. You can watch the scenery through it now.",
      },
      {
        id: 'b',
        label: "Someone speaking up for me",
        trait: 'confidence',
        reaction: "I could ask the snail about a spare ticket. He's kind about these things.",
        next: "I asked the snail about the hedgehog. He had a little book of spare fares paid for by other passengers.",
      },
    ],
  },
  {
    id: 'train-34',
    hint: "Is that a fin in the frost?",
    teaser: "We saw two different things.",
    story: "Ice grew across our window in the shape of a fish. At least the toad thought so. The beetle traced a whole railway map in it.",
    question: "What do you do when two people see different things?",
    choices: [
      {
        id: 'a',
        label: "Look for a detail they missed",
        trait: 'curiosity',
        reaction: "I want one more look at the bit they called the tail.",
        next: "I looked closer at the frost. Right where the tail split, I found a tiny set of frog footprints.",
      },
      {
        id: 'b',
        label: "Let both ideas fit",
        trait: 'security',
        reaction: "A map for fish. I'd quite like to see where it goes.",
        next: "I suggested a railway for fish. The toad drew the stations and the beetle named every single one after a worm.",
      },
    ],
  },
  {
    id: 'train-35',
    hint: "I feel a sneeze coming on…",
    teaser: "My ticket took a swim.",
    story: "I had a cold. One sneeze launched my ticket down the aisle and into the heron's tea. I was too stuffy to manage more than “sowwy.”",
    question: "What would you want to do once you felt better?",
    choices: [
      {
        id: 'a',
        label: "Give her a proper apology",
        trait: 'compassion',
        reaction: "I owe her a clear sentence and a fresh cup.",
        next: "I brought the heron tea and said sorry. She handed me a tiny paper umbrella for my ticket.",
      },
      {
        id: 'b',
        label: "Take it easy for one more ride",
        trait: 'resilience',
        reaction: "I do tend to hop back up before I'm ready.",
        next: "I took a quiet ride and rested my voice. The heron sat guard with a box of tissues.",
      },
    ],
  },
  {
    id: 'train-36',
    hint: "Why is the snow melting so fast?",
    teaser: "My snack turned into soup.",
    story: "The repair crew got the heater going. Then it wouldn't stop. By the next station my chocolate bar had become a very small hot drink.",
    question: "When plans go sideways, what comes naturally to you?",
    choices: [
      {
        id: 'a',
        label: "Find a small adjustment",
        trait: 'logic',
        reaction: "Maybe the little window latch has a halfway setting.",
        next: "The snail cracked the window for us. I found the sweet spot where my toes stayed warm and my chocolate stayed solid.",
      },
      {
        id: 'b',
        label: "Enjoy the surprise",
        trait: 'resilience',
        reaction: "Hot chocolate was a pretty good accident. I might bring a spoon.",
        next: "I brought a mug and shared melted chocolate with the toad. He ordered two more squares.",
      },
    ],
  },
  {
    id: 'train-37',
    hint: "One more seat to go!",
    teaser: "She handed me the needles.",
    story: "The scarf reached seat thirty-nine. The moth stretched her tired wings and put the needles in my hands. I'd never been trusted with the end of anything that long.",
    question: "What would make that last row special?",
    choices: [
      {
        id: 'a',
        label: "Finishing it myself",
        trait: 'confidence',
        reaction: "My stitches might wobble a bit. I think I'm ready anyway.",
        next: "I knitted the final row all by myself. The moth ran a wing over the wobbly bit and smiled.",
      },
      {
        id: 'b',
        label: "A stitch from every passenger",
        trait: 'compassion',
        reaction: "I'd love to be able to point to everyone's little piece of it.",
        next: "We passed the needles along the row. The heron made a loop big enough to tuck a biscuit in.",
      },
    ],
  },
  {
    id: 'train-38',
    hint: "We're all tucked in.",
    teaser: "Forty seats. One scarf.",
    story: "We rode under the finished scarf together. Every time someone sneezed at the front, the far end twitched. The moth fell asleep smiling.",
    question: "Which part would you want her to remember?",
    choices: [
      {
        id: 'a',
        label: "How grateful we all were",
        trait: 'compassion',
        reaction: "I want her to hear it from every seat she kept warm.",
        next: "We gave the moth three cheers. She hid under the scarf, but the tips of her wings went pink.",
      },
      {
        id: 'b',
        label: "That we'll be here next winter",
        trait: 'security',
        reaction: "I like having a place to come back to. I hope she knows she has one too.",
        next: "I asked the moth to save us the same seats next winter. She stitched our initials into the ends.",
      },
    ],
  },
  {
    id: 'train-39',
    hint: "That was quite a stop.",
    teaser: "My lunch went flying.",
    story: "Our new driver, a newt called Fen, stopped so hard my sandwich landed in my lap. I heard a tiny “sorry” through the wall.",
    question: "What would help you settle in with a new driver?",
    choices: [
      {
        id: 'a',
        label: "Getting to know Fen",
        trait: 'curiosity',
        reaction: "I know their braking style. I'd like to know what makes them laugh.",
        next: "I introduced myself to Fen at the station. We both laughed when they offered my sandwich a seat belt.",
      },
      {
        id: 'b',
        label: "Getting used to the bumps",
        trait: 'resilience',
        reaction: "If I hold on with both hands, that sandwich has a fighting chance.",
        next: "I held on tight at every stop. By the last one I could lean into the bump without spilling a single crumb.",
      },
    ],
  },
  {
    id: 'train-40',
    hint: "Wasn't that our station?",
    teaser: "We sailed right past.",
    story: "Fen missed a stop. A whole platform waved as we went by. Fen looked so ashamed at the next station that my stomach hurt for them.",
    question: "What helps you after a mistake?",
    choices: [
      {
        id: 'a',
        label: "Hearing that everyone slips up",
        trait: 'compassion',
        reaction: "I could tell Fen about the time I slept through three stops.",
        next: "I told Fen about my accidental visit to Buttercup. They laughed for the first time since the missed stop.",
      },
      {
        id: 'b',
        label: "Having a way to keep track",
        trait: 'logic',
        reaction: "I find counting out loud helps. Maybe two voices would be even better.",
        next: "Fen and I counted stops together over lunch. They tried it on the way back. Every platform got a proper hello.",
      },
    ],
  },
  {
    id: 'train-41',
    hint: "Forty years in one little book…",
    teaser: "We found a secret language.",
    story: "The old driver, a tortoise, left Fen forty years of notes. His handwriting looked like wet grass. We managed to read one word. Possibly “onion.”",
    question: "Which sounds more like you?",
    choices: [
      {
        id: 'a',
        label: "Try to crack the handwriting",
        trait: 'curiosity',
        reaction: "I love a puzzle with a pencil and a good eraser.",
        next: "I matched the squiggles to station signs. “Onion” was “Union.” The soup recipe makes less sense now.",
      },
      {
        id: 'b',
        label: "Ask the tortoise himself",
        trait: 'confidence',
        reaction: "I get shy around experts. I bet he'd like to know someone's reading it.",
        next: "I asked the tortoise to read us a page. He put on two pairs of glasses and said, “Who wrote this?”",
      },
    ],
  },
  {
    id: 'train-42',
    hint: "The view's gone missing.",
    teaser: "We drove into a cloud.",
    story: "Fog swallowed the tracks. Fen slowed right down. I could see my own face in the front window, and very little else. I wanted to feel useful.",
    question: "What helps when you can't see what's ahead?",
    choices: [
      {
        id: 'a',
        label: "Pick one thing to look out for",
        trait: 'confidence',
        reaction: "I'd like a job, even if it's just spotting the first sign of colour.",
        next: "I watched for the red station lamp. When it came out of the fog, I called it so loudly my voice squeaked.",
      },
      {
        id: 'b',
        label: "Slow down and stay calm",
        trait: 'security',
        reaction: "I can let things come into view in their own time.",
        next: "I sat with the toad and breathed slowly. By the time we could see the hills again, we'd both unclenched our hands.",
      },
    ],
  },
  {
    id: 'train-43',
    hint: "The beetle's on page seven.",
    teaser: "I didn't sign it.",
    story: "The beetle passed around a complaint about Fen's bumpy stops. He had some good points, but the drawing of Fen made my cheeks burn. I handed it back.",
    question: "What would you want Fen to hear from us?",
    choices: [
      {
        id: 'a',
        label: "We know you're still learning",
        trait: 'compassion',
        reaction: "I'd like someone in my corner while I was learning a hard thing.",
        next: "I told Fen we could feel them improving. They kept my note beside the brake lever.",
      },
      {
        id: 'b',
        label: "A few practical suggestions",
        trait: 'logic',
        reaction: "It might help to say which stops sent our tea flying.",
        next: "We marked the rough stops on a map for Fen. On the way home my tea stayed in its cup all the way down the hill.",
      },
    ],
  },
  {
    id: 'train-44',
    hint: "I can count forty-one buttons.",
    teaser: "I sat up front!",
    story: "Fen showed me the driver's cab at the station. Forty-one buttons. One was shaped like a strawberry. My hands behaved beautifully. My eyes didn't.",
    question: "What would you be thinking about in there?",
    choices: [
      {
        id: 'a',
        label: "What every button does",
        trait: 'curiosity',
        reaction: "I might start with the strawberry. For scientific reasons.",
        next: "I asked Fen about the strawberry button. It was a sticker. We still have forty buttons to discuss.",
      },
      {
        id: 'b',
        label: "Keeping my hands on my knees",
        trait: 'security',
        reaction: "My knees make excellent parking spots for curious fingers.",
        next: "I kept my hands on my knees in the cab. Fen let me call the departure time. No buttons required.",
      },
    ],
  },
  {
    id: 'train-45',
    hint: "That's a very steep hill.",
    teaser: "We went backwards.",
    story: "Rain flattened the leaves on the hill. The train slid back a tiny bit before Fen stopped it. Their voice on the speaker went up a whole octave.",
    question: "What gives you courage on a hard climb?",
    choices: [
      {
        id: 'a',
        label: "People cheering me on",
        trait: 'confidence',
        reaction: "I'd love Fen to hear how many of us are rooting for them.",
        next: "We cheered Fen up the hill. The crickets kept the beat until the last wheel made it over.",
      },
      {
        id: 'b',
        label: "Time to try again without a fuss",
        trait: 'resilience',
        reaction: "I'd like to give Fen a quiet minute to find their footing.",
        next: "We waited quietly at the foot of the hill. Fen took a long run at it and we glided right over.",
      },
    ],
  },
  {
    id: 'train-46',
    hint: "The speaker's crackling…",
    teaser: "I knew the missing word.",
    story: "“Next stop…” said Fen over the speaker. Then silence. I'd forgotten words on stage too. I knew exactly how long those few seconds felt.",
    question: "When a word disappears, what helps you?",
    choices: [
      {
        id: 'a',
        label: "Someone calling it out",
        trait: 'confidence',
        reaction: "I'd be happy to lend Fen a word until theirs comes back.",
        next: "Fen paused after “Next stop” and I called “Buttercup!” Now the tadpole wants a turn on the announcements.",
      },
      {
        id: 'b',
        label: "A little reminder card",
        trait: 'logic',
        reaction: "I like the idea of keeping the next word right where you can see it.",
        next: "I made Fen a stack of station cards. They added one at the end that says “You can breathe now.”",
      },
    ],
  },
  {
    id: 'train-47',
    hint: "A speckled dot on the rails…",
    teaser: "Fen spotted an egg.",
    story: "Fen stopped just short of a speckled egg between the rails. We watched from the window until a little brown bird rolled it away. Nobody spoke for ages.",
    question: "What was your first instinct hearing that?",
    choices: [
      {
        id: 'a',
        label: "Help it somewhere safe",
        trait: 'compassion',
        reaction: "I felt that tug too. I could ask the station crew how they help.",
        next: "I asked the crew about the egg. They'd moved a fallen nest to a sheltered ledge. Two little beaks peeked out.",
      },
      {
        id: 'b',
        label: "Wait for the bird",
        trait: 'resilience',
        reaction: "I forget how much can happen while I keep still.",
        next: "I waited at the window by the nest. The little brown bird came back with a worm longer than my arm.",
      },
    ],
  },
  {
    id: 'train-48',
    hint: "There's a clipboard in the cab.",
    teaser: "Even I felt tested.",
    story: "A stork got on to inspect Fen's driving. Every time her pencil touched the clipboard, Fen sat up straighter. By the last stop I was sitting up straight too.",
    question: "What would help you during a test?",
    choices: [
      {
        id: 'a',
        label: "Friends acting like it's an ordinary day",
        trait: 'security',
        reaction: "I can do ordinary. I do an excellent impression of a frog eating lunch.",
        next: "I unpacked lunch as usual for Fen's last test run. They saw my crooked sandwich and finally relaxed.",
      },
      {
        id: 'b',
        label: "Someone saying what I've done well",
        trait: 'confidence',
        reaction: "That inspector should hear about the egg. I still think about it.",
        next: "I told the stork how Fen spotted the egg. She stopped writing and asked me to tell it again, slower.",
      },
    ],
  },
  {
    id: 'train-49',
    hint: "Fen's opening a letter.",
    teaser: "I got to read the verdict.",
    story: "Fen passed! The stork wrote “Stops are firm. Passengers are loud.” Fen read that bit twice and started laughing. I nearly burst with pride.",
    question: "How do you like people to celebrate your good news?",
    choices: [
      {
        id: 'a',
        label: "Make a glorious racket",
        trait: 'confidence',
        reaction: "I suppose we have a reputation to live up to.",
        next: "We gave Fen a roaring welcome. The stork was on the platform. She underlined something twice.",
      },
      {
        id: 'b',
        label: "A quiet word just for me",
        trait: 'compassion',
        reaction: "I'd like Fen to know I noticed how hard they worked.",
        next: "I told Fen I was proud of them while we waited for tea. They folded the letter and gave me a long hug.",
      },
    ],
  },
  {
    id: 'train-50',
    hint: "Our old driver's on board.",
    teaser: "He listened with his eyes shut.",
    story: "The tortoise rode the whole line with his eyes closed. He smiled just before every bend. I wondered what it felt like to hear someone else driving his train.",
    question: "What would you want to do beside him?",
    choices: [
      {
        id: 'a',
        label: "Ask how Fen did",
        trait: 'curiosity',
        reaction: "I wonder what a good stop sounds like to someone who's made thousands.",
        next: "I asked the tortoise about Fen. “Didn't wake me once,” he said. Apparently that's his highest praise.",
      },
      {
        id: 'b',
        label: "Sit and listen with him",
        trait: 'security',
        reaction: "I'd like to borrow his way of noticing things for a minute.",
        next: "I closed my eyes beside the tortoise. I could hear the river before the bridge. He squeezed my hand just as we crossed.",
      },
    ],
  },
  {
    id: 'train-51',
    hint: "Something's missing from the cart.",
    teaser: "Three things vanished.",
    story: "The ladybird lost her best teaspoon. Then the beetle's badge vanished, along with a brass button from the snail's coat. I checked my pockets twice.",
    question: "How would you start a little investigation?",
    choices: [
      {
        id: 'a',
        label: "Look for clues",
        trait: 'curiosity',
        reaction: "I do have a good view of the floor from down here.",
        next: "I searched under the cart. I found one black feather and a pea I lost during talent night.",
      },
      {
        id: 'b',
        label: "Make a list of what's missing",
        trait: 'logic',
        reaction: "Seeing things side by side helps my brain spot a pattern.",
        next: "I listed everything we lost. Spoon, badge, button, bell. Every single thing caught the light.",
      },
    ],
  },
  {
    id: 'train-52',
    hint: "I've got the perfect hiding spot.",
    teaser: "I slept through a heist.",
    story: "I put a shiny pebble on the seat and hid under my coat. Four stations later I woke up with a warm chin and no pebble. Some detective.",
    question: "What would you change for a second try?",
    choices: [
      {
        id: 'a',
        label: "Stay awake this time",
        trait: 'resilience',
        reaction: "I can manage that. I'll leave the cosy coat at home.",
        next: "I kept my eyes open through four whole stops. A little shadow swept over the pebble just before it disappeared.",
      },
      {
        id: 'b',
        label: "Change the trap",
        trait: 'logic',
        reaction: "I'd like a clue that works even if I fall asleep.",
        next: "I dusted a pebble with flour. Three tiny white footprints led straight up the seat back.",
      },
    ],
  },
  {
    id: 'train-53',
    hint: "Someone's following my footprints.",
    teaser: "I've got a partner.",
    story: "The heron found me peering under a seat. I whispered “detective work” and she folded her long legs down beside me. We barely fit.",
    question: "What do you like about solving something together?",
    choices: [
      {
        id: 'a',
        label: "Having someone I can count on",
        trait: 'security',
        reaction: "I'd feel better knowing someone's watching while I check the floor.",
        next: "I made the heron my deputy. She kept watch overhead and spotted a flash of silver above my seat.",
      },
      {
        id: 'b',
        label: "Hearing a different theory",
        trait: 'curiosity',
        reaction: "From her height the whole mystery must look different.",
        next: "I shared my mouse theory. The heron asked how a mouse would get flour on the ceiling. Fair point.",
      },
    ],
  },
  {
    id: 'train-54',
    hint: "Something rattled above me.",
    teaser: "I finally looked up.",
    story: "On the bendy stretch I heard a little clink in the luggage rack. I stretched as high as I could. From my seat I could see exactly one twig.",
    question: "How patient are you when you're close to an answer?",
    choices: [
      {
        id: 'a',
        label: "I want a better look right away",
        trait: 'curiosity',
        reaction: "I'll ask my very tall deputy for a boost when we stop.",
        next: "At the platform the heron lifted me up. I saw a circle of twigs and something silver tucked inside.",
      },
      {
        id: 'b',
        label: "I like to wait for the right moment",
        trait: 'security',
        reaction: "A straight stretch might give me a steadier view.",
        next: "I waited for the straight stretch. The swaying bags parted and I saw a teaspoon sticking out of a nest.",
      },
    ],
  },
  {
    id: 'train-55',
    hint: "There's a tiny snore up there.",
    teaser: "I found the thief. Sort of.",
    story: "At the station I finally saw inside the nest. The missing spoon, badge, button and bell were tucked around a sleeping magpie chick. My pebble was its pillow.",
    question: "What would you be tempted to do?",
    choices: [
      {
        id: 'a',
        label: "Let the little one sleep",
        trait: 'compassion',
        reaction: "All that collecting must be exhausting. I can keep the carriage quiet.",
        next: "I asked everyone to whisper near the nest. The chick slept through three stops with its beak on my pebble.",
      },
      {
        id: 'b',
        label: "Stay and watch",
        trait: 'curiosity',
        reaction: "I wonder what a magpie does first thing in the morning.",
        next: "I watched the chick wake up. First it polished the spoon. Then it checked its reflection from both sides.",
      },
    ],
  },
  {
    id: 'train-56',
    hint: "The whole carriage has opinions.",
    teaser: "I got stuck in the middle.",
    story: "The beetle wanted his badge back. The ladybird worried about the chick up there alone. Both looked at me for an answer. I suddenly needed a drink of water.",
    question: "How do you handle being pulled two ways?",
    choices: [
      {
        id: 'a',
        label: "Hear each person out",
        trait: 'logic',
        reaction: "I'd like to know why that badge matters so much to him.",
        next: "I listened to both of them. His daughter made the badge. The ladybird offered to help him get it back gently.",
      },
      {
        id: 'b',
        label: "Give it a night",
        trait: 'resilience',
        reaction: "I do my clearest thinking after a good sleep.",
        next: "I left the problem overnight. By breakfast the beetle and the ladybird were sharing tea and drawing a plan.",
      },
    ],
  },
  {
    id: 'train-57',
    hint: "I'm practising my bird noises.",
    teaser: "I got a very firm no.",
    story: "I asked the magpie for the beetle's badge. It looked me right in the eye, said “KAA” and sat on it. I recognised that look from my first ride.",
    question: "What might work on my next visit?",
    choices: [
      {
        id: 'a',
        label: "Offer a trade",
        trait: 'logic',
        reaction: "The shiny wrapper in my pocket might finally have a purpose.",
        next: "I traded a silver wrapper for the badge. The beetle put it on crooked because his hands were shaking.",
      },
      {
        id: 'b',
        label: "Keep asking gently",
        trait: 'resilience',
        reaction: "Maybe it needs time to get used to me up there.",
        next: "I asked softly at each stop. On the fourth try the chick dropped the badge right into my waiting hands.",
      },
    ],
  },
  {
    id: 'train-58',
    hint: "Light's dancing on the ceiling.",
    teaser: "I finally get the spoon.",
    story: "Sunlight hit the spoon in the nest and sent little dots dancing all over the ceiling. The magpie chased them with its beak. I'd thought it just liked collecting things.",
    question: "Which part would you like to figure out?",
    choices: [
      {
        id: 'a',
        label: "Why it loves the sparkles",
        trait: 'curiosity',
        reaction: "I wonder if those lights remind it of something.",
        next: "I watched the chick follow the sparkles. When Trouble flew past, it made the very same happy chirp.",
      },
      {
        id: 'b',
        label: "How to give it sparkles of its own",
        trait: 'logic',
        reaction: "I could make something that shines without borrowing anyone's best cutlery.",
        next: "I hung a shiny paper star by the nest. The chick pushed the spoon, bell and button out to make room.",
      },
    ],
  },
  {
    id: 'train-59',
    hint: "I hear wings flapping overhead.",
    teaser: "The chick tried to fly.",
    story: "The magpie launched itself off the luggage rack and landed beak first in a pile of coats. It blinked at me through a sleeve. I remembered my first rehearsal.",
    question: "What helps you try again after a tumble?",
    choices: [
      {
        id: 'a',
        label: "A little encouragement",
        trait: 'resilience',
        reaction: "I want it to know I saw the bit where it actually flew.",
        next: "I cheered the chick's next try. It flapped all the way to the opposite seat and yelled “KAA” for an encore.",
      },
      {
        id: 'b',
        label: "Knowing I'll have a soft landing",
        trait: 'security',
        reaction: "I'd be braver too if I knew someone had a coat ready.",
        next: "The heron and I stretched a coat under the chick. It flew right over us. We fell into the coat instead.",
      },
    ],
  },
  {
    id: 'train-60',
    hint: "There's a ticket smaller than mine.",
    teaser: "Someone chose my seat.",
    story: "The magpie could fly anywhere. It moved its nest above my seat. The snail punched it a tiny ticket. I remembered when I was the one hoping for a place by the window.",
    question: "What would bring you back to this train?",
    choices: [
      {
        id: 'a',
        label: "Another mystery to solve",
        trait: 'curiosity',
        reaction: "I still get a little thrill when something goes missing. Don't tell the beetle.",
        next: "I found a tiny gold curl under my seat. My feathered deputy thinks it's a clue. The snail thinks it's pasta.",
      },
      {
        id: 'b',
        label: "Seeing the same friends again",
        trait: 'resilience',
        reaction: "I used to ride for the view. Now I look for familiar faces before I sit down.",
        next: "I came back to my usual seat. The heron had saved it, and the magpie dropped a bottle cap in my lap. I'm expected now.",
      },
    ],
  },
];

export const STORY_LOOP_FROM = 14;

export function storyEpisodeAt(index: number): StoryEpisode {
  const count = TRAIN_STORY.length;
  const safe = Number.isFinite(index) && index > 0 ? Math.floor(index) : 0;
  if (safe < count) return TRAIN_STORY[safe];
  return TRAIN_STORY[STORY_LOOP_FROM + ((safe - count) % (count - STORY_LOOP_FROM))];
}

export function findStoryEpisode(id: string | null | undefined): StoryEpisode | null {
  return TRAIN_STORY.find((episode) => episode.id === id) ?? null;
}

export function findStoryChoice(
  episode: StoryEpisode | null,
  id: string | null | undefined,
): StoryChoice | null {
  return episode?.choices.find((choice) => choice.id === id) ?? null;
}

export function isStoryChoiceId(value: unknown): value is StoryChoiceId {
  return value === 'a' || value === 'b';
}

export function storyCarryLine(pick: StoryPick | null | undefined): string | null {
  if (!pick) return null;
  return findStoryChoice(findStoryEpisode(pick.episode), pick.choice)?.next ?? null;
}

export type StoryHelloFacts = {
  day: string;
  task: string | null;
  taskKind: 'boost' | 'fuel' | null;
  boosts: number;
  boostMinutes: number;
};

const SIMPLE_TITLE = new RegExp("^[\\p{L}\\p{N}][\\p{L}\\p{M}\\p{N} ’'-]*[\\p{L}\\p{M}\\p{N}]$", "u");

// Treat older cached titles the same as fresh server responses. Never quote
// a fragment, a URL, a multiline note, or text that brings its own punctuation.
export function shortTaskText(text: unknown): string | null {
  if (typeof text !== 'string' || /[\r\n]/.test(text)) return null;
  const clean = text.trim().replace(/\s+/g, ' ');
  return clean.length <= 32 && SIMPLE_TITLE.test(clean) ? clean : null;
}

export function storyHelloLine(facts: StoryHelloFacts): string {
  const { day, taskKind, boosts, boostMinutes } = facts;
  const task = shortTaskText(facts.task);
  const variant = (Number(day.slice(-2)) || 0) % 3;
  if (boosts > 0 && boostMinutes > 0) {
    const work = boosts === 1 ? 'another task' : `${boosts} more tasks`;
    const time = boostMinutes === 60 ? 'an hour' : `${boostMinutes} minutes`;
    if (variant === 0 && boosts === 1 && taskKind === 'boost' && task) {
      return `I'm back! You finished “${task}” while I was away. That's ${time} off my ride. Thank you!`;
    }
    return [
      `Home early! You finished ${work} and took ${time} off my ride. I'm glad we get this time together.`,
      `You did ${work} while I was out! That brought me home ${time} sooner. I missed you.`,
      `Look at you go! You finished ${work}. Thanks for getting me back ${time} early.`,
    ][variant];
  }
  if (variant === 0 && task && taskKind === 'fuel') {
    return `I'm back! I thought of you finishing “${task}” when the train pulled out. You gave me the courage to go.`;
  }
  return [
    "I'm back! Three tasks took some doing. Thanks for giving me the energy to go exploring.",
    "There you are! Every task you finished gave me a little more courage to get on that train.",
    "Home again! You got three things done and I got to see a bit more of the world. We make a good team.",
  ][variant];
}
