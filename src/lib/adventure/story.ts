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
  story: string;
  question: string;
  choices: [StoryChoice, StoryChoice];
};

export type StoryPick = { episode: string; choice: StoryChoiceId };

export const TRAIN_STORY: StoryEpisode[] = [
  {
    id: 'train-01',
    story: 'A heron took my window seat. I stared at it for a full minute. It did not blink.',
    question: 'What should I have done?',
    choices: [
      {
        id: 'a',
        label: 'Stare harder',
        trait: 'confidence',
        reaction: "That's what I told the heron. With my eyes.",
        next: "The heron was back today. It saved me the window seat. We're not friends. We're close.",
      },
      {
        id: 'b',
        label: 'Find another seat',
        trait: 'security',
        reaction: 'Fair. The aisle seat had a better view of the snack cart anyway.',
        next: 'I took the aisle seat again. The heron looked almost disappointed.',
      },
    ],
  },
  {
    id: 'train-02',
    story: 'The conductor is a snail. He checks one ticket per station. A beetle behind me started grumbling.',
    question: 'What do I say to the beetle?',
    choices: [
      {
        id: 'a',
        label: "He's doing his best",
        trait: 'compassion',
        reaction: 'The snail heard. He punched my ticket twice, as a thank you.',
        next: 'The snail conductor waved at me today. It took a while, but it happened.',
      },
      {
        id: 'b',
        label: 'Do the maths for him',
        trait: 'logic',
        reaction: 'Nine seats, one snail, four stations. The beetle sat down.',
        next: "The beetle asked me to work out his arrival time. I'm the train's maths frog now.",
      },
    ],
  },
  {
    id: 'train-03',
    story: 'Somebody left a suitcase under my seat. It hummed. Quietly, but it hummed.',
    question: 'Do I open it?',
    choices: [
      {
        id: 'a',
        label: 'Open it',
        trait: 'curiosity',
        reaction: 'It was full of sleeping fireflies. I closed it very gently.',
        next: 'The firefly suitcase has an owner: a moth. She let me hold one. It tickled.',
      },
      {
        id: 'b',
        label: 'Give it to the snail',
        trait: 'security',
        reaction: "Handed over. At his speed, it'll reach lost property by spring.",
        next: 'The humming suitcase belongs to a moth. She showed me inside: sleeping fireflies.',
      },
    ],
  },
  {
    id: 'train-04',
    story: 'The train stopped in a tunnel. Lights out. Somebody small started crying two rows back.',
    question: 'What do I do?',
    choices: [
      {
        id: 'a',
        label: 'Go sit with them',
        trait: 'compassion',
        reaction: 'It was a tadpole on its first ride. We counted to a hundred together.',
        next: 'The tadpole from the tunnel found me today. It can count to two hundred now.',
      },
      {
        id: 'b',
        label: 'Croak a song',
        trait: 'confidence',
        reaction: 'Three verses. The whole carriage joined in. Badly.',
        next: "People keep humming my tunnel song. I'm sort of a big deal in carriage four.",
      },
    ],
  },
  {
    id: 'train-05',
    story: 'I fell asleep and woke up three stops too far. New station. No idea where.',
    question: 'Now what?',
    choices: [
      {
        id: 'a',
        label: 'Look around first',
        trait: 'curiosity',
        reaction: "Found a pond I'd never seen. Tiny. Excellent mud.",
        next: 'I got off at the tiny pond stop on purpose today. The mud holds up.',
      },
      {
        id: 'b',
        label: 'Straight back, no fuss',
        trait: 'resilience',
        reaction: 'Next train back, eight minutes. A mistake is just a longer ride.',
        next: 'I stayed awake the whole ride today. Mostly.',
      },
    ],
  },
  {
    id: 'train-06',
    story: 'The tea cart had one cricket cookie left. The heron and I reached for it together.',
    question: 'Who gets it?',
    choices: [
      {
        id: 'a',
        label: 'Split it',
        trait: 'compassion',
        reaction: 'Half each. The heron eats very loudly.',
        next: "The heron bought me a whole cookie today. Didn't say a word. Just slid it over.",
      },
      {
        id: 'b',
        label: 'Flip a pebble for it',
        trait: 'logic',
        reaction: 'The pebble said frog. Fair is fair.',
        next: 'The heron brought its own pebble today. It wants a rematch.',
      },
    ],
  },
  {
    id: 'train-07',
    story: 'The roof leaked right onto my seat. Just mine. The whole ride.',
    question: 'How do I take it?',
    choices: [
      {
        id: 'a',
        label: 'Laugh about it',
        trait: 'resilience',
        reaction: "I'm a frog. Getting rained on is sort of the job.",
        next: "Same seat, still leaks. I've started calling it my shower seat.",
      },
      {
        id: 'b',
        label: 'Work out a fix',
        trait: 'logic',
        reaction: 'One leaf, two twigs. Dry as a stone.',
        next: 'My leaf roof is still up. Two passengers asked me to build theirs.',
      },
    ],
  },
  {
    id: 'train-08',
    story: "We passed a lake so big I couldn't see the other side. Everybody else was asleep.",
    question: 'Do I wake them up?',
    choices: [
      {
        id: 'a',
        label: 'Wake the carriage',
        trait: 'confidence',
        reaction: 'I croaked "LAKE!" Everyone looked. Nobody was mad.',
        next: 'The carriage made me the official view announcer. I take it very seriously.',
      },
      {
        id: 'b',
        label: 'Keep it to myself',
        trait: 'security',
        reaction: 'Just me and the lake. It felt like a secret worth keeping.',
        next: 'We passed the big lake again. Still mine. Still quiet.',
      },
    ],
  },
  {
    id: 'train-09',
    story: 'The moth asked me to mind the firefly suitcase while she napped. One firefly got out.',
    question: 'What now?',
    choices: [
      {
        id: 'a',
        label: 'Chase it down',
        trait: 'resilience',
        reaction: "Four carriages. I got it. I'm not saying how I looked.",
        next: 'The escaped firefly rides on my shoulder now. It picked me.',
      },
      {
        id: 'b',
        label: 'Wake her and say so',
        trait: 'confidence',
        reaction: 'She laughed. That one always escapes. Its name is Trouble.',
        next: 'Trouble the firefly got out again. The moth just pointed at me.',
      },
    ],
  },
  {
    id: 'train-10',
    story: 'I found the train map. One stop at the very end has no name. Just a dot.',
    question: 'What do I do about the dot?',
    choices: [
      {
        id: 'a',
        label: 'Ask everybody',
        trait: 'curiosity',
        reaction: 'Nine answers, all different. The snail just smiled. Slowly.',
        next: 'I asked the snail about the dot again. He said "soon". It took him a minute.',
      },
      {
        id: 'b',
        label: 'Count the stops to it',
        trait: 'logic',
        reaction: 'Four stops left. One ride at a time. I can do sums.',
        next: "I'm keeping a tally of stops on my ticket. The dot is getting closer.",
      },
    ],
  },
  {
    id: 'train-11',
    story: 'A toad was in my seat, gripping its ticket with both hands. First ride, I think.',
    question: 'What do I do?',
    choices: [
      {
        id: 'a',
        label: 'Let it stay',
        trait: 'compassion',
        reaction: 'I showed it the window trick. You breathe on the glass and draw.',
        next: 'The toad saved me a seat today. We drew on the window the whole way.',
      },
      {
        id: 'b',
        label: 'Sit close by',
        trait: 'security',
        reaction: 'One row back. Close enough to help, far enough to nap.',
        next: 'The toad rides alone now. It nodded at me like a regular.',
      },
    ],
  },
  {
    id: 'train-12',
    story: 'Leaves on the track. Two hours at a station with one bench and no snacks.',
    question: 'How do I spend it?',
    choices: [
      {
        id: 'a',
        label: 'Explore the station',
        trait: 'curiosity',
        reaction: 'Behind the bench: a cricket band rehearsing. Free concert.',
        next: 'The cricket band was on the train today. They take requests.',
      },
      {
        id: 'b',
        label: 'Wait it out',
        trait: 'resilience',
        reaction: "Two hours of nothing. I'm weirdly good at it.",
        next: 'No delay today. I almost missed the bench.',
      },
    ],
  },
  {
    id: 'train-13',
    story: 'The snail asked me to punch tickets for carriage four. Me. With the official puncher.',
    question: 'Do I take the job?',
    choices: [
      {
        id: 'a',
        label: 'Punch them all',
        trait: 'confidence',
        reaction: 'Forty tickets. Perfect holes. I may have found my calling.',
        next: "The snail let me keep the puncher for one more ride. I've been practising.",
      },
      {
        id: 'b',
        label: 'Ask how first',
        trait: 'logic',
        reaction: "There's a method. Corner, squeeze, nod. I nailed the nod.",
        next: "Corner, squeeze, nod. The snail says I'm nearly as fast as him. Hm.",
      },
    ],
  },
  {
    id: 'train-14',
    story: 'We reached the dot on the map. A quiet pond, one empty rock. The snail says the stop still needs a name.',
    question: 'What do I call it?',
    choices: [
      {
        id: 'a',
        label: 'Far Enough',
        trait: 'resilience',
        reaction: 'Far Enough. The snail is making the sign. Expect it by winter.',
        next: 'The sign says Far Enough now. I waved at it from the window.',
      },
      {
        id: 'b',
        label: 'Home Too',
        trait: 'security',
        reaction: "Home Too. I've already got one home. Now there are two.",
        next: 'The sign says Home Too now. I waved at it from the window.',
      },
    ],
  },
  {
    id: 'train-15',
    story: 'The snail pinned up a notice: talent night in carriage four. Sign-up sheet. One pencil, tied to a string.',
    question: 'Do I sign up?',
    choices: [
      {
        id: 'a',
        label: 'Sign up first',
        trait: 'confidence',
        reaction: 'First name on the sheet. In capitals. No turning back now.',
        next: 'My name is still top of the talent sheet. The toad signed right under it.',
      },
      {
        id: 'b',
        label: 'See who else is in',
        trait: 'logic',
        reaction: 'Three names so far. All crickets. I like my odds.',
        next: 'I signed the talent sheet after all. Fourth, right under the crickets.',
      },
    ],
  },
  {
    id: 'train-16',
    story: 'I need an act for talent night. I can croak, juggle two pebbles, or balance a teacup. Not all at once. I checked.',
    question: 'Which act?',
    choices: [
      {
        id: 'a',
        label: 'Try something new',
        trait: 'curiosity',
        reaction: 'Teacup balancing it is. I own no teacup. Details.',
        next: "I borrowed a teacup from the tea cart. I've dropped it twice. It bounces.",
      },
      {
        id: 'b',
        label: 'Stick with croaking',
        trait: 'security',
        reaction: "Croaking. I've been doing it my whole life. Solid choice.",
        next: 'I practised my croak between stations. The beetle asked me to keep it down.',
      },
    ],
  },
  {
    id: 'train-17',
    story: 'The toad wants to enter talent night but says it has no talent. It can whistle through one nostril. I heard it.',
    question: 'What do I tell the toad?',
    choices: [
      {
        id: 'a',
        label: 'That counts. Enter!',
        trait: 'compassion',
        reaction: "The toad signed up. Its handwriting shook, but it's on the sheet.",
        next: "The toad practised its nostril whistle all ride. It's getting a second note.",
      },
      {
        id: 'b',
        label: 'Offer to go on together',
        trait: 'security',
        reaction: 'A duo. The toad whistles, I stand next to it. Teamwork.',
        next: "The toad and I rehearsed. It whistles, I nod along. We're tight.",
      },
    ],
  },
  {
    id: 'train-18',
    story: 'Rehearsal went badly. My act fell apart in front of the whole carriage. The heron watched. It did not clap.',
    question: 'How do I take it?',
    choices: [
      {
        id: 'a',
        label: 'Go again right away',
        trait: 'resilience',
        reaction: "Second try was worse. Third was okay. I'll take okay.",
        next: 'Rehearsal went better today. The heron clapped once. With one wing. I counted.',
      },
      {
        id: 'b',
        label: 'Work out what went wrong',
        trait: 'logic',
        reaction: 'I started too fast. Slow start, big finish. Noted on my ticket.',
        next: 'Slow start, big finish. It worked today. The heron nodded. Barely, but it nodded.',
      },
    ],
  },
  {
    id: 'train-19',
    story: "There's a cricket band in carriage two. They need someone to hold the song sheet. It's twelve pages. They play fast.",
    question: 'Do I help?',
    choices: [
      {
        id: 'a',
        label: 'Hold the sheet',
        trait: 'compassion',
        reaction: 'I turned every page on time. One upside down. Nobody noticed.',
        next: "The crickets call me Page Frog now. I think it's a compliment.",
      },
      {
        id: 'b',
        label: 'Ask how the song works',
        trait: 'curiosity',
        reaction: "It's the same four notes in different hats. Music is a trick. A good one.",
        next: "I can hum the crickets' whole song now. Four notes. Many hats.",
      },
    ],
  },
  {
    id: 'train-20',
    story: "The moth's boldest firefly, Trouble, keeps landing on my nose while I practise. She says it wants to be in my act.",
    question: 'Does Trouble get a part?',
    choices: [
      {
        id: 'a',
        label: 'See what it can do',
        trait: 'curiosity',
        reaction: 'It can blink in time. Roughly. We have a light show now.',
        next: "Trouble blinked on the beat twice today. I'm calling that rehearsed.",
      },
      {
        id: 'b',
        label: 'Solo act, sorry',
        trait: 'confidence',
        reaction: "Trouble took it well. It's sitting on my head instead. Supervising.",
        next: 'Trouble watched my whole practice from the luggage rack. Tough crowd.',
      },
    ],
  },
  {
    id: 'train-21',
    story: 'A second notice went up: talent night has a prize. A golden ticket puncher. Everyone got very serious.',
    question: 'Does the prize change things?',
    choices: [
      {
        id: 'a',
        label: 'I want that puncher',
        trait: 'confidence',
        reaction: "I've pictured it on my shelf. I don't have a shelf. I'll get one.",
        next: 'I measured a spot for the golden puncher. Just in case. No pressure.',
      },
      {
        id: 'b',
        label: "I'm here for the fun",
        trait: 'security',
        reaction: 'Prize or no prize, I get to stand on a seat and show off.',
        next: "Everyone's nervous about the prize. I'm just enjoying the snacks.",
      },
    ],
  },
  {
    id: 'train-22',
    story: "The beetle's act is reading the timetable out loud. All of it. He asked me if it's any good.",
    question: 'What do I say?',
    choices: [
      {
        id: 'a',
        label: 'Tell him kindly',
        trait: 'compassion',
        reaction: "I said it needs a big finish. He's adding the weekend times. Bold.",
        next: 'The beetle added a drumroll before the weekend times. It helps. A bit.',
      },
      {
        id: 'b',
        label: 'Help him fix it',
        trait: 'logic',
        reaction: 'We cut it to the three best departures. Tight set.',
        next: "The beetle's timetable act is down to three departures. People clapped.",
      },
    ],
  },
  {
    id: 'train-23',
    story: 'Stage fright. It showed up two stops before my turn to rehearse. My legs went on strike.',
    question: 'What helps?',
    choices: [
      {
        id: 'a',
        label: 'Breathe and go on',
        trait: 'resilience',
        reaction: 'Four slow breaths. Legs came back. Slightly wobbly, but mine.',
        next: 'The wobbly legs came back today. I breathed. They left. I know the trick now.',
      },
      {
        id: 'b',
        label: 'Tell the toad',
        trait: 'security',
        reaction: 'The toad has it too. We were nervous together. It halves.',
        next: "The toad and I have a signal for nerves now. One blink means 'me too'.",
      },
    ],
  },
  {
    id: 'train-24',
    story: "The ladybird who runs the tea cart can't leave it. Talent night is tomorrow and she'll miss the whole show.",
    question: 'Can I fix that?',
    choices: [
      {
        id: 'a',
        label: 'Bring the show to her',
        trait: 'compassion',
        reaction: 'We moved the stage next to the tea cart. Closer to snacks. Everybody wins.',
        next: 'The stage is by the tea cart now. The ladybird saved me a front-row biscuit.',
      },
      {
        id: 'b',
        label: 'Rig up a mirror',
        trait: 'logic',
        reaction: 'Two spoons and a window. She can see the whole stage. Upside down, but still.',
        next: 'The ladybird watched rehearsal through my spoon mirror. She says we look taller.',
      },
    ],
  },
  {
    id: 'train-25',
    story: 'Talent night! The toad whistled. The beetle read three departures. Then they called my name and it went very quiet.',
    question: 'How do I walk on?',
    choices: [
      {
        id: 'a',
        label: 'Big entrance',
        trait: 'confidence',
        reaction: 'I slid in on my knees. Frogs are built for it. The crowd lost it.',
        next: "People are still talking about my knee slide. I've been asked to teach it.",
      },
      {
        id: 'b',
        label: 'Wave to my friends first',
        trait: 'security',
        reaction: "The toad waved back with both hands. Then I couldn't stop grinning.",
        next: 'The toad says my wave was the best part. It may be biased.',
      },
    ],
  },
  {
    id: 'train-26',
    story: 'The golden puncher went to the cricket band. Fair. They were great. I came second. Second gets a bag of crumbs.',
    question: 'How do I feel about second?',
    choices: [
      {
        id: 'a',
        label: 'Proud of it',
        trait: 'resilience',
        reaction: 'Second place, first try. And these are excellent crumbs.',
        next: 'I finished the second-place crumbs. Worth every wobbly rehearsal.',
      },
      {
        id: 'b',
        label: 'Share the crumbs',
        trait: 'compassion',
        reaction: 'Crumbs for the whole carriage. The heron took two. I saw.',
        next: 'Carriage four still smells like victory crumbs. Second place, shared.',
      },
    ],
  },
  {
    id: 'train-27',
    story: 'First snow. The train windows went white, and the heater in carriage four made one sad click and stopped.',
    question: "What's the plan?",
    choices: [
      {
        id: 'a',
        label: 'Keep moving',
        trait: 'resilience',
        reaction: 'Star jumps in the aisle. Warm in a minute. The heron pretended not to know me.',
        next: "I did my warm-up jumps again today. The toad joined in. The heron still won't.",
      },
      {
        id: 'b',
        label: 'Find the problem',
        trait: 'logic',
        reaction: 'I looked behind the heater. One loose wire and a very old sandwich.',
        next: 'The heater still clicks and quits. The old sandwich is gone, though. Progress.',
      },
    ],
  },
  {
    id: 'train-28',
    story: "The moth started knitting a scarf. One scarf, long enough for the whole carriage. She's on seat three of forty.",
    question: 'Do I help?',
    choices: [
      {
        id: 'a',
        label: 'Learn to knit',
        trait: 'curiosity',
        reaction: "I knitted four rows. Three are knots. The moth called it 'texture'.",
        next: "I knitted a whole row with no knots today. I'm told it's the wrong colour.",
      },
      {
        id: 'b',
        label: 'Hold the wool',
        trait: 'compassion',
        reaction: 'I held the wool for nine stations. My arms are noodles. Worth it.',
        next: "I'm the official wool holder now. It's mostly sitting. I'm great at it.",
      },
    ],
  },
  {
    id: 'train-29',
    story: "The snail slipped on the icy platform. He's fine. But he's going even slower now, and the train can't leave without him.",
    question: 'What do I do?',
    choices: [
      {
        id: 'a',
        label: 'Carry him aboard',
        trait: 'compassion',
        reaction: "He's heavier than he looks. It's the shell. He thanked me for six minutes.",
        next: 'The snail lets me carry him over the ice now. He rings his bell the whole way.',
      },
      {
        id: 'b',
        label: 'Scatter some grit',
        trait: 'logic',
        reaction: 'Sand from the plant pot. He crossed with full grip. Top speed: still snail.',
        next: "I gritted the platform before the snail got there. He called me 'management'.",
      },
    ],
  },
  {
    id: 'train-30',
    story: 'I breathed on the window and drew a frog. A tadpole in the next seat drew a bigger one beside mine. With a crown.',
    question: 'How do I answer that?',
    choices: [
      {
        id: 'a',
        label: 'Draw a bigger crown',
        trait: 'confidence',
        reaction: "Mine has a cape now too. This isn't over.",
        next: "The tadpole gave its window frog a castle. I've been outdrawn by a baby.",
      },
      {
        id: 'b',
        label: 'Ask it to teach me',
        trait: 'curiosity',
        reaction: 'The trick is a wet fingertip. Tadpoles know things.',
        next: 'The tadpole taught me to draw crowns. All my window frogs are royal now.',
      },
    ],
  },
  {
    id: 'train-31',
    story: "Snowdrift on the track. We're stuck between stations, and the tea cart is out of everything except hot water.",
    question: 'How do we get through it?',
    choices: [
      {
        id: 'a',
        label: 'Tell a story',
        trait: 'confidence',
        reaction: 'I told the one about the heron and the cookie. The heron corrected me twice.',
        next: "People asked for another story today. I'm running low on true ones.",
      },
      {
        id: 'b',
        label: 'Wait and stay cosy',
        trait: 'security',
        reaction: 'Hot water, a shared blanket, snow outside. Honestly? Not bad.',
        next: "We weren't even stuck today and I missed the blanket pile.",
      },
    ],
  },
  {
    id: 'train-32',
    story: 'The scarf reached seat twenty and the wool ran out. Halfway. The moth looked at it for a long time.',
    question: 'What now?',
    choices: [
      {
        id: 'a',
        label: 'Ask the carriage',
        trait: 'confidence',
        reaction: 'I stood on a seat and asked. Nine balls of wool. One was a sock.',
        next: "The scarf has a sock in it now. Row twenty-one. It's the best row.",
      },
      {
        id: 'b',
        label: 'Unpick my knots',
        trait: 'resilience',
        reaction: 'My bad rows had loads of spare wool in them. For once, a plus.',
        next: 'I redid my knotted rows properly. Slower this time. They held.',
      },
    ],
  },
  {
    id: 'train-33',
    story: "A hedgehog got on, shivering, with no ticket and no coins. The snail hadn't reached our row yet.",
    question: 'What do I do?',
    choices: [
      {
        id: 'a',
        label: 'Share my seat',
        trait: 'compassion',
        reaction: "It's a prickly seatmate. I've had worse. I've sat by the heron.",
        next: 'The hedgehog rode with us again. Paid ticket this time. It showed me twice.',
      },
      {
        id: 'b',
        label: 'Speak up to the snail',
        trait: 'confidence',
        reaction: "The snail said winter rides for the cold are free. It's a rule. Since just now.",
        next: "The snail's new winter rule is on the notice board. In very small writing.",
      },
    ],
  },
  {
    id: 'train-34',
    story: "Ice on the inside of the window made a shape. The toad says it's a fish. The beetle says it's a map.",
    question: 'What do I see?',
    choices: [
      {
        id: 'a',
        label: 'Look closer',
        trait: 'curiosity',
        reaction: "Up close it's hundreds of tiny ferns. Nobody was right. Everybody was thrilled.",
        next: "New ice ferns on the window today. We've stopped arguing and started naming them.",
      },
      {
        id: 'b',
        label: 'Could be both',
        trait: 'security',
        reaction: 'A fish-shaped map. Both of them liked that. Peace in row six.',
        next: 'The toad and the beetle are drawing a fish map together now. I started that.',
      },
    ],
  },
  {
    id: 'train-35',
    story: "I caught a cold. One sneeze sent my ticket flying down the whole carriage. It landed in the heron's tea.",
    question: 'How do I handle it?',
    choices: [
      {
        id: 'a',
        label: 'Say sorry properly',
        trait: 'compassion',
        reaction: "The heron fished it out and dried it on the lamp. Didn't even sigh.",
        next: "The heron left a lemon slice on my seat today. For the cold. I'm fine. I'm FINE.",
      },
      {
        id: 'b',
        label: 'Rest and ride it out',
        trait: 'resilience',
        reaction: 'I slept for six stops under the unfinished scarf. Best seat on the train.',
        next: "The cold's nearly gone. I rode under the scarf again anyway. Medical reasons.",
      },
    ],
  },
  {
    id: 'train-36',
    story: "The heater started working. Then it wouldn't stop. Carriage four is now a sauna and my snack melted.",
    question: "What's the move?",
    choices: [
      {
        id: 'a',
        label: 'Open a window a bit',
        trait: 'logic',
        reaction: 'One window, two fingers wide. Warm feet, cool face. I should run trains.',
        next: 'My two-finger window rule is official. The snail wrote it down. It took a stop.',
      },
      {
        id: 'b',
        label: 'Make the best of it',
        trait: 'resilience',
        reaction: 'Everyone took their coats off and we had a beach day. In a blizzard.',
        next: "Someone brought a sun hat today. The heater's fixed, but the beach days stay.",
      },
    ],
  },
  {
    id: 'train-37',
    story: "The scarf is at seat thirty-nine. One seat to go. The moth's wings are tired, and she handed me the needles.",
    question: 'Do I finish it?',
    choices: [
      {
        id: 'a',
        label: 'Knit the last row',
        trait: 'confidence',
        reaction: "My row is wobbly and it's the last thing anyone will see. I'm proud anyway.",
        next: "The last row of the scarf is mine. Wobbly. Everyone's seen it. I regret nothing.",
      },
      {
        id: 'b',
        label: 'Let everyone add a stitch',
        trait: 'compassion',
        reaction: "Forty passengers, forty stitches. The heron's is very neat. Of course it is.",
        next: 'Everyone points out their own stitch on the scarf. I know all forty by heart.',
      },
    ],
  },
  {
    id: 'train-38',
    story: 'The scarf is done. One scarf, forty seats, the whole of carriage four inside it. The snail got the end with the sock.',
    question: 'What do I say to the carriage?',
    choices: [
      {
        id: 'a',
        label: 'Three cheers for the moth',
        trait: 'compassion',
        reaction: 'Three cheers, forty voices. The moth hid behind her wings. Happy hiding.',
        next: "The moth is already planning mittens. For forty. I've been warned.",
      },
      {
        id: 'b',
        label: 'Same seats next winter',
        trait: 'security',
        reaction: "Everyone agreed. Same seats, same scarf. That's a promise with wool on it.",
        next: 'The scarf lives on the luggage rack now, rolled up. Waiting for next winter.',
      },
    ],
  },
  {
    id: 'train-39',
    story: 'The train stopped so hard my snack left my hands. New driver. A newt. I could hear it apologising through the wall.',
    question: 'What do I do?',
    choices: [
      {
        id: 'a',
        label: 'Go and say hello',
        trait: 'curiosity',
        reaction: "The newt's name is Fen. First week. Its hat is too big. I like it already.",
        next: "Fen the newt waved at me from the driver's cab today. Then we stopped. Hard.",
      },
      {
        id: 'b',
        label: 'Hold on tighter',
        trait: 'resilience',
        reaction: "Both hands on the seat, snack in my mouth. I'm ready for anything now.",
        next: "Another hard stop today. I didn't drop a crumb. The driver's a newt called Fen.",
      },
    ],
  },
  {
    id: 'train-40',
    story: 'Fen missed a station. Sailed right past it. A whole platform of passengers watched us go by.',
    question: 'What do I tell Fen?',
    choices: [
      {
        id: 'a',
        label: 'Everyone misses one',
        trait: 'compassion',
        reaction: 'I told Fen about the day I slept past three stops. It laughed. A lot.',
        next: 'Fen stopped at every station today. A little early at one. Still counts.',
      },
      {
        id: 'b',
        label: 'Count stops together',
        trait: 'logic',
        reaction: 'We made a list of stops on the cab wall. Big letters. Tick as you go.',
        next: 'Fen ticks the stops off the wall list now. I checked. Every one.',
      },
    ],
  },
  {
    id: 'train-41',
    story: "The old driver, a tortoise, left Fen a notebook. Forty years of notes. Fen can't read the handwriting.",
    question: 'How do I help?',
    choices: [
      {
        id: 'a',
        label: 'Crack the handwriting',
        trait: 'curiosity',
        reaction: "Page one says 'brake early, wave often.' Or 'bake pearly.' I'm fairly sure it's the first.",
        next: "We decoded another page of the tortoise's notebook. It's mostly weather and sandwiches.",
      },
      {
        id: 'b',
        label: 'Ask the tortoise himself',
        trait: 'confidence',
        reaction: 'He lives by the second stop. He read us three pages and fell asleep mid-word.',
        next: "The tortoise sent a note for Fen. One line: 'You're doing fine.' Very slow handwriting.",
      },
    ],
  },
  {
    id: 'train-42',
    story: 'Fog. Thick as soup. Fen slowed the train to a crawl and asked if someone could watch the track from the front window.',
    question: 'Do I volunteer?',
    choices: [
      {
        id: 'a',
        label: 'Take the lookout',
        trait: 'confidence',
        reaction: "I called out every signal. 'Green!' 'Green!' 'Cow!' We stopped for the cow.",
        next: 'Fen asked for me as lookout again. I have a spot at the front window now.',
      },
      {
        id: 'b',
        label: 'Go slow, stay calm',
        trait: 'security',
        reaction: "We rolled through at walking pace. Slow is fine when you can't see.",
        next: 'The fog cleared today. Fen kept it slow anyway, just for a bit. I liked that.',
      },
    ],
  },
  {
    id: 'train-43',
    story: 'The beetle wrote a complaint about the bumpy stops. A long one. He wants every passenger to sign it.',
    question: 'Do I sign?',
    choices: [
      {
        id: 'a',
        label: "No. Fen's learning",
        trait: 'compassion',
        reaction: "I wrote 'give the newt a month' on it and signed that.",
        next: "The beetle crossed out half his complaint. He says today's stops were 'acceptable'.",
      },
      {
        id: 'b',
        label: 'Rewrite it as tips',
        trait: 'logic',
        reaction: "Same paper, new title: 'Things that help.' Fen pinned it up in the cab.",
        next: "Fen's using the tips list. Tip four was mine. The stops are getting softer.",
      },
    ],
  },
  {
    id: 'train-44',
    story: "Fen let me sit in the driver's cab for one stop. There are forty-one buttons. I was told to touch none of them.",
    question: 'What do I do in there?',
    choices: [
      {
        id: 'a',
        label: 'Ask what each does',
        trait: 'curiosity',
        reaction: "One is the horn. One is the lights. Thirty-nine are 'not sure, the tortoise never said'.",
        next: 'Fen found out what button twelve does. Wipers. Thirty-eight mysteries left.',
      },
      {
        id: 'b',
        label: 'Hands on my knees',
        trait: 'security',
        reaction: "I touched nothing for a whole stop. It's the hardest thing I've ever done.",
        next: "Fen says I'm the only visitor who's touched no buttons. I've been invited back.",
      },
    ],
  },
  {
    id: 'train-45',
    story: "Leaves, rain and a hill. The train slipped backwards. Just a little. Fen's voice on the speaker went very high.",
    question: 'What do I do?',
    choices: [
      {
        id: 'a',
        label: 'Start a cheer',
        trait: 'confidence',
        reaction: "Carriage four chanted 'Go, Fen!' We crept over the top. The windows shook.",
        next: 'We made the hill first try today. Carriage four cheered anyway. Tradition.',
      },
      {
        id: 'b',
        label: 'Trust it and wait',
        trait: 'resilience',
        reaction: 'Second try, a slower run-up, and over we went. Hills take two goes sometimes.',
        next: 'Fen takes the hill slowly now. No slipping. I barely noticed it today.',
      },
    ],
  },
  {
    id: 'train-46',
    story: "Fen tried the speaker for the first time. 'Next stop,' it said, and then forgot the name. Long pause.",
    question: 'How do I help?',
    choices: [
      {
        id: 'a',
        label: 'Shout it out',
        trait: 'confidence',
        reaction: "'REED BANK!' Forty of us, all at once. Fen said thank you over the speaker.",
        next: "Carriage four shouts the stop names with Fen now. We're very loud. It's great.",
      },
      {
        id: 'b',
        label: 'Make name cards',
        trait: 'logic',
        reaction: 'One card per stop, in order, on a ring. Fen flips as it goes.',
        next: 'Fen got every stop name right today. The cards are getting worn at the edges.',
      },
    ],
  },
  {
    id: 'train-47',
    story: 'A bird left an egg on the track. Fen stopped the train a whisker away, and nobody knew what to do next.',
    question: 'What do I do?',
    choices: [
      {
        id: 'a',
        label: 'Move it gently',
        trait: 'compassion',
        reaction: "I carried it to a nest by the fence. It's warm. Something in there kicked me.",
        next: 'We passed the nest today. The egg has a crack in it. Fen slowed down to look.',
      },
      {
        id: 'b',
        label: 'Wait for the bird',
        trait: 'resilience',
        reaction: 'Twenty minutes. The bird came back, looked at us, and took its egg. No thanks given.',
        next: "The egg bird sits on the fence when we pass now. I think that's her thank-you.",
      },
    ],
  },
  {
    id: 'train-48',
    story: 'Test day. An inspector got on with a clipboard to watch Fen drive. A stork. Very tall. Very quiet.',
    question: 'How do I help Fen?',
    choices: [
      {
        id: 'a',
        label: "Act like it's normal",
        trait: 'security',
        reaction: 'I read my ticket for nine stops like it was a great book. Calm spreads.',
        next: "The inspector rides again tomorrow. Fen's hat is on straight. That's new.",
      },
      {
        id: 'b',
        label: 'Tell her about Fen',
        trait: 'confidence',
        reaction: 'I told the stork about the egg and the fog. She wrote something down. Twice.',
        next: "The stork nodded at me today. I think I'm a witness now.",
      },
    ],
  },
  {
    id: 'train-49',
    story: "The stork handed Fen a paper. Passed. One note at the bottom: 'Stops are firm. Passengers are loud.'",
    question: 'How do we celebrate?',
    choices: [
      {
        id: 'a',
        label: 'Cheer the roof off',
        trait: 'confidence',
        reaction: "We were so loud the stork wrote 'see note' and underlined it.",
        next: "Fen framed the pass paper in the cab. The 'loud' note is the best bit.",
      },
      {
        id: 'b',
        label: 'A quiet well done',
        trait: 'compassion',
        reaction: "I knocked on the cab and said 'knew you would.' Fen's hat fell off.",
        next: "Fen keeps the pass paper under its hat. I've seen it check. Twice a ride.",
      },
    ],
  },
  {
    id: 'train-50',
    story: 'The tortoise came for a ride. He sat in carriage four, closed his eyes and listened to Fen drive the whole line.',
    question: 'What do I ask him?',
    choices: [
      {
        id: 'a',
        label: 'How did Fen do?',
        trait: 'curiosity',
        reaction: "He said: 'Brakes early. Waves often. Good driver.' Then he went back to sleep.",
        next: "The tortoise rides on Thursdays now. He naps through every stop. That's the review.",
      },
      {
        id: 'b',
        label: 'Just sit with him',
        trait: 'security',
        reaction: "We didn't say much. He hummed the engine sound the whole way. In tune.",
        next: 'I sat by the tortoise again. He hums, I hum. The beetle asked us to stop.',
      },
    ],
  },
  {
    id: 'train-51',
    story: "The ladybird's best teaspoon is gone. So is the beetle's badge. And a button off the snail's coat. Something's up.",
    question: 'Where do I start?',
    choices: [
      {
        id: 'a',
        label: 'Look for clues',
        trait: 'curiosity',
        reaction: 'One clue: a single black feather under the tea cart. I put it in my ticket pocket.',
        next: 'I showed everyone the black feather. Nobody in carriage four has feathers like it.',
      },
      {
        id: 'b',
        label: "Write down what's gone",
        trait: 'logic',
        reaction: "Spoon, badge, button. All shiny. That's a pattern. I'm a detective now.",
        next: 'My missing-things list got longer: one bell. Still all shiny. The pattern holds.',
      },
    ],
  },
  {
    id: 'train-52',
    story: 'I set a trap: one shiny pebble on the seat, me hiding under a coat. I waited four stations. Then I fell asleep.',
    question: 'Now what?',
    choices: [
      {
        id: 'a',
        label: 'Try again, awake',
        trait: 'resilience',
        reaction: 'Second stakeout. Eyes open the whole time. The pebble sat there. So did I.',
        next: "Stakeout three. Nothing took the pebble. But I've got very good at sitting still.",
      },
      {
        id: 'b',
        label: 'Rethink the trap',
        trait: 'logic',
        reaction: "A pebble isn't shiny enough. Whoever this is has taste. I need better bait.",
        next: 'I upgraded the bait to a polished spoon. Borrowed. The ladybird knows. Mostly.',
      },
    ],
  },
  {
    id: 'train-53',
    story: "The heron found me under the coat and asked what I was doing. I said 'detective work.' It sat down next to me.",
    question: 'Do I let it help?',
    choices: [
      {
        id: 'a',
        label: 'Deputy heron',
        trait: 'security',
        reaction: "It's tall, quiet and sees everything. Honestly, it should be in charge.",
        next: 'The heron spotted a second feather today, up on the luggage rack. Good deputy.',
      },
      {
        id: 'b',
        label: 'Swap theories',
        trait: 'curiosity',
        reaction: "The heron thinks it's someone small who can fly. That's my theory too. Nearly.",
        next: "The heron and I agree: small, flies, likes shiny. There's a feather on the luggage rack.",
      },
    ],
  },
  {
    id: 'train-54',
    story: "The luggage rack. Nobody ever looks up there. I'd have to climb the seats, and the train was on the bendy part.",
    question: 'Do I climb?',
    choices: [
      {
        id: 'a',
        label: 'Up I go',
        trait: 'curiosity',
        reaction: 'Behind the bags: a pile of twigs with something glinting in it. Then we hit a bend.',
        next: "I got back down from the luggage rack. Mostly on purpose. There's a nest up there.",
      },
      {
        id: 'b',
        label: 'Wait for the straight bit',
        trait: 'security',
        reaction: 'On the straight I got one good look. Twigs. Glints. Then the bends started again.',
        next: "One good look was enough: there's a nest up on the luggage rack. With glinting bits.",
      },
    ],
  },
  {
    id: 'train-55',
    story: "It's a nest. In it: the spoon, the badge, the button, a bell. And one very small magpie, fast asleep.",
    question: 'What do I do?',
    choices: [
      {
        id: 'a',
        label: 'Let it sleep',
        trait: 'compassion',
        reaction: "I climbed down quietly and told nobody. For one stop. I'm bad at secrets.",
        next: 'The little magpie woke up and looked right at me. Then it hid the bell. Bold.',
      },
      {
        id: 'b',
        label: 'Watch what it does',
        trait: 'curiosity',
        reaction: 'It woke up, polished the spoon with one wing, and went back to sleep.',
        next: 'I watched the magpie again. It lines up the shiny things by size. Tidy thief.',
      },
    ],
  },
  {
    id: 'train-56',
    story: 'I told the carriage. The beetle wants his badge back now. The ladybird says the chick is all alone up there.',
    question: "What's fair?",
    choices: [
      {
        id: 'a',
        label: 'Hear both sides',
        trait: 'logic',
        reaction: 'We took turns. The beetle went first. He usually does. Then we voted to ask the chick.',
        next: 'The carriage vote was thirty-eight to one. We ask the magpie nicely. The beetle sighed.',
      },
      {
        id: 'b',
        label: 'Sleep on it',
        trait: 'resilience',
        reaction: 'Nobody decided anything. Good. Tempers were high and the chick was napping.',
        next: 'Everyone was calmer today. Even the beetle. He brought the chick a bottle top.',
      },
    ],
  },
  {
    id: 'train-57',
    story: "I asked the magpie for the badge. It said no. Well, it said 'kaa' and sat on it.",
    question: 'Next move?',
    choices: [
      {
        id: 'a',
        label: 'Offer a trade',
        trait: 'logic',
        reaction: 'One badge for one polished bottle top. It thought about it. Hard bargainer.',
        next: 'The magpie took the bottle top and gave back the badge. Then it winked. I think.',
      },
      {
        id: 'b',
        label: 'Keep asking nicely',
        trait: 'resilience',
        reaction: "Day one: no. I'll be back. I've got a ticket for every day of the week.",
        next: "I asked the magpie again. It pushed the badge over the edge. I'm calling that a yes.",
      },
    ],
  },
  {
    id: 'train-58',
    story: "The spoon, the button and the bell are still up there. The magpie isn't stealing. It's decorating. The nest is honestly lovely.",
    question: 'What do I make of that?',
    choices: [
      {
        id: 'a',
        label: 'Ask why shiny',
        trait: 'curiosity',
        reaction: 'The heron says magpies like to watch the light move. So do I, come to think of it.',
        next: 'I hung a spare spoon by my seat. The light does move. The magpie had a point.',
      },
      {
        id: 'b',
        label: 'Find it its own shiny',
        trait: 'logic',
        reaction: 'Bottle tops, foil, one lost earring. A whole box of shiny that belongs to nobody.',
        next: 'The magpie swapped the spoon and the bell for my box of bottle tops. Fair trade.',
      },
    ],
  },
  {
    id: 'train-59',
    story: 'The magpie tried to fly today. Off the luggage rack, straight into a pile of coats. It sat there looking shocked.',
    question: 'What do I say to it?',
    choices: [
      {
        id: 'a',
        label: "Again. You've got this",
        trait: 'resilience',
        reaction: 'Second go: seat to seat. Third: the whole aisle. It landed on the heron.',
        next: 'The magpie flies the aisle every ride now. It lands on the heron on purpose.',
      },
      {
        id: 'b',
        label: 'Hold a coat under it',
        trait: 'security',
        reaction: "A safety coat. It fell twice and bounced twice. Third time it didn't need us.",
        next: "We still hold the coat out when the magpie flies. It doesn't need it. We do.",
      },
    ],
  },
  {
    id: 'train-60',
    story: 'The magpie can fly now, so it could leave. Instead it moved its nest above my seat. The snail gave it a tiny ticket.',
    question: 'What happens next?',
    choices: [
      {
        id: 'a',
        label: 'Find the next mystery',
        trait: 'curiosity',
        reaction: "Case closed. But the tea cart had a strange squeak today. I'm on it.",
        next: "The detective frog is open for business. The heron's in. The magpie's our lookout.",
      },
      {
        id: 'b',
        label: 'Keep showing up',
        trait: 'resilience',
        reaction: "Same seat, same train, one more friend overhead. I'll be here tomorrow.",
        next: "The magpie drops a bottle top on my head every ride. It's how it says hello.",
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

const HELLO_PLAIN = [
  "I'm back! The train had the comfiest seats.",
  'Home again. I waved at every cloud on the way.',
  "I'm back! I kept my ticket the whole way this time.",
];

function dayIndex(day: string, length: number) {
  let sum = 0;
  for (let i = 0; i < day.length; i += 1) sum += day.charCodeAt(i);
  return sum % length;
}

export function storyHelloLine(facts: StoryHelloFacts): string {
  const { day, task, taskKind, boosts, boostMinutes } = facts;
  if (task && taskKind === 'boost' && boostMinutes > 0) {
    if (boosts > 1) {
      return `I'm back! "${task}" and ${boosts - 1} more got done while I was out. I got home ${boostMinutes} min sooner.`;
    }
    const lines = [
      `I'm back! You finished "${task}" while I was out, so I got home ${boostMinutes} min sooner.`,
      `Home early! "${task}" got done while I was away. That took ${boostMinutes} min off my ride.`,
    ];
    return lines[dayIndex(day, lines.length)];
  }
  if (task && taskKind === 'fuel') {
    const lines = [
      `I'm back! "${task}" helped get me on that train. Good trip.`,
      `Home again. I rode on the energy from "${task}". It went a long way.`,
    ];
    return lines[dayIndex(day, lines.length)];
  }
  return HELLO_PLAIN[dayIndex(day, HELLO_PLAIN.length)];
}
