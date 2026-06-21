import express from 'express';
import bcrypt from 'bcryptjs';
import prisma from '../prisma.js';
import { authenticateJWT, requireRole } from '../middleware/auth.js';
import { auditLoggerMiddleware } from '../middleware/audit.js';

const router = express.Router();

// GET /api/staff - List employees with filters (department, role, status)
router.get('/', authenticateJWT, async (req, res) => {
  const { department, role, status } = req.query;

  try {
    const where = {
      ...(department && { department }),
      ...(role && { role }),
      ...(status && { status })
    };

    const staff = await prisma.employee.findMany({
      where,
      include: {
        user: {
          select: { username: true, role: true }
        },
        assignments: {
          where: { assigned_to: null }, // Active assignments
          include: { enclosure: true }
        }
      },
      orderBy: { name: 'asc' }
    });

    return res.json(staff);
  } catch (error) {
    console.error('List Staff Error:', error);
    return res.status(500).json({ error: 'Server error listing staff members.' });
  }
});

// GET /api/staff/:id - Employee profile
router.get('/:id', authenticateJWT, async (req, res) => {
  const { id } = req.params;

  // Enforce access: user can view their own profile, Admins can view any profile
  if (req.user.role !== 'ADMIN' && req.user.employee_id !== id) {
    return res.status(403).json({ error: 'Access forbidden. You can only view your own profile.' });
  }

  try {
    const employee = await prisma.employee.findUnique({
      where: { employee_id: id },
      include: {
        user: { select: { username: true, role: true } },
        shifts: { orderBy: { shift_date: 'desc' }, take: 10 },
        attendance: { orderBy: { date: 'desc' }, take: 10 },
        assignments: { include: { enclosure: true } }
      }
    });

    if (!employee) {
      return res.status(404).json({ error: 'Employee profile not found.' });
    }

    return res.json(employee);
  } catch (error) {
    console.error('Get Employee Error:', error);
    return res.status(500).json({ error: 'Server error fetching employee profile.' });
  }
});

// POST /api/staff - Add employee (Admin only)
router.post('/', authenticateJWT, requireRole('ADMIN'), auditLoggerMiddleware, async (req, res) => {
  const { name, role, department, contact_number, email, date_joined, status, username, password, system_role } = req.body;

  if (!name || !role || !department || !contact_number || !email || !date_joined || !status) {
    return res.status(400).json({ error: 'Missing required employee fields.' });
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      let createdUserId = null;

      // If credentials provided, create system User account first
      if (username && password && system_role) {
        // Validate username uniqueness
        const existingUser = await tx.user.findUnique({ where: { username } });
        if (existingUser) {
          throw new Error('Username is already taken.');
        }

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        const newUser = await tx.user.create({
          data: {
            username,
            password: hashedPassword,
            role: system_role // ADMIN, VETERINARIAN, ZOOKEEPER
          }
        });

        createdUserId = newUser.user_id;
      }

      // Create employee profile
      const employee = await tx.employee.create({
        data: {
          user_id: createdUserId,
          name,
          role,
          department,
          contact_number,
          email,
          date_joined: new Date(date_joined),
          status
        },
        include: { user: { select: { username: true, role: true } } }
      });

      return employee;
    });

    return res.status(201).json(result);
  } catch (error) {
    console.error('Add Employee Error:', error);
    return res.status(500).json({ error: error.message || 'Server error creating employee profile.' });
  }
});

// PUT /api/staff/:id - Update employee profile (Admin only)
router.put('/:id', authenticateJWT, requireRole('ADMIN'), auditLoggerMiddleware, async (req, res) => {
  const { id } = req.params;
  const data = req.body;

  try {
    const existing = await prisma.employee.findUnique({ where: { employee_id: id } });
    if (!existing) return res.status(404).json({ error: 'Employee profile not found.' });

    const updated = await prisma.employee.update({
      where: { employee_id: id },
      data: {
        ...data,
        date_joined: data.date_joined ? new Date(data.date_joined) : undefined
      }
    });

    return res.json(updated);
  } catch (error) {
    console.error('Update Employee Error:', error);
    return res.status(500).json({ error: 'Server error updating employee profile.' });
  }
});

