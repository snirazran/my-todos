import assert from 'node:assert/strict';
import './css-modules-stub';
import { encodeWave, sampleRate, waveDuration } from '../src/lib/voiceWave';
import { reminderKey, taskReminderMinutes } from '../src/lib/chatReminder';
import { boardArrivalDate, boardReply, firstTaskDate } from '../src/components/ui/quick-add/chat/useBoardChat';
import { needsKeyboardDictation } from '../src/components/ui/quick-add/chat/voiceSupport';
import { needsModel } from '../src/components/ui/quick-add/chat/natural';
import {
  adopt,
  respond,
  wantsUndo,
  type ChatFriend,
  type Turn,
} from '../src/components/ui/quick-add/chat/conversation';

const now = new Date(2026, 11, 16, 10, 0);
const tasks = [
  { text: 'Buy milk', completed: false },
  { text: 'Call the dentist', completed: false },
  { text: 'Water plants', completed: true },
];
const short = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function show(turn: Turn, kind: string) {
  const goals = turn.goals
    .map(
      (g) =>
        '{' +
        g.title +
        ' | ' +
        g.date.slice(5) +
        (g.time ? ' ' + g.time : '') +
        (g.days.length ? ' ' + g.days.map((d) => short[d]).join('') : '') +
        (g.every ? ' every' + g.every.interval + g.every.freq[0] : '') +
        (g.every?.byMonthday ? '[' + g.every.byMonthday.join(',') + ']' : '') +
        (g.every?.nthWeekday
          ? '[' + g.every.nthWeekday.nth + short[g.every.nthWeekday.weekday] + ']'
          : '') +
        (g.reminder ? ' bell' : '') +
        '}',
    )
    .join(' ');
  const invite = turn.invite
    ? ' ' + turn.invite.step + '(' + (turn.invite.name ?? '') + (turn.invite.raw ? ' raw' : '') + ')'
    : '';
  const picks = turn.proposal && turn.picks ? ' picks[' + turn.picks.join(',') + ']' : '';
  return (kind + ' ' + goals).trim() + picks + invite;
}

function run(
  messages: string[],
  weekend?: number[],
  at = now,
  friends?: ChatFriend[],
) {
  let history: Turn[] = [];
  let result = '';
  messages.forEach((message) => {
    const top = history[history.length - 1];
    if (wantsUndo(message) && top?.batchId) {
      history = history.slice(0, -1);
      result = 'UNDO';
      return;
    }
    const next = respond(history, message, undefined, {
      now: at,
      tasks,
      weekend,
      friends,
      bonus: friends ? 2 : undefined,
    });
    const turn = next[next.length - 1];
    const accepted = next.length === history.length && !!top?.proposal;
    const kind = accepted
      ? turn.goals.length
        ? 'ADD'
        : 'SKIP'
      : turn.updated
        ? 'UPDATE'
        : turn.proposal
          ? 'OFFER'
          : turn.goals.length
            ? 'ADD'
            : turn.clarification || turn.askingAbout
              ? 'ASK'
              : 'SAY';
    if (kind === 'ADD' || kind === 'UPDATE') {
      turn.batchId = turn.batchId ?? 'batch' + next.length;
      turn.goals = turn.goals.map((goal, i) => ({
        ...goal,
        id: goal.id ?? 'task' + next.length + '-' + i,
      }));
    }
    result = show(turn, kind);
    history = next;
  });
  return result;
}

