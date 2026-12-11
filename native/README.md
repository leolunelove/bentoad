# bentoad native projects

Shared full game, bundled for iOS/iPadOS and Android using Capacitor 9.1.1. General audience, primarily 13+. Generated native projects, JavaScript build and plugin synchronization are verified. No native binary has been compiled, signed, installed or store-submitted.

## Build

Install Node 24+, npm and Python 3 with Pillow. Install the platform toolchains documented by the current Capacitor release. On this machine Node is bundled with the desktop app, while npm was bootstrapped temporarily under `/private/tmp` for dependency installation. Xcode and a working Java/Android SDK are still needed.

```sh
cd native
npm ci
npm run build
npx cap sync
npm run open:ios
npm run open:android
```

`npm run build` rebuilds the shared game, bundles `services.js`, and applies app IDs, approved mascot assets, privacy reason and release versions. `www/` and the copied native public folders are generated; they are not source files. `configure.py` also sets Android `singleTop` launch mode for purchase flows. Run it after creating a platform or changing IDs.

The iOS project uses Swift Package Manager. Enable the In-App Purchase capability and choose a signing team in Xcode before store testing. Android's Gradle wrapper resolves build dependencies when a compatible JDK/SDK is present. Signing keys and local SDK paths are never committed.

## Ads

`services.config.json` currently uses Google's sample app and rewarded unit IDs, with `testing: true`. Only optional rewarded video is connected. No production traffic is enabled. UMP info is refreshed on native launch; a required consent form is handled before an ad request. Requests use `npa: true`. Privacy options are exposed in settings. Do not enable personalized tracking without separately implementing and testing the platform permissions and disclosures.

`ads.js` waits for the SDK reward callback and dismissal separately. The shared reward session grants one assist, persists it before use and ignores duplicate/late callbacks. The rewarded session remains busy while the ad is visible. Skips/failures never prevent free Hint or further play. Tests inject an SDK to verify lifecycle logic; they do not prove that a real ad plays on a device.

## Purchases

RevenueCat's Capacitor SDK is installed. Configure a one-time non-consumable product in App Store Connect and Play Console, connect RevenueCat, create the `ad_free` entitlement and fill the **public** SDK keys in `services.config.json`. Production credentials and secret server keys do not belong in this file. Purchase UI remains hidden until enabled and a real localized product is returned. Price is read from the store, never hard-coded. Native SDK customer info controls entitlement; a progress backup cannot grant a purchase. Ad-free includes unlimited piece assists. Restore Purchase is provided when the store integration is enabled.

## Saves and backups

Campaign storage retains `squared-save-v1`; extra assists use `bentoad-extras-v1`. Native game origins are independent of the website. Export a progress backup on the web and import it in the native app to move earned squares manually. Native export uses Filesystem Cache plus the platform Share sheet. Device import/export, reinstall restoration, lifecycle behavior and low-storage handling still need physical-device verification. Cloud synchronization is not implemented.
