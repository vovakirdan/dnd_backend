import { ServerState, StateDTO } from "./types.js";

const MAX_CUSTOM_ORDER = 20;
const MIN_ID = 1;
const MAX_ID = 1_000_000;

const state: ServerState = {
  selectedIds: new Set<number>(),
  sortedByQuery: new Map<string, number[]>() // key = search context ("" for no search)
};

/** Validate an id is within [1..1_000_000] */
export function isValidId(id: number): boolean {
  return Number.isInteger(id) && id >= MIN_ID && id <= MAX_ID;
}

function normalizeContext(ctx?: string): string {
  return typeof ctx === "string" ? ctx : "";
}

export function getStateDTO(context?: string): StateDTO {
  const ctx = normalizeContext(context);
  const sorted = state.sortedByQuery.get(ctx) ?? [];
  return {
    selectedIds: Array.from(state.selectedIds),
    sortedIds: sorted.slice(0, MAX_CUSTOM_ORDER)
  };
}

/** Update selection (global) and/or sortedIds for a given context (search string). */
export function updateState(partial: Partial<StateDTO>, context?: string): StateDTO {
  const ctx = normalizeContext(context);

  if (partial.selectedIds) {
    const nextSel = new Set<number>();
    for (const n of partial.selectedIds) {
      if (!isValidId(n)) {
        throw new Error("selectedIds contains id out of range");
      }
      nextSel.add(n);
    }
    state.selectedIds = nextSel;
  }

  if (partial.sortedIds) {
    const uniq: number[] = [];
    const seen = new Set<number>();
    for (const n of partial.sortedIds) {
      if (!isValidId(n)) {
        throw new Error("sortedIds contains id out of range");
      }
      if (!seen.has(n)) {
        seen.add(n);
        uniq.push(n);
        if (uniq.length >= MAX_CUSTOM_ORDER) break;
      }
    }
    state.sortedByQuery.set(ctx, uniq.slice(0, MAX_CUSTOM_ORDER));
  }

  return getStateDTO(ctx);
}

export function currentSortedIds(context?: string): number[] {
  const ctx = normalizeContext(context);
  return (state.sortedByQuery.get(ctx) ?? []).slice(0, MAX_CUSTOM_ORDER);
}

export const Limits = {
  MIN_ID,
  MAX_ID,
  PAGE_SIZE: 20,
  MAX_CUSTOM_ORDER
};
