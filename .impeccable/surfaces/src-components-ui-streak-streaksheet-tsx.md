---
version: 1
slug: "src-components-ui-streak-streaksheet-tsx"
primary_target: "src/components/ui/streak/StreakSheet.tsx"
related_targets: []
---

# Streak flow (reveal, promise, missed day, widget)

Scope: the daily streak reveal, the promise (pledge) picker, the missed-day save, the fresh start, and the widget ask. Mode: Persuade. Rules unchanged: 2/5/7/14-day promises, ad or flies save, Lily Pads, existing rewards.

Audience and job: someone who just finished a task (or just opened the app after a miss) and has seconds of attention. Each screen earns one action.

Constraints: far less reading than today, the frog on the user's side at a miss, one visual world across every moment, one optional ask per moment.

## Direction contract

THESIS: One stamp card the frog holds through every streak moment. Refuses the category default of a flame number over a week strip with a separate modal for each ask.

OWN-WORLD: The frog's room. Cream paper card with green ink stamps, dashed empty slots, the prize printed in the last slot, a Lily Pad sticker for a covered day. Luckiest Guy numerals, Poppins 800/900, chunky green button with a dark bottom edge.

STORY: The card is my streak. Stamps fill it, the gift is at the end, a missed day is one empty slot I can patch, and a new card is never a punishment.

FIRST VIEWPORT: Frog peeking over a slightly tilted card in the upper two thirds; streak number on the card head; slot grid; one line of copy and one green button below; quiet text exit under it.

FORM: The Promise Card, dealt structure, position 4 of 7 on the ordered list. seed:f26e9254ac04bb05

FINISH: unreviewed and undocumented is unfinished; this round ships a review prototype only, production build follows approval.

## Unresolved

- Background art for the stage (generated candidates under review).
- Whether the app-wide streak chip keeps the flame.
