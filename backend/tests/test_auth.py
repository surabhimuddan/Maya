import os
import tempfile
import unittest
from unittest.mock import patch
from urllib.error import HTTPError

from app.service import init, request, Problem

A = '11111111-1111-4111-8111-111111111111'
B = '22222222-2222-4222-8222-222222222222'
BASE = dict(topic_id='stacks', mode='diagnostic', difficulty='beginner', question_count=1)


class AuthIsolation(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        env = patch.dict(os.environ, ILLUSION_DB=tmp.name+'/test.sqlite3',
                         ILLUSION_DB_MODE='sqlite', ILLUSION_AUTH_MODE='supabase',
                         SUPABASE_URL='https://example.supabase.co',
                         SUPABASE_PUBLISHABLE_KEY='test-key')
        env.start()
        self.addCleanup(env.stop)
        init()

    def fake_user(self, url, key, token):
        self.assertEqual(url, 'https://example.supabase.co')
        self.assertEqual(key, 'test-key')
        if token not in ('Alice','Bob'):
            raise HTTPError(url,401,'invalid',None,None)
        return {'id': A if token=='Alice' else B, 'role': 'authenticated'}

    def call(self,path,token,body=None):
        return request('GET' if body is None else 'POST',path,body,token)

    def assert_status(self,status,path,token,body=None):
        with self.assertRaises(Problem) as ctx:
            self.call(path,token,body)
        self.assertEqual(ctx.exception.status,status)

    @patch('app.auth.fetch_user')
    def test_isolation(self,fetch):
        fetch.side_effect=self.fake_user
        self.assertEqual(self.call('/health','')['status'],'ok')
        self.assert_status(401,'/dashboard','')
        self.assert_status(401,'/dashboard','Bearer forged')
        s=self.call('/assessments','Bearer Alice',BASE)
        path='/assessments/'+s['id']
        self.assertEqual(self.call(path,'Bearer Alice'),s)
        self.assert_status(404,path,'Bearer Bob')
        answer=dict(question_id=s['current_question']['id'],answer='0',confidence=50)
        self.assert_status(404,path+'/answers','Bearer Bob',answer)
        self.assert_status(404,path+'/complete','Bearer Bob',{})
        self.assert_status(404,path+'/results','Bearer Bob')
        self.assertEqual(self.call('/assessments','Bearer Bob'),[])
        self.call(path+'/answers','Bearer Alice',answer)
        result=self.call(path+'/complete','Bearer Alice',{})
        self.assertEqual(self.call(path+'/results','Bearer Alice'),result)
        self.assertEqual(self.call('/dashboard','Bearer Alice')['scored_count'],1)
        self.assertEqual(self.call('/dashboard','Bearer Bob')['scored_count'],0)
        self.assertEqual(self.call('/reassessments','Bearer Bob'),[])

    @patch('app.auth.fetch_user')
    def test_auth_down(self,fetch):
        fetch.side_effect=TimeoutError()
        self.assert_status(503,'/dashboard','Bearer Alice')

    @patch('app.auth.fetch_user')
    def test_invalid_identity(self,fetch):
        fetch.return_value={'id': A,'role':'anon'}
        self.assert_status(401,'/dashboard','Bearer Alice')
        fetch.return_value={'id': 'not-a-uuid','role':'authenticated'}
        self.assert_status(401,'/dashboard','Bearer Alice')
