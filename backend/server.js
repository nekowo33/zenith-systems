require('dotenv').config({ path: require('path').join(__dirname, '.env') });
const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const swaggerUi = require('swagger-ui-express');
const { pool } = require('./db/pool');
const openapi = require('./docs/openapi');
const { errorHandler, notFound } = require('./middleware/error');

const app = express();
const PORT = process.env.PORT || 3000;
const DIST = path.join(__dirname, '..', 'frontend', 'dist');

// ---- Security and parsing middleware (runs before every route) ----
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      'default-src': ["'self'"],
      'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      'font-src': ["'self'", 'https://fonts.gstatic.com', 'data:'],
      'img-src': ["'self'", 'data:'],
      'upgrade-insecure-requests': null,
    },
  },
}));
app.use(cors({ origin: [/^http:\/\/localhost:\d+$/, /^http:\/\/127\.0\.0\.1:\d+$/] }));
app.use(express.json({ limit: '100kb' }));
app.use('/api', (req, res, next) => { // tiny request log: METHOD /path status time
  const t = Date.now();
  res.on('finish', () => console.log(`${req.method.padEnd(6)} ${req.originalUrl} ${res.statusCode} ${Date.now() - t}ms`));
  next();
});

// ---- API routes ----
app.get('/api/health', async (req, res) => {
  const t = Date.now();
  try {
    const { rows } = await pool.query('SELECT now() AS time, (SELECT COUNT(*) FROM laptops) AS laptops');
    res.json({ status: 'ok', database: 'connected', provider: 'Supabase (PostgreSQL)', latencyMs: Date.now() - t, laptops: rows[0].laptops, serverTime: rows[0].time });
  } catch (e) {
    res.status(503).json({ status: 'error', database: 'unreachable', error: e.message });
  }
});
app.use('/api/auth', require('./routes/auth'));
app.use('/api/laptops', require('./routes/laptops'));
app.use('/api/quiz', require('./routes/quiz'));
app.use('/api/promos', require('./routes/promos'));
app.use('/api/cart', require('./routes/cart'));
app.use('/api/addresses', require('./routes/addresses'));
app.use('/api/orders', require('./routes/orders'));
app.use('/api/admin', require('./routes/admin'));
app.get('/api/openapi.json', (req, res) => res.json(openapi));
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openapi, {
  customSiteTitle: 'Zenith Systems API',
  customCss: '.swagger-ui .topbar{display:none}',
}));
app.use('/api', notFound);

// ---- The built React store (after `npm run build`), so one server runs everything at http://localhost:3000 ----
if (fs.existsSync(DIST)) {
  app.use(express.static(DIST));
  app.get('*', (req, res) => res.sendFile(path.join(DIST, 'index.html')));
}
app.use(notFound);
app.use(errorHandler);

// ---- Start: check the database first, so a problem shows a clear message instead of a crash later ----
async function start() {
  try {
    const { rows } = await pool.query('SELECT COUNT(*) AS n FROM laptops');
    console.log(`\n  ✓ Connected to Supabase (PostgreSQL): ${rows[0].n} laptops in the catalog`);
  } catch (e) {
    console.error('\n  ✗ Cannot reach the Supabase database.');
    if (e.code === '42P01') console.error('    The tables do not exist yet. Run:  npm run setup');
    else console.error('    The Supabase project may be PAUSED (free projects pause after 7 days without use).\n' +
      '    Open supabase.com/dashboard, select the project and click "Restore", or put your own\n' +
      '    connection string in backend/.env and run "npm run setup". Details: ' + e.message);
    console.error('    The server will still start; the store shows an offline notice until the database is back.\n');
  }
  const server = app.listen(PORT, () => {
    console.log(`  ✓ Zenith API     http://localhost:${PORT}/api`);
    console.log(`  ✓ API docs       http://localhost:${PORT}/api/docs`);
    if (fs.existsSync(DIST)) console.log(`  ✓ Zenith store   http://localhost:${PORT}\n`);
    else console.log('  (Store not built yet: run "npm run build" in the project folder, or "npm run dev" in frontend/)\n');
  });
  server.on('error', (e) => {
    if (e.code === 'EADDRINUSE') console.error(`\n  ✗ Port ${PORT} is already in use. Zenith may already be running: open http://localhost:${PORT}\n    (or stop the other program, or set a different PORT in backend/.env)\n`);
    else console.error(e);
    process.exit(1);
  });
}
start();
