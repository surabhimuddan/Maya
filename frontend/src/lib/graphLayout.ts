import type { ID, KnowledgeMap } from "../types/api";

/** Layered layout: depth = longest prerequisite chain. Deterministic, no layout library. */
export function layoutConcepts(map: KnowledgeMap): Map<ID, { x: number; y: number }> {
  const depth = new Map<ID, number>();
  const incoming = new Map<ID, ID[]>();
  for (const e of map.edges) incoming.set(e.target, [...(incoming.get(e.target) ?? []), e.source]);
  const visit = (id: ID, seen: Set<ID>): number => {
    if (depth.has(id)) return depth.get(id)!;
    if (seen.has(id)) return 0; // cycle guard
    seen.add(id);
    const parents = incoming.get(id) ?? [];
    const d = parents.length ? Math.max(...parents.map((p) => visit(p, seen) + 1)) : 0;
    depth.set(id, d);
    return d;
  };
  map.nodes.forEach((n) => visit(n.id, new Set()));
  const columns = new Map<number, ID[]>();
  map.nodes.forEach((n) => {
    const d = depth.get(n.id) ?? 0;
    columns.set(d, [...(columns.get(d) ?? []), n.id]);
  });
  const pos = new Map<ID, { x: number; y: number }>();
  for (const [d, ids] of columns) ids.forEach((id, i) => pos.set(id, { x: d * 250, y: i * 110 }));
  return pos;
}
