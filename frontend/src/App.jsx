import { useState, useRef, useEffect, useCallback } from "react";

// ── palette & helpers ────────────────────────────────────────────────────────
const COLORS = {
  bg: "#0a0a0f",
  surface: "#12121a",
  card: "#1a1a26",
  border: "#2a2a3e",
  accent: "#7c6af7",
  accentGlow: "#7c6af755",
  gold: "#f0c060",
  pink: "#e060a0",
  teal: "#40d0b0",
  text: "#e8e4ff",
  muted: "#7070a0",
};

const EMOTION_MAP = {
  joy: { emoji: "😄", color: "#f0c060", label: "Joy" },
  love: { emoji: "❤️", color: "#e060a0", label: "Love" },
  nostalgia: { emoji: "🌅", color: "#f08060", label: "Nostalgia" },
  excitement: { emoji: "⚡", color: "#40d0b0", label: "Excitement" },
  calm: { emoji: "🌿", color: "#60c090", label: "Calm" },
};

const EVENT_ICONS = {
  Wedding: "💍", Birthday: "🎂", Graduation: "🎓",
  Trip: "✈️", Festival: "🎉", Family: "👨‍👩‍👧", Other: "📸",
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function callClaude(messages, system = "", maxTokens = 1200) {
  const res = await fetch("/ai", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages, system, maxTokens }),
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  return data.response || "";
}

// ── tiny components ──────────────────────────────────────────────────────────
function Spinner({ size = 20, color = COLORS.accent }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" style={{ animation: "spin 1s linear infinite" }}>
      <circle cx="12" cy="12" r="10" stroke={color} strokeWidth="3" fill="none" strokeDasharray="40 20" />
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </svg>
  );
}

function Badge({ children, color = COLORS.accent }) {
  return (
    <span style={{
      background: color + "22", border: `1px solid ${color}55`,
      color, borderRadius: 99, padding: "2px 10px", fontSize: 11, fontWeight: 700,
      letterSpacing: 1, textTransform: "uppercase",
    }}>{children}</span>
  );
}

function GlowButton({ children, onClick, disabled, variant = "primary", style = {} }) {
  const colors = {
    primary: { bg: COLORS.accent, shadow: COLORS.accentGlow },
    gold: { bg: COLORS.gold, shadow: COLORS.gold + "44" },
    ghost: { bg: "transparent", shadow: "none" },
  };
  const c = colors[variant] || colors.primary;
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        background: variant === "ghost" ? "transparent" : c.bg,
        border: variant === "ghost" ? `1px solid ${COLORS.border}` : "none",
        boxShadow: disabled ? "none" : `0 0 20px ${c.shadow}`,
        color: variant === "ghost" ? COLORS.muted : (variant === "gold" ? "#1a1a00" : "#fff"),
        borderRadius: 10, padding: "10px 22px", fontWeight: 700,
        fontSize: 14, cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.5 : 1,
        transition: "all 0.2s",
        display: "inline-flex", alignItems: "center", gap: 8,
        ...style,
      }}
    >{children}</button>
  );
}

