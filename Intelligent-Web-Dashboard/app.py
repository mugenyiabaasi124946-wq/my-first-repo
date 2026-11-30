from datetime import datetime, timedelta, timezone
from threading import Lock
from uuid import uuid4

from flask import Flask, jsonify, render_template

from experiments.experiment_05_sentiment import register_sentiment_route
from experiments.experiment_07_stats import register_stats_route
from experiments.experiment_08_image import register_image_route
from experiments.experiment_10_history import register_history_routes


app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 5 * 1024 * 1024

predictions = []
predictions_lock = Lock()


def seed_predictions():
    now = datetime.now(timezone.utc)
    seed = [
        ("text", "positive", "The new dashboard is incredibly useful", "typed", 0.94),
        ("text", "neutral", "The system update is scheduled for tomorrow", "typed", 0.71),
        ("text", "negative", "This service was disappointing", "speech", 0.88),
        ("text", "positive", "I really enjoyed using the application", "typed", 0.91),
        ("image", "Vegetation (green)", "image-upload.webp", "upload", 0.82),
        ("text", "neutral", "Please review the report and share feedback", "typed", 0.68),
        ("text", "positive", "The response was fast and clear", "speech", 0.86),
        ("image", "Sky or water (blue)", "landscape.png", "upload", 0.79),
        ("text", "negative", "The page was slow and difficult to use", "typed", 0.73),
        ("text", "positive", "Excellent experience overall", "typed", 0.95),
        ("image", "Night / dark", "night-photo.jpg", "upload", 0.76),
        ("text", "neutral", "The meeting begins at three o'clock", "typed", 0.64),
    ]
    for index, (kind, label, content, source, confidence) in enumerate(seed):
        predictions.append({
            "id": str(uuid4()),
            "type": kind,
            "label": label,
            "content": content,
            "source": source,
            "confidence": confidence,
            "created_at": (now - timedelta(days=index % 7)).isoformat(),
            "corrected": False,
        })


seed_predictions()


# Experiment 6: Flask health and frontend integration boundary.
@app.route("/")
def dashboard():
    return render_template("dashboard.html")


@app.route("/api/health")
def health():
    return jsonify({
        "status": "ok",
        "api": "connected",
        "database": "connected",
    })


register_sentiment_route(app, predictions, predictions_lock)
register_stats_route(app, predictions, predictions_lock)
register_image_route(app, predictions, predictions_lock)
register_history_routes(app, predictions, predictions_lock)


@app.errorhandler(404)
def endpoint_not_found(error):
    return jsonify({"error": "endpoint not found"}), 404


@app.errorhandler(413)
def file_too_large(error):
    return jsonify({"error": "file is not a valid image"}), 400


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5001, debug=True)