const cases: [string[], string][] = [
  [['Buy milk'], 'ADD {Buy milk | 12-16}'],
  [['buy milk tomorrow at 5pm'], 'ADD {buy milk | 12-17 17:00}'],
  [['Laundry'], 'ADD {Laundry | 12-16}'],
  [['dentist friday 3pm'], 'ADD {dentist | 12-18 15:00}'],
  [['call mom tonight'], 'ADD {call mom | 12-16}'],
  [['Pay rent on the 1st'], 'ADD {Pay rent | 01-01}'],
  [['meeting with dan next week'], 'ADD {meeting with dan | 12-23}'],
  [['gym in 2 hours'], 'ADD {gym | 12-16 12:00}'],
  [['pick up kids at 4'], 'ADD {pick up kids | 12-16 16:00}'],
  [['wake up at 6 tomorrow'], 'ADD {wake up | 12-17 06:00}'],
  [['lunch at 12'], 'ADD {lunch | 12-16 12:00}'],
  [['breakfast at 8'], 'ADD {breakfast | 12-16 08:00}'],
  [['dinner at 7'], 'ADD {dinner | 12-16 19:00}'],
  [['submit report by friday'], 'ADD {submit report | 12-18}'],
  [['call mom, she is sick'], 'ADD {call mom, she is sick | 12-16}'],
  [['Buy milk and eggs'], 'ADD {Buy milk and eggs | 12-16}'],
  [['milk, eggs, bread'], 'ADD {milk, eggs, bread | 12-16}'],
  [['Wash and fold laundry'], 'ADD {Wash and fold laundry | 12-16}'],
  [['Email Dan about the Q3 report at 3:30'], 'ADD {Email Dan about the Q3 report | 12-16 15:30}'],
  [['run 5k saturday morning'], 'ADD {run 5k in the morning | 12-19}'],
  [['study for exam next monday'], 'ADD {study for exam | 12-21}'],
  [['birthday party on december 25'], 'ADD {birthday party | 12-25}'],
  [['dinner on 25/12'], 'ADD {dinner | 12-25}'],
  [['call bank in 3 days'], 'ADD {call bank | 12-19}'],
  [['this weekend clean the garage'], 'ADD {clean the garage | 12-19}'],
  [['buy gift tommorow'], 'ADD {buy gift | 12-17}'],
  [['doctor tmrw 9am'], 'ADD {doctor | 12-17 09:00}'],
  [['flight at 17:45'], 'ADD {flight | 12-16 17:45}'],
  [['standup 9:30'], 'ADD {standup | 12-16 09:30}'],
  [['take meds 8'], 'ADD {take meds 8 | 12-16}'],
  [['look at 3 apartments'], 'ADD {look at 3 apartments | 12-16}'],
  [['Switch to decaf after 2 pm'], 'ADD {Switch to decaf after 2 pm | 12-16}'],
  [['add 1/2 cup sugar to recipe'], 'ADD {1/2 cup sugar to recipe | 12-16}'],
  [['plan weekend trip'], 'ADD {plan weekend trip | 12-16}'],
  [['morning run tomorrow'], 'ADD {morning run | 12-17}'],
  [['meeting at 9'], 'ADD {meeting | 12-16 21:00}'],
  [['meeting tomorrow at 9'], 'ADD {meeting | 12-17 09:00}'],

  [['take vitamins every morning'], 'ADD {take vitamins in the morning | 12-16 SuMoTuWeThFrSa}'],
  [['gym mon wed fri'], 'ADD {gym | 12-16 MoWeFr}'],
  [['gym on mondays'], 'ADD {gym | 12-16 Mo}'],
  [['Gym every Monday and Wednesday at 7am'], 'ADD {Gym | 12-16 07:00 MoWe}'],
  [['stretch daily'], 'ADD {stretch | 12-16 SuMoTuWeThFrSa}'],
  [['journal every night at 10pm'], 'ADD {journal | 12-16 22:00 SuMoTuWeThFrSa}'],
  [['team sync weekly on tuesday'], 'ADD {team sync | 12-16 Tu}'],
  [['read 20 minutes a day'], 'ADD {read 20 minutes | 12-16 SuMoTuWeThFrSa}'],
  [['meditate weekdays at 7am'], 'ADD {meditate | 12-16 07:00 MoTuWeThFr}'],
  [['clean on weekends'], 'ADD {clean | 12-16 SuSa}'],
  [['run twice a week'], 'OFFER {run | 12-16 TuFr}'],
  [['water plants every 3 days'], 'ADD {water plants | 12-16 every3d}'],
  [['pay rent every month'], 'ADD {pay rent | 12-16 every1m}'],
  [['pay rent on the 1st every month'], 'ADD {pay rent | 01-01 every1m}'],
  [['gym every other monday'], 'ADD {gym | 12-21 Mo every2w}'],
  [['clean the car every 2 weeks'], 'ADD {clean the car | 12-16 every2w}'],
  [['call grandma biweekly'], 'ADD {call grandma | 12-16 every2w}'],
  [['yoga every other week on mon and thu at 7pm'], 'ADD {yoga | 12-16 19:00 MoTh every2w}'],
  [['write monthly report'], 'ADD {write monthly report | 12-16}'],
  [['review budget quarterly'], 'ADD {review budget | 12-16 every3m}'],
  [['renew passport every year'], 'ADD {renew passport | 12-16 every12m}'],
  [['birthday card for dana every year on march 5'], 'ADD {birthday card for dana | 03-05 every12m}'],
  [['yearly review'], 'ADD {yearly review | 12-16}'],
  [['renew passport every 2 years'], 'OFFER {Renew passport every 2 years | 12-16}'],
  [['send salary at the first day of each month'], 'ADD {send salary | 01-01 every1m}'],
  [['send salary on the first of every month'], 'ADD {send salary | 01-01 every1m}'],
  [['send salary on the 1st of each month'], 'ADD {send salary | 01-01 every1m}'],
  [['send salary every 1st of the month'], 'ADD {send salary | 01-01 every1m}'],
  [['pay rent every 1st'], 'ADD {pay rent | 01-01 every1m}'],
  [['pay rent every month on the first'], 'ADD {pay rent | 01-01 every1m}'],
  [['pay rent at the start of each month'], 'ADD {pay rent | 01-01 every1m}'],
  [['pay rent on day 15 of every month at 9am'], 'ADD {pay rent | 01-15 09:00 every1m}'],
  [['pay rent on the 20th of every month'], 'ADD {pay rent | 12-20 every1m}'],
  [['pay rent once a month'], 'ADD {pay rent | 12-16 every1m}'],
  [['pay rent on the first of the month'], 'ADD {pay rent | 01-01}'],
  [['pay rent on the 5th of next month'], 'ADD {pay rent | 01-05}'],
  [['pay rent on the first'], 'ADD {pay rent | 01-01}'],
  [['pay rent on the second of january'], 'ADD {pay rent | 01-02}'],
  [['pay rent on the last day of the month'], 'ADD {pay rent | 12-31}'],
  [['pay rent at the end of next month'], 'ADD {pay rent | 01-31}'],
  [['end of month report'], 'ADD {end of month report | 12-16}'],
  [['pay rent at the end of each month'], 'ADD {pay rent | 12-31 every1m[-1]}'],
  [['pay rent on the last day of every month'], 'ADD {pay rent | 12-31 every1m[-1]}'],
  [['pay rent every month on the last day'], 'ADD {pay rent | 12-31 every1m[-1]}'],
  [['pay rent on the 31st of every month'], 'ADD {pay rent | 12-31 every1m[-1]}'],
  [['pay rent at the end of every 2 months at 9am'], 'ADD {pay rent | 12-31 09:00 every2m[-1]}'],
  [['pay rent on the 30th of every month'], 'ADD {pay rent | 12-30 every1m}'],
  [['team lunch on the first friday of every month'], 'ADD {team lunch | 01-01 every1m[1Fr]}'],
  [['team lunch every first friday of the month at noon'], 'ADD {team lunch | 01-01 12:00 every1m[1Fr]}'],
  [['team lunch every last friday'], 'ADD {team lunch | 12-25 every1m[-1Fr]}'],
  [['book club every month on the second tuesday'], 'ADD {book club | 01-12 every1m[2Tu]}'],
  [['board meeting on the third thursday of every 3 months'], 'ADD {board meeting | 12-17 every3m[3Th]}'],
  [['invoice on the last workday of every month'], 'OFFER {Invoice on the last workday of every month | 12-16}'],
  [['pay staff on the 1st and 15th of every month'], 'ADD {pay staff | 01-01 every1m[1,15]}'],
  [['pay staff every month on the 10th and 25th'], 'ADD {pay staff | 12-25 every1m[10,25]}'],
  [['pay staff every 1st, 10th and 20th'], 'ADD {pay staff | 12-20 every1m[1,10,20]}'],
  [['pay staff on the 1st and 15th'], 'ADD {pay staff | 01-01 every1m[1,15]}'],
  [['monthly on the 1st and the 15th pay staff'], 'ADD {pay staff | 01-01 every1m[1,15]}'],
  [['read the 1st and 2nd chapters'], 'ADD {read the 1st and 2nd chapters | 12-16}'],
  [['monthly first friday team lunch'], 'ADD {team lunch | 01-01 every1m[1Fr]}'],
  [['every 2 months on the last friday team dinner'], 'ADD {team dinner | 12-25 every2m[-1Fr]}'],
  [['gym every second monday'], 'ADD {gym | 12-21 Mo every2w}'],
  [['לשלם שכירות בסוף כל חודש'], 'ADD {לשלם שכירות | 12-31 every1m[-1]}'],
  [['Buy milk', 'on the last friday of every month'], 'UPDATE {Buy milk | 12-25 every1m[-1Fr]}'],
  [['team lunch on the first friday of january'], 'ADD {team lunch | 01-01}'],
  [['team lunch on the last friday of the month'], 'ADD {team lunch | 12-25}'],
  [['dentist on the second tuesday of next month'], 'ADD {dentist | 01-12}'],
  [['be the first to arrive'], 'ADD {be the first to arrive | 12-16}'],
  [['buy first aid kit'], 'ADD {buy first aid kit | 12-16}'],
  [['first day of school prep'], 'ADD {first day of school prep | 12-16}'],
  [['meeting on the 3rd floor'], 'ADD {meeting on the 3rd floor | 12-16}'],
  [['call mom every 2nd day'], 'ADD {call mom | 12-16 every2d}'],
  [['gym every weekday except friday'], 'ADD {gym | 12-16 MoTuWeTh}'],
  [['gym every day except sunday'], 'ADD {gym | 12-16 MoTuWeThFrSa}'],
  [['gym daily except weekends'], 'ADD {gym | 12-16 MoTuWeThFr}'],
  [['pay rent a week from now'], 'ADD {pay rent | 12-23}'],
  [['pay rent two weeks from today'], 'ADD {pay rent | 12-30}'],
  [['pay rent friday next week'], 'ADD {pay rent | 12-25}'],
  [['call mom next week on tuesday'], 'ADD {call mom | 12-22}'],
  [['pay rent on monday the 21st'], 'ADD {pay rent | 12-21}'],
  [['dinner friday dec 25'], 'ADD {dinner | 12-25}'],
  [['pay rent by end of week'], 'ADD {pay rent | 12-18}'],
  [['end of week review'], 'ADD {end of week review | 12-16}'],
  [['send eod report'], 'ADD {send eod report | 12-16}'],
  [['send report by eod'], 'ADD {send report | 12-16}'],
  [['pay rent later today'], 'ADD {pay rent | 12-16}'],
  [['pay rent 01.01.2027'], 'ADD {pay rent | 01-01}'],
  [['buy 2 tickets for the 20th'], 'ADD {buy 2 tickets | 12-20}'],
  [['yoga starting next monday every week'], 'ADD {yoga | 12-16 Mo}'],
  [['לשלם שכירות ב-1 לכל חודש'], 'ADD {לשלם שכירות | 01-01 every1m}'],
  [['לשלם שכירות בראשון לכל חודש'], 'ADD {לשלם שכירות | 01-01 every1m}'],
  [['לשלם שכירות בתחילת כל חודש'], 'ADD {לשלם שכירות | 01-01 every1m}'],
  [['לשלם שכירות ב-10 לחודש'], 'ADD {לשלם שכירות | 01-10}'],
  [['לשלם שכירות פעם בחודש'], 'ADD {לשלם שכירות | 12-16 every1m}'],
  [['Buy milk', 'on the first of every month'], 'UPDATE {Buy milk | 01-01 every1m}'],
  [['לנקות את הבית כל שבועיים'], 'ADD {לנקות את הבית | 12-16 every2w}'],
  [['remind me to water plants every 3 days at 9am'], 'ADD {Water plants | 12-16 09:00 every3d bell}'],
  [['water plants every 3 days', 'tomorrow'], 'UPDATE {water plants | 12-17 every3d}'],
  [['water plants every 3 days', 'make it daily'], 'UPDATE {water plants | 12-16 SuMoTuWeThFrSa}'],
  [['Buy milk', 'every 2 days'], 'UPDATE {Buy milk | 12-16 every2d}'],
  [['buy milk\ncall mom', 'move it to friday'], 'ASK'],
  [['buy milk\ncall mom', 'move it to friday', 'call mom'], 'UPDATE {call mom | 12-18}'],
  [['buy milk\ncall mom', 'move it to friday', 'the first one'], 'UPDATE {buy milk | 12-18}'],
  [['buy milk\ncall mom', 'move it to friday', 'never mind'], 'SAY'],

  [['I need to buy milk'], 'ADD {Buy milk | 12-16}'],
  [['I have to call the bank tomorrow'], 'ADD {Call the bank | 12-17}'],
  [["don't forget to call mom"], 'ADD {Call mom | 12-16}'],
  [['remember to buy milk'], 'ADD {Buy milk | 12-16}'],
  [['todo: buy milk'], 'ADD {Buy milk | 12-16}'],
  [['add buy milk'], 'ADD {Buy milk | 12-16}'],
  [['can you add buy milk'], 'ADD {Buy milk | 12-16}'],
  [['please add laundry'], 'ADD {Laundry | 12-16}'],
  [['add milk to my list'], 'ADD {Milk | 12-16}'],
  [['add salt to the shopping list'], 'ADD {add salt to the shopping list | 12-16}'],
  [['can you remind me to call mom at 5pm'], 'ADD {Call mom | 12-16 17:00 bell}'],
  [['remind me to call dan at 3'], 'ADD {Call dan | 12-16 15:00 bell}'],
  [["I'm meeting Sara at 6pm"], 'ADD {Meeting Sara | 12-16 18:00}'],
  [['I am going to the dentist tomorrow'], 'ADD {Going to the dentist | 12-17}'],
  [["I'm going to call mom"], 'ADD {Call mom | 12-16}'],
  [['I want to buy a new phone'], 'ADD {Buy a new phone | 12-16}'],
  [['I want to call mom tomorrow'], 'ADD {Call mom | 12-17}'],
  [['I want to run 5k every saturday'], 'ADD {Run 5k | 12-16 Sa}'],
  [['cancel my gym membership'], 'ADD {cancel my gym membership | 12-16}'],
  [['Cancel Netflix'], 'ADD {Cancel Netflix | 12-16}'],
  [['Delete old photos from phone'], 'ADD {Delete old photos from phone | 12-16}'],
  [['Call the retired teacher'], 'ADD {Call the retired teacher | 12-16}'],
  [['make the bed'], 'ADD {make the bed | 12-16}'],
  [['move the couch'], 'ADD {move the couch | 12-16}'],
  [['actually buy oat milk'], 'ADD {buy oat milk | 12-16}'],

  [['Remind me to read at 7'], 'ASK'],
  [['Remind me to read at 7', 'evening'], 'ADD {Read | 12-16 19:00 bell}'],
  [['Remind me to read at 7', '7pm'], 'ADD {Read | 12-16 19:00 bell}'],
  [['Remind me to read at 7', 'AM'], 'ADD {Read | 12-16 07:00 bell}'],
  [['remind me to take out the trash'], 'ASK'],
  [['remind me to take out the trash', 'at 8pm'], 'ADD {Take out the trash | 12-16 20:00 bell}'],
  [['remind me to take out the trash', 'never mind'], 'ADD {Take out the trash | 12-16}'],
  [['tomorrow at 5pm'], 'ASK'],
  [['tomorrow at 5pm', 'call the bank'], 'ADD {call the bank | 12-17 17:00}'],

  [['buy milk, call mom, send the report'], 'ADD {buy milk | 12-16} {call mom | 12-16} {send the report | 12-16}'],
  [['Buy milk and call mom'], 'ADD {Buy milk | 12-16} {call mom | 12-16}'],
  [['buy milk\ncall mom tomorrow\n- send report'], 'ADD {buy milk | 12-16} {call mom | 12-17} {send report | 12-16}'],
  [['finish report, dentist, call mom'], 'OFFER {finish report | 12-16} {dentist | 12-16} {call mom | 12-16}'],
  [['email Dan and tell him about the party'], 'ADD {email Dan and tell him about the party | 12-16}'],
  [
    ['ugh I have so much to do today, need to finish the report, call the dentist and also pick up the kids at 4'],
    'OFFER {Finish the report | 12-16} {call the dentist | 12-16} {pick up the kids | 12-16 16:00}',
  ],
  [['buy milk\ncall mom', 'all tomorrow'], 'SAY'],

  [['I want to read more'], 'OFFER {Read 5 pages before bed | 12-16 SuMoTuWeThFrSa} {Read 10 pages | 12-16 SuMoTuWeThFrSa} {Read one long article | 12-16 SuMoTuWeThFrSa} picks[0]'],
  [['I should exercise more'], 'ASK'],
  [['I need to drink more water'], 'OFFER {Drink water after breakfast | 12-16 SuMoTuWeThFrSa} {Fill your water bottle | 12-16 SuMoTuWeThFrSa} {Drink water with every meal | 12-16 SuMoTuWeThFrSa} picks[0]'],
  [['I want to lose weight'], 'OFFER {Walk for 10 minutes after a meal | 12-16 SuMoTuWeThFrSa} {Stretch for two minutes after waking up | 12-16 SuMoTuWeThFrSa} {Do 10 squats while the kettle boils | 12-16 SuMoTuWeThFrSa} picks[0]'],
  [['I want to sleep better'], 'OFFER {Put your phone down 30 minutes before bed | 12-16 SuMoTuWeThFrSa} {Cool your bedroom before you sleep | 12-16 SuMoTuWeThFrSa} {Get up at the same time every day | 12-16 SuMoTuWeThFrSa} picks[0]'],
  [['I want to learn spanish'], 'OFFER {Practice Spanish for five minutes | 12-16 SuMoTuWeThFrSa}'],
  [['be a better friend'], 'OFFER {Text a friend just to say hi | 12-16 SuMoTuWeThFrSa} {Thank someone | 12-16 SuMoTuWeThFrSa} {Give one sincere compliment | 12-16 SuMoTuWeThFrSa} picks[0]'],
  [['get healthier'], 'OFFER {Walk for 10 minutes after a meal | 12-16 SuMoTuWeThFrSa} {Stretch for two minutes after waking up | 12-16 SuMoTuWeThFrSa} {Do 10 squats while the kettle boils | 12-16 SuMoTuWeThFrSa} picks[0]'],
  [['trying to quit smoking'], 'ASK'],
  [['trying to quit smoking', 'idk'], 'OFFER {Drink a glass of water | 12-16}'],
  [
    ['I want to train 3 times a week and eat my protein'],
    'OFFER {Train | 12-16 MoWeFr} {Eat my protein | 12-16 SuMoTuWeThFrSa} picks[0,1]',
  ],
  [
    ['I want to train 3 times a week and eat my protein', 'yes'],
    'ADD {Train | 12-16 MoWeFr} {Eat my protein | 12-16 SuMoTuWeThFrSa}',
  ],
  [
    ['I want to train 3 times a week and eat my protein', 'the second one'],
    'ADD {Eat my protein | 12-16 SuMoTuWeThFrSa}',
  ],
  [['I want to train 3 times a week'], 'OFFER {Train | 12-16 MoWeFr}'],
  [['I want to run twice a week'], 'OFFER {Run | 12-16 TuFr}'],
  [['I want to train more'], 'ASK'],
  [['I want to train my dog'], 'OFFER {Train my dog | 12-16 SuMoTuWeThFrSa}'],
  [['I want to eat my protein'], 'OFFER {Eat my protein | 12-16 SuMoTuWeThFrSa}'],
  [['I want to cook dinner at home'], 'OFFER {Cook dinner at home | 12-16 SuMoTuWeThFrSa}'],
  [
    ['I want to eat halthier'],
    'OFFER {Add a vegetable to one meal | 12-16 SuMoTuWeThFrSa} {Fill your water bottle | 12-16 SuMoTuWeThFrSa} {Eat breakfast with some protein | 12-16 SuMoTuWeThFrSa} picks[0]',
  ],
  [
    ['I want to eat healthier'],
    'OFFER {Add a vegetable to one meal | 12-16 SuMoTuWeThFrSa} {Pack a healthy snack | 12-16 SuMoTuWeThFrSa} {Fill your water bottle | 12-16 SuMoTuWeThFrSa} picks[0]',
  ],
  [
    ['I want to eat healthier', 'more ideas'],
    'OFFER {Eat breakfast with some protein | 12-16 SuMoTuWeThFrSa} {Drink water with every meal | 12-16 SuMoTuWeThFrSa} {Eat one piece of fruit | 12-16 SuMoTuWeThFrSa} picks[0]',
  ],
  [
    ['I want to eat healthier', 'all'],
    'ADD {Add a vegetable to one meal | 12-16 SuMoTuWeThFrSa} {Pack a healthy snack | 12-16 SuMoTuWeThFrSa} {Fill your water bottle | 12-16 SuMoTuWeThFrSa}',
  ],
  [['I want to eat healthier', 'yes'], 'ADD {Add a vegetable to one meal | 12-16 SuMoTuWeThFrSa}'],
  [['I want to eat healthier', 'last one'], 'ADD {Fill your water bottle | 12-16 SuMoTuWeThFrSa}'],
  [['I want to eat healthier', 'no thanks'], 'SKIP'],
  [
    ['exercise more and eat better'],
    'OFFER {Work out for 10 minutes | 12-16 MoWeFr} {Add a vegetable to one meal | 12-16 SuMoTuWeThFrSa} picks[0,1]',
  ],
  [['I want to buy milk and call mom'], 'ADD {Buy milk | 12-16} {call mom | 12-16}'],
  [['I want to start running'], 'OFFER {Go running for 5 minutes | 12-16 MoWeFr}'],
  [['I want to start running', 'mon and thu'], 'OFFER {Go running for 5 minutes | 12-16 MoTh}'],
  [['I want to start running', 'friday'], 'OFFER {Go running for 5 minutes | 12-16 Fr}'],
  [['I want to start running', 'whenever'], 'OFFER {Go running for 5 minutes | 12-16 MoWeFr}'],
  [['I want to work out', 'a run'], 'OFFER {Go running for 5 minutes | 12-16 MoWeFr}'],
  [['I want to work out', 'idk'], 'OFFER {Walk for 5 minutes after lunch | 12-16 MoWeFr}'],
  [['I want to work out', 'yoga'], 'OFFER {Do 10 minutes of yoga | 12-16 MoWeFr}'],
  [['I want to work out', 'buy milk'], 'ADD {buy milk | 12-16}'],

  [['I want to read more', 'yeah'], 'ADD {Read 5 pages before bed | 12-16 SuMoTuWeThFrSa}'],
  [['I want to read more', 'ok'], 'ADD {Read 5 pages before bed | 12-16 SuMoTuWeThFrSa}'],
  [['I want to read more', 'sounds good!'], 'ADD {Read 5 pages before bed | 12-16 SuMoTuWeThFrSa}'],
  [['I want to read more', '👍'], 'ADD {Read 5 pages before bed | 12-16 SuMoTuWeThFrSa}'],
  [['I want to read more', 'no thanks'], 'SKIP'],
  [['I want to read more', 'maybe later'], 'SKIP'],
  [['I want to read more', 'too much'], 'OFFER {Read 3 pages before bed | 12-16 SuMoTuWeThFrSa}'],
  [['I want to read more', '10 pages'], 'OFFER {Read 10 pages before bed | 12-16 SuMoTuWeThFrSa}'],
  [['I want to read more', 'in the morning'], 'OFFER {Read 5 pages in the morning | 12-16 SuMoTuWeThFrSa}'],
  [['I want to read more', 'at 9pm'], 'OFFER {Read 5 pages before bed | 12-16 21:00 SuMoTuWeThFrSa}'],
  [['I want to read more', 'only weekdays'], 'OFFER {Read 5 pages before bed | 12-16 MoTuWeThFr}'],
  [['I want to read more', 'Buy milk'], 'ADD {Buy milk | 12-16}'],
  [['אני רוצה לקרוא יותר', 'בטח'], 'ADD {Read 5 pages before bed | 12-16 SuMoTuWeThFrSa}'],

  [['Buy milk', 'tomorrow'], 'UPDATE {Buy milk | 12-17}'],
  [['Buy milk', 'at 5pm'], 'UPDATE {Buy milk | 12-16 17:00}'],
  [['Call mom', '5pm'], 'UPDATE {Call mom | 12-16 17:00}'],
  [['Call mom tomorrow', 'no, friday'], 'UPDATE {Call mom | 12-18}'],
  [['Buy milk', 'not today, tomorrow'], 'UPDATE {Buy milk | 12-17}'],
  [['Buy milk', 'actually tomorrow'], 'UPDATE {Buy milk | 12-17}'],
  [['Buy milk', 'move it to friday'], 'UPDATE {Buy milk | 12-18}'],
  [['Buy milk', 'thanks', 'tomorrow'], 'UPDATE {Buy milk | 12-17}'],
  [['Buy milk', 'rename it to buy oat milk'], 'UPDATE {buy oat milk | 12-16}'],
  [['Buy milk', 'actually buy oat milk'], 'UPDATE {Buy oat milk | 12-16}'],
  [['Stretch', 'make it daily'], 'UPDATE {Stretch | 12-16 SuMoTuWeThFrSa}'],
  [['Buy milk', 'also call dad'], 'ADD {call dad | 12-16}'],
  [['Buy milk', 'and eggs'], 'UPDATE {Buy milk and eggs | 12-16}'],
  [['Call mom at 5pm', 'remind me'], 'UPDATE {Call mom | 12-16 17:00 bell}'],
  [['Call mom', 'remind me', 'at 5pm'], 'UPDATE {Call mom | 12-16 17:00 bell}'],
  [['Gym every Monday and Wednesday at 7am', 'Actually Friday too'], 'UPDATE {Gym | 12-16 07:00 MoWeFr}'],
  [['Gym every Monday and Wednesday at 7am', 'move it to tomorrow'], 'SAY'],
  [['meeting tomorrow at 9', '9 PM instead'], 'UPDATE {meeting | 12-17 21:00}'],
  [['Buy milk', 'Call mom', 'move that to friday'], 'UPDATE {Call mom | 12-18}'],
  [['Buy milk', 'Call mom tomorrow'], 'ADD {Call mom | 12-17}'],
  [['Buy milk', 'make the bed'], 'ADD {make the bed | 12-16}'],
  [['Buy milk', 'oops'], 'UNDO'],
  [['Buy milk', 'never mind'], 'UNDO'],
  [['Buy milk', 'delete that'], 'UNDO'],
  [['Buy milk', 'undo'], 'UNDO'],
  [['move it to friday'], 'SAY'],

  [['hi'], 'SAY'],
  [['hey frog'], 'SAY'],
  [['good morning'], 'SAY'],
  [['how are you'], 'SAY'],
  [['what can you do'], 'SAY'],
  [['help'], 'SAY'],
  [['lol'], 'SAY'],
  [['ok'], 'ADD {ok | 12-16}'],
  [['kk'], 'ADD {kk | 12-16}'],
  [['K'], 'ADD {K | 12-16}'],
  [['OK'], 'ADD {OK | 12-16}'],
  [['yes'], 'SAY'],
  [['no'], 'SAY'],
  [['thanks!'], 'SAY'],
  [['👍'], 'SAY'],
  [['done'], 'SAY'],
  [['I bought the milk'], 'SAY'],
  [['Buy milk', 'great'], 'SAY'],
  [['Buy milk', 'ok'], 'ADD {ok | 12-16}'],
  [['what do I have today?'], 'SAY'],
  [['how many tasks left?'], 'SAY'],
  [['what should I do first?'], 'SAY'],
  [['delete buy milk'], 'SAY'],
  [['who are you?'], 'SAY'],
  [['why is the sky blue?'], 'SAY'],

  [["I'm tired"], 'OFFER {Take three slow breaths | 12-16}'],
  [['tired of my job'], 'OFFER {Take three slow breaths | 12-16}'],
  [["I'm stressed about work"], 'OFFER {Breathe slowly for one minute | 12-16}'],
  [['I have so much to do'], 'OFFER {Breathe slowly for one minute | 12-16}'],
  [['not feeling great'], 'OFFER {Say one kind thing to yourself | 12-16}'],
  [['I keep procrastinating'], 'OFFER {Finish one two-minute task | 12-16}'],
  [["I'm exhausted", 'no', 'ok'], 'ADD {ok | 12-16}'],
  [['give me an idea'], 'OFFER {Drink a glass of water | 12-16}'],
  [['give me an idea', 'another idea', 'another'], 'OFFER {Take your vitamins or medication | 12-16}'],
  [['I dont know what to do'], 'OFFER {Drink a glass of water | 12-16}'],

  [['לקנות חלב'], 'ADD {לקנות חלב | 12-16}'],
  [['לקנות חלב מחר ב-17:00'], 'ADD {לקנות חלב | 12-17 17:00}'],
  [['חדר כושר כל יום שני ורביעי ב-7 בבוקר'], 'ADD {חדר כושר | 12-16 07:00 MoWe}'],
  [['תזכיר לי להתקשר לאמא ב-5'], 'ADD {להתקשר לאמא | 12-16 17:00 bell}'],
  [['להתקשר לרופא מחרתיים'], 'ADD {להתקשר לרופא | 12-18}'],
  [['פגישה ביום ראשון הבא'], 'ADD {פגישה | 12-20}'],
  [['לצאת בעוד שעה'], 'ADD {לצאת | 12-16 11:00}'],
  [['אני צריך לקנות חלב'], 'ADD {לקנות חלב | 12-16}'],
  [['לשלם חשבון חשמל עד יום חמישי'], 'ADD {לשלם חשבון חשמל | 12-17}'],
  [['תור לרופא שיניים ביום שלישי ב-10'], 'ADD {תור לרופא שיניים | 12-22 10:00}'],
  [['להתקשר לאמא מחר בבוקר'], 'ADD {להתקשר לאמא בבוקר | 12-17}'],
  [['לקרוא פרק שני'], 'ADD {לקרוא פרק שני | 12-16}'],
  [['ארוחת שישי אצל ההורים'], 'ADD {ארוחת שישי אצל ההורים | 12-16}'],
  [['לקנות חלב, להתקשר לאמא, לשלוח דוח'], 'ADD {לקנות חלב | 12-16} {להתקשר לאמא | 12-16} {לשלוח דוח | 12-16}'],
  [['ריצה פעמיים בשבוע'], 'OFFER {ריצה | 12-16 MoTh}'],
  [['אין לי כוח היום'], 'OFFER {Take three slow breaths | 12-16}'],
  [['סבבה'], 'SAY'],
  [['מה אתה יכול לעשות'], 'SAY'],
  [['לקנות חלב', 'מחר'], 'UPDATE {לקנות חלב | 12-17}'],

  [['call mom at 5 or 6'], 'ADD {call mom | 12-16 17:00}'],
  [['meeting 3pm-4pm'], 'ADD {meeting | 12-16 15:00}'],
  [['dinner with Dana at eight'], 'ADD {dinner with Dana | 12-16 20:00}'],
  [['call mom every sunday at 10'], 'ADD {call mom | 12-16 10:00 Su}'],
  [['weekly review every friday at 4pm'], 'ADD {weekly review | 12-16 16:00 Fr}'],
  [['take pill twice a day'], 'ADD {take pill twice a day | 12-16 SuMoTuWeThFrSa}'],
  [['gonna hit the gym at 6'], 'ADD {Hit the gym | 12-16 18:00}'],
  [['maybe I should call my sister'], 'ADD {Call my sister | 12-16}'],
  [['I think I should start meditating'], 'OFFER {Meditate for two minutes | 12-16 SuMoTuWeThFrSa} {Breathe slowly for one minute | 12-16 SuMoTuWeThFrSa} {Savor the first sip of your morning drink | 12-16 SuMoTuWeThFrSa} picks[0]'],
  [['no sugar for a week'], 'ADD {no sugar for a week | 12-16}'],
  [['לא לשכוח לקנות חלב'], 'ADD {לקנות חלב | 12-16}'],
  [['יש לי המון דברים לעשות'], 'OFFER {Breathe slowly for one minute | 12-16}'],
  [['I love you'], 'SAY'],
  [['tell me a joke'], 'SAY'],
  [['Buy milk', 'wait, make it 2 bottles'], 'UPDATE {Buy 2 bottles | 12-16}'],
  [['Buy milk', 'actually oat milk'], 'UPDATE {Buy oat milk | 12-16}'],
  [['Call mom tomorrow at 5', '6 actually'], 'UPDATE {Call mom | 12-17 18:00}'],
  [['Call mom tomorrow', 'no friday'], 'UPDATE {Call mom | 12-18}'],
  [['Buy milk', 'with a reminder at 6pm'], 'UPDATE {Buy milk | 12-16 18:00 bell}'],
  [['Buy milk', 'no'], 'SAY'],
  [['Buy milk', 'Call mom', 'undo', 'tomorrow'], 'UPDATE {Buy milk | 12-17}'],
  [['I want to read more', 'why?'], 'OFFER {Read 5 pages before bed | 12-16 SuMoTuWeThFrSa}'],
  [['I want to read more', 'what about 2 pages'], 'OFFER {Read 2 pages before bed | 12-16 SuMoTuWeThFrSa}'],
  [['I want to read more', "I don't read before bed"], 'SAY'],
  [['I want to work out', 'none'], 'SAY'],
  [['run twice a week', 'yes'], 'ADD {run | 12-16 TuFr}'],
  [['לקנות חלב', 'וגם ביצים'], 'UPDATE {לקנות חלב וביצים | 12-16}'],
];

