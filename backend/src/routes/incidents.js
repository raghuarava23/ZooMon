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

// GET /api/incidents - List all incidents with filters (status, type, severity, date range)
router.get('/', authenticateJWT, async (req, res) => {
  const { status, type, severity, startDate, endDate } = req.query;

  try {
    let dateRangeFilter = {};
    if (startDate && endDate) {
      dateRangeFilter = {
        date_time: {
          gte: new Date(startDate),
          lte: new Date(endDate)
        }
      };
    }

    let whereClause = {
      ...dateRangeFilter,
      ...(status && { status }),
      ...(type && { type }),
      ...(severity && { severity })
    };

    // Zookeeper access boundary: View only incidents they reported, are assigned to, or located in their enclosures
    if (req.user.role === 'ZOOKEEPER') {
      const activeEnclosures = await getZookeeperEnclosures(req.user.employee_id);
      whereClause = {
        ...whereClause,
        OR: [
          { reported_by_id: req.user.employee_id },
          { assigned_to_id: req.user.employee_id },
          { enclosure_id: { in: activeEnclosures } }
        ]
      };
    }

    const incidents = await prisma.incident.findMany({
      where: whereClause,
      include: {
        reported_by: { select: { name: true, role: true } },
        assigned_to: { select: { name: true, role: true } },
        animal: { select: { name: true } },
        enclosure: { select: { name: true } }
      },
      orderBy: { date_time: 'desc' }
    });

    return res.json(incidents);
  } catch (error) {
    console.error('List Incidents Error:', error);
    return res.status(500).json({ error: 'Server error listing incidents.' });
  }
});

// GET /api/incidents/open - All open or in-progress incidents
router.get('/open', authenticateJWT, async (req, res) => {
  try {
    let whereClause = {
      status: { in: ['Open', 'In Progress'] }
    };

    if (req.user.role === 'ZOOKEEPER') {
      const activeEnclosures = await getZookeeperEnclosures(req.user.employee_id);
      whereClause = {
        ...whereClause,
        OR: [
          { reported_by_id: req.user.employee_id },
          { assigned_to_id: req.user.employee_id },
          { enclosure_id: { in: activeEnclosures } }
        ]
      };
    }

    const openIncidents = await prisma.incident.findMany({
      where: whereClause,
      include: {
        reported_by: { select: { name: true } },
        assigned_to: { select: { name: true } },
        animal: { select: { name: true } },
        enclosure: { select: { name: true } }
      },
      orderBy: { severity: 'desc' } // Prioritize critical severity
    });

    return res.json(openIncidents);
  } catch (error) {
    console.error('List Open Incidents Error:', error);
    return res.status(500).json({ error: 'Server error retrieving active incidents.' });
  }
});

// GET /api/incidents/:id - Get incident detail
router.get('/:id', authenticateJWT, async (req, res) => {
  const { id } = req.params;

  try {
    const incident = await prisma.incident.findUnique({
      where: { incident_id: id },
      include: {
        reported_by: { select: { name: true, contact_number: true, email: true } },
        assigned_to: { select: { name: true, contact_number: true, email: true } },
        animal: true,
        enclosure: true
      }
    });

    if (!incident) {
      return res.status(404).json({ error: 'Incident report not found.' });
    }

    // Zookeeper access boundary check
    if (req.user.role === 'ZOOKEEPER') {
      const activeEnclosures = await getZookeeperEnclosures(req.user.employee_id);
      const isReportedByMe = incident.reported_by_id === req.user.employee_id;
      const isAssignedToMe = incident.assigned_to_id === req.user.employee_id;
      const isInMyEnclosure = incident.enclosure_id && activeEnclosures.includes(incident.enclosure_id);

      if (!isReportedByMe && !isAssignedToMe && !isInMyEnclosure) {
        return res.status(403).json({ error: 'Access forbidden. You do not have permissions to view this incident.' });
      }
    }

    return res.json(incident);
  } catch (error) {
    console.error('Get Incident Detail Error:', error);
    return res.status(500).json({ error: 'Server error fetching incident details.' });
  }
});

