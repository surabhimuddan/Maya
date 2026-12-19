"""Interactive client for either local server. Writes to the configured demo profile."""
import json
import os
from http.client import HTTPConnection


def call(path, body=None):
    connection = HTTPConnection('127.0.0.1',8000,timeout=10)
    headers = {'Content-Type':'application/json'}
    if os.getenv('ILLUSION_TOKEN'):
        headers['Authorization'] = 'Bearer '+os.environ['ILLUSION_TOKEN']
    connection.request('GET' if body is None else 'POST','/api/v1'+path,
                       None if body is None else json.dumps(body),headers)
    response = connection.getresponse()
    result = json.load(response)
    connection.close()
    if response.status!=200:
        raise SystemExit(result['error']['message'])
    return result


def run():
    topics = call('/topics')
    for i,t in enumerate(topics,1):
        print(i,t['name'])
    choice = input('Topic number [3]: ') or '3'
    if choice not in ('1','2','3'):
        raise SystemExit('Choose 1, 2 or 3.')
    data = dict(topic_id=topics[int(choice)-1]['id'],mode='diagnostic',
                question_count=4,difficulty='beginner')
    while True:
        session = call('/assessments',data)
        path = '/assessments/'+session['id']
        while session['current_question']:
            q = session['current_question']
            print('\n',q['prompt'])
            if 'code_snippet' in q:
                print(q['code_snippet'])
            options = {o['id']:o['text'] for o in q.get('options',[])}
            for key,text in options.items():
                print(key,text)
            while True:
                answer = input('Option ID: ' if options else 'Integer answer: ').strip()
                if answer and (not options or answer in options):
                    break
            while True:
                try:
                    confidence = float(input('Chance your answer is correct (0 to 100): '))
                    if 0<=confidence<=100:
                        break
                except ValueError:
                    pass
            response = call(path+'/answers',dict(question_id=q['id'],answer=answer,confidence=confidence))
            session = response['session']
            if 'feedback' in response:
                print(response['feedback']['explanation'])
        report = call(path+'/complete',{})
        print(f"Accuracy {report['accuracy']:.1f}% | Confidence {report['mean_confidence']:.1f}% | Gap {report['calibration_gap_pp']:+.1f} pp")
        for e in report['evidence']:
            print('Correct' if e['correct'] else 'Review',e['explanation'])
        if not report['recommendations'] or data['mode']=='practice':
            return
        rec = report['recommendations'][0]
        print(rec['title'],rec['description'])
        if input('Try targeted practice? [y/N] ').lower()!='y':
            return
        data.update(mode='practice',recommendation_id=rec['id'],question_count=1)


if __name__=='__main__':
    run()
