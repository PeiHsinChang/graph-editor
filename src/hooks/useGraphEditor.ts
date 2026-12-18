import { useEffect, useState } from 'react';
import { Edge, EditorMode, Node, Point, WorkflowGraph } from '../types/graph';
import {
  appendEdgeIfValid,
  createNode,
  moveNode,
  removeNodeAndConnectedEdges,
} from '../lib/graph';

export function useGraphEditor(editingDisabled: boolean) {
  const [nodes, setNodes] = useState<Node[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [nextNodeNumber, setNextNodeNumber] = useState(1);
  const [nextEdgeNumber, setNextEdgeNumber] = useState(1);
  const [editorMode, setEditorMode] = useState<EditorMode>('SELECT');
  const [pendingEdgeSourceId, setPendingEdgeSourceId] = useState<string | null>(null);
  const [previewPoint, setPreviewPoint] = useState<Point | null>(null);

  const resetEdgeDraft = () => {
    setPendingEdgeSourceId(null);
    setPreviewPoint(null);
  };

  const replaceGraph = (graph: WorkflowGraph) => {
    setNodes(graph.nodes);
    setEdges(graph.edges);
    setSelectedNodeId(null);
    setNextNodeNumber(1);
    setNextEdgeNumber(1);
    resetEdgeDraft();
  };

  const clearCanvas = () => replaceGraph({ nodes: [], edges: [] });

  const handleAddNode = (x: number, y: number) => {
    const ids = new Set(nodes.map(({ id }) => id));
    const labels = new Set(nodes.map(({ label }) => label));
    let number = nextNodeNumber;
    let newNode = createNode(x, y, number);
    while (ids.has(newNode.id) || labels.has(newNode.label)) {
      newNode = createNode(x, y, ++number);
    }
    setNodes((prev) => [...prev, newNode]);
    setNextNodeNumber(number + 1);
  };

  const handleMoveNode = (nodeId: string, x: number, y: number) => {
    setNodes((prev) => moveNode(prev, nodeId, x, y));
  };

  const handleModeChange = (mode: EditorMode) => {
    setEditorMode(mode);
    resetEdgeDraft();
  };

  const handleStartEdge = (sourceNodeId: string) => {
    setSelectedNodeId(sourceNodeId);
    setPendingEdgeSourceId(sourceNodeId);
    setPreviewPoint(null);
  };

  const handlePreviewEdge = (point: Point | null) => {
    if (editorMode !== 'ADD_EDGE' || !pendingEdgeSourceId) return;
    setPreviewPoint(point);
  };

  const handleCompleteEdge = (targetNodeId: string) => {
    if (!pendingEdgeSourceId || pendingEdgeSourceId === targetNodeId) {
      resetEdgeDraft();
      return;
    }

    const edgeIds = new Set(edges.map(({ id }) => id));
    let number = nextEdgeNumber;
    while (edgeIds.has(`edge_${number}`)) number += 1;

    const result = appendEdgeIfValid(
      edges,
      pendingEdgeSourceId,
      targetNodeId,
      number
    );

    if (result.created) {
      setEdges(result.edges);
      setNextEdgeNumber(result.nextEdgeNumber);
    }

    setSelectedNodeId(targetNodeId);
    resetEdgeDraft();
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (editingDisabled || !selectedNodeId) return;
      if (event.target instanceof HTMLElement &&
          event.target.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (event.key !== 'Delete' && event.key !== 'Backspace') return;

      event.preventDefault();
      const result = removeNodeAndConnectedEdges(nodes, edges, selectedNodeId);
      setNodes(result.nodes);
      setEdges(result.edges);

      if (pendingEdgeSourceId === selectedNodeId) {
        resetEdgeDraft();
      }

      setSelectedNodeId(null);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [edges, editingDisabled, nodes, pendingEdgeSourceId, selectedNodeId]);

  return {
    nodes,
    edges,
    editorMode,
    selectedNodeId,
    pendingEdgeSourceId,
    previewPoint,
    clearCanvas,
    replaceGraph,
    handleAddNode,
    handleMoveNode,
    handleModeChange,
    handlePreviewEdge,
    handleStartEdge,
    handleCompleteEdge,
    resetEdgeDraft,
    setSelectedNodeId,
  };
}
