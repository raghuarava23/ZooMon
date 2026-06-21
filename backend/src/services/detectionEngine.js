import prisma from '../prisma.js';
import { getIO } from '../socket.js';

// Safety thresholds for each environmental sensor type
const THRESHOLDS = {
  Temperature:         { min: 5,    max: 38,   critMin: 0,   critMax: 42   }, // °C
  Humidity:            { min: 20,   max: 90,   critMin: 10,  critMax: 98   }, // %
  AirQuality:          { min: 0,    max: 150,  critMin: 0,   critMax: 250  }, // AQI (lower=better; >150 is Unhealthy)
  NoiseLevel:          { min: 0,    max: 70,   critMin: 0,   critMax: 90   }, // dB
  LightIntensity:      { min: 50,   max: 5000, critMin: 10,  critMax: 8000 }, // lux
  UVIndex:             { min: 0,    max: 8,    critMin: 0,   critMax: 11   }, // UV index
  AtmosphericPressure: { min: 970,  max: 1050, critMin: 950, critMax: 1070 }, // hPa
};

const SENSOR_UNITS = {
  Temperature: '°C', Humidity: '%', AirQuality: ' AQI',
  NoiseLevel: ' dB', LightIntensity: ' lux', UVIndex: '', AtmosphericPressure: ' hPa',
};

export const evaluateReading = async (sensor, value) => {
  const threshold = THRESHOLDS[sensor.type];
  if (!threshold) return;

  let isAnomaly = false;
  let isCritical = false;
  const unit = SENSOR_UNITS[sensor.type] || '';

  if (value < threshold.min) {
    isAnomaly = true;
    isCritical = value < threshold.critMin;
  } else if (value > threshold.max) {
    isAnomaly = true;
    isCritical = value > threshold.critMax;
  }

  if (!isAnomaly) return;

  const severity = isCritical ? 'Critical' : 'Warning';
  const direction = value < threshold.min ? 'dropped below safe minimum' : 'exceeded safe maximum';
  const message = `[${sensor.enclosure?.name || 'Enclosure'}] ${sensor.type} ${direction}: ${value.toFixed(1)}${unit}`;

  // 1. Create Alert record (raw to skip audit middleware)
  let alert;
  try {
    alert = await prisma.alert.create({
      data: {
        severity,
        message,
        enclosure_id: sensor.enclosure_id,
      },
      include: {
        enclosure: { select: { name: true } }
      }
    });
  } catch (err) {
    console.error('[Detection] Failed to create alert:', err.message);
    return;
  }

  // 2. Broadcast alert via Socket.IO
  try {
    const io = getIO();
    io.emit('awims_alert_global', alert);
    io.to(`enclosure_${sensor.enclosure_id}`).emit('awims_alert', alert);
  } catch (err) {
    // Socket may not be ready yet
  }

  // 3. Auto-escalate Critical alerts to Incident tickets
  if (isCritical) {
    try {
      const admin = await prisma.employee.findFirst({ where: { role: 'Admin' } });
      if (admin) {
        await prisma.incident.create({
          data: {
            type: 'Equipment Failure',
            description: `Auto-escalated Critical Sensor Alert: ${message}`,
            severity: 'Critical',
            status: 'Open',
            reported_by_id: admin.employee_id,
            assigned_to_id: admin.employee_id,
            enclosure_id: sensor.enclosure_id,
          }
        });
        console.log(`[Detection] Critical alert escalated to Incident.`);
      }
    } catch (err) {
      console.error('[Detection] Failed to escalate incident:', err.message);
    }
  }
};
