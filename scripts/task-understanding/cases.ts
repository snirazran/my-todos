export type Want = {
  title: string | string[];
  date?: string;
  time?: string;
  days?: number[];
  every?: string;
  reminder?: string;
  invite?: string;
};
export type Case = {
  text: string;
  want: Want[] | 'ask';
  or?: (Want[] | 'ask')[];
  group: string;
  voice?: boolean;
};

export const today = new Date(2026, 11, 16, 10, 0);
export const friends = [
  { id: 'u1', name: 'Dana Cohen', frogName: 'Sunny' },
  { id: 'u2', name: 'יוסי לוי', frogName: 'Kermit' },
  { id: 'u3', name: 'Omer Katz', frogName: 'Moss' },
];

const g = (
  title: string | string[],
  date = '2026-12-16',
  time = '',
  extra: Omit<Want, 'title' | 'date' | 'time'> = {},
): Want => ({ title, date, time, ...extra });
const thu = '2026-12-17';
const fri = '2026-12-18';
const sat = '2026-12-19';
const sun = '2026-12-20';
const mon = '2026-12-21';
const tue = '2026-12-22';
const wed = '2026-12-23';
const all = [0, 1, 2, 3, 4, 5, 6];

const group = (name: string, rows: [string, Want[] | 'ask', boolean?][]): Case[] =>
  rows.map(([text, want, voice]) => ({ text, want, group: name, voice }));