// POST /api/staff/:id/assign-enclosure - Assign employee to enclosure (Admin only)
router.post('/:id/assign-enclosure', authenticateJWT, requireRole('ADMIN'), auditLoggerMiddleware, async (req, res) => {
  const { id: employeeId } = req.params;
  const { enclosure_id, assigned_from } = req.body;

  if (!enclosure_id || !assigned_from) {
    return res.status(400).json({ error: 'Missing enclosure_id or assigned_from date.' });
  }

  try {
    // 1. Verify employee exists and is active
    const employee = await prisma.employee.findUnique({ where: { employee_id: employeeId } });
    if (!employee) return res.status(404).json({ error: 'Employee not found.' });
    if (employee.status !== 'Active') {
      return res.status(400).json({ error: 'Cannot assign enclosure to an inactive employee.' });
    }

    // 2. Verify enclosure exists
    const enclosure = await prisma.enclosure.findUnique({ where: { enclosure_id } });
    if (!enclosure) return res.status(404).json({ error: 'Enclosure not found.' });

    // 3. Mark previous active assignment for this enclosure or employee as closed?
    // In this model, keepers can have multiple active enclosures concurrently. Let's just create a new one.
    const assignment = await prisma.enclosureAssignment.create({
      data: {
        employee_id: employeeId,
        enclosure_id,
        assigned_from: new Date(assigned_from)
      },
      include: {
        employee: true,
        enclosure: true
      }
    });

    return res.status(201).json(assignment);
  } catch (error) {
    console.error('Enclosure Assignment Error:', error);
    return res.status(500).json({ error: 'Server error creating enclosure assignment.' });
  }
});

// POST /api/shifts - Create shift (Admin only)
router.post('/shifts', authenticateJWT, requireRole('ADMIN'), auditLoggerMiddleware, async (req, res) => {
  const { employee_id, shift_date, shift_type, start_time, end_time } = req.body;

  if (!employee_id || !shift_date || !shift_type || !start_time || !end_time) {
    return res.status(400).json({ error: 'Missing required shift planning fields.' });
  }

  try {
    const employee = await prisma.employee.findUnique({ where: { employee_id } });
    if (!employee) return res.status(404).json({ error: 'Employee not found.' });

    const shift = await prisma.shift.create({
      data: {
        employee_id,
        shift_date: new Date(shift_date),
        shift_type,
        start_time,
        end_time
      },
      include: { employee: true }
    });

    return res.status(201).json(shift);
  } catch (error) {
    console.error('Create Shift Error:', error);
    return res.status(500).json({ error: 'Server error creating shift.' });
  }
});

// GET /api/shifts/schedule - Weekly schedule view (List shifts in a date range)
router.get('/shifts/schedule', authenticateJWT, async (req, res) => {
  const { startDate, endDate } = req.query;

  if (!startDate || !endDate) {
    return res.status(400).json({ error: 'startDate and endDate parameters are required.' });
  }

  try {
    const shifts = await prisma.shift.findMany({
      where: {
        shift_date: {
          gte: new Date(startDate),
          lte: new Date(endDate)
        }
      },
      include: {
        employee: {
          select: { name: true, role: true, department: true }
        }
      },
      orderBy: { shift_date: 'asc' }
    });

    return res.json(shifts);
  } catch (error) {
    console.error('Get Schedule Error:', error);
    return res.status(500).json({ error: 'Server error fetching weekly schedule.' });
  }
});

// POST /api/attendance - Mark attendance (Check-in or Check-out)
router.post('/attendance', authenticateJWT, auditLoggerMiddleware, async (req, res) => {
  const employeeId = req.user.employee_id;
  if (!employeeId) return res.status(400).json({ error: 'User is not linked to an employee profile.' });

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  try {
    // Check if check-in record already exists for today
    const existing = await prisma.attendance.findFirst({
      where: {
        employee_id: employeeId,
        date: today
      }
    });

    const timeString = new Date().toTimeString().slice(0, 5); // E.g. "09:04"

    if (existing) {
      // If checked-in but not checked-out, perform check-out
      if (!existing.check_out) {
        const updated = await prisma.attendance.update({
          where: { attendance_id: existing.attendance_id },
          data: { check_out: timeString }
        });
        return res.json({ message: 'Checked out successfully.', data: updated });
      } else {
        return res.status(400).json({ error: 'You have already checked in and out for today.' });
      }
    } else {
      // Determine status (Late if check-in is after 09:00, otherwise Present)
      const isLate = new Date().getHours() >= 9 && new Date().getMinutes() > 0;
      const status = isLate ? 'Late' : 'Present';

      const attendance = await prisma.attendance.create({
        data: {
          employee_id: employeeId,
          date: today,
          check_in: timeString,
          status
        }
      });

      return res.status(201).json({ message: 'Checked in successfully.', data: attendance });
    }
  } catch (error) {
    console.error('Mark Attendance Error:', error);
    return res.status(500).json({ error: 'Server error logging attendance.' });
  }
});

// GET /api/attendance/:employeeId - Attendance history
router.get('/attendance/:employeeId', authenticateJWT, async (req, res) => {
  const { employeeId } = req.params;

  // Access limits: can view own history, Admin can view anyone
  if (req.user.role !== 'ADMIN' && req.user.employee_id !== employeeId) {
    return res.status(403).json({ error: 'Access forbidden. You can only view your own attendance history.' });
  }

  try {
    const history = await prisma.attendance.findMany({
      where: { employee_id: employeeId },
      orderBy: { date: 'desc' }
    });

    return res.json(history);
  } catch (error) {
    console.error('Get Attendance History Error:', error);
    return res.status(500).json({ error: 'Server error fetching attendance logs.' });
  }
});

export default router;
