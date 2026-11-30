# Intelligent Web Dashboard

**Administrator:** Mugenyi Abaasi

**Enrollment number:** 92400193006

A Flask dashboard for the Intelligent Web Designing experiments 5–12. It includes a dashboard, text sentiment analysis, image classification, speech input, and prediction history.

## Run locally

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python app.py
```

Open `http://127.0.0.1:5001`. Install Docker Desktop and run `docker compose up --build` to start the containerized app on port 5000.

## Experiments

- Experiment 5: Flask sentiment API with VADER
- Experiment 6: Browser-to-Flask integration
- Experiment 7: Statistics and dashboard charts
- Experiment 8: Image upload and scene classification
- Experiment 9: Browser speech recognition
- Experiment 10: Prediction history and CRUD
- Experiment 11: Docker and Docker Compose
- Experiment 12: Deployment notes for Render, Vercel, and MongoDB Atlas

The current app keeps predictions in process memory and loads sample records on startup; MongoDB persistence and cloud deployment need environment-specific configuration.
