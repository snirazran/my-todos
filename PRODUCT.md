# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Adults who want light, playful accountability rather than a strict productivity tool. They add and finish everyday tasks and habits on their phone (native iOS/Android shell around the web app) or on desktop web.

## Product Purpose

Frogress is a gamified to-do app: finishing tasks feeds and grows a pet frog. Success is a user who keeps coming back daily because caring for the frog and keeping streaks makes task completion feel rewarding.

## Positioning

Your tasks are the frog's food. Progress is felt through a living character (Rive-animated frog with outfits) and a fly economy, not through charts.

## Operating Context

- Daily loop: add tasks on Today, finish them, the frog catches flies; streaks, daily quests, Leap (weekly pact) and seasons sit on top.
- Social: friends cheer each other, share habits as Goal Buddies, focus together, and fill a shared pond with flies that can be claimed.
- Monetisation: Plus subscription (RevenueCat) and rewarded ads; flies buy outfits and backgrounds in the Shop.

## Capabilities and Constraints

- Next.js app served from one Node process, wrapped by Capacitor for iOS and Android.
- Terminology: flies (currency), outfits (marketing copy; "Skin" is a slot name), Leap (weekly pact), pond (friends space), Plus.
- Economy numbers in copy come from live config, never hardcoded.

## Brand Commitments

- Name: Frogress. The frog character and its Rive art (`public/frog_idle.riv`) are the core identity.
- Friendly, game-forward, gain-framed copy; no frog emoji in notifications.

## Evidence on Hand

- Character and item art: `public/frog_idle.riv`, extracted item images in `public/items/`.
- Shop background scenes and Rive files in `public/`.
- No testimonials, ratings, or press to cite.

## Product Principles

1. The frog is the reward: every surface should make progress visible on the character.
2. One integrated system: shared surfaces and components across pages rather than one-off designs.
3. Minimal text, nothing bulky: show, don't explain.
4. Social features encourage, never shame.
