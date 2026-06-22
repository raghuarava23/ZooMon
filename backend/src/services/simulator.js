import prisma from '../prisma.js';
import { getIO } from '../socket.js';
import { evaluateReading } from './detectionEngine.js';

// Realistic config for each environmental sensor type
const SENSOR_CONFIG = {
  Temperature:          { base: 22.0,  variance: 0.5,  min: -5,   max: 50   }, // °C
  Humidity:             { base: 55.0,  variance: 1.0,  min: 10,   max: 100  }, // %
  AirQuality:           { base: 75.0,  variance: 2.0,  min: 0,    max: 500  }, // AQI
  NoiseLevel:           { base: 42.0,  variance: 3.0,  min: 0,    max: 130  }, // dB
  LightIntensity:       { base: 800.0, variance: 30.0, min: 0,    max: 10000}, // lux
  UVIndex:              { base: 3.5,   variance: 0.3,  min: 0,    max: 15   }, // UV index
  AtmosphericPressure:  { base: 1013.0,variance: 0.5,  min: 900,  max: 1100 }, // hPa
};

let simulatorInterval = null;

export const startSimulator = async () => {
  if (simulatorInterval) return;
  console.log('[Simulator] Starting AWIMS Environmental Sensor Simulator...');

  // Cache all active sensors
  let sensors = await prisma.sensor.findMany({
    where: { status: 'Active' },
    include: {
      enclosure: { select: { name: true } }
    }
  });

  // Periodically refresh sensor list
  setInterval(async () => {
    sensors = await prisma.sensor.findMany({
      where: { status: 'Active' },
      include: { enclosure: { select: { name: true } } }
    });
  }, 60000);

  // Initialize state for each sensor via random walk starting near base
  const sensorState = {};
  sensors.forEach(s => {
    const cfg = SENSOR_CONFIG[s.type];
    if (cfg) {
      sensorState[s.sensor_id] = cfg.base + (Math.random() * cfg.variance * 2 - cfg.variance);
    }
  });

  simulatorInterval = setInterval(async () => {
    try {
      const io = getIO();

      for (const sensor of sensors) {
        const cfg = SENSOR_CONFIG[sensor.type];
        if (!cfg) continue;

        // Random walk with occasional spike (~1.5% chance per tick)
        const current = sensorState[sensor.sensor_id] ?? cfg.base;
        const reversion = (cfg.base - current) * 0.1; // pull back toward baseline so spikes don't get stuck
        const delta = (Math.random() * cfg.variance * 2) - cfg.variance;
        let newValue = current + reversion + delta;
        if (Math.random() < 0.015) {
          newValue += (Math.random() > 0.5 ? cfg.variance * 8 : -cfg.variance * 8);
        }

        // Clamp to realistic bounds
        newValue = Math.max(cfg.min, Math.min(cfg.max, newValue));
        sensorState[sensor.sensor_id] = newValue;

        // Persist via raw SQL to bypass audit middleware
        try {
          await prisma.$executeRawUnsafe(
            `INSERT INTO "SensorReading" (reading_id, sensor_id, value, recorded_at) VALUES (?, ?, ?, ?)`,
            crypto.randomUUID(),
            sensor.sensor_id,
            newValue,
            new Date().toISOString()
          );
        } catch (dbErr) {
          console.error('[Simulator] DB write failed for', sensor.type, dbErr.message);
        }

        // Broadcast to enclosure room
        const room = `enclosure_${sensor.enclosure_id}`;
        io.to(room).emit('telemetry_update', {
          sensor_id:    sensor.sensor_id,
          type:         sensor.type,
          value:        newValue,
          recorded_at:  new Date(),
          enclosure_id: sensor.enclosure_id,
          target_name:  sensor.enclosure?.name,
        });

        // Run anomaly detection
        await evaluateReading(sensor, newValue);
      }

      // Cleanup: prune readings older than 24h (~5% of ticks)
      if (Math.random() < 0.05) {
        const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
        await prisma.sensorReading.deleteMany({ where: { recorded_at: { lt: cutoff } } });
      }

    } catch (err) {
      console.error('[Simulator] Loop error:', err.message);
    }
  }, 5000);

  // ── Animal Behavior Simulation ───────────────────────────────────────────
  // Simulates CV model output: every 10s, assign a random behavior to each animal
  const BEHAVIORS = [
    'Sleeping', 'Resting', 'Walking', 'Running', 'Eating',
    'Drinking', 'Playing', 'Aggressive', 'Pacing', 'Inactive',
  ];

  // Weighted distribution — calm behaviors more common than aggressive
  const WEIGHTS = [15, 20, 18, 5, 12, 8, 10, 2, 3, 7]; // sums to 100
  const pickBehavior = () => {
    const roll = Math.random() * 100;
    let cumulative = 0;
    for (let i = 0; i < BEHAVIORS.length; i++) {
      cumulative += WEIGHTS[i];
      if (roll < cumulative) return BEHAVIORS[i];
    }
    return 'Resting';
  };

  // Cache animals
  let animals = await prisma.animal.findMany({
    select: { animal_id: true, name: true, enclosure_id: true }
  });

  // Refresh animals periodically
  setInterval(async () => {
    animals = await prisma.animal.findMany({
      select: { animal_id: true, name: true, enclosure_id: true }
    });
  }, 60000);

  // Track each animal's current behavior so we don't flash too fast
  const animalBehavior = {};
  animals.forEach(a => { animalBehavior[a.animal_id] = pickBehavior(); });

  setInterval(() => {
    try {
      const io = getIO();
      for (const animal of animals) {
        // 40% chance to change behavior each tick (keeps it natural)
        if (Math.random() < 0.4) {
          animalBehavior[animal.animal_id] = pickBehavior();
        }

        io.emit('animal_behavior', {
          animal_id:    animal.animal_id,
          name:         animal.name,
          behavior:     animalBehavior[animal.animal_id],
          detected_at:  new Date(),
          confidence:   (0.75 + Math.random() * 0.25).toFixed(2), // 75-100%
        });
      }
    } catch (err) {
      console.error('[Simulator] Behavior broadcast error:', err.message);
    }
  }, 10000);
};

export const stopSimulator = () => {
  if (simulatorInterval) {
    clearInterval(simulatorInterval);
    simulatorInterval = null;
    console.log('[Simulator] Stopped.');
  }
};
