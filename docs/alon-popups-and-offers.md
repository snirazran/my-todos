# Alon’s guide to Frogress popups and offers

Open **Admin → Popups & offers** at `/admin/popups`. For a finished PNG with two purchase buttons, choose **New → Choose one · 2PO**. Keep **My artwork** selected.

## Your first offer

1. **Name it** at the top. Use an internal name such as `December • Winter bundles`. Uploading saves the campaign. Duplicate an existing live campaign before experimenting.
2. **Drop in your PNG** or use **Upload artwork**. The popup takes the file’s shape. Include the illustrations, bundle contents and any recommendation frame in the image. Leave space for live prices, the timer and a visible close button.
3. **Click Left bundle** on the artwork or in the layer list. Choose the price product for the left side, then add the flies and the cosmetic under **The buyer gets**. Pick **Price only** if the green button is already drawn in your PNG. Drag it onto the button and pull the corners to cover the whole target.
4. **Click Right bundle** and choose a different product. Check the contents against the illustration on that side. For two bundles at one price, use the A and B products.
5. **Click Timer** and choose **48h**. Drag it into place. Keep the close button visible, with space between it and the purchase targets.
6. **Preview** both phone and desktop, then **Save draft**. Use **Rules**, **Audience** and **Launch** to decide when it appears, who sees it and how to test it.

For a single bundle, choose **Single offer · 1PO** and connect just one product. For a free gift, announcement or a different product mix, start with **Custom popup**. A plain popup starts with a close button. Add **Text**, **Image** or **Button**, then set **When tapped** on the button.

**No finished artwork yet?** Switch a 1PO or 2PO to **Auto layout**. Enter the headline, pick the products and set the timer. For two choices, select a recommended bundle or neither. Frogress draws the cards from the contents you chose. Product choices carry between the two modes. The headline and gold frame belong to Auto layout. Your PNG and extra layers belong to My artwork.

## What to select

| To change | Select | What to do |
| --- | --- | --- |
| Artwork, shape or color | Background | Use **Replace artwork**, the shape presets, canvas color, fit and corners. **Custom dimensions** gives precise width and aspect. |
| A buy button | Its name or the button itself | **Button** draws the whole button. **Price only** puts the localized price over your own button. **Tap area** is invisible outside the editor. Use it only over an obvious purchase control with clear pricing. |
| Text | The words on the canvas | Edit the text, size and colors. Open **Text and style** for font, weight, spacing and alignment. |
| A button’s price label | The buy button → Text and style | Keep `{price}`. For example, `Get it for {price}`. Each purchase button uses its own product. Avoid fixed prices in your PNG. |
| Countdown | Timer | Pick **24h**, **48h**, **72h** or **Custom** for minutes. For a common deadline, choose **Ends at the scheduled time** and enter your local date and time. Keep `{time}` in the timer text. |
| A separate illustration | Image | Upload it or select an asset, then position and resize it. Save the draft again after placing it. |
| Precise placement | Position and size | Set coordinates, rotation and alignment. Arrow keys nudge after selecting on the canvas. |
| Overlapping objects | Arrange layers | Change the order, lock or duplicate layers. Hiding here only affects editing. Use Preview to check the actual result. |
| Animation or discount | More | Add a Rive animation or a discount. Default product and comparison settings are in **Asset library, default prices and advanced settings → Offer & prices**. |

PNG, JPG and WebP images can be up to 10 MB. Transparent PNGs work. Rive files can be up to 4 MB. Text baked into an image stays part of the image. Leave any copy you want to edit later as a separate text layer.

**Older drafts** may have a full-size layer named “Card — delete once artwork is uploaded”. If it covers your PNG, select that layer and remove it. Check the preview before saving.

## What each option delivers

**The product sets the price. The campaign sets the contents.** After you choose a price product on a side, a box called **The buyer gets** opens under it. Add the flies and one cosmetic item there. A new skin, a different amount or a seasonal offer needs no new store product and no store review.

- Each 1PO or 2PO option needs a positive Flies amount and exactly one available cosmetic item, quantity 1. Launch blocks anything else.
- A 2PO needs two different products. For two options at the same price, use the A and B copies of that price.
- **Contents are locked when checkout starts.** Editing or deleting the campaign does not change what a pending purchase delivers. Someone who still has the old popup open is asked to reopen the app before paying.
- If the contents are drawn into your PNG, change the PNG and the contents together. The server delivers what is written in **The buyer gets**.
- **Launch → Purchases** shows what sold per option and contents, and what each buyer received. Changing the contents starts a new line, so tests stay separate.
- **Paid, but nothing was delivered** appears in Launch if a payment arrives without a matching campaign checkout. Deliver by hand or refund.

### One-time setup of the price products

Create these eight once, as **consumables**, in App Store Connect, Google Play Console and Paddle (one Paddle price each).

| Product ID | Price | Display name | Description |
| --- | --- | --- | --- |
| `offer_199_a` | $1.99 | Mini Special Offer A | Mini bundle A: flies and a cosmetic item |
| `offer_199_b` | $1.99 | Mini Special Offer B | Mini bundle B: flies and a cosmetic item |
| `offer_499_a` | $4.99 | Small Special Offer A | Small bundle A: flies and a cosmetic item |
| `offer_499_b` | $4.99 | Small Special Offer B | Small bundle B: flies and a cosmetic item |
| `offer_999_a` | $9.99 | Big Special Offer A | Big bundle A: flies and a cosmetic item |
| `offer_999_b` | $9.99 | Big Special Offer B | Big bundle B: flies and a cosmetic item |
| `offer_1999_a` | $19.99 | Mega Special Offer A | Mega bundle A: flies and a cosmetic item |
| `offer_1999_b` | $19.99 | Mega Special Offer B | Mega bundle B: flies and a cosmetic item |

