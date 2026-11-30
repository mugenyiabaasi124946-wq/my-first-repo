from flask import Blueprint, jsonify, request
from uuid import uuid4
from datetime import datetime, timezone

experiment5 = Blueprint("experiment5", __name__)

try:
    from vaderSentiment.vaderSentiment import SentimentIntensityAnalyzer
    sentiment_analyzer = SentimentIntensityAnalyzer()
except ImportError:
    sentiment_analyzer = None


def analyze_sentiment(text):
    if sentiment_analyzer:
        scores = sentiment_analyzer.polarity_scores(text)
        compound = round(float(scores["compound"]), 3)
        if compound >= 0.05:
            label = "positive"
            confidence = abs(compound)
        elif compound <= -0.05:
            label = "negative"
            confidence = abs(compound)
        else:
            label = "neutral"
            confidence = float(scores["neu"])
    else:
        positive_words = {"good", "great", "excellent", "happy", "love", "best", "fast", "clear"}
        negative_words = {"bad", "slow", "poor", "hate", "worst", "disappointing", "difficult"}
        words = set(text.lower().replace(",", "").replace(".", "").split())
        positive = len(words & positive_words)
        negative = len(words & negative_words)
        compound = round((positive - negative) / max(positive + negative, 1), 3)
        label = "positive" if compound > 0.05 else "negative" if compound < -0.05 else "neutral"
        confidence = abs(compound) if label != "neutral" else 0.85
        scores = {"pos": positive / max(len(words), 1), "neu": confidence, "neg": negative / max(len(words), 1)}
    return label, compound, confidence, scores


def register_sentiment_route(app, predictions, predictions_lock):
    @experiment5.route("/api/sentiment", methods=["POST"])
    def sentiment():
        data = request.get_json(silent=True) or {}
        text = str(data.get("text", "")).strip()
        if not text:
            return jsonify({"error": "text is required"}), 400
        if len(text) > 1000:
            return jsonify({"error": "text must be 1000 characters or fewer"}), 400

        label, compound, confidence, scores = analyze_sentiment(text)
        prediction = {
            "id": str(uuid4()),
            "type": "text",
            "label": label,
            "content": text,
            "source": data.get("source", "typed"),
            "compound": compound,
            "confidence": round(max(0.0, min(1.0, confidence)), 3),
            "positive": round(float(scores["pos"]), 3),
            "neutral": round(float(scores["neu"]), 3),
            "negative": round(float(scores["neg"]), 3),
            "created_at": datetime.now(timezone.utc).isoformat(),
            "corrected": False,
        }
        with predictions_lock:
            predictions.insert(0, prediction)
        return jsonify(prediction), 201

    app.register_blueprint(experiment5)