// ── main app ─────────────────────────────────────────────────────────────────
export default function App() {
  const [page, setPage] = useState("home");
  const [memories, setMemories] = useState([]);
  const [event, setEvent] = useState(null);
  const [timeline, setTimeline] = useState([]);
  const [story, setStory] = useState("");
  const [emotions, setEmotions] = useState(null);
  const [highlights, setHighlights] = useState([]);
  const [gaps, setGaps] = useState("");
  const [chatHistory, setChatHistory] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [replayText, setReplayText] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingMsg, setLoadingMsg] = useState("");
  const [activeTab, setActiveTab] = useState("timeline");
  const [savedSessions, setSavedSessions] = useState([]);
  const [showSessionPanel, setShowSessionPanel] = useState(false);
  const [toastMsg, setToastMsg] = useState("");

  // ── toast helper ──────────────────────────────────────────────────────────
  const showToast = (msg) => { setToastMsg(msg); setTimeout(() => setToastMsg(""), 3000); };

  // ── load saved sessions on mount ──────────────────────────────────────────
  useEffect(() => {
    try {
      const raw = localStorage.getItem("ninaivalai_sessions");
      if (raw) setSavedSessions(JSON.parse(raw));
    } catch {}
  }, []);

  // ── save current session ──────────────────────────────────────────────────
  const saveSession = useCallback(() => {
    if (!memories.length) { showToast("⚠️ No memories to save!"); return; }
    const session = {
      id: Date.now(),
      savedAt: new Date().toLocaleString(),
      title: event?.title || "Untitled Memory",
      eventType: event?.eventType || "Other",
      memoriesData: memories.map(m => ({
        id: m.id, name: m.name, type: m.type,
        caption: m.caption, location: m.location, date: m.date,
        // Store url as data URL for persistence
        url: m.url, mediaType: m.mediaType || "",
      })),
      event, timeline, story, emotions, highlights, gaps, replayText,
    };
    const updated = [session, ...savedSessions].slice(0, 10); // keep last 10
    setSavedSessions(updated);
    try { localStorage.setItem("ninaivalai_sessions", JSON.stringify(updated)); } catch {}
    showToast("✅ Memories saved!");
  }, [memories, event, timeline, story, emotions, highlights, gaps, replayText, savedSessions]);

  // ── restore a session ─────────────────────────────────────────────────────
  const restoreSession = (session) => {
    setMemories(session.memoriesData || []);
    setEvent(session.event);
    setTimeline(session.timeline || []);
    setStory(session.story || "");
    setEmotions(session.emotions);
    setHighlights(session.highlights || []);
    setGaps(session.gaps || "");
    setReplayText(session.replayText || "");
    setChatHistory([{ role: "assistant", content: `Welcome back! I remember your ${session.event?.eventType || "memory"} — "${session.title}". Ask me anything! 💜` }]);
    setShowSessionPanel(false);
    setPage("event");
    setActiveTab("timeline");
    showToast(`✅ Restored: ${session.title}`);
  };

  // ── delete a session ──────────────────────────────────────────────────────
  const deleteSession = (id) => {
    const updated = savedSessions.filter(s => s.id !== id);
    setSavedSessions(updated);
    try { localStorage.setItem("ninaivalai_sessions", JSON.stringify(updated)); } catch {}
    showToast("🗑️ Session deleted");
  };

  // ── upload ────────────────────────────────────────────────────────────────
  const fileRef = useRef();
  const handleFiles = (files) => {
    const added = [...files].map((f, i) => {
      // Auto-extract date from filename e.g. WIN_20250216_22_10_59
      const dm = f.name.match(/(20\d{2})(\d{2})(\d{2})/);
      const autoDate = dm ? `${dm[1]}-${dm[2]}-${dm[3]}` : "";
      // Auto-generate caption from filename
      const autoCaption = f.name.replace(/\.[^.]+$/, "").replace(/[_-]/g, " ").replace(/20\d{6}.*/, "").trim();
      return {
        id: Date.now() + i,
        file: f,
        name: f.name,
        type: f.type.startsWith("image") ? "photo"
          : f.type.startsWith("video") ? "video"
          : f.type.startsWith("audio") ? "voice"
          : "document",
        url: URL.createObjectURL(f),
        mediaType: f.type,
        caption: autoCaption || "",
        location: "",
        date: autoDate,
      };
    });
    setMemories((p) => [...p, ...added]);
  };

  // ── AI pipeline ───────────────────────────────────────────────────────────
  const runAI = async () => {
    if (!memories.length) return;
    setLoading(true);
    setLoadingMsg("🔍 Preparing memories for Nova...");

    // Convert photos to base64 for Nova Pro Vision (true multimodal)
    const memData = await Promise.all(memories.map(async (m) => {
      const base = { type: m.type, name: m.name, caption: m.caption, location: m.location, date: m.date, mediaType: m.mediaType || "" };
      if (m.type === "photo" && m.file) {
        try {
          const b64 = await new Promise((res, rej) => {
            const r = new FileReader();
            r.onload = () => res(r.result.split(",")[1]);
            r.onerror = rej;
            r.readAsDataURL(m.file);
          });
          return { ...base, imageBase64: b64 };
        } catch { return base; }
      }
      return base;
    }));
    const photoCount = memData.filter(m => m.imageBase64).length;
    if (photoCount > 0) setLoadingMsg(`👁️ Nova Pro analyzing ${photoCount} photo(s)...`);

    try {
      setLoadingMsg("🧠 Amazon Nova is analyzing your memories…");
      const res = await fetch("/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memories: memData }),
      });
      const result = await res.json();
      if (result.error) throw new Error(result.error);

      setEvent(result.event || { eventType: "Other", confidence: 70, title: "Your Memory", summary: "A collection of special moments.", year: "Unknown" });
      setTimeline(Array.isArray(result.timeline) ? result.timeline : []);
      setStory(result.story || "");
      setEmotions(result.emotions || null);
      setHighlights(Array.isArray(result.highlights) ? result.highlights : []);
      setGaps(result.gaps || "");
      setReplayText(result.narration || "");
    } catch (err) {
      alert("Analysis failed: " + err.message);
      setLoading(false);
      setLoadingMsg("");
      return;
    }

    setChatHistory([{ role: "assistant", content: `I've analyzed all your memories! I'm ready to answer questions about your ${event?.eventType || "event"}. Ask me anything! 💜` }]);
    setLoading(false);
    setLoadingMsg("");
    setPage("event");
  };

  // ── chat ──────────────────────────────────────────────────────────────────
  const [chatInput, setChatInput] = useState("");
  const chatEndRef = useRef();
  const sendChat = async () => {
    if (!chatInput.trim() || loading) return;
    const userMsg = chatInput.trim();
    setChatInput("");
    const newHistory = [...chatHistory, { role: "user", content: userMsg }];
    setChatHistory(newHistory);
    setLoading(true);
    try {
      const memData = memories.map((m) => ({ type: m.type, name: m.name, caption: m.caption, location: m.location, date: m.date }));
      const res = await fetch("/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: userMsg, memories: memData, event, chatHistory: chatHistory.slice(-6) }),
      });
      const data = await res.json();
      setChatHistory([...newHistory, { role: "assistant", content: data.response || "Sorry, I could not get a response." }]);
    } catch (err) {
      setChatHistory([...newHistory, { role: "assistant", content: "Error: " + err.message }]);
    }
    setLoading(false);
    setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
  };

  // ── search ────────────────────────────────────────────────────────────────
  const [searchResult, setSearchResult] = useState("");
  const doSearch = async () => {
    if (!searchQuery.trim()) return;
    setLoading(true);
    try {
      const memData = memories.map((m) => ({ type: m.type, name: m.name, caption: m.caption, location: m.location, date: m.date }));
      const res = await fetch("/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: searchQuery, memories: memData }),
      });
      const data = await res.json();
      setSearchResult(data.result || "");
    } catch (err) { setSearchResult("Error: " + err.message); }
    setLoading(false);
  };

  // ── replay ────────────────────────────────────────────────────────────────
  const [replayStep, setReplayStep] = useState(0);
  const [replayRunning, setReplayRunning] = useState(false);
  const [replayCaptions, setReplayCaptions] = useState([]);
  const videoRefs = useRef({});

  const runReplay = async () => {
    setReplayRunning(true);
    setReplayStep(0);
    // Build flat list of all memories for full recap
    const allMems = memories;
    // Generate per-memory captions from narration paragraphs
    const parts = replayText.split("\n\n").filter(Boolean);
    const caps = allMems.map((_, i) => parts[i] || parts[parts.length - 1] || "A cherished moment.");
    setReplayCaptions(caps);
    // Step 0 = intro, then one step per memory, then outro
    for (let i = 0; i <= allMems.length + 1; i++) {
      setReplayStep(i);
      // For video memories, wait longer
      const mem = allMems[i - 1];
      const dur = mem?.type === "video" ? 6000 : 3500;
      await sleep(i === 0 || i === allMems.length + 1 ? 3000 : dur);
    }
    setReplayRunning(false);
  };

  // ── map mock ──────────────────────────────────────────────────────────────
  const mapLocations = memories.filter((m) => m.location).map((m) => ({
    name: m.location, memory: m.name, type: m.type,
  }));

  // ── filtered memories (search) ─────────────────────────────────────────────
  const filteredMems = searchQuery
    ? memories.filter((m) =>
      m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.caption.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.date.includes(searchQuery)
    )
    : memories;

  // ── drag and drop ─────────────────────────────────────────────────────────
  const onDrop = (e) => {
    e.preventDefault();
    handleFiles(e.dataTransfer.files);
  };

  // ─────────────────────────────────────────────────────────────────────────
  //  RENDER
  // ─────────────────────────────────────────────────────────────────────────

  return (
    <div style={{
      minHeight: "100vh", background: COLORS.bg, color: COLORS.text,
      fontFamily: "'DM Sans', 'Segoe UI', sans-serif",
      backgroundImage: "radial-gradient(ellipse at 20% 20%, #1a1240 0%, transparent 60%), radial-gradient(ellipse at 80% 80%, #0d1a2a 0%, transparent 60%)",
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;700&family=Playfair+Display:ital,wght@0,700;1,400&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        ::-webkit-scrollbar { width: 6px; } ::-webkit-scrollbar-track { background: #12121a; } ::-webkit-scrollbar-thumb { background: #2a2a3e; border-radius: 3px; }
        input, textarea { outline: none; }
        .hover-lift:hover { transform: translateY(-2px); transition: transform 0.2s; }
        @keyframes fadeIn { from { opacity:0; transform:translateY(12px); } to { opacity:1; transform:translateY(0); } }
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.5} }
        @keyframes shimmer { 0%{background-position:-200% 0} 100%{background-position:200% 0} }
        @keyframes replaySlide { from{opacity:0;transform:scale(0.95)} to{opacity:1;transform:scale(1)} }
        .fade-in { animation: fadeIn 0.5s ease forwards; }
        .card { background: ${COLORS.card}; border: 1px solid ${COLORS.border}; border-radius: 16px; padding: 20px; transition: border-color 0.2s; }
        .card:hover { border-color: ${COLORS.accent}44; }
      `}</style>

      {/* ── NAV ── */}
      <nav style={{
        display: "flex", alignItems: "center", justifyContent: "space-between",
        padding: "16px 32px", borderBottom: `1px solid ${COLORS.border}`,
        background: COLORS.surface + "cc", backdropFilter: "blur(12px)",
        position: "sticky", top: 0, zIndex: 100,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }} onClick={() => setPage("home")}>
          <div style={{ fontSize: 24 }}>🎞️</div>
          <div>
            <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 18, fontWeight: 700, color: COLORS.text }}>Ninaivalai</div>
            <div style={{ fontSize: 10, color: COLORS.muted, letterSpacing: 2, textTransform: "uppercase" }}>Memory Simulator</div>
          </div>
        </div>
        {event && (
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {[
              ["timeline", "📅 Timeline"],
              ["story", "✍️ Story"],
              ["emotions", "💫 Emotions"],
              ["highlights", "🌟 Highlights"],
              ["gaps", "🔮 Gaps"],
              ["chat", "💬 Chat"],
              ["search", "🔍 Search"],
              ["replay", "▶️ Replay"],
            ].map(([tab, label]) => (
              <button key={tab} onClick={() => { setActiveTab(tab); setPage("event"); }}
                style={{
                  background: activeTab === tab ? COLORS.accent : "transparent",
                  border: `1px solid ${activeTab === tab ? COLORS.accent : COLORS.border}`,
                  color: activeTab === tab ? "#fff" : COLORS.muted,
                  borderRadius: 8, padding: "6px 12px", fontSize: 12,
                  cursor: "pointer", fontWeight: 600,
                }}>
                {label}
              </button>
            ))}
          </div>
        )}
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          {page === "event" && (
            <GlowButton onClick={saveSession} variant="ghost" style={{ fontSize: 13, padding: "8px 16px" }}>
              💾 Save
            </GlowButton>
          )}
          <GlowButton onClick={() => setShowSessionPanel(true)} variant="ghost" style={{ fontSize: 13, padding: "8px 16px" }}>
            📂 My Memories{savedSessions.length > 0 ? ` (${savedSessions.length})` : ""}
          </GlowButton>
          <GlowButton onClick={() => setPage("upload")} variant={page === "upload" ? "gold" : "primary"}>
            + Upload Memories
          </GlowButton>
        </div>
      </nav>

      {/* ── LOADING OVERLAY ── */}
      {loading && loadingMsg && (
        <div style={{
          position: "fixed", inset: 0, background: "#0a0a0fcc", zIndex: 999,
          display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 20,
        }}>
          <div style={{ fontSize: 48 }}>🧠</div>
          <Spinner size={40} />
          <div style={{ fontSize: 18, color: COLORS.accent, fontWeight: 700 }}>{loadingMsg}</div>
          <div style={{ fontSize: 13, color: COLORS.muted }}>AI is analyzing your memories…</div>
        </div>
      )}

      <main style={{ maxWidth: 1100, margin: "0 auto", padding: "32px 24px" }}>

        {/* ══ HOME ══════════════════════════════════════════════════════════ */}
        {page === "home" && (
          <div className="fade-in">
            <div style={{ textAlign: "center", padding: "60px 0 40px" }}>
              <div style={{ fontSize: 72, marginBottom: 20 }}>🎞️</div>
              <h1 style={{
                fontFamily: "'Playfair Display', serif", fontSize: "clamp(36px,6vw,64px)",
                fontWeight: 700, lineHeight: 1.1, marginBottom: 16,
                background: `linear-gradient(135deg, ${COLORS.text}, ${COLORS.accent}, ${COLORS.gold})`,
                WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
              }}>Ninaivalai</h1>
              <p style={{ fontSize: 18, color: COLORS.muted, maxWidth: 520, margin: "0 auto 32px", lineHeight: 1.7 }}>
                Relive your most cherished moments. Upload photos, videos, voice notes &amp; documents — AI rebuilds your memories into an interactive, narrated experience.
              </p>
              <GlowButton onClick={() => setPage("upload")} style={{ fontSize: 16, padding: "14px 36px" }}>
                🚀 Start Replaying Memories
              </GlowButton>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16, marginTop: 40 }}>
              {[
                ["🖼️", "Multimodal Upload", "Photos, videos, voice, docs"],
                ["🎓", "Event Detection", "AI identifies your event type"],
                ["📅", "Smart Timeline", "Chronological memory map"],
                ["✍️", "Story Generator", "Emotional narrative writing"],
                ["💬", "Memory Chat", "Ask about your memories"],
                ["💫", "Emotion Analysis", "Understand how you felt"],
                ["🌟", "Highlights", "Top moments auto-selected"],
                ["🔮", "Gap Reconstruction", "AI fills missing moments"],
                ["▶️", "Voice Replay", "Cinematic memory replay"],
                ["🗺️", "Memory Map", "See where it all happened"],
              ].map(([icon, title, desc]) => (
                <div key={title} className="card hover-lift" style={{ textAlign: "center" }}>
                  <div style={{ fontSize: 32, marginBottom: 8 }}>{icon}</div>
                  <div style={{ fontWeight: 700, marginBottom: 4, fontSize: 14 }}>{title}</div>
                  <div style={{ fontSize: 12, color: COLORS.muted }}>{desc}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ══ UPLOAD ════════════════════════════════════════════════════════ */}
        {page === "upload" && (
          <div className="fade-in">
            <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 32, marginBottom: 8 }}>📁 Upload Your Memories</h2>
            <p style={{ color: COLORS.muted, marginBottom: 24 }}>Add photos, videos, voice notes, and documents. Then let AI rebuild your moment.</p>

            {/* Drop zone */}
            <div
              onDrop={onDrop}
              onDragOver={(e) => e.preventDefault()}
              onClick={() => fileRef.current?.click()}
              style={{
                border: `2px dashed ${COLORS.accent}66`,
                borderRadius: 20, padding: "48px 24px",
                textAlign: "center", cursor: "pointer",
                background: COLORS.accentGlow,
                marginBottom: 24,
                transition: "border-color 0.2s",
              }}>
              <div style={{ fontSize: 48, marginBottom: 12 }}>☁️</div>
              <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>Drop files here or click to browse</div>
              <div style={{ color: COLORS.muted, fontSize: 13 }}>Photos · Videos · Voice Notes · Documents (PDF, TXT)</div>
              <input ref={fileRef} type="file" multiple accept="image/*,video/*,audio/*,.pdf,.txt,.doc,.docx"
                style={{ display: "none" }} onChange={(e) => handleFiles(e.target.files)} />
            </div>

            {/* File cards */}
            {memories.length > 0 && (
              <>
                <div style={{ fontWeight: 700, marginBottom: 12, color: COLORS.accent }}>
                  {memories.length} file{memories.length !== 1 ? "s" : ""} added
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 14, marginBottom: 24 }}>
                  {memories.map((m, i) => (
                    <div key={m.id} className="card" style={{ position: "relative" }}>
                      <button onClick={() => setMemories((p) => p.filter((_, j) => j !== i))}
                        style={{ position: "absolute", top: 10, right: 10, background: "#ff404044", border: "none", color: "#ff6060", borderRadius: 6, cursor: "pointer", padding: "2px 8px", fontSize: 16 }}>×</button>
                      {m.type === "photo" && (
                        <img src={m.url} alt={m.name} style={{ width: "100%", height: 140, objectFit: "cover", borderRadius: 8, marginBottom: 10 }} />
                      )}
                      {m.type === "video" && (
                        <video src={m.url} style={{ width: "100%", height: 140, objectFit: "cover", borderRadius: 8, marginBottom: 10 }} controls />
                      )}
                      {m.type === "voice" && (
                        <div style={{ background: COLORS.surface, borderRadius: 8, padding: 12, marginBottom: 10, display: "flex", alignItems: "center", gap: 10 }}>
                          <span style={{ fontSize: 28 }}>🎙️</span>
                          <audio src={m.url} controls style={{ width: "100%", height: 32 }} />
                        </div>
                      )}
                      {m.type === "document" && (
                        <div style={{ background: COLORS.surface, borderRadius: 8, padding: 16, marginBottom: 10, textAlign: "center" }}>
                          <span style={{ fontSize: 40 }}>📄</span>
                          <div style={{ fontSize: 12, marginTop: 4, color: COLORS.muted }}>Document</div>
                        </div>
                      )}
                      <Badge color={m.type === "photo" ? COLORS.teal : m.type === "video" ? COLORS.pink : m.type === "voice" ? COLORS.gold : COLORS.accent}>
                        {m.type}
                      </Badge>
                      <div style={{ fontSize: 12, color: COLORS.muted, marginTop: 6, marginBottom: 8, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.name}</div>
                      {[
                        ["caption", "Caption / Description", "text"],
                        ["location", "Location (e.g. Mumbai, India)", "text"],
                        ["date", "Date (e.g. 2023-06-10)", "text"],
                      ].map(([field, placeholder]) => (
                        <input key={field} value={m[field]} onChange={(e) => {
                          const val = e.target.value;
                          setMemories((p) => p.map((x, j) => j === i ? { ...x, [field]: val } : x));
                        }} placeholder={placeholder}
                          style={{
                            width: "100%", background: COLORS.surface, border: `1px solid ${COLORS.border}`,
                            borderRadius: 6, padding: "6px 10px", color: COLORS.text, fontSize: 12, marginBottom: 5,
                          }} />
                      ))}
                    </div>
                  ))}
                </div>
                <div style={{ display: "flex", gap: 12 }}>
                  <GlowButton onClick={runAI} disabled={loading || !memories.length} style={{ fontSize: 16, padding: "14px 36px" }}>
                    {loading ? <><Spinner size={18} /> Analyzing…</> : "🧠 Analyze Memories with AI"}
                  </GlowButton>
                  <GlowButton onClick={() => setMemories([])} variant="ghost">Clear All</GlowButton>
                </div>
              </>
            )}
          </div>
        )}

        {/* ══ EVENT PAGE ════════════════════════════════════════════════════ */}
        {page === "event" && event && (
          <div className="fade-in">
            {/* Event header */}
            <div className="card" style={{ marginBottom: 24, background: `linear-gradient(135deg, ${COLORS.card}, ${COLORS.accent}22)`, border: `1px solid ${COLORS.accent}44` }}>
              <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                <div style={{ fontSize: 56 }}>{EVENT_ICONS[event.eventType] || "📸"}</div>
                <div>
                  <Badge color={COLORS.gold}>{event.eventType}</Badge>
                  <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 28, margin: "6px 0 4px" }}>{event.title}</h2>
                  <p style={{ color: COLORS.muted, fontSize: 14 }}>{event.summary}</p>
                  <div style={{ fontSize: 12, color: COLORS.muted, marginTop: 4 }}>
                    {event.year !== "Unknown" ? `📅 ${event.year}` : ""} · AI confidence: {event.confidence}%
                  </div>
                </div>
              </div>
            </div>

            {/* ── TAB: TIMELINE ── */}
            {activeTab === "timeline" && (
              <div>
                <h3 style={{ fontSize: 22, fontWeight: 700, marginBottom: 20 }}>📅 Smart Timeline</h3>
                <div style={{ position: "relative", paddingLeft: 32 }}>
                  <div style={{ position: "absolute", left: 12, top: 0, bottom: 0, width: 2, background: `linear-gradient(to bottom, ${COLORS.accent}, ${COLORS.pink})`, borderRadius: 1 }} />
                  {timeline.map((item, i) => (
                    <div key={i} className="fade-in" style={{ animationDelay: `${i * 0.1}s`, position: "relative", marginBottom: 24 }}>
                      <div style={{ position: "absolute", left: -26, top: 0, width: 14, height: 14, borderRadius: "50%", background: COLORS.accent, border: `2px solid ${COLORS.bg}`, boxShadow: `0 0 10px ${COLORS.accent}` }} />
                      <div className="card" style={{ marginLeft: 8 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
                          <span style={{ fontSize: 20 }}>{item.emoji}</span>
                          <Badge color={COLORS.accent}>{item.time}</Badge>
                          <span style={{ fontWeight: 700, fontSize: 15 }}>{item.title}</span>
                        </div>
                        <p style={{ color: COLORS.muted, fontSize: 13, lineHeight: 1.6 }}>{item.description}</p>
                        {item.memoryIds?.length > 0 && (
                          <div style={{ display: "flex", gap: 6, marginTop: 10, flexWrap: "wrap" }}>
                            {item.memoryIds.map((mid) => {
                              const mem = memories[mid - 1];
                              if (!mem) return null;
                              return mem.type === "photo"
                                ? <img key={mid} src={mem.url} alt="" style={{ width: 60, height: 60, objectFit: "cover", borderRadius: 8, border: `1px solid ${COLORS.border}` }} />
                                : <Badge key={mid} color={COLORS.teal}>{mem.type} {mid}</Badge>;
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                  {timeline.length === 0 && <div style={{ color: COLORS.muted, padding: "20px 0" }}>No timeline generated yet.</div>}
                </div>
              </div>
            )}

            {/* ── TAB: STORY ── */}
            {activeTab === "story" && (
              <div>
                <h3 style={{ fontSize: 22, fontWeight: 700, marginBottom: 20 }}>✍️ Your Memory Story</h3>
                <div className="card" style={{ background: `linear-gradient(135deg, ${COLORS.card}, ${COLORS.accent}11)` }}>
                  <div style={{ fontSize: 32, marginBottom: 16, textAlign: "center" }}>📖</div>
                  {story.split("\n\n").map((para, i) => (
                    <p key={i} style={{ lineHeight: 1.9, fontSize: 15, color: COLORS.text, marginBottom: 16, fontFamily: i === 0 ? "'Playfair Display', serif" : "inherit", fontSize: i === 0 ? 17 : 15 }}>{para}</p>
                  ))}
                </div>
              </div>
            )}

            {/* ── TAB: EMOTIONS ── */}
            {activeTab === "emotions" && emotions && (
              <div>
                <h3 style={{ fontSize: 22, fontWeight: 700, marginBottom: 20 }}>💫 Emotion Analysis</h3>
                <div className="card" style={{ marginBottom: 20 }}>
                  <div style={{ textAlign: "center", marginBottom: 24 }}>
                    <div style={{ fontSize: 56 }}>{EMOTION_MAP[emotions.primary]?.emoji}</div>
                    <h4 style={{ fontSize: 22, fontWeight: 700, color: EMOTION_MAP[emotions.primary]?.color, marginTop: 8 }}>
                      Primary Emotion: {EMOTION_MAP[emotions.primary]?.label}
                    </h4>
                    <p style={{ color: COLORS.muted, marginTop: 8 }}>{emotions.summary}</p>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                    {Object.entries(emotions.scores || {}).map(([em, score]) => (
                      <div key={em}>
                        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                          <span style={{ fontSize: 13, fontWeight: 600 }}>{EMOTION_MAP[em]?.emoji} {EMOTION_MAP[em]?.label || em}</span>
                          <span style={{ fontSize: 13, color: EMOTION_MAP[em]?.color || COLORS.accent }}>{score}%</span>
                        </div>
                        <div style={{ height: 8, background: COLORS.surface, borderRadius: 4, overflow: "hidden" }}>
                          <div style={{ height: "100%", width: `${score}%`, background: `linear-gradient(90deg, ${EMOTION_MAP[em]?.color || COLORS.accent}, ${EMOTION_MAP[em]?.color || COLORS.accent}88)`, borderRadius: 4, transition: "width 1s ease" }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ── TAB: HIGHLIGHTS ── */}
            {activeTab === "highlights" && (
              <div>
                <h3 style={{ fontSize: 22, fontWeight: 700, marginBottom: 20 }}>🌟 Highlights</h3>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 16 }}>
                  {highlights.map((hl, i) => {
                    const mem = memories[hl.memoryIndex];
                    return (
                      <div key={i} className="card" style={{ borderColor: i === 0 ? COLORS.gold + "88" : COLORS.border }}>
                        {i === 0 && <Badge color={COLORS.gold}>🥇 Top Highlight</Badge>}
                        {i === 1 && <Badge color={COLORS.muted}>🥈 2nd</Badge>}
                        {i === 2 && <Badge color="#cd7f32">🥉 3rd</Badge>}
                        <div style={{ fontWeight: 700, margin: "10px 0 6px", fontSize: 16 }}>{hl.title}</div>
                        <p style={{ color: COLORS.muted, fontSize: 13, lineHeight: 1.6 }}>{hl.reason}</p>
                        {mem?.type === "photo" && <img src={mem.url} alt="" style={{ width: "100%", height: 160, objectFit: "cover", borderRadius: 8, marginTop: 10 }} />}
                      </div>
                    );
                  })}
                  {highlights.length === 0 && <div style={{ color: COLORS.muted }}>No highlights generated.</div>}
                </div>
              </div>
            )}

            {/* ── TAB: GAPS ── */}
            {activeTab === "gaps" && (
              <div>
                <h3 style={{ fontSize: 22, fontWeight: 700, marginBottom: 20 }}>🔮 Missing Memory Reconstruction</h3>
                <div className="card" style={{ background: `linear-gradient(135deg, ${COLORS.card}, #1a1040)` }}>
                  <div style={{ fontSize: 32, textAlign: "center", marginBottom: 12 }}>🔮</div>
                  <p style={{ color: COLORS.muted, fontSize: 13, marginBottom: 16, textAlign: "center" }}>AI has inferred what likely happened during gaps in your timeline:</p>
                  {gaps.split("\n").filter(Boolean).map((line, i) => {
                    if (line.startsWith("###")) {
                      return <div key={i} style={{ fontWeight: 700, fontSize: 16, color: COLORS.accent, margin: "20px 0 8px" }}>{line.replace(/^###\s*/, "")}</div>;
                    }
                    const cleaned = line.replace(/\*\*(.*?)\*\*/g, (_, t) => t);
                    const isLabel = line.startsWith("**");
                    return (
                      <div key={i} style={{ padding: "10px 16px", background: COLORS.surface, borderRadius: 8, marginBottom: 6, borderLeft: `3px solid ${isLabel ? COLORS.gold : COLORS.accent}`, fontSize: 14, lineHeight: 1.7, color: isLabel ? COLORS.text : COLORS.muted }}>
                        {isLabel ? <><strong style={{ color: COLORS.gold }}>{cleaned.split(":")[0]}:</strong>{cleaned.split(":").slice(1).join(":")}</> : cleaned}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ── TAB: CHAT ── */}
            {activeTab === "chat" && (
              <div>
                <h3 style={{ fontSize: 22, fontWeight: 700, marginBottom: 20 }}>💬 Memory Chat Assistant</h3>
                <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 16, overflow: "hidden" }}>
                  <div style={{ height: 400, overflowY: "auto", padding: 20, display: "flex", flexDirection: "column", gap: 14 }}>
                    {chatHistory.map((msg, i) => (
                      <div key={i} style={{
                        display: "flex", justifyContent: msg.role === "user" ? "flex-end" : "flex-start",
                      }}>
                        <div style={{
                          maxWidth: "80%", padding: "10px 16px",
                          background: msg.role === "user" ? COLORS.accent : COLORS.card,
                          borderRadius: msg.role === "user" ? "16px 16px 4px 16px" : "16px 16px 16px 4px",
                          fontSize: 14, lineHeight: 1.6,
                          color: msg.role === "user" ? "#fff" : COLORS.text,
                        }}>{msg.content}</div>
                      </div>
                    ))}
                    {loading && (
                      <div style={{ display: "flex", gap: 8, padding: "10px 16px", width: "fit-content", background: COLORS.card, borderRadius: 16 }}>
                        <Spinner size={16} /><span style={{ fontSize: 13, color: COLORS.muted }}>Thinking…</span>
                      </div>
                    )}
                    <div ref={chatEndRef} />
                  </div>
                  <div style={{ padding: "12px 16px", borderTop: `1px solid ${COLORS.border}`, display: "flex", gap: 10 }}>
                    <input
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && sendChat()}
                      placeholder="Ask: Who was with me? What happened next? Show all beach photos…"
                      style={{ flex: 1, background: COLORS.card, border: `1px solid ${COLORS.border}`, borderRadius: 10, padding: "10px 14px", color: COLORS.text, fontSize: 14 }}
                    />
                    <GlowButton onClick={sendChat} disabled={loading || !chatInput.trim()}>Send</GlowButton>
                  </div>
                </div>
                <div style={{ marginTop: 12, display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {["Who was with me?", "What was the best moment?", "Describe the location", "How was the mood?"].map((q) => (
                    <button key={q} onClick={() => { setChatInput(q); }}
                      style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, color: COLORS.muted, borderRadius: 8, padding: "6px 12px", fontSize: 12, cursor: "pointer" }}>{q}</button>
                  ))}
                </div>
              </div>
            )}

            {/* ── TAB: SEARCH ── */}
            {activeTab === "search" && (
              <div>
                <h3 style={{ fontSize: 22, fontWeight: 700, marginBottom: 4 }}>🔍 Memory Search</h3>
                <p style={{ color: COLORS.muted, fontSize: 13, marginBottom: 20 }}>
                  Search across all your uploaded memories by keyword, date, location or topic. Nova AI will find relevant matches.
                </p>

                {/* Search bar */}
                <div style={{ display: "flex", gap: 12, marginBottom: 16 }}>
                  <input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && doSearch()}
                    placeholder="e.g. beach, birthday, 2024, Chennai, happy moment..."
                    style={{ flex: 1, background: COLORS.card, border: `1px solid ${COLORS.border}`, borderRadius: 10, padding: "12px 16px", color: COLORS.text, fontSize: 14 }}
                  />
                  <GlowButton onClick={doSearch} disabled={loading}>
                    {loading ? <Spinner size={16} /> : "🔍 Search"}
                  </GlowButton>
                </div>

                {/* Quick search chips */}
                {!searchResult && (
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 20 }}>
                    {["Show all photos", "Find videos", "What happened first?", "Most emotional moment", "Best highlight"].map(q => (
                      <button key={q} onClick={() => { setSearchQuery(q); setTimeout(doSearch, 50); }}
                        style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 20, padding: "6px 14px", color: COLORS.muted, fontSize: 12, cursor: "pointer" }}>
                        {q}
                      </button>
                    ))}
                  </div>
                )}

                {/* AI Search Result — formatted, no raw markdown */}
                {searchResult && (
                  <div className="card" style={{ marginBottom: 24, background: `linear-gradient(135deg, ${COLORS.card}, #0d1a2a)`, borderColor: COLORS.accent + "44" }}>
                    <div style={{ fontWeight: 700, color: COLORS.accent, marginBottom: 12, fontSize: 13 }}>🤖 Nova AI Answer</div>
                    {searchResult.split("\n").filter(Boolean).map((line, i) => {
                      const hasBold = line.indexOf("**") !== -1;
                      const cleaned = line.split("**").map((part, j) => j % 2 === 1
                        ? <strong key={j} style={{ color: COLORS.text }}>{part}</strong>
                        : part.replace(/^[-•] ?/, "")
                      );
                      return (
                        <div key={i} style={{ fontSize: 14, lineHeight: 1.8, color: COLORS.muted, marginBottom: 4 }}>
                          {hasBold ? "→ " : ""}{cleaned}
                        </div>
                      );
                    })}
                    <button onClick={() => setSearchResult("")}
                      style={{ marginTop: 12, background: "none", border: `1px solid ${COLORS.border}`, borderRadius: 8, color: COLORS.muted, fontSize: 12, padding: "4px 12px", cursor: "pointer" }}>
                      ✕ Clear
                    </button>
                  </div>
                )}

                {/* Memory grid — filtered by search OR show all */}
                <div style={{ marginBottom: 12 }}>
                  <span style={{ fontSize: 13, color: COLORS.muted }}>
                    {searchQuery && !searchResult ? `Filtering: "${searchQuery}" — ` : "All memories — "}
                    <strong style={{ color: COLORS.text }}>{filteredMems.length}</strong> result{filteredMems.length !== 1 ? "s" : ""}
                  </span>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 12 }}>
                  {filteredMems.length === 0 ? (
                    <div style={{ gridColumn: "1/-1", textAlign: "center", color: COLORS.muted, padding: 40 }}>
                      <div style={{ fontSize: 40, marginBottom: 8 }}>🔎</div>
                      No memories match "{searchQuery}"
                    </div>
                  ) : filteredMems.map((m) => (
                    <div key={m.id} className="card hover-lift" style={{ padding: 12, cursor: "default" }}>
                      {m.type === "photo" && <img src={m.url} alt="" style={{ width: "100%", height: 130, objectFit: "cover", borderRadius: 8, marginBottom: 8 }} />}
                      {m.type === "video" && (
                        <div style={{ width: "100%", height: 130, background: COLORS.surface, borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 36, marginBottom: 8 }}>🎬</div>
                      )}
                      {m.type === "voice" && (
                        <div style={{ width: "100%", height: 80, background: COLORS.surface, borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 36, marginBottom: 8 }}>🎙️</div>
                      )}
                      <Badge color={m.type === "photo" ? COLORS.teal : m.type === "video" ? COLORS.pink : COLORS.accent}>{m.type}</Badge>
                      <div style={{ fontSize: 11, marginTop: 6, color: COLORS.muted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.name}</div>
                      {m.caption && <div style={{ fontSize: 12, marginTop: 4, color: COLORS.text }}>{m.caption}</div>}
                      {m.location && <div style={{ fontSize: 11, marginTop: 4, color: COLORS.accent }}>📍 {m.location}</div>}
                      {m.date && <div style={{ fontSize: 11, color: COLORS.muted, marginTop: 2 }}>🗓 {m.date}</div>}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ── TAB: MAP ── */}
            {activeTab === "map" && (
              <div>
                <h3 style={{ fontSize: 22, fontWeight: 700, marginBottom: 20 }}>🗺️ Memory Map</h3>
                {mapLocations.length === 0 ? (
                  <div className="card" style={{ textAlign: "center", padding: 40, color: COLORS.muted }}>
                    <div style={{ fontSize: 48, marginBottom: 12 }}>🗺️</div>
                    <div>No location data found. Add locations to your memories during upload.</div>
                  </div>
                ) : (
                  <div>
                    <div className="card" style={{ marginBottom: 16, background: `linear-gradient(135deg, ${COLORS.card}, #0d1a2a)` }}>
                      <div style={{ fontWeight: 700, marginBottom: 16, color: COLORS.accent }}>📍 Memory Locations ({mapLocations.length})</div>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                        {mapLocations.map((loc, i) => (
                          <div key={i} className="card" style={{ padding: "10px 16px", display: "flex", alignItems: "center", gap: 10 }}>
                            <div style={{ width: 10, height: 10, borderRadius: "50%", background: COLORS.accent, boxShadow: `0 0 8px ${COLORS.accent}` }} />
                            <div>
                              <div style={{ fontWeight: 600, fontSize: 14 }}>{loc.name}</div>
                              <div style={{ fontSize: 11, color: COLORS.muted }}>{loc.memory} · {loc.type}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                    {/* Visual map representation */}
                    <div className="card" style={{
                      height: 300, display: "flex", alignItems: "center", justifyContent: "center",
                      background: `linear-gradient(135deg, #0a1628, #0d2040)`,
                      position: "relative", overflow: "hidden",
                    }}>
                      <div style={{ position: "absolute", inset: 0, opacity: 0.1, backgroundImage: "radial-gradient(circle, #7c6af7 1px, transparent 1px)", backgroundSize: "30px 30px" }} />
                      {mapLocations.map((loc, i) => (
                        <div key={i} style={{
                          position: "absolute",
                          left: `${15 + (i * 18) % 70}%`,
                          top: `${20 + (i * 23) % 60}%`,
                          transform: "translate(-50%, -50%)",
                        }}>
                          <div style={{ width: 12, height: 12, borderRadius: "50% 50% 50% 0", background: COLORS.accent, transform: "rotate(-45deg)", boxShadow: `0 0 12px ${COLORS.accent}` }} />
                          <div style={{ background: COLORS.card, border: `1px solid ${COLORS.accent}44`, borderRadius: 6, padding: "3px 8px", fontSize: 11, color: COLORS.text, marginTop: 4, whiteSpace: "nowrap" }}>{loc.name}</div>
                        </div>
                      ))}
                      <div style={{ zIndex: 1, color: COLORS.muted, fontSize: 13 }}>🗺️ Memory locations plotted</div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ── TAB: REPLAY ── */}
            {activeTab === "replay" && (
              <div>
                <h3 style={{ fontSize: 22, fontWeight: 700, marginBottom: 20 }}>🎬 Full Memory Recap · {memories.length} {memories.length === 1 ? "Memory" : "Memories"}</h3>

                {/* INTRO / START SCREEN */}
                {!replayRunning && replayStep === 0 && (
                  <div className="card" style={{ background: "linear-gradient(135deg, #0d0d1f, #1a1040)", border: `1px solid ${COLORS.accent}44`, textAlign: "center", padding: 48, marginBottom: 24 }}>
                    <div style={{ fontSize: 64, marginBottom: 16 }}>{EVENT_ICONS[event?.eventType] || "🎞️"}</div>
                    <h4 style={{ fontFamily: "'Playfair Display', serif", fontSize: 28, marginBottom: 8 }}>{event?.title}</h4>
                    <p style={{ color: COLORS.muted, marginBottom: 12, lineHeight: 1.6 }}>
                      Full cinematic recap of all {memories.length} memories — photos and videos played in sequence with narration.
                    </p>
                    <div style={{ display: "flex", justifyContent: "center", gap: 10, flexWrap: "wrap", marginBottom: 28 }}>
                      {memories.map((m, i) => (
                        <div key={i} style={{ textAlign: "center" }}>
                          {m.type === "photo"
                            ? <img src={m.url} alt="" style={{ width: 60, height: 60, borderRadius: 8, objectFit: "cover", border: `2px solid ${COLORS.accent}44` }} />
                            : <div style={{ width: 60, height: 60, borderRadius: 8, background: COLORS.surface, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24, border: `2px solid ${COLORS.pink}44` }}>🎬</div>
                          }
                          <div style={{ fontSize: 9, color: COLORS.muted, marginTop: 3 }}>{m.type}</div>
                        </div>
                      ))}
                    </div>
                    <GlowButton onClick={runReplay} variant="gold" style={{ fontSize: 18, padding: "16px 48px" }}>
                      ▶ Play Full Recap
                    </GlowButton>
                  </div>
                )}

                {/* REPLAY PLAYER */}
                {replayRunning && (
                  <div className="card" style={{ background: "linear-gradient(135deg, #0d0d1f, #1a1040)", border: `1px solid ${COLORS.accent}44`, padding: 0, overflow: "hidden", marginBottom: 24 }}>

                    {/* Step 0: Intro slide */}
                    {replayStep === 0 && (
                      <div style={{ padding: 48, textAlign: "center", animation: "replaySlide 0.6s ease" }}>
                        <div style={{ fontSize: 56, marginBottom: 16 }}>🎞️</div>
                        <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 22, lineHeight: 1.8, color: COLORS.text, maxWidth: 600, margin: "0 auto" }}>
                          {replayText.split("\n\n")[0] || "Welcome back to your cherished memory…"}
                        </div>
                      </div>
                    )}

                    {/* Memory slides: step 1 to memories.length */}
                    {replayStep >= 1 && replayStep <= memories.length && (() => {
                      const mem = memories[replayStep - 1];
                      const cap = replayCaptions[replayStep - 1] || "";
                      const tl = timeline[replayStep - 1];
                      return (
                        <div key={replayStep} style={{ animation: "replaySlide 0.6s ease" }}>
                          {/* Media */}
                          {mem.type === "photo" && (
                            <div style={{ position: "relative" }}>
                              <img src={mem.url} alt="" style={{ width: "100%", maxHeight: 420, objectFit: "cover", display: "block" }} />
                              <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to top, rgba(0,0,0,0.85) 0%, transparent 50%)" }} />
                            </div>
                          )}
                          {mem.type === "video" && (
                            <div style={{ position: "relative", background: "#000" }}>
                              <video
                                ref={el => videoRefs.current[mem.id] = el}
                                src={mem.url} autoPlay muted controls
                                style={{ width: "100%", maxHeight: 420, display: "block" }}
                              />
                            </div>
                          )}
                          {(mem.type === "voice" || mem.type === "document") && (
                            <div style={{ padding: 48, textAlign: "center", background: COLORS.surface }}>
                              <div style={{ fontSize: 64 }}>{mem.type === "voice" ? "🎙️" : "📄"}</div>
                              <div style={{ fontSize: 16, color: COLORS.muted, marginTop: 12 }}>{mem.name}</div>
                            </div>
                          )}

                          {/* Caption overlay */}
                          <div style={{ padding: "20px 28px", background: "rgba(0,0,0,0.6)" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8, flexWrap: "wrap" }}>
                              <Badge color={COLORS.gold}>{replayStep}/{memories.length}</Badge>
                              {tl && <Badge color={COLORS.accent}>{tl.emoji} {tl.time}</Badge>}
                              <Badge color={mem.type === "video" ? COLORS.pink : COLORS.teal}>{mem.type.toUpperCase()}</Badge>
                            </div>
                            <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 18, fontWeight: 700, marginBottom: 6, color: COLORS.text }}>
                              {tl?.title || mem.caption || mem.name.replace(/\.[^.]+$/, "").replace(/[_-]/g, " ")}
                            </div>
                            <div style={{ fontSize: 13, color: COLORS.muted, lineHeight: 1.6 }}>
                              {tl?.description || mem.caption || cap.slice(0, 120)}
                            </div>
                            {mem.location && <div style={{ fontSize: 12, color: COLORS.accent, marginTop: 6 }}>📍 {mem.location}</div>}
                            {mem.date && <div style={{ fontSize: 11, color: COLORS.muted, marginTop: 2 }}>🗓 {mem.date}</div>}
                          </div>
                        </div>
                      );
                    })()}

                    {/* Outro slide */}
                    {replayStep > memories.length && (
                      <div style={{ padding: 48, textAlign: "center", animation: "replaySlide 0.6s ease" }}>
                        <div style={{ fontSize: 56, marginBottom: 16 }}>🌟</div>
                        <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 20, color: COLORS.gold, lineHeight: 1.8, maxWidth: 500, margin: "0 auto 24px" }}>
                          {replayText.split("\n\n").slice(-1)[0] || "These memories will live in your heart forever."}
                        </div>
                        <GlowButton onClick={() => { setReplayStep(0); setReplayRunning(false); }} variant="gold">
                          🔄 Watch Again
                        </GlowButton>
                      </div>
                    )}

                    {/* Progress bar */}
                    <div style={{ padding: "12px 20px", borderTop: `1px solid ${COLORS.border}`, display: "flex", alignItems: "center", gap: 12 }}>
                      <div style={{ flex: 1, height: 4, background: COLORS.surface, borderRadius: 2, overflow: "hidden" }}>
                        <div style={{ height: "100%", width: `${(replayStep / (memories.length + 1)) * 100}%`, background: `linear-gradient(90deg, ${COLORS.accent}, ${COLORS.gold})`, borderRadius: 2, transition: "width 0.5s ease" }} />
                      </div>
                      <span style={{ fontSize: 12, color: COLORS.muted, whiteSpace: "nowrap" }}>
                        {replayStep === 0 ? "Intro" : replayStep > memories.length ? "Fin" : `${replayStep} / ${memories.length}`}
                      </span>
                    </div>

                    {/* Thumbnail strip */}
                    <div style={{ display: "flex", gap: 6, padding: "10px 16px", overflowX: "auto", background: COLORS.surface, borderTop: `1px solid ${COLORS.border}` }}>
                      {memories.map((m, i) => (
                        <div key={i} onClick={() => setReplayStep(i + 1)} style={{ cursor: "pointer", flexShrink: 0 }}>
                          {m.type === "photo"
                            ? <img src={m.url} alt="" style={{ width: 50, height: 36, objectFit: "cover", borderRadius: 4, border: `2px solid ${replayStep === i + 1 ? COLORS.gold : "transparent"}`, opacity: replayStep === i + 1 ? 1 : 0.5 }} />
                            : <div style={{ width: 50, height: 36, borderRadius: 4, background: COLORS.card, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, border: `2px solid ${replayStep === i + 1 ? COLORS.gold : "transparent"}`, opacity: replayStep === i + 1 ? 1 : 0.5 }}>🎬</div>
                          }
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* ENDED - show restart */}
                {!replayRunning && replayStep > 0 && (
                  <div style={{ textAlign: "center", marginBottom: 24 }}>
                    <GlowButton onClick={() => { setReplayStep(0); setReplayRunning(false); }} variant="ghost">↩ Back to Start</GlowButton>
                    <GlowButton onClick={runReplay} variant="gold" style={{ marginLeft: 12 }}>▶ Play Again</GlowButton>
                  </div>
                )}

                {/* Narration script */}
                <div className="card">
                  <div style={{ fontWeight: 700, marginBottom: 12, color: COLORS.accent }}>🎙️ AI Narration Script</div>
                  <div style={{ lineHeight: 1.8, fontSize: 14, color: COLORS.muted, fontStyle: "italic" }}>{replayText}</div>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
      {/* ── TOAST ── */}
      {toastMsg && (
        <div style={{
          position: "fixed", bottom: 28, left: "50%", transform: "translateX(-50%)",
          background: COLORS.card, border: `1px solid ${COLORS.accent}`, borderRadius: 12,
          padding: "12px 24px", fontSize: 14, color: COLORS.text,
          boxShadow: `0 8px 32px ${COLORS.accent}44`, zIndex: 9999,
          animation: "fadeIn 0.3s ease",
        }}>{toastMsg}</div>
      )}

      {/* ── SESSION PANEL ── */}
      {showSessionPanel && (
        <div style={{
          position: "fixed", inset: 0, background: "rgba(0,0,0,0.8)", zIndex: 9000,
          display: "flex", alignItems: "center", justifyContent: "center", padding: 20,
        }} onClick={() => setShowSessionPanel(false)}>
          <div style={{
            background: COLORS.bg, border: `1px solid ${COLORS.border}`, borderRadius: 20,
            padding: 28, width: "100%", maxWidth: 560, maxHeight: "80vh", overflowY: "auto",
          }} onClick={e => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
              <h3 style={{ fontSize: 20, fontWeight: 700 }}>📂 Saved Memories</h3>
              <button onClick={() => setShowSessionPanel(false)} style={{ background: "none", border: "none", color: COLORS.muted, fontSize: 22, cursor: "pointer" }}>✕</button>
            </div>

            {savedSessions.length === 0 ? (
              <div style={{ textAlign: "center", color: COLORS.muted, padding: 40 }}>
                <div style={{ fontSize: 48, marginBottom: 12 }}>📭</div>
                <p>No saved memories yet.</p>
                <p style={{ fontSize: 12, marginTop: 8 }}>After analyzing memories, click 💾 Save in the navbar.</p>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {savedSessions.map(s => (
                  <div key={s.id} style={{ background: COLORS.card, border: `1px solid ${COLORS.border}`, borderRadius: 12, padding: 16, display: "flex", alignItems: "center", gap: 14 }}>
                    <div style={{ fontSize: 32 }}>{EVENT_ICONS[s.eventType] || "🎞️"}</div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 2 }}>{s.title}</div>
                      <div style={{ fontSize: 12, color: COLORS.muted }}>{s.memoriesData?.length || 0} memories · Saved {s.savedAt}</div>
                      <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
                        {(s.memoriesData || []).slice(0, 5).map((m, i) => (
                          m.type === "photo"
                            ? <img key={i} src={m.url} alt="" style={{ width: 36, height: 36, borderRadius: 6, objectFit: "cover", border: `1px solid ${COLORS.border}` }} onError={e => e.target.style.display="none"} />
                            : <div key={i} style={{ width: 36, height: 36, borderRadius: 6, background: COLORS.surface, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16 }}>{m.type === "video" ? "🎬" : "🎙️"}</div>
                        ))}
                        {s.memoriesData?.length > 5 && <div style={{ width: 36, height: 36, borderRadius: 6, background: COLORS.surface, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, color: COLORS.muted }}>+{s.memoriesData.length - 5}</div>}
                      </div>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                      <GlowButton onClick={() => restoreSession(s)} style={{ fontSize: 12, padding: "6px 14px" }}>▶ Open</GlowButton>
                      <button onClick={() => deleteSession(s.id)} style={{ background: "none", border: `1px solid ${COLORS.border}`, borderRadius: 8, color: COLORS.muted, fontSize: 12, padding: "6px 14px", cursor: "pointer" }}>🗑️</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}