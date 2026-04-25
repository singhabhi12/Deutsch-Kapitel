import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { generateFlashcardsForLevel } from "./flashcards.js";
import { getLevels, getLessonById } from "./contentRepository.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const storageDir = process.env.VERCEL
  ? path.join(os.tmpdir(), "german-learning-platform")
  : path.join(__dirname, "storage");
const storagePath = path.join(storageDir, "progress.json");
const reviewIntervalsInDays = [0, 1, 3, 7, 14, 30];

export function getUserProgress(userId) {
  const store = readStore();
  ensureUser(store, userId);
  writeStore(store);
  return store.users[userId];
}

export function getProgressSummary(userId) {
  const progress = getUserProgress(userId);

  const levels = getLevels({ includeDays: true }).map((level) => {
    const completedLessonIds = new Set(progress.completedLessons || []);
    const modules = level.modules || level.days || [];
    const completedDays = modules.filter((lesson) => completedLessonIds.has(lesson.id));
    const lessonIds = new Set(modules.map((lesson) => lesson.id));
    const levelCards = generateFlashcardsForLevel(level.id);
    const now = Date.now();
    const dueCards = levelCards.filter((card) => {
      const review = progress.flashcards?.[card.id];
      return !review || Date.parse(review.dueAt) <= now;
    });
    const reviewedCards = levelCards.filter((card) => progress.flashcards?.[card.id]);
    const checklistDone = Object.entries(progress.checklists || {}).filter(([lessonId, tasks]) => {
      if (!lessonIds.has(lessonId)) return false;
      return Object.values(tasks).filter(Boolean).length > 0;
    }).length;

    return {
      id: level.id,
      label: level.label,
      title: level.title,
      targetDays: level.targetDays || level.chapterCount,
      dayCount: level.dayCount || level.chapterCount,
      chapterCount: level.chapterCount,
      completedDays: completedDays.length,
      completedChapters: completedDays.length,
      daysLeft: Math.max((level.targetDays || level.chapterCount) - completedDays.length, 0),
      chaptersLeft: Math.max(level.chapterCount - completedDays.length, 0),
      percentComplete: Math.round((completedDays.length / (level.dayCount || level.chapterCount)) * 100),
      checklistStartedDays: checklistDone,
      checklistStartedChapters: checklistDone,
      cardsTotal: levelCards.length,
      cardsReviewed: reviewedCards.length,
      cardsDue: dueCards.length,
      nextLesson: modules.find((lesson) => !completedLessonIds.has(lesson.id)) || null,
      nextChapter: modules.find((lesson) => !completedLessonIds.has(lesson.id)) || null
    };
  });

  return {
    userId,
    generatedAt: new Date().toISOString(),
    levels,
    raw: progress
  };
}

export function updateChecklist(userId, { lessonId, taskId, done }) {
  const store = readStore();
  ensureUser(store, userId);

  const user = store.users[userId];
  user.checklists[lessonId] ||= {};
  user.checklists[lessonId][taskId] = Boolean(done);
  user.updatedAt = new Date().toISOString();

  writeStore(store);
  return user;
}

export function markLessonComplete(userId, lessonId) {
  const store = readStore();
  ensureUser(store, userId);

  if (!getLessonById(lessonId)) {
    const error = new Error(`Unknown lesson: ${lessonId}`);
    error.status = 404;
    throw error;
  }

  const user = store.users[userId];
  user.completedLessons = Array.from(new Set([...(user.completedLessons || []), lessonId]));
  user.completedAt[lessonId] = new Date().toISOString();
  user.updatedAt = new Date().toISOString();

  writeStore(store);
  return user;
}

export function reviewFlashcard(userId, cardId, rating) {
  const store = readStore();
  ensureUser(store, userId);

  const user = store.users[userId];
  const current = user.flashcards[cardId] || {
    box: 0,
    correctCount: 0,
    againCount: 0
  };

  const remembered = rating === "know";
  const nextBox = remembered ? Math.min(current.box + 1, reviewIntervalsInDays.length - 1) : 0;
  const dueAt = new Date();
  dueAt.setDate(dueAt.getDate() + reviewIntervalsInDays[nextBox]);

  user.flashcards[cardId] = {
    box: nextBox,
    dueAt: dueAt.toISOString(),
    lastReviewedAt: new Date().toISOString(),
    correctCount: current.correctCount + (remembered ? 1 : 0),
    againCount: current.againCount + (remembered ? 0 : 1)
  };
  user.updatedAt = new Date().toISOString();

  writeStore(store);
  return user.flashcards[cardId];
}

export function recordQuizAttempt(userId, { lessonId, quizId, answers, score, total }) {
  const store = readStore();
  ensureUser(store, userId);

  const user = store.users[userId];
  const attempt = {
    lessonId,
    quizId,
    answers,
    score,
    total,
    attemptedAt: new Date().toISOString()
  };

  user.quizAttempts.push(attempt);
  user.updatedAt = new Date().toISOString();

  writeStore(store);
  return attempt;
}

export function resetUserProgress(userId) {
  const store = readStore();
  store.users[userId] = createUserProgress();
  writeStore(store);
  return store.users[userId];
}

function readStore() {
  if (!fs.existsSync(storageDir)) {
    fs.mkdirSync(storageDir, { recursive: true });
  }

  if (!fs.existsSync(storagePath)) {
    return { users: {} };
  }

  return JSON.parse(fs.readFileSync(storagePath, "utf8"));
}

function writeStore(store) {
  fs.writeFileSync(storagePath, `${JSON.stringify(store, null, 2)}\n`);
}

function ensureUser(store, userId) {
  store.users[userId] ||= createUserProgress();
}

function createUserProgress() {
  return {
    checklists: {},
    completedLessons: [],
    completedAt: {},
    flashcards: {},
    quizAttempts: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}
