import json
import os
import tempfile
import unittest
from unittest.mock import patch
from app import service as api
from app.adaptive import next_difficulty, detect_patterns
from app.bank import generate, PREREQ


class AdaptiveFlow(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        env = patch.dict(os.environ, ILLUSION_DB=tmp.name+'/qa.sqlite3', ILLUSION_DB_MODE='sqlite', ILLUSION_AUTH_MODE='demo', ILLUSION_TOKEN='')
        env.start()
        self.addCleanup(env.stop)
        api.init()

    def create(self, mode='practice', topic='stacks', count=8):
        return api.request('POST','/assessments',dict(topic_id=topic,mode=mode,difficulty='intermediate',question_count=count))

    def items(self, sid):
        db=api.database()
        try:
            return json.loads(db.execute('SELECT items FROM sessions WHERE id=?',(sid,)).fetchone()[0])
        finally:
            db.close()

    def submit(self,s,answer,confidence):
        path='/assessments/'+s['id']+'/answers'
        body=dict(question_id=s['current_question']['id'],answer=answer,confidence=confidence)
        response=api.request('POST',path,body)
        self.assertEqual(api.request('POST',path,body),response)
        return response

    def test_all_eight_templates(self):
        for t in PREREQ:
            for level in ('beginner','intermediate','advanced'):
                for delayed in (False,True):
                    items=generate(t,level,8,delayed=delayed)
                    self.assertEqual(len(items),8)
                    self.assertEqual(len({x['public']['prompt'] for x in items}),8)
                    for x in items:
                        self.assertNotIn('signals',x['public'])
                        self.assertNotIn('key',x['public'])
                        if 'options' in x['public']:
                            self.assertEqual(x['public']['options'][int(x['key'])]['text'],x['expected'])

    def test_adapt_persist_retry_and_floor(self):
        s=self.create()
        old=self.items(s['id'])
        r=self.submit(s,old[0]['key'],95)
        s=r['session']
        self.assertEqual(s['practice_difficulty'],'advanced')
        new=self.items(s['id'])
        self.assertEqual(old[0],new[0])
        self.assertNotEqual(old[1]['public']['id'],new[1]['public']['id'])
        self.assertEqual(old[1]['skill'],new[1]['skill'])
        self.assertTrue(r['feedback']['correct'])
        s=self.submit(s,'-999',95)['session']
        self.assertEqual(s['practice_difficulty'],'intermediate')
        s=self.submit(s,'-999',95)['session']
        self.assertEqual(s['practice_difficulty'],'beginner')
        self.assertEqual(next_difficulty('beginner',False,99),'beginner')
        self.assertEqual(next_difficulty('advanced',True,99),'advanced')
        self.assertEqual(next_difficulty('intermediate',True,30),'intermediate')
        self.assertEqual(api.request('GET','/assessments/'+s['id']),s)

    def test_fixed_diagnostic_and_patterns(self):
        s=self.create('diagnostic','binary-search')
        items=self.items(s['id'])
        self.assertEqual(s['total_questions'],8)
        for i,item in enumerate(items):
            reply=str(int(item['expected'])-1) if i in (1,4,6) else item['key']
            r=self.submit(s,reply,95)
            self.assertNotIn('feedback',r)
            self.assertNotIn('practice_difficulty',r['session'])
            s=r['session']
        self.assertEqual(self.items(s['id']),items)
        report=api.request('POST','/assessments/'+s['id']+'/complete',{})
        self.assertEqual(report['scored_count'],8)
        self.assertEqual(report['evidence'][0]['submitted_answer'],'Nondecreasing')
        self.assertEqual(len(report['misconceptions']),1)
        self.assertEqual(len(report['misconceptions'][0]['evidence_question_ids']),3)
        self.assertIn('boundary',report['misconceptions'][0]['title'])
        self.assertEqual(api.request('GET','/assessments/'+s['id']+'/results'),report)

    def test_single_miss_is_not_pattern(self):
        item=generate('binary-search','beginner',8)[1]
        row=dict(question=item['public']['id'],item=item,answer=str(int(item['expected'])-1),correct=False)
        self.assertEqual(detect_patterns([row]),[])
        self.assertEqual(detect_patterns([row,row]),[])
        self.assertEqual(detect_patterns([dict(row,correct=True)]),[])
