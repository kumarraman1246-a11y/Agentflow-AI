"use client";

import {
  addEdge,
  type Connection,
  type Edge,
  type OnEdgesChange,
  type OnNodesChange,
} from "@xyflow/react";
import { useCallback, useMemo, useState } from "react";
import { toast } from "sonner";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import {
  executeWorkflowDefinition,
  saveWorkflowDefinition,
  testWorkflowDefinition,
} from "@/modules/workflows/store/workflows.slice";

import { validateWorkflowDefinition } from "@/modules/workflows/definitions/workflow-validation";
import type {
  WorkflowDefinition,
  WorkflowNodeType,
} from "@/modules/workflows/definitions/workflow.types";
import type { DryRunWorkflowResult } from "@/modules/workflows/engine/workflow-dry-run.service";

import {
  toReactFlowGraph,
  toWorkflowDefinition,
} from "../adapters/workflow-editor.adapter";
import type {
  EditorValidationState,
  WorkflowCanvasEdge,
  WorkflowCanvasNode,
  WorkflowCanvasNodeData,
  WorkflowMetadataState,
} from "../types/editor.types";
import { getNodeTemplate } from "../utils/node-templates";

function decorateEdge(connection: Connection): WorkflowCanvasEdge {
  const id = `edge-${connection.source}-${connection.sourceHandle ?? "out"}-${connection.target}-${Date.now()}`;
  if (connection.sourceHandle === "true") {
    return {
      ...connection,
      id,
      label: "True",
      style: { stroke: "#16a34a", strokeWidth: 2 },
      labelStyle: { fill: "#15803d", fontWeight: 600, fontSize: 11 },
    };
  }
  if (connection.sourceHandle === "false") {
    return {
      ...connection,
      id,
      label: "False",
      style: { stroke: "#dc2626", strokeWidth: 2 },
      labelStyle: { fill: "#b91c1c", fontWeight: 600, fontSize: 11 },
    };
  }
  return {
    ...connection,
    id,
    style: { stroke: "#64748b", strokeWidth: 2 },
  };
}

