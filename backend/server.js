import express from "express";
import cors from "cors";
import multer from "multer";
import dotenv from "dotenv";
dotenv.config({ path: "../.env" });

import { callNovaMessages } from "./nova.js";
import { uploadToS3 } from "./upload.js";
import {
  detectEvent, buildTimeline, generateStory, detectEmotions,
  generateHighlights, reconstructGaps, generateNarration,
  analyzeImage, chatWithMemories, searchMemories, runFullPipeline,
} from "./timeline.js";

const app = express();
app.use(cors());
app.use(express.json({ limit: "50mb" }));

const upload = multer({ dest: "tmp/", limits: { fileSize: 50 * 1024 * 1024 } });

// Health
app.get("/health", (_req, res) => {
  res.json({ status: "ok", message: "Ninaivalai backend running", aws: !!process.env.AWS_ACCESS_KEY_ID, region: process.env.AWS_REGION });
});

// /ai — Generic Nova call used by frontend callClaude()
app.post("/ai", async (req, res) => {
  try {
    const { messages, system = "", maxTokens = 1200 } = req.body;
    const response = await callNovaMessages(messages, system, maxTokens);
    res.json({ response });
  } catch (err) {
    console.error("❌ /ai:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// /analyze — Full pipeline (with Nova Pro Vision for images)
app.post("/analyze", async (req, res) => {
  try {
    const { memories } = req.body;
    if (!Array.isArray(memories) || !memories.length)
      return res.status(400).json({ error: "memories array required" });
    const photoCount = memories.filter(m => m.type === "photo" && m.imageBase64).length;
    console.log(`🧠 Full pipeline: ${memories.length} memories (${photoCount} photos → Nova Pro Vision)`);
    const result = await runFullPipeline(memories);
    res.json(result);
  } catch (err) {
    console.error("❌ /analyze:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// /chat
app.post("/chat", async (req, res) => {
  try {
    const { question, memories = [], event = {}, chatHistory = [] } = req.body;
    const reply = await chatWithMemories(question, memories, event, chatHistory.slice(-6));
    res.json({ response: reply });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// /search
app.post("/search", async (req, res) => {
  try {
    const { query, memories = [] } = req.body;
    const result = await searchMemories(query, memories);
    res.json({ result });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// /analyze-image
app.post("/analyze-image", async (req, res) => {
  try {
    const { imageBase64, mediaType, context = "" } = req.body;
    const analysis = await analyzeImage(imageBase64, mediaType, context);
    res.json({ analysis });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// /upload
app.post("/upload", upload.array("files", 20), async (req, res) => {
  try {
    if (!req.files?.length) return res.status(400).json({ error: "No files" });
    const results = await Promise.all(req.files.map(uploadToS3));
    res.json({ files: results });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// Individual endpoints
app.post("/detect-event", async (req, res) => { try { res.json(await detectEvent(req.body.memories)); } catch(e){ res.status(500).json({error:e.message}); } });
app.post("/timeline",     async (req, res) => { try { res.json({timeline: await buildTimeline(req.body.memories)}); } catch(e){ res.status(500).json({error:e.message}); } });
app.post("/story",        async (req, res) => { try { res.json({story: await generateStory(req.body.memories)}); } catch(e){ res.status(500).json({error:e.message}); } });
app.post("/emotions",     async (req, res) => { try { res.json(await detectEmotions(req.body.memories)); } catch(e){ res.status(500).json({error:e.message}); } });
app.post("/highlights",   async (req, res) => { try { res.json({highlights: await generateHighlights(req.body.memories)}); } catch(e){ res.status(500).json({error:e.message}); } });
app.post("/gaps",         async (req, res) => { try { res.json({gaps: await reconstructGaps(req.body.memories)}); } catch(e){ res.status(500).json({error:e.message}); } });
app.post("/narration",    async (req, res) => { try { res.json({narration: await generateNarration(req.body.memories)}); } catch(e){ res.status(500).json({error:e.message}); } });

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`\n🚀  Ninaivalai backend  →  http://localhost:${PORT}`);
  console.log(`🤖  Amazon Nova Lite v1  (text)`);
  console.log(`👁️   Amazon Nova Pro  v1  (vision)`);
  console.log(`🔑  AWS key: ${process.env.AWS_ACCESS_KEY_ID ? "✅ loaded" : "❌ MISSING"}\n`);
});