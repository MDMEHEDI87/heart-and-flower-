/**
 * Floral Heart — single-place configuration for the second page transition.
 */
export const APP_CONFIG = {
  // Destination link opened seamlessly from inside the heart:
  nextPageUrl: 'https://mdmehedi87.github.io/nur/',

  // Minimal label for the button revealed inside the heart at the end of the sequence:
  buttonLabel: 'Open Next',

  // Duration of the one-shot cinematic intro (seconds) before resting inside the heart:
  introSeconds: 8.5,

  // Normalized time (0..1) when the button starts fading in softly:
  buttonRevealAt: 0.86,

  // Seamless zoom/fade transition duration before revealing the next page (ms):
  transitionMs: 920,
};
