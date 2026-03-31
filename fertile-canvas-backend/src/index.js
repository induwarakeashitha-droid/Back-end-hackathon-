// src/index.js
require('dotenv').config();
const fs = require('fs');
const path = require('path');

// Ensure logs and uploads directories exist
['logs', 'uploads'].forEach(dir => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

const app = require('./app');
const { testConnection } = require('./config/database');
const logger = require('./config/logger');

const PORT = process.env.PORT || 3000;

async function startServer() {
  // Test DB connection before starting
  const dbOk = await testConnection();
  if (!dbOk) {
    logger.error('❌ Cannot connect to database. Exiting.');
    process.exit(1);
  }

  const server = app.listen(PORT, () => {
    logger.info(`
╔══════════════════════════════════════════════════════╗
║          🌿  FERTILE CANVAS API  🌿                  ║
╠══════════════════════════════════════════════════════╣
║  Status  : Running                                   ║
║  Port    : ${PORT.toString().padEnd(42)}║
║  Mode    : ${(process.env.NODE_ENV || 'development').padEnd(42)}║
║  Health  : http://localhost:${PORT}/health${' '.repeat(14 - PORT.toString().length)}║
║  API     : http://localhost:${PORT}/api${' '.repeat(17 - PORT.toString().length)}║
╚══════════════════════════════════════════════════════╝
    `);
  });

  // Graceful shutdown
  const shutdown = async (signal) => {
    logger.info(`${signal} received. Shutting down gracefully...`);
    server.close(async () => {
      const { pool } = require('./config/database');
      await pool.end();
      logger.info('✅ Server and DB connections closed.');
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  process.on('unhandledRejection', (reason, promise) => {
    logger.error('Unhandled Rejection:', reason);
  });

  process.on('uncaughtException', (err) => {
    logger.error('Uncaught Exception:', err);
    process.exit(1);
  });
}

startServer();
