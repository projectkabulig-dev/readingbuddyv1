require("dotenv").config();
const express = require("express"),
  path = require("path"),
  fs = require("fs"),
  crypto = require("crypto");

const app = express(),
  PORT = process.env.PORT || 3000;

app.use(express.json({ limit: "4mb" }));
app.use(express.static(path.join(__dirname, "public")));

/* ── data directory ── */
const DATA = path.join(__dirname, "data");
if (!fs.existsSync(DATA)) fs.mkdirSync(DATA, { recursive: true });

/* ── JSON database ── */
const DB = path.join(DATA, "reading-buddy-data.json");
let db = { learners: [], sessions: [], attempts: [], comprehension: [], uploads: [] };
if (fs.existsSync(DB)) {
  try { db = JSON.parse(fs.readFileSync(DB, "utf8")); } catch { }
}
if (!db.uploads) db.uploads = [];
const save = () => {
  const tmp = DB + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB);
};
const uid = () => crypto.randomUUID();
const now = () => new Date().toISOString();

/* ── reading levels ── */
const levels = ["word", "phrase", "sentence", "paragraph", "comprehension"];

/* ── content banks (built-in + user uploads merged) ── */
const builtinBanks = {};
for (const n of ["word_bank", "phrase_bank", "sentence_bank", "paragraph_bank", "comprehension_bank"]) {
  const fp = path.join(__dirname, "reading", n + ".json");
  builtinBanks[n] = fs.existsSync(fp) ? JSON.parse(fs.readFileSync(fp, "utf8")) : [];
}

function getBanks() {
  const merged = {};
  for (const lv of levels) {
    const key = lv + "_bank";
    const builtin = builtinBanks[key] || [];
    const custom = (db.uploads || []).filter(u => u.level === lv && u.active !== false);
    const customItems = custom.map(u => ({
      id: u.id,
      text: u.text,
      words: u.words || (u.text ? u.text.split(/\s+/).length : 0),
      skill: u.skill || "uploaded",
      phonics: u.phonics || "",
      topic: u.topic || "uploaded",
      questions: u.questions || [],
      source: "upload",
      uploadedBy: u.uploadedBy || ""
    }));
    merged[key] = [...builtin, ...customItems];
  }
  return merged;
}

/* ── mastery calculation ── */
function mastery(lid) {
  const out = {};
  for (const lv of levels) {
    const a = db.attempts.filter(x => x.learner_id === lid && x.level === lv).slice(-10);
    out[lv] = a.length ? a.reduce((s, x) => s + Number(x.accuracy || 0), 0) / a.length : 0.5;
  }
  const c = db.comprehension.filter(x => x.learner_id === lid).slice(-20);
  if (c.length) out.comprehension = (out.comprehension + c.filter(x => x.correct).length / c.length) / 2;
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, Math.round(v * 100) / 100]));
}
function rec(m) { return levels.find(x => (m[x] || 0) < 0.8) || "comprehension"; }

/* ── API routes ── */
app.get("/api/health", (req, res) => {
  const banks = getBanks();
  res.json({
    ok: true, levels,
    banks: Object.fromEntries(levels.map(l => [l, (banks[l + "_bank"] || []).length]))
  });
});

app.get("/api/word-taxonomy", (req, res) => {
  const f = path.join(__dirname, "reading", "word_taxonomy.json");
  res.json(fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : {});
});

app.get("/api/items/:level", (req, res) => {
  const lv = req.params.level;
  if (!levels.includes(lv)) return res.status(404).json({ error: "Unknown level", level: lv });
  const banks = getBanks();
  const b = banks[lv + "_bank"] || [];
  res.json({ level: lv, count: b.length, items: b });
});

app.post("/api/session", (req, res) => {
  const name = String(req.body.name || "Learner").slice(0, 100);
  const grade = Math.max(1, Math.min(12, Number(req.body.grade) || 3));
  const learner = { id: uid(), name, grade, language: req.body.language || "en", created_at: now() };
  const session = { id: uid(), learner_id: learner.id, started_at: now() };
  db.learners.push(learner); db.sessions.push(session); save();
  res.json({ id: session.id, learner });
});

app.get("/api/progress/:lid", (req, res) => {
  const learner = db.learners.find(x => x.id === req.params.lid);
  if (!learner) return res.status(404).json({ error: "Learner not found" });
  const attempts = db.attempts.filter(x => x.learner_id === learner.id);
  const m = mastery(learner.id);
  res.json({
    learner, mastery: m, recommendation: rec(m),
    stats: levels.map(level => {
      const a = attempts.filter(x => x.level === level); if (!a.length) return null;
      return {
        level, n: a.length,
        accuracy: Math.round(a.reduce((s, x) => s + (x.accuracy || 0), 0) / a.length * 100) / 100,
        fluency: Math.round(a.reduce((s, x) => s + (x.fluency || 0), 0) / a.length * 100) / 100,
        wcpm: Math.round(a.reduce((s, x) => s + (x.wcpm || 0), 0) / a.length)
      };
    }).filter(Boolean)
  });
});

