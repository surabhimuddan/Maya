/**
 * MOCK FIXTURES — demonstration content only.
 *
 * These questions, answer keys and misconception labels live only in the mock
 * adapter so the full flow can be demonstrated before the backend exists. The
 * real question bank, scoring and misconception detection are backend-owned.
 * Answer keys never leave this module except through mock *results*.
 */
import type { Difficulty, Dimension, ID, QuestionKind, Topic } from "../types/api";

export interface MockConcept {
  id: ID;
  label: string;
  /** Topics the concept belongs to; prerequisites may belong to several. */
  topic_ids: ID[];
}

export interface MockMisconception {
  id: ID;
  concept_id: ID;
  title: string;
  explanation: string;
}

export interface MockQuestion {
  id: ID;
  topic_id: ID;
  concept_id: ID;
  dimension: Dimension;
  kind: QuestionKind;
  difficulty: Difficulty;
  prompt: string;
  options?: { id: ID; text: string }[];
  code_snippet?: string;
  language?: string;
  /** Hide the dimension while answering (disguise question). */
  disguised?: boolean;
  /** MCQ: correct option id. Text: accepted normalised answers. Code: undefined → not auto-scored in mock. */
  answer?: string | string[];
  expected_answer: string;
  explanation: string;
  /** Wrong MCQ option id → misconception id. */
  misconception_by_option?: Record<ID, ID>;
  /** Retention variants are only served by delayed reassessments. */
  retention_variant?: boolean;
}

export const TOPICS: Topic[] = [
  {
    id: "dsa-binary-search",
    subject: "Data structures & algorithms",
    name: "Binary search",
    description: "Halving a sorted search space, boundary conditions and searching over answers.",
  },
  {
    id: "dsa-stacks",
    subject: "Data structures & algorithms",
    name: "Stacks",
    description: "Last-in-first-out structures, bracket matching and expression evaluation.",
  },
  {
    id: "dsa-recursion",
    subject: "Data structures & algorithms",
    name: "Recursion",
    description: "Base cases, the call stack and the cost of recursive calls.",
  },
];

const BS = "dsa-binary-search";
const ST = "dsa-stacks";
const RC = "dsa-recursion";

export const CONCEPTS: MockConcept[] = [
  { id: "arrays-indexing", label: "Arrays & indexing", topic_ids: [BS, ST] },
  { id: "loop-invariants", label: "Loops & invariants", topic_ids: [BS] },
  { id: "functions-calls", label: "Functions & calls", topic_ids: [RC, ST] },
  { id: "bs-sorted-precondition", label: "Sorted-order precondition", topic_ids: [BS] },
  { id: "bs-halving", label: "Halving the search space", topic_ids: [BS] },
  { id: "bs-boundaries", label: "Boundaries & termination", topic_ids: [BS] },
  { id: "bs-answer-space", label: "Searching a monotonic answer space", topic_ids: [BS] },
  { id: "stack-lifo", label: "LIFO operations", topic_ids: [ST, RC] },
  { id: "stack-matching", label: "Matching & nesting", topic_ids: [ST] },
  { id: "stack-expressions", label: "Expression evaluation", topic_ids: [ST] },
  { id: "rec-base-case", label: "Base cases", topic_ids: [RC] },
  { id: "rec-call-stack", label: "Recursion & the call stack", topic_ids: [RC] },
  { id: "rec-call-tree", label: "Recursion trees & cost", topic_ids: [RC] },
];

/** prerequisite → dependent */
export const CONCEPT_EDGES: { source: ID; target: ID }[] = [
  { source: "arrays-indexing", target: "bs-sorted-precondition" },
  { source: "bs-sorted-precondition", target: "bs-halving" },
  { source: "loop-invariants", target: "bs-boundaries" },
  { source: "bs-halving", target: "bs-boundaries" },
  { source: "bs-boundaries", target: "bs-answer-space" },
  { source: "arrays-indexing", target: "stack-lifo" },
  { source: "stack-lifo", target: "stack-matching" },
  { source: "stack-matching", target: "stack-expressions" },
  { source: "functions-calls", target: "rec-base-case" },
  { source: "functions-calls", target: "rec-call-stack" },
  { source: "stack-lifo", target: "rec-call-stack" },
  { source: "rec-base-case", target: "rec-call-stack" },
  { source: "rec-call-stack", target: "rec-call-tree" },
];

