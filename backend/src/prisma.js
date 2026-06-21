import { PrismaClient } from '@prisma/client';
import { AsyncLocalStorage } from 'async_hooks';

// Setup async local storage to track the active request's user context
export const userLocalStorage = new AsyncLocalStorage();

const prisma = new PrismaClient();

// Add Prisma middleware for automated audit logs
prisma.$use(async (params, next) => {
  const action = params.action;
  const model = params.model;
  
  // Skip auditing read queries, AuditLog itself, and high-frequency Phase 2 telemetry tables
  const SKIP_AUDIT_MODELS = ['AuditLog', 'SensorReading', 'WelfareScore', 'Alert'];
  const stateChangingActions = ['create', 'update', 'delete', 'upsert', 'createMany', 'updateMany', 'deleteMany'];
  if (!model || !stateChangingActions.includes(action) || SKIP_AUDIT_MODELS.includes(model)) {
    return next(params);
  }

  // Get current user context from local storage
  const store = userLocalStorage.getStore();
  const userId = store?.userId || 'SYSTEM';

  let oldValue = null;
  let recordId = '';

  const modelLower = model.charAt(0).toLowerCase() + model.slice(1);
  const primaryKeyName = `${modelLower}_id`;

  try {
    // If update or delete, fetch current record state before applying changes
    if (['update', 'delete', 'upsert'].includes(action) && params.args?.where && prisma[modelLower]) {
      // Find the existing record
      const existing = await prisma[modelLower].findUnique({
        where: params.args.where
      });
      if (existing) {
        oldValue = JSON.stringify(existing);
        recordId = existing[primaryKeyName] || existing.id || '';
      }
    }
  } catch (err) {
    console.error('AuditLog pre-fetch error:', err);
  }

  // Run the actual database action
  const result = await next(params);

  try {
    let newValue = null;
    if (['create', 'update', 'upsert'].includes(action) && result) {
      newValue = JSON.stringify(result);
      recordId = result[primaryKeyName] || result.id || recordId || '';
    } else if (action === 'delete' && result) {
      recordId = result[primaryKeyName] || result.id || recordId || '';
    }

    // Write to AuditLog table
    await prisma.auditLog.create({
      data: {
        user_id: userId,
        action: action.toUpperCase(),
        table_name: model,
        record_id: String(recordId),
        old_value: oldValue,
        new_value: newValue
      }
    });
  } catch (err) {
    console.error('AuditLog persist error:', err);
  }

  return result;
});

export default prisma;
