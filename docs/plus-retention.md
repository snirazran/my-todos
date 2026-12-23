# Frogress Plus cancellation and trial retention

## What ships in the app

Settings → Membership → Frogress Plus shows the purchase provider, plan and renewal or end date. A free preview or gift has no renewal to stop. A store trial normally converts to paid access unless renewal is off.

The management action opens the billing provider directly. The cancellation action first shows the member’s earned bonuses and compares future Free and Plus benefits. Continuing opens the provider for confirmation. Leaving the screen or choosing to keep Plus never changes billing. A cancellation started outside Frogress skips this screen.

The subscription comes from RevenueCat through `/api/plus/status`. A store visit may take time to appear in the snapshot. Check the billing provider for the final price, exact access end and confirmation. A current catalog offer can differ from an existing subscription.

## Apple cancellation screen

For the quickest rollout, use [App Store Connect retention messages](https://developer.apple.com/help/app-store-connect/manage-subscriptions/configure-retention-messages/). In Frogress → Monetization → Subscriptions → Retention Messaging, create a message, localize it, associate the monthly and annual products, preview each locale and submit for review. Check existing assignments first. Each product can have only one active message in this configuration.

Suggested default copy, suitable for both paying and trial subscribers

> **Keep your golden firefly by your side**
>
> Plus brings extra gift prizes, more flies from daily quests and a weekly coach. Your frog and earned rewards stay with you either way.

For trial-specific targeting, use [RevenueCat’s Apple Retention Messaging integration](https://www.revenuecat.com/docs/platform-resources/apple-platform-resources/apple-retention-messaging-api). The real-time API requires [Apple access](https://developer.apple.com/news/?id=fk9ps3gv).

1. In RevenueCat → Lifecycle → Retention, select the App Store app. Review existing endpoint assignments before connecting sandbox.
2. Set a default message for each product. Add a targeted message with **Is in free trial** enabled. Use the copy below for the trial group.
3. Use a sandbox or TestFlight subscription to test cancellation in Apple Settings and run the performance test. Local StoreKit configuration transactions do not qualify for this test.
4. After approval and testing, connect production, copy the drafts, verify localizations and publish for Apple review. Verify both a trial and a regular subscriber. Sandbox messages do not publish automatically.

Suggested trial copy

> **What changes after your trial?**
>
> When Plus ends, your golden firefly takes a break and gifts return to one prize. You keep your frog, tasks and collected rewards.

[Apple advises](https://support.apple.com/en-us/118428) cancelling at least 24 hours before a trial ends. Avoid promising continued trial access after cancellation.

## Other providers

- [Google Play](https://developer.android.com/google/play/billing/subscriptions) manages Android purchases, including trials. Google Play offers its own retention offers for eligible subscriptions. The app must keep an [easy online cancellation route](https://support.google.com/googleplay/android-developer/answer/12154973?hl=en).
- [RevenueCat Billing](https://www.revenuecat.com/docs/web/web-billing/customer-portal) provides a web customer portal. If the management URL is absent, use the link in the subscription email.

## Verification

Test each provider with a test account. Check a renewing trial, a paid renewal, a cancelled trial, a cancelled plan and a payment failure. Verify the link uses the purchase provider even when the device changes. Return to the app and verify the refreshed renewal status. Check a gift and a free preview separately.

`plus_cancel_viewed`, `plus_cancel_kept` and `plus_cancel_continued` describe UI actions. Only provider events such as `subscription_cancelled` confirm cancellation. Compare trial conversions and renewal events separately. A closed dialog is not evidence of retention.
