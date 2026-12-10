import { motion, useReducedMotion } from 'framer-motion';

/**
 * Ambient Apple Dark Liquid Glass backdrop featuring three slowly drifting
 * radial aurora orbs (violet, sunset orange, and a soft coral-magenta bridge)
 * plus a subtle tactile grain overlay.
 */
export function AuroraBackground() {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#07060D]"
    >
      {/* Subtle deep radial base depth */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(124, 58, 237, 0.12) 0%, transparent 65%), radial-gradient(ellipse 75% 55% at 50% 100%, rgba(249, 115, 22, 0.08) 0%, transparent 65%)',
        }}
      />

      {/* Orb 1: Deep Violet / Amethyst (#7C3AED) */}
      <motion.div
        className="absolute -top-32 -left-28 h-[460px] w-[460px] rounded-full will-change-transform sm:h-[560px] sm:w-[560px]"
        style={{
          background:
            'radial-gradient(circle at center, rgba(124, 58, 237, 0.36) 0%, rgba(124, 58, 237, 0.14) 38%, rgba(124, 58, 237, 0) 72%)',
          filter: 'blur(34px)',
        }}
        initial={{ x: 0, y: 0, scale: 1 }}
        animate={
          prefersReducedMotion
            ? undefined
            : {
                x: [0, 44, -18, 28, 0],
                y: [0, 36, 72, 18, 0],
                scale: [1, 1.1, 0.96, 1.06, 1],
              }
        }
        transition={{
          duration: 24,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
      />

      {/* Orb 2: Warm Sunset Orange (#F97316) */}
      <motion.div
        className="absolute -right-28 -bottom-28 h-[440px] w-[440px] rounded-full will-change-transform sm:h-[540px] sm:w-[540px]"
        style={{
          background:
            'radial-gradient(circle at center, rgba(249, 115, 22, 0.32) 0%, rgba(249, 115, 22, 0.12) 40%, rgba(249, 115, 22, 0) 72%)',
          filter: 'blur(36px)',
        }}
        initial={{ x: 0, y: 0, scale: 1 }}
        animate={
          prefersReducedMotion
            ? undefined
            : {
                x: [0, -48, 16, -26, 0],
                y: [0, -44, -14, -62, 0],
                scale: [1, 1.08, 0.94, 1.12, 1],
              }
        }
        transition={{
          duration: 21,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
      />

      {/* Orb 3: Soft Coral-Magenta Bridge (#EC4899 at low 10-14% opacity) */}
      <motion.div
        className="absolute top-[28%] left-1/2 h-[380px] w-[380px] -translate-x-1/2 rounded-full will-change-transform sm:h-[460px] sm:w-[460px]"
        style={{
          background:
            'radial-gradient(circle at center, rgba(236, 72, 153, 0.13) 0%, rgba(236, 72, 153, 0.05) 44%, rgba(236, 72, 153, 0) 72%)',
          filter: 'blur(42px)',
        }}
        initial={{ x: 0, y: 0, scale: 1 }}
        animate={
          prefersReducedMotion
            ? undefined
            : {
                x: [0, -34, 38, -14, 0],
                y: [0, -28, 34, 12, 0],
                scale: [1, 1.12, 0.92, 1.05, 1],
              }
        }
        transition={{
          duration: 27,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
      />

      {/* Tactile ultra-subtle noise/grain texture (2.5% opacity) */}
      <div className="aurora-grain absolute inset-0 opacity-[0.026] mix-blend-overlay" />

      {/* Soft perimeter vignette to anchor depth */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 42%, transparent 45%, rgba(5, 4, 10, 0.56) 100%)',
        }}
      />
    </div>
  );
}
