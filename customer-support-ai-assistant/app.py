"""Run the support API locally with deterministic demo responses or AWS inference."""
import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent / "src"))
from support import aws_inference, handle, response

ROUTES = {"/query": None, "/dev/query": "simple", "/provisioned/query": "advanced"}
DEMO = {
    "simple": "Use your provider's account recovery page to reset a password. If you use "
              "company single sign-on, follow your organization's password recovery process.",
    "advanced": "Start with the customer impact and the time the issue began. Check recent changes, "
                "then compare latency and errors with a known healthy period.",
    "custom": "Map the affected components and isolate the failing request path. Compare traces "
              "between healthy and failing requests, test one hypothesis at a time, and validate recovery.",
}


def demo_inference(tier, query):
    if tier == "simple" and "password" not in query.lower():
        return "local-demo-simple", "Which service are you using, and what issue are you seeing?"
    return f"local-demo-{tier}", DEMO[tier]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--aws", action="store_true", help="Use AWS credentials and configured models")
    args = parser.parse_args()
    inference = aws_inference if args.aws else demo_inference

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, format, *args):
            # The default access log includes the client IP and raw request path.
            pass

        def do_POST(self):
            if self.path not in ROUTES:
                result = response(404, {"error": "Unknown route."})
            else:
                try:
                    length = int(self.headers.get("Content-Length", "0"))
                except ValueError:
                    length = 0
                if not 0 < length <= 32768:
                    result = response(400, {"error": "Provide a JSON request of up to 32 KiB."})
                else:
                    event = {"body": self.rfile.read(length)}
                    result = handle(event, force_tier=ROUTES[self.path], inference=inference)
            body = result["body"].encode()
            self.send_response(result["statusCode"])
            self.send_header("Content-Type", result["headers"]["Content-Type"])
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

    with ThreadingHTTPServer(("127.0.0.1", args.port), Handler) as server:
        print(f"Support API listening on http://127.0.0.1:{server.server_port}", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
