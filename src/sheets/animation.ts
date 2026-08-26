import type { WithSpringConfig } from "react-native-reanimated";

/**
 * Shared sheet motion. The library's own defaults are Reanimated's
 * `SnappySpringConfig`, whose duration equivalent is 550ms — long enough to
 * read as an animation rather than as the sheet simply being there.
 *
 * `dampingRatio: 1` is critically damped: it settles without any bounce, which
 * is what makes it feel like a system sheet rather than a spring toy.
 */
export const SHEET_OPEN_ANIMATION: WithSpringConfig = {
  duration: 220,
  dampingRatio: 1,
  overshootClamping: true,
};

/**
 * Passed to `withTiming` internally despite the spring type, and the same
 * duration drives the timeout that fires `onClose`. Closing reads as faster
 * than opening, so it is kept shorter on purpose.
 */
export const SHEET_CLOSE_ANIMATION: WithSpringConfig = {
  duration: 140,
};
