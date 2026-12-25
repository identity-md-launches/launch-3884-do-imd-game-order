import { checkLevel, readIndex, type Level, type LevelEntry } from "../tools/level-rules.mjs";

const read = async (name: string): Promise<unknown> => {
  const answer = await fetch(`./levels/${name}.json`);
  if (!answer.ok) throw new Error(`levels/${name}.json answered ${answer.status}`);
  return answer.json();
};
const kept = new Map<string, Level>();

export const loadIndex = async (): Promise<LevelEntry[]> => readIndex(await read("index"));

/** The level, or null when its file is missing or does not pass the shared check. */
export async function loadLevel(id: string): Promise<Level | null> {
  const known = kept.get(id);
  if (known) return known;
  try {
    const level = await read(id);
    const problems = checkLevel(level, id);
    if (problems.length) { console.warn(`Level ${id} skipped:`, problems); return null; }
    kept.set(id, level as Level);
    return level as Level;
  } catch (error) { console.warn(`Level ${id} skipped:`, error); return null; }
}
