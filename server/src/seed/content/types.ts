import type { SeedQuestion } from '../seed.js';

export interface SeedLesson {
  slug: string;
  moduleSlug: 'beginner' | 'intermediate' | 'advanced' | 'expert' | 'development';
  order: number;
  title: string;
  summary: string;
  category: 'general' | 'equipment' | 'safety' | 'technique' | 'scoring' | 'rules-international' | 'rules-india' | 'competition' | 'fitness' | 'psychology' | 'coaching';
  /** topic used for this lesson's questions (defaults to category) */
  questionTopic?: string;
  minutes: number;
  illustration: string;
  sections: { heading: string; body: string; illustration?: string }[];
  keyPoints: string[];
  practicalExample: { title: string; body: string };
  terms?: { term: string; definition: string }[];
  sourceNote?: string;
  questions: SeedQuestion[];
}

export const WA_SRC = { name: 'World Archery Rulebook — Book 3 (Target Archery), educational summary', url: 'https://www.worldarchery.sport/rulebook' };
export const WA_NOTE = 'Educational summary of World Archery practice. Rulebooks are revised regularly — confirm competition-critical details in the current official edition at worldarchery.sport/rulebook.';
export const IN_NOTE = 'Educational overview of archery in India. Event formats, age cut-offs and selection criteria are announced by the national federation for each season — always check the current official circular.';
export type { SeedQuestion };
