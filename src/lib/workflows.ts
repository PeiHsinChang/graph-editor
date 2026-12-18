import type { Workflow, WorkflowGraph } from '../types/graph';

export class WorkflowRequestError extends Error {}

const workflowFields = `
  id
  name
  graph {
    nodes { id x y label }
    edges { id source target }
  }
`;

async function requestWorkflow(
  query: string,
  variables: Record<string, unknown>,
  field: 'workflow' | 'saveWorkflow',
): Promise<Workflow> {
  const response = await fetch('/graphql', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(10_000),
  });
  const result = await response.json() as {
    data?: Partial<Record<typeof field, Workflow>> | null;
    errors?: Array<{ extensions?: { code?: string } }>;
  };

  switch (result.errors?.[0]?.extensions?.code) {
    case 'WORKFLOW_NOT_FOUND':
      throw new WorkflowRequestError('找不到工作流程。');
    case 'DATABASE_UNAVAILABLE':
      throw new WorkflowRequestError('目前無法連線至工作流程資料庫。');
    case 'BAD_USER_INPUT':
      throw new WorkflowRequestError('工作流程名稱或圖形資料有誤。');
  }

  const workflow = result.data?.[field];
  if (!response.ok || result.errors?.length || !workflow) {
    throw new WorkflowRequestError('無法完成操作，請稍後再試。');
  }
  return workflow;
}

export function saveWorkflow(input: { id: string | null; name: string; graph: WorkflowGraph }) {
  return requestWorkflow(
    `mutation Save($input: SaveWorkflowInput!) {
      saveWorkflow(input: $input) { ${workflowFields} }
    }`,
    { input },
    'saveWorkflow',
  );
}

export function loadWorkflow(id: string) {
  return requestWorkflow(
    `query Load($id: ID!) {
      workflow(id: $id) { ${workflowFields} }
    }`,
    { id },
    'workflow',
  );
}
