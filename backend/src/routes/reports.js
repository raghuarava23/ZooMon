import express from 'express';
import prisma from '../prisma.js';
import { authenticateJWT, requireRole } from '../middleware/auth.js';

const router = express.Router();

// ─────────────────────────────────────────────────────────────────────────────
// HELPER: parse date range from query params, defaulting to last 30 days
// ─────────────────────────────────────────────────────────────────────────────
const parseDateRange = (startDate, endDate) => {
  const end = endDate ? new Date(endDate) : new Date();
  const start = startDate
    ? new Date(startDate)
    : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000); // 30 days ago
  return { start, end };
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/reports/dashboard  —  Master KPI dashboard (Admin / Vet only)
// Returns a single aggregated snapshot of all critical metrics
// ─────────────────────────────────────────────────────────────────────────────
router.get('/dashboard', authenticateJWT, requireRole(['ADMIN', 'VETERINARIAN']), async (req, res) => {
  try {
    const now = new Date();
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const sevenDaysFromNow = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    // ── Animal stats ──────────────────────────────────────────────────────────
    const [
      totalAnimals,
      healthyCounts,
      treatmentCounts,
      criticalCounts,
      deceasedCounts,
      newArrivalsCount
    ] = await Promise.all([
      prisma.animal.count(),
      prisma.animal.count({ where: { health_status: 'Healthy' } }),
      prisma.animal.count({ where: { health_status: 'Under Treatment' } }),
      prisma.animal.count({ where: { health_status: 'Critical' } }),
      prisma.animal.count({ where: { health_status: 'Deceased' } }),
      prisma.animal.count({ where: { arrival_date: { gte: thirtyDaysAgo } } })
    ]);

    // ── Enclosure utilisation ─────────────────────────────────────────────────
    const enclosures = await prisma.enclosure.findMany({
      select: { enclosure_id: true, name: true, capacity: true, maintenance_status: true, _count: { select: { animals: true } } }
    });
    const totalCapacity = enclosures.reduce((s, e) => s + e.capacity, 0);
    const totalOccupied = enclosures.reduce((s, e) => s + e._count.animals, 0);
    const occupancyRate = totalCapacity > 0 ? ((totalOccupied / totalCapacity) * 100).toFixed(1) : 0;
    const enclosuresUnderMaintenance = enclosures.filter(e => e.maintenance_status === 'Under Maintenance').length;

    // ── Incident stats (last 30 days) ─────────────────────────────────────────
    const [
      openIncidents,
      criticalIncidents,
      resolvedLast30,
      incidentsLast30
    ] = await Promise.all([
      prisma.incident.count({ where: { status: { in: ['Open', 'In Progress'] } } }),
      prisma.incident.count({ where: { severity: 'Critical', status: { in: ['Open', 'In Progress'] } } }),
      prisma.incident.count({ where: { status: { in: ['Resolved', 'Closed'] }, resolved_at: { gte: thirtyDaysAgo } } }),
      prisma.incident.count({ where: { date_time: { gte: thirtyDaysAgo } } })
    ]);

    // ── Health & vet stats ────────────────────────────────────────────────────
    const [
      upcomingCheckups,
      overdueCheckups,
      vaccinationsDueSoon
    ] = await Promise.all([
      prisma.healthCheckup.count({ where: { status: 'Scheduled', scheduled_date: { gte: now, lte: sevenDaysFromNow } } }),
      prisma.healthCheckup.count({ where: { status: 'Scheduled', scheduled_date: { lt: now } } }),
      prisma.vaccination.count({ where: { next_due_date: { gte: now, lte: sevenDaysFromNow } } })
    ]);

    // ── Feeding compliance (last 7 days) ──────────────────────────────────────
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const feedingLogs7d = await prisma.feedingLog.findMany({
      where: { fed_at: { gte: sevenDaysAgo } },
      select: { was_consumed: true, quantity_kg: true }
    });
    const totalFeedings = feedingLogs7d.length;
    const consumedFeedings = feedingLogs7d.filter(l => l.was_consumed).length;
    const feedingComplianceRate = totalFeedings > 0
      ? ((consumedFeedings / totalFeedings) * 100).toFixed(1)
      : null;

    // ── Inventory alerts ──────────────────────────────────────────────────────
    const lowStockItems = await prisma.inventoryItem.count({
      where: { current_stock: { lte: prisma.inventoryItem.fields?.reorder_level } }
    }).catch(() => 0);

    // Manual low stock calc (SQLite doesn't support field comparisons directly)
    const allItems = await prisma.inventoryItem.findMany({
      select: { item_id: true, name: true, current_stock: true, reorder_level: true }
    });
    const belowReorderItems = allItems.filter(i => i.current_stock <= i.reorder_level);

    // ── Asset stats ───────────────────────────────────────────────────────────
    const [
      assetsUnderMaintenance,
      maintenanceDueSoon
    ] = await Promise.all([
      prisma.asset.count({ where: { status: 'Under Maintenance' } }),
      prisma.asset.count({ where: { next_maintenance_date: { gte: now, lte: sevenDaysFromNow } } })
    ]);

    // ── Staff stats ───────────────────────────────────────────────────────────
    const [activeStaff, totalStaff] = await Promise.all([
      prisma.employee.count({ where: { status: 'Active' } }),
      prisma.employee.count()
    ]);

    return res.json({
      generated_at: new Date(),
      period_note: 'Incident and feeding stats cover rolling 30-day / 7-day windows unless noted.',
      animals: {
        total: totalAnimals,
        by_health_status: {
          healthy: healthyCounts,
          under_treatment: treatmentCounts,
          critical: criticalCounts,
          deceased: deceasedCounts
        },
        new_arrivals_last_30d: newArrivalsCount
      },
      enclosures: {
        total: enclosures.length,
        total_capacity: totalCapacity,
        total_occupied: totalOccupied,
        occupancy_rate_pct: parseFloat(occupancyRate),
        under_maintenance: enclosuresUnderMaintenance
      },
      incidents: {
        open_count: openIncidents,
        critical_open: criticalIncidents,
        resolved_last_30d: resolvedLast30,
        total_last_30d: incidentsLast30
      },
      health: {
        checkups_due_next_7d: upcomingCheckups,
        overdue_checkups: overdueCheckups,
        vaccinations_due_next_7d: vaccinationsDueSoon
      },
      feeding: {
        total_events_last_7d: totalFeedings,
        consumed_events_last_7d: consumedFeedings,
        compliance_rate_pct: feedingComplianceRate !== null ? parseFloat(feedingComplianceRate) : null
      },
      inventory: {
        items_below_reorder_level: belowReorderItems.length,
        critical_items: belowReorderItems.map(i => ({
          item_id: i.item_id,
          name: i.name,
          current_stock: i.current_stock,
          reorder_level: i.reorder_level
        }))
      },
      assets: {
        under_maintenance: assetsUnderMaintenance,
        maintenance_due_next_7d: maintenanceDueSoon
      },
      staff: {
        active: activeStaff,
        total: totalStaff
      }
    });
  } catch (error) {
    console.error('Dashboard KPI Error:', error);
    return res.status(500).json({ error: 'Server error generating dashboard KPIs.' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/reports/animals  —  Animal population & health analytics
// ─────────────────────────────────────────────────────────────────────────────
router.get('/animals', authenticateJWT, requireRole(['ADMIN', 'VETERINARIAN']), async (req, res) => {
  try {
    // Population breakdown by species
    const bySpecies = await prisma.species.findMany({
      select: {
        species_id: true,
        common_name: true,
        scientific_name: true,
        category: true,
        _count: { select: { animals: true } }
      }
    });

    // Population breakdown by enclosure
    const byEnclosure = await prisma.enclosure.findMany({
      select: {
        enclosure_id: true,
        name: true,
        habitat_type: true,
        capacity: true,
        _count: { select: { animals: true } }
      }
    });

    // Health status breakdown
    const healthStatuses = ['Healthy', 'Under Treatment', 'Critical', 'Deceased'];
    const healthBreakdown = await Promise.all(
      healthStatuses.map(status =>
        prisma.animal.count({ where: { health_status: status } }).then(count => ({ status, count }))
      )
    );

    // Gender distribution
    const genders = ['Male', 'Female', 'Unknown'];
    const genderBreakdown = await Promise.all(
      genders.map(gender =>
        prisma.animal.count({ where: { gender } }).then(count => ({ gender, count }))
      )
    );

    // Recent arrivals (last 90 days)
    const ninetyDaysAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
    const recentArrivals = await prisma.animal.findMany({
      where: { arrival_date: { gte: ninetyDaysAgo } },
      select: {
        animal_id: true,
        name: true,
        arrival_date: true,
        origin: true,
        health_status: true,
        species: { select: { common_name: true } },
        enclosure: { select: { name: true } }
      },
      orderBy: { arrival_date: 'desc' }
    });

    return res.json({
      generated_at: new Date(),
      total_animals: bySpecies.reduce((s, sp) => s + sp._count.animals, 0),
      by_species: bySpecies
        .map(s => ({
          species_id: s.species_id,
          common_name: s.common_name,
          scientific_name: s.scientific_name,
          category: s.category,
          animal_count: s._count.animals
        }))
        .sort((a, b) => b.animal_count - a.animal_count),
      by_enclosure: byEnclosure
        .map(e => ({
          enclosure_id: e.enclosure_id,
          name: e.name,
          habitat_type: e.habitat_type,
          capacity: e.capacity,
          occupied: e._count.animals,
          occupancy_pct: e.capacity > 0
            ? parseFloat(((e._count.animals / e.capacity) * 100).toFixed(1))
            : 0
        }))
        .sort((a, b) => b.occupied - a.occupied),
      by_health_status: healthBreakdown,
      by_gender: genderBreakdown,
      recent_arrivals_last_90d: recentArrivals
    });
  } catch (error) {
    console.error('Animal Analytics Error:', error);
    return res.status(500).json({ error: 'Server error generating animal report.' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/reports/health  —  Veterinary & health trend analytics
// Query params: startDate, endDate
// ─────────────────────────────────────────────────────────────────────────────
router.get('/health', authenticateJWT, requireRole(['ADMIN', 'VETERINARIAN']), async (req, res) => {
  const { startDate, endDate } = req.query;
  const { start, end } = parseDateRange(startDate, endDate);

  try {
    // Medical records in range
    const medicalRecords = await prisma.medicalRecord.findMany({
      where: { visit_date: { gte: start, lte: end } },
      include: {
        animal: { select: { name: true, species: { select: { common_name: true } } } },
        veterinarian: { select: { name: true } }
      },
      orderBy: { visit_date: 'desc' }
    });

    // Diagnosis frequency
    const diagnosisCounts = {};
    medicalRecords.forEach(r => {
      const key = r.diagnosis.trim();
      diagnosisCounts[key] = (diagnosisCounts[key] || 0) + 1;
    });
    const diagnosisFrequency = Object.entries(diagnosisCounts)
      .map(([diagnosis, count]) => ({ diagnosis, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10); // Top 10

    // Checkup summary
    const checkups = await prisma.healthCheckup.findMany({
      where: { scheduled_date: { gte: start, lte: end } },
      select: { status: true, scheduled_date: true, completed_date: true }
    });
    const checkupStatuses = { Scheduled: 0, Completed: 0, Missed: 0 };
    checkups.forEach(c => { checkupStatuses[c.status] = (checkupStatuses[c.status] || 0) + 1; });

    // Upcoming vaccinations (next 30 days)
    const thirtyDaysFromNow = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const upcomingVaccinations = await prisma.vaccination.findMany({
      where: { next_due_date: { gte: new Date(), lte: thirtyDaysFromNow } },
      include: {
        animal: { select: { name: true, species: { select: { common_name: true } } } }
      },
      orderBy: { next_due_date: 'asc' }
    });

    // Ongoing treatments
    const ongoingTreatments = await prisma.treatment.findMany({
      where: { status: 'Ongoing' },
      include: {
        animal: { select: { name: true, health_status: true, species: { select: { common_name: true } } } }
      }
    });

    // Vet workload (records per vet in range)
    const vetWorkload = {};
    medicalRecords.forEach(r => {
      const name = r.veterinarian.name;
      vetWorkload[name] = (vetWorkload[name] || 0) + 1;
    });

    return res.json({
      generated_at: new Date(),
      period: { start, end },
      medical_records: {
        total_in_period: medicalRecords.length,
        top_diagnoses: diagnosisFrequency,
        vet_workload: Object.entries(vetWorkload).map(([name, records]) => ({ vet: name, records })).sort((a, b) => b.records - a.records),
        records: medicalRecords.map(r => ({
          record_id: r.record_id,
          visit_date: r.visit_date,
          animal: r.animal.name,
          species: r.animal.species.common_name,
          diagnosis: r.diagnosis,
          treatment: r.treatment,
          medication: r.medication,
          vet: r.veterinarian.name,
          follow_up_date: r.follow_up_date
        }))
      },
      checkups: {
        total_in_period: checkups.length,
        by_status: checkupStatuses
      },
      upcoming_vaccinations_30d: upcomingVaccinations.map(v => ({
        vaccination_id: v.vaccination_id,
        animal: v.animal.name,
        species: v.animal.species.common_name,
        vaccine_name: v.vaccine_name,
        next_due_date: v.next_due_date
      })),
      ongoing_treatments: ongoingTreatments.map(t => ({
        treatment_id: t.treatment_id,
        animal: t.animal.name,
        species: t.animal.species.common_name,
        health_status: t.animal.health_status,
        name: t.name,
        dosage: t.dosage,
        start_date: t.start_date
      }))
    });
  } catch (error) {
    console.error('Health Analytics Error:', error);
    return res.status(500).json({ error: 'Server error generating health report.' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/reports/incidents  —  Incident trend analytics
// Query params: startDate, endDate
// ─────────────────────────────────────────────────────────────────────────────
router.get('/incidents', authenticateJWT, requireRole(['ADMIN', 'VETERINARIAN']), async (req, res) => {
  const { startDate, endDate } = req.query;
  const { start, end } = parseDateRange(startDate, endDate);

  try {
    const incidents = await prisma.incident.findMany({
      where: { date_time: { gte: start, lte: end } },
      include: {
        reported_by: { select: { name: true, role: true } },
        assigned_to: { select: { name: true } },
        enclosure: { select: { name: true } },
        animal: { select: { name: true } }
      },
      orderBy: { date_time: 'desc' }
    });

    // By type
    const byType = {};
    const bySeverity = {};
    const byStatus = {};
    const avgResolutionTimeByType = {};

    incidents.forEach(inc => {
      byType[inc.type] = (byType[inc.type] || 0) + 1;
      bySeverity[inc.severity] = (bySeverity[inc.severity] || 0) + 1;
      byStatus[inc.status] = (byStatus[inc.status] || 0) + 1;

      if (inc.resolved_at) {
        const resTime = (new Date(inc.resolved_at) - new Date(inc.date_time)) / (1000 * 60 * 60); // hours
        if (!avgResolutionTimeByType[inc.type]) {
          avgResolutionTimeByType[inc.type] = { total: 0, count: 0 };
        }
        avgResolutionTimeByType[inc.type].total += resTime;
        avgResolutionTimeByType[inc.type].count += 1;
      }
    });

    const resolutionTimes = Object.entries(avgResolutionTimeByType).map(([type, d]) => ({
      type,
      avg_resolution_hours: parseFloat((d.total / d.count).toFixed(2)),
      resolved_count: d.count
    }));

    // Monthly trend
    const monthly = {};
    incidents.forEach(inc => {
      const month = new Date(inc.date_time).toISOString().slice(0, 7); // YYYY-MM
      monthly[month] = (monthly[month] || 0) + 1;
    });

    return res.json({
      generated_at: new Date(),
      period: { start, end },
      total_incidents: incidents.length,
      by_type: Object.entries(byType).map(([type, count]) => ({ type, count })).sort((a, b) => b.count - a.count),
      by_severity: Object.entries(bySeverity).map(([severity, count]) => ({ severity, count })),
      by_status: Object.entries(byStatus).map(([status, count]) => ({ status, count })),
      avg_resolution_time_by_type: resolutionTimes,
      monthly_trend: Object.entries(monthly)
        .map(([month, count]) => ({ month, count }))
        .sort((a, b) => a.month.localeCompare(b.month)),
      incidents: incidents.map(i => ({
        incident_id: i.incident_id,
        date_time: i.date_time,
        type: i.type,
        severity: i.severity,
        status: i.status,
        reported_by: i.reported_by.name,
        assigned_to: i.assigned_to?.name || null,
        enclosure: i.enclosure?.name || null,
        animal: i.animal?.name || null,
        resolved_at: i.resolved_at
      }))
    });
  } catch (error) {
    console.error('Incident Analytics Error:', error);
    return res.status(500).json({ error: 'Server error generating incident report.' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/reports/feeding  —  Feeding & nutrition analytics
// Query params: startDate, endDate
// ─────────────────────────────────────────────────────────────────────────────
router.get('/feeding', authenticateJWT, async (req, res) => {
  const { startDate, endDate } = req.query;
  const { start, end } = parseDateRange(startDate, endDate);

  try {
    const logs = await prisma.feedingLog.findMany({
      where: { fed_at: { gte: start, lte: end } },
      include: {
        animal: { select: { name: true, species: { select: { common_name: true } } } }
      },
      orderBy: { fed_at: 'desc' }
    });

    // Consumption by food type
    const byFoodType = {};
    logs.filter(l => l.was_consumed).forEach(l => {
      const key = l.food_type;
      if (!byFoodType[key]) byFoodType[key] = { food_type: key, total_kg: 0, event_count: 0 };
      byFoodType[key].total_kg += l.quantity_kg;
      byFoodType[key].event_count += 1;
    });

    // Consumption by species
    const bySpecies = {};
    logs.filter(l => l.was_consumed).forEach(l => {
      const key = l.animal.species.common_name;
      if (!bySpecies[key]) bySpecies[key] = { species: key, total_kg: 0, event_count: 0 };
      bySpecies[key].total_kg += l.quantity_kg;
      bySpecies[key].event_count += 1;
    });

    // Daily trend
    const daily = {};
    logs.forEach(l => {
      const day = new Date(l.fed_at).toISOString().slice(0, 10);
      if (!daily[day]) daily[day] = { date: day, events: 0, consumed_kg: 0, waste_kg: 0 };
      daily[day].events += 1;
      if (l.was_consumed) {
        daily[day].consumed_kg += l.quantity_kg;
      } else {
        daily[day].waste_kg += l.quantity_kg;
      }
    });

    const totalConsumed = logs.filter(l => l.was_consumed).reduce((s, l) => s + l.quantity_kg, 0);
    const totalWasted = logs.filter(l => !l.was_consumed).reduce((s, l) => s + l.quantity_kg, 0);

    return res.json({
      generated_at: new Date(),
      period: { start, end },
      summary: {
        total_feeding_events: logs.length,
        consumed_events: logs.filter(l => l.was_consumed).length,
        waste_events: logs.filter(l => !l.was_consumed).length,
        compliance_rate_pct: logs.length > 0
          ? parseFloat(((logs.filter(l => l.was_consumed).length / logs.length) * 100).toFixed(1))
          : null,
        total_consumed_kg: parseFloat(totalConsumed.toFixed(2)),
        total_wasted_kg: parseFloat(totalWasted.toFixed(2))
      },
      by_food_type: Object.values(byFoodType)
        .map(f => ({ ...f, total_kg: parseFloat(f.total_kg.toFixed(2)) }))
        .sort((a, b) => b.total_kg - a.total_kg),
      by_species: Object.values(bySpecies)
        .map(s => ({ ...s, total_kg: parseFloat(s.total_kg.toFixed(2)) }))
        .sort((a, b) => b.total_kg - a.total_kg),
      daily_trend: Object.values(daily)
        .map(d => ({
          ...d,
          consumed_kg: parseFloat(d.consumed_kg.toFixed(2)),
          waste_kg: parseFloat(d.waste_kg.toFixed(2))
        }))
        .sort((a, b) => a.date.localeCompare(b.date))
    });
  } catch (error) {
    console.error('Feeding Analytics Error:', error);
    return res.status(500).json({ error: 'Server error generating feeding report.' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/reports/inventory  —  Inventory usage & stock level analytics
// Query params: startDate, endDate
// ─────────────────────────────────────────────────────────────────────────────
router.get('/inventory', authenticateJWT, requireRole(['ADMIN']), async (req, res) => {
  const { startDate, endDate } = req.query;
  const { start, end } = parseDateRange(startDate, endDate);

  try {
    // All current stock levels
    const items = await prisma.inventoryItem.findMany({
      include: {
        transactions: {
          where: { transaction_date: { gte: start, lte: end } }
        }
      },
      orderBy: { name: 'asc' }
    });

    const stockReport = items.map(item => {
      const txIn = item.transactions.filter(t => t.type === 'IN');
      const txOut = item.transactions.filter(t => t.type === 'OUT');
      const totalIn = txIn.reduce((s, t) => s + t.quantity, 0);
      const totalOut = txOut.reduce((s, t) => s + t.quantity, 0);
      return {
        item_id: item.item_id,
        name: item.name,
        category: item.category,
        unit: item.unit,
        current_stock: item.current_stock,
        reorder_level: item.reorder_level,
        is_low_stock: item.current_stock <= item.reorder_level,
        stock_pct: item.reorder_level > 0
          ? parseFloat(((item.current_stock / item.reorder_level) * 100).toFixed(1))
          : null,
        period_transactions: {
          in_count: txIn.length,
          out_count: txOut.length,
          total_received: parseFloat(totalIn.toFixed(2)),
          total_consumed: parseFloat(totalOut.toFixed(2)),
          net_change: parseFloat((totalIn - totalOut).toFixed(2))
        }
      };
    });

    const lowStockItems = stockReport.filter(i => i.is_low_stock);
    const totalValue = items.reduce((s, i) => s + i.current_stock * i.unit_cost, 0);

    // Category breakdown
    const byCategory = {};
    items.forEach(i => {
      if (!byCategory[i.category]) {
        byCategory[i.category] = { category: i.category, item_count: 0, total_stock_value: 0 };
      }
      byCategory[i.category].item_count += 1;
      byCategory[i.category].total_stock_value += i.current_stock * i.unit_cost;
    });

    return res.json({
      generated_at: new Date(),
      period: { start, end },
      summary: {
        total_items: items.length,
        low_stock_items: lowStockItems.length,
        total_inventory_value: parseFloat(totalValue.toFixed(2))
      },
      by_category: Object.values(byCategory).map(c => ({
        ...c,
        total_stock_value: parseFloat(c.total_stock_value.toFixed(2))
      })),
      low_stock_alerts: lowStockItems,
      full_stock_report: stockReport
    });
  } catch (error) {
    console.error('Inventory Analytics Error:', error);
    return res.status(500).json({ error: 'Server error generating inventory report.' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/reports/staff  —  Staff attendance & shift analytics
// Query params: startDate, endDate
// ─────────────────────────────────────────────────────────────────────────────
router.get('/staff', authenticateJWT, requireRole(['ADMIN']), async (req, res) => {
  const { startDate, endDate } = req.query;
  const { start, end } = parseDateRange(startDate, endDate);

  try {
    // Attendance records in range
    const attendance = await prisma.attendance.findMany({
      where: { date: { gte: start, lte: end } },
      include: {
        employee: { select: { employee_id: true, name: true, role: true, department: true } }
      },
      orderBy: { date: 'desc' }
    });

    // Per-employee attendance stats
    const empStats = {};
    attendance.forEach(a => {
      const id = a.employee.employee_id;
      if (!empStats[id]) {
        empStats[id] = {
          employee_id: id,
          name: a.employee.name,
          role: a.employee.role,
          department: a.employee.department,
          present: 0,
          absent: 0,
          late: 0,
          total_days: 0
        };
      }
      empStats[id].total_days += 1;
      if (a.status === 'Present') empStats[id].present += 1;
      else if (a.status === 'Absent') empStats[id].absent += 1;
      else if (a.status === 'Late') empStats[id].late += 1;
    });

    const empStatsList = Object.values(empStats).map(e => ({
      ...e,
      attendance_rate_pct: e.total_days > 0
        ? parseFloat(((e.present / e.total_days) * 100).toFixed(1))
        : null
    }));

    // Shifts in range
    const shifts = await prisma.shift.findMany({
      where: { shift_date: { gte: start, lte: end } },
      include: { employee: { select: { name: true, role: true } } }
    });

    const shiftsByType = { Morning: 0, Afternoon: 0, Night: 0 };
    shifts.forEach(s => { shiftsByType[s.shift_type] = (shiftsByType[s.shift_type] || 0) + 1; });

    // Department-level summary
    const byDept = {};
    attendance.forEach(a => {
      const dept = a.employee.department;
      if (!byDept[dept]) byDept[dept] = { department: dept, present: 0, absent: 0, late: 0 };
      if (a.status === 'Present') byDept[dept].present += 1;
      else if (a.status === 'Absent') byDept[dept].absent += 1;
      else if (a.status === 'Late') byDept[dept].late += 1;
    });

    return res.json({
      generated_at: new Date(),
      period: { start, end },
      attendance: {
        total_records: attendance.length,
        overall_present: attendance.filter(a => a.status === 'Present').length,
        overall_absent: attendance.filter(a => a.status === 'Absent').length,
        overall_late: attendance.filter(a => a.status === 'Late').length,
        by_department: Object.values(byDept),
        per_employee: empStatsList.sort((a, b) => (a.attendance_rate_pct || 0) - (b.attendance_rate_pct || 0))
      },
      shifts: {
        total_shifts: shifts.length,
        by_type: Object.entries(shiftsByType).map(([type, count]) => ({ type, count }))
      }
    });
  } catch (error) {
    console.error('Staff Analytics Error:', error);
    return res.status(500).json({ error: 'Server error generating staff report.' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/reports/assets  —  Asset condition & maintenance cost analytics
// Query params: startDate, endDate
// ─────────────────────────────────────────────────────────────────────────────
router.get('/assets', authenticateJWT, requireRole(['ADMIN']), async (req, res) => {
  const { startDate, endDate } = req.query;
  const { start, end } = parseDateRange(startDate, endDate);

  try {
    const assets = await prisma.asset.findMany({
      include: {
        maintenance: {
          where: { maintenance_date: { gte: start, lte: end } }
        }
      },
      orderBy: { name: 'asc' }
    });

    // Status breakdown
    const byStatus = {};
    assets.forEach(a => { byStatus[a.status] = (byStatus[a.status] || 0) + 1; });

    // Category breakdown with cost
    const byCategory = {};
    assets.forEach(a => {
      if (!byCategory[a.category]) {
        byCategory[a.category] = {
          category: a.category,
          count: 0,
          total_purchase_cost: 0,
          total_maintenance_cost_period: 0
        };
      }
      byCategory[a.category].count += 1;
      byCategory[a.category].total_purchase_cost += a.purchase_cost;
      byCategory[a.category].total_maintenance_cost_period += a.maintenance.reduce((s, m) => s + m.cost, 0);
    });

    // Assets with highest maintenance cost in period
    const maintenanceCostReport = assets
      .map(a => ({
        asset_id: a.asset_id,
        name: a.name,
        category: a.category,
        status: a.status,
        maintenance_count: a.maintenance.length,
        total_maintenance_cost: parseFloat(a.maintenance.reduce((s, m) => s + m.cost, 0).toFixed(2)),
        next_maintenance_date: a.next_maintenance_date
      }))
      .filter(a => a.maintenance_count > 0)
      .sort((a, b) => b.total_maintenance_cost - a.total_maintenance_cost);

    // Due soon (next 14 days)
    const fourteenDaysFromNow = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
    const dueSoon = assets.filter(
      a => a.next_maintenance_date &&
           new Date(a.next_maintenance_date) >= new Date() &&
           new Date(a.next_maintenance_date) <= fourteenDaysFromNow
    );

    return res.json({
      generated_at: new Date(),
      period: { start, end },
      summary: {
        total_assets: assets.length,
        total_purchase_value: parseFloat(assets.reduce((s, a) => s + a.purchase_cost, 0).toFixed(2)),
        total_maintenance_cost_period: parseFloat(
          assets.reduce((s, a) => s + a.maintenance.reduce((ms, m) => ms + m.cost, 0), 0).toFixed(2)
        )
      },
      by_status: Object.entries(byStatus).map(([status, count]) => ({ status, count })),
      by_category: Object.values(byCategory).map(c => ({
        ...c,
        total_purchase_cost: parseFloat(c.total_purchase_cost.toFixed(2)),
        total_maintenance_cost_period: parseFloat(c.total_maintenance_cost_period.toFixed(2))
      })),
      maintenance_due_next_14d: dueSoon.map(a => ({
        asset_id: a.asset_id,
        name: a.name,
        category: a.category,
        next_maintenance_date: a.next_maintenance_date
      })),
      top_maintenance_cost_assets: maintenanceCostReport.slice(0, 10)
    });
  } catch (error) {
    console.error('Asset Analytics Error:', error);
    return res.status(500).json({ error: 'Server error generating asset report.' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/reports/audit-log  —  System audit trail (Admin only)
// Query params: startDate, endDate, user_id, table_name, action
// ─────────────────────────────────────────────────────────────────────────────
router.get('/audit-log', authenticateJWT, requireRole('ADMIN'), async (req, res) => {
  const { startDate, endDate, user_id, table_name, action } = req.query;
  const { start, end } = parseDateRange(startDate, endDate);

  try {
    const whereClause = {
      timestamp: { gte: start, lte: end },
      ...(user_id && { user_id }),
      ...(table_name && { table_name }),
      ...(action && { action })
    };

    const logs = await prisma.auditLog.findMany({
      where: whereClause,
      orderBy: { timestamp: 'desc' },
      take: 500 // cap for safety
    });

    // Summary by action type
    const byAction = {};
    const byTable = {};
    const byUser = {};
    logs.forEach(l => {
      byAction[l.action] = (byAction[l.action] || 0) + 1;
      byTable[l.table_name] = (byTable[l.table_name] || 0) + 1;
      byUser[l.user_id] = (byUser[l.user_id] || 0) + 1;
    });

    return res.json({
      generated_at: new Date(),
      period: { start, end },
      total_entries: logs.length,
      note: logs.length === 500 ? 'Results capped at 500. Narrow your date range for full results.' : null,
      by_action: Object.entries(byAction).map(([action, count]) => ({ action, count })),
      by_table: Object.entries(byTable).map(([table, count]) => ({ table, count })).sort((a, b) => b.count - a.count),
      by_user_id: Object.entries(byUser).map(([user_id, count]) => ({ user_id, count })).sort((a, b) => b.count - a.count),
      logs
    });
  } catch (error) {
    console.error('Audit Log Report Error:', error);
    return res.status(500).json({ error: 'Server error fetching audit log report.' });
  }
});

export default router;
