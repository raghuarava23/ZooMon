# Architectural Decisions Log (SZMP + AWIMS)

This document tracks all high-level architectural, framework, and design decisions made for the Smart Zoo Management Platform (SZMP) and the Animal Welfare Intelligence & Monitoring System (AWIMS).

---

## 1. Technical Stack Choice

We adopt the recommended stack with specific details below:

| Layer | Selected Tech | Rationale |
|---|---|---|
| **Frontend** | React 18 + Vite + TailwindCSS + React Query | Vite provides rapid hot module reloading. Tailwind CSS offers modular UI styling without external library dependencies. React Query manages async UI state and caching easily. |
| **Backend** | Node.js + Express.js | Lightweight and flexible RESTful server implementation, easy integration with Socket.IO and Prisma. |
| **Database** | SQLite (Local) / PostgreSQL (Docker/Prod) | Relational SQL structure. SQLite for zero-config local development and testing, and PostgreSQL for Docker Compose and production environments. |
| **ORM** | Prisma | Type-safe queries, simple migration tooling, and quick setup. |
| **Auth** | JWT + bcryptjs | Standard security with role-based route middleware. Tokens expire in 8 hours with refresh token rotation. |
| **Real-time** | Socket.IO | Bi-directional messaging for active sensor values and alert warnings to the dashboard. |
| **CV Microservice** | Python 3.10 + FastAPI + YOLOv8 + OpenCV | Fast API handlers with Ultralytics YOLOv8 library running inference on uploaded videos or streams. |
| **Containerization** | Docker + Docker Compose | Easy environment orchestration for PostgreSQL, Express backend, FastAPI CV service, and React frontend. |

---

## 2. Directory Structure

A monorepo setup is used to hold all services:
* `/backend`: Node.js Express server + Prisma DB config.
* `/frontend`: React client SPA.
* `/cv-service`: Python FastAPI CV microservice.
* `/database`: DB schema designs, diagrams, and migrations.
* `/docs`: API specs and Swagger documentation.

---

## 3. Database Strategy & Scalability

* **Phase 2 Extensibility:** All new tables will be added via separate migrations without affecting Phase 1 tables.
* **Telemetry Data:** A compound index will be added on `(enclosure_id, recorded_at)` within the `SensorReadings` table to optimize query times for dashboard timelines and histories.
* **Audit Logging:** Database operations for Phase 1 and 2 mutating records (create, update, delete) are intercepted at the application route/middleware level to log state changes (old vs. new values) to `AuditLogs`.

---

## 4. Background Job Strategy

For local execution and ease of scaling, we use `node-cron` to schedule background jobs within the primary backend process (e.g., sensor simulator, AWS/ASI calculations, abnormal behavior detection). This removes the need for separate worker containers for development, while allowing transition to `BullMQ` (Redis-backed) in production if needed.
