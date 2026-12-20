# Frogress popups and purchase offers

> **Historical audit before the editor update.** Some gaps and workflows described below have changed. Follow [Alon’s current build and test guide](./alon-popups-and-offers.md) for the updated editor.

Answers to Alon’s December 18 questions, reviewed December 20, 2026. Based on the local working tree at `be145477`. I did not inspect the six saved campaigns, production configuration, store dashboards or device logs. The offer layouts below follow the written descriptions.

**Launch recommendation.** Test Welcome first. Both offer layouts can be built now. Keep paid tests in a store sandbox. Before promising “choose one” or a strict purchase deadline, add a server check before checkout and reconcile the purchase with the store event. Keep the custom rating popup off.

## 1. Popup campaigns

### 1. Why can all six say Eligible and still show nothing?

**Eligible means the server would include that campaign in the account’s list for the selected platform.** Dry run checks status, schedule, audience, rollout and saved history. It checks that a trigger exists. The device still has to encounter that trigger, choose a winner, find a free screen and prepare the popup. Test campaigns follow those same rules.

- A fresh page load or cold app launch starts with new in-memory counters. A running app starts another session after **at least 30 minutes continuously hidden** and then returning to the foreground. A quick app switch or navigating between pages doesn’t reset the counters.
- Each campaign can appear once per session. A trigger selects one matching campaign by tier, then priority. The other five don’t form a queue. Opening the app fires **App opened** and can also fire **Came back after time away**. A streak or task trigger requires that event.
- **Canvas** announcements, timed offers and evergreen nudges share one slot per session and a **four-hour gap** since the last blocking timestamp. A moment-of-need offer has its own one-per-session slot and ignores that gap, but it writes the timestamp and can block a later ordinary popup. Critical campaigns bypass both budgets. Inline banners use neither slot.
- A sheet, streak flow, hint, cinematic, reward reveal or other screen hold can delay a candidate. A pending moment offer can expire after one minute, other candidates after ten minutes. A missing required price or failed five-second preparation can skip the winner for this session without trying the runner-up.

**What writes the two keys?** Both are local to the browser origin or app webview, and neither key includes the account ID. Switching accounts on the same browser can carry over the gap. The iPhone app and web browser generally have separate storage.

| Key | What changes it |
| --- | --- |
| `frogress.campaigns.lastVisit` | The host receives a nonempty campaign list and processes session triggers. This tracks time away. It does not block a popup. |
| `frogress.campaigns.lastBlockingAt` | The app activates a noncritical Canvas campaign and reports an impression **before the first visible frame**, or a built-in Buddy or Guest Save reminder successfully reserves the screen **before rendering**. Loading the list alone never writes it. |

The campaign host is mounted in the root layout, including admin pages. Opening the admin in another tab on the same origin can spend the four-hour allowance. That is a possible explanation, not a confirmed diagnosis of either device.

**How to isolate it on web.** In DevTools → Network, preserve the log, load the home page and check `GET /api/campaigns?platform=web`. Verify the intended ID and its trigger in the response. An empty list can also indicate an API failure because the route catches errors and returns an empty list. Then check `POST /api/campaigns/event` for `event: "impression"` and the campaign ID. If the timestamp moved with an impression, the app selected that campaign. Check for immediate timer expiry or another overlay. If it moved without an impression, check the Buddy/Guest Save records, other open tabs and failed requests. A missing event alone is inconclusive.

[Device selection](../src/lib/campaigns/orchestrator.ts) · [Session and display](../src/components/campaigns/CampaignHost.tsx) · [Built-in reminders](../src/hooks/useNudge.ts) · [Server eligibility](../src/lib/campaigns/eligibility.ts)

### 2. Which frequency rules can the admin control?

In **How often one person sees it**, set **Lifetime max** to 1 for once or 2 for twice. Use 0 for unlimited. Set **Cooldown** in hours, e.g. 72 for three days, and set **Max per day** and **Give up after** deliberately. Zero disables each of those limits. Daily counts use UTC. Use the schedule’s start and end for a shared date range. These constraints combine. A cooldown sets the earliest next eligible time, it doesn’t schedule a delivery.