app.post("/api/attempt", (req, res) => {
  const s = db.sessions.find(x => x.id === req.body.sessionId);
  if (!s) return res.status(404).json({ error: "Session not found" });
  const lv = req.body.level;
  if (!levels.includes(lv)) return res.status(400).json({ error: "Invalid level" });
  db.attempts.push({
    id: uid(), session_id: s.id, learner_id: s.learner_id,
    level: lv, item_id: req.body.itemId, target: String(req.body.target || ""),
    spoken: String(req.body.spoken || ""), correct: !!req.body.correct,
    accuracy: Math.max(0, Math.min(1, Number(req.body.accuracy) || 0)),
    fluency: Math.max(0, Math.min(1, Number(req.body.fluency) || 0)),
    wcpm: Math.max(0, Number(req.body.wcpm) || 0),
    details: req.body.details || {}, created_at: now()
  });
  save(); const m = mastery(s.learner_id);
  res.json({ saved: true, mastery: m, recommendation: rec(m) });
});

app.post("/api/comprehension", (req, res) => {
  const s = db.sessions.find(x => x.id === req.body.sessionId);
  if (!s) return res.status(404).json({ error: "Session not found" });
  db.comprehension.push({
    id: uid(), session_id: s.id, learner_id: s.learner_id,
    item_id: req.body.itemId, type: req.body.type || "literal",
    correct: !!req.body.correct, answer: String(req.body.answer || ""),
    created_at: now()
  });
  save(); const m = mastery(s.learner_id);
  res.json({ saved: true, mastery: m, recommendation: rec(m) });
});

/* ── Upload reading materials ── */
app.post("/api/upload-material", (req, res) => {
  const { level, items } = req.body;
  if (!level || !levels.includes(level)) return res.status(400).json({ error: "Invalid level" });
  if (!Array.isArray(items) || !items.length) return res.status(400).json({ error: "Items required" });
  const added = [];
  for (const item of items.slice(0, 50)) {
    const text = String(item.text || "").trim();
    if (!text) continue;
    const entry = {
      id: "up_" + uid(), level, text,
      words: text.split(/\s+/).length,
      skill: String(item.skill || "uploaded").slice(0, 50),
      phonics: String(item.phonics || "").slice(0, 50),
      topic: String(item.topic || "uploaded").slice(0, 100),
      questions: Array.isArray(item.questions) ? item.questions.slice(0, 10).map(q => ({
        q: String(q.q || "").slice(0, 300),
        a: String(q.a || "").slice(0, 300),
        type: String(q.type || "literal").slice(0, 30)
      })) : [],
      uploadedBy: String(req.body.uploadedBy || "teacher").slice(0, 100),
      active: true,
      created_at: now()
    };
    db.uploads.push(entry);
    added.push(entry);
  }
  save();
  res.json({ saved: true, count: added.length, items: added });
});

app.get("/api/uploads", (req, res) => {
  res.json({ uploads: db.uploads || [] });
});

app.delete("/api/uploads/:id", (req, res) => {
  const idx = (db.uploads || []).findIndex(u => u.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "Not found" });
  db.uploads.splice(idx, 1);
  save();
  res.json({ deleted: true });
});

