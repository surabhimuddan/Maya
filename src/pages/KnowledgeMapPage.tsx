import { Background, Controls, Handle, MarkerType, Position, ReactFlow, type Edge, type Node, type NodeProps } from "@xyflow/react";
import { CircleCheck, CircleDashed, CircleDot, TriangleAlert } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { RecommendationList } from "../components/RecommendationList";
import { Badge, EmptyState, ErrorState, EvidenceBadge, LoadingState, PageHeader, SectionTitle } from "../components/ui";
import { useAsync } from "../hooks/useAsync";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { useStartActions } from "../hooks/useStartActions";
import { CONCEPT_STATUS_LABEL, formatPercent, MIN_EVIDENCE } from "../lib/format";
import { useApi } from "../services/ApiContext";
import { layoutConcepts } from "../lib/graphLayout";
import type { ConceptNode, ConceptStatus, ID } from "../types/api";

const STATUS_STYLE: Record<ConceptStatus, { border: string; bg: string; icon: typeof CircleCheck; tone: "good" | "warn" | "bad" | "neutral" }> = {
  demonstrated: { border: "border-good", bg: "bg-good-bg", icon: CircleCheck, tone: "good" },
  developing: { border: "border-warn", bg: "bg-warn-bg", icon: CircleDot, tone: "warn" },
  needs_practice: { border: "border-bad", bg: "bg-bad-bg", icon: TriangleAlert, tone: "bad" },
  unassessed: { border: "border-dashed border-line-strong", bg: "bg-surface", icon: CircleDashed, tone: "neutral" },
};

type ConceptNodeData = { concept: ConceptNode; selected: boolean };

function ConceptNodeView({ data }: NodeProps<Node<ConceptNodeData>>) {
  const { concept, selected } = data;
  const s = STATUS_STYLE[concept.status];
  const Icon = s.icon;
  return (
    <div className={`w-52 rounded-xl border-2 px-3 py-2 text-left shadow-sm ${s.border} ${s.bg} ${selected ? "ring-4 ring-accent-300" : ""}`}>
      <Handle type="target" position={Position.Left} className="!bg-line-strong" />
      <div className="flex items-start gap-1.5">
        <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span className="text-sm leading-tight font-medium text-ink">{concept.label}</span>
      </div>
      <div className="mt-1 text-[11px] text-ink-soft">
        {CONCEPT_STATUS_LABEL[concept.status]}
        {concept.sample_count > 0 && ` · ${formatPercent(concept.accuracy)} · n=${concept.sample_count}`}
      </div>
      <Handle type="source" position={Position.Right} className="!bg-line-strong" />
    </div>
  );
}

const nodeTypes = { concept: ConceptNodeView };

