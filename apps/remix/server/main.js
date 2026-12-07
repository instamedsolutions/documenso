/**
 * This is the main entry point for the server which will launch the RR7 application
 * and spin up auth, api, etc.
 *
 * Note:
 *  This file will be copied to the build folder during build time.
 *  Running this file will not work without a build.
 */
import { serve } from '@hono/node-server';
import { readFileSync } from 'node:fs';
import { createServer as createHttpsServer } from 'node:https';
import { serveStatic } from '@hono/node-server/serve-static';
import handle from 'hono-react-router-adapter/node';

import { getLoadContext } from './hono/server/load-context.js';
import server from './hono/server/router.js';
import * as build from './index.js';

// Sub-path the app is served under (e.g. "/ESign"). Empty = root.
// Must match the basePath used by the Hono router and the Vite `base`/RR
// `basename` so that hashed asset URLs like `/ESign/assets/app-xxx.css`
// resolve to files on disk at `build/client/assets/app-xxx.css`.
const basePath = (process.env.NEXT_PUBLIC_BASE_PATH ?? '').replace(/\/$/, '');

server.use(
  serveStatic({
    root: 'build/client',
    rewriteRequestPath: (path) => {
      if (basePath && (path === basePath || path.startsWith(`${basePath}/`))) {
        const stripped = path.slice(basePath.length);
        return stripped === '' ? '/' : stripped;
      }
      return path;
    },
    onFound: (path, c) => {
      if (path.startsWith('build/client/assets')) {
        // Hard cache assets with hashed file names.
        c.header('Cache-Control', 'public, immutable, max-age=31536000');
      } else {
        // Cache with revalidation for rest of static files.
        c.header('Cache-Control', 'public, max-age=0, stale-while-revalidate=86400');
      }
    },
  }),
);

const handler = handle(build, server, { getLoadContext });

const port = parseInt(process.env.PORT || '3000', 10);

const servers = [];

// docker/start.sh generates a self-signed certificate and sets these variables when TLS_ENABLED=true.
if (process.env.TLS_CERT_FILE && process.env.TLS_KEY_FILE) {
  // HTTPS only on PORT, for the load balancer.
  servers.push(
    serve({
      fetch: handler.fetch,
      port,
      createServer: createHttpsServer,
      serverOptions: {
        cert: readFileSync(process.env.TLS_CERT_FILE),
        key: readFileSync(process.env.TLS_KEY_FILE),
      },
    }),
  );

  // Plain HTTP on the loopback only, for the app's calls to itself (background jobs, PDF
  // rendering through NEXT_PRIVATE_INTERNAL_WEBAPP_URL), which would reject the self-signed
  // certificate. Not reachable from outside the container.
  servers.push(
    serve({
      fetch: handler.fetch,
      hostname: '127.0.0.1',
      port: parseInt(process.env.INTERNAL_PORT || '3001', 10),
    }),
  );
} else {
  servers.push(serve({ fetch: handler.fetch, port }));
}

const shutdown = () => {
  let pending = servers.length;

  servers.forEach((listener) =>
    listener.close(() => {
      pending -= 1;

      if (pending === 0) {
        process.exit(0);
      }
    }),
  );
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
