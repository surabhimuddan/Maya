"""Loopback-only HTTP runner for offline development."""
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit, parse_qs
from .service import init, request, Problem, PREFIX, require


class Handler(BaseHTTPRequestHandler):
    def handle_api(self):
        status, result = 200, {}
        try:
            url = urlsplit(self.path)
            require(url.path.startswith(PREFIX+'/'),'Unknown path',404)
            size = int(self.headers.get('Content-Length',0))
            require(0<=size<=16384,'Request too large')
            body = json.loads(self.rfile.read(size)) if size else None
            if self.command!='OPTIONS':
                result = request(self.command,url.path[len(PREFIX):],body,
                                 self.headers.get('Authorization',''),
                                 parse_qs(url.query).get('topic_id',[None])[0])
        except Problem as exc:
            result,status = exc.body,exc.status
        except (ValueError,RecursionError):
            result,status = Problem(400,'Invalid JSON').body,400
        payload = json.dumps(result).encode()
        self.send_response(status)
        origin = self.headers.get('Origin')
        if origin in ('http://localhost:5173','http://127.0.0.1:5173'):
            self.send_header('Access-Control-Allow-Origin',origin)
            self.send_header('Access-Control-Allow-Headers','Authorization, Content-Type')
            self.send_header('Access-Control-Allow-Methods','GET, POST, OPTIONS')
        self.send_header('Content-Type','application/json')
        self.send_header('Content-Length',str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    do_OPTIONS = do_GET = do_POST = handle_api


if __name__=='__main__':
    init()
    print('Illusion local demo at http://127.0.0.1:8000/api/v1/health',flush=True)
    ThreadingHTTPServer(('127.0.0.1',8000),Handler).serve_forever()
