import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const fullDataPath = path.join(rootDir, "data", "course.full.json");
const seedDataPath = path.join(rootDir, "data", "course.seed.json");

let cachedContent;

export function loadContent() {
  if (!cachedContent) {
    const dataPath = fs.existsSync(fullDataPath) ? fullDataPath : seedDataPath;
    const raw = fs.readFileSync(dataPath, "utf8");
    cachedContent = JSON.parse(raw);
  }

  return cachedContent;
}

export function reloadContent() {
  cachedContent = undefined;
  return loadContent();
}

export function getLevels({ includeDays = false } = {}) {
  const content = loadContent();

  return content.levels.map((level) => {
    const chapters = getLevelChapters(level);
    const chapterSummaries = (level.chapters || chapters).map(summarizeChapter);
    const moduleSummaries = chapters.map(summarizeChapter);
    const totalVocabulary = chapters.reduce(
      (sum, chapter) => sum + countUniqueFlashcardItems(chapter),
      0
    );

    return {
      id: level.id,
      label: level.label,
      title: level.title,
      description: level.description,
      targetDays: level.targetDays || level.chapterCount,
      recommendedPace: level.recommendedPace,
      sourceFiles: level.sourceFiles,
      chapterCount: (level.chapters || chapters).length,
      dayCount: chapters.length,
      totalVocabulary,
      chapters: chapterSummaries,
      ...(includeDays ? { days: moduleSummaries, modules: moduleSummaries } : {})
    };
  });
}

export function getLevelSummary(levelId, options = {}) {
  const normalizedId = normalizeLevelId(levelId);
  return getLevels(options).find((level) => level.id === normalizedId);
}

export function getLevel(levelId) {
  const normalizedId = normalizeLevelId(levelId);
  const content = loadContent();
  return content.levels.find((level) => level.id === normalizedId);
}

export function getDay(levelId, dayNumber) {
  const level = getLevel(levelId);
  if (!level) return undefined;

  const chapters = getLevelChapters(level);
  return chapters.find((chapter) => chapter.day === Number(dayNumber) || chapter.number === Number(dayNumber));
}

export function getLessonById(lessonId) {
  const content = loadContent();
  for (const level of content.levels) {
    const lesson = getLevelChapters(level).find((day) => day.id === lessonId);
    if (lesson) return { level, lesson };
  }

  return undefined;
}

export function getChapter(levelId, chapterId) {
  const level = getLevel(levelId);
  if (!level) return undefined;

  const chapter = (level.chapters || []).find((item) => item.id === chapterId || String(item.number) === String(chapterId));
  if (!chapter) return undefined;

  const days = level.days?.filter((day) => day.chapterId === chapter.id) || [];
  return days.length > 0 ? { ...chapter, days } : chapter;
}

export function getChapterSummaries(levelId) {
  const level = getLevel(levelId);
  if (!level) return undefined;
  return (level.chapters || getLevelChapters(level)).map(summarizeChapter);
}

export function getMetadata() {
  return loadContent().metadata;
}

function normalizeLevelId(levelId) {
  return String(levelId || "").trim().toLowerCase();
}

function getLevelChapters(level) {
  if (Array.isArray(level.days) && level.days.length > 0) return level.days;
  return level.chapters.map((chapter) => ({
    ...chapter,
    day: chapter.number,
    chapterId: chapter.id,
    focus: chapter.summary,
    durationMinutes: chapter.durationMinutes || 0
  }));
}

function summarizeChapter(chapter) {
  return {
    id: chapter.id,
    level: chapter.level,
    day: chapter.day || chapter.number,
    number: chapter.number || chapter.day,
    chapterId: chapter.chapterId || chapter.id,
    title: chapter.title,
    focus: chapter.focus || chapter.summary,
    summary: chapter.summary || chapter.focus,
    timestampStart: chapter.timestampStart,
    timestampEnd: chapter.timestampEnd,
    timestamp: chapter.timestamp,
    durationMinutes: chapter.durationMinutes || 0,
    sourceRefs: chapter.sourceRefs,
    sourceCoverage: chapter.sourceCoverage,
    flashcardCount: countUniqueFlashcardItems(chapter),
    exerciseCount: chapter.exercises?.length || 0,
    quizCount: chapter.quiz?.length || 0
  };
}

function countUniqueFlashcardItems(chapter) {
  const seen = new Set();
  for (const item of [...(chapter.vocabulary || []), ...(chapter.phrases || [])]) {
    const front = normalizeCardSide(item.de);
    const back = normalizeCardSide(item.en);
    if (!front || !back) continue;
    seen.add(`${front}::${back}`);
  }
  return seen.size;
}

function normalizeCardSide(value) {
  return String(value || "").trim().toLowerCase();
}