export function KnowledgeMapPage() {
  useDocumentTitle("Knowledge map");
  const api = useApi();
  const topics = useAsync(() => api.listTopics(), [api]);
  const [topicId, setTopicId] = useState<string>("");
  const map = useAsync(() => api.getKnowledgeMap(topicId || undefined), [api, topicId]);
  const dashboard = useAsync(() => api.getDashboard(), [api]);
  const [selectedId, setSelectedId] = useState<ID | null>(null);
  const actions = useStartActions();

  const { nodes, edges } = useMemo(() => {
    if (map.status !== "success") return { nodes: [] as Node<ConceptNodeData>[], edges: [] as Edge[] };
    const pos = layoutConcepts(map.data);
    return {
      nodes: map.data.nodes.map<Node<ConceptNodeData>>((c) => ({
        id: c.id,
        type: "concept",
        position: pos.get(c.id) ?? { x: 0, y: 0 },
        data: { concept: c, selected: c.id === selectedId },
        draggable: false,
        ariaLabel: `${c.label}: ${CONCEPT_STATUS_LABEL[c.status]}`,
      })),
      edges: map.data.edges.map<Edge>((e) => ({
        id: `${e.source}->${e.target}`,
        source: e.source,
        target: e.target,
        markerEnd: { type: MarkerType.ArrowClosed, width: 16, height: 16, color: "#8f8ca8" },
        style: { stroke: "#8f8ca8", strokeWidth: 1.5 },
      })),
    };
  }, [map, selectedId]);

  if (map.status === "error") {
    return (
      <>
        <PageHeader title="Knowledge map" />
        <ErrorState error={map.error} onRetry={map.reload} />
      </>
    );
  }

  const data = map.status === "success" ? map.data : null;
  const selected = data?.nodes.find((n) => n.id === selectedId) ?? null;
  const labelOf = (id: ID) => data?.nodes.find((n) => n.id === id)?.label ?? id;
  const prereqs = selected ? (data?.edges.filter((e) => e.target === selected.id).map((e) => e.source) ?? []) : [];
  const dependents = selected ? (data?.edges.filter((e) => e.source === selected.id).map((e) => e.target) ?? []) : [];
  const practice = selected && dashboard.status === "success" ? dashboard.data.recommendations.filter((r) => r.concept_id === selected.id) : [];

  return (
    <>
      <PageHeader
        title="Knowledge map"
        description="Concepts and their prerequisites. Arrows point from a prerequisite to the concept that builds on it."
        actions={
          topics.status === "success" ? (
            <div>
              <label htmlFor="map-topic" className="sr-only">
                Topic
              </label>
              <select id="map-topic" className="input" value={topicId} onChange={(e) => { setTopicId(e.target.value); setSelectedId(null); }}>
                <option value="">All topics</option>
                {topics.data.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null
        }
      />

      <ul className="mb-4 flex flex-wrap gap-2 text-xs" aria-label="Legend">
        {(Object.keys(STATUS_STYLE) as ConceptStatus[]).map((s) => {
          const Icon = STATUS_STYLE[s].icon;
          return (
            <li key={s}>
              <Badge tone={STATUS_STYLE[s].tone}>
                <Icon className="size-3.5" aria-hidden /> {CONCEPT_STATUS_LABEL[s]}
              </Badge>
            </li>
          );
        })}
        <li className="text-ink-faint">Low-evidence nodes (fewer than {MIN_EVIDENCE} answers) are marked in the list.</li>
      </ul>

      {!data ? (
        <LoadingState label="Loading map…" />
      ) : data.nodes.length === 0 ? (
        <EmptyState title="No concepts for this topic yet" />
      ) : (
        <div className="grid gap-6 xl:grid-cols-3">
          <div className="card h-[460px] overflow-hidden p-0 xl:col-span-2" role="region" aria-label="Interactive concept graph. Use the zoom controls or the concept list below.">
            <ReactFlow
              nodes={nodes}
              edges={edges}
              nodeTypes={nodeTypes}
              fitView
              fitViewOptions={{ padding: 0.15 }}
              minZoom={0.3}
              maxZoom={1.75}
              nodesConnectable={false}
              nodesDraggable={false}
              onNodeClick={(_, n) => setSelectedId(n.id)}
            >
              <Background gap={20} color="#e5e4ee" />
              <Controls showInteractive={false} />
            </ReactFlow>
          </div>

          <aside className="card xl:row-span-2" aria-labelledby="detail-title" aria-live="polite">
            {selected ? (
              <>
                <p className="eyebrow">Selected concept</p>
                <h2 id="detail-title" className="mt-1 text-lg font-semibold">
                  {selected.label}
                </h2>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Badge tone={STATUS_STYLE[selected.status].tone}>{CONCEPT_STATUS_LABEL[selected.status]}</Badge>
                  <EvidenceBadge count={selected.sample_count} />
                </div>
                <p className="mt-3 text-sm">
                  {selected.sample_count === 0
                    ? "No evidence yet — this concept has not been assessed. That says nothing about how well you know it."
                    : `${formatPercent(selected.accuracy)} accuracy across ${selected.sample_count} scored answer${selected.sample_count === 1 ? "" : "s"}.`}
                </p>
                <h3 className="mt-4 text-sm font-semibold">Builds on</h3>
                <ConceptLinks ids={prereqs} labelOf={labelOf} onSelect={setSelectedId} empty="No prerequisites in this map." />
                <h3 className="mt-3 text-sm font-semibold">Leads to</h3>
                <ConceptLinks ids={dependents} labelOf={labelOf} onSelect={setSelectedId} empty="Nothing builds on this in the current map." />
                <h3 className="mt-4 mb-2 text-sm font-semibold">Relevant practice</h3>
                {practice.length ? (
                  <RecommendationList recommendations={practice} onStart={actions.startPractice} pendingId={actions.pendingId} />
                ) : (
                  <p className="text-sm text-ink-soft">
                    No targeted practice is recommended for this concept right now. <Link className="text-accent-700 hover:underline" to="/assessments/new">Start an assessment</Link> to gather evidence.
                  </p>
                )}
                {actions.error ? <div className="mt-3"><ErrorState error={actions.error} compact onRetry={actions.clearError} /></div> : null}
              </>
            ) : (
              <>
                <h2 id="detail-title" className="text-lg font-semibold">
                  Concept details
                </h2>
                <p className="mt-2 text-sm text-ink-soft">Select a concept in the map or the list to see its evidence, related concepts and practice.</p>
              </>
            )}
          </aside>

          <section className="card xl:col-span-2" aria-labelledby="list-title">
            <SectionTitle id="list-title" description="The same map as an accessible list.">
              Concept list
            </SectionTitle>
            <ul className="grid gap-2 sm:grid-cols-2">
              {data.nodes.map((n) => {
                const Icon = STATUS_STYLE[n.status].icon;
                const pre = data.edges.filter((e) => e.target === n.id).map((e) => labelOf(e.source));
                return (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(n.id)}
                      aria-pressed={selectedId === n.id}
                      className={`w-full rounded-xl border p-3 text-left transition-colors ${selectedId === n.id ? "border-accent-500 bg-accent-50" : "border-line hover:border-line-strong"}`}
                    >
                      <span className="flex items-center gap-2 font-medium">
                        <Icon className="size-4 shrink-0" aria-hidden /> {n.label}
                      </span>
                      <span className="mt-1 block text-xs text-ink-soft">
                        {CONCEPT_STATUS_LABEL[n.status]}
                        {n.sample_count > 0 && ` · ${formatPercent(n.accuracy)} · n = ${n.sample_count}${n.sample_count < MIN_EVIDENCE ? " (limited evidence)" : ""}`}
                      </span>
                      {pre.length > 0 && <span className="mt-0.5 block text-xs text-ink-faint">Prerequisites: {pre.join(", ")}</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      )}
    </>
  );
}

function ConceptLinks({ ids, labelOf, onSelect, empty }: { ids: ID[]; labelOf: (id: ID) => string; onSelect: (id: ID) => void; empty: string }) {
  if (!ids.length) return <p className="mt-1 text-sm text-ink-soft">{empty}</p>;
  return (
    <ul className="mt-1 flex flex-wrap gap-1.5">
      {ids.map((id) => (
        <li key={id}>
          <button type="button" className="rounded-full border border-line-strong px-2.5 py-0.5 text-xs hover:bg-accent-50" onClick={() => onSelect(id)}>
            {labelOf(id)}
          </button>
        </li>
      ))}
    </ul>
  );
}
