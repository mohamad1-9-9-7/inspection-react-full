// src/utils/motion.js
// ONE motion language for the whole app: the easing curves, durations and
// entrance variants every animated surface uses. Change a number here and
// every screen that imports it moves the same way.
//
// Rules behind these values:
//  - Entrances decelerate (EASE_OUT) and never overshoot: data screens must
//    read calmly, not bounce.
//  - Sizes stay small (8–12px travel): this is a QC tool, not a landing page.
//  - Animate opacity and transform only. Never animate colours or backgrounds
//    (see the iOS dark-surface fix): a colour transition can flash a surface white.
//  - index.js wraps the app in <MotionConfig reducedMotion="user">, so anyone
//    with "reduce motion" on gets the instant version automatically.

// Cubic-bezier curves, in the form Motion and CSS both accept.
export const EASE_OUT = [0.22, 1, 0.36, 1];     // soft deceleration: entrances
export const EASE_IN_OUT = [0.65, 0, 0.35, 1];  // symmetric: position moves

// Durations in seconds.
export const DUR = { fast: 0.18, base: 0.32, slow: 0.5 };

// Spring for things that slide between positions (active tab, active chip).
// Fast settle, no overshoot beyond a hair.
export const SPRING_SNAPPY = { type: "spring", stiffness: 420, damping: 36, mass: 0.9 };

// Entrance variants. Use with initial="hidden" animate="show" on a parent;
// the children that declare the same variant names pick up the stagger.
export const fadeUp = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: DUR.base, ease: EASE_OUT } },
};

export const fadeIn = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: DUR.base, ease: EASE_OUT } },
};

// Parent variant that staggers its children's entrance.
// step: seconds between each child. Keep it under ~0.08 so a 12-card grid
// finishes inside a second.
export const stagger = (step = 0.05) => ({
  hidden: {},
  show: { transition: { staggerChildren: step, delayChildren: 0.04 } },
});
