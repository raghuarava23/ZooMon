import express from 'express';
import { authenticateJWT } from '../middleware/auth.js';
import { getIO } from '../socket.js';

const router = express.Router();

router.use(authenticateJWT);

/**
 * POST /api/cv/behavior
 * 
 * Receives behavior classification results from the Python CV service
 * (or can be called directly for testing). Broadcasts the result via
 * Socket.IO so the Digital Twin dashboard updates in real-time.
 * 
 * Body: { animal_id, behavior, confidence, avg_motion, detections, source }
 */
router.post('/behavior', async (req, res) => {
  try {
    const { animal_id, behavior, confidence, avg_motion, detections, source } = req.body;

    if (!animal_id || !behavior) {
      return res.status(400).json({ error: 'animal_id and behavior are required.' });
    }

    // Validate behavior is one of the known labels
    const VALID_BEHAVIORS = [
      'Sleeping', 'Resting', 'Walking', 'Running', 'Eating',
      'Drinking', 'Playing', 'Aggressive', 'Pacing', 'Inactive',
    ];

    if (!VALID_BEHAVIORS.includes(behavior)) {
      return res.status(400).json({ error: `Invalid behavior. Must be one of: ${VALID_BEHAVIORS.join(', ')}` });
    }

    // Broadcast to all connected clients via Socket.IO
    const io = getIO();
    const payload = {
      animal_id,
      behavior,
      confidence: confidence || 0.8,
      avg_motion: avg_motion || 0,
      detections: detections || [],
      source: source || 'cv-service',
      detected_at: new Date(),
    };

    io.emit('animal_behavior', payload);

    console.log(`[CV] Behavior update: ${animal_id} → ${behavior} (${(confidence * 100).toFixed(0)}% conf)`);

    return res.json({
      success: true,
      message: `Behavior '${behavior}' broadcasted for animal ${animal_id}`,
      payload,
    });
  } catch (error) {
    console.error('CV Behavior Error:', error);
    return res.status(500).json({ error: 'Server error processing CV behavior result.' });
  }
});

/**
 * POST /api/cv/trigger
 * 
 * Frontend proxy: forwards a video/image upload to the Python CV service
 * for analysis. This allows the frontend to stay on the same origin and
 * not need CORS configuration for the Python service.
 * 
 * Accepts multipart/form-data with file + animal_id query param.
 * Proxies to the Python CV service at CV_SERVICE_URL (default: http://localhost:8000).
 */
router.post('/trigger', async (req, res) => {
  try {
    // For now, return info about how to use the CV service directly
    // In production, this would proxy to the Python service
    const CV_URL = process.env.CV_SERVICE_URL || 'http://localhost:8000';

    return res.json({
      message: 'CV trigger endpoint ready.',
      cv_service_url: CV_URL,
      endpoints: {
        frame: `${CV_URL}/analyze/frame`,
        video: `${CV_URL}/analyze/video`,
        health: `${CV_URL}/health`,
      },
      usage: 'Upload a video file to /analyze/video?animal_id=<id> on the CV service. Results will be pushed back here via POST /api/cv/behavior.',
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

export default router;
