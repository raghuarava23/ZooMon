import express from 'express';
import prisma from '../prisma.js';
import { authenticateJWT, requireRole } from '../middleware/auth.js';
import { auditLoggerMiddleware } from '../middleware/audit.js';

const router = express.Router();

// GET /api/assets - List with category and status filters
router.get('/', authenticateJWT, async (req, res) => {
  const { category, status } = req.query;

  try {
    const where = {
      ...(category && { category }),
      ...(status && { status })
    };

    const assets = await prisma.asset.findMany({
      where,
      include: {
        enclosure: { select: { name: true } }
      },
      orderBy: { name: 'asc' }
    });

    return res.json(assets);
  } catch (error) {
    console.error('List Assets Error:', error);
    return res.status(500).json({ error: 'Server error listing assets.' });
  }
});

// GET /api/assets/due-maintenance - Assets due for maintenance (next 30 days or past due)
router.get('/due-maintenance', authenticateJWT, async (req, res) => {
  try {
    const thirtyDaysFromNow = new Date();
    thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);

    const assets = await prisma.asset.findMany({
      where: {
        next_maintenance_date: {
          lte: thirtyDaysFromNow
        },
        status: { not: 'Retired' }
      },
      include: {
        enclosure: { select: { name: true } }
      },
      orderBy: { next_maintenance_date: 'asc' }
    });

    return res.json(assets);
  } catch (error) {
    console.error('List Due Maintenance Error:', error);
    return res.status(500).json({ error: 'Server error retrieving assets due for maintenance.' });
  }
});

// GET /api/assets/:id - Get asset details and maintenance history
router.get('/:id', authenticateJWT, async (req, res) => {
  const { id } = req.params;

  try {
    const asset = await prisma.asset.findUnique({
      where: { asset_id: id },
      include: {
        enclosure: true,
        maintenance: { orderBy: { maintenance_date: 'desc' } }
      }
    });

    if (!asset) {
      return res.status(404).json({ error: 'Asset not found.' });
    }

    return res.json(asset);
  } catch (error) {
    console.error('Get Asset Error:', error);
    return res.status(500).json({ error: 'Server error fetching asset details.' });
  }
});

// POST /api/assets - Add asset (Admin only)
router.post('/', authenticateJWT, requireRole('ADMIN'), auditLoggerMiddleware, async (req, res) => {
  const { name, category, purchase_date, purchase_cost, status, serial_number, notes } = req.body;

  if (!name || !category || !purchase_date || !purchase_cost || !status || !serial_number) {
    return res.status(400).json({ error: 'Missing required asset fields.' });
  }

  // Validate Category
  const validCategories = ['Vehicle', 'Medical Equipment', 'Cleaning Equipment', 'Communication Device', 'IT Equipment', 'Other'];
  if (!validCategories.includes(category)) {
    return res.status(400).json({ error: `Invalid category. Must be one of: ${validCategories.join(', ')}` });
  }

  // Validate Status
  const validStatusList = ['Available', 'In Use', 'Under Maintenance', 'Retired'];
  if (!validStatusList.includes(status)) {
    return res.status(400).json({ error: `Invalid status. Must be one of: ${validStatusList.join(', ')}` });
  }

  try {
    const asset = await prisma.asset.create({
      data: {
        name,
        category,
        purchase_date: new Date(purchase_date),
        purchase_cost: parseFloat(purchase_cost),
        status,
        serial_number,
        notes: notes || ''
      }
    });

    return res.status(201).json(asset);
  } catch (error) {
    console.error('Create Asset Error:', error);
    return res.status(500).json({ error: 'Server error creating asset.' });
  }
});

