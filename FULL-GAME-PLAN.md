# bentoad: full-game development and launch

Status: playable web alpha, 11 December 2026. Audience: general audience, primarily 13+. Business model: free campaign, optional rewarded assists and one non-consumable ad-free purchase. Native projects exist but have not been compiled or played on hardware.

## Product decisions implemented

- One shared, responsive game for desktop browsers, phones and tablets, packaged for iOS/iPadOS and Android using Capacitor. Preserve the approved blue/chalk Soft toad identity and fixed-orientation rules.
- Website entry page, 12-square demo and free 300-square campaign. Demo progress merges forward on the same origin. Demo and full campaign use separate saves so the demo cannot erase later achievements.
- Five phases of 60 squares: Learn 1–60, Connect 61–120, Compare 121–180, Plan 181–240 and Master 241–300. Three 20-square chapters per phase. Board sizes grow from 3×3 to 8×8, with at most nine pieces.
- All original 100 layouts, IDs, titles and phases retained. Display numbers change, while stable IDs preserve earned marks, current boards and Undo histories. Newly inserted earlier puzzles remain available.
- The original outline Hint is unlimited and free. Piece assists auto-place one compatible piece. Start with three assists; finishing each phase earns three more once. Undoing an assisted move does not refund a used assist.
- Optional rewarded ad earns one assist, only after the SDK reward callback. Skips, no-fill, consent failure and ad presentation failure grant nothing. Repeated taps and duplicate reward callbacks cannot multiply a reward. Gameplay never requires watching an ad.
- One-time ad-free purchase includes unlimited assists, so it has value even without forced ads. No subscriptions, paid lives, timers, forced interstitials or banner advertisements.
- Native purchases use RevenueCat's StoreKit/Google Play Billing integration, localized store price and restored SDK entitlements. No entitlement is granted from a local purchase button or an editable progress backup. RevenueCat is a prepared dependency, not an account already created or connected.
- Web has no ad SDK or payment SDK. Web rewarded advertising needs a separate eligible provider and consent setup; AdMob native units cannot be used as browser ads. Do not show a fake watch-ad button in the website.
- Installable web manifests and service-worker caches support offline play after first successful loading. Native game assets are bundled. Manual progress backups provide a cross-device route; automatic cloud sync is not implemented.

## Observed verification versus assumptions

All 300 puzzles pass fixed-orientation exact-cover solver and actual hint-worker checks. Piece geometry, no pinched boundaries, mobile tray capacity and uniqueness of new piece sets pass automated checks. All original 100 puzzles compare identically to their release fixture. 101 old-campaign save states migrate to the same stable current square with completed marks, placements and Undo history intact. Original 36-level saves and cross-origin save merging remain covered.

The order uses board size, piece count, concavity, placement ambiguity and five shuffled solver searches. Those are structural proxies. They do not establish human difficulty, time to solve, frustration, accessibility or retention. Some later puzzles take fewer solver nodes than earlier ones; the phases describe a curriculum, not a promise of monotonically increasing solve time.

Browser checks exercised pickup, drag, snap, completion, free Hint, piece assists, phase/chapter browsing, 100→300 save migration, Undo and reload. Sizes include 320×568, 390×844, 844×390 and 768×1024; final desktop checks are recorded separately in QA. Physical touch, device haptics, safe areas, native SDK ads, native purchases, background/relaunch and VoiceOver/TalkBack require hardware sessions. A browser viewport is not an iPhone or Android device test.

## Success priorities, ranked by player impact

