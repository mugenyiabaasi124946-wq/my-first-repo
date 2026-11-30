from io import BytesIO
from datetime import datetime, timezone
from uuid import uuid4
from flask import Blueprint, jsonify, request

experiment8 = Blueprint("experiment8", __name__)

try:
    from PIL import Image, ImageStat
except ImportError:
    Image = None
    ImageStat = None


def classify_image(image):
    image = image.convert("RGB")
    image.thumbnail((128, 128))
    mean = tuple(round(value, 1) for value in ImageStat.Stat(image).mean)
    hsv = image.convert("HSV")
    saturation = round(sum(hsv.getdata(band=1)) / (image.width * image.height) / 255, 3)
    brightness = round(sum(mean) / 3, 1)
    red, green, blue = mean
    if brightness < 62:
        label, confidence = "Night / dark", min(0.95, round((62 - brightness) / 62 + 0.58, 2))
    elif brightness > 205:
        label, confidence = "Bright / overexposed", min(0.95, round((brightness - 205) / 50 + 0.70, 2))
    elif max(red, green, blue) - min(red, green, blue) < 18:
        label, confidence = "Black and white", 0.78
    elif blue > green and blue > red:
        label, confidence = "Sky or water (blue)", round(min(0.95, 0.65 + (blue - max(red, green)) / 255), 2)
    elif green > red and green > blue:
        label, confidence = "Vegetation (green)", round(min(0.95, 0.65 + (green - max(red, blue)) / 255), 2)
    else:
        label, confidence = "Warm tones", 0.72
    return label, confidence, mean, brightness, saturation


def register_image_route(app, predictions, predictions_lock):
    @experiment8.route("/api/classify", methods=["POST"])
    def classify():
        if "image" not in request.files:
            return jsonify({"error": "file is not a valid image"}), 400
        uploaded = request.files["image"]
        if not uploaded.filename or uploaded.mimetype not in {"image/jpeg", "image/png", "image/webp"} or Image is None:
            return jsonify({"error": "file is not a valid image"}), 400
        try:
            file_bytes = uploaded.read()
            opened = Image.open(BytesIO(file_bytes))
            opened.verify()
            opened = Image.open(BytesIO(file_bytes))
            label, confidence, mean, brightness, saturation = classify_image(opened)
        except Exception:
            return jsonify({"error": "file is not a valid image"}), 400
        prediction = {
            "id": str(uuid4()), "type": "image", "label": label,
            "content": uploaded.filename, "source": "upload", "confidence": confidence,
            "mean_rgb": mean, "brightness": brightness, "saturation": saturation,
            "dimensions": f"{opened.width} x {opened.height}",
            "format": (opened.format or "").upper(),
            "created_at": datetime.now(timezone.utc).isoformat(), "corrected": False,
        }
        with predictions_lock:
            predictions.insert(0, prediction)
        return jsonify(prediction), 201

    app.register_blueprint(experiment8)
