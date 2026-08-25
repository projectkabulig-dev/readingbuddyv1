# Reading Buddy 3.0

An adaptive AI-powered oral reading fluency tutor for Filipino learners, built for SDO Romblon's 13 island districts.

## Features

### 🤖 AI Content Generator (NEW)
- Select level, grade, topic, language, and quantity
- AI generates age-appropriate, culturally relevant reading materials
- Preview, review, select/deselect items before saving
- Supports English, Filipino, and Mother Tongue
- AI-generated items are tagged with 🤖 in the materials list

### 📤 Upload Reading Materials
- **Single Item** — type or paste one reading text with skill/topic tags
- **Bulk Upload** — paste multiple items (one per line)
- **Comprehension Upload** — include questions in JSON format
- All uploaded/generated materials merge with built-in banks instantly

### 📖 5 Reading Levels
Word → Phrase → Sentence → Paragraph → Comprehension

### 🎙️ Voice Interaction
- Speech recognition (listen to learner read aloud)
- Text-to-speech (model the correct reading)
- Live interim transcript display

### 🧠 Adaptive Mastery
- 80% threshold per level for advancement
- Automatic recommendation engine
- Mastery bars on every level card

### 💬 AI Tutor Feedback
- Groq-powered encouraging feedback
- Phonics-aware hints for word reading
- Emotion-tagged responses (celebrate, encourage, hint)

### 📊 Teacher Dashboard
- All learners' mastery at a glance
- Per-level accuracy and recommendations
- Total attempt counts

## Quick Start

```bash
cd ReadingBuddy
cp .env.example .env        # paste your Groq API key
npm install
npm start
```

Open: http://localhost:3000

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| PORT | Server port | 3000 |
| AI_URL | AI API endpoint | Groq API |
| AI_KEY | Your Groq API key | (required for AI features) |
| AI_MODEL | Model name | llama-3.1-8b-instant |

## Recommended Browser

Google Chrome (for Web Speech Recognition support).

## File Structure

```
ReadingBuddy/
├── server.js              # Express API (sessions, attempts, AI, generate, uploads)
├── package.json
├── .env.example
├── public/
│   └── index.html         # Complete frontend SPA
├── reading/               # Built-in content banks (95 items)
│   ├── word_bank.json     # 40 words with phonics patterns
│   ├── phrase_bank.json   # 20 phrases
│   ├── sentence_bank.json # 20 sentences
│   ├── paragraph_bank.json # 10 paragraphs
│   ├── comprehension_bank.json # 5 passages with questions
│   └── word_taxonomy.json
└── data/                  # Auto-created learner data
    └── reading-buddy-data.json
```

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | /api/health | Server health + bank counts |
| POST | /api/session | Create learner session |
| GET | /api/items/:level | Get items for a reading level |
| POST | /api/attempt | Log a reading attempt |
| POST | /api/comprehension | Log a comprehension answer |
| POST | /api/ai | Get AI tutor feedback |
| POST | /api/generate | **AI content generator** |
| POST | /api/upload-material | Upload custom items |
| GET | /api/uploads | List uploaded items |
| DELETE | /api/uploads/:id | Delete uploaded item |
| GET | /api/learners | Teacher dashboard data |
| GET | /api/progress/:lid | Learner progress details |
