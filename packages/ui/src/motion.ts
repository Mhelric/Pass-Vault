import type { Transition } from 'motion/react';

/**
 * Calibrated harmonic spring physics for tactile hardware feel.
 * Crisp settling without sloppy rubbery bouncing.
 */
export const SPRING_SNAPPY: Transition = {
  type: 'spring',
  stiffness: 520,
  damping: 36,
  mass: 0.75,
};

export const SPRING_DETENT: Transition = {
  type: 'spring',
  stiffness: 620,
  damping: 38,
  mass: 0.65,
};

export const SPRING_INDICATOR: Transition = {
  type: 'spring',
  stiffness: 480,
  damping: 36,
  mass: 0.85,
};

export const SPRING_GENTLE: Transition = {
  type: 'spring',
  stiffness: 340,
  damping: 30,
  mass: 0.9,
};

export const SPRING_SHEET: Transition = {
  type: 'spring',
  stiffness: 380,
  damping: 34,
  mass: 0.9,
};

export const SPRING_KEYPAD: Transition = {
  type: 'spring',
  stiffness: 680,
  damping: 34,
  mass: 0.6,
};

/** Fire a very light native haptic tick when supported on mobile devices. */
export function triggerHaptic(durationMs = 7): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(durationMs);
    }
  } catch {
    // Ignore unsupported vibration APIs
  }
}
