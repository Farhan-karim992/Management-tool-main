'use strict';

const http = require('node:http');
const { createDatabase } = require('./src/db');
const { createRequestHandler } = require('./src/app');

const PORT = Number(process.env.PORT) || 3095;
const db = createDatabase(process.env.DB_PATH);
const handler = createRequestHandler(db);

if (require.main === module && !process.env.VERCEL) {
  const server = http.createServer(handler);
  server.listen(PORT, () => {
    console.log(`Farhan EAM & CAFM Suite running at http://localhost:${PORT}`);
  });

  function shutdown() {
    server.close(() => {
      try { db.close(); } catch { /* ignore */ }
      process.exit(0);
    });
  }

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

module.exports = handler;