// PUT /api/assets/:id - Update asset details (Admin only)
router.put('/:id', authenticateJWT, requireRole('ADMIN'), auditLoggerMiddleware, async (req, res) => {
  const { id } = req.params;
  const data = req.body;

  try {
    const existing = await prisma.asset.findUnique({ where: { asset_id: id } });
    if (!existing) return res.status(404).json({ error: 'Asset not found.' });

    const updated = await prisma.asset.update({
      where: { asset_id: id },
      data: {
        ...data,
        purchase_date: data.purchase_date ? new Date(data.purchase_date) : undefined,
        purchase_cost: data.purchase_cost ? parseFloat(data.purchase_cost) : undefined,
        last_maintenance_date: data.last_maintenance_date ? new Date(data.last_maintenance_date) : undefined,
        next_maintenance_date: data.next_maintenance_date ? new Date(data.next_maintenance_date) : undefined
      }
    });

    return res.json(updated);
  } catch (error) {
    console.error('Update Asset Error:', error);
    return res.status(500).json({ error: 'Server error updating asset.' });
  }
});

// POST /api/assets/:id/assign - Assign asset to employee or enclosure (Admin only)
router.post('/:id/assign', authenticateJWT, requireRole('ADMIN'), auditLoggerMiddleware, async (req, res) => {
  const { id } = req.params;
  const { assigned_to_employee_id, assigned_to_enclosure_id } = req.body;

  try {
    const existing = await prisma.asset.findUnique({ where: { asset_id: id } });
    if (!existing) return res.status(404).json({ error: 'Asset not found.' });

    // Validate relationships if provided
    if (assigned_to_employee_id) {
      const employee = await prisma.employee.findUnique({ where: { employee_id: assigned_to_employee_id } });
      if (!employee) return res.status(404).json({ error: 'Employee not found.' });
    }

    if (assigned_to_enclosure_id) {
      const enclosure = await prisma.enclosure.findUnique({ where: { enclosure_id: assigned_to_enclosure_id } });
      if (!enclosure) return res.status(404).json({ error: 'Enclosure not found.' });
    }

    const updated = await prisma.asset.update({
      where: { asset_id: id },
      data: {
        assigned_to_employee_id: assigned_to_employee_id || null,
        assigned_to_enclosure_id: assigned_to_enclosure_id || null,
        // Mark status as In Use if assigned to employee or enclosure
        status: (assigned_to_employee_id || assigned_to_enclosure_id) ? 'In Use' : 'Available'
      }
    });

    return res.json(updated);
  } catch (error) {
    console.error('Assign Asset Error:', error);
    return res.status(500).json({ error: 'Server error assigning asset.' });
  }
});

// POST /api/assets/:id/maintain - Log maintenance event (Admin only)
router.post('/:id/maintain', authenticateJWT, requireRole('ADMIN'), auditLoggerMiddleware, async (req, res) => {
  const { id } = req.params;
  const { maintenance_date, cost, description, performed_by, next_maintenance_date, mark_status } = req.body;

  if (!maintenance_date || cost === undefined || !description || !performed_by) {
    return res.status(400).json({ error: 'Missing required maintenance logging fields.' });
  }

  try {
    const asset = await prisma.asset.findUnique({ where: { asset_id: id } });
    if (!asset) return res.status(404).json({ error: 'Asset not found.' });

    const result = await prisma.$transaction(async (tx) => {
      // 1. Create maintenance log
      const log = await tx.assetMaintenance.create({
        data: {
          asset_id: id,
          maintenance_date: new Date(maintenance_date),
          cost: parseFloat(cost),
          description,
          performed_by
        }
      });

      // 2. Update asset info
      await tx.asset.update({
        where: { asset_id: id },
        data: {
          last_maintenance_date: new Date(maintenance_date),
          next_maintenance_date: next_maintenance_date ? new Date(next_maintenance_date) : null,
          status: mark_status || 'Available' // Re-mark as Available by default after maintenance
        }
      });

      return log;
    });

    return res.status(201).json(result);
  } catch (error) {
    console.error('Log Maintenance Error:', error);
    return res.status(500).json({ error: 'Server error recording maintenance event.' });
  }
});

export default router;
