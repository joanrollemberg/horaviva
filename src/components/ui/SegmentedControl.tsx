import { motion } from 'framer-motion';
import { springSnappy, tactileTap } from '../../lib/motion';
import type { SegmentedOption } from '../../types/app';

export interface SegmentedControlProps<T extends string> {
  options: ReadonlyArray<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  layoutId: string;
  ariaLabel: string;
  size?: 'md' | 'sm';
  className?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  layoutId,
  ariaLabel,
  size = 'md',
  className = '',
}: SegmentedControlProps<T>) {
  const heightClass = size === 'md' ? 'h-11 text-sm' : 'h-10 text-[13px]';
  const horizontalPaddingClass = options.length >= 4 ? 'px-1.5' : 'px-3';

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`glass-recessed relative grid rounded-2xl p-1 ${className}`.trim()}
      style={{
        gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))`,
      }}
    >
      {options.map((option) => {
        const isActive = option.value === value;

        return (
          <motion.button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(option.value)}
            whileTap={tactileTap}
            transition={springSnappy}
            className={`relative z-10 flex items-center justify-center gap-1.5 rounded-[13px] ${horizontalPaddingClass} font-medium tracking-[-0.01em] select-none transition-colors duration-200 ${heightClass} ${
              isActive ? 'text-white' : 'text-white/60 hover:text-white/85'
            }`}
          >
            {isActive && (
              <motion.span
                layoutId={layoutId}
                transition={springSnappy}
                aria-hidden="true"
                className="glass-pill-active pointer-events-none absolute inset-0 -z-10 rounded-[13px]"
              >
                <span
                  className="pointer-events-none absolute inset-x-3 top-0 h-px opacity-75"
                  style={{
                    background:
                      'linear-gradient(90deg, transparent 0%, rgba(249, 115, 22, 0.55) 35%, rgba(255, 255, 255, 0.7) 50%, rgba(139, 92, 246, 0.55) 65%, transparent 100%)',
                  }}
                />
              </motion.span>
            )}
            <span className="truncate">{option.label}</span>
            {option.badge && (
              <span
                className={`tabular-nums rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none ${
                  isActive
                    ? 'bg-white/15 text-white/90'
                    : 'bg-white/[0.06] text-white/45'
                }`}
              >
                {option.badge}
              </span>
            )}
          </motion.button>
        );
      })}
    </div>
  );
}
