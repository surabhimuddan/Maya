"""Deployment configuration and fail-closed checks."""
import os
from urllib.parse import urlsplit


def hosted():
    return os.getenv('VERCEL') == '1' or os.getenv('ILLUSION_DEPLOYMENT') == 'hosted'


def cors_origins():
    configured = os.getenv('ILLUSION_CORS_ORIGINS', '')
    origins = [o.strip().rstrip('/') for o in configured.split(',') if o.strip()]
    if not hosted():
        origins += ['http://localhost:5173', 'http://127.0.0.1:5173']
    return list(dict.fromkeys(origins))


def validate_hosted():
    if not hosted():
        return
    if os.getenv('ILLUSION_DB_MODE') != 'postgres':
        raise RuntimeError('Hosted Illusion requires PostgreSQL')
    if os.getenv('ILLUSION_AUTH_MODE') != 'supabase':
        raise RuntimeError('Hosted Illusion requires authenticated users')
    if not os.getenv('SUPABASE_URL') or not os.getenv('SUPABASE_PUBLISHABLE_KEY'):
        raise RuntimeError('Supabase Auth configuration is missing')
    db = urlsplit(os.getenv('DATABASE_URL', ''))
    if not (db.username or '').startswith('illusion_runtime.'):
        raise RuntimeError('Use the restricted runtime database URI')
    origins = cors_origins()
    if not origins:
        raise RuntimeError('Set ILLUSION_CORS_ORIGINS')
    for origin in origins:
        parsed = urlsplit(origin)
        if parsed.scheme != 'https' or not parsed.hostname or parsed.username or parsed.password or parsed.path or parsed.query or parsed.fragment or '*' in origin:
            raise RuntimeError('Set exact HTTPS frontend origins')
