import { motion } from 'framer-motion';

/** Animated streak flame. `lit=false` renders a cold grey flame (streak at risk / not started today). */
export function Flame({ size = 56, lit = true, intensity = 1 }: { size?: number; lit?: boolean; intensity?: number }) {
  const outer = lit ? 'url(#av-flame-outer)' : '#3a4763';
  const inner = lit ? 'url(#av-flame-inner)' : '#56637f';
  return (
    <motion.svg width={size} height={size} viewBox="0 0 64 64" aria-hidden
      animate={lit ? { scale: [1, 1.04 * intensity, 0.98, 1.02, 1], rotate: [0, -1.5, 1.5, -1, 0] } : {}}
      transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
      style={{ filter: lit ? 'drop-shadow(0 0 10px rgba(255,140,40,.55))' : undefined }}>
      <defs>
        <linearGradient id="av-flame-outer" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#ff5a1f" />
          <stop offset="0.6" stopColor="#ff9a1f" />
          <stop offset="1" stopColor="#ffd34d" />
        </linearGradient>
        <linearGradient id="av-flame-inner" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#ffe07a" />
          <stop offset="1" stopColor="#fff6d6" />
        </linearGradient>
      </defs>
      <motion.path fill={outer}
        d="M32 4c2 9 13 15 13 30a13 13 0 0 1-26 0c0-6 3-10 6-13 0 5 2 8 5 9-2-9 0-18 2-26z"
        animate={lit ? { d: [
          'M32 4c2 9 13 15 13 30a13 13 0 0 1-26 0c0-6 3-10 6-13 0 5 2 8 5 9-2-9 0-18 2-26z',
          'M31 5c3 9 14 14 14 29a13 13 0 0 1-26 0c0-7 4-11 7-13-1 5 1 8 4 9-1-9 0-17 1-25z',
          'M32 4c2 9 13 15 13 30a13 13 0 0 1-26 0c0-6 3-10 6-13 0 5 2 8 5 9-2-9 0-18 2-26z',
        ] } : {}}
        transition={{ duration: 1.2, repeat: Infinity, ease: 'easeInOut' }} transform="translate(0 6)" />
      <motion.path fill={inner} d="M32 30c1 5 7 8 7 14a7 7 0 0 1-14 0c0-4 2-6 4-8 0 3 1 4 2 5 0-4 0-8 1-11z" transform="translate(0 6)"
        animate={lit ? { scaleY: [1, 1.08, 0.95, 1] } : {}} style={{ originY: '90%', originX: '50%' }}
        transition={{ duration: 0.9, repeat: Infinity, ease: 'easeInOut' }} />
    </motion.svg>
  );
}
