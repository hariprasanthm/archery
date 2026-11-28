import mongoose, { Schema, type InferSchemaType, type Types } from 'mongoose';

const { model } = mongoose;
const oid = Schema.Types.ObjectId;
const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
const dateKeyField = { type: String, required: true, match: DATE_KEY };

/* ───────────────────────────── users ───────────────────────────── */
const pushSubSchema = new Schema(
  { endpoint: { type: String, required: true }, keys: { p256dh: String, auth: String }, createdAt: { type: Date, default: Date.now } },
  { _id: false },
);
const userSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
    passwordHash: { type: String, required: true, select: false },
    displayName: { type: String, required: true, trim: true, minlength: 2, maxlength: 40 },
    role: { type: String, enum: ['user', 'admin'], default: 'user' },
    timezone: { type: String, required: true, default: 'UTC' },
    tokenVersion: { type: Number, default: 0 },
    settings: {
      dailyGoalXp: { type: Number, enum: [10, 20, 30, 50], default: 20 },
      reminderHour: { type: Number, min: 0, max: 23, default: 19 },
      showOnLeaderboard: { type: Boolean, default: true },
      bowType: { type: String, enum: ['recurve', 'compound', 'barebow', 'indian', 'longbow', 'undecided'], default: 'undecided' },
      notify: {
        dailyReminder: { type: Boolean, default: true },
        streakWarning: { type: Boolean, default: true },
        challengeReminder: { type: Boolean, default: true },
        achievements: { type: Boolean, default: true },
        ruleUpdates: { type: Boolean, default: true },
        weeklyReport: { type: Boolean, default: true },
        push: { type: Boolean, default: false },
      },
    },
    pushSubscriptions: { type: [pushSubSchema], default: [], select: false },
    lastActiveAt: Date,
  },
  { timestamps: true },
);
export const User = model('User', userSchema, 'users');
export type UserDoc = InferSchemaType<typeof userSchema> & { _id: Types.ObjectId };

/* ─────────────────────── learning content ─────────────────────── */
const learningModuleSchema = new Schema({
  slug: { type: String, required: true, unique: true },
  title: { type: String, required: true },
  level: { type: String, enum: ['beginner', 'intermediate', 'advanced', 'expert', 'development'], required: true },
  /** prerequisite module slug; null = starts unlocked */
  requires: { type: String, default: null },
  order: { type: Number, required: true },
  description: String,
  icon: String,
});
learningModuleSchema.index({ order: 1 });
export const LearningModule = model('LearningModule', learningModuleSchema, 'learningModules');

const lessonSchema = new Schema({
  slug: { type: String, required: true, unique: true },
  moduleSlug: { type: String, required: true, index: true },
  order: { type: Number, required: true },
  title: { type: String, required: true },
  summary: String,
  category: {
    type: String,
    enum: ['general', 'equipment', 'safety', 'technique', 'scoring', 'rules-international', 'rules-india', 'competition', 'fitness', 'psychology', 'coaching'],
    required: true,
  },
  minutes: Number,
  illustration: String,
  sections: [{ _id: false, heading: String, body: String, illustration: String }],
  keyPoints: [String],
  practicalExample: { title: String, body: String },
  terms: [{ _id: false, term: String, definition: String }],
  sourceNote: String,
  contentType: { type: String, default: 'educational' },
  updatedAt: Date,
});
lessonSchema.index({ moduleSlug: 1, order: 1 });
lessonSchema.index({ category: 1 });
export const Lesson = model('Lesson', lessonSchema, 'lessons');

const lessonProgressSchema = new Schema(
  {
    userId: { type: oid, ref: 'User', required: true },
    lessonSlug: { type: String, required: true },
    status: { type: String, enum: ['in_progress', 'completed'], default: 'in_progress' },
    completedAt: Date,
    completedDate: String,
    bestScorePct: { type: Number, default: 0 },
    quizAttempts: { type: Number, default: 0 },
    revisions: { type: Number, default: 0 },
    lastRevisedDate: String,
  },
  { timestamps: true },
);
lessonProgressSchema.index({ userId: 1, lessonSlug: 1 }, { unique: true });
lessonProgressSchema.index({ userId: 1, status: 1 });
export const LessonProgress = model('LessonProgress', lessonProgressSchema, 'lessonProgress');

