# Frogress · Frog chat implementation plan

**Decision** — Build the conversation into the actual Today **+** flow. A person who types `Buy milk` and presses Send is finished. Someone who types `I want to read more` gets a small, editable suggestion.

**Status** — Signed-in Today Quick Add now uses the chat sheet in the app source. Options offers chat examples and local history controls. History is device-local per account. The frog interprets messages locally. A list sent in one message saves at once, and the frog asks a question only when a reminder's hour is ambiguous. Chat also saves "every N days/weeks/months" repeats, asks "Which one?" when a change could apply to several goals, shows a live date preview above the input, and closes on a downward drag. The shared spending gate (section D) is in the source and the tag-suggestion and weekly-insight routes go through it; it has not been deployed or checked against the billing account. Chat's AI fallback is in the source but switched off (`NEXT_PUBLIC_CHAT_AI`). Classic Quick Add no longer asks for paid tag suggestions while typing. In chat, "weekend" and "weekdays" follow the device's region (Friday and Saturday in Israel and for Hebrew text). Deleting or completing from chat and cross-device chat history remain future work.

**Release check** — Verify that adding a real, dated task from chat saves once, survives refresh, and can be undone. Keep paid AI off for chat during this step.

## 1. What the user sees

1. Tap **+** on Today. A bottom sheet opens with the keyboard ready, the user's named and dressed frog, a small lightbulb, one input, and Send. Drag up to expand or use an accessible expand button. Android Back, Escape, and swipe down should behave like the app's other sheets.
2. Write naturally in English or Hebrew. All app-authored copy, frog responses, date labels, examples, and controls remain in English. Preserve user-authored titles verbatim apart from parsed scheduling details. Enter sends, Shift+Enter adds a line, and composing text with an input method never sends prematurely. Keep the input available after sending.
3. A clear task saves immediately. Show a pending card while saving and a compact **Added** receipt only after success. No typing delay, mandatory questions, or separate confirmation for a simple task.
4. Tap a card to edit details. A follow-up can change the same task. **Undo** reverses the specific saved action. Closing the sheet does not cancel an in-flight save.
5. Return to the same conversation at its newest message. Group turns by local calendar day. Show one useful example on the first visit. Keep suggestions available through the lightbulb and natural requests.
6. Keep one composer. The options menu offers examples and a way to clear device history. The existing form stays separate for Buddy and guest flows.

The frog is warm, occasionally playful, and brief. Use existing Rive reactions for successful saves and gentle questions. Respect reduced motion. A user can finish a task without reading a frog reply.

## 2. Rules for interpreting messages

| Example | Expected result | Write to the board |
| --- | --- | --- |
| Buy milk | One task for the selected day or today | Immediately |
| Buy milk tomorrow at 5pm | One task tomorrow at 17:00 in the user's timezone | Immediately |
| לקנות חלב מחר ב־17:00 | Hebrew title in the English interface with Tomorrow and 17:00 | Immediately |
| Gym every Monday and Wednesday at 7am | Weekly goal, both days, 07:00 | Immediately |
| Actually Friday too | Extend the clearly referenced weekly schedule, preserving time and tags | Update the same goal |
| Remind me to read at 7 | Ask AM or PM once. Preserve the reminder intent | After clarification |
| Buy milk, call Mom, send the report | Editable review of three items. Avoid splitting ordinary titles on every comma | On **Add all** |
| I want to read more | Suggest five pages before bed. Offer an editable routine | On **Add habit** |
| אין לי כוח היום | Offer one easy action. Allow dismissal | Only on acceptance |
| Give me another idea | Replace the suggestion using the habit library | None |
| Move that to Friday after discussing several tasks | Ask which task with compact choices | After selection |
| Delete my whole routine | Identify the target and distinguish one occurrence from the series | Only after explicit confirmation |

### Guardrails