/* ── AI content generator ── */
app.post("/api/generate", async (req, res) => {
  const level = String(req.body.level || "word");
  if (!levels.includes(level)) return res.status(400).json({ error: "Invalid level" });
  const grade = Math.max(1, Math.min(12, Number(req.body.grade) || 3));
  const topic = String(req.body.topic || "everyday life").slice(0, 100);
  const count = Math.max(1, Math.min(20, Number(req.body.count) || 5));
  const language = String(req.body.language || "English").slice(0, 30);

  if (!process.env.AI_KEY) return res.status(400).json({ error: "AI_KEY not set. Configure your .env file." });

  const prompts = {
    word: `Generate ${count} reading words appropriate for Grade ${grade} Filipino learners. Topic: "${topic}". For each word provide: text, phonics pattern (CVC, CVCe, vowel team, r-controlled, blend, digraph, or multisyllable), and skill (e.g. short a, long i, th digraph). Return JSON array of objects with keys: text, phonics, skill.`,
    phrase: `Generate ${count} reading phrases (2-5 words each) appropriate for Grade ${grade} Filipino learners. Topic: "${topic}". Each phrase should be a natural noun phrase, verb phrase, or prepositional phrase. Return JSON array of objects with keys: text, skill (noun phrase, verb phrase, prepositional phrase, or adjective phrase).`,
    sentence: `Generate ${count} reading sentences appropriate for Grade ${grade} Filipino learners. Topic: "${topic}". Sentences should be 5-12 words, use simple to compound structures. Include Philippine cultural context where natural. Return JSON array of objects with keys: text, skill (simple sentence, compound sentence, complex sentence, etc).`,
    paragraph: `Generate ${count} short reading paragraphs (3-6 sentences each) appropriate for Grade ${grade} Filipino learners. Topic: "${topic}". Mix narrative and informational. Include Philippine cultural context (barangay, local customs, island life, Filipino values). Return JSON array of objects with keys: text, skill (narrative or informational), topic.`,
    comprehension: `Generate ${count} reading comprehension passages for Grade ${grade} Filipino learners. Topic: "${topic}". Each passage should be 3-6 sentences with Philippine context. Include 3-4 comprehension questions per passage with types: literal, inferential, evaluative. Return JSON array of objects with keys: text, skill, topic, questions (array of {q, a, type}).`
  };

  try {
    const r = await fetch(process.env.AI_URL || "https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + process.env.AI_KEY },
      body: JSON.stringify({
        model: process.env.AI_MODEL || "llama-3.1-8b-instant",
        temperature: 0.7,
        max_tokens: 4000,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: `You are a reading curriculum content generator for Filipino elementary learners. Generate age-appropriate, culturally relevant reading materials. The language of the reading material should be ${language}. Always return valid JSON with a top-level key "items" containing the array. Do not include any explanation outside the JSON.`
          },
          { role: "user", content: prompts[level] }
        ]
      })
    });
    if (!r.ok) {
      const err = await r.text();
      throw Error("AI " + r.status + ": " + err.slice(0, 200));
    }
    const d = await r.json();
    let content;
    try {
      content = JSON.parse(d.choices[0].message.content);
    } catch {
      return res.status(500).json({ error: "AI returned invalid JSON", raw: d.choices[0].message.content?.slice(0, 500) });
    }
    const items = content.items || content;
    if (!Array.isArray(items)) return res.status(500).json({ error: "AI did not return an array", content });
    res.json({ generated: true, level, count: items.length, items });
  } catch (e) {
    console.log("Generate error:", e.message);
    res.status(500).json({ error: e.message });
  }
});

/* ── AI tutor ── */
app.post("/api/ai", async (req, res) => {
  const correct = !!req.body.correct;
  const target = String(req.body.target || "the word");
  const level = String(req.body.level || "word");
  const fallback = correct
    ? { reply: "Great job! Let's try the next one.", speech: "Great job! Let's try the next one.", emotion: "celebrate" }
    : {
      reply: level === "word" ? `Let's read "${target}" again. Say it slowly.` : "Good try. Let's read it again carefully.",
      speech: level === "word" ? `Let's read ${target} again. Say it slowly.` : "Good try. Let's read it again carefully.",
      emotion: "encourage"
    };
  if (!process.env.AI_KEY) return res.json(fallback);
  try {
    const payload = {
      level, target, spoken: String(req.body.spoken || ""),
      correct, accuracy: Number(req.body.accuracy || 0),
      phonics: String(req.body.phonics || ""), skill: String(req.body.skill || "")
    };
    const r = await fetch(process.env.AI_URL || "https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + process.env.AI_KEY },
      body: JSON.stringify({
        model: process.env.AI_MODEL || "llama-3.1-8b-instant",
        temperature: 0.2,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: "You are Reading Buddy, a concise encouraging reading tutor for Filipino learners. For word reading, use the supplied phonics pattern and skill when giving feedback. Do not invent a phonics error that is not supported by the transcript. Return JSON with keys: reply, speech, emotion (one of: celebrate, encourage, hint, neutral)." },
          { role: "user", content: JSON.stringify(payload) }
        ]
      })
    });
    if (!r.ok) throw Error("AI " + r.status);
    const d = await r.json();
    res.json(JSON.parse(d.choices[0].message.content));
  } catch (e) { console.log("AI fallback:", e.message); res.json(fallback); }
});

/* ── learner list for teacher view ── */
app.get("/api/learners", (req, res) => {
  const out = db.learners.map(l => {
    const m = mastery(l.id);
    const attempts = db.attempts.filter(a => a.learner_id === l.id);
    return { ...l, mastery: m, recommendation: rec(m), totalAttempts: attempts.length };
  });
  res.json({ learners: out });
});

const HOST = process.env.HOST || "0.0.0.0";
app.listen(PORT, HOST, () => console.log(`\n  📖 Reading Buddy running at http://${HOST}:${PORT}\n`));
