import { QuizDeck } from '../types/quiz';

export const SAMPLE_DECKS: QuizDeck[] = [
  {
    id: 'deck-ds01-variables',
    title: 'DS-01: Variables, Memory Lifecycle & 1LL Overflow Trick',
    sourceSummary: 'Directly from Atharv\'s C++ placement revision notes. Covers string name = "Atharv"; 4 parts + semicolon, allocation vs init, and safe OA overflow habits.',
    createdAt: '2026-11-15T10:00:00.000Z',
    questions: [
      {
        id: 1,
        tag: 'DEF',
        question: 'In Atharv\'s canonical line `string name = "Atharv";`, which component represents the labeled memory container whose runtime value can mutate?',
        options: [
          'string (Data Type)',
          'name (Variable Identifier)',
          '= (Assignment Operator)',
          '"Atharv" (Literal Constant)'
        ],
        correct_index: 1,
        recommended_seconds: 30,
        explanation: '`name` is the variable identifier—the allocated box with a label in memory. In DSA, common workhorse variables are temp, res, ans, and loop counters i/j.',
        trick_hint: 'The 4 parts: Type specifies box shape; Name labels the box; = is the action of putting inside; "Atharv" is the literal cargo.'
      },
      {
        id: 2,
        tag: 'IMP',
        question: 'What is the precise cognitive difference between `string name;` and `string name = "Atharv";`?',
        options: [
          'First initializes to empty string; second allocates memory on heap only',
          'First is Declaration only (box allocated); second is Declaration + Initialization (box allocated & loaded)',
          'There is no difference in modern C++20 compilers',
          'First is a pointer reference; second creates an immutable rvalue'
        ],
        correct_index: 1,
        recommended_seconds: 40,
        explanation: 'Declaration (`string name;`) reserves the box without an initial value (or leaves primitives holding garbage). Initialization (`= "Atharv"`) loads the cargo at the exact moment of creation.',
        trick_hint: 'Declaration = Buying the container. Initialization = Filling it on day one.'
      },
      {
        id: 3,
        tag: 'TRICK',
        question: 'During a competitive Online Assessment (OA), you must multiply two 32-bit integers `int a = 1000000; int b = 1000000;`. Why does `long long prod = a * b;` fail?',
        options: [
          'C++ cannot implicitly promote 32-bit results to 64-bit storage variables',
          'The multiplication happens in 32-bit integer registers first and overflows BEFORE the assignment to long long',
          'Variable `prod` must be declared as `unsigned long long` to avoid sign bit flipping',
          'The compiler rejects the statement with a type-mismatch compilation error'
        ],
        correct_index: 1,
        recommended_seconds: 45,
        explanation: 'In C++, `a * b` evaluates using the operand type (`int` * `int` -> `int`). Since 10^12 > 2*10^9, 32-bit overflow occurs first. Casting or assigning to `long long` afterwards is useless because the garbage result is already produced.',
        trick_hint: 'Atharv\'s Safe OA Habit: ALWAYS prefix with `1LL * a * b`. The `1LL` forces the ALU to execute the multiplication in 64-bit space from step one!'
      },
      {
        id: 4,
        tag: 'CONCEPT',
        question: 'In C++ conditional logic, what is the fundamental conceptual difference between `=` and `==`?',
        options: [
          '`=` is an expression; `==` is a preprocessor macro',
          '`=` is an action (put cargo inside); `==` is a question (do both containers hold the same cargo?)',
          '`=` only works on primitive types; `==` is reserved for object operator overloads',
          '`=` checks memory addresses; `==` checks value equality'
        ],
        correct_index: 1,
        recommended_seconds: 25,
        explanation: '`=` is an imperative command that alters memory state. `==` is an interrogative predicate that returns a boolean `true`/`false` without mutating the operands.',
        trick_hint: '= is DO. == is ASK.'
      },
      {
        id: 5,
        tag: 'IMP',
        question: 'Which 5 data types constitute Atharv\'s fundamental "workhorse types" for 95% of placement OA problems?',
        options: [
          'int, long long, vector<int>, string, bool',
          'short, float, double, char, map',
          'int, deque, priority_queue, bitset, tuple',
          'int, char*, void*, size_t, complex'
        ],
        correct_index: 0,
        recommended_seconds: 35,
        explanation: '`int`, `long long`, `vector<int>`, `string`, and `bool` cover virtually every core state, array manipulation, graph adjacency list, and dynamic programming memoization table.',
        trick_hint: 'Master these 5 until they become second nature before reaching for complex esoteric data structures.'
      }
    ]
  },
  {
    id: 'deck-ds02-time-complexity',
    title: 'DS-02: Time Complexity Growth & N=10 Sequence Rhythm',
    sourceSummary: 'Atharv\'s pedagogical notes on Big-O machine invariance, the N=10 sequence rhythm trick, and the 6 universal operations.',
    createdAt: '2026-11-15T11:00:00.000Z',
    questions: [
      {
        id: 1,
        tag: 'DEF',
        question: 'Why does Atharv strictly mandate: "Never define Time Complexity in seconds"?',
        options: [
          'Seconds cannot be measured accurately in browser JavaScript or WebAssembly',
          'Seconds depend on CPU clock speed, hardware architecture, and background OS processes, whereas Big-O measures growth rate of computational operations relative to input size N',
          'Big-O strictly measures auxiliary memory consumption rather than execution duration',
          'Seconds only apply to worst-case scenarios, while Big-O only measures amortized average cases'
        ],
        correct_index: 1,
        recommended_seconds: 35,
        explanation: 'Time complexity is machine-invariant: it describes the geometric shape of input size N vs how many fundamental steps execute, regardless of whether it runs on a supercomputer or a budget smartphone.',
        trick_hint: 'Time Complexity = Shape of N vs Number of Steps.'
      },
      {
        id: 2,
        tag: 'TRICK',
        question: 'What is Atharv\'s "N = 10 Sequence Rhythm Trick" to instantly visualize Big-O growth classes?',
        options: [
          'Substitute N = 10 into complexity formulas and recite: 1 – 3 – 10 – 30 – 100 – 1000 – 1024 – 3.6M aloud',
          'Divide the total array size by 10 to estimate the recursive stack depth',
          'Run a benchmark loop of 10 iterations on your machine before submitting your code',
          'Limit all brute force search candidates to subsets of size 10'
        ],
        correct_index: 0,
        recommended_seconds: 40,
        explanation: 'Evaluating each complexity at N=10 gives tangible numbers: O(1)=1, O(log N)≈3, O(N)=10, O(N log N)≈30, O(N^2)=100, O(N^3)=1000, O(2^N)=1024, O(N!)=3.6 Million!',
        trick_hint: 'One, Three, Ten, Thirty, Hundred, Thousand, One-K, 3.6 Million. Instant mental rebuild!'
      },
      {
        id: 3,
        tag: 'CONCEPT',
        question: 'Why does $O(\\log_2 N)$ equal approximately 3 steps when $N = 10$?',
        options: [
          'Because log base 10 of 10 is 1 multiplied by 3',
          'Because halving 10 repeatedly: 10 -> 5 -> 2.5 -> 1.25 takes between 3 and 4 cuts (2^3 = 8, 2^4 = 16)',
          'Because binary search in C++ checks three middle elements simultaneously',
          'Because logarithmic curves always have a slope of 0.33 at the origin'
        ],
        correct_index: 1,
        recommended_seconds: 45,
        explanation: 'Binary logarithm asks: "How many times can you divide N by 2 until you reach 1?" For 10: 10/2=5 (step 1), 5/2=2 (step 2), 2/2=1 (step 3). 3 halving cuts!',
        trick_hint: 'O(log N) is the math of cutting a cake in half until only a crumb remains.'
      },
      {
        id: 4,
        tag: 'IMP',
        question: 'Which of the following represents Atharv\'s 6 Universal Data Structure Operations Decoder?',
        options: [
          'Read, Visit, Add, Remove, Find, Arrange',
          'Push, Pop, Peek, Enqueue, Dequeue, Clear',
          'Insert, Delete, Update, Select, Join, Group',
          'Allocate, Realloc, Free, Malloc, Memcpy, Memset'
        ],
        correct_index: 0,
        recommended_seconds: 40,
        explanation: 'Every data structure in computer science (arrays, linked lists, trees, graphs, heaps) fundamentally exists to perform one of these 6 operations: Read (by index), Visit (traverse all), Add (insert), Remove (delete), Find (search), Arrange (sort/reorder).',
        trick_hint: 'When studying any new DS, ask: "How does it perform the 6: Read, Visit, Add, Remove, Find, Arrange?"'
      },
      {
        id: 5,
        tag: 'TRICK',
        question: 'If an OA problem has input constraint $N \\le 10^5$ and a 1.0-second time limit, which time complexity will safely pass without Time Limit Exceeded (TLE)?',
        options: [
          '$O(N^2)$ (takes $\\approx 10^{10}$ operations)',
          '$O(N \\log N)$ or $O(N)$ (takes $\\approx 1.7 \\times 10^6$ or $10^5$ operations)',
          '$O(2^N)$ (takes $\\approx 10^{30000}$ operations)',
          '$O(N^3)$ (takes $\\approx 10^{15}$ operations)'
        ],
        correct_index: 1,
        recommended_seconds: 40,
        explanation: 'In modern competitive programming, ~10^8 operations take ~1.0 second. For N=10^5, N log2(N) ≈ 10^5 * 17 ≈ 1.7*10^6 ops, comfortably within limits. N^2 is 10^10 ops (~100 seconds = TLE).',
        trick_hint: 'The 10^8 Rule: Your code can do roughly 100 Million basic ops per second. N=10^5 requires O(N) or O(N log N).'
      }
    ]
  },
  {
    id: 'deck-oop-polymorphism',
    title: 'Core OOP: Polymorphism, VTables & Diamond Inheritance',
    sourceSummary: 'Essential interview traps in Object-Oriented Programming: Virtual Destructors, VTable mechanisms, and Virtual Base Classes.',
    createdAt: '2026-11-15T12:00:00.000Z',
    questions: [
      {
        id: 1,
        tag: 'IMP',
        question: 'Why MUST a base class destructor always be declared `virtual` if derived classes are deleted via base pointers (`Base* ptr = new Derived(); delete ptr;`)?',
        options: [
          'To prevent memory leaks by ensuring the Derived class destructor executes before the Base destructor',
          'Virtual destructors allow derived classes to allocate memory on the stack instead of heap',
          'It is a mandatory syntax requirement in C++ that causes compilation failure if omitted',
          'To allow the base class to access private member variables of the derived instance'
        ],
        correct_index: 0,
        recommended_seconds: 50,
        explanation: 'Without a virtual destructor, `delete ptr;` performs early static binding calling only `~Base()`. Any dynamic memory allocated inside `Derived` is leaked! A virtual destructor triggers late binding through the VTable.',
        trick_hint: 'Always make your Base destructor virtual if anyone might delete a derived object through a base pointer.'
      },
      {
        id: 2,
        tag: 'DEF',
        question: 'What is the internal mechanism C++ compilers construct to achieve runtime (dynamic) polymorphism?',
        options: [
          'Thread local storage registers',
          'A VTable (Virtual Method Table) per class and a hidden `_vptr` pointer per object instance',
          'A global hash map mapping function string names to instruction addresses',
          'Dynamic byte-code JIT compilation similar to Java JVM'
        ],
        correct_index: 1,
        recommended_seconds: 45,
        explanation: 'For any class with virtual functions, the compiler creates a static array of function pointers called the VTable. Each instance gets a hidden `_vptr` pointing to its class\'s VTable, resolving calls at runtime.',
        trick_hint: 'VTable = The class directory. _vptr = The business card inside every instance pointing to the directory.'
      },
      {
        id: 3,
        tag: 'TRICK',
        question: 'In C++ multiple inheritance, how does the "Diamond Problem" (ambiguous copies of the top base class) get resolved cleanly?',
        options: [
          'By using the `friend` access specifier on all derived classes',
          'By using `virtual inheritance` (`class B : virtual public A`) so only one shared subobject of A exists',
          'By overriding the `main` entry point with a custom linker script',
          'By compiling with the `-fno-multiple-inheritance` flag'
        ],
        correct_index: 1,
        recommended_seconds: 45,
        explanation: 'Virtual inheritance (`virtual public Base`) instructs the compiler to share a single common instance of the grandparent class across both parent branches, preventing duplicate data and ambiguity.',
        trick_hint: 'Diamond solved by "virtual" in the inheritance declaration of the two middle branches.'
      },
      {
        id: 4,
        tag: 'CONCEPT',
        question: 'What is the critical difference between a Shallow Copy and a Deep Copy for an object holding dynamic heap pointers?',
        options: [
          'Shallow copy uses memcpy; deep copy is only possible through JSON serialization',
          'Shallow copy copies only the memory address (causing double-free on destruction); Deep copy allocates fresh heap memory and duplicates the content',
          'Shallow copy is for primitive types; Deep copy is only for STL containers',
          'Shallow copy is faster and completely safe for heap arrays'
        ],
        correct_index: 1,
        recommended_seconds: 40,
        explanation: 'Default copy constructors perform shallow member-wise copying. If an object owns `int* data`, both copies point to the exact same heap memory block. When both destructors run, the program crashes with a "double-free" corruption error.',
        trick_hint: 'Shallow copy = Sharing the same key to one locker. Deep copy = Buying a new locker and duplicating the contents.'
      }
    ]
  }
];

