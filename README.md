# 🏹 ArcheryVerse — Archery Learning Platform

A daily, gamified archery academy: a structured roadmap from beginner to competition level, Duolingo-style streaks and XP, server-graded quizzes and mock exams, daily challenges, an interactive scoring target, a real practice log, official World Archery data, and an AI mentor that cites its sources.

---

> **New here? See [DEPLOY.md](DEPLOY.md)** for step-by-step run & deploy instructions (double-click start on Windows, phone access, ngrok, cloud hosting, Docker).

## Quick start (local, no database install needed)

Requirements: **Node.js 20+**.

```bash
npm run setup               # installs, creates server/.env with a random JWT secret, builds the PWA
npm start                   # http://localhost:4000
```

Open **http://localhost:4000**, create an account, and start "Introduction to Archery".

- With `MONGODB_URI` empty, the server starts an **embedded MongoDB** that **persists to `server/.data/db`**. The first start downloads a mongod binary (~600 MB, once).
- Learning content (37 lessons, 242 questions, rule summaries, glossary, achievements) is seeded automatically and idempotently on every start.
- On first boot the server synchronises with official World Archery sources. After that it re-syncs daily at 03:15 UTC.

**Development** (hot reload for API + UI): `npm run dev`, then open http://localhost:5173. Vite proxies `/api` to port 4000.

**Tests**: `npm test` runs 55 unit and integration tests against a throwaway mongod.

**Make yourself admin** (lets you trigger "Sync now"): put your email in `ADMIN_EMAILS` in `server/.env` *before* registering.

---

## What's inside

| Area | Highlights |
|---|---|
| Dashboard | Welcome, animated streak flame, daily-goal ring, XP & level, continue learning, roadmap progress, daily challenge countdown, 12-week heatmap, recent badges, quiz trend, practice stats, latest official updates |
| Learning roadmap | 5 modules (Beginner → Expert, plus Athlete Development: fitness, injury & first aid, nutrition, sports psychology, coaching, anti-doping & ethics, maintenance, field/3D/para, organisations), 37 lessons with sections, SVG illustrations, key points, practical examples and a 5-question quiz. Lessons unlock in order; Module 5 opens after Beginner. |
| Knowledge library | All lessons by category, interactive recurve explorer, arrow and compound diagrams, safety signals and range layout, shot-cycle guide, 51-term glossary |
| Exam Guide | One-page revision of the whole syllabus: shot-cycle techniques, numbers, scoring, matches, equipment, signals, officials, safety, India, history, fitness, first aid, psychology, coaching & anti-doping, maintenance, field/3D/para, organisations, 30 flashcards, exam strategy. Print / save as PDF. |
| Quizzes | MCQ, true/false, image identification, match-the-following, scenario and rule interpretation. Topic, difficulty and timer options, instant server-checked feedback, wrong-answer review, weak-topic revision, 20-question timed mock exams, accuracy graphs |
| Daily challenges | One per day (8 templates: equipment ID, 10 rule questions, score-sheet calculation, safety violations, terms, technique lesson, India, line-judge), 3 attempts, reset at local midnight |
| Scoring simulator | Clickable SVG target with 5 WA faces; beginner, timed, competition and accuracy modes with aim sway and wind. Arrow-by-arrow sheet, end and running totals, history, personal-best comparison. **Labelled virtual practice.** |
| Practice tracker | Real sessions: date, discipline, bow, distance, arrows, score, duration, notes. Weekly and monthly charts, personal bests, consistency (σ). **Kept separate from simulator scores.** |
| Streaks | Current, longest and total days; weekly strip, monthly calendar and yearly heatmap; freezes, repair and history |
| Achievements | 16 badges (First Arrow, Safety First, Seven-Day Flame, Rule Expert, Scoring Champion…) with progress bars and unlock animations |
| Leaderboard | Weekly XP, all-time XP and streaks. Opt-out in settings. |
| Rules | International (World Archery) and Indian rules: educational summaries with book/section references, source links and review dates |
| Live updates & calendar | World Archery news, rulebook-page change detection, and upcoming competitions from the public WA calendar API, with sync status and verification timestamps |
| AI mentor | Retrieval over verified rules, lessons and glossary. Cites sources, generates quizzes ("quiz me on safety"), analyses performance and recommends lessons. |
| Notifications | In-app bell, plus optional Web Push: daily reminder at your chosen hour, streak warning 21:00, challenge reminder 12:00, achievements, rule announcements, Monday weekly report. All in your timezone. |
| PWA | Installable, offline app shell, service worker with push |

---

## Business rules (enforced on the server)