const friSat = [5, 6];
const sunday = new Date(2026, 11, 20, 10, 0);
const weekendCases: [string[], string, number[] | undefined, Date][] = [
  [['clean on weekends'], 'ADD {clean | 12-16 FrSa}', friSat, now],
  [['gym on weekdays'], 'ADD {gym | 12-16 SuMoTuWeTh}', friSat, now],
  [['gym on weekdays'], 'ADD {gym | 12-16 MoTuWeThFr}', undefined, now],
  [['this weekend clean the garage'], 'ADD {clean the garage | 12-18}', friSat, now],
  [['next weekend clean the garage'], 'ADD {clean the garage | 12-25}', friSat, now],
  [['run twice a week', 'yes'], 'ADD {run | 12-16 MoTh}', friSat, now],
  [['לנקות בסופ״ש'], 'ADD {לנקות | 12-18}', undefined, now],
  [['this weekend clean the garage'], 'ADD {clean the garage | 12-20}', undefined, sunday],
  [['this weekend clean the garage'], 'ADD {clean the garage | 12-25}', friSat, sunday],
];

const pals: ChatFriend[] = [
  { id: 'u1', name: 'Joshi Levi', frogName: 'Pip' },
  { id: 'u2', name: 'Dana Cohen', frogName: 'Sunny' },
  { id: 'u3', name: 'Daniel Katz', frogName: 'Moss' },
  { id: 'u4', name: 'יוסי', frogName: 'Kermit' },
];
const friendCases: [string[], string, ChatFriend[]][] = [
  [['Date with joshi'], 'ADD {Date with joshi | 12-16} ask(Joshi)', pals],
  [['Date with joshi', "Can you invite him? He's in my friends group"], 'SAY ask(Joshi)', pals],
  [['Date with joshi', 'invite him', 'yes'], 'SAY send(Joshi)', pals],
  [['Date with joshi', 'invite him', 'Send invite'], 'SAY send(Joshi)', pals],
  [['Date with joshi', 'invite him', 'Not now'], 'SAY', pals],
  [['Date with joshi', 'invite him', 'buy milk'], 'ADD {buy milk | 12-16}', pals],
  [['Date with joshi', 'invite joshi'], 'SAY ask(Joshi)', pals],
  [['Date with joshi', 'share it with Dana'], 'SAY ask(Dana)', pals],
  [['Date with joshi', 'do it with dana'], 'SAY ask(Dana)', pals],
  [['Date with joshi', 'add Dana to it'], 'SAY ask(Dana)', pals],
  [['Date with joshi', 'team up with pip'], 'SAY ask(Joshi)', pals],
  [['Date with josh', 'invite him'], 'SAY ask(Joshi)', pals],
  [['Date with Maya', 'can you invite her?'], 'SAY who(Maya)', pals],
  [['Date with Maya', 'can you invite her?', 'Dana'], 'SAY ask(Dana)', pals],
  [['Date with Maya', 'can you invite her?', 'Noa'], 'SAY who(Noa)', pals],
  [['Date with Maya', 'can you invite her?', 'buy milk'], 'ADD {buy milk | 12-16}', pals],
  [['Date with Maya', 'invite her'], 'SAY link(Maya)', []],
  [['Go for a run', 'invite a friend'], 'SAY who()', pals],
  [['Go for a run', 'invite a friend', 'dana'], 'SAY ask(Dana)', pals],
  [['Go for a run', 'invite a friend'], 'SAY link()', []],
  [['Go for a run', 'invite him'], 'SAY who()', pals],
  [['Go for a run', 'invite dan'], 'SAY who()', pals],
  [['Go for a run', 'can you invite Maya?'], 'SAY who(Maya)', pals],
  [['Go for a run', 'share it with Maya'], 'SAY who(Maya)', pals],
  [['Buy cake', 'Invite Dana'], 'SAY ask(Dana raw)', pals],
  [['Buy cake', 'Invite Dana', 'Add as a goal'], 'ADD {Invite Dana | 12-16}', pals],
  [['Buy cake', 'Invite Dana', 'yes'], 'SAY send(Dana)', pals],
  [['Buy cake', 'Invite Maya'], 'ADD {Invite Maya | 12-16}', pals],
  [['Buy cake', 'Invite Dana to dinner friday'], 'ADD {Invite Dana to dinner | 12-18} ask(Dana)', pals],
  [['Buy cake', 'invite everyone to the party'], 'ADD {invite everyone to the party | 12-16}', pals],
  [['Buy cake', 'send it to mom'], 'ADD {send it to mom | 12-16}', pals],
  [['Buy cake', 'add milk to it'], 'ADD {Milk to it | 12-16}', pals],
  [['Invite Dana'], 'ADD {Invite Dana | 12-16}', pals],
  [['Buy cake', 'send it to Dana'], 'SAY ask(Dana raw)', pals],
  [['Buy cake', 'send it to Dana', 'Add as a goal'], 'ADD {Send it to Dana | 12-16}', pals],
  [['Buy cake', "Invite Daniel's mom"], "ADD {Invite Daniel's mom | 12-16}", pals],
  [['Buy cake', 'Invite Dana'], 'ADD {Invite Dana | 12-16}', []],
  [['Date with joshi', 'Can you invite him?'], 'SAY link(Joshi)', []],
  [['Buy milk, call mom, gym with Dana', 'yes', 'invite her'], 'SAY ask(Dana)', pals],
  [['Buy milk, call mom, walk the dog', 'share it with Dana'], 'SAY goal(Dana)', pals],
  [['Buy milk, call mom, walk the dog', 'share it with Dana', 'call mom'], 'SAY ask(Dana)', pals],
  [['invite him'], 'SAY', pals],
  [['Date with Joshi tomorrow at 8, invite him'], 'ADD {Date with Joshi | 12-17 08:00} ask(Joshi)', pals],
  [['Date with Joshi tomorrow and invite him'], 'ADD {Date with Joshi | 12-17} ask(Joshi)', pals],
  [['Lunch with Maya friday, invite her'], 'ADD {Lunch with Maya | 12-18} link(Maya)', pals],
  [['Plan party and invite guests'], 'ADD {Plan party | 12-16} {invite guests | 12-16}', pals],
  [['Lunch with Dana friday'], 'ADD {Lunch with Dana | 12-18} ask(Dana)', pals],
  [['Meet Dana for coffee'], 'ADD {Meet Dana for coffee | 12-16} ask(Dana)', pals],
  [['Call Dana'], 'ADD {Call Dana | 12-16}', pals],
  [['Walk the sunny side'], 'ADD {Walk the sunny side | 12-16}', pals],
  [['Lunch with Dana friday', 'saturday'], 'UPDATE {Lunch with Dana | 12-19}', pals],
  [['דייט עם יוסי', 'תזמין אותו'], 'SAY ask(יוסי)', pals],
  [['דייט עם יוסי', 'תשתף עם dana'], 'SAY ask(Dana)', pals],
  [['Date with joshi', 'invite him'], 'SAY', undefined as unknown as ChatFriend[]],
];

