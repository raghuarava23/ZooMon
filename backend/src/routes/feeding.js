import express from 'express';
import prisma from '../prisma.js';
import { authenticateJWT, requireRole } from '../middleware/auth.js';
import { auditLoggerMiddleware } from '../middleware/audit.js';

const router = express.Router();

// Helper to check active zookeeper enclosures
const getZookeeperEnclosures = async (employeeId) => {
  if (!employeeId) return [];
  const assignments = await prisma.enclosureAssignment.findMany({
    where: { employee_id: employeeId, assigned_to: null },
    select: { enclosure_id: true }
  });
  return assignments.map(a => a.enclosure_id);
};

// POST /api/feeding/schedules - Create schedule (Admin only)
router.post('/schedules', authenticateJWT, requireRole('ADMIN'), auditLoggerMiddleware, async (req, res) => {
  const { animal_id, food_type, quantity_kg, feeding_time, frequency, assigned_keeper_id, active } = req.body;

  if (!animal_id || !food_type || !quantity_kg || !feeding_time || !frequency || !assigned_keeper_id) {
    return res.status(400).json({ error: 'Missing required feeding schedule fields.' });
  }

  try {
    const animal = await prisma.animal.findUnique({ where: { animal_id } });
    if (!animal) return res.status(404).json({ error: 'Animal not found.' });

    const keeper = await prisma.employee.findUnique({ where: { employee_id: assigned_keeper_id } });
    if (!keeper) return res.status(404).json({ error: 'Assigned keeper employee not found.' });

    const schedule = await prisma.feedingSchedule.create({
      data: {
        animal_id,
        food_type,
        quantity_kg: parseFloat(quantity_kg),
        feeding_time,
        frequency,
        assigned_keeper_id,
        active: active !== undefined ? active : true
      },
      include: { animal: true }
    });

    return res.status(201).json(schedule);
  } catch (error) {
    console.error('Create Feeding Schedule Error:', error);
    return res.status(500).json({ error: 'Server error creating feeding schedule.' });
  }
});

// GET /api/feeding/schedules - List all schedules (with Zookeeper limits)
router.get('/schedules', authenticateJWT, async (req, res) => {
  try {
    let whereClause = {};

    if (req.user.role === 'ZOOKEEPER') {
      const activeEnclosures = await getZookeeperEnclosures(req.user.employee_id);
      whereClause.animal = {
        enclosure_id: { in: activeEnclosures }
      };
    }

    const schedules = await prisma.feedingSchedule.findMany({
      where: whereClause,
      include: {
        animal: {
          include: { species: true, enclosure: true }
        }
      }
    });

    return res.json(schedules);
  } catch (error) {
    console.error('List Schedules Error:', error);
    return res.status(500).json({ error: 'Server error listing schedules.' });
  }
});

// PUT /api/feeding/schedules/:id - Update schedule (Admin only)
router.put('/schedules/:id', authenticateJWT, requireRole('ADMIN'), auditLoggerMiddleware, async (req, res) => {
  const { id } = req.params;
  const data = req.body;

  try {
    const existing = await prisma.feedingSchedule.findUnique({ where: { schedule_id: id } });
    if (!existing) return res.status(404).json({ error: 'Feeding schedule not found.' });

    const updated = await prisma.feedingSchedule.update({
      where: { schedule_id: id },
      data: {
        ...data,
        quantity_kg: data.quantity_kg ? parseFloat(data.quantity_kg) : undefined
      }
    });

    return res.json(updated);
  } catch (error) {
    console.error('Update Schedule Error:', error);
    return res.status(500).json({ error: 'Server error updating schedule.' });
  }
});

// POST /api/feeding/logs - Record feeding event (Zookeepers and Admins allowed)
router.post('/logs', authenticateJWT, requireRole(['ZOOKEEPER', 'ADMIN']), auditLoggerMiddleware, async (req, res) => {
  const { schedule_id, animal_id, food_type, quantity_kg, was_consumed, remarks } = req.body;

  if (!animal_id || !food_type || !quantity_kg || was_consumed === undefined) {
    return res.status(400).json({ error: 'Missing required feeding log fields.' });
  }

  try {
    // 1. Verify animal exists and zookeeper is authorized
    const animal = await prisma.animal.findUnique({ where: { animal_id } });
    if (!animal) return res.status(404).json({ error: 'Animal not found.' });

    if (req.user.role === 'ZOOKEEPER') {
      const activeEnclosures = await getZookeeperEnclosures(req.user.employee_id);
      if (!activeEnclosures.includes(animal.enclosure_id)) {
        return res.status(403).json({ error: 'Access forbidden. Animal is in an unassigned enclosure.' });
      }
    }

    // 2. Perform feeding log and inventory update in a transaction
    const result = await prisma.$transaction(async (tx) => {
      // Create feeding log
      const log = await tx.feedingLog.create({
        data: {
          schedule_id: schedule_id || null,
          animal_id,
          food_type,
          quantity_kg: parseFloat(quantity_kg),
          keeper_id: req.user.employee_id || 'SYSTEM',
          was_consumed: Boolean(was_consumed),
          remarks: remarks || ''
        }
      });

      // Try to find a matching inventory item (case-insensitive search)
      const inventoryItems = await tx.inventoryItem.findMany();
      const match = inventoryItems.find(item => 
        item.name.toLowerCase().includes(food_type.toLowerCase()) || 
        food_type.toLowerCase().includes(item.name.toLowerCase())
      );

      if (match && was_consumed) {
        // Log inventory transaction (OUT)
        await tx.inventoryTransaction.create({
          data: {
            item_id: match.item_id,
            type: 'OUT',
            quantity: parseFloat(quantity_kg),
            reference: `Feeding Log #${log.log_id.slice(0, 8)}`,
            performed_by: req.user.employee_name || 'Zookeeper'
          }
        });

        // Decrement item stock level
        await tx.inventoryItem.update({
          where: { item_id: match.item_id },
          data: {
            current_stock: {
              decrement: parseFloat(quantity_kg)
            }
          }
        });
      }

      return log;
    });

    return res.status(201).json(result);
  } catch (error) {
    console.error('Create Feeding Log Error:', error);
    return res.status(500).json({ error: 'Server error recording feeding event.' });
  }
});

