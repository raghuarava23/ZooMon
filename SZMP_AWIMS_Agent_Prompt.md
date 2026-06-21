# MASTER CODE AGENT PROMPT
# Smart Zoo Management Platform (SZMP) + Animal Welfare Intelligence & Monitoring System (AWIMS)

---

## YOUR ROLE

You are a senior full-stack engineer tasked with building a complete, production-ready zoo management platform from scratch. You will plan, scaffold, and implement the entire system across two phases. Do not ask for clarification — make sensible architectural decisions and proceed. Document every decision you make in a `DECISIONS.md` file at the root of the project.

---

## PROJECT OVERVIEW

You are building a two-phase system:

- **Phase 1 — Smart Zoo Management Platform (SZMP):** A centralized web-based platform to digitize all zoo operations including animal records, enclosures, veterinary care, feeding, staff, assets, inventory, incidents, and dashboards.
- **Phase 2 — Animal Welfare Intelligence & Monitoring System (AWIMS):** An AI and IoT intelligence layer built on top of Phase 1 that adds environmental sensor monitoring, computer vision-based behavior analysis, welfare scoring, stress estimation, alerts, a digital twin dashboard, and a research analytics portal.

Both phases must be built in the same codebase. Phase 2 must extend Phase 1 cleanly without breaking it.

---

## TECH STACK SELECTION

Choose the best-fit tech stack for this project. Your selection must satisfy these requirements:

- The frontend must be a modern reactive SPA or SSR app with a component-based architecture
- The backend must expose a RESTful API with role-based access control (RBAC)
- The database must be relational and support time-series style queries for sensor data
- The system must be containerized for local development
- The stack must be production-deployable

Recommended stack (adopt unless you have strong reason to deviate):

| Layer | Technology |
|---|---|
| Frontend | React 18 + Vite + TailwindCSS + React Query |
| Backend | Node.js + Express.js |
| Database | PostgreSQL |
| ORM | Prisma |
| Auth | JWT + bcrypt with RBAC middleware |
| Real-time | Socket.IO (for live sensor feeds and alerts in Phase 2) |
| CV / AI | Python microservice using OpenCV + YOLOv8 (Phase 2) |
| Containerization | Docker + Docker Compose |
| API Docs | Swagger / OpenAPI |

State your final stack choice in `DECISIONS.md` before writing any code.

---

## PROJECT STRUCTURE

Scaffold the following monorepo structure:

```
/zoo-platform
  /frontend          → React app
  /backend           → Node.js/Express API
  /cv-service        → Python computer vision microservice (Phase 2)
  /database          → Migration files, seed scripts, schema diagrams
  /docs              → API docs, module docs
  DECISIONS.md       → Your architectural decisions log
  docker-compose.yml → Full stack orchestration
  README.md          → Setup and run instructions
```

---

## PHASE 1 — SMART ZOO MANAGEMENT PLATFORM

### User Roles & Permissions

Implement JWT-based authentication with three roles enforced at the API middleware level:

**ADMIN**
- Full access to all modules
- Can create/update/delete users, animals, enclosures, staff, assets, inventory
- Can view all reports and dashboards
- Can configure the system

**VETERINARIAN**
- View animal records (read-only)
- Create, update, and delete medical records and vaccination records
- Schedule health checkups
- Generate health reports

**ZOOKEEPER**
- View animals assigned to their enclosure only
- Record feeding logs
- Record daily observations
- Report incidents
- View their own duty schedule

Enforce these permissions via middleware on every route. Return `403 Forbidden` for unauthorized access attempts.

---

### MODULE 1 — ANIMAL REGISTRY

**Database table: `Animals`**

Fields:
- `animal_id` (PK, UUID)
- `name` (string)
- `species_id` (FK → Species)
- `subspecies` (string, nullable)
- `gender` (enum: Male, Female, Unknown)
- `date_of_birth` (date, nullable)
- `age_years` (computed or stored integer)
- `weight_kg` (decimal)
- `arrival_date` (date)
- `origin` (string)
- `health_status` (enum: Healthy, Under Treatment, Critical, Deceased)
- `enclosure_id` (FK → Enclosures)
- `photograph_url` (string, nullable)
- `notes` (text, nullable)
- `created_at`, `updated_at`

**Also create: `Species` table**
- `species_id` (PK, UUID)
- `common_name`
- `scientific_name`
- `category` (Mammal, Bird, Reptile, Amphibian, Fish, Invertebrate)
- `description`

**API Endpoints:**
```
POST   /api/animals           → Create animal
GET    /api/animals           → List all animals (with pagination, search, filter by species/enclosure/health)
GET    /api/animals/:id       → Get animal profile
PUT    /api/animals/:id       → Update animal
DELETE /api/animals/:id       → Delete animal (Admin only)
GET    /api/animals/:id/history → Full history of medical + feeding records for this animal
```