1. **Keep every display name and description different.** Apple allows 30 and 45 characters. A developer reported a rejection under guideline 2.3.2 for promoted purchases that shared one name and description. Leave App Store promotion off for these products.
2. In App Store Connect, attach a screenshot of a real offer popup and write in the review notes: "The app shows the exact number of flies and the exact cosmetic item before purchase. Nothing is random."
3. In RevenueCat, make one offering called `offers` with eight packages, one per product ID. Attach the iOS, Android and web version to each package. Mark the products as consumable, so the same person can buy the price again in a later campaign. Do not make `offers` the current offering, because the fly shop reads the current one.
4. In the product picker, click **Refresh from RevenueCat**, then **Set up** on each package. Keep **Set in each campaign** and choose **Save and use**. Put the price in the name, such as `Offer $1.99 · A`.

You need a new store product only for a new price. **Always the same** in the setup form keeps the old behavior, with fixed contents saved on the product. Products you already set up stay that way until you change them.

## Delivery settings

- **Rules** select the event, campaign priority, limits and schedule. Multiple triggers are alternatives. For a welcome offer, start with **App opened**. A 48-hour personal countdown begins at first display. A campaign end date can cut that window short. Use a single closing timer for a paid offer.
- **Repeat after expiry** is optional. Zero keeps the offer closed. Seven days means a new round can begin seven days after the personal timer expires, at the next eligible trigger. A purchase ends that campaign for the account.
- **Audience** filters by payment history, Plus, platform, account age, balance, connections and rollout. For new non-paying users, choose **Never paid** and set the maximum account age. Age 0 covers the first day. Check that the audience window is long enough for the offer.
- The bundle starters default to one view per day, a 12-hour cooldown and a 48-hour personal timer. Ordinary blocking campaigns normally share one session slot and a four-hour device gap. A moment-of-need campaign has a separate slot. Session limits and the device gap are in Rules. A given campaign still appears at most once per session.

### Recipes for the other popups

| Campaign | Suggested setup |
| --- | --- |
| Welcome | App opened, lifetime max 1, maximum account age 0. Widen the age window if onboarding takes longer. |
| Calendar | Target accounts missing a calendar. Use **Connect a calendar** or a matching provider-specific action and filter. |
| Claude | Target accounts missing Claude and use **Connect Claude**. Stagger this reminder with Calendar. |
| Trade-Up | Use **Trade-Up available** and **Go to a page** with `/wardrobe?tab=trade`. Set spare skins to 5 only if you want five of one rarity in addition to a valid trade. |
| Weekly Recap | Use **Weekly recap ready** as the only trigger, select Plus, and link to `/insights?days=7`. Set **Lifetime max** and **Give up after** to 0 for ongoing reminders. The trigger checks the last completed local week for a cached Plus summary or at least three planned tasks and one active day. The check itself does not generate AI text. The Today invitation and push have separate rules. |
| Rating | Choose **Native rating request** and set the streak milestone. The app store controls whether a dialog appears. There is no custom rating popup. |
| Gift | Add a Button → **Give the user something**. Choose the grants and claim frequency. Verify delivery on a test account. |

## Test before publishing

| Check | What it proves |
| --- | --- |
| **Preview** in the editor | Check layout, clipping, button placement and dark/light modes. Actions are simulated. Prices can be samples or web prices. |
| **Launch → Test → Save test → Open test preview** | An admin sees this campaign in the app without waiting for a trigger. Actions are simulated. Test prices are placeholders. This link is for checking design and interactions. |
| **Launch → Dry run** | Check saved rules for an account and platform. Eligible means the server allows it. The trigger, session budget, other open sheets and available prices still matter. |
| **Regular Test delivery** | Admin accounts follow the real rules. **Purchases can charge real money and rewards can be delivered.** Use an isolated sandbox account and confirm the store environment before paying. Test and Live share the admin’s history. |

Before choosing **Live**, check the following.

- [ ] The PNG shows the correct rewards and neither target overlaps the other or the close button.
- [ ] Each price matches the native or web checkout in the intended currency. Test both choices on separate sandbox accounts. Confirm the exact flies and item arrive once.
- [ ] Cancel checkout and try again. After a successful purchase, verify the other choice is unavailable on the same account, including a second device.
- [ ] Check the schedule, timer expiry, audience and rollout. Resolve Launch errors. Save and confirm publication only when ready.

**If nothing appears**, try Open test preview first. Then check Dry run, trigger, limits and store coverage. A missing required price can suppress the entire popup. Use **Clear its history** only on a test account. It can clear claim history without undoing delivered items. It cannot resolve a reserved checkout.

**If checkout is uncertain**, stop and send Snir the campaign name, account, platform, product, time and transaction ID if available. A pending checkout can block another purchase until reconciled. Refunds and spent or traded items need manual review. Restore Purchases is for subscription access. It does not reissue consumables.

Use **Paused** to stop delivery while keeping the campaign and reporting history. Delete only when you intend to remove the campaign and its history.