The defaults are three lifetime impressions, one per day, 24 hours apart and suppression after two dismissals. A recorded conversion also ends eligibility. For admin control over device limits, add configurable session limits and a shared gap to the settings returned by the server, then have campaigns and built-in reminders use the same policy. Keep the protection against overlapping screens. Record the impression and gap when the popup becomes visible, and show the blocking reason and next eligible time in a device diagnostic.

### 3. How can I test one campaign now?

1. Use **Preview** for layout and button behavior. It simulates actions and can show sample prices. For a real-device test, use a dedicated admin account. Save one test campaign with **App opened** and make sure it wins against other eligible campaigns. Avoid changing live campaigns to isolate a test.
2. Run **Dry run** for the right platform. If account history blocks the test, use **Let me see it again** or **Clear its history**. Check the email field first. A filled email targets that account, otherwise the reset targets you. It deletes the account’s history for that campaign, including claims, conversions and first view. It does not undo a grant or purchase.
3. On web, close other Frogress tabs. In the test browser’s site storage, remove only `frogress.campaigns.lastBlockingAt`, then fully reload the home page. For a fresh personal timer test after clearing server history, also remove the matching `frogress.campaigns.timerStart.<campaignId>.<elementId>`. Leave `lastVisit` alone unless testing absence.
4. On iPhone, clearing browser storage doesn’t clear the app’s webview. Without access to its inspector, allow the four-hour gap to pass and cold-launch the app. A relaunch by itself only resets the in-memory counters.

There is no **Reset device** button or automatic Test bypass today. I’d add **Show this test campaign once** for admins on the device being tested. It should isolate the chosen campaign, skip pacing, avoid changing live history and still respect busy screens. It should simulate purchases and grants unless the tester explicitly enters a verified sandbox flow.

### 4. Can a button open Calendar or Claude directly?

The current **Go to a page** action pushes a URL. Settings → Integrations is a sheet with internal views. Add an **Open integration** action with Google Calendar, Apple Calendar and Claude as targets. Open the relevant setup screen and let the user authorize there. Add separate audience checks for an active calendar and a Claude connection. A generic AI connection count could include another provider.

### 5. What should Rating_Ask do?

**Keep the custom rating popup off.** Frogress already calls the native review plugin on iOS and Android after qualifying streak goals and quest rewards. Web exits without prompting. The app requires two usage days and two positive moments, waits after negative events and applies version and frequency limits. On iOS the local policy allows at most three attempts per year, at least 120 days apart.

Apple disallows custom review prompts and advises against calling the request API from a button because the system may show nothing. Use a **native review request** rule after a qualifying milestone, with no popup or CTA. Reuse the existing safeguards and record one attempted request per account if that is the desired limit. The existing streak trigger checks a minimum count, so use the actual goal or an exact milestone for a specific day. Test the review UI in a development build. TestFlight suppresses review requests.

