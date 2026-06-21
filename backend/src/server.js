import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

import prisma from './prisma.js';
import { initSocket } from './socket.js';
import { startSimulator } from './services/simulator.js';

// ── Route Modules ─────────────────────────────────────────────────────────────
import authRoutes       from './routes/auth.js';
import animalRoutes     from './routes/animals.js';
import enclosureRoutes  from './routes/enclosures.js';
import vetRoutes        from './routes/veterinary.js';
import feedingRoutes    from './routes/feeding.js';
import staffRoutes      from './routes/staff.js';
import assetRoutes      from './routes/assets.js';
import inventoryRoutes  from './routes/inventory.js';
import incidentRoutes   from './routes/incidents.js';
import reportRoutes     from './routes/reports.js';
import telemetryRoutes  from './routes/telemetry.js';
import alertRoutes      from './routes/alerts.js';
import cvRoutes         from './routes/cv.js';

dotenv.config();

const app  = express();
const PORT = process.env.PORT || 5000;

// ── Global Middleware ─────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());

// ── Root / Health ─────────────────────────────────────────────────────────────
app.get('/', (req, res) => {
  res.json({
    message: 'Welcome to the Smart Zoo Management Platform (SZMP) API',
    version: '1.0.0',
    modules: [
      'auth', 'animals', 'enclosures', 'veterinary',
      'feeding', 'staff', 'assets', 'inventory', 'incidents', 'reports'
    ]
  });
});

app.get('/api/health', async (req, res) => {
  try {
    const [userCount, animalCount, incidentCount] = await Promise.all([
      prisma.user.count(),
      prisma.animal.count(),
      prisma.incident.count()
    ]);

    return res.status(200).json({
      status: 'OK',
      timestamp: new Date(),
      database: 'Connected',
      metrics: { users: userCount, animals: animalCount, incidents: incidentCount }
    });
  } catch (error) {
    console.error('Healthcheck DB Error:', error);
    return res.status(500).json({
      status: 'ERROR',
      timestamp: new Date(),
      database: 'Disconnected',
      error: error.message
    });
  }
});

// ── API Route Mounting ────────────────────────────────────────────────────────
app.use('/api/auth',       authRoutes);        // Module 0 – Authentication
app.use('/api/animals',    animalRoutes);      // Module 1 – Animal Registry
app.use('/api/enclosures', enclosureRoutes);   // Module 2 – Enclosure Management
app.use('/api/veterinary', vetRoutes);         // Module 3 – Veterinary Management
app.use('/api/feeding',    feedingRoutes);     // Module 4 – Feeding Management
app.use('/api/staff',      staffRoutes);       // Module 5 – Staff Management
app.use('/api/assets',     assetRoutes);       // Module 6 – Asset Management
app.use('/api/inventory',  inventoryRoutes);   // Module 7 – Inventory Management
app.use('/api/incidents',  incidentRoutes);    // Module 8 – Incident Management
app.use('/api/reports',    reportRoutes);      // Module 9 – Reports & Dashboard KPIs
app.use('/api/telemetry',  telemetryRoutes);   // Module 10 – Telemetry/Digital Twin
app.use('/api/alerts',     alertRoutes);       // Module 11 – AWIMS Alerts
app.use('/api/cv',         cvRoutes);          // Module 12 - CV Behavior


// ── 404 Catch-all ─────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
});

// ── Start Server ──────────────────────────────────────────────────────────────
const server = app.listen(PORT, async () => {
  initSocket(server);
  console.log(`==================================================`);
  console.log(`  SZMP Backend Server running on port ${PORT}`);
  console.log(`==================================================`);
  console.log('Registered API routes:');
  console.log('  POST   /api/auth/login');
  console.log('  GET    /api/animals');
  console.log('  GET    /api/enclosures');
  console.log('  GET    /api/veterinary/records');
  console.log('  GET    /api/feeding/schedules');
  console.log('  GET    /api/staff');
  console.log('  GET    /api/assets');
  console.log('  GET    /api/inventory');
  console.log('  GET    /api/incidents');
  console.log('  GET    /api/reports/dashboard');
  console.log(`==================================================`);

  try {
    console.log('Verifying database connectivity...');
    const speciesCount = await prisma.species.count();
    console.log(`✓ Database connected. ${speciesCount} species seeded.`);
    
    // Start AWIMS Telemetry Simulator
    startSimulator();
  } catch (error) {
    console.error('CRITICAL: Failed to connect to the database on startup!');
    console.error(error);
  }
});

// ── Graceful Shutdown ─────────────────────────────────────────────────────────
const shutdown = async (signal) => {
  console.log(`\n${signal} received. Shutting down gracefully...`);
  server.close(async () => {
    await prisma.$disconnect();
    console.log('Server and database connections closed.');
    process.exit(0);
  });
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT',  () => shutdown('SIGINT'));