// GET /api/feeding/logs/animal/:id - Get feeding history for an animal
router.get('/logs/animal/:id', authenticateJWT, async (req, res) => {
  const { id } = req.params;

  try {
    const animal = await prisma.animal.findUnique({ where: { animal_id: id } });
    if (!animal) return res.status(404).json({ error: 'Animal not found.' });

    // Zookeeper access boundary check
    if (req.user.role === 'ZOOKEEPER') {
      const activeEnclosures = await getZookeeperEnclosures(req.user.employee_id);
      if (!activeEnclosures.includes(animal.enclosure_id)) {
        return res.status(403).json({ error: 'Access forbidden. You are not assigned to this animal\'s enclosure.' });
      }
    }

    const logs = await prisma.feedingLog.findMany({
      where: { animal_id: id },
      orderBy: { fed_at: 'desc' }
    });

    return res.json(logs);
  } catch (error) {
    console.error('Get Feeding History Error:', error);
    return res.status(500).json({ error: 'Server error fetching feeding logs.' });
  }
});

// GET /api/feeding/logs/today - Today's feeding log / checklist for keeper
router.get('/logs/today', authenticateJWT, async (req, res) => {
  try {
    const employeeId = req.user.employee_id;
    if (!employeeId) return res.status(400).json({ error: 'User is not mapped to an employee profile.' });

    // Find enclosures assigned to this keeper
    const activeEnclosures = await getZookeeperEnclosures(employeeId);

    // Find all active schedules for animals in these enclosures
    const schedules = await prisma.feedingSchedule.findMany({
      where: {
        active: true,
        animal: {
          enclosure_id: { in: activeEnclosures }
        }
      },
      include: {
        animal: {
          include: { enclosure: true, species: true }
        }
      }
    });

    // Find today's feeding logs for these schedules
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const todayLogs = await prisma.feedingLog.findMany({
      where: {
        fed_at: { gte: todayStart },
        schedule_id: { in: schedules.map(s => s.schedule_id) }
      }
    });

    // Construct checklist by mapping schedules and checking off if a log exists for today
    const checklist = schedules.map(s => {
      const logsForSched = todayLogs.filter(l => l.schedule_id === s.schedule_id);
      return {
        schedule_id: s.schedule_id,
        feeding_time: s.feeding_time,
        food_type: s.food_type,
        quantity_kg: s.quantity_kg,
        animal: {
          animal_id: s.animal.animal_id,
          name: s.animal.name,
          species: s.animal.species.common_name,
          enclosure: s.animal.enclosure.name
        },
        fed_today: logsForSched.length > 0,
        logs: logsForSched
      };
    });

    return res.json(checklist);
  } catch (error) {
    console.error('Get Today Logs Checklist Error:', error);
    return res.status(500).json({ error: 'Server error fetching today\'s feeding checklist.' });
  }
});

// GET /api/feeding/reports/consumption - Consumption report (date range, by animal/species)
router.get('/reports/consumption', authenticateJWT, async (req, res) => {
  const { startDate, endDate, animal_id, species_id } = req.query;

  if (!startDate || !endDate) {
    return res.status(400).json({ error: 'startDate and endDate parameters are required.' });
  }

  try {
    let whereClause = {
      fed_at: {
        gte: new Date(startDate),
        lte: new Date(endDate)
      },
      was_consumed: true
    };

    if (animal_id) {
      whereClause.animal_id = animal_id;
    } else if (species_id) {
      whereClause.animal = {
        species_id: species_id
      };
    }

    // Role bounds check for Zookeepers
    if (req.user.role === 'ZOOKEEPER') {
      const activeEnclosures = await getZookeeperEnclosures(req.user.employee_id);
      whereClause.animal = {
        ...whereClause.animal,
        enclosure_id: { in: activeEnclosures }
      };
    }

    const logs = await prisma.feedingLog.findMany({
      where: whereClause,
      include: {
        animal: {
          include: { species: true }
        }
      },
      orderBy: { fed_at: 'asc' }
    });

    // Group logs by food type and count consumption
    const summary = {};
    logs.forEach(log => {
      const key = log.food_type;
      if (!summary[key]) {
        summary[key] = {
          food_type: log.food_type,
          total_quantity_kg: 0,
          feed_count: 0
        };
      }
      summary[key].total_quantity_kg += log.quantity_kg;
      summary[key].feed_count += 1;
    });

    return res.json({
      startDate,
      endDate,
      total_records: logs.length,
      consumption_summary: Object.values(summary),
      logs: logs.map(l => ({
        log_id: l.log_id,
        fed_at: l.fed_at,
        animal_name: l.animal.name,
        species: l.animal.species.common_name,
        food_type: l.food_type,
        quantity_kg: l.quantity_kg
      }))
    });
  } catch (error) {
    console.error('Consumption Report Error:', error);
    return res.status(500).json({ error: 'Server error generating consumption report.' });
  }
});

export default router;