[Frogress review logic](../src/lib/rateApp.ts) · [Apple guideline 5.6.1](https://developer.apple.com/app-store/review/guidelines/#customer-service) · [Apple review request guidance](https://developer.apple.com/documentation/storekit/requestreviewaction)

### 6. Can we trigger Trade-Up and Weekly Recap?

Both need new campaign triggers.

- **Trade-Up** already has a [readiness calculation](../src/lib/skins/tradeModifiers.ts). It counts spare copies by rarity, keeping the first copy. Default recipes require three common, uncommon or rare spares, or four epic spares. Recipes are configurable. Trigger when a valid trade becomes available and avoid repeating on every inventory refresh. If the requirement is specifically five spare skins of one rarity, add a separate skin-only threshold. The general badge can include other item types.
- **Weekly Recap** can link to `/insights?days=7`. The [weekly coach summary](../src/app/api/insights/weekly/route.ts) is generated on demand for Plus and cached by week. It can be locked, too early or unavailable. To announce a completed summary before the user opens Insights, prepare it ahead of time and expose a ready week ID. Show once per account and week ID. A 168-hour cooldown can approximate a weekly reminder but cannot establish readiness.

### 7. How do free rewards work?

Choose **Give the user something**, add flies, catalog cosmetic items, backgrounds or Plus days, then pick **Once ever** or **Once a day**. The [claim endpoint](../src/app/api/campaigns/claim/route.ts) reads the saved reward and conditionally records a claim by account, campaign and button, plus the UTC date for daily claims. Concurrent repeats of the same key don’t grant twice. Separate buttons have separate keys.

One limitation matters for daily gifts. A successful claim also reports a campaign conversion, which normally stops future displays. A repeating daily gift needs a change to conversion handling. For paid bundles use the product’s contents instead of a free reward button.

### 8. Which destinations work?

| Destination | Use |
| --- | --- |
| Main app | `/`, `/quests`, `/leap`, `/shop`, `/friends`, `/wardrobe`, `/fly-catch` |
| Trade-Up | `/wardrobe?tab=trade` |
| Insights | `/insights` defaults to 7 days. Also accepts `?days=30` and `?days=90`. |
| Plus | **Open the Plus paywall**. The separate `/pricing` page describes the plans. |
| Fly shop or wardrobe overlay | **Open the fly shop** or **Open the wardrobe** |
| Settings, profile, integrations | Internal views. No standalone `/settings`, `/profile`, `/plus`, Calendar or Claude route. |
| Other public pages | `/support`, `/privacy`, `/terms`, `/refund-policy`, `/welcome`, `/try`, `/login`, `/register`, `/onboarding`. Some are intended for signed-out or new users. |

### 9. Why does the editor shrink?

The [editor](../src/components/ui/AdminCampaignsManager.tsx) uses the reported `19rem minmax(0,1fr) auto` grid with both panels open. The web preview has a 720px frame, and scaling it visually can still leave the center column very narrow. This fits the report. For now, collapse the campaign list using the button with the campaign count, switch to phone preview or toggle **Preview** off. The proposed `16rem minmax(0,1fr) 400px` is reasonable on wide screens. On narrower screens collapse one panel before the controls get squeezed.

### 10. Can I delete “Connect Calendar”?

Yes. In the campaign list, hover over the old **Connect Calendar** row or focus its actions with the keyboard. Click the trash icon and click again when it says **Tap again to delete**. The controls are hidden until hover or focus. Verify the name against **Calendar_Connect** first. Deletion removes the campaign, its stored artwork and account history. I left the draft untouched.

### 11. Which of the six rules are ready?

| Campaign | Suggested settings | Remaining work |
| --- | --- | --- |
| Welcome_Msg | App opened, Lifetime max 1, Account at most 0 for the first 24 hours | Ready to test. Widen the age window if onboarding may take longer. |
| Calendar_Connect | App opened, Account at least 3 days, Lifetime max 2, Cooldown 72h | Add disconnected-only targeting and the Calendar action. |
| Claude_Connect | Same, starting on day 5 to stagger the prompts | Add Claude-specific targeting and action. |
| Weekly_Recap | One per ready week, link to Insights | Add readiness and weekly history. Until then, label it as a reminder if using 168h. |
| Trade_Up | Link to the trade tab when a valid trade becomes available | Add the readiness trigger. |
| Rating_Ask | One native request attempt after the chosen milestone | Use the existing native flow and add account-level control. Keep the custom popup disabled. |

The day offsets are suggestions. Test and Live share the same campaign history for an admin account.

## 2. One-purchase and two-choice offers

### 1. What order should I create the products in? Why is the picker empty?

1. Define the exact contents of each bundle. Create a one-time product for each bundle in the stores you intend to support. Use App Store Connect for iOS, Google Play Console for Android, and a Paddle product with a one-time price for web. The order between stores doesn’t matter. Keep ordinary fly-shop product IDs separate.
2. In RevenueCat, import the store products and attach the equivalent iOS, Android and web versions to **one package per bundle** inside an offering. For instance, `starter_uncommon` and `starter_rare` can be two packages in one offering. RevenueCat maps separate Paddle prices to separate products. A purchase should contain one bundle product, even though Frogress delivers several items. [RevenueCat’s Paddle setup](https://www.revenuecat.com/docs/web/integrations/paddle)
3. In Frogress, open **Choose a product → Refresh from RevenueCat → New in RevenueCat — set up to use**. Select the package, add the contents and click **Save and use**. It then appears in **Your offers**. The normal catalog cache lasts five minutes. Refresh requests a fresh read.

**If the list is empty**, inspect `GET /api/admin/campaigns/store-products?fresh=1` in the browser’s Network panel.

| Result | What to check |
| --- | --- |
| 401 or 500, or no fly-shop packs anywhere in the picker | Check admin authentication, the API response and database connection. A successful response includes built-in packs even if RevenueCat isn’t connected. |
| `catalog.configured: false` | Set the server-only `REVENUECAT_V2_SECRET_KEY` with project configuration read access. It is absent from the local `.env.local` I reviewed. Production may be different. |
| `catalog.error` or unexpected project | Check key permissions and `REVENUECAT_PROJECT_ID`. Without an explicit project the code takes the first project returned. |
| Packages returned, none listed as new | Check **Your offers**, the package’s `inUse` flag, the offering and its linked store products. A standalone product in a store won’t populate this list. |

[Catalog fetch](../src/lib/revenuecatCatalog.ts) · [Admin product API](../src/app/api/admin/campaigns/store-products/route.ts) · [Picker](../src/components/ui/admin/campaigns/StoreProductPicker.tsx)

### 2. Where do flies and a skin get assigned?

During **Set up**, add a **Flies** grant with the quantity and a **Cosmetic item** grant with the exact skin and quantity 1. These contents belong to the registered product and apply wherever it is sold. The button references the product. Editing the picture or label never changes delivery.

After payment, RevenueCat sends a `NON_RENEWING_PURCHASE` event to `/api/webhooks/revenuecat` for a one-time purchase. The server authenticates the webhook, looks up the store product and offering, records a purchase and applies the saved grants to the account. A replay with the same event ID is deduplicated. Different purchases can both grant. Verify the actual inventory and balance in sandbox because a successful checkout alone doesn’t prove the mapping worked.

The webhook syncs Plus before granting even a one-time bundle. Verify both `REVENUECAT_WEBHOOK_AUTH` and `REVENUECAT_SECRET_API_KEY` on the receiving server. The latter is separate from the v2 catalog key and is also absent from the local `.env.local` reviewed here.

[Webhook](../src/app/api/webhooks/revenuecat/route.ts) · [Grant logic](../src/lib/campaigns/grants.ts) · [Purchase record](../src/lib/models/FlyPurchase.ts)

### 3. How many products do I need?

Use a distinct store product or Paddle price identifier for each distinct bundle per platform. Two choices can cost the same or different amounts. Pick different registered products per campaign as needed. Reuse a package when the contents stay identical. Avoid reassigning an existing product to a different reward while earlier purchases may still be processing.

### 4. How should I build 1PO?

Use one **Canvas** with the artwork, one **Button** set to **Buy a store product — straight to checkout**, the registered bundle, `Buy · {price}` as its label, and a **Timer**. Set **At zero → Close the popup**. For a 48-hour offer a user can revisit, allow more than one impression. A lifetime cap of 1 gives them only one chance to see it.

### 5. Can 2PO show a separate price on each button?

Yes. Use **one Canvas campaign with two buttons**. Set each to buy its own product and put `{price}` directly in each button’s text. The [token resolver](../src/lib/campaigns/tokens.ts) uses that button’s product first. A standalone text element uses the campaign’s default offer, so two ordinary price labels could display the same amount. Check both choices with different sandbox prices to catch a swapped mapping.

### 6. Can we guarantee the buyer gets only one choice?

**No, the current implementation cannot guarantee that.** A successful purchase closes the entire popup and the client reports a conversion for the campaign. Cancellation leaves it open. With two devices already showing the popup, both can start checkout. The webhook deduplicates repeated delivery of an event, not a second genuine purchase.

Before launching a strict “choose one” offer, reserve one choice atomically on the server for the account and offer round before opening checkout. Check the deadline and allowed products there. Reconcile the reservation with the store transaction, mark the offer purchased from the verified webhook and refresh other devices. Handle cancellations, pending payments and late confirmations explicitly. If a second charge still settles, provide fulfillment or a refund path instead of silently withholding the goods.

### 7. Can the recommended option’s yellow frame be in the image?

Yes, if the recommended side stays fixed. Keep the tappable buttons, prices and timer as live elements. Use a separate overlay image if you want to move the recommendation between variants without exporting the artwork again.

### 8. Can the timer start on the first view?

Yes. Choose **Timer → Counts down from first view → 2880 minutes** for 48 hours. The first recorded impression sets the account’s `firstShownAt` for that campaign. The initial display uses a local fallback until the server timestamp is available. Reloading normally continues the countdown. A shared schedule end or a stricter frequency cap can stop new displays sooner.

### 9. What happens at zero? Can we rerun the offer?

Choose **Close the popup** explicitly. The default **Stop at zero** leaves the popup open, and **Hide the timer** only removes the timer. After the personal deadline, the server excludes the campaign on the next eligibility fetch. This does not invalidate checkout already in progress or enforce a purchase deadline at the store.

For a new run next week, duplicate the campaign, schedule the copy and review its audience. It gets a new ID and independent history, so previous buyers may qualify again. A cooldown alone cannot restart an expired personal timer. A rolling “seven days after this person’s expiry” rule needs per-account offer rounds.

[Countdown UI](../src/components/campaigns/CampaignCanvasView.tsx) · [Account history](../src/app/api/campaigns/event/route.ts)

### 10. Are Never paid and Account at most enough for new users?

They are the right starting filters. Account age is floored in 24-hour periods and the maximum is inclusive. Use **Account at most 6** for the first seven days. **Never paid** checks recorded fly or bundle purchases and a stored Plus subscription with a store other than promotional and a period other than trial. It doesn’t audit all historical store transactions. Add **Not Plus** if active trial or promotional Plus users should also be excluded. Sandbox purchases in the same database count too. [Audience calculation](../src/lib/campaigns/audience.ts)

### 11. If I buy on web, will I still see it on iPhone?

Normally it disappears on the **next campaign fetch** for the same Frogress account and campaign ID, provided the conversion reached the server. A recorded purchase can also exclude the account through **Never paid**. A loaded session can still have the old offer, a conversion report can fail, and separate campaigns have separate histories. Strict cross-device exclusivity needs the server check in answer 6.

### 12. Does the price match each platform and currency?

On iOS and Android, the [purchase code](../src/lib/purchases.ts) uses the native RevenueCat package’s localized store price. Web uses RevenueCat’s web SDK with the configured provider, which must point to Paddle for Paddle checkout. It formats the returned amount and currency using US formatting conventions. The admin preview can use sample prices. Live quotes are cached for ten minutes.

If either charged product lacks a quote, the entire two-choice campaign can be skipped on that platform. Check each target platform against checkout, including currency and the final total. The current native audience setting covers both iOS and Android.

### 13. How can an admin test without real charges?

**Test status controls visibility only. Admins can be charged in production.** Use a dedicated test account and an isolated backend or database. The webhook records the environment but can grant sandbox purchases and affect payer targeting in the same database.

| Platform | How to test |
| --- | --- |
| iOS | Use a TestFlight build for sandbox purchases, or a development build with an Apple sandbox tester. [Apple In-App Purchase testing](https://developer.apple.com/in-app-purchase/) |
| Web | Connect Paddle Sandbox to its own RevenueCat configuration, import sandbox prices and attach them to the offering. Point the test build’s `NEXT_PUBLIC_REVENUECAT_WEB_API_KEY` at that configuration. Verify sandbox mode and use a Paddle test card. [RevenueCat sandbox setup](https://www.revenuecat.com/docs/web/integrations/paddle#testing-in-sandbox) · [Paddle sandbox](https://developer.paddle.com/sdks/sandbox/) |
| Android | Add the purchasing Google account as a Play license tester, use a test build and select a test payment method. [Google Play testing](https://developer.android.com/google/play/billing/test/setup) |

Verify the RevenueCat event says `SANDBOX`, the user and product IDs match, the expected flies and skin arrive once, and a fresh session on a second device excludes the purchased campaign. Exercise cancellation and both choices on separate test accounts.

### 14. What do refunds and Restore Purchases do?

The current webhook has no automatic bundle reversal for refunds. The flies and skin remain, and the purchase record can still affect **Never paid**. The app’s restore flow checks Plus. It doesn’t replay a consumable bundle or reissue a missing skin. Signing into the same Frogress account should load its existing inventory. For a missing delivery, reconcile the store transaction against the recorded purchase and inventory before issuing anything manually.

Before launch, decide how to handle spent flies, traded skins and repeat eligibility after refunds. Those decisions need explicit server handling.
