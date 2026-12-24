import type {
  WorkflowDefinition,
  WorkflowNode,
} from "@/modules/workflows/definitions/workflow.types";

const START_X = 100;
const START_Y = 120;
const COLUMN_GAP = 300;
const ROW_GAP = 160;

/**
 * Assigns deterministic left-to-right topological positions to workflow nodes
 * so generated or imported graphs render cleanly without overlapping.
 */
export function layoutWorkflowNodes(
  workflow: WorkflowDefinition,
): WorkflowDefinition {
  if (workflow.nodes.length === 0) {
    return workflow;
  }

  const incomingCount = new Map<string, number>();
  const adjacency = new Map<string, string[]>();

  for (const node of workflow.nodes) {
    incomingCount.set(node.id, 0);
    adjacency.set(node.id, []);
  }

  for (const edge of workflow.edges) {
    if (adjacency.has(edge.source) && incomingCount.has(edge.target)) {
      adjacency.get(edge.source)!.push(edge.target);
      incomingCount.set(edge.target, (incomingCount.get(edge.target) ?? 0) + 1);
    }
  }

  // Seed BFS with trigger nodes first, then any remaining zero-indegree roots.
  const depthMap = new Map<string, number>();
  const queue: string[] = [];

  const roots = workflow.nodes
    .filter((node) => (incomingCount.get(node.id) ?? 0) === 0)
    .sort((a, b) => {
      if (a.type === "trigger" && b.type !== "trigger") return -1;
      if (a.type !== "trigger" && b.type === "trigger") return 1;
      return 0;
    });

  for (const root of roots) {
    depthMap.set(root.id, 0);
    queue.push(root.id);
  }

  while (queue.length > 0) {
    const currentId = queue.shift()!;
    const currentDepth = depthMap.get(currentId) ?? 0;

    for (const targetId of adjacency.get(currentId) ?? []) {
      const nextDepth = currentDepth + 1;
      const prevDepth = depthMap.get(targetId);

      if (prevDepth === undefined || nextDepth > prevDepth) {
        depthMap.set(targetId, nextDepth);
        queue.push(targetId);
      }
    }
  }

  // Group nodes by depth column, preserving original order within each column.
  const columns = new Map<number, WorkflowNode[]>();
  for (const node of workflow.nodes) {
    const depth = depthMap.get(node.id) ?? 0;
    const list = columns.get(depth) ?? [];
    list.push(node);
    columns.set(depth, list);
  }

  const positionById = new Map<string, { x: number; y: number }>();
  for (const [depth, colNodes] of columns.entries()) {
    const totalHeight = (colNodes.length - 1) * ROW_GAP;
    const baseY = START_Y - Math.round(totalHeight / 2);

    colNodes.forEach((node, rowIndex) => {
      positionById.set(node.id, {
        x: START_X + depth * COLUMN_GAP,
        y: Math.max(40, baseY + rowIndex * ROW_GAP),
      });
    });
  }

  return {
    ...workflow,
    nodes: workflow.nodes.map((node) => ({
      ...node,
      position: positionById.get(node.id) ?? node.position ?? { x: START_X, y: START_Y },
    })),
  };
}
