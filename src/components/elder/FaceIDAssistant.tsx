'use client';

import Image from 'next/image';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

export type FaceIDAssistantState = 'scanning' | 'speaking' | 'safe' | 'danger';

export interface FaceIDAssistantProps {
  /** 4 trạng thái cảm xúc phụ trợ của nhân vật người lớn tuổi thân thiện */
  state: FaceIDAssistantState;
  /** Tông màu: xanh ngọc dịu (`safe`) hoặc cam đất ấm trấn an (`danger`) */
  tone?: 'safe' | 'danger';
  /** Kích thước khung hình minh họa */
  size?: 'sm' | 'md' | 'lg';
  /** Bật vòng sóng nhẹ quanh khung khi đang phát giọng đọc */
  speakingActive?: boolean;
  className?: string;
}

const SIZE_PX: Record<NonNullable<FaceIDAssistantProps['size']>, number> = {
  sm: 64,
  md: 84,
  lg: 136,
};

const ILLUSTRATION_SRC: Record<FaceIDAssistantState, string> = {
  scanning: '/illustrations/elder-scanning.jpg',
  speaking: '/illustrations/elder-speaking.jpg',
  safe: '/illustrations/elder-safe.jpg',
  danger: '/illustrations/elder-danger.jpg',
};

/**
 * Hình minh họa nhân vật người lớn tuổi ấm áp theo từng trạng thái:
 * - `scanning`: Bà đeo kính cầm kính lúp kiểm tra cẩn thận.
 * - `speaking`: Bà mỉm cười hiền hậu trò chuyện / hướng dẫn.
 * - `safe`: Bà mỉm cười nhẹ nhõm, giơ tay an tâm bên khiên xanh.
 * - `danger`: Bà giơ bàn tay mở ra hiệu bình tĩnh, chậm lại suy xét.
 */
export function FaceIDAssistant({
  state,
  tone,
  size = 'md',
  speakingActive = false,
  className = '',
}: FaceIDAssistantProps) {
  const prefersReducedMotion = useReducedMotion();
  const dimension = SIZE_PX[size];

  const effectiveTone: 'safe' | 'danger' =
    state === 'danger' ? 'danger' : tone ?? 'safe';
  const visualState: FaceIDAssistantState =
    effectiveTone === 'danger' && state === 'speaking' ? 'danger' : state;

  const isDangerTone = effectiveTone === 'danger';
  const isSpeakingWave = (state === 'speaking' || speakingActive) && !prefersReducedMotion;
  const frameClass = isDangerTone
    ? 'bg-[#FFF3E8] border-[#9A3412]/18'
    : 'bg-[#E6F5F0] border-[#005A54]/15';
  const ringColor = isDangerTone ? 'border-[#C2410C]/35' : 'border-[#0D9F7E]/35';
  const radiusClass = size === 'lg' ? 'rounded-3xl' : 'rounded-2xl';

  return (
    <span
      aria-hidden="true"
      style={{ width: dimension, height: dimension }}
      className={`relative inline-flex shrink-0 select-none items-center justify-center ${className}`}
    >
      {isSpeakingWave ? (
        <motion.span
          className={`pointer-events-none absolute inset-0 border-2 ${ringColor} ${radiusClass}`}
          animate={{ scale: [1, 1.09], opacity: [0.55, 0] }}
          transition={{ duration: 1.5, repeat: Infinity, ease: 'easeOut' }}
        />
      ) : null}

      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={visualState}
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className={`relative block h-full w-full overflow-hidden border ${frameClass} ${radiusClass}`}
        >
          <Image
            src={ILLUSTRATION_SRC[visualState]}
            alt=""
            width={dimension}
            height={dimension}
            unoptimized
            priority
            className="h-full w-full object-cover"
          />
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

export default FaceIDAssistant;
