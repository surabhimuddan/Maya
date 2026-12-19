"""Local item templates. Private fields never cross the question boundary."""
from random import SystemRandom
from uuid import uuid4

rng = SystemRandom()
DIMS = ['recall', 'comprehension', 'application', 'transfer', 'retention']
PREREQ = {'stacks': 'Sequence order', 'binary-search': 'Ordered comparisons',
          'recursion': 'Function calls'}


def generate(topic, level, count, focus=None, delayed=False, variant=0):
    depth = ['beginner', 'intermediate', 'advanced'].index(level) + 1
    n = 2 + depth * 2 + variant
    items = []

    def add(prompt, key, why, options=None, code=None):
        q = dict(id=uuid4().hex, prompt=prompt, kind='text')
        expected = str(key)
        if options:
            options = [expected, *options]
            rng.shuffle(options)
            q.update(kind='mcq', options=[dict(id=str(i), text=t) for i,t in enumerate(options)])
            key = str(options.index(expected))
        if code:
            q.update(kind='code', code_snippet=code, language='python')
        dim = ['recall','comprehension','application','transfer','application'][len(items)]
        items.append(dict(public=q, key=str(key), expected=expected,
                          why=why, dim='retention' if delayed else dim, skill=dim))

    if topic == 'stacks':
        if delayed:
            add("Which operation removes the most recently pushed item?", "pop",
                "Pop removes the top item.", ["peek","push"])
        else:
            add("Which item does pop remove from a nonempty stack?", "Newest remaining",
                "Last in, first out means the newest remaining item is on top.",
                ["Oldest remaining","Smallest"])
        add(f"Push 1 through {n} in order. Pop {depth} time(s). Which number is on top?",
            n-depth, f"Each pop decreases the top by one, leaving {n-depth}.")
        add("What integer is printed?", n-depth+1,
            f"After {depth} removals, pop returns {n-depth}. Adding one gives {n-depth+1}.",
            code=f"s = list(range(1, {n+1}))\nfor _ in range({depth}):\n    s.pop()\nprint(s.pop() + 1)")
        add(f"Edits 1 through {n} were applied. After {depth} undo(s), which edit number will the next undo reverse?",
            n-depth, f"Undo reverses the latest remaining edit, number {n-depth}.")
        add(f"A parser reads {n} opening parentheses then {depth} closing ones. How many openings remain unmatched?",
            n-depth, f"Each close cancels one opening, leaving {n-depth}.")
    elif topic == 'recursion':
        if delayed:
            add("What lets a recursive call return without another call?", "Base case",
                "A base case supplies a direct result.", ["Larger input","Loop counter alone"])
        else:
            add("Which change supports termination for positive n with a stop at zero?", "Call with n - 1",
                "Each step reduces the distance to zero.", ["Call with n","Call with n + 1"])
        add(f"f(0) returns directly. f(k) calls f(k-1) once for positive k. How many calls including f({n}) and f(0)?",
            n+1, f"Count {n} through zero inclusive, giving {n+1}.")
        add("What integer is printed?", n*depth+1,
            f"Each of {n} returns adds {depth} to the base value 1, giving {n*depth+1}.",
            code=f"def f(k):\n    if k == 0: return 1\n    return {depth} + f(k-1)\nprint(f({n}))")
        add(f"A folder contains {depth} files and one smaller folder at each of {n} levels. The innermost extra folder contains 3 files only. Total files?",
            n*depth+3, f"Start with 3 and add {depth} for each outer level, giving {n*depth+3}.")
        add(f"f(k) stops only at zero, otherwise calls f(k-2). Starting at {2*n+1}, what is the first negative argument?",
            -1, "Odd arguments skip zero and reach -1. A nonpositive guard would stop the descent.")
    else:
        if delayed:
            add("Which pattern permits a first-true boundary search?", "False then true",
                "A single transition allows a whole interval to be discarded.", ["Alternating","Arbitrary"])
        else:
            add("For standard ascending binary search, what ordering is required?", "Nondecreasing",
                "Sorted order lets one comparison eliminate a range.", ["Random","Only the endpoints sorted"])
        add(f"With inclusive bounds 0 and {2*n}, mid is {n}. The ascending array value there is below target. New low index?",
            n+1, f"Discard mid and all smaller indices. Low becomes {n+1}.")
        add("What integer is printed?", n,
            f"The loop keeps the first qualifying index in range and converges to {n}.",
            code=f"lo, hi = 0, {2*n}\nwhile lo < hi:\n    m = (lo + hi) // 2\n    if m * 2 >= {2*n-1}: hi = m\n    else: lo = m + 1\nprint(lo)")
        add(f"A machine passes at all integer settings above its first passing setting. Setting {n} fails, {2*n} passes. Using the floor midpoint of those two settings, which setting should you probe next?",
            3*n//2, f"Halve the range between the known failure and success. The floor midpoint is {3*n//2}.")
        add(f"In a first-true search with lo={n}, hi={n+1}, floor mid fails. Assigning lo=mid stalls. What integer should lo become?",
            n+1, f"Exclude the failed midpoint by advancing to {n+1}.")
    if focus:
        items.sort(key=lambda x: x['skill'] != focus)
    return items[:count]
