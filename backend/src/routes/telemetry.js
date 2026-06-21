import express from 'express';
import prisma from '../prisma.js';
import { authenticateJWT } from '../middleware/auth.js';

const router = express.Router();

router.use(authenticateJWT);

// Get telemetry history for an animal
router.get('/animal/:animal_id', async (req, res) => {
  try {
    const { animal_id } = req.params;
    const { limit = 100 } = req.query;

    const sensors = await prisma.sensor.findMany({ where: { animal_id } });
    if (sensors.length === 0) return res.json({ readings: [] });

    const sensorIds = sensors.map(s => s.sensor_id);

    const readings = await prisma.sensorReading.findMany({
      where: { sensor_id: { in: sensorIds } },
      orderBy: { recorded_at: 'desc' },
      take: parseInt(limit),
      include: { sensor: { select: { type: true } } }
    });

    res.json({ readings: readings.reverse() });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get telemetry history for an enclosure
router.get('/enclosure/:enclosure_id', async (req, res) => {
  try {
    const { enclosure_id } = req.params;
    const { limit = 100 } = req.query;

    const sensors = await prisma.sensor.findMany({ where: { enclosure_id } });
    if (sensors.length === 0) return res.json({ readings: [] });

    const sensorIds = sensors.map(s => s.sensor_id);

    const readings = await prisma.sensorReading.findMany({
      where: { sensor_id: { in: sensorIds } },
      orderBy: { recorded_at: 'desc' },
      take: parseInt(limit),
      include: { sensor: { select: { type: true } } }
    });

    res.json({ readings: readings.reverse() });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get sensor averages for an enclosure (current, daily, weekly, monthly)
router.get('/enclosure/:enclosure_id/averages', async (req, res) => {
  try {
    const { enclosure_id } = req.params;

    const sensors = await prisma.sensor.findMany({ where: { enclosure_id } });
    if (sensors.length === 0) return res.json({ averages: {} });

    const now = new Date();
    const dayAgo   = new Date(now - 24 * 60 * 60 * 1000);
    const weekAgo  = new Date(now - 7 * 24 * 60 * 60 * 1000);
    const monthAgo = new Date(now - 30 * 24 * 60 * 60 * 1000);

    const averages = {};

    for (const sensor of sensors) {
      // Get latest reading as "current"
      const latest = await prisma.sensorReading.findFirst({
        where: { sensor_id: sensor.sensor_id },
        orderBy: { recorded_at: 'desc' },
      });

      // Compute averages using aggregation
      const [dailyAgg, weeklyAgg, monthlyAgg] = await Promise.all([
        prisma.sensorReading.aggregate({
          where: { sensor_id: sensor.sensor_id, recorded_at: { gte: dayAgo } },
          _avg: { value: true },
        }),
        prisma.sensorReading.aggregate({
          where: { sensor_id: sensor.sensor_id, recorded_at: { gte: weekAgo } },
          _avg: { value: true },
        }),
        prisma.sensorReading.aggregate({
          where: { sensor_id: sensor.sensor_id, recorded_at: { gte: monthAgo } },
          _avg: { value: true },
        }),
      ]);

      averages[sensor.type] = {
        current: latest?.value ?? null,
        daily:   dailyAgg._avg.value,
        weekly:  weeklyAgg._avg.value,
        monthly: monthlyAgg._avg.value,
      };
    }

    res.json({ averages });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get Welfare Scores
router.get('/welfare/:animal_id', async (req, res) => {
  try {
    const { animal_id } = req.params;
    const scores = await prisma.welfareScore.findMany({
      where: { animal_id },
      orderBy: { calculated_at: 'desc' },
      take: 30
    });
    res.json({ scores: scores.reverse() });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
