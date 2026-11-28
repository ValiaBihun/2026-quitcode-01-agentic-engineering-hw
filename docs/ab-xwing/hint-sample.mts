// Shows what the Hint button returns on the first X-wing step and on the
// first "reveal" fallback, for one variant, on the fixed puzzle set.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const [libDir, puzzlesPath, label] = process.argv.slice(2);
const hint = await import(pathToFileURL(`${libDir}/hint.ts`).href);
const puzzles = JSON.parse(readFileSync(puzzlesPath, "utf8"));

let xwing: unknown = null;
let reveal: unknown = null;
const techniques = new Map<string, number>();
for (const p of puzzles) {
  if (p.size !== 9 || p.difficulty !== "hard") continue;
  const values = p.puzzle.map((r: number[]) => [...r]);
  for (let guard = 0; guard < 100; guard++) {
    const plan = hint.planHint(values, p.solution);
    if (!plan) break;
    if (plan.kind === "step" && /x-?wing/i.test(plan.text)) {
      techniques.set(plan.technique, (techniques.get(plan.technique) ?? 0) + 1);
      xwing ??= { technique: plan.technique, text: plan.text };
    }
    if (plan.kind === "reveal") reveal ??= plan.text;
    values[plan.row][plan.col] = p.solution[plan.row][plan.col];
  }
}
console.log(JSON.stringify({ label, xwingStepTechniques: Object.fromEntries(techniques), xwing, reveal }, null, 1));
