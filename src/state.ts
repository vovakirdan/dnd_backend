import { ServerState, StateDTO } from "./types.js";

const MAX_CUSTOM_ORDER = 20;
const MIN_ID = 1;
const MAX_ID = 1_000_000;

const state: ServerState = {
  selectedIds: new Set<number>(),
  sortedIds: []
};

/** Validate an id is within [1..1_000_000] */
export function isValidId(id: number): boolean {
  return Number.isInteger(id) && id >= MIN_ID && id <= MAX_ID;
}

export function getStateDTO(): StateDTO {
  return {
    selectedIds: Array.from(state.selectedIds),
    sortedIds: state.sortedIds.slice(0, MAX_CUSTOM_ORDER)
  };
}

/** Merge-update both fields if passed. */
export function updateState(partial: Partial<StateDTO>): StateDTO {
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
      }
      if (uniq.length >= MAX_CUSTOM_ORDER) break;
    }
    state.sortedIds = uniq.slice(0, MAX_CUSTOM_ORDER);
  }

  return getStateDTO();
}

export function currentSortedIds(): number[] {
  return state.sortedIds.slice(0, MAX_CUSTOM_ORDER);
}

export const Limits = {
  MIN_ID,
  MAX_ID,
  PAGE_SIZE: 20,
  MAX_CUSTOM_ORDER
};