function checkNaturalChat() {
  const facts = { now, weekend: [0, 6] };
  const local = (text: string, history: Turn[] = []) => respond(history, text, undefined, facts);
  for (const clause of [
    'ב-5:00 ואז ב-2:00 מחר', 'בחמש ואז בשתיים מחר', 'בחמש ואז מחר בשתיים',
    'ב־5:00, ואז ב־2:00 מחר,',
  ]) {
    const input = 'אני רוצה ללכת לבקר חברים ' + clause + ' אני רוצה לבנות סוכה';
    const list = local(input);
    assert.ok(needsModel(input, [], list, true));
    assert.deepEqual(list[0].goals.map(g => [g.title, g.date, g.time]), [
      ['ללכת לבקר חברים', '2026-12-16', '17:00'],
      ['לבנות סוכה', '2026-12-17', '14:00'],
    ]);
    assert.deepEqual(list[0].ambiguousHours, [0, 1]);
  }
  const noisy = local('i want to go place i want to go play tennis today i wanna go jump around at around to');
  assert.ok(noisy[0].proposal && noisy[0].unsure);
  assert.deepEqual(noisy[0].goals.map(g => [g.title, g.time]), [
    ['go place', ''], ['go play tennis', ''], ['go jump around', ''],
  ]);
  assert.match(noisy[0].goals[2].notes ?? '', /at around to/);
  assert.deepEqual(local('I want to play tennis at five I wanna jump around at around two')[0].goals
    .map(g => g.time), ['17:00', '14:00']);
  const dictation = 'I want to play tennis today at 5 p.m. Then tomorrow at 2 p.m. I want to buy coffee.';
  const clear = local(dictation);
  assert.ok(needsModel(dictation, [], clear, true));
  assert.deepEqual(clear[0].goals.map(g => [g.title, g.date, g.time]), [
    ['play tennis', '2026-12-16', '17:00'], ['buy coffee', '2026-12-17', '14:00'],
  ]);
  const matched = clear[0].goals.map(g => ({ ...g, reminder: 'none' as const }));
  const accepted = adopt(clear, { action: 'add', reply: '', goals: matched }, undefined, facts);
  assert.ok(!accepted[0].proposal && accepted[0].goals.length === 2);
  const omitted = adopt(clear, { action: 'add', reply: '', goals: [
    matched[0], { ...matched[1], title: 'Buy coffee', time: '' },
  ] }, undefined, facts);
  assert.ok(!omitted[0].proposal);
  assert.equal(omitted[0].goals[1].time, '14:00');
  for (const change of [{ time: '15:00' }, { title: 'Call Bob', time: '' }]) {
    assert.equal(adopt(clear, { action: 'add', reply: '', goals: [
      matched[0], { ...matched[1], ...change },
    ] }, undefined, facts), clear);
  }
  assert.equal(adopt(clear, { action: 'add', reply: '', goals: matched.slice(0, 1) }, undefined, facts), clear);
  assert.equal(adopt(clear, { action: 'add', reply: '', goals: [
    matched[0], { ...matched[1], date: matched[0].date },
  ] }, undefined, facts), clear);
  const recording = 'ללכת לקולנוע אני רוצה לפגוש את אייל באזור 8:00 ולשחק טניס בערך באזור 9:00 אני אשמח אם תזכיר לי חצי שעה לפני';
  const drafts = local(recording);
  assert.ok(needsModel(recording, [], drafts, true));
  assert.ok(drafts[0].proposal);
  assert.deepEqual(drafts[0].picks, [0, 1, 2]);
  assert.deepEqual(drafts[0].goals.map(g => [g.title, g.time, g.reminder, g.notes]), [
    ['ללכת לקולנוע', '', undefined, undefined],
    ['לפגוש את אייל', '20:00', undefined, undefined],
    ['לשחק טניס', '21:00', '30m', undefined],
  ]);
  assert.equal(adopt(drafts, { action: 'add', reply: '', goals: [
    { title: recording, date: '', time: '17:00', reminder: '30m', days: [] },
  ] }), drafts);
  assert.equal(local('yes', drafts)[0].goals.length, 3);
  // Speech recognition puts "after that" on either side of "I want" and
  // can put the clock before the verb. Keep the reminder on the second action.
  const tomorrow = ' ומחר אני רוצה לעשות קבלת קהל בשעה חמש';
  for (const text of [
    'אני רוצה לפגוש את אייל היום ב-8:00 אני רוצה אחר כך בשעה 9:00 לשחק טניס אני אשמח שתזכיר לי חצי שעה לפני',
    'אני רוצה לפגוש היום את אייל בשמונה, ואחר כך אני רוצה לשחק טניס בשעה תשע, ותזכיר לי חצי שעה לפני',
    'אני רוצה לפגוש היום את אייל בשמונה ואחר כך בשעה תשע לשחק טניס אני רוצה שתזכיר לי חצי שעה לפני',
    'אני רוצה לפגוש היום את אייל בשמונה ואחר כך אני רוצה לשחק טניס בשעה תשע שהוא יזכיר לי חצי שעה לפני',
  ]) {
    for (const suffix of ['', tomorrow]) {
      const [review] = local(text + suffix);
      assert.ok(review.proposal);
      assert.deepEqual(review.ambiguousHours, suffix ? [0, 1, 2] : [0, 1]);
      assert.deepEqual(review.goals.map(g => [g.title, g.date, g.time, g.reminder]), [
        ['לפגוש את אייל', '2026-12-16', '20:00', undefined],
        ['לשחק טניס', '2026-12-16', '21:00', '30m'],
        ...(suffix ? [['לעשות קבלת קהל', '2026-12-17', '17:00', undefined]] : []),
      ]);
      assert.equal(boardReply({ at: 0, text: '', goals: [review.goals[1]] }), 'Reminder set for 8:30 PM.');
    }
  }
  const spoken = 'אני רוצה לפגוש את אל בשמונה, ואז אני רוצה לשחק טניס בתשע. אני אשמח שתזכיר לי חצי שעה אחרי ומחר אני רוצה לעשות קבלת קהל בשעה חמש.';
  for (const transcript of [spoken, spoken.replace('בשמונה,', 'ב-8').replace('בתשע.', 'ב-9').replace('בשעה חמש', 'בשעה 5')]) {
    const list = local(transcript);
    assert.ok(list[0].proposal);
    assert.deepEqual(list[0].ambiguousHours, [0, 1, 2]);
    assert.deepEqual(list[0].goals.map(g => [g.title, g.date, g.time, g.reminder]), [
      ['לפגוש את אל', '2026-12-16', '20:00', undefined],
      ['לשחק טניס', '2026-12-16', '21:00', 'after_30m'],
      ['לעשות קבלת קהל', '2026-12-17', '17:00', undefined],
    ]);
    assert.equal(adopt(list, { action: 'clarify', reply: 'Morning or evening?', goals: [] }), list);
    assert.equal(boardReply({ at: 0, text: '', goals: [list[0].goals[1]] }), 'Reminder set for 9:30 PM.');
  }
  assert.equal(taskReminderMinutes('after_30m'), -30);
  assert.equal(taskReminderMinutes('30m'), 30);
  assert.deepEqual(local('אני רוצה לפגוש את אל בשמונה בבוקר ואז אני רוצה לשחק טניס בתשע בערב')[0].ambiguousHours, []);
  assert.equal(local('לקנות חלב ולחם')[0].goals.length, 1);
  assert.equal(local('לפגוש את דנה באזור 18:00 ולשחק טניס ב-19:00 ותזכירי לי רבע שעה לפני')[0].goals[1].reminder, '15m');
  assert.equal(needsModel('Buy milk', [], local('Buy milk')), false);
  assert.equal(needsModel('Buy milk', [], local('Buy milk'), true), false);
  assert.equal(local('I want to run more')[0].proposal, true);
  for (const text of ['I need some motivation', 'Hey, hype me up!', "I don’t feel like doing anything"]) {
    const support = local(text);
    assert.equal(support[0].goals.length, 0);
    assert.ok(support[0].reply);
    assert.equal(needsModel(text, [], support), false);
    assert.equal(adopt(support, { action: 'add', reply: '', goals: [
      { title: text, date: '', time: '', reminder: 'none', days: [] },
    ] })[0].goals.length, 0);
  }
  const wishes = ['I want to read more', 'I want to sleep better', 'I want to be less stressed'];
  const prompts = wishes.map(text => boardReply(local(text)[0], now));
  assert.equal(new Set(prompts).size, wishes.length);
  assert.match(boardReply(local('Buy coffee today, call mom tomorrow, walk the dog today')[0], now),
    /2 today, 1 tomorrow/);
  assert.match(boardReply(local('Buy coffee, call mom, walk the dog')[0], now), /All 3/);
  assert.equal(boardReply(local('Wash the dishes')[0], now), 'Added. I’ll supervise from the sink.');
  assert.match(boardReply(local('Call Mom tomorrow at 7pm')[0], now), /tomorrow at 7:00 PM/);
  assert.match(boardReply(local('Run every Monday at 4pm')[0], now), /Dec 21 at 4:00 PM/);
  const first = respond([], 'Hey, what should I do first?', undefined, { ...facts, tasks });
  assert.match(boardReply(first[0], now), /Buy milk/);
  assert.equal(firstTaskDate(local('Run every Monday at 4pm')[0].goals[0]), '2026-12-21');
  assert.equal(boardArrivalDate('2026-12-16', '2026-12-21', true, '2026-12-16'), '2026-12-21');
  assert.equal(boardArrivalDate('2026-12-16', null, true, '2026-12-16'), '2026-12-16');
  assert.equal(boardArrivalDate('2026-12-21', null, true, '2026-12-16'), '2026-12-21');
  assert.equal(boardArrivalDate('2026-12-16', '2026-12-21', false, '2026-12-16'), '2026-12-16');
  const midnight = local('Water the plants tomorrow at 12:05am, remind me 15 minutes before')[0];
  assert.match(boardReply(midnight), /11:50 PM the day before/i);
  assert.equal(reminderKey(true), 'at_time');
  assert.equal(reminderKey(false), undefined);
  const requests = [
    ['Team meeting tomorrow at 18:00, remind me 15 minutes before', 'Team meeting', '18:00', '15m'],
    ['I have a team meeting at 6pm tomorrow. Give me a heads up 10 mins before.', 'Team meeting', '18:00', '10m'],
    ['Can you put a dentist appointment on my list for Friday at 3pm and give me a heads up a quarter of an hour before?', 'Dentist appointment', '15:00', '15m'],
    ['פגישה עם דנה מחר ב-18:00 ותזכיר לי רבע שעה לפני', 'פגישה עם דנה', '18:00', '15m'],
    ['תזכיר לי עשר דקות לפני הפגישה עם דנה מחר בשעה 18:00', 'פגישה עם דנה', '18:00', '10m'],
  ];
  for (const [text, title, time, offset] of requests) {
    const next = local(text);
    assert.equal(needsModel(text, [], next), /^Can you/.test(text), text);
    assert.equal(!!next[0].proposal, false);
    assert.deepEqual(next[0].goals.map(g => [g.title, g.time, g.reminder]), [[title, time, offset]]);
  }
  for (const text of ["I'd like to start working out more", 'הייתי רוצה להתחיל להתאמן יותר', 'Can you help me get in shape?']) {
    const aspiration = local(text);
    assert.equal(needsModel(text, [], aspiration), true);
    assert.equal(aspiration[0].askingAbout, 'workout');
    assert.equal(aspiration[0].goals.length, 0);
    assert.equal(local('A walk', aspiration)[1].proposal, true);
    const wrong = adopt(aspiration, { action: 'add', reply: '', goals: [
      { title: 'Work out more', date: '', time: '', reminder: 'none', days: [] },
    ] });
    assert.equal(wrong[0].goals.length, 0);
    const ideas = adopt(aspiration, { action: 'suggest', reply: '', goals: [
      { title: 'Walk for 5 minutes', date: '', time: '', reminder: 'none', days: [] },
    ] });
    assert.equal(ideas[0].proposal, true);
  }
  assert.equal(local('Work out tomorrow at 6pm')[0].goals[0].time, '18:00');
  assert.equal(local('I want to work out three times a week')[0].proposal, true);
  const saved = local(requests[2][0]);
  saved[0].batchId = 'batch';
  saved[0].goals[0].id = 'dentist';
  const followUp = local('Actually make that 4 and remind me 10 minutes beforehand', saved);
  assert.equal(followUp[1].updated, true);
  assert.deepEqual(followUp[1].goals[0], { ...saved[0].goals[0], time: '16:00', reminder: '10m' });
  const modelUpdate = adopt(followUp, {
    action: 'update', reply: '',
    goals: [{ title: '', date: '', time: '16:00', reminder: 'keep', days: [] }],
  });
  assert.deepEqual(modelUpdate[1].goals[0], { ...saved[0].goals[0], time: '16:00' });
  assert.equal(modelUpdate[1].previous?.reminder, '15m');
  assert.equal(local('Oh and remind me ten minutes before that', saved)[1].goals[0].reminder, '10m');
  assert.equal(local('Team sync at 4pm, remind me 20 minutes before')[0].goals.length, 0);
  const untimed = local('Dentist tomorrow');
  untimed[0].batchId = 'batch';
  untimed[0].goals[0].id = 'dentist';
  const needTime = local('Oh and could you give me a heads up a quarter of an hour before?', untimed);
  const timed = local('3pm', needTime);
  assert.equal(timed[2].goals[0].reminder, '15m');
  assert.equal(needsModel('3pm', needTime, timed), false);
  for (const text of ['Dentist tomorrow', 'Call Mom at 6pm', 'Buy milk tomorrow at 5pm'])
    assert.equal(needsModel(text, [], local(text)), false);
  const move = local('Actually make that 5pm', saved);
  assert.equal(needsModel(move[1].text, saved, move), false);
  assert.equal(move[1].goals[0].reminder, '15m');
  const moved = adopt(move, { action: 'update', reply: '', goals: [
    { title: '', date: '', time: '17:00', reminder: 'none', days: [] },
  ] });
  assert.equal(moved[1].goals[0].reminder, '15m');
  assert.equal(local("Don't remind me 15 minutes before", saved)[1].goals[0].reminder, false);
  assert.equal(local("I've got a dentist appointment at 3pm")[0].goals[0].title, 'Dentist appointment');
  assert.equal(local("Can you put wash dishes on my list")[0].goals[0].title, 'Wash dishes');
  const unsupported = local('Team sync at 4pm, remind me 20 minutes before');
  assert.equal(needsModel(unsupported[0].text, [], unsupported), false);
  const corrected = local('15 min', unsupported);
  assert.equal(corrected[1].goals[0].title, 'Team sync');
  assert.equal(corrected[1].goals[0].reminder, '15m');
  const oversize = local(Array.from({ length: 51 }, (_, i) => 'Item ' + i).join('\n'));
  assert.equal(oversize[0].tooMany, true);
  assert.equal(oversize[0].goals.length, 0);
  const long = 'Call the insurance company about the reimbursement request for the appointment with the specialist at the downtown clinic';
  const goal = local(long)[0].goals[0];
  assert.ok(goal.title.length <= 100);
  assert.equal(goal.notes, long);
  // A problem report in Add a goal is a task, including when an older
  // interpreter mistakes it for a support request.
  const issue = 'The input of the task is glitching when I close it';
  const report = local(issue);
  assert.ok(!report[0].proposal);
  assert.equal(report[0].goals[0].title, issue);
  const troubleshooting = 'Sorry the app is glitching. Does it still happen after a restart?';
  for (const action of ['reply', 'clarify'] as const) {
    const result = adopt(report, { action, reply: troubleshooting, goals: [] });
    assert.equal(result[0].goals[0].title, issue);
    assert.equal(!!result[0].proposal, action === 'clarify');
    assert.ok(!boardReply(result[0]).includes('restart'));
  }
  const doubted = adopt(report, { action: 'clarify', question: 'goal', reply: '', goals: [] })[0];
  assert.ok(doubted.proposal);
  assert.equal(doubted.goals[0].title, issue);
  for (const text of ['tell me a joke', 'how are you', 'thanks!', 'what is 2+2?']) {
    const turn = local(text)[0];
    assert.equal(turn.goals.length, 0);
    assert.equal(boardReply(turn), 'What goal should I add?');
  }
  const ambiguous = local('Remind me to take my pills at 8');
  assert.equal(ambiguous[0].timeQuestion?.title, 'Take my pills');
  assert.equal(ambiguous[0].goals.length, 0);
  assert.equal(local('Evening', ambiguous)[1].goals[0].time, '20:00');
  const draft = local('I want to read more');
  const invented = adopt(draft, { action: 'add', reply: '', goals: [
    { title: 'Read', date: '', time: '12:00', days: [], reminder: 'at_time', notes: 'Chapter 3' },
  ] }, undefined, facts);
  assert.ok(invented[0].proposal);
  const interpreted = adopt(local('I want to read more, remind me at noon'), { action: 'add', reply: '', goals: [
    { title: 'Read', date: '', time: '12:00', days: [], reminder: 'at_time', notes: 'Chapter 3' },
  ] }, undefined, facts);
  assert.ok(!interpreted[0].proposal);
  assert.equal(interpreted[0].goals[0].notes, 'Chapter 3');
  const pending = adopt(draft, { action: 'clarify', question: 'time', reply: troubleshooting, goals: [] });
  assert.equal(pending[0].reply, 'What time does it start?');
  const suggested = adopt(draft, { action: 'suggest', reply: troubleshooting, goals: [
    { title: 'Read one page', date: '', time: '', reminder: 'none', days: [] },
  ] });
  assert.ok(suggested[0].proposal && !boardReply(suggested[0]).includes('restart'));
  assert.equal(pending[0].pending, draft[0].text);
  assert.equal(needsModel('noon', pending, local('noon', pending)), true);
  assert.equal(needsKeyboardDictation('ios', ''), true);
  assert.equal(needsKeyboardDictation('web', 'iPhone FrogressApp'), true);
  assert.equal(needsKeyboardDictation('web', 'Macintosh FrogressApp'), true);
  assert.equal(needsKeyboardDictation('ios', 'iPhone FrogressApp', true), false);
  assert.equal(needsKeyboardDictation('web', 'iPhone Safari'), false);
  assert.equal(needsKeyboardDictation('android', 'Android FrogressApp'), false);
  const bytes = encodeWave(new Float32Array(sampleRate * 35));
  assert.equal(waveDuration(bytes), 30);
  assert.equal(waveDuration(bytes.slice(1)), 0);
  bytes[24] = 0;
  assert.equal(waveDuration(bytes), 0);
  assert.equal(waveDuration(encodeWave(new Float32Array(30))), 0);
  console.log('Natural language, reminders, edits, long titles and audio checks passed');
}
checkNaturalChat();

let failed = 0;
const report = (messages: string[], expected: string, actual: string) => {
  if (actual === expected) return;
  failed += 1;
  console.log('FAIL ' + JSON.stringify(messages));
  console.log('  expected ' + expected);
  console.log('  actual   ' + actual);
};
cases.forEach(([messages, expected]) => report(messages, expected, run(messages)));
weekendCases.forEach(([messages, expected, weekend, at]) =>
  report(messages, expected, run(messages, weekend, at)),
);
friendCases.forEach(([messages, expected, friends]) =>
  report(messages, expected, run(messages, undefined, now, friends)),
);
const total = cases.length + weekendCases.length + friendCases.length;
console.log(
  failed
    ? failed + ' of ' + total + ' chat replies failed'
    : 'All ' + total + ' chat replies passed',
);
if (failed) process.exit(1);
