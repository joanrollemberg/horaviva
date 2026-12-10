import { motion } from 'framer-motion';
import type { ReactNode } from 'react';
import { springSnappy, tactileTap } from '../../lib/motion';

export interface GlassPillProps {
  children: ReactNode;
  onClick?: () => void;
  className?: string;
  ariaLabel?: string;
  tone?: 'default' | 'accent' | 'subtle';
}

const toneClasses = {
  default: 'glass-surface text-white/85 hover:bg-white/[0.095] hover:border-white/[0.22] hover:text-white',
  accent:
    'bg-gradient-to-r from-[#F97316]/20 via-[#EC4899]/18 to-[#8B5CF6]/22 border border-white/[0.18] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]',
  subtle: 'glass-recessed text-white/70',
};

export function GlassPill({
  children,
  onClick,
  className = '',
  ariaLabel,
  tone = 'default',
}: GlassPillProps) {
  const baseClass = `inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium tracking-[-0.01em] transition-[background-color,border-color,color,box-shadow] duration-200 ${toneClasses[tone]} ${className}`.trim();

  if (onClick) {
    return (
      <motion.button
        type="button"
        onClick={onClick}
        aria-label={ariaLabel}
        whileTap={tactileTap}
        whileHover={{ scale: 1.015 }}
        transition={springSnappy}
        className={`${baseClass} select-none`}
      >
        {children}
      </motion.button>
    );
  }

  return <span className={baseClass}>{children}</span>;
}
