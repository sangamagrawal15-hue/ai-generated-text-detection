
import math
import unittest
from unittest.mock import patch

from api.predict import (
    clean_text,
    vectorize,
    probability,
    verdict,
    predict_text,
)


class TestPredictionEngine(unittest.TestCase):

    def test_clean_text(self):
        result = clean_text("Hello, WORLD! 123")
        self.assertEqual(result, "hello world")

    def test_clean_text_removes_urls(self):
        result = clean_text("Visit https://example.com Today!")
        self.assertEqual(result, "visit today")

    def test_clean_text_empty(self):
        self.assertEqual(clean_text("123 !!!"), "")

    def test_vectorize_normalization(self):
        model = {
            "index": {"hello": 0, "world": 1},
            "idf": [1.0, 2.0],
            "stop": set(),
            "sublinear": False,
        }

        vec = vectorize(model, "hello world")

        norm = math.sqrt(sum(v * v for v in vec.values()))

        self.assertAlmostEqual(norm, 1.0)
        self.assertEqual(set(vec), {0, 1})

    def test_vectorize_unknown_words(self):
        model = {
            "index": {"hello": 0},
            "idf": [1.0],
            "stop": set(),
            "sublinear": False,
        }

        self.assertEqual(vectorize(model, "unknown words"), {})

    def test_probability(self):
        model = {
            "folds": [
                {
                    "intercept": 0.0,
                    "coef": [0.0],
                    "a": -1.0,
                    "b": 0.0,
                }
            ]
        }

        result = probability(model, {0: 1.0})

        self.assertAlmostEqual(result, 0.5)

    def test_probability_bounds(self):
        model = {
            "folds": [
                {
                    "intercept": 0.0,
                    "coef": [2.0],
                    "a": -1.0,
                    "b": 0.0,
                }
            ]
        }

        result = probability(model, {0: 1.0})

        self.assertGreaterEqual(result, 0.0)
        self.assertLessEqual(result, 1.0)

    def test_verdict_thresholds(self):
        self.assertEqual(verdict(0.20), "human")
        self.assertEqual(verdict(0.35), "human")
        self.assertEqual(verdict(0.50), "inconclusive")
        self.assertEqual(verdict(0.65), "ai")
        self.assertEqual(verdict(0.90), "ai")

    def test_predict_text_empty_after_cleaning(self):
        with patch("api.predict._load", return_value={}):
            result = predict_text("123 !!!")

        self.assertEqual(result["error"], "empty")

    def test_predict_text_unknown_words(self):
        model = {
            "index": {},
            "stop": set(),
            "sublinear": False,
            "idf": [],
        }

        with patch("api.predict._load", return_value=model):
            result = predict_text("unknown vocabulary")

        self.assertEqual(result["error"], "unknown_words")

    def test_predict_text_response_structure(self):
        model = {
            "index": {"hello": 0},
            "terms": ["hello"],
            "idf": [1.0],
            "stop": set(),
            "sublinear": False,
            "coef_avg": [2.0],
            "folds": [
                {
                    "intercept": 0.0,
                    "coef": [2.0],
                    "a": -1.0,
                    "b": 0.0,
                }
            ],
        }

        with patch("api.predict._load", return_value=model):
            result = predict_text("hello hello")

        expected = {
            "probability",
            "verdict",
            "words",
            "ai_terms",
            "human_terms",
            "mark_ai",
            "mark_human",
        }

        self.assertEqual(set(result), expected)
        self.assertEqual(result["words"], 2)
        self.assertEqual(result["ai_terms"], ["hello"])
        self.assertEqual(result["mark_ai"], ["hello"])
        self.assertEqual(result["human_terms"], [])
        self.assertEqual(result["mark_human"], [])
        self.assertEqual(result["verdict"], "ai")


if __name__ == "__main__":
    unittest.main()
