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

// GET /api/enclosures - List all enclosures with occupancy statistics
router.get('/', authenticateJWT, async (req, res) => {
  try {
    const enclosures = await prisma.enclosure.findMany({
      include: {
        _count: {
          select: { animals: true }
        }
      }
    });

    // Map response to match requested fields and calculate current occupancy
    const formatted = enclosures.map(e => ({
      enclosure_id: e.enclosure_id,
      name: e.name,
      habitat_type: e.habitat_type,
      area_sqm: e.area_sqm,
      capacity: e.capacity,
      current_occupancy: e._count.animals,
      maintenance_status: e.maintenance_status,
      description: e.description,
      location_zone: e.location_zone,
      created_at: e.created_at,
      updated_at: e.updated_at
    }));

    return res.json(formatted);
  } catch (error) {
    console.error('List Enclosures Error:', error);
    return res.status(500).json({ error: 'Server error listing enclosures.' });
  }
});

// GET /api/enclosures/:id - Get enclosure detail with resident animal list
router.get('/:id', authenticateJWT, async (req, res) => {
  const { id } = req.params;

  try {
    const enclosure = await prisma.enclosure.findUnique({
      where: { enclosure_id: id },
      include: {
        animals: {
          include: { species: true }
        }
      }
    });

    if (!enclosure) {
      return res.status(404).json({ error: 'Enclosure not found.' });
    }

    // Role check: Zookeepers can only view details of enclosures they are assigned to
    if (req.user.role === 'ZOOKEEPER') {
      const activeEnclosures = await getZookeeperEnclosures(req.user.employee_id);
      if (!activeEnclosures.includes(id)) {
        return res.status(403).json({ error: 'Access forbidden. You are not assigned to this enclosure.' });
      }
    }

    const current_occupancy = enclosure.animals.length;

    return res.json({
      ...enclosure,
      current_occupancy
    });
  } catch (error) {
    console.error('Get Enclosure Detail Error:', error);
    return res.status(500).json({ error: 'Server error fetching enclosure details.' });
  }
});

// POST /api/enclosures - Create enclosure (Admin only)
router.post('/', authenticateJWT, requireRole('ADMIN'), auditLoggerMiddleware, async (req, res) => {
  const { name, habitat_type, area_sqm, capacity, maintenance_status, description, location_zone } = req.body;

  if (!name || !habitat_type || !area_sqm || !capacity || !maintenance_status || !description) {
    return res.status(400).json({ error: 'Missing required enclosure fields.' });
  }

  try {
    const enclosure = await prisma.enclosure.create({
      data: {
        name,
        habitat_type,
        area_sqm: parseFloat(area_sqm),
        capacity: parseInt(capacity),
        maintenance_status,
        description,
        location_zone
      }
    });

    return res.status(201).json(enclosure);
  } catch (error) {
    console.error('Create Enclosure Error:', error);
    return res.status(500).json({ error: 'Server error creating enclosure.' });
  }
});

// PUT /api/enclosures/:id - Update enclosure (Admin only)
router.put('/:id', authenticateJWT, requireRole('ADMIN'), auditLoggerMiddleware, async (req, res) => {
  const { id } = req.params;
  const data = req.body;

  try {
    const existing = await prisma.enclosure.findUnique({ where: { enclosure_id: id } });
    if (!existing) return res.status(404).json({ error: 'Enclosure not found.' });

    const updated = await prisma.enclosure.update({
      where: { enclosure_id: id },
      data: {
        ...data,
        area_sqm: data.area_sqm ? parseFloat(data.area_sqm) : undefined,
        capacity: data.capacity ? parseInt(data.capacity) : undefined
      }
    });

    return res.json(updated);
  } catch (error) {
    console.error('Update Enclosure Error:', error);
    return res.status(500).json({ error: 'Server error updating enclosure.' });
  }
});

// DELETE /api/enclosures/:id - Delete enclosure (Admin only, only if empty)
router.delete('/:id', authenticateJWT, requireRole('ADMIN'), auditLoggerMiddleware, async (req, res) => {
  const { id } = req.params;

  try {
    const enclosure = await prisma.enclosure.findUnique({
      where: { enclosure_id: id },
      include: {
        _count: {
          select: { animals: true }
        }
      }
    });

    if (!enclosure) {
      return res.status(404).json({ error: 'Enclosure not found.' });
    }

    // Check if enclosure is empty
    if (enclosure._count.animals > 0) {
      return res.status(400).json({ error: 'Cannot delete enclosure. There are animals currently housed inside.' });
    }

    await prisma.enclosure.delete({ where: { enclosure_id: id } });
    return res.json({ message: 'Enclosure deleted successfully.' });
  } catch (error) {
    console.error('Delete Enclosure Error:', error);
    return res.status(500).json({ error: 'Server error deleting enclosure.' });
  }
});

// POST /api/enclosures/:id/transfer - Transfer animal to another enclosure (Admin only)
router.post('/:id/transfer', authenticateJWT, requireRole('ADMIN'), auditLoggerMiddleware, async (req, res) => {
  const { id: sourceEnclosureId } = req.params;
  const { animal_id, target_enclosure_id } = req.body;

  if (!animal_id || !target_enclosure_id) {
    return res.status(400).json({ error: 'Missing animal_id or target_enclosure_id.' });
  }

  try {
    // 1. Verify animal exists and is currently in the source enclosure
    const animal = await prisma.animal.findUnique({ where: { animal_id } });
    if (!animal) return res.status(404).json({ error: 'Animal not found.' });
    if (animal.enclosure_id !== sourceEnclosureId) {
      return res.status(400).json({ error: 'Animal is not currently housed in this enclosure.' });
    }

    // 2. Verify target enclosure exists and check capacity limits
    const targetEnclosure = await prisma.enclosure.findUnique({ where: { enclosure_id: target_enclosure_id } });
    if (!targetEnclosure) return res.status(404).json({ error: 'Target enclosure not found.' });

    const targetCount = await prisma.animal.count({ where: { enclosure_id: target_enclosure_id } });
    if (targetCount >= targetEnclosure.capacity) {
      return res.status(400).json({ error: `Transfer failed. Target enclosure ${targetEnclosure.name} has reached its capacity.` });
    }

    // 3. Perform transfer
    const updatedAnimal = await prisma.animal.update({
      where: { animal_id },
      data: { enclosure_id: target_enclosure_id },
      include: { enclosure: true }
    });

    return res.json({
      message: `Successfully transferred ${animal.name} to ${updatedAnimal.enclosure.name}.`,
      animal: updatedAnimal
    });
  } catch (error) {
    console.error('Transfer Animal Error:', error);
    return res.status(500).json({ error: 'Server error performing animal transfer.' });
  }
});

export default router;