export const SAMPLE_RAW_NOTES: { title: string; notes: string }[] = [
  {
    title: 'DS-01: Variables, Memory & 1LL Habit (Atharv\'s Notes)',
    notes: `[DEF] Variable Declaration vs Initialization:
Declaration string name; reserves the memory box. Initialization string name = "Atharv"; reserves and puts cargo inside immediately.

[IMP] 4 Parts of a C++ Statement:
1. Type (string) specifies box shape and constraints.
2. Name (name) is the labeled handle we modify at runtime.
3. = is an ACTION (put cargo inside). == is a QUESTION (are they equal?).
4. Literal ("Atharv") is the direct constant.
5. Semicolon terminates the statement.

[TRICK] The 1LL Integer Overflow Habit:
When multiplying two 32-bit ints in competitive programming (e.g. 10^6 * 10^6 = 10^12):
long long prod = a * b; // BUG! Multiplies in 32-bit registers first, overflows to negative garbage before assignment.
long long prod = 1LL * a * b; // SAFE OA HABIT! 1LL promotes the ALU calculation to 64-bit immediately.

[IMP] The 5 Workhorse Types:
In 95% of placement problems, stick to: int, long long, vector<int>, string, bool.`
  },
  {
    title: 'DS-02: Big-O Machine Invariance & N=10 Rhythm',
    notes: `[DEF] Time Complexity Machine Invariance:
Never define time complexity in seconds! Seconds depend on your laptop hardware, thermal throttling, and background CPU load.
Time complexity is the geometric shape of N (how many items you are holding) vs the number of computational steps.

[TRICK] The N=10 Sequence Rhythm Trick:
Plug N = 10 into every standard Big-O formula to build instant physical intuition:
O(1) -> 1 (One)
O(log N) -> ~3 (Three) [Halving 10 repeatedly takes ~3 cuts: 10 -> 5 -> 2.5 -> 1]
O(N) -> 10 (Ten)
O(N log N) -> ~30 (Thirty)
O(N^2) -> 100 (Hundred)
O(N^3) -> 1000 (Thousand)
O(2^N) -> 1024 (One-K)
O(N!) -> 3.6 Million!
Recite aloud: 1 - 3 - 10 - 30 - 100 - 1000 - 1024 - 3.6M.

[IMP] The 6 Universal Operations:
Every data structure on earth exists to do 6 things:
1. Read (by index)
2. Visit (traverse elements)
3. Add (insert)
4. Remove (delete)
5. Find (search)
6. Arrange (sort/reorder)

[TRICK] 10^8 Operations per Second Rule:
In Online Assessments, assume ~10^8 operations per second. If N = 10^5, an O(N^2) solution (10^10 steps) will TLE (take ~100s). You must use O(N) or O(N log N).`
  }
];
