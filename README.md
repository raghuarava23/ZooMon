# Smart Zoo Management Platform (SZMP)

A full-stack zoo management application featuring a Digital Twin, AI computer vision for animal behavior tracking, live telemetry simulators, and comprehensive administrative dashboards.

## Architecture
- **Frontend:** React, Vite, TailwindCSS (Port 3000)
- **Backend:** Node.js, Express, Prisma (SQLite), Socket.IO (Port 5000)
- **CV Microservice:** Python, FastAPI, YOLOv8, OpenCV (Port 8000)

---

## 🚀 Quick Start Guide

To run the full platform, you need to start the three services in three separate terminals.

### 1. Backend API & Telemetry Simulator
The backend serves the SQLite database, API routes, and runs the real-time IoT simulation engine.

```powershell
cd backend
npm install
npm run dev
```
*(Runs on http://localhost:5000)*

### 2. Frontend Web App
The frontend is a Vite React application that provides the UI and Digital Twin dashboards.

```powershell
cd frontend
npm install
npm run dev
```
*(Runs on http://localhost:3000)*

### 3. Computer Vision AI Microservice (Optional)
This Python microservice handles the Video uploads on the Digital Twin page. It runs the YOLOv8 object detection models to classify animal behavior.

```powershell
cd cv-service

# Create and activate a virtual environment
python -m venv venv
.\venv\Scripts\activate   # (On Mac/Linux: source venv/bin/activate)

# Install required machine learning and networking packages
pip install fastapi uvicorn python-multipart httpx opencv-python numpy ultralytics

# Start the Python server
uvicorn main:app --port 8000 --reload
```
*(Runs on http://localhost:8000)*

---

## 🔑 Login Credentials
The database comes pre-seeded with sample users and enclosures.
- **Admin Role**: `admin` / `password123`
- **Zookeeper Role**: `keeper` / `password123`
- **Veterinarian Role**: `vet` / `password123`
