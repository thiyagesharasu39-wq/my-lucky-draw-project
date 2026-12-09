require('dotenv').config();

const express = require('express');
const cors = require('cors');
const path = require('node:path');
const { pool, verifyDatabaseConnection } = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const rolesRoutes = require('./routes/rolesRoutes');
const usersRoutes = require('./routes/usersRoutes');
const productCategoryRoutes = require('./routes/productCategoryRoutes');
const productRoutes = require('./routes/productRoutes');
const attributeRoutes = require('./routes/attributeRoutes');
const tileSizeRoutes = require('./routes/tileSizeRoutes');
const productImageRoutes = require('./routes/productImageRoutes');
const textureAssetRoutes = require('./routes/textureAssetRoutes');
const brandRoutes = require('./routes/brandRoutes');
const uomRoutes = require('./routes/uomRoutes');
const showroomRoutes = require('./routes/showroomRoutes');

const app = express();
const PORT = Number(process.env.PORT) || 5000;

const allowedOrigins = (process.env.FRONTEND_ORIGIN)
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.disable('x-powered-by');

app.use(
  cors({
    origin(origin, callback) {
      // Allow requests without Origin (e.g. curl/server-to-server) and configured Angular origins
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  })
);

app.use(express.json({ limit: '10kb' }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.get('/api/health', async (_req, res) => {
  try {
    await verifyDatabaseConnection();
    return res.status(200).json({
      success: true,
      status: 'ok',
      database: 'connected',
    });
  } catch (err) {
    return res.status(503).json({
      success: false,
      status: 'degraded',
      database: 'disconnected',
      message: err.message,
    });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/roles', rolesRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/product_categories', productCategoryRoutes);
app.use('/api/products', productRoutes);
app.use('/api/attributes', attributeRoutes);
app.use('/api/tile-sizes', tileSizeRoutes);
app.use('/api/product-images', productImageRoutes);
app.use('/api/texture-assets', textureAssetRoutes);
app.use('/api/brands', brandRoutes);
app.use('/api/uoms', uomRoutes);
app.use('/api/showroom', showroomRoutes);

app.use((_req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found.',
  });
});

app.use((err, _req, res, _next) => {
  if (err && err.message && err.message.includes('not allowed by CORS')) {
    return res.status(403).json({
      success: false,
      message: err.message,
    });
  }

  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      success: false,
      message: 'Malformed JSON request body.',
    });
  }

  console.error('Unhandled server error:', err);
  return res.status(500).json({
    success: false,
    message: 'Internal server error.',
  });
});

async function startServer() {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET environment variable is required.');
  }

  await verifyDatabaseConnection();
  console.log('Connected to PostgreSQL ("Admin".users verified).');

  const server = app.listen(PORT, () => {
    console.log(`Vetrivel Tiles API server running on http://localhost:${PORT}`);
  });

  const shutdown = async () => {
    console.log('Shutting down server...');
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  return server;
}

if (require.main === module) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  });
}

module.exports = { app, startServer };