- Short noun phrases such as `Laundry` are valid tasks. Do not save a feeling, question, greeting, or unclear correction as a task.
- Use the last unambiguous task ID or an explicit reply target. Never guess based only on matching titles. If a fresh message clearly starts another task, leave the old clarification behind.
- A suggestion is a draft. Changing or skipping it must leave the board untouched. Accepting it twice must not create duplicates.
- Distinguish the time of a task from a request for a notification. Do not claim a reminder is set unless the app successfully schedules it.
- If the request exceeds local capabilities and AI is unavailable, keep the original text and offer a specific question or the existing editor. Never silently drop requested scheduling details.

## 3. Implementation sequence

Each milestone should be independently testable in the real app.

### A. Connect real capture

- [ ] Extract the single and bulk submission logic from [HomeDashboard](../src/components/home/HomeDashboard.tsx) into shared task actions used by both composers. Preserve timezone, explicit dates, tags, section routing, quest progress, fresh-task marking, cache updates, and board refresh.
- [ ] Use [QuickAddSubmit](../src/components/ui/quick-add/types.ts) and the existing [tasks API](../src/app/api/tasks/route.ts). Return a typed receipt containing confirmed task IDs and any batch or series identifiers. The current single-submit handler catches errors internally. Propagate failures to chat and distinguish save failure from a later refresh failure.
- [ ] Add a per-send operation ID. Prevent duplicate submissions on double taps and reconcile ambiguous network failures before retrying. Enforce idempotency on the server for retries across requests.
- [ ] Mount a production chat sheet from Today behind an account rollout flag. Reuse [keyboard handling](../src/components/ui/quick-add/useKeyboardInset.ts), theme tokens and the [frog component](../src/components/ui/frog.tsx). Render the input before loading Rive or older messages.
- [ ] Keep [QuickAddSheet](../src/components/ui/QuickAddSheet.tsx) for the fallback, guests, and Buddy flows initially. Test the [widget entry](../src/lib/widget/quickAdd.ts) separately. Preserve its prefilled text and focus behavior.
- [ ] Reuse [task data operations](../src/hooks/useTaskData.tsx) for edits and undo. A failed write shows the original message with Retry and Edit. A confirmed write with a stale board refresh should retry the refresh only.

**Exit check** — Add `Buy milk`, close immediately, reopen Today and refresh. Exactly one real task exists. Undo removes that task and nothing else. A simulated failed save never displays **Added**.

### B. Add scheduling and conversational corrections

- [ ] Start from [the existing natural input parser](../src/components/ui/quick-add/utils.ts). Extend parsing for English and Hebrew weekday groups, recurrence, reminders, and ambiguous hours. Verify localized day ordering with [board helpers](../src/components/board/helpers.ts).
- [ ] Build a small action model for create, update, suggest, clarify, review batch, and undo. Separate interpreting text from executing mutations. Validate dates, tag IDs, section IDs, permissions, and recurrence on the server.
- [ ] Apply focus-area matching only to eligible user tags. Never submit a prototype label in place of a tag ID. Keep manual tags intact on unrelated edits.
- [ ] Review multiple tasks using the existing [bulk parser](../src/components/ui/quick-add/bulkTasks.ts) and [review sheet](../src/components/ui/quick-add/BulkAddReviewSheet.tsx). Keep the batch ID for undo.
- [ ] Keep the affected task ID, revision, scope, and prior values for each reversible change. If the board changed elsewhere, refresh before applying an edit or undo. Show what changed on the card.

**Exit check** — Add a Monday/Wednesday routine, add Friday through chat, undo Friday, and verify the original routine on the board. Test a single occurrence separately from an entire series.

### C. Make the frog useful and personal

