"""Local test server (no Vercel needed):  python dev_server.py  ->  http://localhost:3000"""
import json, os, sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from api.request_validation import RequestError, parse_request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "api"))
import predict  # noqa: E402


class Dev(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=os.path.join(HERE, "public"), **k)


    def do_POST(self):
        if self.path != "/api/predict":
            self.send_error(404)
            return

        try:
            text = parse_request(self.headers, self.rfile)
            result = predict.predict_text(text)
            status = 400 if "error" in result else 200
        except RequestError as exc:
            result = exc.as_dict()
            status = exc.status
        except Exception:
            result = {
                "error": "server",
                "message": "Something went wrong. Please try again.",
            }
            status = 500

        body = json.dumps(result).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)



if __name__ == "__main__":
    print("Open http://localhost:3000")
    ThreadingHTTPServer(("", 3000), Dev).serve_forever()