export function useWorkflowEditor(initialWorkflow: WorkflowDefinition) {
  const initialGraph = useMemo(
    () => toReactFlowGraph(initialWorkflow),
    [initialWorkflow],
  );

  const [metadata, setMetadata] = useState<WorkflowMetadataState>(
    initialGraph.metadata,
  );
  const [nodes, setNodes] = useState<WorkflowCanvasNode[]>(initialGraph.nodes);
  const [edges, setEdges] = useState<WorkflowCanvasEdge[]>(initialGraph.edges);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
    initialGraph.nodes[0]?.id ?? null,
  );
  const dispatch = useAppDispatch();
  const { isSaving, isTesting, isExecuting } = useAppSelector(
    (state) => state.workflows,
  );
  const [isDirty, setIsDirty] = useState(false);
  const validation = useMemo<EditorValidationState>(() => {
    const def = toWorkflowDefinition({ metadata, nodes, edges });
    return validateWorkflowDefinition(def);
  }, [metadata, nodes, edges]);

  const nodesWithValidation = useMemo<WorkflowCanvasNode[]>(() => {
    return nodes.map((node) => ({
      ...node,
      data: {
        ...node.data,
        validationErrors: validation.errors.filter((e) => e.nodeId === node.id),
      },
    }));
  }, [nodes, validation.errors]);

  const buildWorkflowDefinition = useCallback(
    (overrideMetadata?: Partial<WorkflowMetadataState>): WorkflowDefinition =>
      toWorkflowDefinition({
        metadata: { ...metadata, ...overrideMetadata },
        nodes,
        edges,
      }),
    [metadata, nodes, edges],
  );

  const validate = useCallback((): EditorValidationState => {
    const def = buildWorkflowDefinition();
    return {
      ...validateWorkflowDefinition(def),
      checkedAt: new Date().toISOString(),
    };
  }, [buildWorkflowDefinition]);

  const onNodesChange: OnNodesChange<WorkflowCanvasNode> = useCallback(
    (changes) => {
      setNodes((nds) => changes.applyTo(nds));
      if (changes.toArray().some((c) => c.type !== "select")) {
        setIsDirty(true);
      }
    },
    [],
  );

  const onEdgesChange: OnEdgesChange<WorkflowCanvasEdge> = useCallback(
    (changes) => {
      setEdges((eds) => changes.applyTo(eds));
      if (changes.toArray().some((c) => c.type !== "select")) {
        setIsDirty(true);
      }
    },
    [],
  );

  const isValidConnection = useCallback(
    (connection: Edge | Connection) => {
      if (!connection.source || !connection.target) {
        return false;
      }
      if (connection.source === connection.target) {
        return false;
      }

      const targetNode = nodes.find((n) => n.id === connection.target);
      if (targetNode?.data.nodeType === "trigger") {
        return false;
      }

      const sourceNode = nodes.find((n) => n.id === connection.source);
      if (!sourceNode) {
        return false;
      }

      const existingFromSource = edges.filter(
        (e) => e.source === connection.source,
      );

      if (sourceNode.data.nodeType === "condition") {
        if (
          connection.sourceHandle !== "true" &&
          connection.sourceHandle !== "false"
        ) {
          return false;
        }
        return !existingFromSource.some(
          (e) => e.sourceHandle === connection.sourceHandle,
        );
      }

      return existingFromSource.length === 0;
    },
    [edges, nodes],
  );

  const onConnect = useCallback(
    (connection: Connection) => {
      if (!isValidConnection(connection)) {
        toast.error("Invalid workflow connection.");
        return;
      }
      setEdges((eds) => addEdge(decorateEdge(connection), eds));
      setIsDirty(true);
    },
    [isValidConnection],
  );

  const addNodeAtPosition = useCallback(
    (nodeType: WorkflowNodeType, position: { x: number; y: number }) => {
      if (
        nodeType === "trigger" &&
        nodes.some((n) => n.data.nodeType === "trigger")
      ) {
        toast.error("A workflow can only have one Trigger node.");
        return null;
      }

      const template = getNodeTemplate(nodeType);
      const id = `${nodeType}-${Date.now().toString(36)}`;

      const newNode: WorkflowCanvasNode = {
        id,
        type: nodeType,
        position,
        data: {
          label: template.defaultName,
          nodeType,
          config: template.defaultConfig(),
        },
      };

      setNodes((prev) => [...prev, newNode]);
      setSelectedNodeId(id);
      setIsDirty(true);
      return id;
    },
    [nodes],
  );

  const updateNodeData = useCallback(
    (nodeId: string, updates: Partial<WorkflowCanvasNodeData>) => {
      setNodes((prev) =>
        prev.map((node) =>
          node.id === nodeId
            ? { ...node, data: { ...node.data, ...updates } }
            : node,
        ),
      );
      setIsDirty(true);
    },
    [],
  );

  const deleteNode = useCallback(
    (nodeId: string) => {
      setNodes((prev) => prev.filter((n) => n.id !== nodeId));
      setEdges((prev) =>
        prev.filter((e) => e.source !== nodeId && e.target !== nodeId),
      );
      setSelectedNodeId((prev) => (prev === nodeId ? null : prev));
      setIsDirty(true);
    },
    [],
  );

  const updateMetadata = useCallback(
    (updates: Partial<WorkflowMetadataState>) => {
      setMetadata((prev) => ({ ...prev, ...updates }));
      setIsDirty(true);
    },
    [],
  );

  const saveWorkflow = useCallback(
    async (overrideMetadata?: Partial<WorkflowMetadataState>) => {
      const candidate = buildWorkflowDefinition(overrideMetadata);
      const check = validateWorkflowDefinition(candidate);

      if (!check.valid) {
        toast.error(
          check.errors[0]?.message ?? "Please fix validation errors before saving.",
        );
        return false;
      }

      const action = await dispatch(saveWorkflowDefinition({ workflow: candidate }));
      if (saveWorkflowDefinition.rejected.match(action)) {
        toast.error(action.payload ?? "Failed to save workflow.");
        return false;
      }

      if (overrideMetadata) {
        setMetadata((prev) => ({ ...prev, ...overrideMetadata }));
      }
      setIsDirty(false);
      toast.success("Workflow saved.");
      return true;
    },
    [buildWorkflowDefinition, dispatch],
  );

  const runDryTest = useCallback(
    async (triggerInput: Record<string, unknown>): Promise<DryRunWorkflowResult | null> => {
      const candidate = buildWorkflowDefinition();
      const action = await dispatch(
        testWorkflowDefinition({ workflow: candidate, triggerInput }),
      );
      if (testWorkflowDefinition.rejected.match(action)) {
        toast.error(action.payload ?? "Failed to run dry-run test.");
        return null;
      }
      return action.payload;
    },
    [buildWorkflowDefinition, dispatch],
  );

  const executeWorkflow = useCallback(
    async (params: {
      conversationId: string;
      triggerInput?: Record<string, unknown>;
    }): Promise<{ executionId: string; status: string } | null> => {
      if (isDirty) {
        const saved = await saveWorkflow();
        if (!saved) {
          return null;
        }
      }

      const action = await dispatch(
        executeWorkflowDefinition({
          workflowId: metadata.id,
          conversationId: params.conversationId,
          triggerInput: params.triggerInput ?? {},
        }),
      );
      if (executeWorkflowDefinition.rejected.match(action)) {
        toast.error(action.payload ?? "Failed to execute workflow.");
        return null;
      }

      toast.success("Workflow execution queued.");
      return action.payload;
    },
    [dispatch, isDirty, metadata.id, saveWorkflow],
  );

  const selectedNode = useMemo(
    () => nodesWithValidation.find((n) => n.id === selectedNodeId) ?? null,
    [nodesWithValidation, selectedNodeId],
  );

  const replaceDefinition = useCallback((definition: WorkflowDefinition) => {
    const nextGraph = toReactFlowGraph(definition);
    setMetadata(nextGraph.metadata);
    setNodes(nextGraph.nodes);
    setEdges(nextGraph.edges);
    setSelectedNodeId(nextGraph.nodes[0]?.id ?? null);
    setIsDirty(true);
  }, []);

  return {
    metadata,
    nodes: nodesWithValidation,
    edges,
    selectedNodeId,
    selectedNode,
    isDirty,
    isSaving,
    isTesting,
    isExecuting,
    validation,
    setSelectedNodeId,
    onNodesChange,
    onEdgesChange,
    onConnect,
    isValidConnection,
    addNodeAtPosition,
    updateNodeData,
    deleteNode,
    updateMetadata,
    replaceDefinition,
    validate,
    saveWorkflow,
    runDryTest,
    executeWorkflow,
  };
}
