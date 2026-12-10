import { AnimatePresence, motion } from 'framer-motion';
import { Sparkles } from 'lucide-react';
import { springSnappy, toastVariants } from '../../lib/motion';
import type { ToastMessage } from '../../types/app';

export interface GlassToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function GlassToast({ toast, onDismiss }: GlassToastProps) {
  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="safe-top pointer-events-none fixed inset-x-0 top-0 z-[60] flex justify-center px-4"
    >
      <AnimatePresence mode="wait">
        {toast && (
          <motion.button
            key={toast.id}
            type="button"
            variants={toastVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            whileTap={{ scale: 0.97 }}
            transition={springSnappy}
            onClick={onDismiss}
            className="glass-elevated pointer-events-auto mt-1 flex max-w-[390px] items-center gap-3 rounded-full py-2.5 pr-4 pl-3 text-left"
          >
            <span
              aria-hidden="true"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
              style={{
                background:
                  toast.tone === 'accent'
                    ? 'linear-gradient(135deg, #F97316 0%, #EC4899 52%, #8B5CF6 100%)'
                    : 'linear-gradient(135deg, rgba(249, 115, 22, 0.28) 0%, rgba(139, 92, 246, 0.34) 100%)',
                border: '1px solid rgba(255, 255, 255, 0.22)',
              }}
            >
              <Sparkles className="h-3.5 w-3.5 text-white" />
            </span>

            <span className="min-w-0">
              <span className="block truncate text-[13px] font-semibold tracking-[-0.01em] text-white">
                {toast.title}
              </span>
              {toast.subtitle && (
                <span className="block truncate text-[11px] text-white/60">
                  {toast.subtitle}
                </span>
              )}
            </span>
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
