import express from "express";
import cors from "cors";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  getChapter,
  getChapterSummaries,
  getDay,
  getLevel,
  getLevelSummary,
  getLevels,
  getMetadata,
  reloadContent
} from "./contentRepository.js";
import {
  decorateCardsWithProgress,
  generateFlashcardsForLevel,
  generateFlashcardsForLesson
} from "./flashcards.js";
import {
  getProgressSummary,
  getUserProgress,
  markLessonComplete,
  recordQuizAttempt,
  resetUserProgress,
  reviewFlashcard,
  updateChecklist
} from "./progressStore.js";
import { getSourceIndex } from "./sourceRepository.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const clientDist = path.join(rootDir, "client", "dist");
const app = express();
const port = Number(process.env.PORT || 4000);

app.use(cors());
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_request, response) => {
  response.json({
    ok: true,
    service: "german-a1-a2-learning-platform",
    generatedAt: new Date().toISOString()
  });
});

app.get("/api/metadata", (_request, response) => {
  response.json(getMetadata());
});

app.get("/api/sources", (_request, response) => {
  response.json(getSourceIndex());
});

app.get("/api/sources/:levelId", (request, response) => {
  response.json(getSourceIndex(request.params.levelId));
});

app.post("/api/admin/reload", (_request, response) => {
  response.json({
    reloaded: true,
    metadata: reloadContent().metadata
  });
});

app.get("/api/levels", (request, response) => {
  response.json({
    levels: getLevels({ includeDays: request.query.includeDays === "true" })
  });
});

app.get("/api/levels/:levelId", (request, response, next) => {
  const level = getLevelSummary(request.params.levelId);
  if (!level) return next(notFound("Level not found"));
  response.json({ level });
});

app.get("/api/levels/:levelId/days", (request, response, next) => {
  const level = getLevelSummary(request.params.levelId, { includeDays: true });
  if (!level) return next(notFound("Level not found"));
  response.json({ days: level.days });
});

app.get("/api/levels/:levelId/days/:dayNumber", (request, response, next) => {
  const lesson = getDay(request.params.levelId, request.params.dayNumber);
  if (!lesson) return next(notFound("Lesson not found"));

  response.json({
    lesson,
    flashcards: generateFlashcardsForLesson(lesson),
    quiz: lesson.quiz
  });
});

app.get("/api/levels/:levelId/chapters", (request, response, next) => {
  const chapters = getChapterSummaries(request.params.levelId);
  if (!chapters) return next(notFound("Level not found"));
  response.json({ chapters });
});

app.get("/api/levels/:levelId/chapters/:chapterId", (request, response, next) => {
  const chapter = getChapter(request.params.levelId, request.params.chapterId);
  if (!chapter) return next(notFound("Chapter not found"));
  response.json({
    chapter,
    flashcards: generateFlashcardsForLesson(chapter),
    quiz: chapter.quiz || []
  });
});

app.get("/api/levels/:levelId/flashcards", (request, response, next) => {
  const level = getLevel(request.params.levelId);
  if (!level) return next(notFound("Level not found"));

  const userId = String(request.query.userId || getMetadata().defaultUserId);
  const progress = getUserProgress(userId);
  const cards = generateFlashcardsForLevel(request.params.levelId, {
    day: request.query.day,
    chapterId: request.query.chapterId
  });

  response.json({
    cards: decorateCardsWithProgress(cards, progress, {
      dueOnly: request.query.dueOnly === "true"
    })
  });
});

app.get("/api/levels/:levelId/quizzes", (request, response, next) => {
  const level = getLevel(request.params.levelId);
  if (!level) return next(notFound("Level not found"));

  const quizModules = Array.isArray(level.days) && level.days.length > 0
    ? level.days.filter((lesson) => !request.query.day || lesson.day === Number(request.query.day))
    : (level.chapters || []).filter((chapter) => !request.query.chapterId || chapter.id === request.query.chapterId);

  const quizzes = quizModules.map((lesson) => ({
    lessonId: lesson.id,
    day: lesson.day || lesson.number,
    chapterId: lesson.chapterId || lesson.id,
    chapter: lesson.number || lesson.day,
    title: lesson.title,
    quiz: lesson.quiz || []
  }));

  response.json({ quizzes });
});

app.get("/api/progress/:userId", (request, response) => {
  response.json(getProgressSummary(request.params.userId));
});

app.put("/api/progress/:userId/checklist", (request, response, next) => {
  const { lessonId, taskId, done } = request.body || {};
  if (!lessonId || !taskId) return next(badRequest("lessonId and taskId are required"));

  updateChecklist(request.params.userId, { lessonId, taskId, done });
  response.json(getProgressSummary(request.params.userId));
});

app.post("/api/progress/:userId/lessons/:lessonId/complete", (request, response, next) => {
  try {
    markLessonComplete(request.params.userId, request.params.lessonId);
    response.json(getProgressSummary(request.params.userId));
  } catch (error) {
    next(error);
  }
});

app.post("/api/progress/:userId/chapters/:chapterId/complete", (request, response, next) => {
  try {
    markLessonComplete(request.params.userId, request.params.chapterId);
    response.json(getProgressSummary(request.params.userId));
  } catch (error) {
    next(error);
  }
});

app.post("/api/progress/:userId/flashcards/:cardId/review", (request, response, next) => {
  const { rating } = request.body || {};
  if (!["again", "know"].includes(rating)) {
    return next(badRequest("rating must be either again or know"));
  }

  const review = reviewFlashcard(request.params.userId, request.params.cardId, rating);
  response.json({ review });
});

app.post("/api/progress/:userId/quizzes/:quizId/attempt", (request, response, next) => {
  const { lessonId, answers, score, total } = request.body || {};
  if (!lessonId || !Array.isArray(answers)) {
    return next(badRequest("lessonId and answers are required"));
  }

  const attempt = recordQuizAttempt(request.params.userId, {
    lessonId,
    quizId: request.params.quizId,
    answers,
    score: Number(score || 0),
    total: Number(total || answers.length)
  });

  response.status(201).json({ attempt });
});

app.post("/api/progress/:userId/reset", (request, response) => {
  resetUserProgress(request.params.userId);
  response.json(getProgressSummary(request.params.userId));
});

if (!process.env.VERCEL && fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get("*", (_request, response) => {
    response.sendFile(path.join(clientDist, "index.html"));
  });
}

app.use((error, _request, response, _next) => {
  const status = error.status || 500;
  response.status(status).json({
    error: {
      message: error.message || "Unexpected server error",
      status
    }
  });
});

if (!process.env.VERCEL) {
  app.listen(port, () => {
    console.log(`German learning API running at http://localhost:${port}`);
  });
}

export default app;

function notFound(message) {
  const error = new Error(message);
  error.status = 404;
  return error;
}

function badRequest(message) {
  const error = new Error(message);
  error.status = 400;
  return error;
}