/* ─────────────────────── stats / streak / xp ─────────────────────── */
const userStatsSchema = new Schema(
  {
    userId: { type: oid, ref: 'User', required: true, unique: true },
    totalXp: { type: Number, default: 0, min: 0 },
    lessonsCompleted: { type: Number, default: 0 },
    modulesCompleted: { type: Number, default: 0 },
    quizzesTaken: { type: Number, default: 0 },
    quizzesPassed: { type: Number, default: 0 },
    perfectQuizzes: { type: Number, default: 0 },
    questionsAnswered: { type: Number, default: 0 },
    questionsCorrect: { type: Number, default: 0 },
    challengesCompleted: { type: Number, default: 0 },
    activitiesCompleted: { type: Number, default: 0 },
    simulatorSessions: { type: Number, default: 0 },
    practiceSessions: { type: Number, default: 0 },
    totalLearningDays: { type: Number, default: 0 },
    // streak state (see lib/streak.ts)
    currentStreak: { type: Number, default: 0 },
    longestStreak: { type: Number, default: 0 },
    lastGoalDate: { type: String, default: null },
    streakFreezes: { type: Number, default: 0, min: 0, max: 2 },
    recentFreezeDates: { type: [String], default: [] },
    recentRepairDates: { type: [String], default: [] },
    broken: { type: { _id: false, length: Number, missedFrom: String, brokenOn: String }, default: null },
    lastReconciledDate: String,
    /** optimistic-concurrency counter for streak writes */
    streakRev: { type: Number, default: 0 },
  },
  { timestamps: true },
);
userStatsSchema.index({ totalXp: -1 });
userStatsSchema.index({ currentStreak: -1 });
export const UserStats = model('UserStats', userStatsSchema, 'userStats');

const dailyActivitySchema = new Schema(
  {
    userId: { type: oid, ref: 'User', required: true },
    date: dateKeyField,
    xp: { type: Number, default: 0 },
    lessons: { type: Number, default: 0 },
    quizQuestions: { type: Number, default: 0 },
    challenges: { type: Number, default: 0 },
    revisions: { type: Number, default: 0 },
    goalXp: { type: Number, default: 20 },
    goalMet: { type: Boolean, default: false },
    goalMetAt: Date,
    frozen: { type: Boolean, default: false },
    repaired: { type: Boolean, default: false },
  },
  { timestamps: true },
);
dailyActivitySchema.index({ userId: 1, date: 1 }, { unique: true });
export const DailyActivity = model('DailyActivity', dailyActivitySchema, 'dailyActivity');

const streakHistorySchema = new Schema({
  userId: { type: oid, ref: 'User', required: true },
  date: dateKeyField,
  event: { type: String, enum: ['started', 'extended', 'freeze_used', 'freeze_earned', 'broken', 'repaired'], required: true },
  streakAfter: Number,
  meta: Schema.Types.Mixed,
  createdAt: { type: Date, default: Date.now },
});
streakHistorySchema.index({ userId: 1, date: 1, event: 1 }, { unique: true });
export const StreakHistory = model('StreakHistory', streakHistorySchema, 'streakHistory');

const xpTransactionSchema = new Schema({
  userId: { type: oid, ref: 'User', required: true },
  amount: { type: Number, required: true, min: 0, max: 500 },
  reason: { type: String, required: true },
  /** idempotency key — the same source can never pay out twice */
  sourceKey: { type: String, required: true },
  date: dateKeyField,
  meta: Schema.Types.Mixed,
  createdAt: { type: Date, default: Date.now },
});
xpTransactionSchema.index({ userId: 1, sourceKey: 1 }, { unique: true });
xpTransactionSchema.index({ userId: 1, date: 1 });
xpTransactionSchema.index({ createdAt: 1 });
export const XpTransaction = model('XpTransaction', xpTransactionSchema, 'xpTransactions');

/* ─────────────────────── achievements ─────────────────────── */
const achievementSchema = new Schema({
  code: { type: String, required: true, unique: true },
  title: { type: String, required: true },
  description: String,
  icon: String,
  tier: { type: String, enum: ['bronze', 'silver', 'gold', 'platinum'], default: 'bronze' },
  order: Number,
});
export const Achievement = model('Achievement', achievementSchema, 'achievements');

const userAchievementSchema = new Schema({
  userId: { type: oid, ref: 'User', required: true },
  code: { type: String, required: true },
  unlockedAt: { type: Date, default: Date.now },
  seen: { type: Boolean, default: false },
});
userAchievementSchema.index({ userId: 1, code: 1 }, { unique: true });
export const UserAchievement = model('UserAchievement', userAchievementSchema, 'userAchievements');

/* ─────────────────────── challenges ─────────────────────── */
const dailyChallengeSchema = new Schema({
  date: { ...dateKeyField, unique: true },
  templateCode: { type: String, required: true },
  title: String,
  description: String,
  difficulty: { type: String, enum: ['easy', 'medium', 'hard'] },
  xpReward: Number,
  kind: { type: String, enum: ['quiz', 'scoring', 'lesson'], required: true },
  questionIds: [String],
  passPct: { type: Number, default: 80 },
  scoringTask: Schema.Types.Mixed,
  lessonCategory: String,
  createdAt: { type: Date, default: Date.now },
});
export const DailyChallenge = model('DailyChallenge', dailyChallengeSchema, 'dailyChallenges');

