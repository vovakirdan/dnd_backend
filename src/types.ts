export type Item = {
  id: number;       // 1..1_000_000
  label: string;    // stringified id
};

export type ServerState = {
  selectedIds: Set<number>;              // global selection
  sortedByQuery: Map<string, number[]>;  // per-search custom order, max 20 per key
};

export type StateDTO = {
  selectedIds: number[];
  sortedIds: number[];
};

export type ItemsResponse = {
  items: Item[];
  total: number; // total size of the (possibly filtered) collection
};
