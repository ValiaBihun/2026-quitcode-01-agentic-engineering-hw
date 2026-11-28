// Generates one fixed puzzle set with the main tree's generator, so the
// baseline and both A/B variants are measured on exactly the same puzzles.
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const [libDir, out] = process.argv.slice(2);
const { generatePuzzle } = await import(pathToFileURL(`${libDir}/sudoku.ts`).href);

const sets = [
  { size: 9, difficulty: "hard", count: 300 },
  { size: 9, difficulty: "medium", count: 200 },
  { size: 6, difficulty: "hard", count: 200 },
];
const puzzles = [];
for (const s of sets) {
  for (let i = 0; i < s.count; i++) {
    const { puzzle, solution } = generatePuzzle(s.difficulty, s.size);
    puzzles.push({ size: s.size, difficulty: s.difficulty, puzzle, solution });
  }
}
writeFileSync(out, JSON.stringify(puzzles));
console.log(`wrote ${puzzles.length} puzzles`);
