-- CreateTable
CREATE TABLE "User" (
    "user_id" TEXT NOT NULL PRIMARY KEY,
    "username" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "role" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "Species" (
    "species_id" TEXT NOT NULL PRIMARY KEY,
    "common_name" TEXT NOT NULL,
    "scientific_name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "Enclosure" (
    "enclosure_id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "habitat_type" TEXT NOT NULL,
    "area_sqm" REAL NOT NULL,
    "capacity" INTEGER NOT NULL,
    "maintenance_status" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "location_zone" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Animal" (
    "animal_id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "species_id" TEXT NOT NULL,
    "subspecies" TEXT,
    "gender" TEXT NOT NULL,
    "date_of_birth" DATETIME,
    "weight_kg" REAL NOT NULL,
    "arrival_date" DATETIME NOT NULL,
    "origin" TEXT NOT NULL,
    "health_status" TEXT NOT NULL,
    "enclosure_id" TEXT NOT NULL,
    "photograph_url" TEXT,
    "notes" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "Animal_species_id_fkey" FOREIGN KEY ("species_id") REFERENCES "Species" ("species_id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Animal_enclosure_id_fkey" FOREIGN KEY ("enclosure_id") REFERENCES "Enclosure" ("enclosure_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Employee" (
    "employee_id" TEXT NOT NULL PRIMARY KEY,
    "user_id" TEXT,
    "name" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "department" TEXT NOT NULL,
    "contact_number" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "date_joined" DATETIME NOT NULL,
    "status" TEXT NOT NULL,
    CONSTRAINT "Employee_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User" ("user_id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "MedicalRecord" (
    "record_id" TEXT NOT NULL PRIMARY KEY,
    "animal_id" TEXT NOT NULL,
    "visit_date" DATETIME NOT NULL,
    "diagnosis" TEXT NOT NULL,
    "treatment" TEXT NOT NULL,
    "medication" TEXT NOT NULL,
    "veterinarian_id" TEXT NOT NULL,
    "follow_up_date" DATETIME,
    "remarks" TEXT NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "MedicalRecord_animal_id_fkey" FOREIGN KEY ("animal_id") REFERENCES "Animal" ("animal_id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "MedicalRecord_veterinarian_id_fkey" FOREIGN KEY ("veterinarian_id") REFERENCES "Employee" ("employee_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Vaccination" (
    "vaccination_id" TEXT NOT NULL PRIMARY KEY,
    "animal_id" TEXT NOT NULL,
    "vaccine_name" TEXT NOT NULL,
    "administered_date" DATETIME NOT NULL,
    "next_due_date" DATETIME NOT NULL,
    "administered_by" TEXT NOT NULL,
    "batch_number" TEXT NOT NULL,
    CONSTRAINT "Vaccination_animal_id_fkey" FOREIGN KEY ("animal_id") REFERENCES "Animal" ("animal_id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Treatment" (
    "treatment_id" TEXT NOT NULL PRIMARY KEY,
    "animal_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "dosage" TEXT NOT NULL,
    "start_date" DATETIME NOT NULL,
    "end_date" DATETIME,
    "status" TEXT NOT NULL,
    CONSTRAINT "Treatment_animal_id_fkey" FOREIGN KEY ("animal_id") REFERENCES "Animal" ("animal_id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "HealthCheckup" (
    "checkup_id" TEXT NOT NULL PRIMARY KEY,
    "animal_id" TEXT NOT NULL,
    "scheduled_date" DATETIME NOT NULL,
    "completed_date" DATETIME,
    "status" TEXT NOT NULL,
    "conducted_by" TEXT NOT NULL,
    "notes" TEXT,
    CONSTRAINT "HealthCheckup_animal_id_fkey" FOREIGN KEY ("animal_id") REFERENCES "Animal" ("animal_id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "FeedingSchedule" (
    "schedule_id" TEXT NOT NULL PRIMARY KEY,
    "animal_id" TEXT NOT NULL,
    "food_type" TEXT NOT NULL,
    "quantity_kg" REAL NOT NULL,
    "feeding_time" TEXT NOT NULL,
    "frequency" TEXT NOT NULL,
    "assigned_keeper_id" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "FeedingSchedule_animal_id_fkey" FOREIGN KEY ("animal_id") REFERENCES "Animal" ("animal_id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "FeedingLog" (
    "log_id" TEXT NOT NULL PRIMARY KEY,
    "schedule_id" TEXT,
    "animal_id" TEXT NOT NULL,
    "food_type" TEXT NOT NULL,
    "quantity_kg" REAL NOT NULL,
    "fed_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "keeper_id" TEXT NOT NULL,
    "was_consumed" BOOLEAN NOT NULL,
    "remarks" TEXT,
    CONSTRAINT "FeedingLog_schedule_id_fkey" FOREIGN KEY ("schedule_id") REFERENCES "FeedingSchedule" ("schedule_id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "FeedingLog_animal_id_fkey" FOREIGN KEY ("animal_id") REFERENCES "Animal" ("animal_id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Shift" (
    "shift_id" TEXT NOT NULL PRIMARY KEY,
    "employee_id" TEXT NOT NULL,
    "shift_date" DATETIME NOT NULL,
    "shift_type" TEXT NOT NULL,
    "start_time" TEXT NOT NULL,
    "end_time" TEXT NOT NULL,
    CONSTRAINT "Shift_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "Employee" ("employee_id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Attendance" (
    "attendance_id" TEXT NOT NULL PRIMARY KEY,
    "employee_id" TEXT NOT NULL,
    "date" DATETIME NOT NULL,
    "check_in" TEXT NOT NULL,
    "check_out" TEXT,
    "status" TEXT NOT NULL,
    CONSTRAINT "Attendance_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "Employee" ("employee_id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "EnclosureAssignment" (
    "assignment_id" TEXT NOT NULL PRIMARY KEY,
    "employee_id" TEXT NOT NULL,
    "enclosure_id" TEXT NOT NULL,
    "assigned_from" DATETIME NOT NULL,
    "assigned_to" DATETIME,
    CONSTRAINT "EnclosureAssignment_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "Employee" ("employee_id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "EnclosureAssignment_enclosure_id_fkey" FOREIGN KEY ("enclosure_id") REFERENCES "Enclosure" ("enclosure_id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Incident" (
    "incident_id" TEXT NOT NULL PRIMARY KEY,
    "date_time" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "type" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "severity" TEXT NOT NULL,
    "reported_by_id" TEXT NOT NULL,
    "assigned_to_id" TEXT,
    "status" TEXT NOT NULL,
    "resolution_notes" TEXT,
    "resolved_at" DATETIME,
    "enclosure_id" TEXT,
    "animal_id" TEXT,
    CONSTRAINT "Incident_reported_by_id_fkey" FOREIGN KEY ("reported_by_id") REFERENCES "Employee" ("employee_id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Incident_assigned_to_id_fkey" FOREIGN KEY ("assigned_to_id") REFERENCES "Employee" ("employee_id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Incident_enclosure_id_fkey" FOREIGN KEY ("enclosure_id") REFERENCES "Enclosure" ("enclosure_id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Incident_animal_id_fkey" FOREIGN KEY ("animal_id") REFERENCES "Animal" ("animal_id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Asset" (
    "asset_id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "purchase_date" DATETIME NOT NULL,
    "purchase_cost" REAL NOT NULL,
    "status" TEXT NOT NULL,
    "assigned_to_employee_id" TEXT,
    "assigned_to_enclosure_id" TEXT,
    "last_maintenance_date" DATETIME,
    "next_maintenance_date" DATETIME,
    "serial_number" TEXT NOT NULL,
    "notes" TEXT,
    CONSTRAINT "Asset_assigned_to_enclosure_id_fkey" FOREIGN KEY ("assigned_to_enclosure_id") REFERENCES "Enclosure" ("enclosure_id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AssetMaintenance" (
    "maintenance_id" TEXT NOT NULL PRIMARY KEY,
    "asset_id" TEXT NOT NULL,
    "maintenance_date" DATETIME NOT NULL,
    "cost" REAL NOT NULL,
    "description" TEXT NOT NULL,
    "performed_by" TEXT NOT NULL,
    CONSTRAINT "AssetMaintenance_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "Asset" ("asset_id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "InventoryItem" (
    "item_id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "unit" TEXT NOT NULL,
    "current_stock" REAL NOT NULL,
    "reorder_level" REAL NOT NULL,
    "supplier" TEXT NOT NULL,
    "unit_cost" REAL NOT NULL,
    "notes" TEXT
);

-- CreateTable
CREATE TABLE "InventoryTransaction" (
    "transaction_id" TEXT NOT NULL PRIMARY KEY,
    "item_id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "quantity" REAL NOT NULL,
    "reference" TEXT NOT NULL,
    "performed_by" TEXT NOT NULL,
    "transaction_date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notes" TEXT,
    CONSTRAINT "InventoryTransaction_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "InventoryItem" ("item_id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "audit_id" TEXT NOT NULL PRIMARY KEY,
    "timestamp" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "user_id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "table_name" TEXT NOT NULL,
    "record_id" TEXT NOT NULL,
    "old_value" TEXT,
    "new_value" TEXT
);

-- CreateIndex
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");

-- CreateIndex
CREATE UNIQUE INDEX "Employee_user_id_key" ON "Employee"("user_id");
