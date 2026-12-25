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
  recall?: string;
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
    teaser: "A heron stole my seat.",
    story: "She sat by my window and stared. I stared back for a whole field of cows.",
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
    teaser: "Our conductor is a snail.",
    story: "He spent an hour on my ticket. The beetle behind me sighed eleven times.",
    question: "How do I wait nicely?",
    choices: [
      {
        id: 'a',
        label: "Be kind",
        trait: 'compassion',
        reaction: "He punched a tiny heart in mine.",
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
    teaser: "My train seat was humming.",
    story: "It was a suitcase underneath. I hummed back, and it changed key.",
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
        label: "Tell the conductor",
        trait: 'security',
        reaction: "I'd want my bag safe too. It has my good socks.",
      },
    ],
  },
  {
    id: 'train-04',
    hint: "It's getting dark up ahead.",
    teaser: "The train lights went out.",
    story: "We were in a tunnel. A tadpole cried, and I froze. I wanted to help.",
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
    teaser: "I slept past my stop.",
    story: "I woke up in Buttercup town, three stops late, with a leaf on my cheek.",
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
    teaser: "One cricket cookie. Two of us.",
    story: "A heron and I both grabbed the last one on the train. No one let go.",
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
    teaser: "It rained inside the train.",
    story: "One drop every six seconds. Only on my head.",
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
    teaser: "You should've seen this lake.",
    story: "So wide, the sky started under the train. Everyone else slept.",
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
    teaser: "We lost a firefly on the train.",
    story: "The moth minding her fell asleep. I've looked in both my shoes.",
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
    hint: "One stop on this map has no name.",
    teaser: "There's a secret train stop.",
    story: "Our map ends in a blue dot. It's the only stop with no name.",
    question: "How do I find out more?",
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
    teaser: "Someone's scared of trains.",
    story: "A new toad sat in my seat, squeezing his ticket with both hands.",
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
    teaser: "Our train got stuck.",
    story: "Leaves on the track, so we waited two hours. The ants outside looked very busy.",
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
    hint: "Our conductor needs a helper.",
    teaser: "I got to be the conductor!",
    story: "The snail let me punch one ticket. I punched his hat.",
    question: "Ready for another go?",
    choices: [
      {
        id: 'a',
        label: "Give me every ticket!",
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
    recall: "one stop on our map has no name.",
    teaser: "We found the secret stop!",
    story: "It's a quiet pond with one warm rock. It still needs a name.",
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
    teaser: "There's a train talent show!",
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
        reaction: "A shy toad's in. My tummy feels better.",
      },
    ],
  },
  {
    id: 'train-16',
    hint: "Can you juggle on a train?",
    recall: "I joined our train talent show.",
    teaser: "I tried juggling.",
    story: "Two pebbles and a full teacup. The tea is in my pockets now.",
    question: "What should my act be?",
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
    recall: "our train has a talent show.",
    teaser: "My friend whistles with his nose.",
    story: "The shy toad did a whole waltz. Through one nostril.",
    question: "He's shy. How do I help?",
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
    recall: "I'm in our train talent show.",
    teaser: "I forgot my whole act.",
    story: "At rehearsal I bowed to an empty chair, then walked into the curtain.",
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
    recall: "our talent show needs music.",
    teaser: "I met the band.",
    story: "Six crickets. They played so fast, their sheet music flew away.",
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
    recall: "I'm in our train talent show.",
    teaser: "A firefly likes my nose.",
    story: "She lands on it every time I practise. Her name is Trouble.",
    question: "Is she in my act?",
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
    recall: "our talent show is coming up.",
    teaser: "I want to win. A lot.",
    story: "First prize is a golden ticket punch. I've already practised my speech.",
    question: "What matters more?",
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
    recall: "our talent show is coming up.",
    teaser: "The beetle's act is… long.",
    story: "At rehearsal he read out a train timetable. All of it.",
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
    recall: "it's talent show night.",
    teaser: "I got stage fright.",
    story: "My legs went stiff. My toes tried to leave without me.",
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
        reaction: "My friend the toad is shaking too!",
      },
    ],
  },
  {
    id: 'train-24',
    hint: "The tea cart never stops.",
    recall: "it's talent show night.",
    teaser: "The tea lady might miss the show.",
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
    recall: "it's my turn at our talent show.",
    teaser: "I did it! I performed!",
    story: "Everyone clapped! I remember none of it.",
    question: "They want an encore!",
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
    recall: "the talent show is over.",
    teaser: "I came second!",
    story: "My prize is a paper bag of cake crumbs.",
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
    teaser: "The train heater broke.",
    story: "It's snowing outside. The heater clicked once and gave up.",
    question: "I'm freezing. Now what?",
    choices: [
      {
        id: 'a',
        label: "Dance",
        trait: 'resilience',
        reaction: "I can feel my toes again!",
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
    teaser: "The moth is knitting us a scarf.",
    story: "One scarf for all forty seats on the train. She's at seat three.",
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
    teaser: "Our conductor slipped on the ice.",
    story: "The snail slid across the platform and landed in his own hat.",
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
    teaser: "I'm in a drawing contest.",
    story: "I drew a frog on the foggy train window. A tadpole drew one with a crown.",
    question: "What do I draw next?",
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
    teaser: "Our train is stuck in the snow.",
    story: "We're out of tea, too. Only hot water left. Fancy hot water.",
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
    recall: "a moth is knitting us a scarf.",
    teaser: "We ran out of wool.",
    story: "The scarf has to reach forty seats. It stopped at seat twenty.",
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
        reaction: "So that's where all the wool went.",
      },
    ],
  },
  {
    id: 'train-33',
    hint: "A very prickly shadow just got on.",
    teaser: "A freezing hedgehog got on.",
    story: "She hid behind a newspaper. Her spikes came through.",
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
        label: "Ask the conductor",
        trait: 'confidence',
        reaction: "He found a spare! He's a softie.",
      },
    ],
  },
  {
    id: 'train-34',
    hint: "Is that a fin in the frost?",
    teaser: "The ice drew us a picture.",
    story: "It's on the train window. The toad sees a fish. The beetle sees a map.",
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
    teaser: "I sneezed my ticket away.",
    story: "It landed in the heron's tea. I said \"sowwy.\"",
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
    teaser: "It's boiling on the train.",
    story: "They fixed the heater too well. My chocolate bar is a drink now.",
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
    hint: "That long scarf is nearly done.",
    recall: "our moth's scarf is nearly done.",
    teaser: "The moth handed me the needles.",
    story: "There's one seat left to cover, and she wants me to finish it!",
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
    recall: "a moth is knitting us a scarf.",
    teaser: "The giant scarf is done!",
    story: "All forty of us fit under it. One sneeze shakes the whole train.",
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
    teaser: "My sandwich went flying.",
    story: "Fen, our new train driver, brakes very hard. I'm wearing my lunch.",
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
    teaser: "We missed a whole station.",
    story: "Fen, our new driver, forgot to stop. Everyone on the platform waved.",
    question: "How do I cheer Fen up?",
    choices: [
      {
        id: 'a',
        label: "\"I've done it too\"",
        trait: 'compassion',
        reaction: "I told them I once slept past three stops.",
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
    teaser: "We found a secret notebook.",
    story: "Our old driver wrote it in code. We can read one word. Maybe \"onion.\"",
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
    story: "Fen, our new driver, can't see a thing. I can only see me.",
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
    hint: "The beetle's writing a very long letter.",
    teaser: "Someone complained about Fen.",
    story: "The beetle wrote seven pages on our new driver. With drawings.",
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
    teaser: "I sat up front with the driver!",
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
    teaser: "The train rolled backwards!",
    story: "We slid down a steep hill. Fen, our new driver, went very squeaky.",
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
    teaser: "Our driver forgot the words.",
    story: "Fen said \"Next stop…\" on the speaker. Then nothing.",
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
    teaser: "Our train stopped for an egg.",
    story: "It was on the track. Fen, our driver, spotted it just in time.",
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
    teaser: "Our driver had a big test.",
    story: "An inspector came to watch Fen drive. I sat up straight too.",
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
        reaction: "I said Fen stops for eggs. Twice.",
      },
    ],
  },
  {
    id: 'train-49',
    hint: "Fen's opening a letter.",
    recall: "our new driver had a big test.",
    teaser: "Our new driver passed the test!",
    story: "Fen's report says: \"Good driver. Loud passengers.\"",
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
    teaser: "Our old driver came to visit.",
    story: "He rode along while Fen drove. He smiled before every bend.",
    question: "What do I do?",
    choices: [
      {
        id: 'a',
        label: "Ask how Fen's doing",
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
    teaser: "There's a thief on the train!",
    story: "A spoon, a badge and a button are gone. I checked my own pockets.",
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
    recall: "a thief is loose on our train.",
    teaser: "I slept through a robbery.",
    story: "I left out a shiny pebble as a trap. I dozed off. The pebble's gone.",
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
    recall: "the train thief took my pebble.",
    teaser: "I've got a detective partner.",
    story: "The heron found me under a seat, hunting for clues. She wants in!",
    question: "What's her job?",
    choices: [
      {
        id: 'a',
        label: "Keeping watch",
        trait: 'security',
        reaction: "She can see three carriages away.",
      },
      {
        id: 'b',
        label: "Having theories",
        trait: 'curiosity',
        reaction: "From up there, she suspects the hats.",
      },
    ],
  },
  {
    id: 'train-54',
    hint: "Something rattled above me.",
    recall: "we're after a train thief.",
    teaser: "I heard a clink above my seat.",
    story: "Something's up in the luggage rack. All I can see is one twig.",
    question: "What now?",
    choices: [
      {
        id: 'a',
        label: "Climb up now",
        trait: 'curiosity',
        reaction: "The heron gave me a lift. Hop!",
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
    recall: "we've been after a train thief.",
    teaser: "I found our thief. It's a baby.",
    story: "A magpie chick, asleep on all our treasure. My pebble is its pillow.",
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
    recall: "a magpie chick is our thief.",
    teaser: "I got stuck in an argument.",
    story: "The beetle wants his badge back. The ladybird says let the chick sleep.",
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
    recall: "a magpie chick has our things.",
    teaser: "The tiny thief said no.",
    story: "I asked it for the beetle's badge. It said \"KAA\" and sat on it.",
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
    recall: "a magpie chick stole our spoon.",
    teaser: "I know why the chick took a spoon.",
    story: "It catches the sun! Dots of light danced all over the ceiling.",
    question: "So what do we do?",
    choices: [
      {
        id: 'a',
        label: "Watch them dance",
        trait: 'curiosity',
        reaction: "The chick chased every single dot.",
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
    recall: "a magpie chick moved in with us.",
    teaser: "The magpie chick tried to fly.",
    story: "It jumped off our luggage rack and landed in the coats, beak first.",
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
    teaser: "I have a magpie neighbour now.",
    story: "It can fly anywhere, and it moved in right above my train seat.",
    question: "What's the best bit?",
    choices: [
      {
        id: 'a',
        label: "The mysteries",
        trait: 'curiosity',
        reaction: "My sandwich just vanished. Perfect!",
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