export const main: Case[] = [
  ...group('plain', [
    ['לקנות חלב', [g('לקנות חלב')]],
    ['חלב', [g('חלב')]],
    ['לסיים את המצגת של הלקוח החדש', [g('לסיים את המצגת של הלקוח החדש')]],
    ['להוציא את הזבל', [g('להוציא את הזבל')]],
    ['אני צריך להחליף נורה במסדרון', [g('להחליף נורה במסדרון')]],
    ['לקנות חלב וביצים', [g('לקנות חלב וביצים')]],
    ['לדבר עם הבנק על המשכנתא', [g('לדבר עם הבנק על המשכנתא')]],
    ['לקרוא 20 עמודים', [g('לקרוא 20 עמודים')]],
    ['לא לשכוח להחזיר את הספר לספרייה', [g('להחזיר את הספר לספרייה')]],
    ['Buy milk', [g('Buy milk')]],
    ['Finish the client presentation', [g('Finish the client presentation')]],
    ['Take out the trash and recycling', [g('Take out the trash and recycling')]],
    ['Read 20 pages', [g('Read 20 pages')]],
    ['I need to change the hallway light bulb', [g('Change the hallway light bulb')]],
    ['לעשות כביסה', [g('לעשות כביסה')]],
    ['ספורט', [g('ספורט')]],
  ]),
  ...group('when', [
    ['לקנות חלב מחר', [g('לקנות חלב', thu)]],
    ['לקנות חלב מחר ב-17:00', [g('לקנות חלב', thu, '17:00')]],
    ['מחר לקנות חלב', [g('לקנות חלב', thu)]],
    ['מחר בשבע בערב סרט עם אמא', [g('סרט עם אמא', thu, '19:00')]],
    ['פגישה מחר ב10 בבוקר', [g('פגישה', thu, '10:00')]],
    ['תור לרופא ביום ראשון בשעה 9:30', [g('תור לרופא', sun, '09:30')]],
    ['להתקשר לאבא היום בשש וחצי בערב', [g('להתקשר לאבא', undefined, '18:30')]],
    ['ביום חמישי לשלוח חשבונית', [g('לשלוח חשבונית', thu)]],
    ['מחרתיים בשמונה בבוקר בדיקת דם', [g('בדיקת דם', fri, '08:00')]],
    ['לשלם ארנונה עד סוף החודש', [g('לשלם ארנונה', '2026-12-31')]],
    ['יום הולדת לנועה ב-3 לינואר', [g('יום הולדת לנועה', '2027-01-03')]],
    ['טיסה ב-25/12 ב-6 בבוקר', [g('טיסה', '2026-12-25', '06:00')]],
    ['לאסוף את הילדים ברבע לארבע', [g('לאסוף את הילדים', undefined, '15:45')]],
    ['פגישת זום בעוד שעתיים', [g('פגישת זום', undefined, '12:00')]],
    ['להתקשר לביטוח ביום שני בצהריים', [g(['להתקשר לביטוח', 'להתקשר לביטוח בצהריים'], mon)]],
    ['ארוחת ערב אצל ההורים ביום שישי ב-19:30', [g('ארוחת ערב אצל ההורים', fri, '19:30')]],
    ['לנקות את המקרר בשבוע הבא', [g('לנקות את המקרר', wed)]],
    ['לקבוע תור לשיניים ביום שלישי הבא', [g('לקבוע תור לשיניים', tue)]],
    ['בעוד שלושה ימים להחליף מצעים', [g('להחליף מצעים', sat)]],
    ['Dentist tomorrow at 3pm', [g('Dentist', thu, '15:00')]],
    ['Tomorrow call the bank', [g('call the bank', thu)]],
    ['Submit taxes by January 10', [g('Submit taxes', '2027-01-10')]],
    ['Team lunch next Tuesday at noon', [g('Team lunch', tue, '12:00')]],
    ['Friday at 7pm movie with mom', [g('movie with mom', fri, '19:00')]],
    ['pick up kids at quarter to four', [g('pick up kids', undefined, '15:45')]],
    ['flight on dec 25 at 6am', [g('flight', '2026-12-25', '06:00')]],
    ['לאכול צהריים ב-13:00', [g('לאכול צהריים', undefined, '13:00')]],
    ['אימון ב-20:15', [g('אימון', undefined, '20:15')]],
    ['לקנות מתנה לפני יום שישי', [g('לקנות מתנה', fri)]],
  ]),
  ...group('repeat', [
    ['לשתות מים כל יום', [g('לשתות מים', undefined, '', { days: all })]],
    ['כל בוקר לקחת ויטמינים', [g(['לקחת ויטמינים', 'לקחת ויטמינים בבוקר'], undefined, '', { days: all })]],
    ['אימון כל יום ראשון ושלישי ב-18:00', [g('אימון', undefined, '18:00', { days: [0, 2] })]],
    ['יוגה בימי שני וחמישי בשבע בבוקר', [g('יוגה', undefined, '07:00', { days: [1, 4] })]],
    ['להשקות עציצים כל שבועיים', [g('להשקות עציצים', undefined, '', { every: 'weekly2' })]],
    ['לשלם שכירות ב-1 לכל חודש', [g('לשלם שכירות', '2027-01-01', '', { every: 'monthly1' })]],
    ['כל יום שישי לקנות פרחים', [g('לקנות פרחים', undefined, '', { days: [5] })]],
    ['Drink water every day', [g('Drink water', undefined, '', { days: all })]],
    ['Gym every monday and thursday at 7am', [g('Gym', undefined, '07:00', { days: [1, 4] })]],
    ['Water the plants every other week', [g('Water the plants', undefined, '', { every: 'weekly2' })]],
    ['כל יומיים לרוץ', [g('לרוץ', undefined, '', { every: 'daily2' })]],
    ['להתקשר לסבתא פעם בשבוע', [g('להתקשר לסבתא', undefined, '', { days: [0] })]],
  ]),
  ...group('reminder', [
    ['תזכיר לי מחר ב-8 בבוקר לקחת תרופה', [g('לקחת תרופה', thu, '08:00', { reminder: 'at_time' })]],
    ['תזכירי לי להתקשר לאמא ב-17:00', [g('להתקשר לאמא', undefined, '17:00', { reminder: 'at_time' })]],
    ['תזכיר לי בעוד עשר דקות להוציא את הכביסה', [g('להוציא את הכביסה', undefined, '10:10', { reminder: 'at_time' })]],
    ['פגישה מחר ב-14:00 תזכיר לי שעה לפני', [g('פגישה', thu, '14:00', { reminder: '1h' })]],
    ['רופא שיניים ביום ראשון ב-16:00 עם תזכורת רבע שעה לפני', [g('רופא שיניים', sun, '16:00', { reminder: '15m' })]],
    ['לצאת לשדה התעופה מחר ב-15:00 ותזכיר לי חצי שעה לפני', [g('לצאת לשדה התעופה', thu, '15:00', { reminder: '30m' })]],
    ['אל תיתן לי לשכוח את הפגישה עם המנהל מחר ב-11:00', [g(['פגישה עם המנהל', 'הפגישה עם המנהל'], thu, '11:00', { reminder: 'at_time' })]],
    ['תזכורת לשלם חשמל ביום ראשון ב-10:00', [g('לשלם חשמל', sun, '10:00', { reminder: 'at_time' })]],
    ['remind me to call mom at 5pm', [g('call mom', undefined, '17:00', { reminder: 'at_time' })]],
    ['Remind me in 20 minutes to check the oven', [g('check the oven', undefined, '10:20', { reminder: 'at_time' })]],
    ['Meeting tomorrow at 2pm, remind me an hour before', [g('Meeting', thu, '14:00', { reminder: '1h' })]],
    ['Set a reminder for my 4pm standup', [g(['standup', 'my standup'], undefined, '16:00', { reminder: 'at_time' })]],
    ['תזכיר לי לקחת תרופה', 'ask'],
    ['remind me to call the vet', 'ask'],
    ['פגישה מחר ב-14:00 תזכיר לי שעתיים לפני', 'ask'],
    ['פגישה ב-15:00 בלי תזכורת', [g('פגישה', undefined, '15:00')]],
    ['לקחת כדור ב-21:00 ושתהיה לי התראה', [g('לקחת כדור', undefined, '21:00', { reminder: 'at_time' })]],
  ]),
  ...group('several', [
    ['לקנות חלב, להתקשר לאמא, לשלוח דוח', [g('לקנות חלב'), g('להתקשר לאמא'), g('לשלוח דוח')]],
    ['לקנות חלב ולהתקשר לאמא', [g('לקנות חלב'), g('להתקשר לאמא')]],
    ['לקנות חלב\nלהתקשר לאמא\nלשלוח דוח מחר', [g('לקנות חלב'), g('להתקשר לאמא'), g('לשלוח דוח', thu)]],
    ['היום לקנות חלב ומחר להתקשר לבנק', [g('לקנות חלב'), g('להתקשר לבנק', thu)]],
    ['היום לקנות חלב, מחר להתקשר לבנק וביום ראשון ללכת לדואר', [g('לקנות חלב'), g('להתקשר לבנק', thu), g('ללכת לדואר', sun)]],
    ['מחר ב-9:00 פגישה עם הצוות, ב-12:00 צהריים עם גיל וב-18:00 אימון', [g('פגישה עם הצוות', thu, '09:00'), g('צהריים עם גיל', thu, '12:00'), g('אימון', thu, '18:00')]],
    ['מחר לקנות חלב, להתקשר לאמא ולשלוח דוח', [g('לקנות חלב', thu), g('להתקשר לאמא', thu), g('לשלוח דוח', thu)]],
    ['לכבס היום, לגהץ מחר, ולסדר את הארון בשבת', [g('לכבס'), g('לגהץ', thu), g('לסדר את הארון', sat)]],
    ['פגישה ביום ראשון ב-10:00 ופגישה ביום שני ב-12:00', [g('פגישה', sun, '10:00'), g('פגישה', mon, '12:00')]],
    ['לשטוף כלים וגם להוציא את הכלב', [g('לשטוף כלים'), g('להוציא את הכלב')]],
    ['Buy milk, call mom, send the report', [g('Buy milk'), g('call mom'), g('send the report')]],
    ['Buy milk and call mom', [g('Buy milk'), g('call mom')]],
    ['Buy milk today and call the bank tomorrow', [g('Buy milk'), g('call the bank', thu)]],
    ['Tomorrow buy milk, call mom and send the report', [g('buy milk', thu), g('call mom', thu), g('send the report', thu)]],
    ['Gym at 7am, meeting at 10am, dinner at 8pm', [g('Gym', undefined, '07:00'), g('meeting', undefined, '10:00'), g('dinner', undefined, '20:00')]],
    ['Call Sam at 4pm then tomorrow at 9am run', [g('Call Sam', undefined, '16:00'), g('run', thu, '09:00')]],
    ['חלב, ביצים, לחם', [g('חלב, ביצים, לחם')]],
    ['לקנות חלב, ביצים ולחם', [g('לקנות חלב, ביצים ולחם')]],
    ['לשלם חשמל, מים וגז', [g('לשלם חשמל, מים וגז')]],
    ['Buy milk, eggs and bread', [g('Buy milk, eggs and bread')]],
    ['1. לקנות חלב\n2. לשלם חשמל ביום ראשון', [g('לקנות חלב'), g('לשלם חשמל', sun)]],
    ['פגישה מחר ב-10:00 תזכיר לי רבע שעה לפני ולקנות פרחים ביום שישי', [g('פגישה', thu, '10:00', { reminder: '15m' }), g('לקנות פרחים', fri)]],
    ['להתאמן מחר ומחרתיים', [g('להתאמן', thu), g('להתאמן', fri)]],
    ['Work out tomorrow and on Saturday', [g('Work out', thu), g('Work out', sat)]],
  ]),
  ...group('friends', [
    ['ריצה עם דנה מחר ב-18:00', [g('ריצה עם דנה', thu, '18:00', { invite: 'u1' })]],
    ['ריצה מחר ב-18:00 ותזמין את דנה', [g('ריצה', thu, '18:00', { invite: 'u1' })]],
    ['סרט עם יוסי ביום שישי תזמין אותו', [g('סרט עם יוסי', fri, '', { invite: 'u2' })]],
    ['להזמין את יוסי לארוחת ערב מחר ב-20:00', [g('להזמין את יוסי לארוחת ערב', thu, '20:00', { invite: 'u2' })]],
    ['לנקות את הבית ביחד עם דנה', [g(['לנקות את הבית ביחד עם דנה', 'לנקות את הבית עם דנה'], undefined, '', { invite: 'u1' })]],
    ['Run with Dana tomorrow at 6pm', [g('Run with Dana', thu, '18:00', { invite: 'u1' })]],
    ['Gym tomorrow at 7am, invite Dana', [g('Gym', thu, '07:00', { invite: 'u1' })]],
    ['Dinner with Yossi friday at 8pm and invite him', [g('Dinner with Yossi', fri, '20:00', { invite: 'u2' })]],
    ['ריצה עם דנה מחר ב-18:00 ותזכיר לי חצי שעה לפני', [g('ריצה עם דנה', thu, '18:00', { reminder: '30m', invite: 'u1' })]],
    ['ריצה מחר ב-18:00, תזמין את דנה ותזכיר לי חצי שעה לפני', [g('ריצה', thu, '18:00', { reminder: '30m', invite: 'u1' })]],
    ['להזמין אוכל', [g('להזמין אוכל')]],
    ['להזמין שולחן למסעדה ליום שישי', [g('להזמין שולחן למסעדה ליום שישי')]],
    ['להזמין פיצה מחר', [g('להזמין פיצה', thu)]],
    ['לקנות חלב ולהזמין מונית', [g('לקנות חלב'), g('להזמין מונית')]],
    ['לקבוע פגישה ולהזמין חברים', [g('לקבוע פגישה'), g('להזמין חברים')]],
    ['להתקשר לדנה', [g('להתקשר לדנה')]],
    ['קפה עם עומר ביום ראשון', [g('קפה עם עומר', sun, '', { invite: 'u3' })]],
    ['לשחק כדורגל עם דנה ויוסי ביום שישי', [g('לשחק כדורגל עם דנה ויוסי', fri, '', { invite: 'u1' })]],
    ['לקנות חלב היום, וריצה עם דנה מחר', [g('לקנות חלב'), g('ריצה עם דנה', thu, '', { invite: 'u1' })]],
  ]),
  ...group('loose', [
    ['היי תקשיב אני ממש חייב מחר לזכור לקחת את הרכב לטסט', [g(['לקחת את הרכב לטסט'], thu)]],
    ['נראה לי שכדאי שאתקשר לרואה חשבון ביום ראשון', [g(['להתקשר לרואה חשבון'], sun)]],
    ['יש לי מחר פגישה בעשר בבוקר', [g('פגישה', thu, '10:00')]],
    ['קבעתי עם הרופא ליום שלישי ב-16:00', [g(['רופא', 'פגישה עם הרופא', 'תור לרופא'], tue, '16:00')]],
    ['אולי מחר אלך לים', [g(['ללכת לים'], thu)]],
    ['צריך לבדוק מה קורה עם הביטוח של האוטו לפני שהוא נגמר', [g(['לבדוק מה קורה עם הביטוח של האוטו לפני שהוא נגמר', 'לבדוק מה קורה עם הביטוח של האוטו', 'לבדוק את ביטוח האוטו'])]],
    ['the car needs to go to the garage on sunday', [g(['Take the car to the garage', 'Take car to garage'], sun)]],
    ['ugh I totally forgot I have a dentist thing friday 3pm', [g(['Dentist', 'Dentist appointment'], fri, '15:00')]],
    ['מה השעה?', 'ask'],
    ['שלום', 'ask'],
    ['אני רוצה מחר ללכת לים אני רוצה ביום שישי לבקר את סבתא', [g('ללכת לים', thu), g('לבקר את סבתא', fri)], true],
    ['פגישה מחר לא רגע מחרתיים ב-12:00', [g('פגישה', fri, '12:00')]],
  ]),
];
