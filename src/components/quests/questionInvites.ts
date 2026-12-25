const invitations = [
  { prompt: 'Who would argue the other side?', button: 'Challenge a friend', reply: 'I picked one, and I’m ready to defend it. Which side are you on?' },
  { prompt: 'Who could change your mind?', button: 'Start a friendly debate', reply: 'I made my pick. Go on, try to change my mind.' },
  { prompt: 'Would the group chat agree?', button: 'Ask the group', reply: 'One vote each, no switching after. What’s yours?' },
  { prompt: 'Who would back your pick?', button: 'Rally your team', reply: 'I need someone on my side here. What’s your pick?' },
  { prompt: 'Who always picks the opposite?', button: 'Challenge a friend', reply: 'I bet you’d pick the opposite of me. Prove me wrong.' },
  { prompt: 'Got a friend with strong opinions?', button: 'Send the question', reply: 'I know you have an opinion on this one. Let’s hear it.' },
  { prompt: 'Can you guess your friend’s pick?', button: 'Find out together', reply: 'I think I know what you’ll say. Surprise me.' },
  { prompt: 'Which side is your best friend on?', button: 'Compare picks', reply: 'I’m not telling you mine until you tell me yours 👀' },
];

// Draw once per opening, without repeating the previous invitation.
let last = -1;
export function nextQuestionInvite() {
  const offset = last < 0 ? 0 : 1;
  const draw = Math.floor(Math.random() * (invitations.length - offset));
  last = (Math.max(last, 0) + offset + draw) % invitations.length;
  return invitations[last];
}
