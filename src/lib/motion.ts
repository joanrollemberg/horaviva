import type { Transition, Variants } from 'framer-motion';

/**
 * Tactile spring for buttons, pills, toggles, and segmented controls.
 */
export const springSnappy: Transition = {
  type: 'spring',
  stiffness: 420,
  damping: 30,
  mass: 0.8,
};

/**
 * Fluid spring for cards, stage swaps, and elevated glass panels.
 */
export const springSmooth: Transition = {
  type: 'spring',
  stiffness: 260,
  damping: 28,
  mass: 0.9,
};

/**
 * iOS-style bottom sheet slide-up and drag-to-dismiss spring.
 */
export const springSheet: Transition = {
  type: 'spring',
  stiffness: 320,
  damping: 34,
  mass: 0.95,
};

/**
 * Shared tap feedback applied across interactive glass controls.
 */
export const tactileTap = {
  scale: 0.96,
};

/**
 * Signature stage reveal: subtle vertical travel + opacity + blur clearing.
 */
export const fadeBlurVariants: Variants = {
  initial: {
    opacity: 0,
    y: 12,
    scale: 0.985,
    filter: 'blur(8px)',
  },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    filter: 'blur(0px)',
    transition: springSmooth,
  },
  exit: {
    opacity: 0,
    y: -8,
    scale: 0.985,
    filter: 'blur(6px)',
    transition: {
      duration: 0.18,
      ease: [0.32, 0.72, 0, 1],
    },
  },
};

/**
 * Smooth swap for compact animated icons (e.g., sound on/off).
 */
export const iconSwapVariants: Variants = {
  initial: {
    opacity: 0,
    scale: 0.65,
    rotate: -16,
    filter: 'blur(4px)',
  },
  animate: {
    opacity: 1,
    scale: 1,
    rotate: 0,
    filter: 'blur(0px)',
    transition: springSnappy,
  },
  exit: {
    opacity: 0,
    scale: 0.65,
    rotate: 16,
    filter: 'blur(4px)',
    transition: { duration: 0.14 },
  },
};

/**
 * Dynamic floating toast reveal.
 */
export const toastVariants: Variants = {
  initial: {
    opacity: 0,
    y: -18,
    scale: 0.92,
    filter: 'blur(8px)',
  },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    filter: 'blur(0px)',
    transition: springSnappy,
  },
  exit: {
    opacity: 0,
    y: -14,
    scale: 0.94,
    filter: 'blur(6px)',
    transition: { duration: 0.18, ease: [0.32, 0.72, 0, 1] },
  },
};

/**
 * Dimmed backdrop for the iOS Glass Bottom Sheet.
 */
export const sheetBackdropVariants: Variants = {
  initial: { opacity: 0 },
  animate: {
    opacity: 1,
    transition: { duration: 0.24, ease: 'easeOut' },
  },
  exit: {
    opacity: 0,
    transition: { duration: 0.2, ease: 'easeIn' },
  },
};

/**
 * Slide-up sheet panel animation.
 */
export const sheetPanelVariants: Variants = {
  initial: {
    y: '104%',
    opacity: 0.85,
  },
  animate: {
    y: 0,
    opacity: 1,
    transition: springSheet,
  },
  exit: {
    y: '104%',
    opacity: 0.8,
    transition: {
      type: 'spring',
      stiffness: 360,
      damping: 38,
      mass: 0.9,
    },
  },
};
