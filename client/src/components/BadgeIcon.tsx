import { motion } from 'framer-motion';
import {
  Arrow, BookOpen, Calendar, Crosshair, Crown, Flame, Layers, Medal, NotebookPen, Scale, Shield, Snowflake, Sparkles, Swords, Target, Trophy, type LucideIcon,
} from './icons';

const ICONS: Record<string, LucideIcon> = {
  arrow: Arrow, shield: Shield, book: BookOpen, layers: Layers, flame: Flame, calendar: Calendar, scale: Scale, target: Target, crosshair: Crosshair,
  swords: Swords, medal: Medal, notebook: NotebookPen, sparkles: Sparkles, snowflake: Snowflake, crown: Crown, trophy: Trophy,
};
const TIERS: Record<string, [string, string]> = {
  bronze: ['#e0a370', '#8a4f25'], silver: ['#eef2fa', '#7d8aa6'], gold: ['#f7dc8a', '#b0861b'], platinum: ['#c9f1ff', '#4d8fb3'],
};

export function BadgeIcon({ icon, tier, size = 64, unlocked }: { icon: string; tier: string; size?: number; unlocked: boolean }) {
  const Icon = ICONS[icon] ?? Medal;
  const [a, b] = TIERS[tier] ?? TIERS.bronze;
  return (
    <motion.div whileHover={unlocked ? { scale: 1.06, rotate: -3 } : {}} className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" width={size} height={size} className="absolute inset-0">
        <defs><linearGradient id={`bg-${tier}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient></defs>
        <path d="M50 4 L88 22 L88 62 C88 80 70 92 50 97 C30 92 12 80 12 62 L12 22 Z" fill={unlocked ? `url(#bg-${tier})` : '#1b2d52'} stroke={unlocked ? '#ffffff55' : '#26406f'} strokeWidth={2} />
        <path d="M50 12 L80 27 L80 61 C80 75 66 85 50 89 C34 85 20 75 20 61 L20 27 Z" fill={unlocked ? '#0a1428' : '#0e1a33'} opacity={unlocked ? 0.85 : 1} />
      </svg>
      <Icon className="relative" style={{ width: size * 0.38, height: size * 0.38, color: unlocked ? a : '#3a4b70' }} />
    </motion.div>
  );
}
