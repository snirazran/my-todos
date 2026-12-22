import type { Case, Want } from './cases';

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
const all = [0, 1, 2, 3, 4, 5, 6];
const rows = (group: string, list: [string, Want[] | 'ask', boolean?][]): Case[] =>
  list.map(([text, want, voice]) => ({ text, want, group, voice }));

export const fresh: Case[] = [
  ...rows('plain', [
    ['לתקן את הברז במטבח', [g('לתקן את הברז במטבח')]],
    ['עגבניות', [g('עגבניות')]],
    ['לחדש דרכון', [g('לחדש דרכון')]],
    ['לכתוב מייל תודה למורה של איתי', [g('לכתוב מייל תודה למורה של איתי')]],
    ['לקנות שמן ומלח', [g('לקנות שמן ומלח')]],
    ['אני חייבת להזמין תור לספר', [g('להזמין תור לספר')]],
    ['Renew passport', [g('Renew passport')]],
    ['Clean the bathroom and kitchen', [g('Clean the bathroom and kitchen')]],
    ['Pay the electricity bill', [g('Pay the electricity bill')]],
  ]),
  ...rows('when', [
    ['לחדש דרכון ביום שני', [g('לחדש דרכון', mon)]],
    ['לשלוח חבילה מחר בצהריים', [g(['לשלוח חבילה', 'לשלוח חבילה בצהריים'], thu)]],
    ['פסיכולוג ביום רביעי בשעה חמש', [g('פסיכולוג', '2026-12-23', '17:00')]],
    ['היום ב-21:30 לראות את המשחק', [g('לראות את המשחק', undefined, '21:30')]],
    ['אסיפת הורים ב-22/12 בשעה 19:00', [g('אסיפת הורים', tue, '19:00')]],
    ['לארוז מזוודה הערב', [g('לארוז מזוודה')]],
    ['להגיש עבודה עד יום ראשון', [g('להגיש עבודה', sun)]],
    ['ספר מחר בארבע ורבע', [g('ספר', thu, '16:15')]],
    ['לטוס לאילת ב-5 בינואר', [g('לטוס לאילת', '2027-01-05')]],
    ['לבדוק עוגה בעוד חצי שעה', [g('לבדוק עוגה', undefined, '10:30')]],
    ['Haircut on Monday at 4:30pm', [g('Haircut', mon, '16:30')]],
    ['On Sunday visit grandma', [g('visit grandma', sun)]],
    ['Pack suitcase tonight', [g('Pack suitcase')]],
    ['Renew passport by friday', [g('Renew passport', fri)]],
  ]),
  ...rows('repeat', [
    ['לצחצח שיניים כל ערב', [g(['לצחצח שיניים', 'לצחצח שיניים בערב'], undefined, '', { days: all })]],
    ['כל יום ב-7:30 בבוקר להליכה', [g(['להליכה', 'הליכה'], undefined, '07:30', { days: all })]],
    ['פילאטיס כל יום שלישי ב-19:00', [g('פילאטיס', undefined, '19:00', { days: [2] })]],
    ['בימי ראשון, שלישי וחמישי לרוץ', [g('לרוץ', undefined, '', { days: [0, 2, 4] })]],
    ['לנקות את הבית כל יום שישי בבוקר', [g(['לנקות את הבית', 'לנקות את הבית בבוקר'], undefined, '', { days: [5] })]],
    ['Take vitamins daily', [g('Take vitamins', undefined, '', { days: all })]],
    ['Team sync every tuesday at 9:30am', [g('Team sync', undefined, '09:30', { days: [2] })]],
  ]),
  ...rows('reminder', [
    ['תזכיר לי ביום שני ב-12:00 לשלוח חשבונית', [g('לשלוח חשבונית', mon, '12:00', { reminder: 'at_time' })]],
    ['שיחה עם המשקיע מחר ב-16:00 ותזכיר לי עשר דקות לפני', [g('שיחה עם המשקיע', thu, '16:00', { reminder: '10m' })]],
    ['תזכירי לי בעוד שעה לכבות את התנור', [g('לכבות את התנור', undefined, '11:00', { reminder: 'at_time' })]],
    ['תזכיר לי להתקשר לרופא', 'ask'],
    ['הסעה ב-7:45 בבוקר מחר, תזכורת 15 דקות לפני', [g('הסעה', thu, '07:45', { reminder: '15m' })]],
    ['Remind me tomorrow at 9am to water the plants', [g('water the plants', thu, '09:00', { reminder: 'at_time' })]],
    ['Interview on Monday at 11am, notify me 30 minutes before', [g('Interview', mon, '11:00', { reminder: '30m' })]],
  ]),
  ...rows('several', [
    ['לקפל כביסה, לשטוף רצפה, לזרוק זבל', [g('לקפל כביסה'), g('לשטוף רצפה'), g('לזרוק זבל')]],
    ['לשלוח מייל לרונית ולהכין מצגת', [g('לשלוח מייל לרונית'), g('להכין מצגת')]],
    ['מחר לשלם ארנונה וביום ראשון לקבוע תור לרופא', [g('לשלם ארנונה', thu), g('לקבוע תור לרופא', sun)]],
    ['היום ב-17:00 אימון, מחר ב-9:00 פגישה', [g('אימון', undefined, '17:00'), g('פגישה', thu, '09:00')]],
    ['ביום שישי לבשל, לנקות ולקנות פרחים', [g('לבשל', fri), g('לנקות', fri), g('לקנות פרחים', fri)]],
    ['לקנות עגבניות, מלפפונים וגבינה', [g('לקנות עגבניות, מלפפונים וגבינה')]],
    ['לשחות ביום ראשון וביום רביעי', [g('לשחות', sun), g('לשחות', '2026-12-23')]],
    ['Book flights and pack bags', [g('Book flights'), g('pack bags')]],
    ['Buy flowers on friday and visit grandma on saturday', [g('Buy flowers', fri), g('visit grandma', sat)]],
    ['Tomorrow at 9am standup, at 1pm lunch with Gil', [g('standup', thu, '09:00'), g('lunch with Gil', thu, '13:00')]],
    ['Buy tomatoes, cucumbers and cheese', [g('Buy tomatoes, cucumbers and cheese')]],
    ['לקנות מתנה\nלארוז אותה\nלתת לעדי ביום שישי', [g('לקנות מתנה'), g(['לארוז אותה', 'לארוז את המתנה']), g(['לתת לעדי', 'לתת מתנה לעדי', 'לתת את המתנה לעדי'], fri)]],
  ]),
  ...rows('friends', [
    ['אימון עם עומר מחר ב-7 בבוקר', [g('אימון עם עומר', thu, '07:00', { invite: 'u3' })]],
    ['פיקניק ביום שבת ותזמיני את יוסי', [g('פיקניק', sat, '', { invite: 'u2' })]],
    ['ללמוד למבחן עם דנה ביום ראשון, תזמין אותה', [g(['ללמוד למבחן עם דנה', 'ללמוד למבחן'], sun, '', { invite: 'u1' })]],
    ['להזמין כרטיסים להופעה', [g('להזמין כרטיסים להופעה')]],
    ['להזמין את דנה לקפה', [g('להזמין את דנה לקפה', undefined, '', { invite: 'u1' })]],
    ['Study with Omer on sunday', [g('Study with Omer', sun, '', { invite: 'u3' })]],
    ['Picnic on saturday and invite Yossi', [g('Picnic', sat, '', { invite: 'u2' })]],
    ['ללכת לרופא עם אמא', [g('ללכת לרופא עם אמא')]],
  ]),
  ...rows('loose', [
    ['תקשיבי אין לי זמן אבל חייבים להביא את הכלב לווטרינר מחר', [g(['להביא את הכלב לווטרינר', 'לקחת את הכלב לווטרינר'], thu)]],
    ['יש לי ביום ראשון ב-15:00 שיחה עם הבנק', [g('שיחה עם הבנק', sun, '15:00')]],
    ['המזגן בסלון מטפטף', [g(['לתקן את המזגן בסלון', 'לתקן את המזגן המטפטף בסלון', 'המזגן בסלון מטפטף', 'לתקן מזגן מטפטף בסלון'])]],
    ['my sink is leaking again', [g(['Fix the leaking sink', 'Fix leaking sink'])]],
    ['אני רוצה לקנות נעליים היום אני רוצה מחר לשלוח חבילה', [g('לקנות נעליים'), g('לשלוח חבילה', thu)], true],
    ['מה מזג האוויר מחר?', 'ask'],
  ]),
];
