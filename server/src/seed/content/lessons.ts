import { BEGINNER } from './beginner.js';
import { INTERMEDIATE } from './intermediate.js';
import { ADVANCED } from './advanced.js';
import { EXPERT } from './expert.js';
import { DEVELOPMENT } from './development.js';

export const MODULES = [
  { slug: 'beginner', title: 'Beginner: Foundations', level: 'beginner', order: 1, requires: null, icon: 'sprout', description: 'What archery is, its history, disciplines, equipment, vocabulary and the safety rules every archer must live by.' },
  { slug: 'intermediate', title: 'Intermediate: The Shot Cycle', level: 'intermediate', order: 2, requires: 'beginner', icon: 'target', description: 'Stance, grip, draw, anchor, aim, release and follow-through — then how to score what you shoot.' },
  { slug: 'advanced', title: 'Advanced: Competition Ready', level: 'advanced', order: 3, requires: 'intermediate', icon: 'medal', description: 'Competition and equipment regulations, match procedures, advanced scoring, tuning and performance analysis.' },
  { slug: 'expert', title: 'Expert: Elite Knowledge', level: 'expert', order: 4, requires: 'advanced', icon: 'crown', description: 'Olympic formats, the rulebook in depth, the Indian competition system, judging, appeals and competition preparation.' },
  { slug: 'development', title: 'Module 5: Athlete Development', level: 'development', order: 5, requires: 'beginner', icon: 'heart', description: 'Fitness, injury prevention, nutrition, sports psychology, coaching, anti-doping & ethics, equipment maintenance, field/3D/para archery and the organisations of the sport. Unlocks after the Beginner module.' },
] as const;

export const LESSONS = [...BEGINNER, ...INTERMEDIATE, ...ADVANCED, ...EXPERT, ...DEVELOPMENT];
