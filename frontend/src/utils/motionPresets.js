export const EASE_OUT_EXPO = [0.22, 1, 0.36, 1];

export const TIMING = {
  micro: 0.14,
  hover: 0.18,
  dropdown: 0.2,
  page: 0.25,
  modal: 0.28,
  stagger: 0.045,
};

export const SPRING_SNAPPY = {
  type: 'spring',
  stiffness: 440,
  damping: 32,
  mass: 0.8,
};

export const SPRING_GENTLE = {
  type: 'spring',
  stiffness: 320,
  damping: 28,
  mass: 0.9,
};

export const pageVariants = {
  initial: { opacity: 0, y: 8 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: TIMING.page, ease: EASE_OUT_EXPO },
  },
};

export const dropdownVariants = {
  initial: { opacity: 0, y: -6, scale: 0.97 },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: TIMING.dropdown, ease: EASE_OUT_EXPO },
  },
  exit: {
    opacity: 0,
    y: -4,
    scale: 0.97,
    transition: { duration: 0.14, ease: 'easeIn' },
  },
};

export const popoverUpVariants = {
  initial: { opacity: 0, y: 6, scale: 0.96 },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: TIMING.dropdown, ease: EASE_OUT_EXPO },
  },
  exit: {
    opacity: 0,
    y: 4,
    scale: 0.96,
    transition: { duration: 0.14, ease: 'easeIn' },
  },
};

export const modalOverlayVariants = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: 0.2 } },
  exit: { opacity: 0, transition: { duration: 0.16 } },
};

export const modalContentVariants = {
  initial: { opacity: 0, scale: 0.95, y: 10 },
  animate: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { duration: TIMING.modal, ease: EASE_OUT_EXPO },
  },
  exit: {
    opacity: 0,
    scale: 0.96,
    y: 6,
    transition: { duration: 0.16, ease: 'easeIn' },
  },
};

export const messageEnterVariants = {
  initial: { opacity: 0, y: 8, scale: 0.98 },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.18, ease: EASE_OUT_EXPO },
  },
};