export const MISCONCEPTIONS: MockMisconception[] = [
  {
    id: "mc-bs-unique",
    concept_id: "bs-sorted-precondition",
    title: "Binary search may seem to require unique values",
    explanation: "Binary search needs sorted (monotonic) order. Duplicates are allowed; they only affect which matching index is returned.",
  },
  {
    id: "mc-bs-linear-cost",
    concept_id: "bs-halving",
    title: "Search cost may be thought of as growing linearly",
    explanation: "Each comparison halves the remaining range, so the number of steps grows with log₂(n), not n.",
  },
  {
    id: "mc-bs-midpoint-reuse",
    concept_id: "bs-boundaries",
    title: "The midpoint may be kept in the range after it is ruled out",
    explanation: "Once arr[mid] is compared and ruled out, the next range should exclude mid (mid + 1 or mid − 1). Keeping it can cause an infinite loop.",
  },
  {
    id: "mc-bs-answer-space",
    concept_id: "bs-answer-space",
    title: "Binary search may be linked only to searching arrays",
    explanation: "Any yes/no question that flips once across an ordered range (a monotonic predicate) can be binary searched — including capacities, versions and thresholds.",
  },
  {
    id: "mc-stack-fifo",
    concept_id: "stack-lifo",
    title: "Stack and queue order may be confused",
    explanation: "A stack removes the most recently added item first (LIFO). A queue removes the oldest item first (FIFO).",
  },
  {
    id: "mc-stack-count-only",
    concept_id: "stack-matching",
    title: "Counting brackets may seem sufficient for balance",
    explanation: "Equal counts are necessary but not sufficient. Each closing bracket must match the most recent unmatched opening bracket, which is what a stack tracks.",
  },
  {
    id: "mc-stack-postfix-order",
    concept_id: "stack-expressions",
    title: "Postfix operators may be applied in reading order to all operands",
    explanation: "In postfix evaluation an operator pops exactly the two most recent values and pushes its result.",
  },
  {
    id: "mc-rec-implicit-stop",
    concept_id: "rec-base-case",
    title: "Recursion may be expected to stop on its own",
    explanation: "Without a reachable base case every call makes another call until the call stack runs out of space.",
  },
  {
    id: "mc-rec-linear-calls",
    concept_id: "rec-call-tree",
    title: "Branching recursion may be assumed to make one call per level",
    explanation: "When a function calls itself twice, calls form a tree; the total number of calls can grow much faster than the input value.",
  },
];

