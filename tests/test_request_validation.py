
import io
import unittest

from api.request_validation import RequestError, parse_request


def parse(body):
    raw = body.encode("utf-8")
    headers = {"Content-Length": str(len(raw))}
    return parse_request(headers, io.BytesIO(raw))


class TestRequestValidation(unittest.TestCase):

    def test_valid_text(self):
        self.assertEqual(
            parse('{"text":"Hello world"}'),
            "Hello world"
        )

    def test_missing_text(self):
        with self.assertRaises(RequestError) as ctx:
            parse("{}")
        self.assertEqual(ctx.exception.error, "invalid_text")

    def test_numeric_text(self):
        with self.assertRaises(RequestError) as ctx:
            parse('{"text":123}')
        self.assertEqual(ctx.exception.status, 400)
        self.assertEqual(ctx.exception.error, "invalid_text")

    def test_empty_text(self):
        with self.assertRaises(RequestError) as ctx:
            parse('{"text":"   "}')
        self.assertEqual(ctx.exception.error, "empty")

    def test_invalid_json(self):
        with self.assertRaises(RequestError) as ctx:
            parse("{broken")
        self.assertEqual(ctx.exception.error, "invalid_json")

    def test_json_array(self):
        with self.assertRaises(RequestError) as ctx:
            parse('["hello"]')
        self.assertEqual(ctx.exception.error, "invalid_body")

    def test_text_too_long(self):
        with self.assertRaises(RequestError) as ctx:
            parse('{"text":"' + "a" * 20001 + '"}')
        self.assertEqual(ctx.exception.status, 413)

    def test_negative_content_length(self):
        with self.assertRaises(RequestError) as ctx:
            parse_request(
                {"Content-Length": "-1"},
                io.BytesIO(b"")
            )
        self.assertEqual(ctx.exception.error, "invalid_length")

    def test_oversized_request_body(self):
        with self.assertRaises(RequestError) as ctx:
            parse_request(
                {"Content-Length": "200001"},
                io.BytesIO(b"")
            )
        self.assertEqual(ctx.exception.status, 413)


if __name__ == "__main__":
    unittest.main()
