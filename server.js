'use strict';

const http = require('node:http');
const { createDatabase } = require('./src/db');
const { createRequestHandler } = require('./src/app');
const { startScheduler } = require('./src/scheduler');

const PORT = Number(process.env.PORT) || 3095;

let runtimePromise = null;
function getRuntime() {
  if (!runtimePromise) {
    runtimePromise = createDatabase().then((db) => ({
      db,
      handler: createRequestHandler(db)
    }));
  }
  return runtimePromise;
}

async function handler(req, res) {
  const { handler: reqHandler } = await getRuntime();
  return reqHandler(req, res);
}

if (require.main === module && !process.env.VERCEL) {
  getRuntime().then(({ db, handler: reqHandler }) => {
    const server = http.createServer(reqHandler);
    const schedulerTimer = startScheduler(db);
    server.listen(PORT, () => {
      console.log(`Farhan EAM & CAFM Suite (${db.dialect}) running at http://localhost:${PORT}`);
    });

    function shutdown() {
      clearInterval(schedulerTimer);
      server.close(async () => {
        try { await db.close(); } catch { /* ignore */ }
        process.exit(0);
      });
    }

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  }).catch((err) => {
    console.error('Failed to start Farhan EAM Suite:', err);
    process.exit(1);
  });
}

module.exports = handler;
