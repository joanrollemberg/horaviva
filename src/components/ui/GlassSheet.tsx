import { useEffect, useId, type ReactNode } from 'react';
import {
  AnimatePresence,
  motion,
  useDragControls,
  type PanInfo,
} from 'framer-motion';
import { X } from 'lucide-react';
import {
  sheetBackdropVariants,
  sheetPanelVariants,
  springSheet,
} from '../../lib/motion';
import { GlassButton } from './GlassButton';

export interface GlassSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  closeLabel?: string;
  children: ReactNode;
}

export function GlassSheet({
  open,
  onClose,
  title,
  subtitle,
  closeLabel = 'Fechar',
  children,
}: GlassSheetProps) {
  const dragControls = useDragControls();
  const titleId = useId();

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  const handleDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.y > 85 || info.velocity.y > 420) {
      onClose();
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
        >
          {/* Blurred backdrop dim */}
          <motion.div
            key="sheet-backdrop"
            variants={sheetBackdropVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            onClick={onClose}
            className="fixed inset-0 bg-[#04030A]/68 backdrop-blur-md"
          />

          {/* iOS Glass Sheet Panel */}
          <motion.div
            key="sheet-panel"
            variants={sheetPanelVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            drag="y"
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.04, bottom: 0.45 }}
            onDragEnd={handleDragEnd}
            transition={springSheet}
            className="glass-sheet relative z-10 flex max-h-[88dvh] w-full max-w-[430px] flex-col overflow-hidden rounded-t-[32px] border-b-0"
          >
            {/* Subtle top ambient orange-violet specular edge */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-10 top-0 h-px"
              style={{
                background:
                  'linear-gradient(90deg, transparent 0%, rgba(249, 115, 22, 0.55) 28%, rgba(255, 255, 255, 0.65) 50%, rgba(139, 92, 246, 0.55) 72%, transparent 100%)',
              }}
            />

            {/* Grab handle + Sheet header (drag target for smooth downward dismiss) */}
            <div
              onPointerDown={(event) => dragControls.start(event)}
              className="touch-none select-none px-5 pt-3 pb-4"
            >
              <div className="mx-auto mb-3.5 h-1.5 w-11 rounded-full bg-white/25" />
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2
                    id={titleId}
                    className="text-lg font-semibold tracking-[-0.02em] text-white"
                  >
                    {title}
                  </h2>
                  {subtitle && (
                    <p className="mt-0.5 text-xs text-white/55">{subtitle}</p>
                  )}
                </div>

                <GlassButton
                  variant="subtle"
                  size="icon"
                  onClick={onClose}
                  aria-label={closeLabel}
                  className="h-9 w-9 shrink-0"
                >
                  <X className="h-4 w-4" />
                </GlassButton>
              </div>
            </div>

            {/* Scrollable body */}
            <div className="overflow-y-auto px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
              {children}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
