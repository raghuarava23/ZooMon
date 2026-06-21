import express from 'express';
import prisma from '../prisma.js';
import { authenticateJWT } from '../middleware/auth.js';

const router = express.Router();

router.use(authenticateJWT);

// Get all AWIMS alerts
router.get('/', async (req, res) => {
  try {
    const { status, limit = 50 } = req.query;
    
    let where = {};
    if (status === 'resolved') where.is_resolved = true;
    else if (status === 'active') where.is_resolved = false;

    const alerts = await prisma.alert.findMany({
      where,
      orderBy: { created_at: 'desc' },
      take: parseInt(limit),
      include: {
        animal: { select: { name: true, species: { select: { common_name: true } } } },
        enclosure: { select: { name: true } },
      }
    });

    res.json({ data: alerts });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Mark alert as resolved
router.post('/:alert_id/resolve', async (req, res) => {
  try {
    const { alert_id } = req.params;
    
    const alert = await prisma.alert.update({
      where: { alert_id },
      data: { is_resolved: true, resolved_at: new Date() }
    });

    res.json({ message: 'Alert resolved successfully', data: alert });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
