// Independent check of one solver variant on the fixed puzzle set.
// Usage: tsx measure.ts <variant lib dir> <puzzles.json> <label>
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const [libDir, puzzlesPath, label] = process.argv.slice(2);
const solver = await import(pathToFileURL(`${libDir}/solver.ts`).href);
const hint = await import(pathToFileURL(`${libDir}/hint.ts`).href);

type P = { size: number; difficulty: string; puzzle: number[][]; solution: number[][] };
const puzzles: P[] = JSON.parse(readFileSync(puzzlesPath, "utf8"));
const clone = (b: number[][]) => b.map((r) => [...r]);

const groups: Record<string, { n: number; solved: number; usesNew: number }> = {};
let wrongPlacements = 0;
let crashed = 0;
let hintSteps = 0, hintReveals = 0, hintMentionsXwing = 0;
const t0 = performance.now();

for (const p of puzzles) {
  const key = `${p.size}x${p.size} ${p.difficulty}`;
  const g = (groups[key] ??= { n: 0, solved: 0, usesNew: 0 });
  g.n++;
  try {
    const before = clone(p.puzzle);
    const result = solver.solveLogically(p.puzzle);
    if (JSON.stringify(before) !== JSON.stringify(p.puzzle)) crashed++; // mutated input
    for (const s of result.steps) if (s.digit !== p.solution[s.row][s.col]) wrongPlacements++;
    if (result.solved) {
      if (JSON.stringify(result.values) === JSON.stringify(p.solution)) g.solved++;
      else wrongPlacements++;
    }
    if (result.techniques.some((t: string) => !["nakedSingle", "hiddenSingle", "nakedPair"].includes(t))) {
      g.usesNew++;
    }
  } catch {
    crashed++;
  }

  // The Hint button path on 9x9 hard: press Hint until the board is full.
  if (p.size === 9 && p.difficulty === "hard") {
    const values = clone(p.puzzle);
    for (let guard = 0; guard < 100; guard++) {
      const plan = hint.planHint(values, p.solution);
      if (!plan) break;
      if (plan.kind === "step") {
        hintSteps++;
        if (plan.digit !== p.solution[plan.row][plan.col]) wrongPlacements++;
        if (/x-?wing/i.test(plan.text)) hintMentionsXwing++;
      } else if (plan.kind === "reveal") hintReveals++;
      values[plan.row][plan.col] = p.solution[plan.row][plan.col];
    }
  }
}

console.log(JSON.stringify({
  label,
  groups,
  wrongPlacements,
  crashedOrMutated: crashed,
  hint9hard: { steps: hintSteps, reveals: hintReveals, stepsMentioningXwing: hintMentionsXwing },
  ms: Math.round(performance.now() - t0),
}));
