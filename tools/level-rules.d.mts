export type ShipKind = "sloop" | "cutter" | "galleon" | "phantom" | "captain";
export type Look = "dusk" | "midnight" | "mist" | "harvest" | "aurora";
export interface Wave {
  ships: Partial<Record<ShipKind, number>>;
  every: number;
  speed: number;
  spread: number;
  coins: number;
  boats: number;
}
export interface Level {
  id: string;
  name: string;
  note: string;
  look: Look;
  seed: number;
  lamps: number;
  beam: { width: number; turn: number };
  horn: number;
  waves: Wave[];
}
export interface LevelEntry { id: string; name: string; note: string }
export const SHIP_KINDS: ShipKind[];
export const LOOKS: Look[];
export const RANGES: Record<string, [number, number]>;
export function countTasks(level: Level): number;
export function countCoins(level: Level): number;
export function countShips(wave: Wave): number;
export function checkLevel(level: unknown, expectedId?: string): string[];
export function readIndex(index: unknown): LevelEntry[];
