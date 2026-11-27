'use client';

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

export type FaceIDAssistantState = 'scanning' | 'speaking' | 'safe' | 'danger';

export interface FaceIDAssistantProps {
  /** 4 trạng thái cảm xúc phụ trợ của trợ lý */
  state: FaceIDAssistantState;
  /** Tông màu khi phát giọng đọc: xanh ngọc (mặc định) hoặc cam ấm khi đọc cảnh báo */
  tone?: 'safe' | 'danger';
  /** Kích thước hiển thị gọn nhẹ, không chiếm màn hình chính */
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_PX: Record<NonNullable<FaceIDAssistantProps['size']>, number> = {
  sm: 44,
  md: 54,
  lg: 68,
};

/**
 * Lớp phản hồi cảm xúc phụ trợ kiểu FaceID (SVG + Framer Motion — 60fps):
 * - `scanning`: Khung 4 góc FaceID nhịp thở nhẹ, mắt liếc trái–phải khi chờ AI quét link.
 * - `speaking`: Chuyển động miệng mềm mại kèm vòng sóng âm nhẹ khi ElevenLabs đang đọc.
 * - `safe`: Biến hình (morph) thành dấu tích xanh tròn khi link an toàn.
 * - `danger`: Chuyển màu cam/đỏ ấm, lắc nhẹ nghiêm túc khi chặn link lừa đảo.
 */
export function FaceIDAssistant({
  state,
  tone,
  size = 'md',
  className = '',
}: FaceIDAssistantProps) {
  const prefersReducedMotion = useReducedMotion();
  const dimension = SIZE_PX[size];

  const effectiveTone: 'safe' | 'danger' =
    state === 'danger' ? 'danger' : tone ?? 'safe';

  const isDangerTone = effectiveTone === 'danger';
  const primaryColor = isDangerTone ? '#9A3412' : '#005A54';
  const accentColor = isDangerTone ? '#C2410C' : '#0D9F7E';
  const softFill = isDangerTone ? '#FFF3E8' : '#E6F5F0';

  return (
    <span
      aria-hidden="true"
      style={{ width: dimension, height: dimension }}
      className={`relative inline-flex shrink-0 select-none items-center justify-center ${className}`}
    >
      <AnimatePresence mode="wait" initial={false}>
        {state === 'scanning' ? (
          <motion.svg
            key="scanning"
            viewBox="0 0 64 64"
            width={dimension}
            height={dimension}
            initial={{ opacity: 0, scale: 0.88 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-visible"
          >
            {/* Đệm nền tròn dịu */}
            <rect x="6" y="6" width="52" height="52" rx="18" fill="#E6F5F0" />

            {/* Tia quét mỏng lướt êm bên trong */}
            {!prefersReducedMotion ? (
              <motion.line
                x1="17"
                x2="47"
                y1="32"
                y2="32"
                stroke="#0D9F7E"
                strokeWidth="2"
                strokeLinecap="round"
                strokeOpacity="0.32"
                animate={{ y: [-10, 10, -10] }}
                transition={{
                  duration: 2.1,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }}
              />
            ) : null}

            {/* Khung 4 góc kiểu FaceID nhịp thở nhẹ */}
            <motion.g
              style={{ transformOrigin: '32px 32px' }}
              animate={
                prefersReducedMotion
                  ? { opacity: 1 }
                  : { scale: [1, 1.055, 1], opacity: [0.82, 1, 0.82] }
              }
              transition={{
                duration: 1.9,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
              fill="none"
              stroke="#005A54"
              strokeWidth="3"
              strokeLinecap="round"
            >
              <path d="M 14 23 V 18 A 4 4 0 0 1 18 14 H 23" />
              <path d="M 41 14 H 46 A 4 4 0 0 1 50 18 V 23" />
              <path d="M 50 41 V 46 A 4 4 0 0 1 46 50 H 41" />
              <path d="M 23 50 H 18 A 4 4 0 0 1 14 46 V 41" />
            </motion.g>

            {/* Đôi mắt liếc trái–phải + nét miệng chăm chú */}
            <motion.g
              animate={
                prefersReducedMotion
                  ? { x: 0 }
                  : { x: [-3.2, 3.2, 3.2, -3.2, -3.2] }
              }
              transition={{
                duration: 2.5,
                times: [0, 0.36, 0.5, 0.86, 1],
                repeat: Infinity,
                ease: 'easeInOut',
              }}
            >
              <rect x="23" y="25.5" width="4.2" height="6.8" rx="2.1" fill="#005A54" />
              <rect x="36.8" y="25.5" width="4.2" height="6.8" rx="2.1" fill="#005A54" />
              <path
                d="M 27.5 39.5 Q 32 42.6 36.5 39.5"
                fill="none"
                stroke="#005A54"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
            </motion.g>
          </motion.svg>
        ) : null}

        {state === 'speaking' ? (
          <motion.svg
            key={`speaking-${effectiveTone}`}
            viewBox="0 0 64 64"
            width={dimension}
            height={dimension}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-visible"
          >
            {/* Vòng sóng âm nhẹ lan tỏa khi ElevenLabs đang phát giọng nói */}
            {!prefersReducedMotion ? (
              <>
                <motion.circle
                  cx="32"
                  cy="32"
                  r="26"
                  fill="none"
                  stroke={accentColor}
                  strokeWidth="2"
                  style={{ transformOrigin: '32px 32px' }}
                  animate={{ scale: [0.94, 1.18], opacity: [0.42, 0] }}
                  transition={{
                    duration: 1.5,
                    repeat: Infinity,
                    ease: 'easeOut',
                  }}
                />
                <motion.circle
                  cx="32"
                  cy="32"
                  r="26"
                  fill="none"
                  stroke={accentColor}
                  strokeWidth="1.6"
                  style={{ transformOrigin: '32px 32px' }}
                  animate={{ scale: [0.94, 1.24], opacity: [0.3, 0] }}
                  transition={{
                    duration: 1.5,
                    delay: 0.65,
                    repeat: Infinity,
                    ease: 'easeOut',
                  }}
                />
              </>
            ) : null}

            <circle cx="32" cy="32" r="25" fill={softFill} />
            <circle
              cx="32"
              cy="32"
              r="24.5"
              fill="none"
              stroke={primaryColor}
              strokeOpacity="0.2"
              strokeWidth="1.5"
            />

            {/* Đôi mắt hiền hòa */}
            <path
              d="M 21.5 28.5 Q 24.5 25 27.5 28.5"
              fill="none"
              stroke={primaryColor}
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <path
              d="M 36.5 28.5 Q 39.5 25 42.5 28.5"
              fill="none"
              stroke={primaryColor}
              strokeWidth="2.8"
              strokeLinecap="round"
            />

            {/* Miệng chuyển động mềm mại theo nhịp giọng đọc */}
            <motion.rect
              x="26.5"
              y="36.2"
              width="11"
              height="6.8"
              rx="3.4"
              fill={primaryColor}
              style={{ transformOrigin: '32px 39.6px' }}
              animate={
                prefersReducedMotion
                  ? { scaleY: 0.8 }
                  : {
                      scaleY: [0.42, 1.15, 0.58, 1.25, 0.48, 0.98, 0.42],
                      scaleX: [1.06, 0.92, 1.02, 0.9, 1.04, 0.95, 1.06],
                    }
              }
              transition={{
                duration: 1.25,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
            />
          </motion.svg>
        ) : null}

        {state === 'safe' ? (
          <motion.svg
            key="safe"
            viewBox="0 0 64 64"
            width={dimension}
            height={dimension}
            initial={{ opacity: 0, scale: 0.82 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ type: 'spring', stiffness: 340, damping: 24 }}
            className="overflow-visible"
          >
            {/* Một vòng sóng xác nhận nhẹ duy nhất */}
            {!prefersReducedMotion ? (
              <motion.circle
                cx="32"
                cy="32"
                r="26"
                fill="none"
                stroke="#0D9F7E"
                strokeWidth="2.2"
                style={{ transformOrigin: '32px 32px' }}
                initial={{ scale: 0.88, opacity: 0.6 }}
                animate={{ scale: 1.2, opacity: 0 }}
                transition={{ duration: 0.75, ease: 'easeOut' }}
              />
            ) : null}

            <circle cx="32" cy="32" r="27" fill="#E6F5F0" />
            <circle cx="32" cy="32" r="22" fill="#005A54" />

            {/* Biến hình thành dấu tích xanh tròn */}
            <motion.path
              d="M 22.8 32.6 L 29.2 39 L 41.5 25.8"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: prefersReducedMotion ? 1 : 0, opacity: 0.6 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.36, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
            />
          </motion.svg>
        ) : null}

        {state === 'danger' ? (
          <motion.svg
            key="danger"
            viewBox="0 0 64 64"
            width={dimension}
            height={dimension}
            initial={{ opacity: 0, scale: 0.88 }}
            animate={
              prefersReducedMotion
                ? { opacity: 1, scale: 1 }
                : {
                    opacity: 1,
                    scale: 1,
                    x: [0, -5, 5, -3.5, 3.5, 0],
                  }
            }
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{
              opacity: { duration: 0.18 },
              scale: { duration: 0.22, ease: [0.22, 1, 0.36, 1] },
              x: { duration: 0.5, ease: 'easeInOut' },
            }}
            className="overflow-visible"
          >
            <rect x="6" y="6" width="52" height="52" rx="18" fill="#FFF3E8" />
            <circle cx="32" cy="32" r="21.5" fill="#9A3412" />

            {/* Ánh nhìn nghiêm túc nhắc bác dừng lại */}
            <path
              d="M 21.5 24.8 L 27.2 26.2"
              stroke="#FFFFFF"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path
              d="M 42.5 24.8 L 36.8 26.2"
              stroke="#FFFFFF"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <circle cx="24.5" cy="30.5" r="2.4" fill="#FFFFFF" />
            <circle cx="39.5" cy="30.5" r="2.4" fill="#FFFFFF" />
            <path
              d="M 26.8 40.8 Q 32 37.8 37.2 40.8"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
          </motion.svg>
        ) : null}
      </AnimatePresence>
    </span>
  );
}

export default FaceIDAssistant;