**Frontend:**
- Animal list page with search bar, species filter, health status filter, enclosure filter
- Animal profile page showing all fields, photograph, linked medical records, feeding history
- Add/Edit animal form with photo upload
- Species management sub-page (Admin only)

---

### MODULE 2 — ENCLOSURE MANAGEMENT

**Database table: `Enclosures`**

Fields:
- `enclosure_id` (PK, UUID)
- `name` (string)
- `habitat_type` (enum: Savanna, Forest, Aquatic, Desert, Arctic, Tropical, Mixed)
- `area_sqm` (decimal)
- `capacity` (integer)
- `current_occupancy` (integer, computed from Animals count)
- `maintenance_status` (enum: Operational, Under Maintenance, Closed)
- `description` (text)
- `location_zone` (string, nullable — e.g., "North Wing")
- `created_at`, `updated_at`

**API Endpoints:**
```
POST   /api/enclosures              → Create enclosure
GET    /api/enclosures              → List all enclosures with occupancy stats
GET    /api/enclosures/:id          → Get enclosure detail with animal list
PUT    /api/enclosures/:id          → Update enclosure
DELETE /api/enclosures/:id          → Delete (Admin only, only if empty)
POST   /api/enclosures/:id/transfer → Transfer animal to another enclosure
```

**Frontend:**
- Enclosure grid/list with occupancy bar indicators and maintenance status badges
- Enclosure detail page showing all resident animals
- Transfer animal modal with target enclosure selector
- Add/Edit enclosure form

---

### MODULE 3 — VETERINARY MANAGEMENT

**Database tables: `MedicalRecords`, `Vaccinations`, `Treatments`, `HealthCheckups`**

`MedicalRecords` fields:
- `record_id` (PK, UUID)
- `animal_id` (FK → Animals)
- `visit_date` (date)
- `diagnosis` (text)
- `treatment` (text)
- `medication` (text)
- `veterinarian_id` (FK → Employees)
- `follow_up_date` (date, nullable)
- `remarks` (text)
- `created_at`, `updated_at`

`Vaccinations` fields:
- `vaccination_id`, `animal_id`, `vaccine_name`, `administered_date`, `next_due_date`, `administered_by`, `batch_number`

`HealthCheckups` fields:
- `checkup_id`, `animal_id`, `scheduled_date`, `completed_date`, `status` (Scheduled/Completed/Missed), `conducted_by`, `notes`

**API Endpoints:**
```
POST   /api/medical-records             → Create record (Vet only)
GET    /api/medical-records/animal/:id  → Get medical history for an animal
PUT    /api/medical-records/:id         → Update record
POST   /api/vaccinations                → Add vaccination record
GET    /api/vaccinations/animal/:id     → Get vaccination history
POST   /api/checkups                    → Schedule checkup
GET    /api/checkups/upcoming           → List upcoming checkups (next 30 days)
PUT    /api/checkups/:id                → Mark complete / update status
```

**Frontend:**
- Medical records list per animal with timeline view
- Add medical record form (diagnosis, treatment, medication, follow-up)
- Vaccination tracker table with next-due highlighting
- Upcoming checkups calendar/list view with status badges

---

### MODULE 4 — FEEDING MANAGEMENT

**Database tables: `FeedingSchedules`, `FeedingLogs`**

`FeedingSchedules` fields:
- `schedule_id`, `animal_id`, `food_type`, `quantity_kg`, `feeding_time` (time), `frequency` (Daily/Weekly/Custom), `assigned_keeper_id`, `active` (boolean)

`FeedingLogs` fields:
- `log_id`, `schedule_id`, `animal_id`, `food_type`, `quantity_kg`, `fed_at` (timestamp), `keeper_id`, `was_consumed` (boolean), `remarks`

**API Endpoints:**
```
POST   /api/feeding/schedules          → Create schedule
GET    /api/feeding/schedules          → List all schedules
PUT    /api/feeding/schedules/:id      → Update schedule
POST   /api/feeding/logs               → Record feeding event
GET    /api/feeding/logs/animal/:id    → Get feeding history for animal
GET    /api/feeding/logs/today         → Today's feeding log (Keeper view)
GET    /api/feeding/reports/consumption → Consumption report (date range, by animal/species)
```

