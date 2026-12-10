import { motion, useReducedMotion, type HTMLMotionProps } from 'framer-motion';
import type { ReactNode } from 'react';
import { springSnappy, tactileTap } from '../../lib/motion';

type GlassButtonVariant = 'glass' | 'elevated' | 'accent' | 'subtle';
type GlassButtonSize = 'icon' | 'sm' | 'md' | 'lg' | 'dock';

export interface GlassButtonProps extends HTMLMotionProps<'button'> {
  variant?: GlassButtonVariant;
  size?: GlassButtonSize;
  breathingAura?: boolean;
  children: ReactNode;
}

const variantStyles: Record<GlassButtonVariant, string> = {
  glass:
    'glass-surface text-white/90 hover:bg-white/[0.10] hover:border-white/[0.22] hover:text-white',
  elevated:
    'glass-elevated text-white hover:bg-white/[0.13] hover:border-white/[0.26]',
  accent: 'glass-accent-cta text-white font-semibold',
  subtle:
    'bg-white/[0.04] border border-white/[0.10] text-white/80 hover:bg-white/[0.09] hover:border-white/[0.18] hover:text-white',
};

const sizeStyles: Record<GlassButtonSize, string> = {
  icon: 'h-10 w-10 rounded-full p-0',
  sm: 'h-9 rounded-full px-3.5 text-xs font-medium',
  md: 'h-11 rounded-2xl px-4 text-sm font-medium',
  lg: 'h-13 rounded-2xl px-6 text-[15px] font-semibold',
  dock: 'rounded-[20px] px-2.5 py-2.5 text-[11px] font-medium',
};

export function GlassButton({
  variant = 'glass',
  size = 'md',
  breathingAura = false,
  className = '',
  children,
  type = 'button',
  ...props
}: GlassButtonProps) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.button
      type={type}
      whileTap={tactileTap}
      whileHover={{ scale: 1.018 }}
      transition={springSnappy}
      className={`relative inline-flex items-center justify-center gap-2 select-none transition-[background-color,border-color,color,box-shadow,filter] duration-200 disabled:pointer-events-none disabled:opacity-45 ${variantStyles[variant]} ${sizeStyles[size]} ${className}`.trim()}
      {...props}
    >
      {breathingAura && variant === 'accent' && !prefersReducedMotion && (
        <motion.span
          aria-hidden="true"
          className="pointer-events-none absolute -inset-1 -z-10 rounded-[inherit]"
          style={{
            background:
              'linear-gradient(135deg, rgba(249, 115, 22, 0.52) 0%, rgba(236, 72, 153, 0.44) 52%, rgba(139, 92, 246, 0.52) 100%)',
            filter: 'blur(14px)',
          }}
          animate={{
            opacity: [0.34, 0.68, 0.34],
            scale: [0.97, 1.04, 0.97],
          }}
          transition={{
            duration: 3.4,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
        />
      )}
      {children}
    </motion.button>
  );
}
