"""Run locally once to provision a limited database login for Vercel.

Writes a new private .env.runtime file; never commit or upload that file.
Existing local .env and earlier records are left intact.
"""
import os
import secrets
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit

import psycopg
from psycopg import sql
from dotenv import load_dotenv

ROLE = 'illusion_runtime'
root = Path(__file__).resolve().parent
out = root / '.env.runtime'
load_dotenv(root / '.env')
admin_url = os.getenv('DATABASE_URL', '').strip()


def main():
    if out.exists():
        raise SystemExit('.env.runtime exists; use its existing credentials.')
    uri = urlsplit(admin_url)
    if not uri.username or not uri.username.startswith('postgres.') or not uri.hostname or uri.port != 6543:
        raise SystemExit('Use the admin Transaction pooler URI from Supabase in backend/.env.')
    user = ROLE + '.' + uri.username.split('.', 1)[1]
    password = secrets.token_urlsafe(32)
    runtime_url = urlunsplit((uri.scheme, f'{user}:{password}@{uri.hostname}:6543', uri.path, uri.query, ''))
    with psycopg.connect(admin_url, sslmode='require', prepare_threshold=None) as conn:
        if conn.execute('SELECT 1 FROM pg_roles WHERE rolname=%s', (ROLE,)).fetchone():
            raise SystemExit('Runtime role already exists. Preserve its existing credentials or use the dashboard to rotate its password deliberately.')
        conn.execute(sql.SQL('CREATE ROLE {} LOGIN NOINHERIT PASSWORD {}').format(sql.Identifier(ROLE), sql.Literal(password)))
        conn.execute('GRANT USAGE ON SCHEMA illusion TO illusion_runtime')
        conn.execute('GRANT SELECT ON illusion.topics TO illusion_runtime')
        conn.execute('GRANT SELECT, INSERT, UPDATE ON illusion.sessions TO illusion_runtime')
        conn.execute('GRANT SELECT, INSERT ON illusion.answers TO illusion_runtime')
    # Save immediately after the successful commit, even if later verification fails.
    with out.open('x', encoding='utf-8') as file:
        file.write('DATABASE_URL=' + runtime_url + '\n')
    with psycopg.connect(runtime_url, sslmode='require', prepare_threshold=None, connect_timeout=10) as conn:
        current_role = conn.execute('SELECT current_user').fetchone()[0]
        if current_role != ROLE:
            raise RuntimeError('Unexpected runtime role')
        conn.execute('SELECT id FROM illusion.topics LIMIT 1').fetchall()
        conn.execute('LOCK TABLE illusion.sessions IN SHARE ROW EXCLUSIVE MODE')
    print('Runtime database role verified. Private URI saved to backend/.env.runtime.')


if __name__ == '__main__':
    main()
