import { callNova, callNovaMessages, callNovaVision } from "./nova.js";

function memSummary(memories) {
  return memories
    .map((m, i) => {
      // Extract date hint from filename like WIN_20250216_22_10_59
      const dateHint = m.date || (() => {
        const match = m.name.match(/(\d{4})(\d{2})(\d{2})/);
        return match ? `${match[1]}-${match[2]}-${match[3]}` : "unknown";
      })();
      const caption = m.caption || m.name.replace(/\.[^.]+$/, "").replace(/[_-]/g, " ");
      return `[${i + 1}] ${m.type.toUpperCase()}: "${m.name}" | caption:"${caption}" | location:"${m.location || "unknown"}" | date:"${dateHint}"`;
    })
    .join("\n");
}

function parseJSON(raw, fallback) {
  try {
    return JSON.parse(raw.replace(/```json|```/g, "").trim());
  } catch {
    return fallback;
  }
}

// ── 1. Event Detection ────────────────────────────────────────────────────────
export async function detectEvent(memories) {
  const summary = memSummary(memories);
  const raw = await callNova(
    `You are analyzing a collection of memory files to detect what life event they capture.

Files:
${summary}

Instructions:
- Look at file names, captions, locations and dates for clues
- File names like WIN_20250216 suggest the date Feb 16 2025
- Even with minimal info, make your best creative guess
- Never return "Unknown Event" — always infer something meaningful
- If it looks personal/casual → Family memory
- If multiple files close in time → could be a trip or celebration

Reply ONLY valid JSON, no markdown:
{"eventType":"Wedding|Birthday|Graduation|Trip|Festival|Family|Other","confidence":0-100,"title":"descriptive title based on clues","summary":"1 warm sentence about what this memory captures","year":"YYYY or best guess"}`,
    "You are a warm memory analyst. Always return valid JSON. Never say Unknown Event — always make a thoughtful guess."
  );
  return parseJSON(raw, { eventType: "Family", confidence: 60, title: "A Cherished Memory", summary: "A special moment captured in time.", year: "Unknown" });
}

// ── 2. Smart Timeline ─────────────────────────────────────────────────────────
export async function buildTimeline(memories) {
  const raw = await callNova(
    `Build a chronological timeline based ONLY on the actual files below.

RULES:
- Use real dates and times from filenames/metadata when available
- Do NOT invent names of people
- Use "you" to refer to the memory owner
- Base each timeline entry on actual file data
- Reply ONLY valid JSON array, no markdown:
[{"time":"Morning|Afternoon|Evening|Night|HH:MM","title":"short title","description":"1-2 sentences based on actual file data","memoryIds":[1,2],"emoji":"single emoji"}]

Files:
${memSummary(memories)}`,
    "Timeline builder. Use only actual file data. Output only JSON array.",
    1500
  );
  const parsed = parseJSON(raw, []);
  return Array.isArray(parsed) ? parsed : [];
}

// ── 3. Memory Story ───────────────────────────────────────────────────────────
export async function generateStory(memories) {
  const summary = memSummary(memories);
  return callNova(
    `Write a warm, emotional 3-paragraph memory narrative based ONLY on the actual files listed below.

STRICT RULES:
- Do NOT invent names of people (no "Emily", "James", etc.)
- Do NOT invent locations not mentioned in the data
- Do NOT invent specific events not implied by the files
- Use "you" and "your" to address the memory owner personally
- Reference only what is actually in the file names, captions, locations and dates
- If info is limited, write warmly about the feeling of capturing memories
- Keep it genuine, warm and personal

Files:
${summary}

Write 3 paragraphs. First paragraph sets the scene using real clues. Second describes the emotion. Third is a warm closing reflection.`,
    "You are a warm memory narrator. Use ONLY facts from the files provided. Never invent names, places or events not in the data."
  );
}

// ── 4. Emotions ───────────────────────────────────────────────────────────────
export async function detectEmotions(memories) {
  const raw = await callNova(
    `Analyze the emotional tone of these memory files based on their names, dates, captions and types.
Reply ONLY valid JSON, no markdown:
{"primary":"joy|love|nostalgia|excitement|calm","scores":{"joy":0-100,"love":0-100,"nostalgia":0-100,"excitement":0-100,"calm":0-100},"summary":"1 honest sentence about the emotional tone based only on actual file data"}

Files:
${memSummary(memories)}`,
    "Emotion analyst. Base emotions only on actual file data. JSON only."
  );
  return parseJSON(raw, { primary: "nostalgia", scores: { joy: 60, love: 55, nostalgia: 75, excitement: 45, calm: 50 }, summary: "A collection of personal moments worth remembering." });
}

// ── 5. Highlights ─────────────────────────────────────────────────────────────
export async function generateHighlights(memories) {
  const raw = await callNova(
    `Select top 3 highlight moments. Reply ONLY valid JSON array:\n[{"rank":1,"title":"short","reason":"why this is a highlight","memoryIndex":0}]\n\nFiles:\n${memSummary(memories)}`,
    "Highlight selector. JSON only."
  );
  const parsed = parseJSON(raw, []);
  return Array.isArray(parsed) ? parsed : [];
}

