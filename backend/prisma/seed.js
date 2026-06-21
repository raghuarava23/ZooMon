import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Clearing database tables...');
  // Delete in reverse order of foreign key dependencies
  await prisma.sensorReading.deleteMany({});
  await prisma.welfareScore.deleteMany({});
  await prisma.alert.deleteMany({});
  await prisma.sensor.deleteMany({});
  await prisma.auditLog.deleteMany({});
  await prisma.inventoryTransaction.deleteMany({});
  await prisma.inventoryItem.deleteMany({});
  await prisma.assetMaintenance.deleteMany({});
  await prisma.asset.deleteMany({});
  await prisma.incident.deleteMany({});
  await prisma.enclosureAssignment.deleteMany({});
  await prisma.attendance.deleteMany({});
  await prisma.shift.deleteMany({});
  await prisma.feedingLog.deleteMany({});
  await prisma.feedingSchedule.deleteMany({});
  await prisma.healthCheckup.deleteMany({});
  await prisma.treatment.deleteMany({});
  await prisma.vaccination.deleteMany({});
  await prisma.medicalRecord.deleteMany({});
  await prisma.animal.deleteMany({});
  await prisma.enclosure.deleteMany({});
  await prisma.species.deleteMany({});
  await prisma.employee.deleteMany({});
  await prisma.user.deleteMany({});

  console.log('Seeding user accounts and profiles...');
  const salt = await bcrypt.genSalt(10);
  const adminPassword = await bcrypt.hash('admin123', salt);
  const vetPassword = await bcrypt.hash('vet123', salt);
  const keeperPassword = await bcrypt.hash('keeper123', salt);

  // 1. Create Users
  const userAdmin = await prisma.user.create({
    data: {
      username: 'admin',
      password: adminPassword,
      role: 'ADMIN',
    },
  });

  const userVet = await prisma.user.create({
    data: {
      username: 'vet',
      password: vetPassword,
      role: 'VETERINARIAN',
    },
  });

  const userKeeper = await prisma.user.create({
    data: {
      username: 'keeper',
      password: keeperPassword,
      role: 'ZOOKEEPER',
    },
  });

  // 2. Create corresponding Employees
  const employeeAdmin = await prisma.employee.create({
    data: {
      user_id: userAdmin.user_id,
      name: 'Alice Smith',
      role: 'Admin',
      department: 'Operations',
      contact_number: '555-0100',
      email: 'alice@zoo.org',
      date_joined: new Date('2024-01-15'),
      status: 'Active',
    },
  });

  const employeeVet = await prisma.employee.create({
    data: {
      user_id: userVet.user_id,
      name: 'Dr. Bob Jones',
      role: 'Veterinarian',
      department: 'Medical',
      contact_number: '555-0101',
      email: 'bob@zoo.org',
      date_joined: new Date('2024-02-10'),
      status: 'Active',
    },
  });

  const employeeKeeper = await prisma.employee.create({
    data: {
      user_id: userKeeper.user_id,
      name: 'Charlie Brown',
      role: 'Zookeeper',
      department: 'Animal Care',
      contact_number: '555-0102',
      email: 'charlie@zoo.org',
      date_joined: new Date('2024-03-01'),
      status: 'Active',
    },
  });

  // 3. Create Species
  console.log('Seeding Species...');
  const speciesLion = await prisma.species.create({
    data: {
      common_name: 'African Lion',
      scientific_name: 'Panthera leo',
      category: 'Mammal',
      description: 'A large social cat native to grasslands and savannas of sub-Saharan Africa.',
    },
  });

  const speciesElephant = await prisma.species.create({
    data: {
      common_name: 'Asian Elephant',
      scientific_name: 'Elephas maximus',
      category: 'Mammal',
      description: 'The largest living land animal in Asia, recognizable by its smaller ears and rounded back.',
    },
  });

  const speciesPanda = await prisma.species.create({
    data: {
      common_name: 'Red Panda',
      scientific_name: 'Ailurus fulgens',
      category: 'Mammal',
      description: 'A small mammal native to the eastern Himalayas and southwestern China, known for its reddish fur.',
    },
  });

  const speciesEagle = await prisma.species.create({
    data: {
      common_name: 'Bald Eagle',
      scientific_name: 'Haliaeetus leucocephalus',
      category: 'Bird',
      description: 'A bird of prey found in North America, famous for its white head and dark body.',
    },
  });

  const speciesPython = await prisma.species.create({
    data: {
      common_name: 'Reticulated Python',
      scientific_name: 'Malayopython reticulatus',
      category: 'Reptile',
      description: 'A species of python native to Southeast Asia, one of the world\'s longest snakes.',
    },
  });

  // 4. Create Enclosures
  console.log('Seeding Enclosures...');
  const encSavanna = await prisma.enclosure.create({
    data: {
      name: 'Savanna Plains',
      habitat_type: 'Savanna',
      area_sqm: 5000.0,
      capacity: 5,
      maintenance_status: 'Operational',
      description: 'Open grassy habitat simulating the African savanna with integrated shelters.',
      location_zone: 'East Wing',
    },
  });

  const encElephant = await prisma.enclosure.create({
    data: {
      name: 'Elephant Valley',
      habitat_type: 'Forest',
      area_sqm: 12000.0,
      capacity: 4,
      maintenance_status: 'Operational',
      description: 'Spacious woodland enclosure with mud baths and a large swimming pond.',
      location_zone: 'North Wing',
    },
  });

  const encBamboo = await prisma.enclosure.create({
    data: {
      name: 'Bamboo Forest & Aviary',
      habitat_type: 'Tropical',
      area_sqm: 1500.0,
      capacity: 10,
      maintenance_status: 'Operational',
      description: 'Lush tropical foliage with climbing structures for pandas and high netting for aviary birds.',
      location_zone: 'West Wing',
    },
  });

  const encReptile = await prisma.enclosure.create({
    data: {
      name: 'Reptile Terrarium A',
      habitat_type: 'Mixed',
      area_sqm: 80.0,
      capacity: 3,
      maintenance_status: 'Under Maintenance',
      description: 'Climate-controlled glass terrarium with heat lamps and climbing branches.',
      location_zone: 'South Pavilion',
    },
  });

  // 5. Create Animals
  console.log('Seeding Animals...');
  const animalSimba = await prisma.animal.create({
    data: {
      name: 'Simba',
      species_id: speciesLion.species_id,
      subspecies: 'Kruger Lion',
      gender: 'Male',
      date_of_birth: new Date('2018-07-15'),
      weight_kg: 190.5,
      arrival_date: new Date('2020-10-10'),
      origin: 'San Diego Zoo',
      health_status: 'Healthy',
      enclosure_id: encSavanna.enclosure_id,
      photograph_url: 'https://images.unsplash.com/photo-1546182990-dffeafbe841d',
      notes: 'Social group leader. Shows active behavior during feeding hours.',
    },
  });

  const animalNala = await prisma.animal.create({
    data: {
      name: 'Nala',
      species_id: speciesLion.species_id,
      subspecies: 'Kruger Lion',
      gender: 'Female',
      date_of_birth: new Date('2019-03-22'),
      weight_kg: 145.0,
      arrival_date: new Date('2020-10-10'),
      origin: 'San Diego Zoo',
      health_status: 'Healthy',
      enclosure_id: encSavanna.enclosure_id,
      photograph_url: 'https://images.unsplash.com/photo-1614027164847-1b2809eb7b9b',
      notes: 'Calm temperament. Closely bonded with Simba.',
    },
  });

  const animalTembo = await prisma.animal.create({
    data: {
      name: 'Tembo',
      species_id: speciesElephant.species_id,
      subspecies: 'Indian Elephant',
      gender: 'Male',
      date_of_birth: new Date('2010-05-14'),
      weight_kg: 4200.0,
      arrival_date: new Date('2015-08-20'),
      origin: 'Chennai Conservation Center',
      health_status: 'Healthy',
      enclosure_id: encElephant.enclosure_id,
      photograph_url: 'https://images.unsplash.com/photo-1557050543-4b5f4e07ea49',
      notes: 'Highly intelligent. Responds well to target training.',
    },
  });

  const animalRani = await prisma.animal.create({
    data: {
      name: 'Rani',
      species_id: speciesElephant.species_id,
      subspecies: 'Indian Elephant',
      gender: 'Female',
      date_of_birth: new Date('2012-09-08'),
      weight_kg: 3750.0,
      arrival_date: new Date('2016-04-12'),
      origin: 'Wildlife Trust of India',
      health_status: 'Under Treatment',
      enclosure_id: encElephant.enclosure_id,
      photograph_url: 'https://images.unsplash.com/photo-1549488344-1f9b8d2bd1f3',
      notes: 'Receiving daily foot care treatments for a minor joint infection.',
    },
  });

  const animalRusty = await prisma.animal.create({
    data: {
      name: 'Rusty',
      species_id: speciesPanda.species_id,
      subspecies: 'Styan\'s Red Panda',
      gender: 'Male',
      date_of_birth: new Date('2021-06-01'),
      weight_kg: 6.2,
      arrival_date: new Date('2022-09-18'),
      origin: 'Himalayan Breeding Center',
      health_status: 'Healthy',
      enclosure_id: encBamboo.enclosure_id,
      photograph_url: 'https://images.unsplash.com/photo-1544816155-12df9643f363',
      notes: 'Very active climber. Enjoys fresh bamboo shoots.',
    },
  });

  const animalCinnamon = await prisma.animal.create({
    data: {
      name: 'Cinnamon',
      species_id: speciesPanda.species_id,
      subspecies: 'Styan\'s Red Panda',
      gender: 'Female',
      date_of_birth: new Date('2021-05-12'),
      weight_kg: 5.5,
      arrival_date: new Date('2022-09-18'),
      origin: 'Himalayan Breeding Center',
      health_status: 'Healthy',
      enclosure_id: encBamboo.enclosure_id,
      photograph_url: 'https://images.unsplash.com/photo-1534567153574-2b12153a87f0',
      notes: 'Slightly shy. Spends mornings in high nesting boxes.',
    },
  });

  const animalFreedom = await prisma.animal.create({
    data: {
      name: 'Freedom',
      species_id: speciesEagle.species_id,
      subspecies: 'Southern Bald Eagle',
      gender: 'Male',
      date_of_birth: new Date('2015-02-19'),
      weight_kg: 4.8,
      arrival_date: new Date('2021-11-05'),
      origin: 'Eagle Rescue Oregon',
      health_status: 'Critical',
      enclosure_id: encBamboo.enclosure_id, // Temporarily inside the aviary section
      photograph_url: 'https://images.unsplash.com/photo-1610992015732-2449b76e4420',
      notes: 'Recovering from a severe wing strain. Monitored for flight capability.',
    },
  });

  const animalMonty = await prisma.animal.create({
    data: {
      name: 'Monty',
      species_id: speciesPython.species_id,
      subspecies: 'Yellow-headed Reticulated Python',
      gender: 'Unknown',
      date_of_birth: new Date('2020-04-01'),
      weight_kg: 22.0,
      arrival_date: new Date('2023-01-22'),
      origin: 'Local Rescue Center',
      health_status: 'Healthy',
      enclosure_id: encReptile.enclosure_id,
      photograph_url: 'https://images.unsplash.com/photo-1531386151447-fd762e7e30ae',
      notes: 'Docile python, feeds every two weeks.',
    },
  });

  // 6. Create Feeding Schedules
  console.log('Seeding Feeding Schedules...');
  const schedSimba = await prisma.feedingSchedule.create({
    data: {
      animal_id: animalSimba.animal_id,
      food_type: 'Raw Beef & Enrichment Bone',
      quantity_kg: 7.5,
      feeding_time: '08:30',
      frequency: 'Daily',
      assigned_keeper_id: employeeKeeper.employee_id,
    },
  });

  const schedTembo = await prisma.feedingSchedule.create({
    data: {
      animal_id: animalTembo.animal_id,
      food_type: 'Hay, Mixed Fruits, & Tree Branches',
      quantity_kg: 150.0,
      feeding_time: '09:00',
      frequency: 'Daily',
      assigned_keeper_id: employeeKeeper.employee_id,
    },
  });

  const schedRusty = await prisma.feedingSchedule.create({
    data: {
      animal_id: animalRusty.animal_id,
      food_type: 'Fresh Bamboo Leaves & Panda Pellets',
      quantity_kg: 1.5,
      feeding_time: '08:00',
      frequency: 'Daily',
      assigned_keeper_id: employeeKeeper.employee_id,
    },
  });

  const schedMonty = await prisma.feedingSchedule.create({
    data: {
      animal_id: animalMonty.animal_id,
      food_type: 'Pre-killed Large Rabbit',
      quantity_kg: 1.0,
      feeding_time: '14:00',
      frequency: 'Custom', // Every 2 weeks
      assigned_keeper_id: employeeKeeper.employee_id,
    },
  });

  // 7. Create Feeding Logs (10 Logs)
  console.log('Seeding Feeding Logs...');
  const logs = [
    { schedule_id: schedSimba.schedule_id, animal_id: animalSimba.animal_id, food_type: 'Raw Beef', quantity_kg: 7.5, keeper_id: employeeKeeper.employee_id, was_consumed: true, fed_at: new Date(Date.now() - 3600000 * 24 * 3) },
    { schedule_id: schedSimba.schedule_id, animal_id: animalSimba.animal_id, food_type: 'Raw Beef', quantity_kg: 7.5, keeper_id: employeeKeeper.employee_id, was_consumed: true, fed_at: new Date(Date.now() - 3600000 * 24 * 2) },
    { schedule_id: schedSimba.schedule_id, animal_id: animalSimba.animal_id, food_type: 'Raw Beef', quantity_kg: 7.5, keeper_id: employeeKeeper.employee_id, was_consumed: true, fed_at: new Date(Date.now() - 3600000 * 24 * 1) },
    { schedule_id: schedTembo.schedule_id, animal_id: animalTembo.animal_id, food_type: 'Hay & Apples', quantity_kg: 150.0, keeper_id: employeeKeeper.employee_id, was_consumed: true, fed_at: new Date(Date.now() - 3600000 * 24 * 2) },
    { schedule_id: schedTembo.schedule_id, animal_id: animalTembo.animal_id, food_type: 'Hay & Bananas', quantity_kg: 150.0, keeper_id: employeeKeeper.employee_id, was_consumed: true, fed_at: new Date(Date.now() - 3600000 * 24 * 1) },
    { schedule_id: schedRusty.schedule_id, animal_id: animalRusty.animal_id, food_type: 'Bamboo Leaves', quantity_kg: 1.5, keeper_id: employeeKeeper.employee_id, was_consumed: true, fed_at: new Date(Date.now() - 3600000 * 24 * 3) },
    { schedule_id: schedRusty.schedule_id, animal_id: animalRusty.animal_id, food_type: 'Bamboo Leaves', quantity_kg: 1.5, keeper_id: employeeKeeper.employee_id, was_consumed: false, remarks: 'Distracted by cage cleaning work.', fed_at: new Date(Date.now() - 3600000 * 24 * 2) },
    { schedule_id: schedRusty.schedule_id, animal_id: animalRusty.animal_id, food_type: 'Bamboo Leaves', quantity_kg: 1.5, keeper_id: employeeKeeper.employee_id, was_consumed: true, fed_at: new Date(Date.now() - 3600000 * 24 * 1) },
    { schedule_id: schedMonty.schedule_id, animal_id: animalMonty.animal_id, food_type: 'Pre-killed Large Rabbit', quantity_kg: 1.0, keeper_id: employeeKeeper.employee_id, was_consumed: true, fed_at: new Date(Date.now() - 3600000 * 24 * 14) },
    { schedule_id: null, animal_id: animalNala.animal_id, food_type: 'Enrichment Beef Shank (Unscheduled)', quantity_kg: 3.0, keeper_id: employeeKeeper.employee_id, was_consumed: true, fed_at: new Date(Date.now() - 3600000 * 4) }
  ];

  for (const log of logs) {
    await prisma.feedingLog.create({ data: log });
  }

  // 8. Create Medical Records (5 Records)
  console.log('Seeding Medical Records...');
  const recSimba = await prisma.medicalRecord.create({
    data: {
      animal_id: animalSimba.animal_id,
      visit_date: new Date(Date.now() - 3600000 * 24 * 15),
      diagnosis: 'Annual Routine Health Assessment',
      treatment: 'General physical check, parasite control application.',
      medication: 'NexGard Combo',
      veterinarian_id: employeeVet.employee_id,
      remarks: 'Simba is in peak physical health. Dental assessment clear.',
    },
  });

  const recRani = await prisma.medicalRecord.create({
    data: {
      animal_id: animalRani.animal_id,
      visit_date: new Date(Date.now() - 3600000 * 24 * 5),
      diagnosis: 'Right-front foot pododermatitis (minor joint infection)',
      treatment: 'Cleaned area, applied anti-inflammatory and antiseptic dressing.',
      medication: 'Phenylbutazone 10mg, Iodine wash',
      veterinarian_id: employeeVet.employee_id,
      remarks: 'Slight swelling present. Keeper to monitor gait and keep bed clean.',
    },
  });

  const recRusty = await prisma.medicalRecord.create({
    data: {
      animal_id: animalRusty.animal_id,
      visit_date: new Date(Date.now() - 3600000 * 24 * 30),
      diagnosis: 'Deworming session',
      treatment: 'Orally administered dewormer.',
      medication: 'Fenbendazole 100mg',
      veterinarian_id: employeeVet.employee_id,
      remarks: 'Scheduled quarterly treatment. Weight stable.',
    },
  });

  const recFreedom = await prisma.medicalRecord.create({
    data: {
      animal_id: animalFreedom.animal_id,
      visit_date: new Date(Date.now() - 3600000 * 24 * 2),
      diagnosis: 'Left wing muscle strain (severe)',
      treatment: 'Wing immobilization wraps, cage rest.',
      medication: 'Meloxicam 0.5mg oral suspension',
      veterinarian_id: employeeVet.employee_id,
      remarks: 'No fractures found in X-rays. Restricted space cage mapping active.',
    },
  });

  const recNala = await prisma.medicalRecord.create({
    data: {
      animal_id: animalNala.animal_id,
      visit_date: new Date(Date.now() - 3600000 * 24 * 10),
      diagnosis: 'Minor bite scratch on left shoulder',
      treatment: 'Cleaned wound and applied antibiotic cream.',
      medication: 'Betadine solution, Terramycin ointment',
      veterinarian_id: employeeVet.employee_id,
      remarks: 'Minor scratch likely from play session with Simba. Healing well.',
    },
  });

  // 9. Create Treatments (Linked to Rani and Freedom)
  console.log('Seeding Treatments...');
  await prisma.treatment.create({
    data: {
      animal_id: animalRani.animal_id,
      name: 'Joint Infection Dressing & Foot wash',
      dosage: 'Daily wash, 10mg Phenylbutazone powder in feed',
      start_date: new Date(Date.now() - 3600000 * 24 * 5),
      end_date: new Date(Date.now() + 3600000 * 24 * 5),
      status: 'Ongoing',
    },
  });

  await prisma.treatment.create({
    data: {
      animal_id: animalFreedom.animal_id,
      name: 'Anti-inflammatory Pain relief & rest',
      dosage: '0.5mg Meloxicam daily',
      start_date: new Date(Date.now() - 3600000 * 24 * 2),
      end_date: new Date(Date.now() + 3600000 * 24 * 12),
      status: 'Ongoing',
    },
  });

  // 10. Seeding Vaccinations
  console.log('Seeding Vaccinations...');
  await prisma.vaccination.create({
    data: {
      animal_id: animalSimba.animal_id,
      vaccine_name: 'Feline Rabies Vaccine',
      administered_date: new Date(Date.now() - 3600000 * 24 * 100),
      next_due_date: new Date(Date.now() + 3600000 * 24 * 265),
      administered_by: 'Dr. Bob Jones',
      batch_number: 'RAB-2024-88',
    },
  });

  await prisma.vaccination.create({
    data: {
      animal_id: animalNala.animal_id,
      vaccine_name: 'Feline Rabies Vaccine',
      administered_date: new Date(Date.now() - 3600000 * 24 * 90),
      next_due_date: new Date(Date.now() + 3600000 * 24 * 275),
      administered_by: 'Dr. Bob Jones',
      batch_number: 'RAB-2024-88',
    },
  });

  await prisma.vaccination.create({
    data: {
      animal_id: animalRusty.animal_id,
      vaccine_name: 'Canine Distemper Vaccine',
      administered_date: new Date(Date.now() - 3600000 * 24 * 30),
      next_due_date: new Date(Date.now() + 3600000 * 24 * 335),
      administered_by: 'Dr. Bob Jones',
      batch_number: 'CDV-9912',
    },
  });

  // 11. Seeding Health Checkups (3 Checkups)
  console.log('Seeding Health Checkups...');
  await prisma.healthCheckup.create({
    data: {
      animal_id: animalSimba.animal_id,
      scheduled_date: new Date(Date.now() + 3600000 * 24 * 14), // in 2 weeks
      status: 'Scheduled',
      conducted_by: 'Dr. Bob Jones',
    },
  });

  await prisma.healthCheckup.create({
    data: {
      animal_id: animalRani.animal_id,
      scheduled_date: new Date(Date.now() - 3600000 * 24 * 5),
      completed_date: new Date(Date.now() - 3600000 * 24 * 5),
      status: 'Completed',
      conducted_by: 'Dr. Bob Jones',
      notes: 'Foot cleaned, dressing updated. Swelling reduced slightly.',
    },
  });

  await prisma.healthCheckup.create({
    data: {
      animal_id: animalMonty.animal_id,
      scheduled_date: new Date(Date.now() - 3600000 * 24 * 1), // yesterday
      status: 'Missed',
      conducted_by: 'Dr. Bob Jones',
      notes: 'Postponed due to Python entering shedding phase.',
    },
  });

  // 12. Create Shifts
  console.log('Seeding Shifts...');
  await prisma.shift.create({
    data: {
      employee_id: employeeKeeper.employee_id,
      shift_date: new Date(),
      shift_type: 'Morning',
      start_time: '08:00',
      end_time: '16:00',
    },
  });

  // 13. Create Attendance
  console.log('Seeding Attendance...');
  await prisma.attendance.create({
    data: {
      employee_id: employeeKeeper.employee_id,
      date: new Date(),
      check_in: '07:55',
      status: 'Present',
    },
  });

  // 14. Enclosure Assignments
  console.log('Seeding Assignments...');
  await prisma.enclosureAssignment.create({
    data: {
      employee_id: employeeKeeper.employee_id,
      enclosure_id: encSavanna.enclosure_id,
      assigned_from: new Date('2024-03-01'),
    },
  });

  // 15. Create Incidents (3 Incidents)
  console.log('Seeding Incidents...');
  await prisma.incident.create({
    data: {
      type: 'Equipment Failure',
      description: 'Main fence electrical gate latch jammed in Enclosure 1.',
      severity: 'High',
      reported_by_id: employeeKeeper.employee_id,
      assigned_to_id: employeeAdmin.employee_id,
      status: 'In Progress',
      enclosure_id: encSavanna.enclosure_id,
    },
  });

  await prisma.incident.create({
    data: {
      type: 'Animal Injury',
      description: 'Rani the elephant observed limping on her right front foot.',
      severity: 'Medium',
      reported_by_id: employeeKeeper.employee_id,
      assigned_to_id: employeeVet.employee_id,
      status: 'Resolved',
      enclosure_id: encElephant.enclosure_id,
      animal_id: animalRani.animal_id,
      resolution_notes: 'Medical team visited, joint infection diagnosed. Rani is on daily treatment.',
      resolved_at: new Date(Date.now() - 3600000 * 24 * 5),
    },
  });

  await prisma.incident.create({
    data: {
      type: 'Visitor Complaint',
      description: 'Visitor reported minor net tears in West Wing Aviary netting.',
      severity: 'Low',
      reported_by_id: employeeKeeper.employee_id,
      status: 'Open',
      enclosure_id: encBamboo.enclosure_id,
    },
  });

  // 16. Create Assets & Maintenance
  console.log('Seeding Assets...');
  const asset1 = await prisma.asset.create({
    data: {
      name: 'Utility Patrol Cart #3',
      category: 'Vehicle',
      purchase_date: new Date('2022-05-15'),
      purchase_cost: 4500.0,
      status: 'Available',
      assigned_to_employee_id: employeeKeeper.employee_id,
      assigned_to_enclosure_id: encSavanna.enclosure_id,
      serial_number: 'CART-E342-990',
    },
  });

  const asset2 = await prisma.asset.create({
    data: {
      name: 'Vet Ultrasound Scanner Pro',
      category: 'Medical Equipment',
      purchase_date: new Date('2023-08-01'),
      purchase_cost: 12000.0,
      status: 'Available',
      assigned_to_employee_id: employeeVet.employee_id,
      serial_number: 'MED-US-7788',
      last_maintenance_date: new Date(Date.now() - 3600000 * 24 * 60),
      next_maintenance_date: new Date(Date.now() + 3600000 * 24 * 30),
    },
  });

  await prisma.assetMaintenance.create({
    data: {
      asset_id: asset2.asset_id,
      maintenance_date: new Date(Date.now() - 3600000 * 24 * 60),
      cost: 350.0,
      description: 'Sensor calibration and battery replacement.',
      performed_by: 'Biolabs Service Center',
    },
  });

  // 17. Create Inventory & Transactions (10 Items, 10 Transactions)
  console.log('Seeding Inventory...');
  const itemMeat = await prisma.inventoryItem.create({ data: { name: 'Carnivore Raw Beef Roll', category: 'Animal Feed', unit: 'kg', current_stock: 450.0, reorder_level: 100.0, supplier: 'ProMeat Distributors', unit_cost: 6.5 } });
  const itemHay = await prisma.inventoryItem.create({ data: { name: 'Coastal Alfalfa Hay Bales', category: 'Animal Feed', unit: 'piece', current_stock: 12.0, reorder_level: 15.0, supplier: 'Greens Valley Farms', unit_cost: 15.0 } }); // Below reorder level!
  const itemBamboo = await prisma.inventoryItem.create({ data: { name: 'Fresh Bamboo Bundles', category: 'Animal Feed', unit: 'piece', current_stock: 80.0, reorder_level: 20.0, supplier: 'Botanical Reserve Inc.', unit_cost: 4.0 } });
  const itemMice = await prisma.inventoryItem.create({ data: { name: 'Frozen Feeder Mice', category: 'Animal Feed', unit: 'box', current_stock: 5.0, reorder_level: 2.0, supplier: 'Rodentia Supplies', unit_cost: 25.0 } });
  const itemPain = await prisma.inventoryItem.create({ data: { name: 'Meloxicam Liquid suspension', category: 'Medicine', unit: 'box', current_stock: 8.0, reorder_level: 3.0, supplier: 'VetPharma Labs', unit_cost: 45.0 } });
  const itemWash = await prisma.inventoryItem.create({ data: { name: 'Betadine Antiseptic wash', category: 'Medicine', unit: 'litre', current_stock: 2.5, reorder_level: 1.0, supplier: 'VetPharma Labs', unit_cost: 18.0 } });
  const itemCageClean = await prisma.inventoryItem.create({ data: { name: 'Eco-Friendly Enclosure Disinfectant', category: 'Cleaning Supply', unit: 'box', current_stock: 20.0, reorder_level: 5.0, supplier: 'BioClean Corp', unit_cost: 32.0 } });
  const itemGloves = await prisma.inventoryItem.create({ data: { name: 'Nitrile Exam Gloves', category: 'Cleaning Supply', unit: 'box', current_stock: 50.0, reorder_level: 10.0, supplier: 'BioClean Corp', unit_cost: 8.5 } });
  const itemFence = await prisma.inventoryItem.create({ data: { name: 'Heavy Duty Steel Wire Latch', category: 'Maintenance Material', unit: 'piece', current_stock: 4.0, reorder_level: 5.0, supplier: 'Hardware Express', unit_cost: 12.0 } }); // Below reorder level
  const itemRope = await prisma.inventoryItem.create({ data: { name: 'Enrichment Climbing Rope', category: 'Maintenance Material', unit: 'piece', current_stock: 15.0, reorder_level: 5.0, supplier: 'Hardware Express', unit_cost: 28.0 } });

  console.log('Seeding Inventory Transactions...');
  const transactions = [
    { item_id: itemMeat.item_id, type: 'IN', quantity: 500.0, reference: 'PO-8812', performed_by: 'Alice Smith', notes: 'Monthly raw meat intake.' },
    { item_id: itemMeat.item_id, type: 'OUT', quantity: 50.0, reference: 'Feeding logs (3 days)', performed_by: 'Charlie Brown', notes: 'Simba and Nala feed supply.' },
    { item_id: itemHay.item_id, type: 'IN', quantity: 20.0, reference: 'PO-8813', performed_by: 'Alice Smith', notes: 'Alfalfa hay batch.' },
    { item_id: itemHay.item_id, type: 'OUT', quantity: 8.0, reference: 'Feeding logs (2 days)', performed_by: 'Charlie Brown', notes: 'Elephant feed supply.' },
    { item_id: itemBamboo.item_id, type: 'IN', quantity: 100.0, reference: 'PO-8814', performed_by: 'Alice Smith', notes: 'Fresh panda bamboo.' },
    { item_id: itemBamboo.item_id, type: 'OUT', quantity: 20.0, reference: 'Feeding logs (2 days)', performed_by: 'Charlie Brown', notes: 'Red panda feed supply.' },
    { item_id: itemPain.item_id, type: 'IN', quantity: 10.0, reference: 'PO-8815', performed_by: 'Dr. Bob Jones', notes: 'Pain meds inventory.' },
    { item_id: itemPain.item_id, type: 'OUT', quantity: 2.0, reference: 'Medical Case #FREEDOM', performed_by: 'Dr. Bob Jones', notes: 'Eagle wing treatment dosage.' },
    { item_id: itemFence.item_id, type: 'IN', quantity: 5.0, reference: 'PO-8816', performed_by: 'Alice Smith', notes: 'Replacement latch stock.' },
    { item_id: itemFence.item_id, type: 'OUT', quantity: 1.0, reference: 'Incident Gate repairs', performed_by: 'Charlie Brown', notes: 'Savanna gate latch swap.' }
  ];

  for (const trans of transactions) {
    await prisma.inventoryTransaction.create({ data: trans });
  }

  // 18. Create Sensors (7 environment types per enclosure)
  console.log('Seeding Sensors...');
  const SENSOR_TYPES = ['Temperature', 'Humidity', 'AirQuality', 'NoiseLevel', 'LightIntensity', 'UVIndex', 'AtmosphericPressure'];
  const enclosures = [encSavanna, encElephant, encBamboo, encReptile];

  const sensorData = enclosures.flatMap(enc =>
    SENSOR_TYPES.map(type => ({
      type,
      status: 'Active',
      enclosure_id: enc.enclosure_id,
    }))
  );

  await prisma.sensor.createMany({ data: sensorData });

  console.log('Database seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error('Error during database seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
