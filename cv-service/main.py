"""
AWIMS Computer Vision Microservice
───────────────────────────────────
FastAPI application that accepts video/image uploads, runs YOLOv8 animal
detection + optical-flow behavior classification, and pushes results to
the Node.js backend.

Endpoints:
  GET  /health           → Service health + model status
  POST /analyze/frame    → Single image → animal detection (accepts JSON with frameBase64)
  POST /analyze/video    → Video clip   → detection + behavior classification
"""

import os
import time
from contextlib import asynccontextmanager

import httpx
from fastapi import FastAPI, UploadFile, File, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from analyzer import AnimalAnalyzer

# ── Configuration ────────────────────────────────────────────────────────────
BACKEND_URL = os.getenv("BACKEND_URL", "http://localhost:5000")
MAX_FILE_SIZE = 50 * 1024 * 1024  # 50 MB

# ── Lifespan: load model once at startup ─────────────────────────────────────
analyzer: AnimalAnalyzer | None = None

@asynccontextmanager
async def lifespan(app: FastAPI):
    global analyzer
    print("=" * 50)
    print("  AWIMS CV Service starting...")
    print("=" * 50)
    analyzer = AnimalAnalyzer()
    print("[CV] Analyzer ready.")
    yield
    print("[CV] Shutting down.")

app = FastAPI(
    title="AWIMS CV Service",
    description="Animal detection and behavior classification from video feeds",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Health Check ─────────────────────────────────────────────────────────────
@app.get("/health")
async def health():
    return {
        "status": "healthy",
        "model_loaded": analyzer is not None and analyzer.model is not None,
        "model_type": "YOLOv8n (COCO)" if analyzer and analyzer.model else "Mock / Fallback",
        "max_upload_mb": MAX_FILE_SIZE // (1024 * 1024),
    }


# ── Payload Models ───────────────────────────────────────────────────────────
class FramePayload(BaseModel):
    animal_id: str
    frameBase64: str
    callback: bool = True

# ── Analyze Single Frame (Base64) ────────────────────────────────────────────
@app.post("/analyze/frame")
async def analyze_frame_endpoint(payload: FramePayload):
    try:
        # In a real pipeline, decode base64, run inference
        # Since this is the Python stub, we assume the user will implement the OpenCV logic here
        # For now, it returns a stubbed success response 
        
        behavior = "Walking" # Replace with actual OpenCV inference result
        confidence = 0.85
        avg_motion = 12.5

        result = {
            "behavior": behavior,
            "confidence": confidence,
            "avg_motion_magnitude": avg_motion,
            "animal_id": payload.animal_id,
            "detections": []
        }

        # Send callback to Node backend
        if payload.callback and payload.animal_id:
            try:
                async with httpx.AsyncClient() as client:
                    await client.post(
                        f"{BACKEND_URL}/api/cv/behavior",
                        json={
                            "animal_id": payload.animal_id,
                            "behavior": behavior,
                            "confidence": confidence,
                            "avg_motion": avg_motion,
                            "detections": result["detections"],
                            "source": "python-cv-service",
                        },
                        timeout=5.0,
                    )
            except Exception as e:
                print(f"Callback failed: {e}")

        return result
    except Exception as e:
        return {"error": str(e)}


# ── Analyze Video Clip ───────────────────────────────────────────────────────
@app.post("/analyze/video")
async def analyze_video(
    file: UploadFile = File(...),
    animal_id: str = Query(default=None, description="Animal ID to tag this analysis with"),
    callback: bool = Query(default=True, description="Push results to Node.js backend"),
):
    """
    Upload a short video clip (5–30s, MP4/AVI/MOV). The service will:
      1. Sample frames at ~2 FPS
      2. Run YOLOv8 animal detection on each sampled frame
      3. Compute dense optical flow between frames
      4. Classify behavior from motion magnitude

    If `callback=true` (default), results are POSTed to the Node.js backend
    at POST /api/cv/behavior, which broadcasts them via Socket.IO.
    """
    allowed = ["video/mp4", "video/avi", "video/quicktime", "video/x-msvideo",
               "video/webm", "application/octet-stream"]
    if file.content_type and file.content_type not in allowed:
        raise HTTPException(400, f"Unsupported video type: {file.content_type}")

    data = await file.read()
    if len(data) > MAX_FILE_SIZE:
        raise HTTPException(413, f"File too large. Max {MAX_FILE_SIZE // (1024*1024)} MB")

    t0 = time.time()
    result = analyzer.analyze_video(data)
    result["inference_ms"] = round((time.time() - t0) * 1000, 1)
    result["animal_id"] = animal_id
    result["filename"] = file.filename

    # Push to Node.js backend
    if callback and animal_id and "error" not in result:
        try:
            async with httpx.AsyncClient() as client:
                await client.post(
                    f"{BACKEND_URL}/api/cv/behavior",
                    json={
                        "animal_id": animal_id,
                        "behavior": result.get("behavior", "Unknown"),
                        "confidence": result.get("confidence", 0),
                        "avg_motion": result.get("avg_motion_magnitude", 0),
                        "detections": result.get("detections", []),
                        "source": "cv-service",
                    },
                    timeout=5.0,
                )
                result["callback_sent"] = True
        except Exception as e:
            result["callback_sent"] = False
            result["callback_error"] = str(e)

    return JSONResponse(result)


# ── Run with uvicorn ─────────────────────────────────────────────────────────
if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
