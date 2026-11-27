import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  EASE_OUT_EXPO,
  TIMING,
  modalContentVariants,
  modalOverlayVariants,
  pageVariants,
} from '../../utils/motionPresets';

/**
 * Smooth route content entrance without unmounting shared navigation shells.
 */
export function PageReveal({ children, className = '' }) {
  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Subtle staggered card entrance (caps stagger delay so long lists feel snappy).
 */
export function StaggerCard({ children, index = 0, className = '' }) {
  const delay = Math.min(index, 8) * TIMING.stagger;
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, delay, ease: EASE_OUT_EXPO }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Smooth animated counter for likes, comments, followers, and unread badges.
 */
export function AnimatedCounter({ value, className = '' }) {
  return (
    <span className={`inline-flex overflow-hidden align-middle ${className}`}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={String(value)}
          initial={{ y: 6, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -6, opacity: 0 }}
          transition={{ duration: 0.16, ease: EASE_OUT_EXPO }}
          className="inline-block"
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/**
 * Reusable accessible modal backdrop + spring dialog transition.
 */
export function MotionModal({ isOpen, onClose, children, maxWidth = 'max-w-lg' }) {
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          variants={modalOverlayVariants}
          initial="initial"
          animate="animate"
          exit="exit"
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
        >
          <motion.div
            variants={modalContentVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            onClick={(e) => e.stopPropagation()}
            className={`w-full ${maxWidth}`}
          >
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/**
 * GPU-accelerated shimmer skeleton block for loading states.
 */
export function SkeletonShimmer({ className = '' }) {
  return <div className={`skeleton-shimmer rounded-xl ${className}`} />;
}