export const QUESTIONS: MockQuestion[] = [
  // ───────────────────────────── Binary search ─────────────────────────────
  {
    id: "q-bs-01",
    topic_id: BS,
    concept_id: "bs-sorted-precondition",
    dimension: "recall",
    kind: "mcq",
    difficulty: "beginner",
    prompt: "Which property must a collection have for standard binary search to work correctly?",
    options: [
      { id: "a", text: "It is sorted (ordered by the search key)" },
      { id: "b", text: "It contains no duplicate values" },
      { id: "c", text: "Its length is a power of two" },
      { id: "d", text: "It is stored in a linked list" },
    ],
    answer: "a",
    misconception_by_option: { b: "mc-bs-unique" },
    expected_answer: "It is sorted (ordered by the search key)",
    explanation: "Binary search relies on order to discard half of the range after each comparison. Duplicates and length do not matter.",
  },
  {
    id: "q-bs-02",
    topic_id: BS,
    concept_id: "bs-halving",
    dimension: "recall",
    kind: "mcq",
    difficulty: "beginner",
    prompt: "Roughly how many comparisons does binary search need in the worst case on a sorted array of 1,000,000 elements?",
    options: [
      { id: "a", text: "About 20" },
      { id: "b", text: "About 1,000" },
      { id: "c", text: "About 500,000" },
      { id: "d", text: "About 1,000,000" },
    ],
    answer: "a",
    misconception_by_option: { c: "mc-bs-linear-cost", d: "mc-bs-linear-cost" },
    expected_answer: "About 20",
    explanation: "2²⁰ ≈ 1,048,576, so about 20 halvings reduce one million elements to one.",
  },
  {
    id: "q-bs-03",
    topic_id: BS,
    concept_id: "bs-boundaries",
    dimension: "comprehension",
    kind: "mcq",
    difficulty: "intermediate",
    prompt: "In this inclusive binary search, why is the update `lo = mid + 1` rather than `lo = mid`?",
    code_snippet: `lo, hi = 0, len(arr) - 1
while lo <= hi:
    mid = (lo + hi) // 2
    if arr[mid] == target:
        return mid
    elif arr[mid] < target:
        lo = mid + 1
    else:
        hi = mid - 1
return -1`,
    language: "python",
    options: [
      { id: "a", text: "arr[mid] has already been ruled out, so it can be excluded" },
      { id: "b", text: "It prevents integer overflow when computing mid" },
      { id: "c", text: "Python lists are indexed from 1" },
      { id: "d", text: "It rounds mid up to the next element" },
    ],
    answer: "a",
    misconception_by_option: { d: "mc-bs-midpoint-reuse", b: "mc-bs-midpoint-reuse" },
    expected_answer: "arr[mid] has already been ruled out, so it can be excluded",
    explanation: "After comparing arr[mid], that element cannot be the answer. Excluding it guarantees the range shrinks every iteration, so the loop terminates.",
  },
  {
    id: "q-bs-04",
    topic_id: BS,
    concept_id: "bs-halving",
    dimension: "comprehension",
    kind: "text",
    difficulty: "beginner",
    prompt: "A sorted array has 64 elements. At most how many elements can still be in the search range after 3 comparisons that do not find the target? Answer with a number.",
    answer: ["8"],
    expected_answer: "8",
    explanation: "Each unsuccessful comparison at most halves the range: 64 → 32 → 16 → 8.",
  },
  {
    id: "q-bs-05",
    topic_id: BS,
    concept_id: "bs-halving",
    dimension: "application",
    kind: "mcq",
    difficulty: "intermediate",
    prompt: "Using the inclusive search above (mid = (lo + hi) // 2), which indices are examined as `mid`, in order, when searching for 23?",
    code_snippet: `arr = [2, 5, 8, 12, 16, 23, 38, 56, 72, 91]
#      0  1  2   3   4   5   6   7   8   9`,
    language: "python",
    options: [
      { id: "a", text: "4, 7, 5" },
      { id: "b", text: "5, 7, 6" },
      { id: "c", text: "4, 6, 5" },
      { id: "d", text: "0, 1, 2, 3, 4, 5" },
    ],
    answer: "a",
    misconception_by_option: { d: "mc-bs-linear-cost" },
    expected_answer: "4, 7, 5",
    explanation: "mid = 4 (16 < 23, lo = 5); mid = 7 (56 > 23, hi = 6); mid = 5 (23 found).",
  },
  {
    id: "q-bs-06",
    topic_id: BS,
    concept_id: "bs-boundaries",
    dimension: "application",
    kind: "code",
    difficulty: "intermediate",
    prompt: "Write a function `first_at_least(arr, x)` that returns the index of the first element ≥ x in a sorted list, or len(arr) if none exists. Any language is fine.",
    language: "python",
    expected_answer: "A lower-bound search with lo = 0, hi = len(arr); while lo < hi: mid = (lo + hi) // 2; if arr[mid] < x: lo = mid + 1 else: hi = mid; return lo.",
    explanation: "A half-open range [lo, hi) with hi = mid keeps the candidate while still shrinking the range. Code answers are evaluated by the backend; the mock does not score them.",
  },
  {
    id: "q-bs-07",
    topic_id: BS,
    concept_id: "bs-answer-space",
    dimension: "transfer",
    kind: "mcq",
    difficulty: "advanced",
    disguised: true,
    prompt:
      "A shipping company must move a fixed list of parcels, in order, within D days. For any truck capacity C you can check in O(n) whether C is enough. Capacities range from 1 to 1,000,000,000. What is the most efficient way to find the smallest sufficient capacity?",
    options: [
      { id: "a", text: "Check every capacity from 1 upwards until one works" },
      { id: "b", text: "Repeatedly halve the capacity range, because if C works every larger capacity also works" },
      { id: "c", text: "Sort the parcels by weight and use the heaviest one" },
      { id: "d", text: "Use the average parcel weight multiplied by D" },
    ],
    answer: "b",
    misconception_by_option: { a: "mc-bs-answer-space", c: "mc-bs-answer-space" },
    expected_answer: "Repeatedly halve the capacity range, because if C works every larger capacity also works",
    explanation: "\"Capacity C is sufficient\" is monotonic in C, so binary search over the answer space needs about 30 checks instead of up to a billion.",
  },
  {
    id: "q-bs-08",
    topic_id: BS,
    concept_id: "bs-answer-space",
    dimension: "transfer",
    kind: "mcq",
    difficulty: "intermediate",
    disguised: true,
    prompt:
      "A project has 1,000 numbered builds. One build introduced a bug and every later build is also broken. Testing a build takes ten minutes. What is the fewest builds you must test, in the worst case, to find the first broken one?",
    options: [
      { id: "a", text: "10" },
      { id: "b", text: "32" },
      { id: "c", text: "500" },
      { id: "d", text: "1,000" },
    ],
    answer: "a",
    misconception_by_option: { c: "mc-bs-answer-space", d: "mc-bs-answer-space" },
    expected_answer: "10",
    explanation: "\"Broken\" flips once across the ordered builds, so halving finds the first broken build in ⌈log₂ 1000⌉ = 10 tests.",
  },
  // Retention variants (served by delayed reassessment only)
  {
    id: "q-bs-r1",
    topic_id: BS,
    concept_id: "bs-halving",
    dimension: "retention",
    kind: "mcq",
    difficulty: "beginner",
    retention_variant: true,
    prompt: "Roughly how many comparisons does binary search need in the worst case on a sorted array of 1,000 elements?",
    options: [
      { id: "a", text: "About 10" },
      { id: "b", text: "About 100" },
      { id: "c", text: "About 500" },
      { id: "d", text: "About 1,000" },
    ],
    answer: "a",
    misconception_by_option: { c: "mc-bs-linear-cost", d: "mc-bs-linear-cost" },
    expected_answer: "About 10",
    explanation: "2¹⁰ = 1,024, so about 10 halvings suffice.",
  },
  {
    id: "q-bs-r2",
    topic_id: BS,
    concept_id: "bs-boundaries",
    dimension: "retention",
    kind: "mcq",
    difficulty: "intermediate",
    retention_variant: true,
    prompt: "In an inclusive binary search (lo <= hi), arr[mid] is greater than the target. What should the next update be?",
    options: [
      { id: "a", text: "hi = mid - 1" },
      { id: "b", text: "hi = mid" },
      { id: "c", text: "lo = mid + 1" },
      { id: "d", text: "lo = mid" },
    ],
    answer: "a",
    misconception_by_option: { b: "mc-bs-midpoint-reuse" },
    expected_answer: "hi = mid - 1",
    explanation: "mid is ruled out and the target must lie to its left, so the inclusive upper bound becomes mid − 1.",
  },
  {
    id: "q-bs-r3",
    topic_id: BS,
    concept_id: "bs-answer-space",
    dimension: "retention",
    kind: "mcq",
    difficulty: "intermediate",
    retention_variant: true,
    disguised: true,
    prompt: "You need the smallest whole number x with x × x ≥ 2,000,000, and x is between 0 and 2,000,000. Which approach finds it with the fewest checks?",
    options: [
      { id: "a", text: "Try x = 0, 1, 2, … until x × x ≥ 2,000,000" },
      { id: "b", text: "Halve the range of x repeatedly, since x × x only increases" },
      { id: "c", text: "Sort the candidates and pick the median" },
      { id: "d", text: "Check only even values of x" },
    ],
    answer: "b",
    misconception_by_option: { a: "mc-bs-answer-space" },
    expected_answer: "Halve the range of x repeatedly, since x × x only increases",
    explanation: "x × x ≥ 2,000,000 is monotonic in x, so binary search on x needs about 21 checks.",
  },

  // ─────────────────────────────── Stacks ───────────────────────────────
  {
    id: "q-st-01",
    topic_id: ST,
    concept_id: "stack-lifo",
    dimension: "recall",
    kind: "mcq",
    difficulty: "beginner",
    prompt: "In which order does a stack remove items?",
    options: [
      { id: "a", text: "Last in, first out (LIFO)" },
      { id: "b", text: "First in, first out (FIFO)" },
      { id: "c", text: "Smallest value first" },
      { id: "d", text: "In random order" },
    ],
    answer: "a",
    misconception_by_option: { b: "mc-stack-fifo" },
    expected_answer: "Last in, first out (LIFO)",
    explanation: "pop() always removes the most recently pushed item.",
  },
  {
    id: "q-st-02",
    topic_id: ST,
    concept_id: "stack-lifo",
    dimension: "comprehension",
    kind: "text",
    difficulty: "beginner",
    prompt: "Starting from an empty stack: push 1, push 2, pop, push 3, push 4, pop, pop. Which value is on top now? Answer with a number.",
    answer: ["1"],
    expected_answer: "1",
    explanation: "[1] → [1,2] → [1] → [1,3] → [1,3,4] → [1,3] → [1]. The top is 1.",
  },
  {
    id: "q-st-03",
    topic_id: ST,
    concept_id: "stack-matching",
    dimension: "application",
    kind: "mcq",
    difficulty: "intermediate",
    prompt: "Is the string `([)]` correctly balanced?",
    options: [
      { id: "a", text: "Yes — it has two opening and two closing brackets" },
      { id: "b", text: "No — `]` arrives while `(` is the most recent unmatched opener" },
      { id: "c", text: "Yes — every bracket type appears exactly twice" },
      { id: "d", text: "No — strings cannot mix bracket types" },
    ],
    answer: "b",
    misconception_by_option: { a: "mc-stack-count-only", c: "mc-stack-count-only" },
    expected_answer: "No — `]` arrives while `(` is the most recent unmatched opener",
    explanation: "A stack holds [(, [ ] after reading `([`. The next `)` must match `[` on top, which fails.",
  },
  {
    id: "q-st-04",
    topic_id: ST,
    concept_id: "stack-lifo",
    dimension: "application",
    kind: "code",
    difficulty: "beginner",
    prompt: "Write a function that reverses a string using an explicit stack (not built-in reverse).",
    language: "python",
    expected_answer: "Push each character onto a list used as a stack, then pop until empty, appending each popped character to the result.",
    explanation: "Popping returns characters in reverse push order. Code answers are evaluated by the backend; the mock does not score them.",
  },
  {
    id: "q-st-05",
    topic_id: ST,
    concept_id: "stack-lifo",
    dimension: "transfer",
    kind: "mcq",
    difficulty: "beginner",
    disguised: true,
    prompt: "A text editor's Undo button should reverse the most recent edit first, then the one before it, and so on. Which structure fits the edit history best?",
    options: [
      { id: "a", text: "A queue" },
      { id: "b", text: "A stack" },
      { id: "c", text: "A hash set" },
      { id: "d", text: "A sorted array" },
    ],
    answer: "b",
    misconception_by_option: { a: "mc-stack-fifo" },
    expected_answer: "A stack",
    explanation: "Undo needs most-recent-first access: push each edit, pop to undo.",
  },
  {
    id: "q-st-06",
    topic_id: ST,
    concept_id: "stack-expressions",
    dimension: "transfer",
    kind: "mcq",
    difficulty: "intermediate",
    disguised: true,
    prompt: "A calculator reads `3 4 + 2 *` from left to right. Numbers are put aside; each operator combines the two most recently put-aside numbers and puts the result aside. What is the final result?",
    options: [
      { id: "a", text: "14" },
      { id: "b", text: "11" },
      { id: "c", text: "10" },
      { id: "d", text: "24" },
    ],
    answer: "a",
    misconception_by_option: { b: "mc-stack-postfix-order", d: "mc-stack-postfix-order" },
    expected_answer: "14",
    explanation: "3, 4 → + → 7; 7, 2 → * → 14. This is postfix evaluation with a stack.",
  },
  {
    id: "q-st-r1",
    topic_id: ST,
    concept_id: "stack-lifo",
    dimension: "retention",
    kind: "text",
    difficulty: "beginner",
    retention_variant: true,
    prompt: "Starting from an empty stack: push 5, push 6, push 7, pop, push 8, pop, pop. Which value is on top now? Answer with a number.",
    answer: ["5"],
    expected_answer: "5",
    explanation: "[5,6,7] → [5,6] → [5,6,8] → [5,6] → [5]. The top is 5.",
  },
  {
    id: "q-st-r2",
    topic_id: ST,
    concept_id: "stack-matching",
    dimension: "retention",
    kind: "mcq",
    difficulty: "intermediate",
    retention_variant: true,
    disguised: true,
    prompt: "An HTML checker reads `<b><i></b></i>`. Each closing tag must close the most recently opened unclosed tag. Is the markup valid?",
    options: [
      { id: "a", text: "Yes — every tag is opened and closed once" },
      { id: "b", text: "No — `</b>` arrives while `<i>` is the most recent open tag" },
    ],
    answer: "b",
    misconception_by_option: { a: "mc-stack-count-only" },
    expected_answer: "No — `</b>` arrives while `<i>` is the most recent open tag",
    explanation: "This is bracket matching with tags: a stack of open tags shows `<i>` on top when `</b>` arrives.",
  },

  // ────────────────────────────── Recursion ──────────────────────────────
  {
    id: "q-rc-01",
    topic_id: RC,
    concept_id: "rec-base-case",
    dimension: "recall",
    kind: "mcq",
    difficulty: "beginner",
    prompt: "What is the main purpose of a base case in a recursive function?",
    options: [
      { id: "a", text: "It stops further recursive calls" },
      { id: "b", text: "It makes the function run faster" },
      { id: "c", text: "It must be the first line of every function" },
      { id: "d", text: "It handles invalid input errors" },
    ],
    answer: "a",
    misconception_by_option: { b: "mc-rec-implicit-stop" },
    expected_answer: "It stops further recursive calls",
    explanation: "The base case returns without recursing, so the chain of calls ends.",
  },
  {
    id: "q-rc-02",
    topic_id: RC,
    concept_id: "rec-call-stack",
    dimension: "comprehension",
    kind: "text",
    difficulty: "beginner",
    prompt: "What does f(4) return? Answer with a number.",
    code_snippet: `def f(n):
    if n == 0:
        return 0
    return n + f(n - 1)`,
    language: "python",
    answer: ["10"],
    expected_answer: "10",
    explanation: "f(4) = 4 + 3 + 2 + 1 + 0 = 10; each call waits on the stack for the next to return.",
  },
  {
    id: "q-rc-03",
    topic_id: RC,
    concept_id: "rec-base-case",
    dimension: "comprehension",
    kind: "mcq",
    difficulty: "intermediate",
    prompt: "What happens when this function is called with a positive n?",
    code_snippet: `def count_down(n):
    print(n)
    count_down(n - 1)`,
    language: "python",
    options: [
      { id: "a", text: "It eventually fails because the call stack runs out of space" },
      { id: "b", text: "It stops after printing 0" },
      { id: "c", text: "It fails to compile" },
      { id: "d", text: "It loops forever without using extra memory" },
    ],
    answer: "a",
    misconception_by_option: { b: "mc-rec-implicit-stop", d: "mc-rec-implicit-stop" },
    expected_answer: "It eventually fails because the call stack runs out of space",
    explanation: "With no base case each call adds a stack frame. In Python this raises RecursionError.",
  },
  {
    id: "q-rc-04",
    topic_id: RC,
    concept_id: "rec-call-tree",
    dimension: "application",
    kind: "mcq",
    difficulty: "intermediate",
    prompt: "How many times is `fib` called in total (including the first call) when evaluating fib(5)?",
    code_snippet: `def fib(n):
    if n < 2:
        return n
    return fib(n - 1) + fib(n - 2)`,
    language: "python",
    options: [
      { id: "a", text: "5" },
      { id: "b", text: "8" },
      { id: "c", text: "15" },
      { id: "d", text: "25" },
    ],
    answer: "c",
    misconception_by_option: { a: "mc-rec-linear-calls", b: "mc-rec-linear-calls" },
    expected_answer: "15",
    explanation: "calls(n) = 1 + calls(n−1) + calls(n−2) with calls(0) = calls(1) = 1, giving 1, 1, 3, 5, 9, 15.",
  },
  {
    id: "q-rc-05",
    topic_id: RC,
    concept_id: "rec-base-case",
    dimension: "application",
    kind: "code",
    difficulty: "beginner",
    prompt: "Write a recursive function that returns the sum of a list of numbers, without loops.",
    language: "python",
    expected_answer: "def total(xs): return 0 if not xs else xs[0] + total(xs[1:])",
    explanation: "The empty list is the base case; each call handles one element. Code answers are evaluated by the backend; the mock does not score them.",
  },
  {
    id: "q-rc-06",
    topic_id: RC,
    concept_id: "rec-call-stack",
    dimension: "transfer",
    kind: "mcq",
    difficulty: "intermediate",
    disguised: true,
    prompt: "A folder can contain files and other folders, nested to any depth. What is the most natural way to compute a folder's total size?",
    options: [
      { id: "a", text: "Add the sizes of files directly inside it only" },
      { id: "b", text: "For each item: add a file's size, or apply the same procedure to a subfolder and add its result" },
      { id: "c", text: "Sort all items by size and add the largest" },
      { id: "d", text: "Count the items and multiply by an average size" },
    ],
    answer: "b",
    misconception_by_option: { a: "mc-rec-implicit-stop" },
    expected_answer: "For each item: add a file's size, or apply the same procedure to a subfolder and add its result",
    explanation: "This is recursion on a tree: files are the base case and each subfolder is a smaller instance of the same problem.",
  },
  {
    id: "q-rc-r1",
    topic_id: RC,
    concept_id: "rec-call-stack",
    dimension: "retention",
    kind: "text",
    difficulty: "beginner",
    retention_variant: true,
    prompt: "What does g(4) return? Answer with a number.",
    code_snippet: `def g(n):
    if n <= 1:
        return 1
    return n * g(n - 1)`,
    language: "python",
    answer: ["24"],
    expected_answer: "24",
    explanation: "g(4) = 4 × 3 × 2 × 1 = 24.",
  },
  {
    id: "q-rc-r2",
    topic_id: RC,
    concept_id: "rec-call-tree",
    dimension: "retention",
    kind: "mcq",
    difficulty: "intermediate",
    retention_variant: true,
    prompt: "Using the same naive `fib`, how many calls in total does fib(4) make (including the first)?",
    code_snippet: `def fib(n):
    if n < 2:
        return n
    return fib(n - 1) + fib(n - 2)`,
    language: "python",
    options: [
      { id: "a", text: "4" },
      { id: "b", text: "5" },
      { id: "c", text: "9" },
      { id: "d", text: "16" },
    ],
    answer: "c",
    misconception_by_option: { a: "mc-rec-linear-calls", b: "mc-rec-linear-calls" },
    expected_answer: "9",
    explanation: "calls(4) = 1 + calls(3) + calls(2) = 1 + 5 + 3 = 9.",
  },
];

