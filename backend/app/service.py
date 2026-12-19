import json
import os
import sqlite3
from datetime import datetime, timezone, timedelta
from contextlib import contextmanager
from pathlib import Path
from uuid import uuid4

from .bank import generate, PREREQ
from .metrics import summarize
from .adaptive import adapt_next, answer_text, detect_patterns, PATTERNS
from .deployment import validate_hosted

ROOT = Path(__file__).resolve().parents[2] / 'database'
PREFIX = '/api/v1'

# Read the local environment file when python-dotenv is installed.
try:
    from dotenv import load_dotenv
except ImportError:
    pass
else:
    load_dotenv(Path(__file__).resolve().parents[1] / '.env')


def postgres_enabled():
    mode = os.getenv('ILLUSION_DB_MODE', 'sqlite').strip().lower()
    if mode not in ('sqlite', 'postgres'):
        raise RuntimeError('ILLUSION_DB_MODE must be sqlite or postgres')
    return mode == 'postgres'


class PostgresQueries:
    # Journey uses fixed SQL statements with SQLite-style parameter markers.
    # Values still travel separately as driver-bound parameters.
    def __init__(self, conn):
        self.conn = conn

    def execute(self, sql, params=()):
        return self.conn.execute(sql.replace('?', '%s'), params)


@contextmanager
def postgres_transaction(write=False):
    import psycopg
    from psycopg.rows import dict_row

    url = os.getenv('DATABASE_URL', '').strip()
    if not url:
        raise RuntimeError('Set DATABASE_URL in backend/.env')
    with psycopg.connect(url, row_factory=dict_row, prepare_threshold=None,
                         sslmode='require', connect_timeout=10) as conn:
        with conn.transaction():
            if not write:
                conn.execute('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY')
            conn.execute('SET LOCAL search_path TO illusion, pg_catalog')
            conn.execute("SET LOCAL statement_timeout = '10s'")
            conn.execute("SET LOCAL lock_timeout = '4s'")
            # Keep the demo's retry/completion operations serialized across workers.
            # All application writes begin here; production can use per-user locks.
            if write:
                conn.execute('LOCK TABLE illusion.sessions IN SHARE ROW EXCLUSIVE MODE')
            yield PostgresQueries(conn)


class Problem(Exception):
    def __init__(self, status, message):
        self.status = status
        self.body = {'error': {'code': {400:'bad_request',401:'unauthorized',404:'not_found',
                     409:'conflict',422:'invalid',501:'unsupported',503:'auth_unavailable'}[status], 'message':message}}


def require(ok, message='Invalid request', status=422):
    if not ok:
        raise Problem(status,message)


def database():
    return sqlite3.connect(os.getenv('ILLUSION_DB','illusion.sqlite3'), timeout=10)


def init():
    validate_hosted()
    if postgres_enabled():
        # Run the explicit migration through the Supabase SQL editor first.
        with postgres_transaction() as db:
            db.execute('SELECT id, name, description FROM topics LIMIT 1').fetchall()
            db.execute('SELECT id, owner, topic, mode, level, created, items, result, due, parent FROM sessions LIMIT 0')
            db.execute('SELECT session, position, question, answer, confidence, correct FROM answers LIMIT 0')
        return
    db = database()
    try:
        with db:
            if db.execute('PRAGMA user_version').fetchone()[0] == 0:
                db.executescript((ROOT/'migrations/001.sql').read_text())
            db.executescript((ROOT/'seeds/topics.sql').read_text())
    finally:
        db.close()


def request(method, path, body=None, token='', topic_filter=None):
    validate_hosted()
    from .auth import resolve_owner
    owner = 'local' if path == '/health' else resolve_owner(token)
    if postgres_enabled():
        with postgres_transaction(write=method=='POST') as db:
            return Journey(db,owner).route(method,path,body,topic_filter)
    db = database()
    try:
        db.row_factory = sqlite3.Row
        db.execute('PRAGMA foreign_keys=ON')
        with db:
            db.execute('BEGIN IMMEDIATE' if method=='POST' else 'BEGIN')
            return Journey(db,owner).route(method,path,body,topic_filter)
    finally:
        db.close()


