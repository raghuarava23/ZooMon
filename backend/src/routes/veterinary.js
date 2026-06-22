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

// POST /api/medical-records - Create record (Vet only, Admin also permitted for backup)
router.post('/medical-records', authenticateJWT, requireRole(['VETERINARIAN', 'ADMIN']), auditLoggerMiddleware, async (req, res) => {
  const { animal_id, visit_date, diagnosis, treatment, medication, veterinarian_id, follow_up_date, remarks } = req.body;

  if (!animal_id || !visit_date || !diagnosis || !treatment || !medication || !veterinarian_id) {
    return res.status(400).json({ error: 'Missing required medical record fields.' });
  }

  try {
    // Verify animal exists
    const animal = await prisma.animal.findUnique({ where: { animal_id } });
    if (!animal) return res.status(404).json({ error: 'Animal not found.' });

    // Verify veterinarian employee exists
    const vet = await prisma.employee.findUnique({ where: { employee_id: veterinarian_id } });
    if (!vet) return res.status(404).json({ error: 'Veterinarian not found.' });

    const record = await prisma.medicalRecord.create({
      data: {
        animal_id,
        visit_date: new Date(visit_date),
        diagnosis,
        treatment,
        medication,
        veterinarian_id,
        follow_up_date: follow_up_date ? new Date(follow_up_date) : null,
        remarks: remarks || ''
      },
      include: {
        animal: true,
        veterinarian: true
      }
    });

    return res.status(201).json(record);
  } catch (error) {
    console.error('Create Medical Record Error:', error);
    return res.status(500).json({ error: 'Server error creating medical record.' });
  }
});

// GET /api/medical-records - List all medical records (with Zookeeper enclosure limits)
router.get('/medical-records', authenticateJWT, async (req, res) => {
  try {
    let whereClause = {};

    if (req.user.role === 'ZOOKEEPER') {
      const activeEnclosures = await getZookeeperEnclosures(req.user.employee_id);
      whereClause.animal = { enclosure_id: { in: activeEnclosures } };
    }

    const records = await prisma.medicalRecord.findMany({
      where: whereClause,
      include: {
        animal: { include: { species: true } },
        veterinarian: true
      },
      orderBy: { visit_date: 'desc' }
    });

    return res.json(records);
  } catch (error) {
    console.error('List Medical Records Error:', error);
    return res.status(500).json({ error: 'Server error listing medical records.' });
  }
});

// GET /api/medical-records/animal/:id - Get medical history for an animal
router.get('/medical-records/animal/:id', authenticateJWT, async (req, res) => {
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

    const records = await prisma.medicalRecord.findMany({
      where: { animal_id: id },
      orderBy: { visit_date: 'desc' },
      include: { veterinarian: true }
    });

    return res.json(records);
  } catch (error) {
    console.error('Get Medical History Error:', error);
    return res.status(500).json({ error: 'Server error fetching medical history.' });
  }
});

// PUT /api/medical-records/:id - Update record (Vet/Admin only)
router.put('/medical-records/:id', authenticateJWT, requireRole(['VETERINARIAN', 'ADMIN']), auditLoggerMiddleware, async (req, res) => {
  const { id } = req.params;
  const data = req.body;

  try {
    const existing = await prisma.medicalRecord.findUnique({ where: { record_id: id } });
    if (!existing) return res.status(404).json({ error: 'Medical record not found.' });

    const updated = await prisma.medicalRecord.update({
      where: { record_id: id },
      data: {
        ...data,
        visit_date: data.visit_date ? new Date(data.visit_date) : undefined,
        follow_up_date: data.follow_up_date ? new Date(data.follow_up_date) : undefined
      }
    });

    return res.json(updated);
  } catch (error) {
    console.error('Update Medical Record Error:', error);
    return res.status(500).json({ error: 'Server error updating medical record.' });
  }
});

// POST /api/vaccinations - Add vaccination record (Vet/Admin only)
router.post('/vaccinations', authenticateJWT, requireRole(['VETERINARIAN', 'ADMIN']), auditLoggerMiddleware, async (req, res) => {
  const { animal_id, vaccine_name, administered_date, next_due_date, administered_by, batch_number } = req.body;

  if (!animal_id || !vaccine_name || !administered_date || !next_due_date || !administered_by || !batch_number) {
    return res.status(400).json({ error: 'Missing required vaccination fields.' });
  }

  try {
    const animal = await prisma.animal.findUnique({ where: { animal_id } });
    if (!animal) return res.status(404).json({ error: 'Animal not found.' });

    const record = await prisma.vaccination.create({
      data: {
        animal_id,
        vaccine_name,
        administered_date: new Date(administered_date),
        next_due_date: new Date(next_due_date),
        administered_by,
        batch_number
      }
    });

    return res.status(201).json(record);
  } catch (error) {
    console.error('Create Vaccination Error:', error);
    return res.status(500).json({ error: 'Server error creating vaccination record.' });
  }
});