/** Practice recommendations offered for a concept with observed gaps. */
export const PRACTICE_COPY: Record<ID, { title: string; description: string }> = {
  "bs-sorted-precondition": { title: "Practise: when binary search applies", description: "Short questions on the ordering requirement, including arrays with duplicates." },
  "bs-halving": { title: "Practise: tracing the halving steps", description: "Trace lo, hi and mid by hand on small arrays and estimate step counts." },
  "bs-boundaries": { title: "Practise: boundary updates", description: "Work through mid ± 1 updates and half-open ranges to avoid off-by-one errors." },
  "bs-answer-space": { title: "Practise: recognising hidden binary searches", description: "Problems where the sorted 'array' is a range of possible answers." },
  "stack-lifo": { title: "Practise: stack operation traces", description: "Follow push and pop sequences and map real situations to LIFO order." },
  "stack-matching": { title: "Practise: bracket and tag matching", description: "Decide balance by tracking the most recent unmatched opener." },
  "stack-expressions": { title: "Practise: postfix evaluation", description: "Evaluate postfix expressions step by step with a stack." },
  "rec-base-case": { title: "Practise: designing base cases", description: "Identify when recursion stops and what happens without a base case." },
  "rec-call-stack": { title: "Practise: tracing the call stack", description: "Trace how recursive calls wait on each other and return values." },
  "rec-call-tree": { title: "Practise: counting recursive calls", description: "Draw recursion trees and count calls for branching recursion." },
};
