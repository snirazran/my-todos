// The model selects a missing detail. Only app-authored questions reach the bubble.
export const goalQuestionKeys = ['goal', 'which', 'date', 'time', 'period', 'reminder', 'repeat'] as const;
export type GoalQuestion = typeof goalQuestionKeys[number];

const questions: Record<GoalQuestion, string> = {
  goal: 'What goal should I add?',
  which: 'Which goal do you want to change?',
  date: 'Which day should I put it on?',
  time: 'What time does it start?',
  period: 'Did you mean AM or PM?',
  reminder: 'How early should I remind you? I can do 5, 10, 15, 30 or 60 minutes.',
  repeat: 'Which days should this goal repeat?',
};

export function goalQuestion(key?: GoalQuestion) {
  return key && Object.hasOwn(questions, key) ? questions[key] : questions.goal;
}
