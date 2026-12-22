import type { FrogTraitId } from '@/lib/frogTraits';

export const STORY_TRAIT_GAIN = 1.2;

export type StoryChoiceId = 'a' | 'b';

export type StoryChoice = {
  id: StoryChoiceId;
  label: string;
  trait: FrogTraitId;
  reaction: string;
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
    story: "A heron stole my window seat. We stared for a whole field of cows.",
    question: "Next time I should…",
    choices: [
      {
        id: 'a',
        label: "Stand my ground",
        trait: 'confidence',
        reaction: "I might even use words.",
      },
      {
        id: 'b',
        label: "Sit elsewhere",
        trait: 'security',
        reaction: "The aisle is closer to the biscuits.",
      },
    ],
  },
  {
    id: 'train-02',
    hint: "Our conductor leaves a trail.",
    teaser: "I timed a snail.",
    story: "A snail checked my ticket. The beetle behind me sighed eleven times.",
    question: "How do I wait nicely?",
    choices: [
      {
        id: 'a',
        label: "Be kind",
        trait: 'compassion',
        reaction: "He did punch a tiny heart in mine.",
      },
      {
        id: 'b',
        label: "Do the math",
        trait: 'logic',
        reaction: "One snail, forty tickets. Oh no.",
      },
    ],
  },
  {
    id: 'train-03',
    hint: "Is that luggage humming?",
    teaser: "My seat hummed.",
    story: "A suitcase hummed under my seat. I hummed back, and it changed key.",
    question: "What do I do?",
    choices: [
      {
        id: 'a',
        label: "Peek inside",
        trait: 'curiosity',
        reaction: "I have to know who sang the high bit.",
      },
      {
        id: 'b',
        label: "Tell the snail",
        trait: 'security',
        reaction: "I'd want my bag safe too. It has my good socks.",
      },
    ],
  },
  {
    id: 'train-04',
    hint: "It's getting dark up ahead.",
    teaser: "I froze in the tunnel.",
    story: "The lights went out and a tadpole cried. I wanted to help.",
    question: "Next time I should…",
    choices: [
      {
        id: 'a',
        label: "Sit with them",
        trait: 'compassion',
        reaction: "No perfect words needed. Just me.",
      },
      {
        id: 'b',
        label: "Sing a silly song",
        trait: 'confidence',
        reaction: "I know one about a fly in a pie!",
      },
    ],
  },
  {
    id: 'train-05',
    hint: "These seats are very soft…",
    teaser: "I missed my stop.",
    story: "I woke up in Buttercup, three stops late, with a leaf on my cheek.",
    question: "Now what?",
    choices: [
      {
        id: 'a',
        label: "Look around",
        trait: 'curiosity',
        reaction: "Best wrong stop of my life.",
      },
      {
        id: 'b',
        label: "Head home",
        trait: 'resilience',
        reaction: "Home it is. With a new leaf.",
      },
    ],
  },
  {
    id: 'train-06',
    hint: "I smell cricket cookies.",
    teaser: "One cookie. Two friends.",
    story: "The heron and I both reached for the last cookie. The cart rolled away.",
    question: "How do we settle it?",
    choices: [
      {
        id: 'a',
        label: "Half each",
        trait: 'compassion',
        reaction: "I'll take the half with fewer legs.",
      },
      {
        id: 'b',
        label: "Flip a pebble",
        trait: 'logic',
        reaction: "Fair! I need a pebble with two sides.",
      },
    ],
  },
  {
    id: 'train-07',
    hint: "I think it's raining inside.",
    teaser: "I had my own raincloud.",
    story: "One drop on my head every six seconds. Only my head.",
    question: "What would you do?",
    choices: [
      {
        id: 'a',
        label: "Laugh it off",
        trait: 'resilience',
        reaction: "I've started naming the drops.",
      },
      {
        id: 'b',
        label: "Fix the leak",
        trait: 'logic',
        reaction: "That tea tin looks very useful.",
      },
    ],
  },
  {
    id: 'train-08',
    hint: "Where did the shore go?",
    teaser: "I wish you'd seen it.",
    story: "A lake so wide, the sky began under the train. Everyone else slept.",
    question: "Next time I should…",
    choices: [
      {
        id: 'a',
        label: "Wake everyone",
        trait: 'confidence',
        reaction: "Nobody sleeps through my lake!",
      },
      {
        id: 'b',
        label: "Keep it for me",
        trait: 'security',
        reaction: "A whole lake, just behind my eyes.",
      },
    ],
  },
  {
    id: 'train-09',
    hint: "One light's moving on its own.",
    teaser: "I lost a tiny light.",
    story: "A firefly slipped out while the moth napped. I checked both my shoes.",
    question: "What should I do?",
    choices: [
      {
        id: 'a',
        label: "Keep looking",
        trait: 'resilience',
        reaction: "There are only so many shoes here.",
      },
      {
        id: 'b',
        label: "Tell the moth",
        trait: 'confidence',
        reaction: "Scary. But less scary than more shoes.",
      },
    ],
  },
  {
    id: 'train-10',
    hint: "There's a dot past the last stop.",
    teaser: "I found a mystery.",
    story: "The map ends in a blue dot. It's the only stop with no name.",
    question: "Where do I start?",
    choices: [
      {
        id: 'a',
        label: "Ask around",
        trait: 'curiosity',
        reaction: "Everyone has a theory. One involves cheese.",
      },
      {
        id: 'b',
        label: "Count the stops",
        trait: 'logic',
        reaction: "Now I'll know exactly when to look up.",
      },
    ],
  },
  {
    id: 'train-11',
    hint: "Someone's clutching a ticket.",
    teaser: "I know that look.",
    story: "A new toad had my seat, squeezing his ticket with both hands.",
    question: "What would help him?",
    choices: [
      {
        id: 'a',
        label: "Some space",
        trait: 'compassion',
        reaction: "He can keep the seat. I like standing. Sort of.",
      },
      {
        id: 'b',
        label: "A friend nearby",
        trait: 'security',
        reaction: "I'll sit close. I'm a friendly green.",
      },
    ],
  },
  {
    id: 'train-12',
    hint: "Quite a pile of leaves out there.",
    teaser: "We had two hours to spare.",
    story: "Leaves on the track. One bench, one locked door, many busy ants.",
    question: "What should we do?",
    choices: [
      {
        id: 'a',
        label: "Follow the ants",
        trait: 'curiosity',
        reaction: "They know something. I can tell.",
      },
      {
        id: 'b',
        label: "Just rest",
        trait: 'resilience',
        reaction: "Nowhere to be. My feet approve.",
      },
    ],
  },
  {
    id: 'train-13',
    hint: "The snail's looking for a helper.",
    teaser: "I got to wear the hat!",
    story: "The snail let me punch a ticket. I punched his hat.",
    question: "Ready for my next shift?",
    choices: [
      {
        id: 'a',
        label: "Give me all forty!",
        trait: 'confidence',
        reaction: "He trusts me. His hat doesn't.",
      },
      {
        id: 'b',
        label: "Teach me first",
        trait: 'logic',
        reaction: "Step one: aim away from hats.",
      },
    ],
  },
  {
    id: 'train-14',
    hint: "We're slowing down by the reeds.",
    teaser: "We found the blue dot.",
    story: "One still pond. One warm rock. It still needs a name.",
    question: "What do we call it?",
    choices: [
      {
        id: 'a',
        label: "Far Enough",
        trait: 'resilience',
        reaction: "I like that. I've come far enough.",
      },
      {
        id: 'b',
        label: "Home Too",
        trait: 'security',
        reaction: "You can have two. I checked.",
      },
    ],
  },
  {
    id: 'train-15',
    hint: "What's that pencil tied to?",
    teaser: "There's a talent show!",
    story: "I held the sign-up pencil so long, I left a green dent in it.",
    question: "Do I join?",
    choices: [
      {
        id: 'a',
        label: "Sign up first",
        trait: 'confidence',
        reaction: "Done! My name is short, luckily.",
      },
      {
        id: 'b',
        label: "See who's in",
        trait: 'logic',
        reaction: "The toad's in. My tummy feels better.",
      },
    ],
  },
  {
    id: 'train-16',
    hint: "Can you juggle on a train?",
    teaser: "My teacup survived.",
    story: "I juggled two pebbles and a teacup. The tea is in my pockets now.",
    question: "What's my act?",
    choices: [
      {
        id: 'a',
        label: "Something new",
        trait: 'curiosity',
        reaction: "Teacup drums! Once I dry off.",
      },
      {
        id: 'b',
        label: "A classic croak",
        trait: 'security',
        reaction: "I can do that with wobbly knees.",
      },
    ],
  },
  {
    id: 'train-17',
    hint: "Is that whistle coming from a nose?",
    teaser: "My friend has a gift.",
    story: "The shy toad whistled a whole waltz. Through one nostril.",
    question: "How do I help him?",
    choices: [
      {
        id: 'a',
        label: "Say it's amazing",
        trait: 'compassion',
        reaction: "I'd pay good crumbs to hear it again.",
      },
      {
        id: 'b',
        label: "Join his act",
        trait: 'security',
        reaction: "Two nervous frogs, one brave duet.",
      },
    ],
  },
  {
    id: 'train-18',
    hint: "Rehearsal sounds loud today.",
    teaser: "I forgot the whole act.",
    story: "I bowed to an empty chair, then walked into the curtain.",
    question: "What now?",
    choices: [
      {
        id: 'a',
        label: "Try again",
        trait: 'resilience',
        reaction: "The curtain won't win twice.",
      },
      {
        id: 'b',
        label: "Find the snag",
        trait: 'logic',
        reaction: "It went wrong right after the whistle.",
      },
    ],
  },
  {
    id: 'train-19',
    hint: "Twelve pages for one song?",
    teaser: "I met the band.",
    story: "The crickets played so fast, their music flew away.",
    question: "How can I help?",
    choices: [
      {
        id: 'a',
        label: "Turn pages",
        trait: 'compassion',
        reaction: "Page turner! It's a very big job.",
      },
      {
        id: 'b',
        label: "Learn the song",
        trait: 'curiosity',
        reaction: "How do six crickets stop together?",
      },
    ],
  },
  {
    id: 'train-20',
    hint: "My nose is glowing.",
    teaser: "Trouble picked me.",
    story: "A firefly keeps landing on my nose. Her name is Trouble.",
    question: "Is she in the act?",
    choices: [
      {
        id: 'a',
        label: "Yes, together",
        trait: 'curiosity',
        reaction: "She already knows the steps.",
      },
      {
        id: 'b',
        label: "No, just me",
        trait: 'confidence',
        reaction: "My nose, my spotlight.",
      },
    ],
  },
  {
    id: 'train-21',
    hint: "Something gold in the prize box…",
    teaser: "I got a bit competitive.",
    story: "First prize is a golden ticket punch. I practised my speech.",
    question: "What do I want more?",
    choices: [
      {
        id: 'a',
        label: "The gold",
        trait: 'confidence',
        reaction: "I said it out loud. It felt good.",
      },
      {
        id: 'b',
        label: "The fun",
        trait: 'security',
        reaction: "Right! I forgot we were laughing.",
      },
    ],
  },
  {
    id: 'train-22',
    hint: "That's a lot of tiny print.",
    teaser: "I tried so hard to stay awake.",
    story: "The beetle read a train timetable. All of it. On stage.",
    question: "He wants my review.",
    choices: [
      {
        id: 'a',
        label: "Be kind",
        trait: 'compassion',
        reaction: "I did love his station voices.",
      },
      {
        id: 'b',
        label: "Say \"shorter\"",
        trait: 'logic',
        reaction: "Three trains is plenty of plot.",
      },
    ],
  },
  {
    id: 'train-23',
    hint: "My knees are doing a dance.",
    teaser: "Even my toes got nervous.",
    story: "My legs went stiff before the show. My toes tried to leave.",
    question: "What helps?",
    choices: [
      {
        id: 'a',
        label: "One deep breath",
        trait: 'resilience',
        reaction: "One breath, one note, ten toes.",
      },
      {
        id: 'b',
        label: "Tell a friend",
        trait: 'security',
        reaction: "The toad's nose shakes too!",
      },
    ],
  },
  {
    id: 'train-24',
    hint: "The tea cart never stops.",
    teaser: "Someone might miss the show.",
    story: "The ladybird's tea cart won't fit through the stage door.",
    question: "How will she see it?",
    choices: [
      {
        id: 'a',
        label: "Bring her the show",
        trait: 'compassion',
        reaction: "Front row seat, free tea.",
      },
      {
        id: 'b',
        label: "Hang a mirror",
        trait: 'logic',
        reaction: "Genius. We'll all look taller, too.",
      },
    ],
  },
  {
    id: 'train-25',
    hint: "I can hear the audience!",
    teaser: "They called my name.",
    story: "They clapped! I made it through! I remember none of it.",
    question: "How do I do an encore?",
    choices: [
      {
        id: 'a',
        label: "A big leap",
        trait: 'confidence',
        reaction: "Small run-up. Enormous leap.",
      },
      {
        id: 'b',
        label: "Wave to friends",
        trait: 'security',
        reaction: "One friendly face, and I'm ready.",
      },
    ],
  },
  {
    id: 'train-26',
    hint: "The judges have an envelope.",
    teaser: "My prize came in a bag.",
    story: "I came second! I won a paper bag of cake crumbs.",
    question: "What do I do with it?",
    choices: [
      {
        id: 'a',
        label: "Keep it",
        trait: 'resilience',
        reaction: "Proof I was brave. It smells of cake.",
      },
      {
        id: 'b',
        label: "Share it",
        trait: 'compassion',
        reaction: "A crumb for everyone who cheered.",
      },
    ],
  },
  {
    id: 'train-27',
    hint: "Is that snow on the glass?",
    teaser: "The heater gave up.",
    story: "First snow! The heater clicked once and gave up.",
    question: "I'm freezing. Now what?",
    choices: [
      {
        id: 'a',
        label: "Dance",
        trait: 'resilience',
        reaction: "My toes remember talent night.",
      },
      {
        id: 'b',
        label: "Fix it",
        trait: 'logic',
        reaction: "That click was a clue.",
      },
    ],
  },
  {
    id: 'train-28',
    hint: "There's wool rolling down the aisle.",
    teaser: "We're all getting one scarf.",
    story: "The moth is knitting one scarf for forty seats. She's at seat three.",
    question: "How can I help?",
    choices: [
      {
        id: 'a',
        label: "Learn to knit",
        trait: 'curiosity',
        reaction: "I made a knot! She says that's a start.",
      },
      {
        id: 'b',
        label: "Hold the wool",
        trait: 'compassion',
        reaction: "I'm very good at holding still.",
      },
    ],
  },
  {
    id: 'train-29',
    hint: "The platform's all sparkly.",
    teaser: "The snail took a tumble.",
    story: "The snail slid on the ice and landed in his own hat.",
    question: "How do I help him?",
    choices: [
      {
        id: 'a',
        label: "Give him a lift",
        trait: 'compassion',
        reaction: "He said yes! We go very slowly.",
      },
      {
        id: 'b',
        label: "Clear the ice",
        trait: 'logic',
        reaction: "A little grit. Good for snails.",
      },
    ],
  },
  {
    id: 'train-30',
    hint: "The window's a drawing board.",
    teaser: "I met a royal frog.",
    story: "I drew a frog on the foggy window. The tadpole's had a crown.",
    question: "How do I reply?",
    choices: [
      {
        id: 'a',
        label: "A bigger crown",
        trait: 'confidence',
        reaction: "Mine needs two windows.",
      },
      {
        id: 'b',
        label: "Ask for lessons",
        trait: 'curiosity',
        reaction: "So that's how you do the pointy bits.",
      },
    ],
  },
  {
    id: 'train-31',
    hint: "I can't see past that snowbank.",
    teaser: "We ran out of tea.",
    story: "Stuck in a snowdrift, with only hot water left. Fancy hot water.",
    question: "What do we need?",
    choices: [
      {
        id: 'a',
        label: "A good story",
        trait: 'confidence',
        reaction: "There once was a pond at the end of the line…",
      },
      {
        id: 'b',
        label: "Some quiet",
        trait: 'security',
        reaction: "Warm cup, soft seat, no words.",
      },
    ],
  },
  {
    id: 'train-32',
    hint: "That ball of wool looks tiny.",
    teaser: "We ran out halfway.",
    story: "The scarf reached seat twenty. The wool did not.",
    question: "What now?",
    choices: [
      {
        id: 'a',
        label: "Ask everyone",
        trait: 'confidence',
        reaction: "Forty seats, eleven spare socks!",
      },
      {
        id: 'b',
        label: "Untangle my knots",
        trait: 'resilience',
        reaction: "All that wool was in my lap.",
      },
    ],
  },
  {
    id: 'train-33',
    hint: "A very prickly shadow just got on.",
    teaser: "I met a chilly traveller.",
    story: "A hedgehog hid behind a newspaper. Her spikes came through.",
    question: "She has no ticket.",
    choices: [
      {
        id: 'a',
        label: "Share my seat",
        trait: 'compassion',
        reaction: "I left some room for the spikes.",
      },
      {
        id: 'b',
        label: "Talk to the snail",
        trait: 'confidence',
        reaction: "He found a spare! He's a softie.",
      },
    ],
  },
  {
    id: 'train-34',
    hint: "Is that a fin in the frost?",
    teaser: "We saw two different things.",
    story: "Ice on the window. The toad saw a fish. The beetle saw a map.",
    question: "Who's right?",
    choices: [
      {
        id: 'a',
        label: "Look closer",
        trait: 'curiosity',
        reaction: "The tail is also a bridge. Hmm.",
      },
      {
        id: 'b',
        label: "Both of them",
        trait: 'security',
        reaction: "A map for fish! Obviously.",
      },
    ],
  },
  {
    id: 'train-35',
    hint: "I feel a sneeze coming on…",
    teaser: "My ticket took a swim.",
    story: "I sneezed. It landed in the heron's tea. I said \"sowwy.\"",
    question: "What should I do?",
    choices: [
      {
        id: 'a',
        label: "Say it properly",
        trait: 'compassion',
        reaction: "One clear sorry and one fresh cup.",
      },
      {
        id: 'b',
        label: "Rest first",
        trait: 'resilience',
        reaction: "One more nap, then manners.",
      },
    ],
  },
  {
    id: 'train-36',
    hint: "Why is the snow melting so fast?",
    teaser: "My snack turned into soup.",
    story: "They fixed the heater too well. My chocolate bar is a drink.",
    question: "What now?",
    choices: [
      {
        id: 'a',
        label: "Open the window",
        trait: 'logic',
        reaction: "Halfway. Perfect. I'm an engineer.",
      },
      {
        id: 'b',
        label: "Drink it",
        trait: 'resilience',
        reaction: "Best accident of the winter.",
      },
    ],
  },
  {
    id: 'train-37',
    hint: "One more seat to go!",
    teaser: "She handed me the needles.",
    story: "The scarf reached seat thirty-nine. She wants me to finish it!",
    question: "How do I do it?",
    choices: [
      {
        id: 'a',
        label: "All by myself",
        trait: 'confidence',
        reaction: "A bit wobbly. Completely mine.",
      },
      {
        id: 'b',
        label: "One stitch each",
        trait: 'compassion',
        reaction: "Forty stitches, forty friends.",
      },
    ],
  },
  {
    id: 'train-38',
    hint: "We're all tucked in.",
    teaser: "Forty seats. One scarf.",
    story: "All of us under one scarf. One sneeze shakes the whole train.",
    question: "What do we tell the moth?",
    choices: [
      {
        id: 'a',
        label: "Thank you!",
        trait: 'compassion',
        reaction: "She heard it forty times.",
      },
      {
        id: 'b',
        label: "See you next winter",
        trait: 'security',
        reaction: "She's already picking colours.",
      },
    ],
  },
  {
    id: 'train-39',
    hint: "That was quite a stop.",
    teaser: "My lunch went flying.",
    story: "Fen, our new driver, brakes hard. I'm wearing my sandwich.",
    question: "How do we settle in?",
    choices: [
      {
        id: 'a',
        label: "Go say hi",
        trait: 'curiosity',
        reaction: "They laugh like a tiny whistle!",
      },
      {
        id: 'b',
        label: "Hold on tight",
        trait: 'resilience',
        reaction: "Two hands. Zero flying sandwiches.",
      },
    ],
  },
  {
    id: 'train-40',
    hint: "Wasn't that our station?",
    teaser: "We sailed right past.",
    story: "Fen missed a stop. A whole platform waved at us.",
    question: "How do I cheer Fen up?",
    choices: [
      {
        id: 'a',
        label: "\"I've done it too\"",
        trait: 'compassion',
        reaction: "Three stops, I told them. Asleep.",
      },
      {
        id: 'b',
        label: "Count together",
        trait: 'logic',
        reaction: "Two voices, no missed stops.",
      },
    ],
  },
  {
    id: 'train-41',
    hint: "Forty years in one little book…",
    teaser: "We found a secret language.",
    story: "The old driver left notes. We can read one word. Maybe \"onion.\"",
    question: "How do we read it?",
    choices: [
      {
        id: 'a',
        label: "Crack the code",
        trait: 'curiosity',
        reaction: "It says \"union.\" Or \"onion\" again.",
      },
      {
        id: 'b',
        label: "Ask him",
        trait: 'confidence',
        reaction: "He was so happy someone's reading it!",
      },
    ],
  },
  {
    id: 'train-42',
    hint: "The view's gone missing.",
    teaser: "We drove into a cloud.",
    story: "Fog everywhere. All I can see is me.",
    question: "How can I help Fen?",
    choices: [
      {
        id: 'a',
        label: "Be the lookout",
        trait: 'confidence',
        reaction: "I spotted a cow! Probably.",
      },
      {
        id: 'b',
        label: "Stay calm",
        trait: 'security',
        reaction: "Slow is fine. The cow agrees.",
      },
    ],
  },
  {
    id: 'train-43',
    hint: "The beetle's on page seven.",
    teaser: "I didn't sign it.",
    story: "The beetle wrote seven pages about Fen's braking. With drawings.",
    question: "What do I tell Fen?",
    choices: [
      {
        id: 'a',
        label: "\"You're learning\"",
        trait: 'compassion',
        reaction: "Fen smiled. Then braked. Hard.",
      },
      {
        id: 'b',
        label: "Give two tips",
        trait: 'logic',
        reaction: "Tip one: tea. Tip two: more tea.",
      },
    ],
  },
  {
    id: 'train-44',
    hint: "I can count forty-one buttons.",
    teaser: "I sat up front!",
    story: "Fen's cab has forty-one buttons. One looks like a strawberry.",
    question: "What do I do?",
    choices: [
      {
        id: 'a',
        label: "Ask about them all",
        trait: 'curiosity',
        reaction: "The strawberry is for strawberries.",
      },
      {
        id: 'b',
        label: "Hands on knees",
        trait: 'security',
        reaction: "My hands were good. My eyes weren't.",
      },
    ],
  },
  {
    id: 'train-45',
    hint: "That's a very steep hill.",
    teaser: "We went backwards.",
    story: "We slid down a hill a bit. Fen's voice went up a lot.",
    question: "What does Fen need?",
    choices: [
      {
        id: 'a',
        label: "A big cheer",
        trait: 'confidence',
        reaction: "Forty of us yelled. Up we went!",
      },
      {
        id: 'b',
        label: "A quiet minute",
        trait: 'resilience',
        reaction: "One deep breath, then up we went.",
      },
    ],
  },
  {
    id: 'train-46',
    hint: "The speaker's crackling…",
    teaser: "I knew the missing word.",
    story: "\"Next stop…\" said Fen. Then nothing. I know that feeling.",
    question: "How do I help?",
    choices: [
      {
        id: 'a',
        label: "Shout it out",
        trait: 'confidence',
        reaction: "\"Buttercup!\" Teamwork.",
      },
      {
        id: 'b',
        label: "Write a card",
        trait: 'logic',
        reaction: "Now the words can't escape.",
      },
    ],
  },
  {
    id: 'train-47',
    hint: "A speckled dot on the rails…",
    teaser: "Fen spotted an egg.",
    story: "Fen stopped for a tiny egg on the track.",
    question: "What do we do?",
    choices: [
      {
        id: 'a',
        label: "Help it",
        trait: 'compassion',
        reaction: "The crew brought a very small blanket.",
      },
      {
        id: 'b',
        label: "Wait for mum",
        trait: 'resilience',
        reaction: "She rolled it home. Nobody breathed.",
      },
    ],
  },
  {
    id: 'train-48',
    hint: "There's a clipboard in the cab.",
    teaser: "Even I felt tested.",
    story: "An inspector came to test Fen. I sat up straight too.",
    question: "How do we help Fen?",
    choices: [
      {
        id: 'a',
        label: "Act normal",
        trait: 'security',
        reaction: "I ate lunch very normally.",
      },
      {
        id: 'b',
        label: "Praise Fen",
        trait: 'confidence',
        reaction: "I told her about the egg. Twice.",
      },
    ],
  },
  {
    id: 'train-49',
    hint: "Fen's opening a letter.",
    teaser: "I got to read the verdict.",
    story: "Fen passed! The report says: \"Passengers are loud.\"",
    question: "How do we celebrate?",
    choices: [
      {
        id: 'a',
        label: "Be louder",
        trait: 'confidence',
        reaction: "We have a reputation now.",
      },
      {
        id: 'b',
        label: "A quiet \"well done\"",
        trait: 'compassion',
        reaction: "Fen went a little pink.",
      },
    ],
  },
  {
    id: 'train-50',
    hint: "Our old driver's on board.",
    teaser: "He listened with his eyes shut.",
    story: "The old driver rode along. He smiled before every bend.",
    question: "What do I do?",
    choices: [
      {
        id: 'a',
        label: "Ask about Fen",
        trait: 'curiosity',
        reaction: "\"Good stops,\" he said. \"Tidy.\"",
      },
      {
        id: 'b',
        label: "Just sit with him",
        trait: 'security',
        reaction: "I closed my eyes too. I heard it.",
      },
    ],
  },
  {
    id: 'train-51',
    hint: "Something's missing from the cart.",
    teaser: "Three things vanished.",
    story: "A spoon, a badge and a button are missing. I checked my pockets.",
    question: "Where do I start?",
    choices: [
      {
        id: 'a',
        label: "Look for clues",
        trait: 'curiosity',
        reaction: "I'm already close to the floor.",
      },
      {
        id: 'b',
        label: "Make a list",
        trait: 'logic',
        reaction: "All shiny things. Interesting…",
      },
    ],
  },
  {
    id: 'train-52',
    hint: "I've got the perfect hiding spot.",
    teaser: "I slept through a heist.",
    story: "I set a trap with a shiny pebble. Then I fell asleep on duty.",
    question: "Try again?",
    choices: [
      {
        id: 'a',
        label: "Stay awake",
        trait: 'resilience',
        reaction: "No cosy coat this time.",
      },
      {
        id: 'b',
        label: "A better trap",
        trait: 'logic',
        reaction: "One with a bell. For me.",
      },
    ],
  },
  {
    id: 'train-53',
    hint: "Someone's following my footprints.",
    teaser: "I've got a partner.",
    story: "The heron caught me under a seat. \"Detective work,\" I whispered.",
    question: "She wants in!",
    choices: [
      {
        id: 'a',
        label: "She keeps watch",
        trait: 'security',
        reaction: "She can see three carriages away.",
      },
      {
        id: 'b',
        label: "She has theories",
        trait: 'curiosity',
        reaction: "From up there, she suspects the hats.",
      },
    ],
  },
  {
    id: 'train-54',
    hint: "Something rattled above me.",
    teaser: "I finally looked up.",
    story: "Something clinked above me. I can see exactly one twig.",
    question: "What now?",
    choices: [
      {
        id: 'a',
        label: "Climb up now",
        trait: 'curiosity',
        reaction: "My deputy is very tall. Hop!",
      },
      {
        id: 'b',
        label: "Wait a moment",
        trait: 'security',
        reaction: "Steady… steady… it's a nest!",
      },
    ],
  },
  {
    id: 'train-55',
    hint: "There's a tiny snore up there.",
    teaser: "I found the thief. Sort of.",
    story: "A magpie chick, asleep on our treasure. My pebble is its pillow.",
    question: "What do we do?",
    choices: [
      {
        id: 'a',
        label: "Let it sleep",
        trait: 'compassion',
        reaction: "Shh. Crime is tiring.",
      },
      {
        id: 'b',
        label: "Watch it",
        trait: 'curiosity',
        reaction: "It snores in tiny squeaks.",
      },
    ],
  },
  {
    id: 'train-56',
    hint: "The whole carriage has opinions.",
    teaser: "I got stuck in the middle.",
    story: "The beetle wants his badge. The ladybird says let it sleep.",
    question: "They both looked at me.",
    choices: [
      {
        id: 'a',
        label: "Hear them both",
        trait: 'logic',
        reaction: "It was his grandpa's badge. Ah.",
      },
      {
        id: 'b',
        label: "Sleep on it",
        trait: 'resilience',
        reaction: "I solve everything in my sleep.",
      },
    ],
  },
  {
    id: 'train-57',
    hint: "I'm practising my bird noises.",
    teaser: "I got a very firm no.",
    story: "I asked the magpie for the badge. It said \"KAA\" and sat on it.",
    question: "How do I try again?",
    choices: [
      {
        id: 'a',
        label: "Offer a trade",
        trait: 'logic',
        reaction: "One shiny wrapper. We have a deal!",
      },
      {
        id: 'b',
        label: "Ask gently",
        trait: 'resilience',
        reaction: "\"Kaa,\" I said. \"Kaa,\" it said, softer.",
      },
    ],
  },
  {
    id: 'train-58',
    hint: "Light's dancing on the ceiling.",
    teaser: "I finally get the spoon.",
    story: "The spoon caught the sun. Dots danced all over the ceiling!",
    question: "So that's why!",
    choices: [
      {
        id: 'a',
        label: "Watch it play",
        trait: 'curiosity',
        reaction: "It chased every single dot.",
      },
      {
        id: 'b',
        label: "Make it a toy",
        trait: 'logic',
        reaction: "Bottle caps on a string. It's in love.",
      },
    ],
  },
  {
    id: 'train-59',
    hint: "I hear wings flapping overhead.",
    teaser: "The chick tried to fly.",
    story: "It jumped off the rack and landed in the coats, beak first.",
    question: "What do I say?",
    choices: [
      {
        id: 'a',
        label: "\"You flew!\"",
        trait: 'resilience',
        reaction: "For a second, it really did.",
      },
      {
        id: 'b',
        label: "\"I'll catch you\"",
        trait: 'security',
        reaction: "I'm holding a coat. A big one.",
      },
    ],
  },
  {
    id: 'train-60',
    hint: "There's a ticket smaller than mine.",
    teaser: "Someone chose my seat.",
    story: "The magpie can fly anywhere now. It moved in above my seat.",
    question: "Why do I keep riding?",
    choices: [
      {
        id: 'a',
        label: "New mysteries",
        trait: 'curiosity',
        reaction: "My sandwich just vanished. Deputy?",
      },
      {
        id: 'b',
        label: "My friends",
        trait: 'resilience',
        reaction: "They saved my seat. The window one!",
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