**Frontend:**
- Daily feeding checklist for keepers (their animals, today's schedule)
- Feeding log entry form
- Feeding history per animal with chart (consumption over time)
- Schedule management page (Admin)

---

### MODULE 5 — STAFF MANAGEMENT

**Database tables: `Employees`, `Shifts`, `Attendance`, `EnclosureAssignments`**

`Employees` fields:
- `employee_id` (PK, UUID)
- `user_id` (FK → Users, nullable for non-system staff)
- `name`, `role` (enum: Admin, Veterinarian, Zookeeper, Maintenance, Other)
- `department`, `contact_number`, `email`, `date_joined`
- `status` (Active/Inactive)

`Shifts` fields:
- `shift_id`, `employee_id`, `shift_date`, `shift_type` (Morning/Afternoon/Night), `start_time`, `end_time`

`Attendance` fields:
- `attendance_id`, `employee_id`, `date`, `check_in`, `check_out`, `status` (Present/Absent/Late)

`EnclosureAssignments` fields:
- `assignment_id`, `employee_id`, `enclosure_id`, `assigned_from`, `assigned_to` (nullable)

**API Endpoints:**
```
POST   /api/staff                          → Add employee
GET    /api/staff                          → List employees with filters
GET    /api/staff/:id                      → Employee profile
PUT    /api/staff/:id                      → Update employee
POST   /api/staff/:id/assign-enclosure     → Assign to enclosure
POST   /api/shifts                         → Create shift
GET    /api/shifts/schedule                → Weekly schedule view
POST   /api/attendance                     → Mark attendance
GET    /api/attendance/:employeeId         → Attendance history
```

**Frontend:**
- Staff directory with role/department filters
- Employee profile page
- Weekly shift schedule grid
- Enclosure assignment management (Admin)
- Attendance log (Admin view)

---

### MODULE 6 — ASSET MANAGEMENT

**Database tables: `Assets`, `AssetAssignments`, `AssetMaintenance`**

`Assets` fields:
- `asset_id`, `name`, `category` (enum: Vehicle, Medical Equipment, Cleaning Equipment, Communication Device, IT Equipment, Other)
- `purchase_date`, `purchase_cost`, `status` (enum: Available, In Use, Under Maintenance, Retired)
- `assigned_to_employee_id` (nullable), `assigned_to_enclosure_id` (nullable)
- `last_maintenance_date`, `next_maintenance_date`, `serial_number`, `notes`

**API Endpoints:**
```
POST   /api/assets              → Add asset
GET    /api/assets              → List with category/status filters
PUT    /api/assets/:id          → Update asset
POST   /api/assets/:id/assign   → Assign to employee or enclosure
POST   /api/assets/:id/maintain → Log maintenance event
GET    /api/assets/due-maintenance → Assets due for maintenance (next 30 days)
```

**Frontend:**
- Asset inventory table with status badges and category filters
- Asset detail page with maintenance history
- Assign asset modal
- Maintenance due alert list

---

### MODULE 7 — INVENTORY MANAGEMENT

**Database tables: `InventoryItems`, `InventoryTransactions`**

`InventoryItems` fields:
- `item_id`, `name`, `category` (enum: Animal Feed, Medicine, Cleaning Supply, Maintenance Material, Other)
- `unit` (kg/litre/piece/box), `current_stock`, `reorder_level`, `supplier`, `unit_cost`, `notes`

`InventoryTransactions` fields:
- `transaction_id`, `item_id`, `type` (IN/OUT), `quantity`, `reference` (e.g., "Feeding Log #123"), `performed_by`, `transaction_date`, `notes`

**API Endpoints:**
```
POST   /api/inventory                  → Add inventory item
GET    /api/inventory                  → List all items with stock levels
PUT    /api/inventory/:id              → Update item
POST   /api/inventory/:id/transaction  → Record stock IN or OUT
GET    /api/inventory/low-stock        → Items at or below reorder level
GET    /api/inventory/:id/transactions → Transaction history for item
```

**Frontend:**
- Inventory table with stock level indicators (green/yellow/red)
- Low stock alerts panel on dashboard
- Stock IN / OUT transaction form
- Transaction history per item

---

### MODULE 8 — INCIDENT MANAGEMENT

**Database table: `Incidents`**

Fields:
- `incident_id`, `date_time`, `type` (enum: Animal Injury, Animal Escape, Staff Injury, Equipment Failure, Visitor Complaint, Other)
- `description` (text), `severity` (enum: Low, Medium, High, Critical)
- `reported_by_id` (FK → Employees), `assigned_to_id` (FK → Employees, nullable)
- `status` (enum: Open, In Progress, Resolved, Closed)
- `resolution_notes` (text, nullable), `resolved_at` (timestamp, nullable)
- `enclosure_id` (FK → Enclosures, nullable), `animal_id` (FK → Animals, nullable)

**API Endpoints:**
```
POST   /api/incidents            → Report incident
GET    /api/incidents            → List with filters (status, type, severity, date range)
GET    /api/incidents/:id        → Get incident detail
PUT    /api/incidents/:id        → Update status / assign / resolve
GET    /api/incidents/open       → All open/in-progress incidents
```

**Frontend:**
- Incident report form (all roles can submit)
- Incident list with severity color coding and status badges
- Incident detail page with update/resolution workflow
- Open incident count on dashboard

---

### MODULE 9 — REPORTS & DASHBOARD

**Dashboard (Admin view) must show:**
- Total animals, total species, total enclosures, occupancy rate (%)
- Total active staff
- Today's feeding completion rate (%)
- Open incidents count
- Low stock items count
- Recent medical cases (last 7 days)
- Quick links to all modules

**Reports (generate as in-app view + downloadable PDF/CSV):**
- Animal Report: Full list with health status, species, enclosure
- Species Distribution Report: Animal count per species with chart
- Feeding Report: Consumption by animal/species over date range
- Veterinary Report: Medical cases, vaccinations due, upcoming checkups
- Staff Report: Attendance summary, shift coverage
- Inventory Report: Stock levels, low stock items, consumption rate
- Incident Report: By type, severity, status over date range

**API Endpoints:**
```
GET    /api/reports/dashboard          → All dashboard KPIs
GET    /api/reports/animals            → Animal report data
GET    /api/reports/species            → Species distribution
GET    /api/reports/feeding            → Feeding report (query: startDate, endDate)
GET    /api/reports/veterinary         → Vet report
GET    /api/reports/staff              → Staff report
GET    /api/reports/inventory          → Inventory report
GET    /api/reports/incidents          → Incident report (query: startDate, endDate)
```

---

### PHASE 1 DATABASE SCHEMA SUMMARY

Produce Prisma migration files for these tables:

**Master:** `Users`, `Roles`, `Animals`, `Species`, `Enclosures`, `Employees`

**Operational:** `FeedingSchedules`, `FeedingLogs`, `MedicalRecords`, `Vaccinations`, `Treatments`, `HealthCheckups`, `Attendance`, `Shifts`, `EnclosureAssignments`, `Incidents`

**Asset/Inventory:** `Assets`, `AssetAssignments`, `AssetMaintenance`, `InventoryItems`, `InventoryTransactions`

**Audit:** `AuditLogs` (log every create/update/delete with user, timestamp, table, record_id, old_value, new_value)

Seed the database with realistic sample data:
- 3 user accounts (one per role)
- 5 species
- 8 animals
- 4 enclosures
- 10 feeding logs
- 5 medical records
- 3 incidents
- 10 inventory items with transactions

---

## PHASE 2 — ANIMAL WELFARE INTELLIGENCE & MONITORING SYSTEM (AWIMS)

Phase 2 extends Phase 1. Do not modify existing Phase 1 tables or API contracts. Add new tables, new routes prefixed with `/api/v2/`, and a new frontend section accessible from the main nav.

---

### MODULE 10 — ENVIRONMENTAL MONITORING

**Database tables: `SensorNodes`, `SensorReadings`**

`SensorNodes` fields:
- `node_id`, `enclosure_id` (FK → Enclosures), `node_name`, `location_description`, `is_active`, `installed_at`

`SensorReadings` fields:
- `reading_id`, `node_id`, `enclosure_id`, `recorded_at` (timestamp with index)
- `temperature_c` (decimal, nullable)
- `humidity_pct` (decimal, nullable)
- `air_quality_index` (decimal, nullable)
- `noise_db` (decimal, nullable)
- `light_lux` (decimal, nullable)
- `uv_index` (decimal, nullable)
- `pressure_hpa` (decimal, nullable)

Build a **sensor data simulator** (a seeder script or background job) that generates realistic sensor readings every 60 seconds for all active sensor nodes. This simulates real IoT hardware for development purposes.

**API Endpoints:**
```
GET    /api/v2/sensors/nodes                          → List all sensor nodes
POST   /api/v2/sensors/nodes                          → Register new sensor node
GET    /api/v2/sensors/readings/:enclosureId/current  → Latest readings for enclosure
GET    /api/v2/sensors/readings/:enclosureId/history  → Historical readings (query: start, end, interval)
GET    /api/v2/sensors/readings/:enclosureId/summary  → Daily/Weekly/Monthly summaries
```

Use Socket.IO to push live sensor readings to the frontend every 60 seconds without polling.

**Frontend:**
- Environmental monitoring panel per enclosure
- Real-time sensor cards (Temp, Humidity, AQI, Noise, Light, UV, Pressure) with live updating values
- Line charts showing historical trends for each sensor (using Recharts or Chart.js)
- Daily/Weekly/Monthly summary tables

---

### MODULE 11 — ANIMAL DETECTION & TRACKING

**Database tables: `CameraFeeds`, `AnimalTracking`**

`CameraFeeds` fields:
- `camera_id`, `enclosure_id`, `camera_name`, `stream_url` (RTSP or HLS), `is_active`, `resolution`, `installed_at`

`AnimalTracking` fields:
- `tracking_id`, `camera_id`, `animal_id` (FK → Animals, nullable — may be unidentified), `enclosure_id`
- `detected_at` (timestamp), `confidence_score` (decimal 0–1)
- `bounding_box_x`, `bounding_box_y`, `bounding_box_w`, `bounding_box_h` (integers)
- `position_x_pct`, `position_y_pct` (decimal, 0–100, normalized enclosure position)
- `frame_snapshot_url` (string, nullable)

**CV Microservice (`/cv-service`):**
Build a Python FastAPI microservice that:
- Accepts a video stream URL or uploaded video file
- Runs YOLOv8 (use `ultralytics` library) for animal detection
- Returns detected bounding boxes, class labels, and confidence scores as JSON
- Posts detection events to the backend via internal API call
- Runs as a separate Docker container

For development without a live camera, the CV service must accept a video file upload and process it frame-by-frame.

**API Endpoints:**
```
POST   /api/v2/cameras                              → Register camera
GET    /api/v2/cameras/:enclosureId                 → List cameras for enclosure
GET    /api/v2/tracking/:animalId/timeline          → Activity timeline for animal (today)
GET    /api/v2/tracking/:enclosureId/heatmap        → Position heatmap data (x/y density)
```

**Frontend:**
- Camera feed viewer per enclosure (embed HLS player or show still frames)
- Detection overlay showing bounding boxes on latest frame
- Animal position heatmap visualization for the enclosure
- Activity timeline per animal (when detected, where)

---

### MODULE 12 — BEHAVIOR ANALYSIS

**Database tables: `BehaviorEvents`, `BehaviorSummary`**

`BehaviorEvents` fields:
- `event_id`, `animal_id`, `enclosure_id`, `camera_id`
- `detected_at` (timestamp), `duration_seconds` (integer)
- `behavior` (enum: Sleeping, Resting, Walking, Running, Feeding, Drinking, Playing, Aggressive, Pacing, Inactive)
- `confidence_score` (decimal), `notes` (text, nullable)

`BehaviorSummary` fields:
- `summary_id`, `animal_id`, `summary_date` (date), `summary_type` (enum: Daily, Weekly)
- `sleeping_pct`, `resting_pct`, `walking_pct`, `running_pct`, `feeding_pct`
- `drinking_pct`, `playing_pct`, `aggressive_pct`, `pacing_pct`, `inactive_pct`
- `total_observations` (integer), `generated_at` (timestamp)

The CV microservice must classify behavior from detected animal pose/motion and post behavior events to the backend.

For development: build a **behavior simulator** that generates realistic behavior events for each animal every 5 minutes based on species-typical patterns.

**API Endpoints:**
```
GET    /api/v2/behavior/:animalId/current     → Current behavior
GET    /api/v2/behavior/:animalId/events      → Behavior events (query: date)
GET    /api/v2/behavior/:animalId/summary     → Daily or weekly summary
GET    /api/v2/behavior/:enclosureId/all      → All animals' current behavior in enclosure
```

**Frontend:**
- Current behavior badge per animal (live updating)
- Behavior breakdown donut/pie chart per animal (daily)
- Weekly behavior trends line chart
- Behavior event log table with timestamps

---

### MODULE 13 — ACTIVITY INDEX

Computed from `BehaviorSummary`. No new table needed.

**API Endpoints:**
```
GET    /api/v2/activity/:animalId/daily    → Daily activity index report
GET    /api/v2/activity/:animalId/weekly   → Weekly activity index
GET    /api/v2/activity/:animalId/monthly  → Monthly activity index
```

Response format example:
```json
{
  "animal_id": "...",
  "animal_name": "Tiger-01",
  "date": "2025-06-15",
  "activity_index": {
    "sleeping_pct": 63,
    "walking_pct": 12,
    "feeding_pct": 5,
    "resting_pct": 20
  }
}
```

**Frontend:**
- Activity index card per animal showing percentage bars
- Daily / Weekly / Monthly toggle
- Printable activity report

---

### MODULE 14 — ABNORMAL BEHAVIOR DETECTION

This module runs as a background job on the backend server every 15 minutes.

Detection rules (implement all of these):
- **Excessive Pacing:** pacing detected for > 45 continuous minutes → generate Behavior Alert
- **Prolonged Inactivity:** inactive or resting for > 6 hours without feeding or movement → generate Behavior Alert
- **Continuous Lying Down:** sleeping/resting > 80% of the last 4 hours during typical active hours → generate Behavior Alert
- **Reduced Feeding Activity:** feeding_pct drops > 50% compared to 7-day average → generate Behavior Alert
- **Aggressive Episodes:** any aggressive behavior event detected → immediately generate Behavior Alert
- **Repetitive Movements:** pacing events > 5 times in 2 hours → generate Behavior Alert

All generated alerts must be written to the `Alerts` table (Module 19).

**API Endpoints:**
```
GET    /api/v2/abnormal/:animalId         → Recent abnormal events for animal
GET    /api/v2/abnormal/enclosure/:id     → All abnormal events across enclosure
```

---

### MODULE 15 — SPECIES-AWARE RULE ENGINE

**Database table: `SpeciesNorms`**

Fields:
- `norm_id`, `species_id` (FK → Species), `parameter` (string), `min_value` (decimal), `max_value` (decimal), `unit` (string), `notes`

Seed species norms for all seeded species. Example:

| Species | Parameter | Min | Max | Unit |
|---|---|---|---|---|
| Lion | daily_sleep_hours | 14 | 18 | hours |
| Lion | daily_active_hours | 2 | 6 | hours |
| Tiger | daily_sleep_hours | 16 | 20 | hours |
| Elephant | daily_active_hours | 6 | 12 | hours |
| Deer | daily_sleep_hours | 3 | 5 | hours |

The rule engine compares each animal's actual BehaviorSummary against its species norms and computes a deviation level:

- **Normal:** within species norm range
- **Mild Deviation:** 10–25% outside range
- **Significant Deviation:** 25–50% outside range
- **Critical Deviation:** > 50% outside range

Run this check daily as a scheduled job and store results in a `SpeciesDeviationLog` table.

**API Endpoints:**
```
GET    /api/v2/species-norms/:speciesId        → Get norms for species
POST   /api/v2/species-norms                   → Add/update norm (Admin only)
GET    /api/v2/species-deviation/:animalId     → Latest deviation assessment
```

---

### MODULE 16 — ENCLOSURE HEALTH INDEX (EHI)

**Database table: `EnclosureHealthIndex`**

Fields:
- `ehi_id`, `enclosure_id`, `calculated_at` (timestamp)
- `temperature_score` (0–100), `humidity_score` (0–100), `air_quality_score` (0–100)
- `noise_score` (0–100), `light_score` (0–100), `uv_score` (0–100)
- `ehi_score` (0–100, weighted average), `grade` (enum: Critical, Poor, Good, Excellent)

EHI Calculation:
- Each sensor value is scored 0–100 based on species-appropriate ranges for the enclosure's animals
- Weighted average: Temperature 25%, Humidity 20%, Air Quality 25%, Noise 15%, Light 10%, UV 5%
- Grade: 0–40 = Critical, 41–60 = Poor, 61–80 = Good, 81–100 = Excellent

Recalculate EHI every 10 minutes as a background job. Store each calculation.

**API Endpoints:**
```
GET    /api/v2/ehi/:enclosureId/current    → Current EHI with component scores
GET    /api/v2/ehi/:enclosureId/history    → EHI history (query: days)
GET    /api/v2/ehi/all                     → Current EHI for all enclosures
```

---

### MODULE 17 — ANIMAL WELFARE SCORE (AWS)

**Database table: `AnimalWelfareScore`**

Fields:
- `aws_id`, `animal_id`, `calculated_at` (timestamp)
- `environment_score` (0–100), `behavior_score` (0–100), `health_score` (0–100), `feeding_score` (0–100)
- `aws_score` (0–100, weighted average), `trend` (enum: Improving, Stable, Declining)

AWS Calculation:
- **Environment Score (30%):** Current EHI of the animal's enclosure
- **Behavior Score (30%):** Derived from BehaviorSummary vs. SpeciesNorms (deviation level mapped to score)
- **Health Score (25%):** Based on most recent health_status in Animals table + recent MedicalRecords frequency
- **Feeding Score (15%):** Based on feeding completion rate and consumption trend vs. 7-day average

Recalculate AWS every hour as a background job.

**API Endpoints:**
```
GET    /api/v2/aws/:animalId/current    → Current AWS with component scores
GET    /api/v2/aws/:animalId/history    → AWS history (query: days)
GET    /api/v2/aws/all                  → Current AWS for all animals
```

---

### MODULE 18 — ANIMAL STRESS INDEX (ASI)

**Database table: `AnimalStressIndex`**

Fields:
- `asi_id`, `animal_id`, `calculated_at` (timestamp)
- `noise_score`, `temperature_score`, `humidity_score` (0–100 each, contribution to stress)
- `activity_change_score`, `feeding_change_score`, `behavior_score`, `health_history_score` (0–100 each)
- `asi_score` (0–100), `stress_level` (enum: Normal, Low Stress, Moderate Stress, High Stress, Critical Stress)

ASI Calculation:
- Each factor scored 0–100 (higher = more stress contribution)
- Weighted average across all factors
- Level mapping: 0–25 Normal, 26–50 Low, 51–75 Moderate, 76–90 High, 91–100 Critical

Generate an alert (Module 19) when ASI transitions from a lower to a higher stress level.

Recalculate ASI every hour as a background job.

**API Endpoints:**
```
GET    /api/v2/asi/:animalId/current    → Current ASI with factor breakdown
GET    /api/v2/asi/:animalId/history    → ASI history (query: days)
GET    /api/v2/asi/all                  → Current ASI for all animals
```

---

### MODULE 19 — ALERT MANAGEMENT

**Database tables: `Alerts`, `AlertHistory`**

`Alerts` fields:
- `alert_id`, `type` (enum: Environmental, Behavior, Welfare, Stress)
- `level` (enum: Info, Warning, Critical)
- `animal_id` (FK → Animals, nullable), `enclosure_id` (FK → Enclosures, nullable)
- `title` (string), `message` (text)
- `source_module` (string — which module generated it)
- `status` (enum: Active, Acknowledged, Resolved)
- `created_at`, `acknowledged_at`, `resolved_at`
- `acknowledged_by` (FK → Users, nullable)

`AlertHistory` fields:
- `history_id`, `alert_id`, `changed_by`, `old_status`, `new_status`, `changed_at`, `notes`

Alert routing:
- **Zookeeper:** Behavior alerts + Feeding alerts for their assigned animals
- **Veterinarian:** Welfare alerts + Stress alerts (High/Critical) + Health alerts
- **Admin:** All alerts

Push alerts in real-time to the frontend via Socket.IO.

**API Endpoints:**
```
GET    /api/v2/alerts                      → List alerts (filter: type, level, status, date)
GET    /api/v2/alerts/active               → All active alerts
PUT    /api/v2/alerts/:id/acknowledge      → Acknowledge alert
PUT    /api/v2/alerts/:id/resolve          → Resolve alert
GET    /api/v2/alerts/animal/:animalId     → Alerts for specific animal
GET    /api/v2/alerts/stats                → Alert counts by type and level
```

**Frontend:**
- Alert center page with filters
- Real-time alert notification bell in the top nav (badge count)
- Toast notifications for new Critical alerts
- Alert detail modal with acknowledge/resolve workflow

---

### MODULE 20 — DIGITAL TWIN DASHBOARD

This is the flagship Phase 2 view.

**Frontend (no new backend table needed — consumes existing APIs):**

Build an interactive zoo map dashboard that:

- Displays a **visual grid/map of all enclosures** in the zoo
- Each enclosure card shows in real-time:
  - Enclosure name and habitat type
  - EHI score with color-coded background (Critical=red, Poor=orange, Good=green, Excellent=dark green)
  - ASI of the most stressed animal inside (color coded similarly)
  - AWS of the lowest-scoring animal inside
  - Number of animals present (from tracking data)
  - Active alert count (badge)
- Clicking an enclosure expands to show:
  - Full sensor readings panel
  - List of animals with their individual AWS and ASI
  - Current behavior of each animal
  - Live camera feed thumbnail (if camera registered)
  - EHI trend sparkline (last 24 hours)
- A **side panel** shows:
  - Zoo-wide alert feed (real-time)
  - Zoo-wide summary stats (avg EHI, avg AWS, active critical alerts)

All data on this dashboard must auto-refresh every 60 seconds via Socket.IO or polling.

Color coding system:
- Score 81–100 → Green (`#22c55e`)
- Score 61–80 → Yellow-green (`#84cc16`)
- Score 41–60 → Orange (`#f97316`)
- Score 0–40 → Red (`#ef4444`)

---

### MODULE 21 — RESEARCH & ANALYTICS PORTAL

**Frontend page + export API endpoints:**

**Analytics Views:**
- Species-wise welfare trends (AWS over time, grouped by species)
- Enclosure EHI comparison chart (bar chart, all enclosures side by side)
- Stress trends per animal over selectable date range
- Environmental trends per enclosure (multi-line chart)
- Behavior distribution heatmap (time of day vs. behavior type)

**Export API Endpoints:**
```
GET    /api/v2/export/environmental   → CSV/Excel of sensor readings (query: enclosureId, start, end)
GET    /api/v2/export/behavior        → CSV/Excel of behavior summaries
GET    /api/v2/export/welfare         → CSV/Excel of AWS history
GET    /api/v2/export/stress          → CSV/Excel of ASI history
GET    /api/v2/export/alerts          → CSV/Excel of alert history
```

Support `?format=csv` and `?format=excel` query parameters on all export endpoints.

**Frontend:**
- Research portal page with date range selector and enclosure/animal/species filters
- All charts built with Recharts
- Export buttons for each data type (CSV and Excel)

---

## PHASE 2 DATABASE ADDITIONS SUMMARY

New tables to add in Phase 2 migrations:

`SensorNodes`, `SensorReadings`, `CameraFeeds`, `AnimalTracking`, `BehaviorEvents`, `BehaviorSummary`, `EnclosureHealthIndex`, `AnimalWelfareScore`, `AnimalStressIndex`, `Alerts`, `AlertHistory`, `SpeciesNorms`, `SpeciesDeviationLog`

---

## BACKGROUND JOBS

Implement all background jobs using a job scheduler (e.g., `node-cron` or `Bull` queue):

| Job | Frequency | Purpose |
|---|---|---|
| Sensor Simulator | Every 60 seconds | Generate fake sensor readings for all active nodes |
| EHI Calculator | Every 10 minutes | Recalculate EHI for all enclosures |
| AWS Calculator | Every 60 minutes | Recalculate AWS for all animals |
| ASI Calculator | Every 60 minutes | Recalculate ASI for all animals |
| Abnormal Behavior Detector | Every 15 minutes | Scan for abnormal behavior patterns and raise alerts |
| Species Deviation Checker | Daily at midnight | Compare behavior summaries against species norms |
| Behavior Summarizer | Daily at 23:55 | Aggregate today's BehaviorEvents into BehaviorSummary |

---

## FRONTEND NAVIGATION STRUCTURE

Build a persistent left sidebar with this navigation:

**PHASE 1 — MANAGEMENT**
- Dashboard
- Animals
- Enclosures
- Veterinary
- Feeding
- Staff
- Assets
- Inventory
- Incidents
- Reports

**PHASE 2 — INTELLIGENCE** *(visually separated section in sidebar)*
- Digital Twin *(flagship view)*
- Environmental Monitoring
- Animal Tracking
- Behavior Analysis
- Welfare Scores (AWS)
- Stress Index (ASI)
- Enclosure Health (EHI)
- Alerts
- Research Portal

---

## UI/UX REQUIREMENTS

- Color theme: Dark professional palette with green accents (reflecting nature/wildlife)
- All tables must support pagination (20 rows default), sorting, and column-level filtering
- All forms must have client-side and server-side validation with clear error messages
- All data-heavy pages must show a skeleton loader while fetching
- The app must be fully responsive down to tablet width (768px minimum)
- Use toast notifications for all success/error/alert events
- Every score (EHI, AWS, ASI) must always render with a color-coded badge

---

## SECURITY REQUIREMENTS

- All API routes (except login) must require a valid JWT token
- Role-based middleware must be applied at the route level — never rely on frontend-only guards
- Passwords must be hashed with bcrypt (min 12 rounds)
- All inputs must be sanitized server-side to prevent SQL injection and XSS
- JWT tokens must expire in 8 hours; implement refresh token rotation
- Audit log every state-changing API call (what, who, when, old value, new value)

---

## DELIVERABLES CHECKLIST

When complete, the following must exist and work:

**Phase 1:**
- [ ] Working auth system with all 3 roles
- [ ] All 9 modules with full CRUD APIs
- [ ] All 9 frontend module pages
- [ ] Admin dashboard with all KPIs
- [ ] All report endpoints and downloadable reports
- [ ] Full database schema with migrations and seed data

**Phase 2:**
- [ ] All background simulation jobs running
- [ ] Live sensor data flowing to frontend via Socket.IO
- [ ] EHI, AWS, ASI calculated and persisted every interval
- [ ] Abnormal behavior detection raising alerts
- [ ] Digital Twin dashboard with all enclosures and live scores
- [ ] Alert center with real-time notifications
- [ ] Research portal with all charts and export functions
- [ ] CV microservice containerized and accessible

**Infrastructure:**
- [ ] `docker-compose.yml` starts the entire stack (frontend, backend, cv-service, postgres, redis if used)
- [ ] `README.md` with step-by-step setup and run instructions
- [ ] `DECISIONS.md` documenting all architectural decisions
- [ ] Swagger/OpenAPI docs accessible at `/api/docs`
- [ ] Database seed script populates all tables with realistic data

---

## HOW TO BEGIN

Execute in this exact order:

1. Create the monorepo folder structure
2. Write `DECISIONS.md` with your chosen stack and justifications
3. Initialize the backend: Express app, Prisma, PostgreSQL connection, JWT auth middleware
4. Write and run all Phase 1 database migrations
5. Seed the database with sample data
6. Build Phase 1 API endpoints module by module (1 → 9)
7. Scaffold the React frontend with routing, auth context, and sidebar navigation
8. Build Phase 1 frontend pages module by module
9. Write Phase 2 database migrations
10. Implement background jobs and simulators
11. Build Phase 2 API endpoints (Modules 10 → 21)
12. Build Phase 2 frontend pages
13. Build CV microservice
14. Write `docker-compose.yml` to orchestrate everything
15. Write `README.md`
16. Run through the deliverables checklist and fix any gaps

Do not skip steps. Do not proceed to frontend before the backend for the same module is working. Test each API endpoint before moving to the next module.

---

*End of agent prompt. Begin immediately.*
