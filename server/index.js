import { createServer } from 'node:http';
import { GraphQLError } from 'graphql';
import { createSchema, createYoga } from 'graphql-yoga';
import pg from 'pg';
import { createWorkflowResolvers, workflowTypes } from './workflows.js';

const connectionString = process.env.DATABASE_URL;
if (!connectionString?.trim()) {
  console.error('DATABASE_URL is required. Set it in .env or in the environment.');
  process.exit(1);
}

const port = Number(process.env.PORT ?? '4000');
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error('PORT must be an integer between 1 and 65535.');
  process.exit(1);
}

const pool = new pg.Pool({
  connectionString,
  connectionTimeoutMillis: 3000,
  query_timeout: 3000,
});

pool.on('error', (error) => {
  console.error('PostgreSQL idle connection failed:', error.message);
});

const workflows = createWorkflowResolvers(pool);
const schema = createSchema({
  typeDefs: `
    type Query {
      databaseReady: Boolean!
      workflow(id: ID!): Workflow!
    }
    type Mutation {
      saveWorkflow(input: SaveWorkflowInput!): Workflow!
    }
    ${workflowTypes}
  `,
  resolvers: {
    Mutation: { saveWorkflow: workflows.saveWorkflow },
    Query: {
      workflow: workflows.workflow,
      async databaseReady() {
        try {
          await pool.query('SELECT 1');
          return true;
        } catch (error) {
          console.error('PostgreSQL readiness check failed:', error.message);
          throw new GraphQLError('Database is unavailable.', {
            extensions: { code: 'DATABASE_UNAVAILABLE' },
          });
        }
      },
    },
  },
});

const yoga = createYoga({
  schema,
  cors: false,
  graphiql: process.env.NODE_ENV !== 'production' && {
    defaultQuery: 'query { databaseReady }',
  },
});

const server = createServer(yoga);
const host = '127.0.0.1';

server.on('error', (error) => {
  console.error('GraphQL server failed:', error.message);
  process.exitCode = 1;
});

server.once('close', () => {
  void pool.end();
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => server.close());
}

server.listen(port, host, () => {
  console.log(`GraphQL server listening at http://${host}:${port}/graphql`);
});
