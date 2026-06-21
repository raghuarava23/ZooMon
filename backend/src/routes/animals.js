import express from 'express';
import prisma from '../prisma.js';
import { authenticateJWT, requireRole } from '../middleware/auth.js';
import { auditLoggerMiddleware } from '../middleware/audit.js';

const router = express.Router();

// Helper to check if Zookeeper has access to a specific enclosure
const getZookeeperEnclosures = async (employeeId) => {
  if (!employeeId) return [];
  const assignments = await prisma.enclosureAssignment.findMany({
    where: {
      employee_id: employeeId,
      assigned_to: null // Active assignments only
    },
    select: { enclosure_id: true }
  });
  return assignments.map(a => a.enclosure_id);
};

// GET /api/animals - List animals with pagination, search, filter
router.get('/', authenticateJWT, async (req, res) => {
  const { 
    page = 1, 
    limit = 20, 
    search = '', 
    species_id, 
    enclosure_id, 
    health_status, 
    sortBy = 'name', 
    sortOrder = 'asc' 
  } = req.query;

  const skip = (parseInt(page) - 1) * parseInt(limit);
  const take = parseInt(limit);

  try {
    // 1. Build where clause based on permissions
    let enclosureFilter = {};

    if (req.user.role === 'ZOOKEEPER') {
      const activeEnclosures = await getZookeeperEnclosures(req.user.employee_id);
      
      // If enclosure_id is specified in filter, check if keeper has access
      if (enclosure_id) {
        if (!activeEnclosures.includes(enclosure_id)) {
          return res.status(403).json({ error: 'Access forbidden. You are not assigned to this enclosure.' });
        }
        enclosureFilter = { enclosure_id };
      } else {
        enclosureFilter = { enclosure_id: { in: activeEnclosures } };
      }
    } else if (enclosure_id) {
      enclosureFilter = { enclosure_id };
    }

    const where = {
      ...enclosureFilter,
      ...(species_id && { species_id }),
      ...(health_status && { health_status }),
      ...(search && {
        OR: [
          { name: { contains: search } },
          { subspecies: { contains: search } },
          { species: { common_name: { contains: search } } }
        ]
      })
    };

    // 2. Fetch records
    const [animals, total] = await prisma.$transaction([
      prisma.animal.findMany({
        where,
        include: {
          species: true,
          enclosure: true
        },
        orderBy: { [sortBy]: sortOrder },
        skip,
        take
      }),
      prisma.animal.count({ where })
    ]);

    return res.json({
      data: animals,
      meta: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(total / take)
      }
    });
  } catch (error) {
    console.error('List Animals Error:', error);
    return res.status(500).json({ error: 'Server error listing animals.' });
  }
});

// GET /api/animals/:id - Get detailed animal profile
router.get('/:id', authenticateJWT, async (req, res) => {
  const { id } = req.params;

  try {
    const animal = await prisma.animal.findUnique({
      where: { animal_id: id },
      include: {
        species: true,
        enclosure: true
      }
    });

    if (!animal) {
      return res.status(404).json({ error: 'Animal not found.' });
    }

    // Role restriction check for Zookeepers
    if (req.user.role === 'ZOOKEEPER') {
      const activeEnclosures = await getZookeeperEnclosures(req.user.employee_id);
      if (!activeEnclosures.includes(animal.enclosure_id)) {
        return res.status(403).json({ error: 'Access forbidden. Animal is in an unassigned enclosure.' });
      }
    }

    // Calculate age on the fly based on date of birth
    const age = animal.date_of_birth 
      ? new Date().getFullYear() - new Date(animal.date_of_birth).getFullYear() 
      : null;

    return res.json({
      ...animal,
      age_years: age
    });
  } catch (error) {
    console.error('Get Animal Error:', error);
    return res.status(500).json({ error: 'Server error fetching animal.' });
  }
});

// POST /api/animals - Create animal (Admin only)
router.post('/', authenticateJWT, requireRole('ADMIN'), auditLoggerMiddleware, async (req, res) => {
  const { 
    name, 
    species_id, 
    subspecies, 
    gender, 
    date_of_birth, 
    weight_kg, 
    arrival_date, 
    origin, 
    health_status, 
    enclosure_id, 
    photograph_url, 
    notes 
  } = req.body;

  // Basic validation
  if (!name || !species_id || !gender || !weight_kg || !arrival_date || !origin || !health_status || !enclosure_id) {
    return res.status(400).json({ error: 'Missing required animal registry fields.' });
  }

  try {
    // Validate species and enclosure exist
    const species = await prisma.species.findUnique({ where: { species_id } });
    if (!species) return res.status(400).json({ error: 'Invalid species ID.' });

    const enclosure = await prisma.enclosure.findUnique({ where: { enclosure_id } });
    if (!enclosure) return res.status(400).json({ error: 'Invalid enclosure ID.' });

    // Enforce enclosure capacity
    const currentCount = await prisma.animal.count({ where: { enclosure_id } });
    if (currentCount >= enclosure.capacity) {
      return res.status(400).json({ error: `Selected enclosure ${enclosure.name} has reached its capacity limit.` });
    }

    const animal = await prisma.animal.create({
      data: {
        name,
        species_id,
        subspecies,
        gender,
        date_of_birth: date_of_birth ? new Date(date_of_birth) : null,
        weight_kg: parseFloat(weight_kg),
        arrival_date: new Date(arrival_date),
        origin,
        health_status,
        enclosure_id,
        photograph_url,
        notes
      },
      include: {
        species: true,
        enclosure: true
      }
    });

    return res.status(201).json(animal);
  } catch (error) {
    console.error('Create Animal Error:', error);
    return res.status(500).json({ error: 'Server error creating animal.' });
  }
});

