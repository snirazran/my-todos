# Your Patterns and the weekly recap

## Product decisions

The working hypothesis is that people want to know what went well, what might explain it, and what to do when they open Today. We have not interviewed Frogress users or established that the old page had low adoption. These findings informed the design.

- [Harkin and colleagues, 138 randomized studies](https://eprints.whiterose.ac.uk/id/eprint/87431/) found that encouraging progress monitoring improved goal attainment on average. Show progress against the person's own prior period. Display counts alongside completion percentages, because finishing more can coincide with a smaller fraction of a longer list.
- [Sheeran, Listrom and Gollwitzer, 642 tests of implementation intentions](https://doi.org/10.1080/10463283.2024.2334563) found larger effects for conditional plans. Offer one cue and one small action, with a user-controlled pin where the next decision actually happens.
- [Spotify’s explanation of Wrapped](https://newsroom.spotify.com/2025-12-03/how-your-wrapped-is-made/) shows how a few personal moments can tell a story. Its [sharing experience](https://newsroom.spotify.com/2025-12-03/2025-wrapped-user-experience/) separates viewing from publishing. No task titles go into the exported images, which contain a weekly character, dates, aggregates, branding and artwork.

[Spotify's 2025 campaign](https://newsroom.spotify.com/2025-12-03/wrapped-marketing-campaign/) uses a consistent visual identity across very different moments. The Frogress recap uses 27 color palettes and ten types of scenery, each tied to an illustration. Foreground and background move separately for a short entrance unless reduced motion is enabled. Static exports use the same layers at rest. One filled star per active day makes the card personal without publishing a daily schedule. A manual choice affects the card only.

### A weekly character

[Me in 2023](https://newsroom.spotify.com/2023-11-29/wrapped-user-experience-2023/) turned a listening habit into a character. [Wrapped 2025](https://newsroom.spotify.com/2025-12-03/2025-wrapped-user-experience/) added clubs and individual roles. [University of Virginia researchers](https://news.virginia.edu/content/why-spotify-wrapped-turns-your-music-habits-social-event) discuss identity and self-disclosure, while [LSE researchers](https://blogs.lse.ac.uk/businessreview/2024/06/06/users-both-celebrate-and-criticise-the-algorithmic-event-spotify-wrapped/) report that people also question how well their cards represent them.

The design hypothesis is that friends have an easier conversation starter if the card gives the week a memorable name. Pick one of eleven lighthearted roles supported by this week's activity. Pair it with an explanation and a row of seven days. Avoid permanent labels or rankings. The viewer controls whether to share. Check whether more people reach the card and open the share sheet, and watch for increased skips.

The first three scenes run for 8, 10 and 15 seconds. Pause on coach or pin interaction and when hidden. Start paused for reduced motion. Stay on the last frame until a choice is made.

## How to read Your Patterns

- [Apple Health](https://support.apple.com/en-euro/guide/iphone/iphe3d379c32/26/ios/26) lets people open details from a highlight. [Oura Trends](https://support.ouraring.com/hc/en-us/articles/360055983614-Using-Trends) features a selected trend and supports changing time scales. Start with a specific observation, then let the person inspect the day behind it.
- [Todoist Productivity](https://www.todoist.com/help/todoist/features/use-the-productivity-view-in-todoist-6S63uAa9) distinguishes completed tasks from a daily goal. Frogress shows one measure per chart. Plans are context in a selected day or a separate comparison. On longer periods a calendar preserves the individual dates.
- Show a repeat-load suggestion only when more than half of at least ten planned tasks repeat and fewer than half were completed. This is a product heuristic. It invites the user to review frequency without inferring why something was left open.

## Boundaries

- Weekly views use the last completed local Sunday–Saturday or Monday–Sunday. Longer views use 30 or 90 complete days. A check-off belongs to its scheduled occurrence, even if marked later. Focus sessions use their recorded dates. Historical edits can change the totals.
- The 8-week comparison window on the weekly view gives repeated observations. Four days in each group and a 15-point gap are display heuristics for load and focus, not significance tests. Day-of-week comparisons require at least three dates and five tasks in each group. Time-of-day requires recorded completion timestamps. No causal claims.
- The invitation and morning push require at least one completion or positive focus time. A first-day invitation can be collapsed. The recap remains accessible in Last week. A pin is local to the device and account and expires from view at the next week boundary.
- The existing half-hour reminder sweep tries from 09:00 through 11:59 local time. It observes interruption policy, the daily note cap, explicit weekly preference and prior viewing or dismissal. Older accounts inherit their progress-note choice until set. No new permission prompt.
- Plus coaching is opt-in on each new report. It needs at least three scheduled tasks and some activity. The server selects observations and sends aggregate data without task titles or personal notes. Generation is cached by account, closed week and prompt version. An explicit Update reads current counts and requests an alternative suggestion under the same daily budget. A model outage leaves the ordinary recommendation available.

## Measuring utility

Use unique accounts by week. Compare Today recap opens and skips, final-card reaches per open, and Patterns visits from the recap. Track coach requests and pins per Patterns visitor, then compare next-week return among people who pinned and those who did not. This is descriptive, since a more engaged user may already be more likely to pin. A share-sheet handoff does not establish a published post. Analytics events contain action and source, never the picture or personal plan.

## Verification

Run `node scripts/check-insights.mjs` on Node 24. Check an eligible and quiet account, a Sunday and Monday start, the notification deep link, cancellation, a new week, and reduced motion. Before release verify the custom notification sound and sharing to installed apps on actual iOS and Android builds. The native cache plugins and Android notification channel require a new binary.
