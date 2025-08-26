import { Item } from "./types.js";
import { Limits, isValidId } from "./state.js";

/** Parse number safely */
export function parseIntParam(v: unknown, name: string, min?: number): number {
  const n = Number(v);
  if (!Number.isFinite(n) || !Number.isInteger(n)) {
    throw new Error(`Invalid ${name} value`);
  }
  if (min !== undefined && n < min) {
    throw new Error(`Invalid ${name} value`);
  }
  return n;
}

/** Parse sortedIds from query (?sortedIds=1,2,3 or ?sortedIds=1&sortedIds=2) */
export function parseSortedIdsParam(input: unknown): number[] | undefined {
  if (input === undefined) return undefined;
  const out: number[] = [];
  const pushSafe = (s: string) => {
    if (!s) return;
    const n = Number(s);
    if (!Number.isInteger(n)) throw new Error("Invalid id in sortedIds");
    if (!isValidId(n)) throw new Error("sortedIds contains id out of range");
    out.push(n);
  };
  if (Array.isArray(input)) {
    for (const v of input) pushSafe(String(v));
  } else if (typeof input === "string") {
    for (const piece of input.split(",")) pushSafe(piece.trim());
  } else {
    throw new Error("Invalid sortedIds format");
  }
  // de-dup while preserving order; also cap to 20
  const seen = new Set<number>();
  const uniq: number[] = [];
  for (const n of out) {
    if (!seen.has(n)) {
      seen.add(n);
      uniq.push(n);
      if (uniq.length === Limits.MAX_CUSTOM_ORDER) break;
    }
  }
  return uniq;
}

/**
 * Build a page of items with ordering:
 * 1) All ids present in effectiveSorted (preserving order),
 * 2) Then the remaining ids in ascending natural order,
 * For search: only ids whose string contains `needleStr` are eligible.
 * Returns the page slice (offset/limit) and total count of eligible ids.
 */
export function computePage(
  offset: number,
  limit: number,
  effectiveSorted: number[],
  search?: string
): { page: Item[]; total: number } {
  const hasSearch = typeof search === "string" && search.length > 0;
  const sortedSet = new Set<number>(effectiveSorted);

  if (!hasSearch) {
    // Optimized path w/o string filtering
    const total = Limits.MAX_ID; // full range
    const pageIds: number[] = [];

    const pref = effectiveSorted.filter(isValidId);
    const prefLen = pref.length;

    // Case A: page falls entirely within the prefix
    if (offset < prefLen) {
      const fromPrefix = Math.min(limit, prefLen - offset);
      for (let i = 0; i < fromPrefix; i++) {
        pageIds.push(pref[offset + i]);
      }
      if (pageIds.length === limit) {
        return { page: pageIds.map(toItem), total };
      }
      // Need to continue into the "rest"
      const need = limit - pageIds.length;
      const skipInRest = 0;
      fillFromRestAscending(pageIds, need, skipInRest, sortedSet);
      return { page: pageIds.map(toItem), total };
    }

    // Case B: page starts in the "rest"
    const restOffset = offset - prefLen;
    fillFromRestAscending(pageIds, limit, restOffset, sortedSet);
    return { page: pageIds.map(toItem), total };
  }

  // With search: we must enumerate
  const needle = String(search);
  const pageIds: number[] = [];

  // 1) Filtered prefix
  const filteredPrefix = effectiveSorted.filter((id) => {
    if (!isValidId(id)) return false;
    return String(id).includes(needle);
  });

  // Count how many of prefix are before offset
  const prefixTotal = filteredPrefix.length;
  if (offset < prefixTotal) {
    const fromPrefix = Math.min(limit, prefixTotal - offset);
    for (let i = 0; i < fromPrefix; i++) {
      pageIds.push(filteredPrefix[offset + i]);
    }
  }

  // 2) Fill remainder from ascending rest (matching search & not in filteredPrefix)
  const need = limit - pageIds.length;
  const skip = Math.max(0, offset - prefixTotal);

  if (need > 0) {
    const excluded = new Set<number>(filteredPrefix);
    fillFromRestAscendingSearch(pageIds, need, skip, excluded, needle);
  }

  // Total for search = count of all ids 1..N whose string contains needle
  const total = countSearchUniverse(needle);

  return { page: pageIds.map(toItem), total };
}

function toItem(id: number): Item {
  return { id, label: String(id) };
}

/** Fill from natural ascending order, skipping any ids in `sortedSet`. */
function fillFromRestAscending(
  pageIds: number[],
  need: number,
  skipRest: number,
  sortedSet: Set<number>
) {
  // We must "skipRest" eligible ids first, then push "need" ids.
  let skipped = 0;
  for (let id = Limits.MIN_ID; id <= Limits.MAX_ID; id++) {
    if (sortedSet.has(id)) continue;
    if (skipped < skipRest) {
      skipped++;
      continue;
    }
    pageIds.push(id);
    if (pageIds.length >= need + (pageIds.length - need)) {
      // no-op; we track count differently below
    }
    if (pageIds.length >= need) break;
  }
}

/** Fill from ascending ids that contain `needle` and are not excluded. */
function fillFromRestAscendingSearch(
  pageIds: number[],
  need: number,
  skip: number,
  excluded: Set<number>,
  needle: string
) {
  let skipped = 0;
  for (let id = Limits.MIN_ID; id <= Limits.MAX_ID; id++) {
    if (excluded.has(id)) continue;
    if (!String(id).includes(needle)) continue;

    if (skipped < skip) {
      skipped++;
      continue;
    }
    pageIds.push(id);
    if (pageIds.length >= need) break;
  }
}

/** Count how many ids in [1..N] contain the substring. (Simple scan; OK for test task.) */
function countSearchUniverse(needle: string): number {
  let total = 0;
  for (let id = Limits.MIN_ID; id <= Limits.MAX_ID; id++) {
    if (String(id).includes(needle)) total++;
  }
  return total;
}
