"""
AWIMS CV Analyzer — Animal Detection + Behavior Classification

Pipeline:
  1. YOLOv8n detects animals in frames (COCO classes: bird, cat, dog, horse,
     sheep, cow, elephant, bear, zebra, giraffe).
  2. Dense Optical Flow (Farneback) between consecutive frames measures motion.
  3. Motion magnitude is mapped to a behavior label via rule-based thresholds.

In production, step 3 would be replaced by a fine-tuned video action
recognition model (SlowFast / VideoMAE / TimeSformer).
"""

import cv2
import numpy as np
from pathlib import Path

# Try to import ultralytics; fall back to mock if not installed
try:
    from ultralytics import YOLO
    _YOLO_AVAILABLE = True
except ImportError:
    _YOLO_AVAILABLE = False

# ── COCO animal class IDs ────────────────────────────────────────────────────
# https://github.com/ultralytics/ultralytics/blob/main/ultralytics/cfg/datasets/coco.yaml
ANIMAL_CLASSES = {
    14: "bird", 15: "cat", 16: "dog", 17: "horse",
    18: "sheep", 19: "cow", 20: "elephant", 21: "bear",
    22: "zebra", 23: "giraffe",
}

# ── Behavior thresholds (motion magnitude → label) ──────────────────────────
BEHAVIOR_MAP = [
    (2,   "Sleeping"),
    (5,   "Resting"),
    (10,  "Eating"),       # Low-moderate motion (head bobbing)
    (18,  "Walking"),
    (30,  "Running"),
    (45,  "Playing"),
    (999, "Aggressive"),   # Extreme motion
]

def _motion_to_behavior(magnitude: float) -> str:
    """Map average motion magnitude to a behavior label."""
    for threshold, label in BEHAVIOR_MAP:
        if magnitude < threshold:
            return label
    return "Aggressive"


class AnimalAnalyzer:
    """Stateless analyzer: detects animals and classifies behavior from frames."""

    def __init__(self):
        self.model = None
        if _YOLO_AVAILABLE:
            try:
                # yolov8n is ~6 MB, downloads on first run
                self.model = YOLO("yolov8n.pt")
                print("[Analyzer] YOLOv8n model loaded successfully.")
            except Exception as e:
                print(f"[Analyzer] Failed to load YOLO model: {e}")
        else:
            print("[Analyzer] ultralytics not installed — using mock detection.")

    # ── Single frame analysis ────────────────────────────────────────────────
    def analyze_frame(self, image_bytes: bytes) -> dict:
        """
        Detect animals in a single frame.
        Returns bounding boxes + species but NO behavior (need ≥2 frames).
        """
        frame = self._decode(image_bytes)
        if frame is None:
            return {"error": "Could not decode image"}

        detections = self._detect(frame)
        return {
            "frame_shape": list(frame.shape[:2]),
            "detections": detections,
            "behavior": None,
            "note": "Behavior requires video (≥2 frames) for motion analysis.",
        }

    # ── Video clip analysis ──────────────────────────────────────────────────
    def analyze_video(self, video_bytes: bytes) -> dict:
        """
        Process a short video clip:
          1. Sample frames at ~2 FPS
          2. Detect animals in each frame
          3. Compute optical flow between consecutive frames
          4. Classify behavior from average motion magnitude
        """
        # Write to temp file (OpenCV needs a path for VideoCapture)
        tmp = Path("_tmp_clip.mp4")
        tmp.write_bytes(video_bytes)

        cap = cv2.VideoCapture(str(tmp))
        if not cap.isOpened():
            tmp.unlink(missing_ok=True)
            return {"error": "Could not open video file"}

        fps = cap.get(cv2.CAP_PROP_FPS) or 30
        total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
        sample_interval = max(1, int(fps / 2))  # ~2 samples/sec

        prev_gray = None
        motion_magnitudes = []
        all_detections = []
        frame_idx = 0
        sampled = 0

        while True:
            ret, frame = cap.read()
            if not ret:
                break

            if frame_idx % sample_interval == 0:
                sampled += 1
                gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)

                # Run detection on this frame
                dets = self._detect(frame)
                if dets:
                    all_detections.extend(dets)

                # Optical flow between consecutive sampled frames
                if prev_gray is not None:
                    flow = cv2.calcOpticalFlowFarneback(
                        prev_gray, gray, None,
                        pyr_scale=0.5, levels=3, winsize=15,
                        iterations=3, poly_n=5, poly_sigma=1.2,
                        flags=0,
                    )
                    mag, _ = cv2.cartToPolar(flow[..., 0], flow[..., 1])

                    # If we have detection boxes, only measure motion inside them
                    if dets:
                        roi_mags = []
                        for d in dets:
                            x1, y1, x2, y2 = d["bbox"]
                            roi = mag[y1:y2, x1:x2]
                            if roi.size > 0:
                                roi_mags.append(float(np.mean(roi)))
                        if roi_mags:
                            motion_magnitudes.append(np.mean(roi_mags))
                    else:
                        motion_magnitudes.append(float(np.mean(mag)))

                prev_gray = gray
            frame_idx += 1

        cap.release()
        tmp.unlink(missing_ok=True)

        # Compute behavior
        avg_motion = float(np.mean(motion_magnitudes)) if motion_magnitudes else 0.0
        behavior = _motion_to_behavior(avg_motion)

        # Confidence heuristic: higher when we have more frames and detections
        conf = min(0.99, 0.6 + 0.1 * min(sampled, 4))

        # Deduplicate detections (keep unique species)
        species_seen = set()
        unique_dets = []
        for d in all_detections:
            if d["class_name"] not in species_seen:
                species_seen.add(d["class_name"])
                unique_dets.append(d)

        return {
            "total_frames": total_frames,
            "sampled_frames": sampled,
            "avg_motion_magnitude": round(avg_motion, 2),
            "behavior": behavior,
            "confidence": round(conf, 2),
            "detections": unique_dets,
        }

    # ── Internals ────────────────────────────────────────────────────────────
    def _decode(self, image_bytes: bytes) -> np.ndarray | None:
        arr = np.frombuffer(image_bytes, dtype=np.uint8)
        img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
        return img

    def _detect(self, frame: np.ndarray) -> list[dict]:
        """Run YOLOv8 on a frame, return animal detections."""
        if self.model is None:
            # Mock detection for environments without ultralytics
            return [{"class_id": 20, "class_name": "elephant", "confidence": 0.85,
                     "bbox": [100, 100, 400, 350]}]

        results = self.model(frame, verbose=False, conf=0.4)
        detections = []
        for r in results:
            for box in r.boxes:
                cls_id = int(box.cls[0])
                if cls_id in ANIMAL_CLASSES:
                    x1, y1, x2, y2 = map(int, box.xyxy[0].tolist())
                    detections.append({
                        "class_id": cls_id,
                        "class_name": ANIMAL_CLASSES[cls_id],
                        "confidence": round(float(box.conf[0]), 3),
                        "bbox": [x1, y1, x2, y2],
                    })
        return detections
