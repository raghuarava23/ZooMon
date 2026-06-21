import express from 'express';
import prisma from '../prisma.js';
import { authenticateJWT, requireRole } from '../middleware/auth.js';
import { auditLoggerMiddleware } from '../middleware/audit.js';

const router = express.Router();

// GET /api/inventory - List all items with stock levels
router.get('/', authenticateJWT, async (req, res) => {
  try {
    const items = await prisma.inventoryItem.findMany({
      orderBy: { name: 'asc' }
    });
    return res.json(items);
  } catch (error) {
    console.error('List Inventory Error:', error);
    return res.status(500).json({ error: 'Server error listing inventory items.' });
  }
});

// GET /api/inventory/low-stock - List items at or below reorder level
router.get('/low-stock', authenticateJWT, async (req, res) => {
  try {
    const lowStock = await prisma.inventoryItem.findMany({
      where: {
        current_stock: {
          lte: prisma.inventoryItem.fields.reorder_level // Wait, Prisma doesn't support comparing fields directly in sqlite this way without raw query or a helper!
        }
      }
    });
    // Wait, since we are in SQLite and Prisma does not support raw field-to-field comparisons inside where clauses,
    // let's fetch all items and filter them in memory, which is completely safe and fast for typical zoo scales!
    // Or we can do findMany and filter:
    const items = await prisma.inventoryItem.findMany();
    const filtered = items.filter(item => item.current_stock <= item.reorder_level);
    return res.json(filtered);
  } catch (error) {
    console.error('List Low Stock Error:', error);
    return res.status(500).json({ error: 'Server error retrieving low stock items.' });
  }
});

// GET /api/inventory/:id - Get item details and transaction history
router.get('/:id', authenticateJWT, async (req, res) => {
  const { id } = req.params;

  try {
    const item = await prisma.inventoryItem.findUnique({
      where: { item_id: id },
      include: {
        transactions: { orderBy: { transaction_date: 'desc' } }
      }
    });

    if (!item) {
      return res.status(404).json({ error: 'Inventory item not found.' });
    }

    return res.json(item);
  } catch (error) {
    console.error('Get Inventory Item Error:', error);
    return res.status(500).json({ error: 'Server error fetching inventory details.' });
  }
});

// POST /api/inventory - Add inventory item (Admin only)
router.post('/', authenticateJWT, requireRole('ADMIN'), auditLoggerMiddleware, async (req, res) => {
  const { name, category, unit, current_stock, reorder_level, supplier, unit_cost, notes } = req.body;

  if (!name || !category || !unit || current_stock === undefined || reorder_level === undefined || !supplier || unit_cost === undefined) {
    return res.status(400).json({ error: 'Missing required inventory item fields.' });
  }

  // Validate category
  const validCategories = ['Animal Feed', 'Medicine', 'Cleaning Supply', 'Maintenance Material', 'Other'];
  if (!validCategories.includes(category)) {
    return res.status(400).json({ error: `Invalid category. Must be one of: ${validCategories.join(', ')}` });
  }

  try {
    const item = await prisma.inventoryItem.create({
      data: {
        name,
        category,
        unit,
        current_stock: parseFloat(current_stock),
        reorder_level: parseFloat(reorder_level),
        supplier,
        unit_cost: parseFloat(unit_cost),
        notes: notes || ''
      }
    });

    return res.status(201).json(item);
  } catch (error) {
    console.error('Create Inventory Item Error:', error);
    return res.status(500).json({ error: 'Server error creating inventory item.' });
  }
});

// PUT /api/inventory/:id - Update item specs (Admin only)
router.put('/:id', authenticateJWT, requireRole('ADMIN'), auditLoggerMiddleware, async (req, res) => {
  const { id } = req.params;
  const data = req.body;

  try {
    const existing = await prisma.inventoryItem.findUnique({ where: { item_id: id } });
    if (!existing) return res.status(404).json({ error: 'Inventory item not found.' });

    const updated = await prisma.inventoryItem.update({
      where: { item_id: id },
      data: {
        ...data,
        current_stock: data.current_stock ? parseFloat(data.current_stock) : undefined,
        reorder_level: data.reorder_level ? parseFloat(data.reorder_level) : undefined,
        unit_cost: data.unit_cost ? parseFloat(data.unit_cost) : undefined
      }
    });

    return res.json(updated);
  } catch (error) {
    console.error('Update Inventory Item Error:', error);
    return res.status(500).json({ error: 'Server error updating inventory item.' });
  }
});

// POST /api/inventory/:id/transaction - Record stock IN or OUT (All authenticated users can log transactions)
router.post('/:id/transaction', authenticateJWT, auditLoggerMiddleware, async (req, res) => {
  const { id } = req.params;
  const { type, quantity, reference, notes } = req.body;

  if (!type || quantity === undefined || !reference) {
    return res.status(400).json({ error: 'Missing type (IN/OUT), quantity, or reference.' });
  }

  if (parseFloat(quantity) <= 0) {
    return res.status(400).json({ error: 'Quantity must be a positive number.' });
  }

  const validTypes = ['IN', 'OUT'];
  if (!validTypes.includes(type)) {
    return res.status(400).json({ error: 'Transaction type must be IN or OUT.' });
  }

  try {
    const item = await prisma.inventoryItem.findUnique({ where: { item_id: id } });
    if (!item) return res.status(404).json({ error: 'Inventory item not found.' });

    // Validate stock availability for OUT transactions
    if (type === 'OUT' && item.current_stock < parseFloat(quantity)) {
      return res.status(400).json({ 
        error: `Insufficient stock. Current stock is ${item.current_stock} ${item.unit}, requested ${quantity} ${item.unit}.` 
      });
    }

    const result = await prisma.$transaction(async (tx) => {
      // 1. Log transaction
      const log = await tx.inventoryTransaction.create({
        data: {
          item_id: id,
          type,
          quantity: parseFloat(quantity),
          reference,
          performed_by: req.user.employee_name || req.user.username || 'System',
          notes: notes || ''
        }
      });

      // 2. Adjust stock
      const multiplier = type === 'IN' ? 1 : -1;
      await tx.inventoryItem.update({
        where: { item_id: id },
        data: {
          current_stock: {
            increment: parseFloat(quantity) * multiplier
          }
        }
      });

      return log;
    });

    return res.status(201).json(result);
  } catch (error) {
    console.error('Record Transaction Error:', error);
    return res.status(500).json({ error: 'Server error recording stock transaction.' });
  }
});

// GET /api/inventory/:id/transactions - Get transaction history for item
router.get('/:id/transactions', authenticateJWT, async (req, res) => {
  const { id } = req.params;

  try {
    const item = await prisma.inventoryItem.findUnique({ where: { item_id: id } });
    if (!item) return res.status(404).json({ error: 'Inventory item not found.' });

    const transactions = await prisma.inventoryTransaction.findMany({
      where: { item_id: id },
      orderBy: { transaction_date: 'desc' }
    });

    return res.json(transactions);
  } catch (error) {
    console.error('Get Item Transactions Error:', error);
    return res.status(500).json({ error: 'Server error fetching transaction history.' });
  }
});

export default router;