class Journey:
    def __init__(self,db,owner):
        self.db, self.owner = db,owner
        self.now = datetime.now(timezone.utc)
        self.names = {r['id']:r['name'] for r in db.execute('SELECT * FROM topics')}

    def get(self,sid):
        row = self.db.execute('SELECT * FROM sessions WHERE id=? AND owner=?',
                              (sid,self.owner)).fetchone()
        require(row,'Unknown assessment',404)
        return row

    def answers(self,s):
        return self.db.execute('SELECT * FROM answers WHERE session=? ORDER BY position',
                               (s['id'],)).fetchall()

    def session(self,s):
        items = json.loads(s['items'])
        n = len(self.answers(s))
        out = dict(id=s['id'],topic_id=s['topic'],mode=s['mode'],created_at=s['created'],
                   status='completed' if s['result'] else 'in_progress',
                   total_questions=len(items),answered_count=n,
                   current_question=items[n]['public'] if n<len(items) else None)
        if s['mode']=='practice' and n<len(items) and 'difficulty' in items[n]:
            out['practice_difficulty'] = items[n]['difficulty']
        return out

    def create(self,b,parent=None):
        require(isinstance(b,dict) and set(b)<=set('topic_id mode difficulty question_count material_id recommendation_id'.split()))
        topic,mode,level,count = (b.get(k) for k in ('topic_id','mode','difficulty','question_count'))
        require(isinstance(topic,str) and topic in self.names,'Unknown topic')
        require(mode in ('diagnostic','practice') and level in ('beginner','intermediate','advanced'))
        require(type(count)==int and 1<=count<=8,'Choose 1 to 8 questions')
        require(b.get('material_id') is None,'Material generation unavailable',501)
        focus = None
        if b.get('recommendation_id') is not None:
            rid = b['recommendation_id']
            require(mode=='practice' and isinstance(rid,str))
            source = self.get(rid.split(':')[0])
            require(source['topic']==topic and source['result'])
            require(any(r['id']==rid for r in json.loads(source['result'])['recommendations']))
            focus = rid.split(':')[-1]
        sid = uuid4().hex
        variant = self.db.execute('SELECT count(*) AS n FROM sessions WHERE owner=? AND topic=?',
                                  (self.owner,topic)).fetchone()['n']
        items = generate(topic,level,count,focus,parent is not None,variant)
        self.db.execute('INSERT INTO sessions(id,owner,topic,mode,level,created,items,parent) VALUES(?,?,?,?,?,?,?,?)',
                        (sid,self.owner,topic,mode,level,self.now.isoformat(),json.dumps(items),parent))
        return self.session(self.get(sid))

    def answer(self,s,b):
        require(isinstance(b,dict) and set(b)=={'question_id','answer','confidence'})
        q,a,c = b['question_id'],b['answer'],b['confidence']
        require(type(q)==str and type(a)==str and a.strip() and len(a)<=1000)
        require(type(c) in (int,float) and 0<=c<=100,'Confidence must be 0 to 100')
        rows = self.answers(s)
        items = json.loads(s['items'])
        prior = next((r for r in rows if r['question']==q),None)
        if prior:
            require(prior['answer']==a and prior['confidence']==c,'Answer locked',409)
            item = items[prior['position']]
            correct = bool(prior['correct'])
        else:
            i = len(rows)
            require(i<len(items) and items[i]['public']['id']==q,'Question is not current',409)
            item = items[i]
            if 'options' in item['public']:
                require(a in [o['id'] for o in item['public']['options']],'Select an option ID')
            correct = a.strip()==item['key']
            self.db.execute('INSERT INTO answers VALUES(?,?,?,?,?,?)',(s['id'],i,q,a,c,int(correct)))
            # Adapt only practice, after grading and inside the same transaction.
            if s['mode'] == 'practice' and adapt_next(s['topic'], items, i, correct, c):
                self.db.execute('UPDATE sessions SET items=? WHERE id=? AND owner=?',
                                (json.dumps(items),s['id'],self.owner))
                s = self.get(s['id'])
        out = dict(recorded=True,session=self.session(s))
        if s['mode']=='practice':
            out['feedback'] = dict(correct=correct,expected_answer=item['expected'],explanation=item['why'])
        return out

    def scored(self,s):
        return [dict(**dict(r),dim=item['dim'],item=item)
                for r,item in zip(self.answers(s),json.loads(s['items']))]

    def complete(self,s):
        if s['result']:
            return json.loads(s['result'])
        require(self.session(s)['current_question'] is None,'Finish all questions first',409)
        rows = self.scored(s)
        evidence,errors = [],{}
        for r in rows:
            item = r['item']
            q = item['public']
            evidence.append(dict(question_id=r['question'],prompt=q['prompt'],submitted_answer=answer_text(item,r['answer']),
                                 confidence=r['confidence'],correct=bool(r['correct']),explanation=item['why']))
            if not r['correct']:
                errors.setdefault(item['skill'],[]).append(r)
        topic = s['topic']
        recs,patterns = [],[]
        tips = dict(recall='Review the governing rule.',comprehension='Trace one step at a time.',
                    application='Write down each state change.',transfer='Identify the rule in a new setting.')
        for skill,bad in sorted(errors.items(),key=lambda p:(-len(p[1]),-max(r['confidence'] for r in p[1]))):
            recs.append(dict(id=s['id']+':'+skill,concept_id=topic,topic_id=topic,
                             title=self.names[topic]+' · '+skill,description=tips[skill]))
        for signature, bad in detect_patterns(rows):
            title, explanation = PATTERNS[signature]
            patterns.append(dict(id=s['id']+':'+signature,concept_id=topic,title=title,
                                 explanation=explanation+' This is a tentative pattern, not a diagnosis.',
                                 evidence_question_ids=[r['question'] for r in bad]))
        due = None
        if s['mode']=='diagnostic' and not s['parent']:
            days = int(os.getenv('RETEST_DAYS','3'))
            due = (self.now+timedelta(days=max(1,days))).isoformat()
        result = dict(**summarize(rows),assessment_id=s['id'],topic_id=topic,evidence=evidence,
                      recommendations=recs,misconceptions=patterns,reassessment_due_at=due,
                      completed_at=self.now.isoformat())
        self.db.execute('UPDATE sessions SET result=?,due=? WHERE id=?',(json.dumps(result),due,s['id']))
        return result

    def history(self):
        history,all_rows,recs,follow = [],[],[],[]
        for s in self.db.execute('SELECT * FROM sessions WHERE owner=? ORDER BY created DESC',(self.owner,)):
            result = json.loads(s['result'] or '{}')
            info = dict(topic_id=s['topic'],topic_name=self.names[s['topic']])
            history.append(dict(**info,id=s['id'],mode=s['mode'],created_at=s['created'],
                                status='completed' if result else 'in_progress',
                                completed_at=result.get('completed_at'),accuracy=result.get('accuracy'),
                                mean_confidence=result.get('mean_confidence'),scored_count=result.get('scored_count',0)))
            if result:
                all_rows.extend(self.scored(s))
                recs.extend(result['recommendations'])
            if s['due']:
                child = self.child(s)
                status = 'completed' if child and child['result'] else ('due' if self.now.isoformat()>=s['due'] else 'upcoming')
                follow.append(dict(**info,id=s['id'],source_assessment_id=s['id'],due_at=s['due'],status=status))
        return history,all_rows,recs,follow

    def child(self,s):
        return self.db.execute('SELECT * FROM sessions WHERE parent=? AND owner=?',(s['id'],self.owner)).fetchone()

    def graph(self,topic):
        require(topic is None or topic in self.names,'Unknown topic',404)
        nodes,edges = [],[]
        for tid,label in self.names.items():
            if topic and topic!=tid:
                continue
            rows = [r for s in self.db.execute('SELECT * FROM sessions WHERE owner=? AND topic=? AND result IS NOT NULL',
                                               (self.owner,tid)) for r in self.scored(s)]
            acc = summarize(rows)['accuracy']
            status = 'unassessed' if not rows else 'developing'
            if len(rows)>=3:
                status = 'demonstrated' if acc>=80 else 'needs_practice' if acc<60 else 'developing'
            pre = tid+'-pre'
            nodes.extend([dict(id=pre,label=PREREQ[tid],status='unassessed',accuracy=None,sample_count=0),
                          dict(id=tid,label=label,status=status,accuracy=acc,sample_count=len(rows))])
            edges.append(dict(source=pre,target=tid))
        return dict(nodes=nodes,edges=edges)

    def route(self,method,path,b,topic):
        parts = path.strip('/').split('/')
        if method=='GET':
            if path=='/health':
                return dict(status='ok',environment='local')
            if path=='/topics':
                return [dict(**dict(r),subject='DSA') for r in self.db.execute('SELECT * FROM topics')]
            if path=='/knowledge-map':
                return self.graph(topic)
            if path in ('/assessments','/dashboard','/reassessments'):
                history,rows,recs,follow = self.history()
                if path=='/assessments':
                    return history
                if path=='/reassessments':
                    return follow
                report = summarize(rows)
                del report['transfer_gap_pp'], report['brier_score']
                return dict(**report,recent_assessments=history[:5],recommendations=recs[:5],
                            upcoming_reassessments=[x for x in follow if x['status']!='completed'])
            if parts[0]=='assessments' and len(parts)==2:
                return self.session(self.get(parts[1]))
            if len(parts)==3 and parts[0]=='assessments' and parts[2]=='results':
                result = self.get(parts[1])['result']
                require(result,'Complete assessment first',409)
                return json.loads(result)
        if method=='POST':
            if path=='/materials':
                raise Problem(501,'Uploads are disabled in local v1')
            if path=='/assessments':
                return self.create(b)
            if len(parts)==3 and parts[0]=='assessments':
                s = self.get(parts[1])
                if parts[2]=='answers':
                    return self.answer(s,b)
                if parts[2]=='complete':
                    return self.complete(s)
            if len(parts)==3 and parts[0]=='reassessments' and parts[2]=='start':
                s = self.get(parts[1])
                require(s['due'] and s['due']<=self.now.isoformat(),'Follow-up not due',409)
                child = self.child(s)
                if child:
                    return self.session(child)
                return self.create(dict(topic_id=s['topic'],mode='diagnostic',difficulty=s['level'],
                                        question_count=len(json.loads(s['items']))),s['id'])
        raise Problem(404,'Unknown route')