const challengeAttemptSchema = new Schema({
  userId: { type: oid, ref: 'User', required: true },
  challengeDate: dateKeyField,
  correct: Number,
  total: Number,
  passed: Boolean,
  answers: Schema.Types.Mixed,
  createdAt: { type: Date, default: Date.now },
});
challengeAttemptSchema.index({ userId: 1, challengeDate: 1 });
// a user can have only one passing attempt per day
challengeAttemptSchema.index({ userId: 1, challengeDate: 1, passed: 1 }, { unique: true, partialFilterExpression: { passed: true } });
export const ChallengeAttempt = model('ChallengeAttempt', challengeAttemptSchema, 'challengeAttempts');

/* ─────────────────────── quizzes ─────────────────────── */
const quizQuestionSchema = new Schema({
  qid: { type: String, required: true, unique: true },
  type: { type: String, enum: ['mcq', 'truefalse', 'image', 'match', 'scenario', 'rule'], required: true },
  topic: { type: String, required: true, index: true },
  lessonSlug: { type: String, index: true },
  difficulty: { type: Number, min: 1, max: 3, default: 1 },
  prompt: { type: String, required: true },
  options: [String],
  /** index into options (mcq/image/scenario/rule), boolean (truefalse), or right-hand index per left item (match) */
  answer: { type: Schema.Types.Mixed, required: true },
  pairs: [{ _id: false, left: String, right: String }],
  imageKey: String,
  explanation: String,
  source: { name: String, ref: String, url: String },
});
quizQuestionSchema.index({ topic: 1, difficulty: 1 });
export const QuizQuestion = model('QuizQuestion', quizQuestionSchema, 'quizQuestions');

const quizAttemptSchema = new Schema({
  userId: { type: oid, ref: 'User', required: true },
  kind: { type: String, enum: ['lesson', 'practice', 'mock', 'weak', 'challenge'], required: true },
  lessonSlug: String,
  topic: String,
  questionIds: [String],
  /** per-question shuffled order of match right-hand items (kept server side) */
  matchOrders: Schema.Types.Mixed,
  startedAt: { type: Date, default: Date.now },
  expiresAt: Date,
  timeLimitSec: Number,
  submittedAt: Date,
  status: { type: String, enum: ['started', 'submitted', 'expired'], default: 'started' },
  answers: Schema.Types.Mixed,
  /** answers checked one-by-one for instant feedback; immutable once set */
  locked: { type: Schema.Types.Mixed, default: {} },
  results: [{ _id: false, qid: String, correct: Boolean, topic: String }],
  correct: Number,
  total: Number,
  scorePct: Number,
  passed: Boolean,
  xpAwarded: { type: Number, default: 0 },
  date: String,
});
quizAttemptSchema.index({ userId: 1, startedAt: -1 });
quizAttemptSchema.index({ userId: 1, status: 1 });
export const QuizAttempt = model('QuizAttempt', quizAttemptSchema, 'quizAttempts');

/* ─────────────────────── practice & simulator ─────────────────────── */
const practiceSessionSchema = new Schema(
  {
    userId: { type: oid, ref: 'User', required: true },
    date: { type: Date, required: true },
    discipline: { type: String, enum: ['target-outdoor', 'target-indoor', 'field', '3d', 'clout', 'flight', 'other'], required: true },
    bowType: { type: String, enum: ['recurve', 'compound', 'barebow', 'indian', 'longbow', 'other'], required: true },
    distanceM: { type: Number, min: 1, max: 200, required: true },
    targetFace: String,
    arrows: { type: Number, min: 1, max: 1000, required: true },
    totalScore: { type: Number, min: 0, required: true },
    maxPerArrow: { type: Number, default: 10 },
    averageScore: Number,
    durationMin: { type: Number, min: 0, max: 1440 },
    notes: { type: String, maxlength: 2000 },
    source: { type: String, default: 'physical' },
  },
  { timestamps: true },
);
practiceSessionSchema.index({ userId: 1, date: -1 });
practiceSessionSchema.pre('validate', function (next) {
  if (this.totalScore > this.arrows * (this.maxPerArrow ?? 10)) {
    this.invalidate('totalScore', 'Total score exceeds the maximum possible for this number of arrows');
  } else if (this.arrows > 0) {
    this.averageScore = Math.round((this.totalScore / this.arrows) * 100) / 100;
  }
  next();
});
export const PracticeSession = model('PracticeSession', practiceSessionSchema, 'practiceSessions');

