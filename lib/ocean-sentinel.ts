// Store pages for the Ocean Sentinel app. A button is shown only when its
// link is filled in. Until the Google Play link is set, Android visitors get
// the direct download instead.
export const APP_STORE_URL = '';
export const GOOGLE_PLAY_URL = '';
export const ANDROID_APK_URL = 'https://expo.dev/artifacts/eas/_zrQvILmdBwadgzHoin77Q5KhSAEC3wwukJE0Pln95M.apk';
/** Premium is sold on the website only and unlocks the app on the same account. */
export const PREMIUM_PRICE = 'AED 25 a month';
/** The yearly plan: 10 months' price for 12 months. Amount in fils for Stripe. */
export const PREMIUM_YEARLY_PRICE = 'AED 250 a year';
export const PREMIUM_YEARLY_FILS = 25000;
/** Shown on /downloads. Update with each new Android build. */
export const ANDROID_VERSION = '1.0.8';
export const ANDROID_SIZE = '92 MB';
export const ANDROID_WHATS_NEW = [
  'Automatic updates: after this version, fixes arrive by themselves the next time you open the app',
  'Tapping a spot no longer closes the app: Show on map and Directions open Google Maps',
  'Profile shows your name and your creator page link',
  'The water pollution check now says why if it cannot run, and Profile shows the app version',
  'Taking a photo no longer leaves a white screen',
  'All 106 UAE species, one Scan Fish button, and Forgot password on the sign-in screen',
  'New UAEAngler icon, and Continue with Google now signs you in',
  'Fish biting index: the best days and hours to fish at each spot',
  'Go fishing alerts the evening before a strong day at spots you follow',
  'AI fish identification with Ocean Sentinel Premium',
];
