import { randomUUID } from 'node:crypto';
import { GraphQLError } from 'graphql';

export const workflowTypes = `
  type WorkflowNode {
    id: ID!
    x: Float!
    y: Float!
    label: String!
  }

  type WorkflowEdge {
    id: ID!
    source: ID!
    target: ID!
  }

  type WorkflowGraph {
    nodes: [WorkflowNode!]!
    edges: [WorkflowEdge!]!
  }

  type Workflow {
    id: ID!
    name: String!
    graph: WorkflowGraph!
  }

  input WorkflowNodeInput {
    id: ID!
    x: Float!
    y: Float!
    label: String!
  }

  input WorkflowEdgeInput {
    id: ID!
    source: ID!
    target: ID!
  }

  input WorkflowGraphInput {
    nodes: [WorkflowNodeInput!]!
    edges: [WorkflowEdgeInput!]!
  }

  input SaveWorkflowInput {
    id: ID
    name: String!
    graph: WorkflowGraphInput!
  }
`;

function invalidInput(message) {
  return new GraphQLError(message, { extensions: { code: 'BAD_USER_INPUT' } });
}

function notFound() {
  return new GraphQLError('Workflow not found.', {
    extensions: { code: 'WORKFLOW_NOT_FOUND' },
  });
}

function validateGraph({ nodes, edges }) {
  const nodeIds = new Set(nodes.map(({ id }) => id));
  const edgeIds = new Set(edges.map(({ id }) => id));

  if (nodeIds.size !== nodes.length || edgeIds.size !== edges.length) {
    throw invalidInput('Node and edge IDs must be unique within their lists.');
  }

  if (edges.some(({ source, target }) => !nodeIds.has(source) || !nodeIds.has(target))) {
    throw invalidInput('Each edge must reference two existing nodes.');
  }
}

export function createWorkflowResolvers(pool) {
  async function queryWorkflow(sql, values) {
    let rows;
    try {
      ({ rows } = await pool.query(sql, values));
    } catch (error) {
      console.error('Workflow database query failed:', error.message);
      throw new GraphQLError('Workflow storage is unavailable.', {
        extensions: { code: 'DATABASE_UNAVAILABLE' },
      });
    }
    if (!rows.length) throw notFound();
    return rows[0];
  }

  function validateId(id) {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
      throw notFound();
    }
  }

  return {
    workflow(_, { id }) {
      validateId(id);
      return queryWorkflow('SELECT id, name, graph FROM workflows WHERE id = $1', [id]);
    },

    saveWorkflow(_, { input }) {
      const { id, graph } = input;
      const name = input.name.trim();
      if (!name || [...name].length > 120) {
        throw invalidInput('Workflow name must contain 1 to 120 characters.');
      }
      validateGraph(graph);

      if (id != null) {
        validateId(id);
        return queryWorkflow(
          'UPDATE workflows SET name = $2, graph = $3, updated_at = now() WHERE id = $1 RETURNING id, name, graph',
          [id, name, graph],
        );
      }

      return queryWorkflow(
        'INSERT INTO workflows (id, name, graph) VALUES ($1, $2, $3) RETURNING id, name, graph',
        [randomUUID(), name, graph],
      );
    },
  };
}
