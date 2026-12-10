import raw from "./dataset.json";
import type { Row } from "../lib/types";

export interface RawMissing { field: string; label: string; missing: number; of: number }
export interface Meta {
  extractedAtUtc: string; endpoint: string; rawTotal: number;
  windows: { year: number; reported_total: number; downloaded: number }[];
  cleaningLog: Record<string, number | string>;
  rawMissing: RawMissing[];
}
export const ROWS = raw.rows as Row[];
export const META = raw.meta as unknown as Meta;
