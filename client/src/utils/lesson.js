export function formatSourceLabel(source) {
  const fileName = source.file.split("/").pop();
  const pageLabel = source.pages
    ? `pages ${source.pages}`
    : source.pagesIndexed
      ? `${source.pagesIndexed} pages indexed`
      : "source";
  const timestamp = source.timestamp ? ` · ${source.timestamp}` : "";
  return `${fileName} · ${pageLabel}${timestamp}`;
}

export function getChecklistState(progress, lessonId) {
  return progress?.raw?.checklists?.[lessonId] || {};
}

export function isLessonComplete(progress, lessonId) {
  return progress?.raw?.completedLessons?.includes(lessonId);
}

export function getLevelProgress(progress, levelId) {
  return progress?.levels?.find((level) => level.id === levelId);
}
