
import json

MAX_CHARS = 20_000
MAX_BODY_BYTES = 200_000


class RequestError(ValueError):
    def __init__(self, status, error, message):
        super().__init__(message)
        self.status = status
        self.error = error
        self.message = message

    def as_dict(self):
        return {"error": self.error, "message": self.message}


def parse_request(headers, stream):
    try:
        length = int(headers.get("Content-Length", ""))
    except (TypeError, ValueError):
        raise RequestError(
            400, "invalid_length", "Invalid Content-Length header."
        )

    if length < 0:
        raise RequestError(
            400, "invalid_length", "Invalid Content-Length header."
        )

    if length > MAX_BODY_BYTES:
        raise RequestError(
            413, "too_large", "Request body is too large."
        )

    try:
        data = json.loads(stream.read(length))
    except (ValueError, UnicodeDecodeError):
        raise RequestError(
            400, "invalid_json", "Send a valid JSON request body."
        )

    if not isinstance(data, dict):
        raise RequestError(
            400, "invalid_body", "Request body must be a JSON object."
        )

    value = data.get("text")

    if not isinstance(value, str):
        raise RequestError(
            400, "invalid_text", "Text must be a string."
        )

    if not value.strip():
        raise RequestError(
            400, "empty", "Paste some English text to analyze."
        )

    if len(value) > MAX_CHARS:
        raise RequestError(
            413, "text_too_long",
            f"Text must not exceed {MAX_CHARS:,} characters."
        )

    return value
