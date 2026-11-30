import unittest
from app import app


class DashboardTests(unittest.TestCase):
    def setUp(self):
        app.config["TESTING"] = True
        self.client = app.test_client()

    def test_dashboard_renders(self):
        response = self.client.get("/")
        self.assertEqual(response.status_code, 200)
        self.assertIn(b"IWD Practicals", response.data)
        self.assertIn(b"Mugenyi Abaasi", response.data)

    def test_health_api(self):
        response = self.client.get("/api/health")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json["status"], "ok")
        self.assertEqual(response.json["database"], "in-memory")

    def test_dashboard_assets_are_served(self):
        response = self.client.get("/static/css/dashboard.css")
        self.assertEqual(response.status_code, 200)
        self.assertIn(b"--background", response.data)
        response.close()

    def test_sentiment_api(self):
        response = self.client.post("/api/sentiment", json={"text": "This is excellent"})
        self.assertEqual(response.status_code, 201)
        self.assertIn(response.json["label"], {"positive", "neutral", "negative"})

    def test_stats_api(self):
        response = self.client.get("/api/stats")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.json["trend"]), 7)
        self.assertEqual(len(response.json["recent"]), 6)


if __name__ == "__main__":
    unittest.main()
