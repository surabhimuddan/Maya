"""Verify Supabase access tokens before using the user ID for authorization."""
import json
import os
from secrets import compare_digest
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import Request, build_opener, HTTPRedirectHandler
from uuid import UUID


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def fetch_user(url, key, token):
    req = Request(url + '/auth/v1/user', headers={
        'apikey': key, 'Authorization': 'Bearer ' + token,
        'Accept': 'application/json',
    })
    with build_opener(NoRedirect()).open(req, timeout=6) as response:
        return json.load(response)


def resolve_owner(header):
    from .service import Problem, require

    mode = os.getenv('ILLUSION_AUTH_MODE', 'demo').strip().lower()
    if mode == 'demo':
        secret = os.getenv('ILLUSION_TOKEN')
        if secret:
            require(compare_digest(header.encode(), ('Bearer '+secret).encode()), 'Invalid token', 401)
        return 'local'
    if mode != 'supabase':
        raise Problem(503, 'Authentication is not configured')
    parts = header.split()
    require(len(parts) == 2 and parts[0].lower() == 'bearer'
            and 0 < len(parts[1]) <= 16384, 'Sign in to continue', 401)
    url = os.getenv('SUPABASE_URL', '').strip().rstrip('/')
    key = os.getenv('SUPABASE_PUBLISHABLE_KEY', '').strip()
    try:
        parsed = urlsplit(url)
        valid_url = parsed.scheme == 'https' and bool(parsed.hostname) and not (
            parsed.username or parsed.password or parsed.path or parsed.query or parsed.fragment)
    except ValueError:
        valid_url = False
    if not valid_url or not key:
        raise Problem(503, 'Authentication is not configured')
    try:
        user = fetch_user(url, key, parts[1])
    except HTTPError as exc:
        if exc.code in (400, 401, 403):
            raise Problem(401, 'Session expired or invalid') from None
        raise Problem(503, 'Sign-in service temporarily unavailable') from None
    except (URLError, OSError, ValueError):
        raise Problem(503, 'Sign-in service temporarily unavailable') from None
    try:
        if user.get('role') != 'authenticated' or user.get('is_anonymous', False):
            raise ValueError('Unsupported identity')
        return str(UUID(user['id']))
    except (TypeError, ValueError, KeyError, AttributeError):
        raise Problem(401, 'Invalid user identity') from None
