import os
import unittest
from unittest.mock import patch
from app.deployment import cors_origins, validate_hosted

VALID = dict(ILLUSION_DEPLOYMENT='hosted', ILLUSION_DB_MODE='postgres',
             ILLUSION_AUTH_MODE='supabase', SUPABASE_URL='https://example.supabase.co',
             SUPABASE_PUBLISHABLE_KEY='example', ILLUSION_CORS_ORIGINS='https://illusion.example',
             DATABASE_URL='postgresql://illusion_runtime.ref:placeholder@host:6543/postgres')


class DeploymentTests(unittest.TestCase):
    def test_hosted(self):
        with patch.dict(os.environ,VALID,clear=True):
            validate_hosted()
            self.assertEqual(cors_origins(),['https://illusion.example'])

    def test_reject_unsafe_modes(self):
        for k,v in [('ILLUSION_DB_MODE','sqlite'),('ILLUSION_AUTH_MODE','demo'),
                    ('DATABASE_URL','postgresql://postgres.ref:placeholder@host:6543/postgres'),
                    ('ILLUSION_CORS_ORIGINS','*'),('ILLUSION_CORS_ORIGINS','http://localhost:5173')]:
            with self.subTest(k=k), patch.dict(os.environ,dict(VALID,**{k:v}),clear=True):
                with self.assertRaises(RuntimeError):
                    validate_hosted()
