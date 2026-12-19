"""Deterministic, no-cost practice adaptation and conservative evidence rules."""
from .bank import generate

LEVELS = ('beginner', 'intermediate', 'advanced')
PATTERNS = {
    'fifo': ('Possible confusion between stacks and queues', 'These answers match removing items in arrival order rather than last-in, first-out. Trace push/pop on a small stack.'),
    'termination': ('Possible difficulty with recursive termination', 'These answers match a recursive path that does not reliably reach its stopping condition. Trace the argument toward the base case.'),
    'base_omission': ('Possible omission of the base case', 'These answers omit the final base-case call when counting frames. Include the stopping call in the trace.'),
    'unordered': ('Possible confusion about binary-search ordering', 'These answers suggest binary search could discard candidates without a suitable ordering. Check why a comparison eliminates a whole interval.'),
    'boundary': ('Possible off-by-one boundary error', 'These answers retain a midpoint that is already known to fail. Trace the inclusive lower bound and exclude that midpoint.'),
}


def next_difficulty(level, correct, confidence):
    """Only actual correctness can raise difficulty; uncertainty alone cannot."""
    rank = LEVELS.index(level)
    if not correct:
        rank -= 1
    elif confidence >= 75:
        rank += 1
    return LEVELS[max(0, min(rank, len(LEVELS)-1))]


def adapt_next(topic, items, position, correct, confidence):
    """Replace only the next unseen template, keeping question count and dimension."""
    if position + 1 >= len(items):
        return False
    current, upcoming = items[position:position+2]
    if 'difficulty' not in current or 'template' not in upcoming:
        return False  # legacy sessions remain unchanged
    level = next_difficulty(current['difficulty'], correct, confidence)
    if upcoming.get('difficulty') == level:
        return False
    candidates = generate(topic, level, 8, variant=upcoming['variant'])
    items[position+1] = candidates[upcoming['template']]
    return True


def answer_text(item, answer):
    return next((o['text'] for o in item['public'].get('options', []) if o['id'] == answer), answer)


def detect_patterns(rows):
    """Two distinct matching incorrect responses are required; never diagnose from one miss."""
    groups = {}
    for row in rows:
        if row['correct']:
            continue
        item = row['item']
        signature = item.get('signals', {}).get(answer_text(item, row['answer']).strip())
        if signature in PATTERNS:
            groups.setdefault(signature, {})[row['question']] = row
    return [(signature, list(evidence.values())) for signature, evidence in groups.items() if len(evidence) >= 2]