// PUT /api/animals/:id - Update animal (Admin only)
router.put('/:id', authenticateJWT, requireRole('ADMIN'), auditLoggerMiddleware, async (req, res) => {
  const { id } = req.params;
  const data = req.body;

  try {
    const existing = await prisma.animal.findUnique({ where: { animal_id: id } });
    if (!existing) return res.status(404).json({ error: 'Animal not found.' });

    // Validate fields if changing
    if (data.species_id) {
      const species = await prisma.species.findUnique({ where: { species_id: data.species_id } });
      if (!species) return res.status(400).json({ error: 'Invalid species ID.' });
    }

    if (data.enclosure_id && data.enclosure_id !== existing.enclosure_id) {
      const enclosure = await prisma.enclosure.findUnique({ where: { enclosure_id: data.enclosure_id } });
      if (!enclosure) return res.status(400).json({ error: 'Invalid enclosure ID.' });

      const currentCount = await prisma.animal.count({ where: { enclosure_id: data.enclosure_id } });
      if (currentCount >= enclosure.capacity) {
        return res.status(400).json({ error: `Selected enclosure ${enclosure.name} has reached capacity.` });
      }
    }

    const updated = await prisma.animal.update({
      where: { animal_id: id },
      data: {
        ...data,
        date_of_birth: data.date_of_birth ? new Date(data.date_of_birth) : undefined,
        arrival_date: data.arrival_date ? new Date(data.arrival_date) : undefined,
        weight_kg: data.weight_kg ? parseFloat(data.weight_kg) : undefined
      },
      include: {
        species: true,
        enclosure: true
      }
    });

    return res.json(updated);
  } catch (error) {
    console.error('Update Animal Error:', error);
    return res.status(500).json({ error: 'Server error updating animal.' });
  }
});

// DELETE /api/animals/:id - Delete animal (Admin only)
router.delete('/:id', authenticateJWT, requireRole('ADMIN'), auditLoggerMiddleware, async (req, res) => {
  const { id } = req.params;

  try {
    const existing = await prisma.animal.findUnique({ where: { animal_id: id } });
    if (!existing) return res.status(404).json({ error: 'Animal not found.' });

    await prisma.animal.delete({ where: { animal_id: id } });
    return res.json({ message: 'Animal profile deleted successfully.' });
  } catch (error) {
    console.error('Delete Animal Error:', error);
    return res.status(500).json({ error: 'Server error deleting animal.' });
  }
});

// GET /api/animals/:id/history - Get medical, vaccination, and feeding history for an animal
router.get('/:id/history', authenticateJWT, async (req, res) => {
  const { id } = req.params;

  try {
    const animal = await prisma.animal.findUnique({
      where: { animal_id: id }
    });

    if (!animal) {
      return res.status(404).json({ error: 'Animal not found.' });
    }

    // Permissions check for Zookeepers
    if (req.user.role === 'ZOOKEEPER') {
      const activeEnclosures = await getZookeeperEnclosures(req.user.employee_id);
      if (!activeEnclosures.includes(animal.enclosure_id)) {
        return res.status(403).json({ error: 'Access forbidden. Animal is in an unassigned enclosure.' });
      }
    }

    // Fetch related records
    const medical = await prisma.medicalRecord.findMany({
      where: { animal_id: id },
      orderBy: { visit_date: 'desc' },
      include: { veterinarian: true }
    });

    const vaccinations = await prisma.vaccination.findMany({
      where: { animal_id: id },
      orderBy: { administered_date: 'desc' }
    });

    const feedings = await prisma.feedingLog.findMany({
      where: { animal_id: id },
      orderBy: { fed_at: 'desc' },
      take: 50 // Limit logs returned
    });

    const checkups = await prisma.healthCheckup.findMany({
      where: { animal_id: id },
      orderBy: { scheduled_date: 'desc' }
    });

    return res.json({
      animal_name: animal.name,
      medical_history: medical,
      vaccinations: vaccinations,
      feeding_history: feedings,
      checkups: checkups
    });
  } catch (error) {
    console.error('Animal History Error:', error);
    return res.status(500).json({ error: 'Server error fetching animal history.' });
  }
});

export default router;