const simulatorSessionSchema = new Schema({
  userId: { type: oid, ref: 'User', required: true },
  mode: { type: String, enum: ['beginner', 'timed', 'competition', 'accuracy'], required: true },
  face: { type: String, required: true },
  ends: [[{ _id: false, x: Number, y: Number, score: Number, label: String }]],
  endTotals: [Number],
  total: Number,
  maxPossible: Number,
  arrowCount: Number,
  xCount: Number,
  tensCount: Number,
  durationSec: Number,
  virtual: { type: Boolean, default: true },
  date: String,
  createdAt: { type: Date, default: Date.now },
});
simulatorSessionSchema.index({ userId: 1, createdAt: -1 });
simulatorSessionSchema.index({ userId: 1, mode: 1, face: 1 });
export const SimulatorSession = model('SimulatorSession', simulatorSessionSchema, 'simulatorSessions');

/* ─────────────────────── rules & live data ─────────────────────── */
const dataType = { type: String, enum: ['educational', 'synced', 'live', 'manual'], required: true };

const rulebookSchema = new Schema({
  code: { type: String, required: true, unique: true },
  title: String,
  organisation: String,
  url: String,
  description: String,
  versionNote: String,
  dataType,
  lastVerifiedAt: Date,
  contentHash: String,
  lastChangedAt: Date,
});
export const Rulebook = model('Rulebook', rulebookSchema, 'rulebooks');

const archeryRuleSchema = new Schema({
  code: { type: String, required: true, unique: true },
  organisation: { type: String, required: true },
  rulebookCode: String,
  topic: { type: String, required: true, index: true },
  title: { type: String, required: true },
  summary: { type: String, required: true },
  details: String,
  clauseRef: String,
  sourceUrl: String,
  tags: [String],
  dataType,
  lastReviewed: String,
});
archeryRuleSchema.index({ title: 'text', summary: 'text', details: 'text', tags: 'text' });
export const ArcheryRule = model('ArcheryRule', archeryRuleSchema, 'archeryRules');

const ruleUpdateSchema = new Schema({
  source: { type: String, required: true },
  kind: { type: String, enum: ['news', 'rulebook-change', 'announcement'], required: true },
  title: { type: String, required: true },
  url: String,
  summary: String,
  externalId: { type: String, required: true },
  dataType,
  detectedAt: { type: Date, default: Date.now },
});
ruleUpdateSchema.index({ source: 1, externalId: 1 }, { unique: true });
ruleUpdateSchema.index({ detectedAt: -1 });
export const RuleUpdate = model('RuleUpdate', ruleUpdateSchema, 'ruleUpdates');

const competitionSchema = new Schema({
  source: { type: String, required: true },
  externalId: { type: String, required: true },
  name: { type: String, required: true },
  venue: String,
  place: String,
  country: String,
  startDate: { type: String, required: true },
  endDate: String,
  levelCode: String,
  disciplineCode: String,
  hasResults: Boolean,
  isLive: Boolean,
  url: String,
  dataType,
  syncedAt: Date,
});
competitionSchema.index({ source: 1, externalId: 1 }, { unique: true });
competitionSchema.index({ startDate: 1 });
competitionSchema.index({ country: 1, startDate: 1 });
export const Competition = model('Competition', competitionSchema, 'competitions');

const syncStatusSchema = new Schema({
  source: { type: String, required: true, unique: true },
  label: String,
  url: String,
  lastAttemptAt: Date,
  lastSuccessAt: Date,
  status: { type: String, enum: ['ok', 'error', 'never'], default: 'never' },
  error: String,
  itemCount: Number,
});
export const SyncStatus = model('SyncStatus', syncStatusSchema, 'syncStatus');

/* ─────────────────────── notifications ─────────────────────── */
const notificationSchema = new Schema({
  userId: { type: oid, ref: 'User', required: true },
  type: {
    type: String,
    enum: ['daily_reminder', 'streak_warning', 'challenge_reminder', 'achievement', 'rule_update', 'weekly_report', 'streak', 'level_up', 'system'],
    required: true,
  },
  title: { type: String, required: true },
  body: String,
  link: String,
  read: { type: Boolean, default: false },
  dedupeKey: String,
  createdAt: { type: Date, default: Date.now },
});
notificationSchema.index({ userId: 1, createdAt: -1 });
notificationSchema.index({ userId: 1, dedupeKey: 1 }, { unique: true, partialFilterExpression: { dedupeKey: { $type: 'string' } } });
export const Notification = model('Notification', notificationSchema, 'notifications');