// ── 6. Gap Reconstruction ─────────────────────────────────────────────────────
export async function reconstructGaps(memories) {
  const summary = memSummary(memories);
  return callNova(
    `Analyze the timeline gaps between these memory files and suggest what might have happened in between.

RULES:
- Base inferences on actual dates, file types and captions provided
- Do NOT invent specific names of people
- Say "you" and "your group" or "the people with you"
- Keep inferences plausible and grounded in the actual data
- Format: ### Inferred Moment 1: [Title] then **Context:** and **Inference:** sections

Files:
${summary}`,
    "Memory gap analyst. Base all inferences on actual file data. Do not invent names."
  );
}

// ── 7. Narration Script ───────────────────────────────────────────────────────
export async function generateNarration(memories) {
  const summary = memSummary(memories);
  return callNova(
    `Write a warm voice narration script (2-3 paragraphs) for a Memory Replay.

STRICT RULES:
- Start with "Welcome back to this special memory..."
- Do NOT invent names, people or places not in the data
- Use "you" and "your" — address the memory owner directly
- Base everything on the actual file details below
- If details are limited, focus on the emotion of preserving memories

Files:
${summary}`,
    "Warm cinematic narrator. Use ONLY facts from files. Never invent names or events."
  );
}

// ── 8. Image Vision ───────────────────────────────────────────────────────────
export async function analyzeImage(imageBase64, mediaType, context) {
  return callNovaVision(
    imageBase64, mediaType,
    `Analyze this memory photo. Describe: what is happening, the mood and emotions, any people or places, and what makes this memory special.${context ? `\nContext: ${context}` : ""}`
  );
}

// ── 9. Chat ───────────────────────────────────────────────────────────────────
export async function chatWithMemories(question, memories, event, history) {
  const ctx = memories
    .map((m, i) => `[Memory ${i + 1}] ${m.type}: ${m.name}, caption:"${m.caption}", location:"${m.location}", date:"${m.date}"`)
    .join("\n");

  const system = `You are Ninaivalai, a warm Memory Assistant. You know all about the user memories below. Be conversational and kind.

Memory context:
${ctx}

Event: ${JSON.stringify(event)}`;

  // Build clean alternating history — Nova requires strict user/assistant alternation
  const cleanHistory = [];
  for (const msg of (history || [])) {
    if (msg.role !== "user" && msg.role !== "assistant") continue;
    if (cleanHistory.length === 0 && msg.role === "assistant") continue; // skip leading assistant msg
    cleanHistory.push({ role: msg.role, content: msg.content });
  }
  cleanHistory.push({ role: "user", content: question });

  return callNovaMessages(cleanHistory, system);
}

// ── 10. Search ────────────────────────────────────────────────────────────────
export async function searchMemories(query, memories) {
  const ctx = memories
    .map((m, i) => `[${i + 1}] ${m.type}: ${m.name}, caption:"${m.caption}", location:"${m.location}", date:"${m.date}"`)
    .join("\n");
  return callNova(
    `Search query: "${query}"\n\nMemories:\n${ctx}\n\nFind and describe matching memories.`,
    "Memory search assistant. Be concise and helpful.",
    600
  );
}

// ── Full Pipeline (all steps in parallel where possible) ─────────────────────
export async function runFullPipeline(memories) {
  // Step 1: Vision analysis of any images using Nova Pro (true multimodal)
  const visionResults = await Promise.all(
    memories.map(async (m) => {
      if (m.type === "photo" && m.imageBase64 && m.mediaType) {
        try {
          const desc = await analyzeImage(m.imageBase64, m.mediaType,
            `Caption: ${m.caption || ""} | Location: ${m.location || ""} | Date: ${m.date || ""}`);
          return { ...m, novaVisionDesc: desc };
        } catch { return m; }
      }
      return m;
    })
  );

  // Enrich memories with Nova Pro descriptions for better context
  const enrichedMemories = visionResults.map((m) => ({
    ...m,
    caption: m.novaVisionDesc
      ? `${m.caption ? m.caption + " | " : ""}Nova Vision: ${m.novaVisionDesc.slice(0, 200)}`
      : m.caption,
  }));

  // Step 2: Run all text analysis in parallel using enriched data
  const [event, timeline, emotions, highlights, gaps] = await Promise.all([
    detectEvent(enrichedMemories),
    buildTimeline(enrichedMemories),
    detectEmotions(enrichedMemories),
    generateHighlights(enrichedMemories),
    reconstructGaps(enrichedMemories),
  ]);

  // Step 3: Story and narration in parallel
  const [story, narration] = await Promise.all([
    generateStory(enrichedMemories),
    generateNarration(enrichedMemories),
  ]);

  return { event, timeline, story, emotions, highlights, gaps, narration };
}