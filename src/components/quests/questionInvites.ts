const invitations = [
  { prompt: 'Who would argue the other side?', button: 'Challenge a friend', reply: 'What’s your pick? Make your case in one sentence.' },
  { prompt: 'Who could change your mind?', button: 'Start a friendly debate', reply: 'Would you pick the same, or can you change my mind?' },
  { prompt: 'Would the group chat agree?', button: 'Ask the group', reply: 'Everyone gets one vote. What are you picking and why?' },
  { prompt: 'Who would back your pick?', button: 'Rally your team', reply: 'Are you on my side? Tell me why or why not.' },
  { prompt: 'Who always picks the opposite?', button: 'Challenge a friend', reply: 'I bet we picked differently. What’s your answer?' },
  { prompt: 'Got a friend with strong opinions?', button: 'Send the question', reply: 'Give me your pick and your strongest argument for it.' },
  { prompt: 'Can you guess your friend’s pick?', button: 'Find out together', reply: 'I think I can guess your pick. Surprise me!' },
  { prompt: 'Which side is your best friend on?', button: 'Compare picks', reply: 'What would you choose? I want to hear your reasoning.' },
];

// Draw once per opening, without repeating the previous invitation.
let last = -1;
export function nextQuestionInvite() {
  const offset = last < 0 ? 0 : 1;
  const draw = Math.floor(Math.random() * (invitations.length - offset));
  last = (Math.max(last, 0) + offset + draw) % invitations.length;
  return invitations[last];
}
