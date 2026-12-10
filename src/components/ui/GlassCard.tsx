import { motion, type HTMLMotionProps } from 'framer-motion';
import type { ReactNode } from 'react';

type GlassCardVariant = 'surface' | 'elevated' | 'recessed';

export interface GlassCardProps extends HTMLMotionProps<'div'> {
  variant?: GlassCardVariant;
  children: ReactNode;
}

const variantClasses: Record<GlassCardVariant, string> = {
  surface: 'glass-surface',
  elevated: 'glass-elevated',
  recessed: 'glass-recessed',
};

export function GlassCard({
  variant = 'surface',
  className = '',
  children,
  ...props
}: GlassCardProps) {
  return (
    <motion.div
      className={`rounded-[28px] ${variantClasses[variant]} ${className}`.trim()}
      {...props}
    >
      {children}
    </motion.div>
  );
}
