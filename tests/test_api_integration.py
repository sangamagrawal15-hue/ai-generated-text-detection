
import http.client
import json
import threading
import unittest
from http.server import ThreadingHTTPServer
from unittest.mock import patch

from dev_server import Dev


class TestAPIIntegration(unittest.TestCase):

    @classmethod
    def setUpClass(cls):
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), Dev)
        cls.port = cls.server.server_address[1]

        cls.thread = threading.Thread(
            target=cls.server.serve_forever,
            daemon=True,
        )
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join(timeout=5)

   
    def request(self, method, path, payload=None, headers=None):
        connection = http.client.HTTPConnection(
            "127.0.0.1", self.port, timeout=5
        )

        try:
            body = (
                json.dumps(payload).encode("utf-8")
                if payload is not None
                else b""
            )

            request_headers = {
                "Content-Type": "application/json",
                **(headers or {}),
            }

            connection.request(
                method,
                path,
                body=body,
                headers=request_headers,
            )

            response = connection.getresponse()
            data = response.read()

            content_type = response.getheader("Content-Type", "")

            if "application/json" in content_type:
                result = json.loads(data)
            else:
                result = data.decode("utf-8", errors="replace")

            return (
                response.status,
                dict(response.getheaders()),
                result,
            )
        finally:
            connection.close()


    def test_valid_prediction(self):
        expected = {
            "probability": 0.8,
            "verdict": "ai",
            "words": 3,
            "ai_terms": [],
            "human_terms": [],
            "mark_ai": [],
            "mark_human": [],
        }

        with patch("dev_server.predict.predict_text",
                   return_value=expected):
            status, headers, result = self.request(
                "POST",
                "/api/predict",
                {"text": "This is text"},
            )

        self.assertEqual(status, 200)
        self.assertEqual(result, expected)
        self.assertEqual(
            headers["Content-Type"], "application/json"
        )
        self.assertEqual(headers["Cache-Control"], "no-store")

    def test_empty_text(self):
        status, _, result = self.request(
            "POST", "/api/predict", {"text": "   "}
        )

        self.assertEqual(status, 400)
        self.assertEqual(result["error"], "empty")

    def test_missing_text(self):
        status, _, result = self.request(
            "POST", "/api/predict", {"other": "hello"}
        )

        self.assertEqual(status, 400)
        self.assertEqual(result["error"], "invalid_text")

    def test_invalid_text_type(self):
        status, _, result = self.request(
            "POST", "/api/predict", {"text": 123}
        )

        self.assertEqual(status, 400)
        self.assertEqual(result["error"], "invalid_text")

    def test_text_too_long(self):
        status, _, result = self.request(
            "POST", "/api/predict", {"text": "a" * 20001}
        )

        self.assertEqual(status, 413)
        self.assertEqual(result["error"], "text_too_long")

    def test_unknown_endpoint(self):
        status, _, _ = self.request(
            "POST", "/api/unknown", {"text": "hello"}
        )

        self.assertEqual(status, 404)

    def test_prediction_failure(self):
        with patch(
            "dev_server.predict.predict_text",
            side_effect=RuntimeError("Internal failure"),
        ):
            status, _, result = self.request(
                "POST",
                "/api/predict",
                {"text": "hello world"},
            )

        self.assertEqual(status, 500)
        self.assertEqual(result["error"], "server")
        self.assertNotIn("Internal failure", result["message"])

    def test_model_rejects_unknown_words(self):
        with patch(
            "dev_server.predict.predict_text",
            return_value={
                "error": "unknown_words",
                "message": "Unknown vocabulary.",
            },
        ):
            status, _, result = self.request(
                "POST",
                "/api/predict",
                {"text": "unrecognized vocabulary"},
            )

        self.assertEqual(status, 400)
        self.assertEqual(result["error"], "unknown_words")


if __name__ == "__main__":
    unittest.main()
