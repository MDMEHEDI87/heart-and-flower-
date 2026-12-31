/**
 * Floral Heart — single-place configuration for the second page transition.
 */
export const APP_CONFIG = {
  // Destination link opened seamlessly from inside the heart:
  nextPageUrl: 'https://mdmehedi87.github.io/nur/',

  // Minimal label for the button revealed inside the heart at the end of the sequence:
  buttonLabel: 'Open Next',

  // Duration of the one-shot cinematic journey (seconds):
  //   0.0 - 3.2s  Full majestic floral heart clearly framed from afar
  //   3.2 - 5.8s  Slow hypnotic zoom closer toward the electric-blue crown
  //   5.8 - 6.9s  Extreme macro close-up of the swirling blue crown petals
  //   6.9 - 8.5s  Dive/jump straight inside the crimson-lined aortic throat
  //   8.5 - 11.5s Settle inside the dark heart; glowing button fades in softly
  introSeconds: 11.5,

  // Normalized time (0..1) when the button starts fading in softly inside the heart:
  buttonRevealAt: 0.88,

  // Seamless zoom/fade transition duration before revealing the next page (ms):
  transitionMs: 920,
};