1. **First-minute clarity and enjoyment.** Run observed sessions with new players on their own phones. Watch the first five squares without explaining controls. Record failed pickups, accidental drops, hint discovery and whether they choose another square. Fix repeated friction before buying installs.
2. **Human difficulty calibration.** Test representative squares at every board/piece transition and the final chapters. Capture solve/abandon rates, active solve time, restarts, hints and the point at which players stop enjoying the challenge. Reorder by stable ID so progress survives. Set targets from an actual baseline rather than inventing universal puzzle-game benchmarks.
3. **Reliable device experience.** Test small/large iPhones, iPad portrait and landscape, low/mid-range Android phones, Android tablets and desktop Safari/Chrome/Firefox. Include interrupted gestures, orientation changes during drag, offline restart, low storage, text scaling and accessibility. Zero lost earned progress is a release gate.
4. **A reason to come back.** Add a daily square and a small archive after the campaign loop is validated. Keep it untimed and avoid punitive streak resets or notification pressure. Measure returning players and completed sessions before adding more systems. This feature is planned, not present in 2.0.
5. **Fair monetization that does not damage trust.** Soft-launch optional rewarded assists and one localized non-consumable ad-free product. Compare ad request/load/reward rates, opt-in rate, purchase conversion, refunds and retention. Evaluate net revenue per acquired player against actual acquisition cost before paid promotion. Do not make the free Hint worse to raise ad views.
6. **Discoverability.** Use the 12-puzzle web demo as the playable pitch. Produce short real gameplay clips showing an imperfect arrangement becoming a square. Prepare readable store screenshots and a clear first-line promise. Test which message brings players who return, not just cheap clicks.
7. **Support and continuity.** Add a support contact, final privacy policy, release notes and a reliable feedback path. Manual backups work without an account; test account/cloud sync only if cross-device demand justifies its cost and added consent/security burden.

## Minimal measurement plan (not currently collecting data)

Start with a narrow, consent-aware event set: tutorial completion, puzzle started/completed/abandoned, hint requested, assist used, phase completed, ad offered/started/earned/failed, purchase started/completed/restored and a coarse crash/error event. Use stable puzzle IDs and build version. Measure session-level aggregates; do not collect names, board move histories, advertising identifiers or other personal data simply because an SDK allows it. Choose retention windows and review thresholds from the first beta cohort. No external analytics or account system has been enabled in the web game.

## Before real advertising or store distribution

1. Developer account access for Apple Developer/App Store Connect and Google Play Console, plus signing/provisioning credentials handled through their secure setup. No accounts were created or agreements accepted here.
2. Install the full Xcode and Android Studio/JDK/SDK toolchains, then compile and test both native apps. This Mac currently has command-line tools only and no working Java runtime. Generated projects and a bundled JavaScript build are not signed store binaries.
3. Configure the non-consumable `fun.leolune.bentoad.adfree` in both stores, associate it with the RevenueCat `ad_free` entitlement, set the price in the stores, and add public SDK keys in `native/services.config.json`. Purchases are disabled until configured. Test purchase, cancellation, pending payment, offline entitlement, refund/revocation and reinstall restoration in the sandboxes.
4. Configure an AdMob account, real app IDs and rewarded unit IDs. Current native configuration uses Google's dedicated sample IDs and `testing: true`. Create UMP privacy messages, test consent choices and review SDK data disclosures. Keep live advertising disabled until that passes. Non-personalized requests do not remove all privacy obligations. Review age ratings and audience declarations for the confirmed 13+ general audience; do not describe this as a Kids Category app.
5. Finish actual privacy disclosures for the shipped SDKs, support contact, store privacy/Data safety forms, ad labels and applicable purchase information. The Filesystem required-reason manifest entry is included; it is not a complete audit of every SDK's collection.
6. Finish DNS/TLS for bentoad.leolune.fun. The configured new Pages repository exists, but the hostname still did not resolve when checked on 11 December. Keep the old live game available until the new host is verified. Do not replace its index with the redirect before that.
7. Ship TestFlight and Play internal/closed beta, address observed failures, then release gradually. Physical device verification, store reviews, advertising approval and market success have not been achieved by the automated tests.

## Primary technical references checked for this build

- [Capacitor platform and configuration documentation](https://capacitorjs.com/docs/config)
- [Google rewarded ads, Android](https://developers.google.com/admob/android/rewarded) and [iOS](https://developers.google.com/admob/ios/rewarded)
- [Google UMP privacy setup](https://developers.google.com/admob/ios/privacy)
- [Capacitor community AdMob plugin](https://github.com/capacitor-community/admob)
- [RevenueCat Capacitor setup](https://www.revenuecat.com/docs/getting-started/installation/capacitor)
- [Apple App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/)
- [Google Play payments policy](https://support.google.com/googleplay/android-developer/answer/9858738)
- [Filesystem privacy manifest requirements](https://capacitorjs.com/docs/apis/filesystem)
