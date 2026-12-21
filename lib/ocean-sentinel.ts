// Store pages for the Ocean Sentinel app. A button is shown only when its
// link is filled in. Until the Google Play link is set, Android visitors get
// the direct download instead.
export const APP_STORE_URL = '';
export const GOOGLE_PLAY_URL = '';
export const ANDROID_APK_URL = 'https://expo.dev/artifacts/eas/GUyTXqz5DlTpp3RFXmtgVd5LIKE7Em1NB7NEsuavI2o.apk';
/**
 * Premium is sold on the website only and unlocks the app on the same account.
 * Prices from 2026-12-17; people who subscribed earlier keep the price they pay.
 */
export const PREMIUM_MONTH_LABEL = 'AED 14.99';
export const PREMIUM_YEAR_LABEL = 'AED 99';
export const PREMIUM_YEAR_PER_MONTH_LABEL = 'AED 8.25';
export const PREMIUM_PRICE = 'AED 14.99 a month';
export const PREMIUM_YEARLY_PRICE = 'AED 99 a year';
/** Amounts in fils for Stripe. */
export const PREMIUM_MONTHLY_FILS = 1499;
export const PREMIUM_YEARLY_FILS = 9900;
/** Shown on /downloads. Update with each new Android build. */
export const ANDROID_VERSION = '1.0.8';
export const ANDROID_SIZE = '94 MB';
/** Phrase keys (locales/<lang>.json) for the "What's new" list on /downloads. */
export const ANDROID_WHATS_NEW = [1, 2, 3, 4, 5, 6, 7].map(n => `downloads.new_${n}`);