- [ ] Source ideas from [the habit library](../src/lib/habits/ideaLibrary.ts), saved tasks, selected focus areas, and time of day. Exclude duplicates. Offer one relevant suggestion at a time with **Another idea** and a way to browse the full library.
- [ ] For broad goals, offer one small editable habit. Ask one question if needed. Let the person accept, adjust or skip it. Keep low-energy responses gentle and optional.
- [ ] Use the existing frog profile, equipped appearance, light and dark themes, and English UI strings. Test mixed Hebrew and English inside task titles and messages without changing the direction or language of the app.
- [ ] Persist one authenticated conversation per account with paginated history. Store stable message IDs, timestamps, operation status, and task references. Resolve current completion, changes, and deletions from task data. Do not copy the preview's shared browser storage into production.
- [ ] Clear account-scoped caches on sign-out. Provide history deletion separate from task deletion and integrate account deletion. Explain what is saved and what can be sent to AI. Keep private text out of analytics and logs.

**Exit check** — A proposal creates nothing until accepted. A completed task updates in the thread. Switching accounts never reveals another person's chat. Clearing chat leaves tasks intact.

### D. Introduce optional AI under one shared monthly budget

**Approved ceiling: USD 20 per month across all users combined.** Use a single application allowance across chat and the existing paid routes for [tag suggestions](../src/app/api/tags/suggest/route.ts) and [weekly insights](../src/app/api/insights/weekly/route.ts). This is a proposed enforcement design. No spending cap has been deployed yet.

- [ ] Inventory existing provider usage and current-month spend before enabling the gate. Include already incurred costs. Verify model pricing, billing period, token accounting, retries, and any provider-side controls against the billing account.
- [ ] Route all paid requests through one server-only budget service. Use integer microdollars, an application-wide month key, and durable storage shared across server instances. Default to UTC calendar months unless the billing account requires another boundary.
- [ ] Before each call, atomically reserve an upper bound for the full request, including all input, system instructions and capped output. Admit only if spent plus outstanding reservations plus this call fits within the remaining allowance. Deny paid calls if pricing, the usage ledger, or reliable bounds are unavailable.
- [ ] Use unique request IDs, reconcile actual billed usage once, and release only known unused reservations. Hold uncertain charges for reconciliation. Disable automatic unmetered retries. Every paid retry requires a reservation.
- [ ] Add per-account rate limits to prevent a few users consuming the pool. Suggested alerts at $10, $16, and $19. At exhaustion, all paid routes fall back locally or return their existing unavailable state. Add a server kill switch and a provider hard limit where supported.
- [ ] Remove paid calls while typing. Call AI only after Send when rules cannot reliably interpret the request. Send minimal relevant context, validate a structured result, and use the same action executor as local parsing. Never grant the model direct write access.
- [ ] Before rollout, simulate simultaneous requests near the limit, duplicate settlement, provider timeout, month rollover, missing usage data, and unavailable budget storage. Verify that basic task creation still works in every case.

**Exit check** — Two users and two different features competing for the final allowance cannot both spend the same funds. The app still saves simple tasks with AI disabled.

## 4. Rollout and measurement

| Stage | Who sees chat | Gate to advance |
| --- | --- | --- |
| Internal | Developer accounts | Real task creation, editing, error recovery and undo are verified |
| Pilot | Small opt-in group | English and Hebrew input works on mobile and desktop. All app-authored copy is in English |
| Gradual release | Increasing account cohorts | Capture speed, task accuracy, reliability, and spend stay within agreed limits |
| Default | Eligible users | Can revert with one flag without losing tasks or conversation history |

Measure from tapping **+** to input readiness, Send to visible pending card, and Send to confirmed save. Compare median and slow cases with Classic Quick Add on the same devices. Track retries, accidental duplicates, corrections, undo, suggestion acceptance, later habit completion, and aggregate AI spend. Do not log message bodies.

Before expanding a cohort, test iOS, Android, desktop, slow connections, interrupted saves, rapid consecutive messages, midnight and daylight-saving boundaries, reduced motion, screen readers, and small keyboards. Roll back the flag if data integrity or capture speed regresses.

## 5. Later work

Voice messages, proactive check-ins, long-term coaching, full-day planning, and behavioral recommendations can wait until the core flow is reliable. A person who only uses chat to add tasks should never need to learn those features.
