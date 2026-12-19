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

    def add(prompt, key, why, options=None, code=None, signals=None):
        q = dict(id=uuid4().hex, prompt=prompt, kind='text')
        expected = str(key)
        if options:
            options = [expected, *options]
            rng.shuffle(options)
            q.update(kind='mcq', options=[dict(id=str(i), text=t) for i,t in enumerate(options)])
            key = str(options.index(expected))
        if code:
            q.update(kind='code', code_snippet=code, language='python')
        template = len(items)
        dim = ['recall','comprehension','application','transfer','application','recall','comprehension','transfer'][template]
        # Store only private metadata; public questions never expose grading rules.
        items.append(dict(public=q, key=str(key), expected=expected,
                          why=why, dim='retention' if delayed else dim, skill=dim,
                          template=template, difficulty=level, variant=variant, signals=signals or {}))

    if topic == 'stacks':
        if delayed:
            add("Which operation removes the most recently pushed item?", "pop",
                "Pop removes the top item.", ["peek","push"])
        else:
            add("Which item does pop remove from a nonempty stack?", "Newest remaining",
                "Last in, first out means the newest remaining item is on top.",
                ["Oldest remaining","Smallest"], signals={"Oldest remaining": "fifo"})
        add(f"Push 1 through {n} in order. Pop {depth} time(s). Which number is on top?",
            n-depth, f"Each pop decreases the top by one, leaving {n-depth}.")
        add("What integer is printed?", n-depth+1,
            f"After {depth} removals, pop returns {n-depth}. Adding one gives {n-depth+1}.",
            code=f"s = list(range(1, {n+1}))\nfor _ in range({depth}):\n    s.pop()\nprint(s.pop() + 1)")
        add(f"Edits 1 through {n} were applied. After {depth} undo(s), which edit number will the next undo reverse?",
            n-depth, f"Undo reverses the latest remaining edit, number {n-depth}.", signals={str(depth+1): "fifo"} if depth+1 != n-depth else {})
        add(f"A parser reads {n} opening parentheses then {depth} closing ones. How many openings remain unmatched?",
            n-depth, f"Each close cancels one opening, leaving {n-depth}.")
        add("Which end of a stack is used for both push and pop?", "Top",
            "Stack insertion and removal use the same end.", ["Opposite ends", "Bottom"], signals={"Opposite ends": "fifo"})
        add(f"A stack contains {n} cards pushed in order from 1 to {n}. Remove one. Which card was removed?", n,
            "The last card pushed is removed first.", signals={"1": "fifo"})
        add(f"A browser visits pages numbered 1 to {n}, then goes back {depth} times. Which page is current?", n-depth,
            f"Back navigation returns to the previous page, leaving page {n-depth}.")
    elif topic == 'recursion':
        if delayed:
            add("What lets a recursive call return without another call?", "Base case",
                "A base case supplies a direct result.", ["Larger input","Loop counter alone"])
        else:
            add("Which change supports termination for positive n with a stop at zero?", "Call with n - 1",
                "Each step reduces the distance to zero.", ["Call with n","Call with n + 1"], signals={"Call with n": "termination", "Call with n + 1": "termination"})
        add(f"f(0) returns directly. f(k) calls f(k-1) once for positive k. How many calls including f({n}) and f(0)?",
            n+1, f"Count {n} through zero inclusive, giving {n+1}.", signals={str(n): "base_omission"})
        add("What integer is printed?", n*depth+1,
            f"Each of {n} returns adds {depth} to the base value 1, giving {n*depth+1}.",
            code=f"def f(k):\n    if k == 0: return 1\n    return {depth} + f(k-1)\nprint(f({n}))")
        add(f"A folder contains {depth} files and one smaller folder at each of {n} levels. The innermost extra folder contains 3 files only. Total files?",
            n*depth+3, f"Start with 3 and add {depth} for each outer level, giving {n*depth+3}.")
        add(f"f(k) stops only at zero, otherwise calls f(k-2). Starting at {2*n+1}, what is the first negative argument?",
            -1, "Odd arguments skip zero and reach -1. A nonpositive guard would stop the descent.", signals={"0": "termination"})
        add("What must a recursive function have to finish normally on all intended inputs?", "A reachable stopping condition",
            "The recursive path must eventually reach a base case.", ["A recursive call on the same input", "A larger input every time"], signals={"A recursive call on the same input": "termination", "A larger input every time": "termination"})
        add(f"A function recursively visits values {n} down to zero. How many frames are entered including the base frame?", n+1,
            "The base frame is included in the total.", signals={str(n): "base_omission"})
        add(f"A nested box contains {depth} coins and one smaller box; this repeats {n} times before an empty box. How many coins in all?", n*depth,
            f"There are {n} groups of {depth} coins; the innermost empty box contributes zero.")
    else:
        if delayed:
            add("Which pattern permits a first-true boundary search?", "False then true",
                "A single transition allows a whole interval to be discarded.", ["Alternating","Arbitrary"])
        else:
            add("For standard ascending binary search, what ordering is required?", "Nondecreasing",
                "Sorted order lets one comparison eliminate a range.", ["Random","Only the endpoints sorted"], signals={"Random": "unordered", "Only the endpoints sorted": "unordered"})
        add(f"With inclusive bounds 0 and {2*n}, mid is {n}. The ascending array value there is below target. New low index?",
            n+1, f"Discard mid and all smaller indices. Low becomes {n+1}.", signals={str(n): "boundary"})
        add("What integer is printed?", n,
            f"The loop keeps the first qualifying index in range and converges to {n}.",
            code=f"lo, hi = 0, {2*n}\nwhile lo < hi:\n    m = (lo + hi) // 2\n    if m * 2 >= {2*n-1}: hi = m\n    else: lo = m + 1\nprint(lo)")
        add(f"A machine passes at all integer settings above its first passing setting. Setting {n} fails, {2*n} passes. Using the floor midpoint of those two settings, which setting should you probe next?",
            3*n//2, f"Halve the range between the known failure and success. The floor midpoint is {3*n//2}.")
        add(f"In a first-true search with lo={n}, hi={n+1}, floor mid fails. Assigning lo=mid stalls. What integer should lo become?",
            n+1, f"Exclude the failed midpoint by advancing to {n+1}.", signals={str(n): "boundary"})
        add("When can a binary search discard half the remaining candidates?", "When comparisons define an ordered boundary",
            "The ordering makes the eliminated interval impossible.", ["On an arbitrary unsorted list", "Whenever the endpoints happen to match"], signals={"On an arbitrary unsorted list": "unordered", "Whenever the endpoints happen to match": "unordered"})
        add(f"Ascending-search midpoint {n} is confirmed too small. What is the next inclusive lower bound?", n+1,
            f"Exclude the confirmed midpoint: use {n+1}.", signals={str(n): "boundary"})
        add(f"A library shelf has sorted IDs from 0 to {2*n}. What is the first floor midpoint index?", n,
            f"The floor midpoint of 0 and {2*n} is {n}.")
    if focus:
        items.sort(key=lambda x: x['skill'] != focus)
    return items[:count]
