from flask import Blueprint, jsonify, request

experiment10 = Blueprint("experiment10", __name__)


def register_history_routes(app, predictions, predictions_lock):
    @experiment10.route("/api/predictions")
    def get_predictions():
        kind = request.args.get("type")
        try:
            limit = int(request.args.get("limit", 50))
        except ValueError:
            limit = 50
        with predictions_lock:
            rows = [dict(row) for row in predictions]
        if kind in {"text", "image"}:
            rows = [row for row in rows if row["type"] == kind]
        return jsonify(rows[:limit])

    @experiment10.route("/api/predictions/<prediction_id>", methods=["PATCH"])
    def update_prediction(prediction_id):
        data = request.get_json(silent=True) or {}
        label = data.get("label")
        if not label:
            return jsonify({"error": "valid id and label are required"}), 400
        with predictions_lock:
            for row in predictions:
                if row["id"] == prediction_id:
                    row["label"] = label
                    row["corrected"] = True
                    return jsonify(row)
        return jsonify({"error": "prediction not found"}), 404

    @experiment10.route("/api/predictions/<prediction_id>", methods=["DELETE"])
    def delete_prediction(prediction_id):
        with predictions_lock:
            for index, row in enumerate(predictions):
                if row["id"] == prediction_id:
                    predictions.pop(index)
                    return jsonify({"deleted": True})
        return jsonify({"error": "prediction not found"}), 404

    app.register_blueprint(experiment10)
