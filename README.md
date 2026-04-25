# German A1-A2 Learning Platform

Full-stack German learning app for A1 and A2 with a PDF-generated, chapter-wise course plan, Express content API, React lesson UI, spaced-repetition flashcards, quizzes, checklist tracking, chapter navigation, sentence-formation practice, and progress dashboard.

## Run

```bash
npm install
npm run dev
```

Web app: `http://localhost:5173`  
API: `http://localhost:4000/api`

Production-style preview:

```bash
npm run build
npm run server
```

## Structure

```text
data/course.full.json          # Generated single source of truth from the provided A1/A2 PDFs
data/course.seed.json          # Compact fallback/demo course content
server/index.js                # Express endpoints
server/contentRepository.js    # JSON loading and content lookup
server/flashcards.js           # Dynamic flashcard generation
server/progressStore.js        # Checklist, lesson, quiz, and SRS state
client/src/App.jsx             # Main React experience
client/src/services/api.js     # API client
client/src/styles/app.css      # Responsive UI styling
scripts/dev.mjs                # Runs API and Vite together
scripts/build_full_course.py   # Extracts chapters, vocab, grammar, exercises, and quizzes from PDFs
```

## Backend Endpoints

```text
GET    /api/health
GET    /api/metadata
GET    /api/sources
GET    /api/sources/:levelId
GET    /api/levels
GET    /api/levels/:levelId                         # Summary with chapter index
GET    /api/levels/:levelId/chapters                # Chapter summaries
GET    /api/levels/:levelId/chapters/:chapterId     # Full chapter content
GET    /api/levels/:levelId/flashcards?chapterId=a1-ch01&userId=local-learner&dueOnly=false
GET    /api/levels/:levelId/quizzes?chapterId=a1-ch01
GET    /api/progress/:userId
PUT    /api/progress/:userId/checklist
POST   /api/progress/:userId/chapters/:chapterId/complete
POST   /api/progress/:userId/flashcards/:cardId/review
POST   /api/progress/:userId/quizzes/:quizId/attempt
POST   /api/progress/:userId/reset
POST   /api/admin/reload
```

## Content Updates

The app prefers `data/course.full.json` when present and falls back to `data/course.seed.json`. Regenerate the complete course after updating the A1/A2 PDFs:

```bash
npm run build:course
```

The generated schema is level-first and chapter-wise:

- `levels[]`
- `chapters[]`
- chapter `grammar`, `vocabulary`, `phrases`, `sentenceFormation`, `exercises`, `quiz`, `checklist`, `sourceRefs`, and `sourceCoverage`

Flashcards are generated automatically from each chapter's extracted vocabulary and phrases. Adding B1/B2 is a matter of appending PDFs and a new level/chapter definition to `scripts/build_full_course.py`, then regenerating `data/course.full.json`.

To refresh a compact source index from the provided PDFs:

```bash
npm run ingest:sources
```

That writes `data/generated/source-index.json`, which the `/api/sources` endpoints expose for source previews and timestamp traceability.

## Generated Course Coverage

The included full-course build uses every provided A1/A2 PDF source available in this workspace:

- A1 transcript, complete notes, vocabulary notes, dative verbs, accusative verbs, separable verbs, irregular verbs, singular/plural, adjectives, and Partizip II
- A2 transcript, complete notes, vocabulary notes, dative verbs, accusative verbs, and reflexive verbs

The current generated dataset contains 14 A1 chapters and 12 A2 chapters, with thousands of extracted flashcards and chapter-level sentence-formation exercises.