// POST /api/incidents - Report incident (All authenticated roles can submit)
router.post('/', authenticateJWT, auditLoggerMiddleware, async (req, res) => {
  const { type, description, severity, enclosure_id, animal_id } = req.body;

  if (!type || !description || !severity) {
    return res.status(400).json({ error: 'Missing required incident fields (type, description, severity).' });
  }

  // Validate incident type
  const validTypes = ['Animal Injury', 'Animal Escape', 'Staff Injury', 'Equipment Failure', 'Visitor Complaint', 'Other'];
  if (!validTypes.includes(type)) {
    return res.status(400).json({ error: `Invalid incident type. Must be one of: ${validTypes.join(', ')}` });
  }

  // Validate severity level
  const validSeverities = ['Low', 'Medium', 'High', 'Critical'];
  if (!validSeverities.includes(severity)) {
    return res.status(400).json({ error: `Invalid severity level. Must be one of: ${validSeverities.join(', ')}` });
  }

  const employeeId = req.user.employee_id;
  if (!employeeId) {
    return res.status(400).json({ error: 'Reporting user must be associated with an employee profile.' });
  }

  try {
    // Validate enclosure and animal relationship if specified
    if (enclosure_id) {
      const enclosure = await prisma.enclosure.findUnique({ where: { enclosure_id } });
      if (!enclosure) return res.status(404).json({ error: 'Enclosure not found.' });
    }

    if (animal_id) {
      const animal = await prisma.animal.findUnique({ where: { animal_id } });
      if (!animal) return res.status(404).json({ error: 'Animal not found.' });
    }

    const incident = await prisma.incident.create({
      data: {
        type,
        description,
        severity,
        reported_by_id: employeeId,
        enclosure_id: enclosure_id || null,
        animal_id: animal_id || null,
        status: 'Open'
      },
      include: { reported_by: { select: { name: true } } }
    });

    return res.status(201).json(incident);
  } catch (error) {
    console.error('Create Incident Error:', error);
    return res.status(500).json({ error: 'Server error filing incident report.' });
  }
});

// PUT /api/incidents/:id - Update status / assign / resolve incident
router.put('/:id', authenticateJWT, auditLoggerMiddleware, async (req, res) => {
  const { id } = req.params;
  const { status, assigned_to_id, resolution_notes } = req.body;

  try {
    const existing = await prisma.incident.findUnique({ where: { incident_id: id } });
    if (!existing) return res.status(404).json({ error: 'Incident not found.' });

    // Enforce role actions:
    // Only Admin can assign incidents.
    if (assigned_to_id && assigned_to_id !== existing.assigned_to_id) {
      if (req.user.role !== 'ADMIN') {
        return res.status(403).json({ error: 'Access forbidden. Only administrators can assign incidents.' });
      }
      const employee = await prisma.employee.findUnique({ where: { employee_id: assigned_to_id } });
      if (!employee) return res.status(404).json({ error: 'Assigned employee not found.' });
    }

    // Only Admin or the assigned employee can resolve/close/update details.
    if (req.user.role !== 'ADMIN' && existing.assigned_to_id !== req.user.employee_id) {
      return res.status(403).json({ error: 'Access forbidden. You are not assigned to resolve this incident.' });
    }

    const updateData = {};

    if (status) {
      const validStatuses = ['Open', 'In Progress', 'Resolved', 'Closed'];
      if (!validStatuses.includes(status)) {
        return res.status(400).json({ error: 'Invalid incident status.' });
      }
      updateData.status = status;

      // Automatically capture timestamps on resolution
      if (status === 'Resolved' || status === 'Closed') {
        updateData.resolved_at = new Date();
      }
    }

    if (assigned_to_id) {
      updateData.assigned_to_id = assigned_to_id;
      // Transition Open to In Progress if assigned
      if (existing.status === 'Open') {
        updateData.status = 'In Progress';
      }
    }

    if (resolution_notes !== undefined) {
      updateData.resolution_notes = resolution_notes;
    }

    const updated = await prisma.incident.update({
      where: { incident_id: id },
      data: updateData,
      include: {
        reported_by: { select: { name: true } },
        assigned_to: { select: { name: true } }
      }
    });

    return res.json(updated);
  } catch (error) {
    console.error('Update Incident Error:', error);
    return res.status(500).json({ error: 'Server error updating incident report.' });
  }
});

export default router;
