import json
import os
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from http.client import HTTPConnection
from threading import Thread
from unittest.mock import patch

from app import service as api
from app.local import Handler, ThreadingHTTPServer
from app.metrics import summarize
from app.bank import generate

BASE = dict(topic_id='binary-search',mode='diagnostic',difficulty='beginner',question_count=4)


class Flow(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        env = patch.dict(os.environ, ILLUSION_DB=tmp.name+'/test.sqlite3', ILLUSION_TOKEN='', RETEST_DAYS='3', ILLUSION_DB_MODE='sqlite', ILLUSION_AUTH_MODE='demo')
        env.start()
        self.addCleanup(env.stop)
        api.init()
        api.init()

    def test_calibration(self):
        m = summarize([dict(dim='recall',correct=True,confidence=80),
                       dict(dim='transfer',correct=False,confidence=60),
                       dict(dim='transfer',correct=None,confidence=10)])
        self.assertEqual((m['accuracy'],m['mean_confidence'],m['calibration_gap_pp'],m['transfer_gap_pp']),
                         (50,70,20,100))
        self.assertAlmostEqual(m['brier_score'],.2)
        self.assertIsNone(summarize([])['accuracy'])
        self.assertIsNone(summarize([])['transfer_gap_pp'])

    def test_bank(self):
        for topic in api.PREREQ:
            for level in ['beginner','intermediate','advanced']:
                for delayed in (True,False):
                    items = generate(topic,level,5,delayed=delayed)
                    self.assertEqual(len(items),5)
                    opt = items[0]
                    self.assertEqual(opt['public']['options'][int(opt['key'])]['text'],opt['expected'])
                    for item in items:
                        self.assertNotIn('key',item['public'])
                        self.assertTrue(item['why'])
        self.assertEqual([x['key'] for x in generate('stacks','beginner',5)[1:]],['3','4','3','3'])

    def test_auth(self):
        os.environ['ILLUSION_TOKEN']='test'
        with self.assertRaises(api.Problem) as ctx:
            api.request('GET','/topics')
        self.assertEqual(ctx.exception.status,401)
        self.assertEqual(len(api.request('GET','/topics',token='Bearer test')),3)

    def test_parallel_retry(self):
        s = api.request('POST','/assessments',BASE)
        b = dict(question_id=s['current_question']['id'],answer='0',confidence=0)
        with ThreadPoolExecutor(4) as pool:
            results = list(pool.map(lambda _: api.request('POST','/assessments/'+s['id']+'/answers',b),range(4)))
        self.assertEqual([r['session']['answered_count'] for r in results],[1]*4)

    def test_http(self):
        server = ThreadingHTTPServer(('127.0.0.1',0),Handler)
        Thread(target=server.serve_forever,daemon=True).start()
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)

        def call(path,body=None,status=200):
            conn = HTTPConnection(*server.server_address,timeout=5)
            conn.request('GET' if body is None else 'POST',api.PREFIX+path,
                         None if body is None else json.dumps(body),{'Content-Type':'application/json'})
            res = conn.getresponse()
            data = json.load(res)
            conn.close()
            self.assertEqual(res.status,status,data)
            return data
        self.journey(call)

    def journey(self,call):
        self.assertEqual(call('/health')['status'],'ok')
        self.assertIsNone(call('/dashboard')['accuracy'])
        call('/assessments',dict(BASE,question_count=6),422)
        s = call('/assessments',BASE)
        path = '/assessments/'+s['id']
        call(path+'/complete',{},409)
        call(path+'/results',None,409)
        for i in range(4):
            q = s['current_question']
            b = dict(question_id=q['id'],answer='0',confidence=90)
            if i==0:
                b['answer'] = next(o['id'] for o in q['options'] if o['text']=='Nondecreasing')
                call(path+'/answers',dict(b,confidence=101),422)
                call(path+'/answers',dict(b,confidence=True),422)
            r = call(path+'/answers',b)
            self.assertNotIn('feedback',r)
            self.assertEqual(call(path+'/answers',b),r)
            call(path+'/answers',dict(b,confidence=20),409)
            s = call(path)
            self.assertEqual(s,r['session'])
        result = call(path+'/complete',{})
        self.assertEqual(result['accuracy'],25)
        self.assertEqual(result['calibration_gap_pp'],65)
        self.assertEqual(result['transfer_gap_pp'],100)
        self.assertIsNone(result['dimensions'][-1]['accuracy'])
        self.assertEqual(call(path+'/results'),result)
        self.assertEqual(call(path+'/complete',{}),result)
        self.assertEqual(call('/dashboard')['scored_count'],4)
        self.assertEqual(call('/assessments')[0]['accuracy'],25)
        self.assertEqual(len(call('/knowledge-map?topic_id=binary-search')['nodes']),2)
        rec = result['recommendations'][0]
        practice = call('/assessments',dict(BASE,mode='practice',recommendation_id=rec['id'],question_count=1))
        p = '/assessments/'+practice['id']
        feedback = call(p+'/answers',dict(question_id=practice['current_question']['id'],answer='0',confidence=100))
        self.assertFalse(feedback['feedback']['correct'])
        call(p+'/complete',{})
        start = '/reassessments/'+call('/reassessments')[0]['id']+'/start'
        call(start,{},409)
        db = api.database()
        with db:
            db.execute("UPDATE sessions SET due='2000-01-01' WHERE due IS NOT NULL")
        db.close()
        follow = call(start,{})
        self.assertEqual(call(start,{}),follow)
        fp = '/assessments/'+follow['id']
        while follow['current_question']:
            follow = call(fp+'/answers',dict(question_id=follow['current_question']['id'],
                          answer='0',confidence=50))['session']
        self.assertEqual(call(fp+'/complete',{})['dimensions'][-1]['sample_count'],4)
        self.assertEqual(call('/reassessments')[0]['status'],'completed')

    def test_fastapi(self):
        try:
            from fastapi.testclient import TestClient
        except ImportError:
            self.skipTest('Install requirements for FastAPI tests')
        from app.main import app
        with TestClient(app) as client:
            def call(path,body=None,status=200):
                url = api.PREFIX+path
                response = client.get(url) if body is None else client.post(url,json=body)
                self.assertEqual(response.status_code,status,response.text)
                return response.json()
            self.journey(call)
