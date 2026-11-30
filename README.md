# Umut Aydınlıoğlu — AI-Powered CV Website

A responsive personal CV / portfolio site built with **Flask**, featuring **Umut's AI Assistant**, a chatbot powered by the **Google Gemini API** that answers visitors' questions using only the information in `data/cv_data.json`.

## Project structure
```
app.py                 Flask app: home page, /health, POST /api/chat
data/cv_data.json      ← ALL CV content lives here (site + chatbot)
templates/index.html   Page template (rendered from cv_data.json)
static/css/style.css   Styles (responsive, violet accent)
static/js/script.js    Navigation, animations, chatbot UI
static/files/          Put your CV PDF here (enables "Download CV")
static/images/         Put your photo here (optional)
requirements.txt       Python dependencies
Procfile               Production start command (gunicorn)
.env.example           Template for local environment variables
```

## Editing your CV
Edit `data/cv_data.json` only — no code changes needed.
- Any text containing `[PLACEHOLDER]` shows on the site with a yellow dashed highlight and is **never sent to the AI**, so the chatbot can't present it as fact.
- **Download CV button:** copy your PDF to `static/files/cv.pdf` and set `"cv_file": "files/cv.pdf"`.
- **Photo:** copy it to `static/images/profile.jpg` and set `"photo": "images/profile.jpg"`.
- Empty `github` / `demo` / `email` / `linkedin` values are hidden automatically (no broken links).

## Run locally
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env        # then paste your key into .env
python app.py               # → http://localhost:5000
```
Get a free API key at https://aistudio.google.com/apikey.

## API
| Method | Path        | Description |
|--------|-------------|-------------|
| GET    | `/`         | Portfolio page |
| GET    | `/health`   | `{"status":"ok","ai_configured":true}` |
| POST   | `/api/chat` | Body `{"message": "...", "history": [...]}` → `{"reply": "..."}` |

Status codes: `400` empty/too long (>500 chars), `415` not JSON, `429` rate limited (15/min per IP), `502` Gemini error, `503` key not configured.

## Deploy to Render

### 1. Push to GitHub
```bash
git init
git add .
git commit -m "AI-powered CV website"
git branch -M main
git remote add origin https://github.com/<your-username>/<repo-name>.git
git push -u origin main
```
`.env` is in `.gitignore`, so your key is never uploaded. Check that `git status` does not list `.env`.

### 2. Create the Web Service
1. Go to https://dashboard.render.com → **New +** → **Web Service** → connect your GitHub repo.
2. Settings:
   - **Language/Runtime:** Python 3
   - **Build Command:** `pip install -r requirements.txt`
   - **Start Command:** `gunicorn app:app --bind 0.0.0.0:$PORT --workers 2 --timeout 60`
   - **Instance type:** Free
3. **Environment → Add Environment Variable:**
   - `GEMINI_API_KEY` = your key
   - (optional) `GEMINI_MODEL` = `gemini-flash-latest`
4. Click **Create Web Service** and wait for "Live".

Render provides `PORT` automatically; the start command binds to it.

### 3. Test the public URL
1. Open `https://<your-app>.onrender.com/health` → should show `"ai_configured": true`.
2. Open the home page and check all nav links and buttons.
3. Open the chatbot and ask: "What is Umut studying?" and something not in the CV (e.g. "What is his salary expectation?"). The second answer should say it is not in Umut's profile.
4. Check it on a phone.

The free tier sleeps after ~15 min of inactivity; the first visit afterwards can take up to a minute.

## Troubleshooting
- **"AI assistant is not configured"** → `GEMINI_API_KEY` is missing (check `.env` locally or Render's Environment tab, then redeploy).
- **"temporarily unavailable"** → check the server logs (Render → Logs). Usual causes: invalid key, quota exceeded, or a retired model name (set `GEMINI_MODEL` to a current model).