// GET /api/vaccinations/animal/:id - Get vaccination history for an animal
router.get('/vaccinations/animal/:id', authenticateJWT, async (req, res) => {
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

    const records = await prisma.vaccination.findMany({
      where: { animal_id: id },
      orderBy: { administered_date: 'desc' }
    });

    return res.json(records);
  } catch (error) {
    console.error('Get Vaccination History Error:', error);
    return res.status(500).json({ error: 'Server error fetching vaccination history.' });
  }
});

// POST /api/checkups - Schedule checkup (Vet/Admin only)
router.post('/checkups', authenticateJWT, requireRole(['VETERINARIAN', 'ADMIN']), auditLoggerMiddleware, async (req, res) => {
  const { animal_id, scheduled_date, conducted_by, notes } = req.body;

  if (!animal_id || !scheduled_date || !conducted_by) {
    return res.status(400).json({ error: 'Missing required health checkup fields.' });
  }

  try {
    const animal = await prisma.animal.findUnique({ where: { animal_id } });
    if (!animal) return res.status(404).json({ error: 'Animal not found.' });

    const checkup = await prisma.healthCheckup.create({
      data: {
        animal_id,
        scheduled_date: new Date(scheduled_date),
        conducted_by,
        status: 'Scheduled',
        notes: notes || ''
      }
    });

    return res.status(201).json(checkup);
  } catch (error) {
    console.error('Schedule Checkup Error:', error);
    return res.status(500).json({ error: 'Server error scheduling checkup.' });
  }
});

// GET /api/checkups/upcoming - List upcoming checkups (next 30 days)
router.get('/checkups/upcoming', authenticateJWT, async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const thirtyDaysFromNow = new Date();
    thirtyDaysFromNow.setDate(today.getDate() + 30);
    thirtyDaysFromNow.setHours(23, 59, 59, 999);

    let whereClause = {
      scheduled_date: {
        gte: today,
        lte: thirtyDaysFromNow
      },
      status: 'Scheduled'
    };

    // Zookeeper role limitation: Filter checkups by assigned enclosures
    if (req.user.role === 'ZOOKEEPER') {
      const activeEnclosures = await getZookeeperEnclosures(req.user.employee_id);
      whereClause.animal = {
        enclosure_id: { in: activeEnclosures }
      };
    }

    const checkups = await prisma.healthCheckup.findMany({
      where: whereClause,
      include: {
        animal: {
          include: { species: true, enclosure: true }
        }
      },
      orderBy: { scheduled_date: 'asc' }
    });

    return res.json(checkups);
  } catch (error) {
    console.error('List Upcoming Checkups Error:', error);
    return res.status(500).json({ error: 'Server error listing upcoming checkups.' });
  }
});

// PUT /api/checkups/:id - Mark complete / update status (Vet/Admin only)
router.put('/checkups/:id', authenticateJWT, requireRole(['VETERINARIAN', 'ADMIN']), auditLoggerMiddleware, async (req, res) => {
  const { id } = req.params;
  const { status, notes, completed_date } = req.body;

  if (!status) {
    return res.status(400).json({ error: 'Status is required.' });
  }

  // Enforce valid checkup statuses
  const validStatuses = ['Scheduled', 'Completed', 'Missed'];
  if (!validStatuses.includes(status)) {
    return res.status(400).json({ error: `Invalid status. Must be one of: ${validStatuses.join(', ')}` });
  }

  try {
    const existing = await prisma.healthCheckup.findUnique({ where: { checkup_id: id } });
    if (!existing) return res.status(404).json({ error: 'Health checkup not found.' });

    const updated = await prisma.healthCheckup.update({
      where: { checkup_id: id },
      data: {
        status,
        notes: notes !== undefined ? notes : undefined,
        completed_date: status === 'Completed' ? (completed_date ? new Date(completed_date) : new Date()) : null
      }
    });

    return res.json(updated);
  } catch (error) {
    console.error('Update Checkup Status Error:', error);
    return res.status(500).json({ error: 'Server error updating checkup status.' });
  }
});

export default router;
