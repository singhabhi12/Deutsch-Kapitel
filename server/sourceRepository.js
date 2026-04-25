import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getMetadata } from "./contentRepository.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const sourceIndexPath = path.join(rootDir, "data", "generated", "source-index.json");

export function getSourceIndex(levelId) {
  if (!fs.existsSync(sourceIndexPath)) {
    const metadata = getMetadata();
    return {
      generated: false,
      message: "Run npm run ingest:sources to generate source excerpts.",
      sources: metadata.sourceFiles.map((file) => ({ file }))
    };
  }

  const index = JSON.parse(fs.readFileSync(sourceIndexPath, "utf8"));
  const normalizedLevel = levelId ? String(levelId).toLowerCase() : null;
  const sources = normalizedLevel
    ? index.sources.filter((source) => source.level === normalizedLevel)
    : index.sources;

  return {
    generated: true,
    generatedAt: index.generatedAt,
    maxPagesPerSource: index.maxPagesPerSource,
    excerptChars: index.excerptChars,
    sources
  };
}
