import { useState } from 'react';
import SvgCanvas from './components/SvgCanvas';
import StatusPanel from './components/StatusPanel';
import { useGraphEditor } from './hooks/useGraphEditor';
import { loadWorkflow, saveWorkflow, WorkflowRequestError } from './lib/workflows';
import type { WorkflowGraph } from './types/graph';

const emptyGraph: WorkflowGraph = { nodes: [], edges: [] };

export default function App() {
  const [workflowId, setWorkflowId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [loadId, setLoadId] = useState('');
  const [savedGraph, setSavedGraph] = useState(emptyGraph);
  const [savedName, setSavedName] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);

  const {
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
  } = useGraphEditor(busy);

  async function handleSave() {
    const graph = { nodes, edges };
    setBusy(true);
    setMessage('');
    setFailed(false);
    try {
      const workflow = await saveWorkflow({ id: workflowId, name: name.trim(), graph });
      setWorkflowId(workflow.id);
      setName(workflow.name);
      setLoadId(workflow.id);
      setSavedGraph(graph);
      setSavedName(workflow.name);
      setMessage('工作流程已儲存。');
    } catch (error) {
      setFailed(true);
      const detail = error instanceof WorkflowRequestError ? ` ${error.message}` : ' 請確認 GraphQL Server 已啟動，稍後再試。';
      setMessage(`儲存失敗。${detail}`);
    } finally {
      setBusy(false);
    }
  }

  async function handleLoad() {
    const hasUnsavedChanges = name.trim() !== savedName ||
      JSON.stringify({ nodes, edges }) !== JSON.stringify(savedGraph);
    if (hasUnsavedChanges && !window.confirm('目前有未儲存的修改。確定要覆蓋畫布嗎？')) return;

    setBusy(true);
    setMessage('');
    setFailed(false);
    try {
      const workflow = await loadWorkflow(loadId.trim());
      replaceGraph(workflow.graph);
      setWorkflowId(workflow.id);
      setName(workflow.name);
      setLoadId(workflow.id);
      setSavedGraph(workflow.graph);
      setSavedName(workflow.name);
      setMessage('工作流程已載入。');
    } catch (error) {
      setFailed(true);
      const detail = error instanceof WorkflowRequestError ? ` ${error.message}` : ' 請確認 GraphQL Server 已啟動，稍後再試。';
      setMessage(`載入失敗。${detail}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 p-8 text-slate-800">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex justify-between items-end">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight">Interactive Graph Editor</h1>
            <p className="text-slate-500 mt-1">
              `SELECT` 模式可拖曳節點，`ADD_EDGE` 模式可建立節點連線。
            </p>
          </div>

          <div className="flex items-center gap-3" inert={busy}>
            <div className="flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
              <button
                onClick={() => handleModeChange('SELECT')}
                data-testid="mode-select"
                className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${
                  editorMode === 'SELECT'
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-500 hover:bg-slate-100'
                }`}
              >
                SELECT
              </button>
              <button
                onClick={() => handleModeChange('ADD_EDGE')}
                data-testid="mode-add-edge"
                className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${
                  editorMode === 'ADD_EDGE'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-500 hover:bg-slate-100'
                }`}
              >
                ADD_EDGE
              </button>
            </div>

            <button
              onClick={clearCanvas}
              className="px-4 py-2 bg-rose-500 text-white rounded-lg hover:bg-rose-600 transition font-medium"
            >
              清空畫布
            </button>
          </div>
        </div>

        <section aria-label="工作流程" className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <fieldset disabled={busy} className="flex flex-wrap items-end gap-3">
            <label className="grid gap-1 text-sm font-medium">
              工作流程名稱
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={120}
                className="rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
            <button
              type="button"
              onClick={handleSave}
              disabled={!name.trim()}
              className="rounded-lg bg-slate-800 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              儲存
            </button>
            <label className="grid gap-1 text-sm font-medium">
              載入 ID
              <input
                value={loadId}
                onChange={(event) => setLoadId(event.target.value)}
                className="w-80 max-w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
            <button
              type="button"
              onClick={handleLoad}
              disabled={!loadId.trim()}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium disabled:opacity-50"
            >
              載入
            </button>
          </fieldset>
          {workflowId && <p className="break-all text-sm">目前工作流程 ID <code>{workflowId}</code></p>}
          <p role="status" className={failed ? 'text-sm text-rose-700' : 'text-sm text-slate-600'}>
            {busy ? '處理中…' : message}
          </p>
        </section>

        <div inert={busy} className="grid grid-cols-4 gap-6 border-1 border-slate-200 rounded-xl p-4 bg-white shadow-sm">
          <div className="col-span-3">
            <SvgCanvas
              nodes={nodes}
              edges={edges}
              editorMode={editorMode}
              selectedNodeId={selectedNodeId}
              pendingEdgeSourceId={pendingEdgeSourceId}
              previewPoint={previewPoint}
              onAddNode={handleAddNode}
              onMoveNode={handleMoveNode}
              onPreviewEdge={handlePreviewEdge}
              onSelectNode={setSelectedNodeId}
              onStartEdge={handleStartEdge}
              onCompleteEdge={handleCompleteEdge}
              onCancelEdgeDraft={resetEdgeDraft}
            />
          </div>

          <StatusPanel
            nodeCount={nodes.length}
            edgeCount={edges.length}
            editorMode={editorMode}
            selectedNodeId={selectedNodeId}
            pendingEdgeSourceId={pendingEdgeSourceId}
          />
        </div>
      </div>
    </div>
  );
}