- **XP comes only from the backend.** Every award is a row in `xpTransactions` with a unique `(userId, sourceKey)` index, so the same lesson, quiz slot, challenge day, module or week can never pay twice, even under concurrent requests. Client-sent XP is ignored.
- **XP table**: lesson 20 · quiz pass 15 · perfect bonus 20 · daily challenge 25 · module 100 · weekly challenge (goal met on 5 days in a Mon–Sun week) 150 · revision 5 (once per lesson per day) · simulator 5 (max 3/day) · practice log 5 (1/day). Practice-quiz XP is capped at 3 rewarded passes per day.
- **Levels**: 0 / 150 / 400 / 800 / 1400 / 2200 / 3200 XP → Beginner, Apprentice, Developing, Skilled, Advanced, Competition, Elite Knowledge.
- **Quizzes** are graded on the server. Answers never leave it before an answer is locked. Each attempt can be submitted once (atomic state transition). Instant feedback locks the answer. Mock exams give no feedback until the end. Submissions faster than 1.5 s per question are rejected. Timed quizzes expire.
- **A day counts toward the streak** when daily XP ≥ your goal (10/20/30/50) **and** you did a qualifying activity: a lesson, ≥5 quiz questions, the daily challenge, or a revision session. Dates are computed on the server in your IANA timezone. The goal-met flip is atomic, and streak writes use optimistic concurrency.
- **Streak freezes**: earn 1 every 7 streak days, hold at most 2, use at most 4 in any 30 days. They auto-cover missed days only if they cover the whole gap.
- **Streak repair**: after missing exactly one day without a freeze, earning 2× your goal that day restores the streak (once per 30 days).
- **Achievements** are unique per user (`(userId, code)` index). Lesson progress, quiz attempts, challenge attempts, XP and streak history are all preserved.

The pure streak logic is in `server/src/lib/streak.ts` and is unit-tested. Multi-day, freeze, repair and race scenarios are integration-tested in `server/src/tests`.

---

## Data provenance — nothing is invented

Every piece of rules or live information is labelled in the UI:

- **Educational** (blue): lessons and rule summaries, maintained by hand in `server/src/seed/content`. Rule references are given at book/section level and flagged *"verify clause no. in current edition"*. Exact clause numbers change between editions and are deliberately not fabricated.
- **Synced from official source** (green): pulled on a schedule, each record storing its source URL and fetch time.
  - `api.worldarchery.sport/?content=COMPETITIONS`: the public competition calendar (rolling window −60 to +400 days).
  - `worldarchery.sport/news`: news headlines; rule-related titles trigger notifications.
  - `worldarchery.sport/rulebook`, `extranet.worldarchery.sport`, `indianarchery.info`: page fingerprinting detects content changes, which become "rulebook page changed" updates.
- **Virtual practice** (violet) vs **real shooting** (gold): simulator and practice-tracker data live in separate collections and are never mixed.

Every sync attempt is recorded in `syncStatus`, failures included, and shown on the Updates page. *(At build time `indianarchery.info` was unreachable from the build machine, so the UI shows that source's last attempt as failed rather than hiding it.)*

---

## AI mentor configuration

The mentor runs in two modes:

- `AI_PROVIDER=local` (default): offline library mode. It answers by quoting the top retrieved passages with citations, and handles "how am I doing", "what should I study" and "quiz me on …". No external calls.
- `AI_PROVIDER=anthropic` with `ANTHROPIC_API_KEY=...`: Claude (`AI_MODEL`, default `claude-opus-5-5`) answers using only the retrieved passages, cites `[n]` sources and clause references as given, and never invents rules or live data. Refusal fallbacks are enabled server-side (`fallbacks: "default"`). If the provider fails, it falls back to library mode.

The mentor is rate-limited to 60 requests per hour per user.

---

## Architecture

```
client/  React 18 + TypeScript + Vite + Tailwind + Recharts + Framer Motion (PWA)
server/  Node + Express + TypeScript (tsx) + Mongoose + Zod + JWT
  src/models          21 collections (+ syncStatus) with indexes & validation
  src/lib             dates (timezone), levels/XP table, scoring geometry, streak rules, auth
  src/services        progress (XP/streak engine), quiz, challenges, learning, achievements,
                      notifications, push, sync, retrieval (BM25), mentor
  src/routes          REST API under /api
  src/jobs            node-cron: hourly per-user reminders/reconciliation, daily official sync
  src/seed/content    lessons, questions, rules, glossary
  src/tests           unit + integration (supertest + mongodb-memory-server)
```

Collections: users, learningModules, lessons, lessonProgress, userStats, dailyActivity, streakHistory, xpTransactions, achievements, userAchievements, dailyChallenges, challengeAttempts, quizQuestions, quizAttempts, practiceSessions, simulatorSessions, rulebooks, archeryRules, ruleUpdates, competitions, notifications.

Security: bcrypt (cost 12), HS256 JWT with per-user token version ("sign out everywhere", password change revokes sessions), Helmet CSP, CORS allow-list, rate limits (global, auth, mentor), Zod validation with strict settings schema, 200 KB body limit, per-user scoping on every query, admin-only sync trigger.

---

## Deployment

```bash
export JWT_SECRET="$(openssl rand -hex 32)"
docker compose up -d --build      # app on :4000 with MongoDB 7
```

Or run `npm run build && NODE_ENV=production npm start` behind a TLS reverse proxy, with `MONGODB_URI` pointing at MongoDB Atlas or your own instance. In production `JWT_SECRET` is mandatory, and the server refuses to start with the placeholder. Set `VAPID_*` keys to keep push subscriptions valid across servers (otherwise they are generated once into `server/.data/vapid.json`).

---

*Rules content in ArcheryVerse is educational and is not an official ruling. Always confirm competition-critical rules in the current official World Archery rulebook and the national federation's circulars. Physical technique should be learned with a qualified coach.*
