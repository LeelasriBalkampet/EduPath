require('dotenv').config();

// ---------- Gemini SDK Setup ----------
const { GoogleGenerativeAI } = require('@google/generative-ai');

const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';

// ---------- Groq Helper with Model Fallback ----------
const callGroq = async (prompt) => {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) throw new Error('GROQ_API_KEY is not defined');

    const models = [
        'openai/gpt-oss-120b',
        'openai/gpt-oss-20b',
        'qwen/qwen3.8-27b',
        'llama-3.3-70b-versatile',
        'llama-3.1-8b-instant'
    ];
    let lastError = null;

    for (const model of models) {
        try {
            const response = await fetch(GROQ_API_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${apiKey}`
                },
                body: JSON.stringify({
                    model,
                    messages: [{ role: 'user', content: prompt }],
                    temperature: 0.7,
                    max_tokens: 2048
                })
            });

            if (!response.ok) {
                const err = await response.json().catch(() => ({}));
                throw new Error(`Groq [${model}]: ${err.error?.message || response.statusText}`);
            }

            const data = await response.json();
            const reply = data.choices?.[0]?.message?.content;
            if (reply) return reply;
        } catch (err) {
            lastError = err;
            console.warn(`⚠️ Groq model ${model} failed:`, err.message?.substring(0, 100));
        }
    }

    throw lastError || new Error('All Groq models failed');
};

// ---------- Gemini Helper with Model Fallback ----------
const callGemini = async (prompt) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error('GEMINI_API_KEY is not defined');

    const models = ['gemini-2.0-flash', 'gemini-1.5-flash', 'gemini-2.5-flash'];
    const genAI = new GoogleGenerativeAI(apiKey);
    let lastError = null;

    for (const modelName of models) {
        try {
            const model = genAI.getGenerativeModel({ model: modelName });
            const result = await model.generateContent(prompt);
            const text = result?.response?.text();
            if (text) return text;
        } catch (err) {
            lastError = err;
            console.warn(`⚠️ Gemini model ${modelName} failed:`, err.message?.substring(0, 100));
        }
    }

    throw lastError || new Error('All Gemini models failed');
};

// ---------- Unified AI Call (Groq -> Gemini -> Intelligent Fallback) ----------
const generateContent = async (prompt) => {
    // 1. Try Groq (Primary if key available - super fast)
    if (process.env.GROQ_API_KEY) {
        try {
            const text = await callGroq(prompt);
            console.log('🟡 Response from Groq AI');
            return text;
        } catch (groqErr) {
            console.warn('⚠️ Groq failed:', groqErr.message?.substring(0, 120));
        }
    }

    // 2. Try Gemini (Fallback)
    if (process.env.GEMINI_API_KEY) {
        try {
            const text = await callGemini(prompt);
            console.log('🟢 Response from Gemini AI');
            return text;
        } catch (geminiErr) {
            console.warn('⚠️ Gemini failed:', geminiErr.message?.substring(0, 120));
        }
    }

    throw new Error('All online AI providers failed or no API keys configured.');
};

// ---------- Built-in Educational Knowledge Base ----------
const EDUCATIONAL_KB = [
    {
        keywords: ['array', 'arrays', 'vector'],
        title: 'Array Data Structure',
        answers: {
            en: `### 📦 Arrays in Data Structures\n\n**Definition:** An array is a linear data structure that stores a collection of elements of the same data type in contiguous memory locations.\n\n**Key Characteristics:**\n- **Random Access:** You can access any element in $O(1)$ time using its index ($A[i]$).\n- **Contiguous Memory:** Elements are placed sequentially in memory.\n- **Fixed Size (Static Arrays):** Size must be specified at declaration (or dynamic arrays like \`vector\` in C++ or \`ArrayList\` in Java).\n\n**Time Complexity:**\n- Access: $O(1)$\n- Search: $O(n)$ (Linear Search) or $O(\\log n)$ if sorted (Binary Search)\n- Insertion: $O(n)$ (shifting elements), $O(1)$ at end\n- Deletion: $O(n)$ (shifting elements), $O(1)$ at end\n\n**Common Applications:** Buffer storage, matrices/tables, lookup tables, and building blocks for stacks, queues, and heaps.`,
            hi: `### 📦 ऐरे (Array) डेटा संरचना\n\n**परिभाषा:** ऐरे एक रैखिक (linear) डेटा संरचना है जो एक ही डेटा प्रकार के तत्वों को लगातार मेमोरी स्थानों में संग्रहीत करता है।\n\n**प्रमुख विशेषताएं:**\n- **सीधी पहुंच (Random Access):** इंडेक्स के द्वारा किसी भी तत्व को $O(1)$ समय में प्राप्त किया जा सकता है।\n- **समय जटिलता:**\n  - एक्सेस: $O(1)$\n  - सर्च: $O(n)$\n  - इंसर्शन/डिलीशन: $O(n)$`,
            te: `### 📦 అర్రే (Array) డేటా స్ట్రక్చర్\n\n**నిర్వచనం:** అర్రే అనేది ఒకే డేటా రకానికి చెందిన మూలకాలను మెమరీలో ఒకదాని పక్కన ఒకటి నిల్వ చేసే లీనియర్ డేటా నిర్మాణం.\n\n**ముఖ్య లక్షణాలు:**\n- ఇండెక్స్ ద్వారా ఏదైనా మూలకాన్ని $O(1)$ సమయంలో పొందవచ్చు.\n- శోధన (Search): $O(n)$\n- చేరిక / తొలగింపు: $O(n)$`
        }
    },
    {
        keywords: ['linked list', 'singly linked', 'doubly linked', 'node'],
        title: 'Linked List Data Structure',
        answers: {
            en: `### 🔗 Linked List Data Structure\n\n**Definition:** A linked list is a linear collection of data elements called **nodes**, where each node contains **data** and a **pointer/reference** to the next node.\n\n**Types:**\n1. **Singly Linked List:** Each node points to the next node.\n2. **Doubly Linked List:** Each node has pointers to both previous and next nodes.\n3. **Circular Linked List:** The last node points back to the first node.\n\n**Time Complexity:**\n- Access/Search: $O(n)$ (no random indexing)\n- Insertion at Head: $O(1)$\n- Insertion at Tail: $O(1)$ (with tail pointer), otherwise $O(n)$\n- Deletion at Head: $O(1)$\n\n**Arrays vs Linked Lists:**\n- Arrays have fast $O(1)$ access but fixed size and expensive insertions.\n- Linked lists have dynamic size and fast insertions/deletions at endpoints, but slow sequential access and memory overhead for pointers.`,
            hi: `### 🔗 लिंक्ड लिस्ट (Linked List)\n\n**परिभाषा:** लिंक्ड लिस्ट नोड्स (Nodes) का एक संग्रह है, जहां प्रत्येक नोड में डेटा और अगले नोड का एड्रेस (Pointer) होता है।\n\n- इंसर्शन (शुरुआत में): $O(1)$\n- एक्सेस: $O(n)$\n- डायनामिक साइज: रनटाइम पर मेमोरी बढ़ाई जा सकती है।`,
            te: `### 🔗 లింక్డ్ లిస్ట్ (Linked List)\n\n**నిర్వచనం:** లింక్డ్ లిస్ట్ అనేది నోడ్స్ (Nodes) యొక్క సమాహారం. ప్రతి నోడ్‌లో విలువ మరియు తర్వాతి నోడ్ యొక్క పాయింటర్ ఉంటాయి.\n\n- ప్రారంభంలో చేరిక: $O(1)$\n- యాక్సెస్: $O(n)$`
        }
    },
    {
        keywords: ['stack', 'lifo'],
        title: 'Stack Data Structure',
        answers: {
            en: `### 📚 Stack Data Structure\n\n**Principle:** **LIFO** (Last In, First Out) — the last element added is the first one removed.\n\n**Primary Operations:**\n- \`push(x)\`: Add element $x$ to top — $O(1)$\n- \`pop()\`: Remove and return top element — $O(1)$\n- \`peek()\` / \`top()\`: View top element without removing — $O(1)$\n- \`isEmpty()\`: Check if stack is empty — $O(1)$\n\n**Applications:**\n- Function call management (Recursion Call Stack)\n- Undo/Redo operations in editors\n- Balanced parentheses validation: \`{[()]}\`\n- Expression evaluation (Infix to Postfix conversion)\n- Monotonic Stack for next greater element problems.`,
            hi: `### 📚 स्टैक (Stack)\n\n**सिद्धांत:** **LIFO (Last In, First Out)** - जो तत्व अंत में आता है, वह सबसे पहले बाहर निकलता है।\n\n- पुश (Push): $O(1)$\n- पॉप (Pop): $O(1)$\n- पीक (Peek): $O(1)\n\n**उपयोग:** रिकर्सन कॉल स्टैक, ब्रैकेट्स वैलिडेशन, पूर्ववत (Undo) ऑपरेशन।`,
            te: `### 📚 స్టాక్ (Stack)\n\n**సూత్రం:** **LIFO (Last In, First Out)** - చివరగా వచ్చిన అంశం ముందుగా బయటకు వస్తుంది.\n\n- పుష్ (Push): $O(1)$\n- పాప్ (Pop): $O(1)\n- రికర్షన్ మరియు బ్రౌజర్ బ్యాక్ బటన్ లలో ఉపయోగిస్తారు.`
        }
    },
    {
        keywords: ['queue', 'fifo', 'deque', 'circular queue'],
        title: 'Queue Data Structure',
        answers: {
            en: `### 🚶 Queue Data Structure\n\n**Principle:** **FIFO** (First In, First Out) — the first element enqueued is the first to be dequeued.\n\n**Primary Operations:**\n- \`enqueue(x)\`: Insert element at rear/tail — $O(1)$\n- \`dequeue()\`: Remove element from front/head — $O(1)$\n- \`front()\`: Inspect front element — $O(1)$\n\n**Types:**\n- Simple Queue, Circular Queue, Deque (Double-ended Queue), Priority Queue (Heap).\n\n**Applications:** CPU task scheduling, print spoolers, Breadth-First Search (BFS) graph traversal, asynchronous message queues (RabbitMQ, Kafka).`,
            hi: `### 🚶 क्यू (Queue)\n\n**सिद्धांत:** **FIFO (First In, First Out)** - जो पहले आएगा, वह पहले जाएगा।\n\n- एनक्यू (Enqueue): $O(1)$\n- डीक्यू (Dequeue): $O(1)\n\n**उपयोग:** सीपीयू शेड्यूलिंग, BFS ग्राफ ट्रैवर्सल।`,
            te: `### 🚶 క్యూ (Queue)\n\n**సూత్రం:** **FIFO (First In, First Out)** - మొదట వచ్చిన అంశం మొదట బయటకు వెళ్తుంది.\n\n- చేరిక మరియు తొలగింపు $O(1)$ సమయంలో జరుగుతాయి.`
        }
    },
    {
        keywords: ['binary search', 'search'],
        title: 'Binary Search Algorithm',
        answers: {
            en: `### 🎯 Binary Search Algorithm\n\n**Pre-requisite:** The input array must be **sorted**.\n\n**Core Intuition:** Divide and Conquer. Look at the middle element:\n- If \`arr[mid] == target\`, return \`mid\`.\n- If \`arr[mid] < target\`, search the right half (\`low = mid + 1\`).\n- If \`arr[mid] > target\`, search the left half (\`high = mid - 1\`).\n\n**Time Complexity:**\n- Best: $O(1)$\n- Worst/Average: $O(\\log n)$\n- Space Complexity: $O(1)$ iterative, $O(\\log n)$ recursive.\n\n**Avoid Overflow Tip:** Compute mid as \`low + Math.floor((high - low) / 2)\` instead of \`(low + high) / 2\`.`,
            hi: `### 🎯 बाइनरी सर्च (Binary Search)\n\n**शर्त:** ऐरे सॉर्टेड (Sorted) होना चाहिए।\n\n- हर कदम पर सर्च स्पेस आधा हो जाता है।\n- **समय जटिलता:** $O(\\log n)$\n- **स्पेस जटिलता:** $O(1)$ (Iterative)`,
            te: `### 🎯 బైనరీ సెర్చ్ (Binary Search)\n\n**నిబంధన:** అర్రే తప్పనిసరిగా క్రమబద్ధీకరించబడి (Sorted) ఉండాలి.\n\n- ప్రతి దశలో వెతుకులాట పరిధి సగానికి తగ్గుతుంది.\n- **టైమ్ కాంప్లెక్సిటీ:** $O(\\log n)$`
        }
    },
    {
        keywords: ['tree', 'binary tree', 'bst', 'binary search tree'],
        title: 'Trees and Binary Search Trees',
        answers: {
            en: `### 🌲 Tree & Binary Search Tree (BST)\n\n**Binary Tree:** A hierarchical structure where each node has at most 2 children: Left and Right.\n\n**Binary Search Tree (BST) Property:**\n- All nodes in the left subtree have values **strictly less** than the root.\n- All nodes in the right subtree have values **strictly greater** than the root.\n- Inorder traversal of a BST always yields values in **sorted ascending order**.\n\n**Complexity (BST):**\n- Search / Insert / Delete: $O(h)$ where $h$ is tree height ($O(\\log n)$ balanced, $O(n)$ skewed).\n- Self-balancing trees (AVL, Red-Black Trees) guarantee $O(\\log n)$ worst-case height.`,
            hi: `### 🌲 बाइनरी सर्च ट्री (BST)\n\n- बायां नोड < मूल नोड < दायां नोड।\n- इन-ऑर्डर ट्रैवर्सल हमेशा सॉर्टेड डेटा देता है।\n- संतुलित ट्री में सर्च, इंसर्ट, डिलीट: $O(\\log n)$।`,
            te: `### 🌲 బైనరీ సెర్చ్ ట్రీ (BST)\n\n- ఎడమ నోడ్ < మూల నోడ్ < కుడి నోడ్.\n- ఇన్-ఆర్డర్ ట్రావర్సల్ ఎల్లప్పుడూ సార్ట్ చేయబడిన క్రమాన్ని ఇస్తుంది.\n- సెర్చ్ / ఇన్సర్ట్: $O(\\log n)$`
        }
    },
    {
        keywords: ['sort', 'sorting', 'quicksort', 'mergesort', 'bubble sort'],
        title: 'Sorting Algorithms',
        answers: {
            en: `### ⚡ Sorting Algorithms Overview\n\n1. **Merge Sort:**\n   - Technique: Divide & Conquer.\n   - Time: $O(n \\log n)$ guaranteed in all cases (Best, Avg, Worst).\n   - Space: $O(n)$ auxiliary array. Stable sorting algorithm.\n\n2. **Quick Sort:**\n   - Technique: Partitioning around a pivot.\n   - Time: $O(n \\log n)$ average, $O(n^2)$ worst (mitigated by randomized pivot).\n   - Space: $O(\\log n)$ stack space. In-place, cache-friendly.\n\n3. **Heap Sort:** $O(n \\log n)$ time, $O(1)$ space, not stable.\n\n4. **Bubble / Insertion / Selection Sort:** $O(n^2)$ time. Insertion sort is $O(n)$ for nearly-sorted data.`,
            hi: `### ⚡ सॉर्टिंग एल्गोरिदम\n\n1. **मर्ज सॉर्ट (Merge Sort):** $O(n \\log n)$ हमेशा, स्थिर (Stable).\n2. **क्विक सॉर्ट (Quick Sort):** $O(n \\log n)$ औसतन, इन-प्लेस.\n3. **बबल/इंसर्शन सॉर्ट:** $O(n^2)$`,
            te: `### ⚡ సార్టింగ్ అల్గారిథమ్స్\n\n1. **మెర్జ్ సార్ట్:** $O(n \\log n)$ స్థిరమైన సమయం.\n2. **క్విక్ సార్ట్:** సగటున $O(n \\log n)$, ఇన్-ప్లేస్ మెమరీ.`
        }
    },
    {
        keywords: ['graph', 'bfs', 'dfs', 'dijkstra'],
        title: 'Graphs & Graph Algorithms',
        answers: {
            en: `### 🕸️ Graph Data Structure & Algorithms\n\n**Definition:** A graph $G = (V, E)$ consists of vertices (nodes) and edges (connections). Can be directed/undirected, weighted/unweighted, cyclic/acyclic.\n\n**Representations:**\n- **Adjacency List:** Space $O(V + E)$ — best for sparse graphs.\n- **Adjacency Matrix:** Space $O(V^2)$ — best for dense graphs, $O(1)$ edge checks.\n\n**Key Algorithms:**\n- **BFS (Breadth-First Search):** Uses a Queue. Finds shortest path in unweighted graphs. Time: $O(V + E)$.\n- **DFS (Depth-First Search):** Uses recursion/Stack. Useful for cycle detection, topological sort. Time: $O(V + E)$.\n- **Dijkstra's Algorithm:** Shortest path in non-negative weighted graphs using Min-Heap. Time: $O((V + E) \\log V)$.`,
            hi: `### 🕸️ ग्राफ डेटा संरचना\n\n- वर्टिसेस (V) और एजेस (E) का संग्रह।\n- **BFS:** क्यू (Queue) का उपयोग, सबसे छोटा रास्ता खोजने के लिए।\n- **DFS:** स्टैक या रिकर्सन का उपयोग, पाथ फाइंडिंग और साइकिल डिटेक्शन के लिए।\n- **डिजक्स्ट्रा:** वेटेड ग्राफ में शॉर्टेस्ट पाथ।`,
            te: `### 🕸️ గ్రాఫ్ డేటా స్ట్రక్చర్\n\n- వర్టిసెస్ మరియు ఎడ్జెస్ తో కూడిన నిర్మాణం.\n- **BFS:** క్యూ ఉపయోగిస్తుంది, $O(V + E)$.\n- **DFS:** స్టాక్ ఉపయోగిస్తుంది, $O(V + E)$.`
        }
    },
    {
        keywords: ['time complexity', 'space complexity', 'big o', 'complexity'],
        title: 'Time & Space Complexity (Big-O)',
        answers: {
            en: `### ⏱️ Time & Space Complexity (Big-O Notation)\n\nBig-O represents the upper bound (worst-case scenario) of how runtime or memory usage grows as input size $n$ increases.\n\n**Growth Order (Fastest to Slowest):**\n1. $O(1)$ — Constant time (array index access, hash map lookup)\n2. $O(\\log n)$ — Logarithmic time (Binary Search, balanced BST)\n3. $O(n)$ — Linear time (single loop scan)\n4. $O(n \\log n)$ — Linearithmic time (Merge Sort, Quick Sort)\n5. $O(n^2)$ — Quadratic time (nested loops, bubble sort)\n6. $O(2^n)$ — Exponential time (recursive Fibonacci, power set)\n7. $O(n!)$ — Factorial time (travelling salesman, permutations)`,
            hi: `### ⏱️ टाइम और स्पेस कॉम्प्लेक्सिटी (Big-O)\n\n- **$O(1)$:** सबसे तेज़ (कॉन्स्टेंट)\n- **$O(\\log n)$:** बाइनरी सर्च\n- **$O(n)$:** सिंगल लूप\n- **$O(n \\log n)$:** एफिशिएंट सॉर्टिंग (मर्ज सॉर्ट)\n- **$O(n^2)$:** नेस्टेड लूप्स`,
            te: `### ⏱️ టైమ్ కాంప్లెక్సిటీ (Big-O)\n\n- $O(1)$ < $O(\\log n)$ < $O(n)$ < $O(n \\log n)$ < $O(n^2)$ < $O(2^n)$`
        }
    },
    {
        keywords: ['hash table', 'hash map', 'hash', 'hashing'],
        title: 'Hash Tables and Hashing',
        answers: {
            en: `### 🔑 Hash Tables & Hash Maps\n\n**Concept:** Stores key-value pairs. Uses a **Hash Function** to map a key to an index in an underlying array.\n\n**Time Complexity:**\n- Average: $O(1)$ for Insert, Search, and Delete.\n- Worst Case: $O(n)$ (when all keys collide into the same bucket).\n\n**Collision Resolution Strategies:**\n1. **Separate Chaining:** Each bucket contains a linked list or balanced tree of entries.\n2. **Open Addressing:** Linear Probing, Quadratic Probing, or Double Hashing within the array.`,
            hi: `### 🔑 हैश टेबल (Hash Table)\n\n- की-वैल्यू पेयर (Key-Value) स्टोर करता है।\n- औसत सर्च, इंसर्ट, डिलीट: $O(1)$\n- कोलिजन हैंडलिंग: सेपरेट चेनिंग या ओपन एड्रेसिंग।`,
            te: `### 🔑 హ్యాష్ టేబుల్ (Hash Table)\n\n- కీ-వాల్యూ జతలను స్టోర్ చేస్తుంది. సగటు సమయం $O(1)$.`
        }
    },
    {
        keywords: ['recursion', 'backtracking', 'dynamic programming', 'dp'],
        title: 'Dynamic Programming & Recursion',
        answers: {
            en: `### 💡 Dynamic Programming & Recursion\n\n**Recursion:** A function calling itself to solve smaller subproblems with a defined **base condition**.\n\n**Dynamic Programming (DP):** An optimization technique for recursion with **overlapping subproblems** and **optimal substructure**.\n\n**Two Core Approaches:**\n1. **Memoization (Top-Down):** Recursion + caching calculated states in an array/map.\n2. **Tabulation (Bottom-Up):** Iteratively building solutions from base cases upwards.\n\n**Classic DP Problems:** 0/1 Knapsack, Longest Common Subsequence (LCS), Longest Increasing Subsequence (LIS), Coin Change, Matrix Chain Multiplication.`,
            hi: `### 💡 डायनामिक प्रोग्रामिंग (DP) और रिकर्सन\n\n- **रिकर्सन:** एक फ़ंक्शन जो खुद को कॉल करता है (बेस कंडीशन ज़रूरी है).\n- **DP:** रिकर्सन की जटिलता को कम करने के लिए सब-प्रॉब्लम के नतीजों को याद (Cache) रखना।\n- टॉप-डाउन (मेमोइज़ेशन) और बॉटम-अप (टेबुलेशन)।`,
            te: `### 💡 డైనమిక్ ప్రోగ్రామింగ్ (DP)\n\n- మునుపటి ఫలితాలను కాష్ చేయడం ద్వారా సమస్యను వేగంగా పరిష్కరించే పద్ధతి.`
        }
    }
];

// Helper to find best offline response
const getOfflineResponse = (message, language = 'en') => {
    const q = message.toLowerCase();

    for (const item of EDUCATIONAL_KB) {
        if (item.keywords.some(k => q.includes(k))) {
            return item.answers[language] || item.answers.en;
        }
    }

    // Default polite conversational & educational reply
    const defaultReplies = {
        en: `Hello! I am your **EduPath Smart Learning Assistant**. 🎓\n\nI can help you master Computer Science & Data Structures topics including:\n- **Data Structures:** Arrays, Linked Lists, Stacks, Queues, Trees, Graphs, Hash Tables\n- **Algorithms:** Binary Search, Sorting (Merge, Quick), Dynamic Programming, Recursion\n- **Theory:** Time & Space Complexity (Big-O Notation)\n\nAsk me any concept, for example: *"Explain binary search"*, *"How does a stack work?"*, or *"What is Big-O notation?"*!`,
        hi: `नमस्ते! मैं आपका **EduPath AI लर्निंग असिस्टेंट** हूँ। 🎓\n\nमैं डेटा संरचनाओं और एल्गोरिदम को सीखने में आपकी मदद कर सकता हूँ:\n- ऐरे, लिंक्ड लिस्ट, स्टैक, क्यू, ट्री, ग्राफ\n- बाइनरी सर्च, क्विक सॉर्ट, मर्ज सॉर्ट\n- टाइम और स्पेस कॉम्प्लेक्सिटी\n\nकृपया अपना प्रश्न पूछें, जैसे: *"बाइनरी सर्च क्या है?"* या *"स्टैक कैसे काम करता है?"*!`,
        te: `నమస్కారం! నేను మీ **EduPath AI లెర్నింగ్ అసిస్టెంట్**. 🎓\n\nనేను డేటా స్ట్రక్చర్స్ మరియు అల్గారిథమ్స్ నేర్చుకోవడంలో మీకు సహాయం చేయగలను:\n- అర్రేలు, లింక్డ్ లిస్ట్‌లు, స్టాక్‌లు, క్యూలు, ట్రీలు, గ్రాఫ్‌లు\n- బైనరీ సెర్చ్, సార్టింగ్ అల్గారిథమ్స్\n- టైమ్ కాంప్లెక్సిటీ\n\nమీరు ఏ ప్రశ్న అయినా అడగవచ్చు!`
    };

    return defaultReplies[language] || defaultReplies.en;
};

// ---------- Chat Response ----------
const getChatResponse = async (message, language = 'en', history = []) => {
    let historyContext = '';
    if (history && history.length > 0) {
        historyContext = "Recent conversation history:\n" +
            history.map(m => `${m.role === 'user' ? 'Student' : 'Tutor'}: ${m.content}`).join('\n') + "\n\n";
    }

    const langName = language === 'hi' ? 'Hindi' : language === 'te' ? 'Telugu' : 'English';
    const prompt = `You are an expert educational tutor. 
${historyContext}
The user is asking: "${message}".
Please provide a helpful, concise, well-formatted, and accurate explanation in ${langName}.
Use markdown with headings and bullet points where helpful.
While you specialize in Data Structures and Algorithms, you can assist with any academic, coding, or educational question.
Respond in ${langName}.`;

    try {
        return await generateContent(prompt);
    } catch (onlineError) {
        console.warn('⚠️ Falling back to built-in knowledge base:', onlineError.message);
        return getOfflineResponse(message, language);
    }
};

// ---------- Trusted URL Sanitizer ----------
// Maps any AI-generated URL to a known-working base URL for that domain.
// Prevents hallucinated deep paths (e.g. MIT OCW specific lecture paths) from causing 404/503 errors.
const TRUSTED_URL_MAP = {
    'geeksforgeeks.org':    'https://www.geeksforgeeks.org/data-structures/',
    'leetcode.com':         'https://leetcode.com/problemset/all/',
    'freecodecamp.org':     'https://www.freecodecamp.org/learn/',
    'youtube.com':          'https://www.youtube.com/@freecodecamp',
    'youtu.be':             'https://www.youtube.com/@freecodecamp',
    'neetcode.io':          'https://neetcode.io/roadmap',
    'visualgo.net':         'https://visualgo.net/en',
    'github.com':           'https://github.com/topics/data-structures',
    'hackerrank.com':       'https://www.hackerrank.com/domains/data-structures',
    'cs50.harvard.edu':     'https://cs50.harvard.edu/x/',
    'ocw.mit.edu':          'https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-fall-2011/',
    'coursera.org':         'https://www.coursera.org/learn/algorithms-part1',
    'edx.org':              'https://www.edx.org/learn/algorithms',
    'khanacademy.org':      'https://www.khanacademy.org/computing/computer-science/algorithms',
    'w3schools.com':        'https://www.w3schools.com/dsa/',
    'programiz.com':        'https://www.programiz.com/dsa',
    'javatpoint.com':       'https://www.javatpoint.com/data-structure-tutorial',
    'tutorialspoint.com':   'https://www.tutorialspoint.com/data_structures_algorithms/',
    'cp-algorithms.com':    'https://cp-algorithms.com/',
    'codeforces.com':       'https://codeforces.com/problemset',
    'codechef.com':         'https://www.codechef.com/practice',
    'interviewbit.com':     'https://www.interviewbit.com/courses/programming/',
    'algoexpert.io':        'https://www.algoexpert.io/questions'
};

const sanitizeUrl = (url) => {
    if (!url || typeof url !== 'string') return 'https://www.geeksforgeeks.org/data-structures/';
    try {
        const parsed = new URL(url);
        const hostname = parsed.hostname.replace(/^www\./, '');
        // Check if this hostname is in our trusted map
        for (const [domain, safeUrl] of Object.entries(TRUSTED_URL_MAP)) {
            if (hostname === domain || hostname.endsWith('.' + domain)) {
                return safeUrl;
            }
        }
        // If not a known domain, fall back to GeeksforGeeks
        console.warn(`⚠️ Untrusted URL from AI sanitized: ${url}`);
        return 'https://www.geeksforgeeks.org/data-structures/';
    } catch {
        return 'https://www.geeksforgeeks.org/data-structures/';
    }
};

// ---------- Learning Plan ----------
const getLearningPlan = async (weakTopics) => {
    const prompt = `The student is weak in the following topics: ${weakTopics.join(', ')}.
    Please suggest a personalized learning plan with 3 specific resources (articles, videos, or practice problems) for each topic.
    IMPORTANT: Only use URLs from this approved list (use EXACTLY these base URLs, no subpaths):
    - https://www.geeksforgeeks.org/data-structures/
    - https://leetcode.com/problemset/all/
    - https://www.freecodecamp.org/learn/
    - https://neetcode.io/roadmap
    - https://visualgo.net/en
    - https://www.youtube.com/@freecodecamp
    - https://www.programiz.com/dsa
    - https://cp-algorithms.com/
    Format the response as a JSON array of objects:
    [
      {
        "topic": "Topic Name",
        "title": "Resource Title",
        "url": "https://www.geeksforgeeks.org/data-structures/",
        "description": "Brief description"
      }
    ]
    Return ONLY valid JSON.`;

    try {
        const text = await generateContent(prompt);
        const jsonMatch = text.match(/\[[\s\S]*\]/);
        const jsonString = jsonMatch ? jsonMatch[0] : text;
        const parsed = JSON.parse(jsonString);
        // Sanitize every URL to prevent hallucinated broken links
        return parsed.map(item => ({ ...item, url: sanitizeUrl(item.url) }));
    } catch (error) {
        console.warn('⚠️ Generating offline curated learning plan:', error.message);
        const topic = weakTopics[0] || 'Data Structures';
        return [
            {
                topic,
                title: `${topic} Complete Guide - GeeksforGeeks`,
                url: 'https://www.geeksforgeeks.org/data-structures/',
                description: 'Comprehensive tutorials, diagrams, and explanations.'
            },
            {
                topic,
                title: `${topic} Hands-on Practice Problems - LeetCode`,
                url: 'https://leetcode.com/problemset/all/',
                description: 'Curated problem list to test your understanding from easy to medium.'
            },
            {
                topic,
                title: `${topic} Video Tutorial Series - freeCodeCamp`,
                url: 'https://www.youtube.com/@freecodecamp',
                description: 'Visual walkthrough with live code demonstrations.'
            }
        ];
    }
};

const generateDynamicLearningPlan = async (score, targetTopics, days = 5) => {
    const topic = targetTopics[0] || 'Data Structures & Algorithms';
    const prompt = `A B.Tech student scored ${score}% in a quiz on: ${topic}.
Generate a detailed ${days}-day structured learning plan to master this topic.
For EACH DAY, provide an "activity" description AND an array of EXACTLY 2 helpful "resources" with "title", "url", and "type" ("article" | "video" | "practice").
IMPORTANT: Only use URLs from this approved list (use EXACTLY these base URLs, no subpaths):
- https://www.geeksforgeeks.org/data-structures/
- https://leetcode.com/problemset/all/
- https://www.freecodecamp.org/learn/
- https://neetcode.io/roadmap
- https://visualgo.net/en
- https://www.youtube.com/@freecodecamp
- https://www.programiz.com/dsa
- https://cp-algorithms.com/
- https://www.hackerrank.com/domains/data-structures
Return ONLY valid JSON array with ${days} elements:
[
  {
    "day": 1,
    "activity": "Detailed activity description",
    "resources": [
      { "title": "Article Guide", "url": "https://www.geeksforgeeks.org/data-structures/", "type": "article" },
      { "title": "Video Tutorial", "url": "https://www.youtube.com/@freecodecamp", "type": "video" }
    ]
  }
]`;

    try {
        const text = await generateContent(prompt);
        const jsonMatch = text.match(/\[[\s\S]*\]/);
        const jsonString = jsonMatch ? jsonMatch[0] : text;
        const parsed = JSON.parse(jsonString);

        return parsed.map((day, i) => ({
            ...day,
            day: day.day || i + 1,
            activity: day.activity || `Day ${i + 1} study on ${topic}`,
            // Sanitize every resource URL to prevent hallucinated broken links
            resources: Array.isArray(day.resources) && day.resources.length > 0
                ? day.resources.map(r => ({ ...r, url: sanitizeUrl(r.url) }))
                : [
                    { title: `${topic} Concept Guide`, url: 'https://www.geeksforgeeks.org/data-structures/', type: 'article' },
                    { title: `${topic} Practice Problems`, url: 'https://leetcode.com/problemset/all/', type: 'practice' }
                ]
        }));
    } catch (error) {
        console.warn('⚠️ Using curated dynamic plan fallback:', error.message);
        const CURRICULUM_TEMPLATES = [
            {
                activity: `Understand core definitions, memory representations, and basic properties of ${topic}.`,
                resources: [
                    { title: `${topic} Fundamentals Guide`, url: 'https://www.geeksforgeeks.org', type: 'article' },
                    { title: `${topic} In-Depth Video Walkthrough`, url: 'https://www.youtube.com', type: 'video' }
                ]
            },
            {
                activity: `Master standard operations, methods, and time/space complexity tradeoffs for ${topic}.`,
                resources: [
                    { title: `${topic} Operations & Methods`, url: 'https://www.freecodecamp.org', type: 'article' },
                    { title: 'Interactive Code Visualization', url: 'https://visualgo.net', type: 'practice' }
                ]
            },
            {
                activity: `Implement fundamental algorithms and solve beginner-level problems on ${topic}.`,
                resources: [
                    { title: `${topic} Easy Warmup Problems`, url: 'https://leetcode.com/explore/', type: 'practice' },
                    { title: 'Step-by-Step Problem Solving Video', url: 'https://www.youtube.com', type: 'video' }
                ]
            },
            {
                activity: `Tackle classic interview questions, edge cases, and optimization patterns for ${topic}.`,
                resources: [
                    { title: 'Curated 75 Essential Questions', url: 'https://neetcode.io', type: 'practice' },
                    { title: 'Common Pitfalls and Edge Cases', url: 'https://www.geeksforgeeks.org', type: 'article' }
                ]
            },
            {
                activity: `Comprehensive review, timed mock assessment, and real-world application analysis.`,
                resources: [
                    { title: `${topic} Cheat Sheet & Summary`, url: 'https://github.com', type: 'article' },
                    { title: 'Assessment & Timed Quiz', url: 'https://hackerrank.com', type: 'practice' }
                ]
            }
        ];

        return Array.from({ length: days }).map((_, i) => {
            const template = CURRICULUM_TEMPLATES[i % CURRICULUM_TEMPLATES.length];
            return {
                day: i + 1,
                activity: `Day ${i + 1}: ${template.activity}`,
                resources: template.resources
            };
        });
    }
};

// ---------- Additional Resources (for low confidence) ----------
const generateAdditionalResources = async (topics) => {
    const topic = topics[0] || 'Data Structures';
    const prompt = `A student completed a learning plan on ${topic} but needs additional practice.
Generate 5 high-quality learning resources.
Return ONLY valid JSON array:
[
  { "title": "Resource title", "url": "https://url.com", "type": "article"|"video"|"practice", "description": "Why this helps" }
]`;

    try {
        const text = await generateContent(prompt);
        const jsonMatch = text.match(/\[[\s\S]*\]/);
        const jsonString = jsonMatch ? jsonMatch[0] : text;
        const parsed = JSON.parse(jsonString);
        // Sanitize every URL to prevent hallucinated broken links
        return parsed.map(item => ({ ...item, url: sanitizeUrl(item.url) }));
    } catch (error) {
        console.warn('⚠️ Using curated additional resources fallback:', error.message);
        return [
            { title: `${topic} NeetCode Roadmap`, url: 'https://neetcode.io', type: 'practice', description: 'Structured practice progression from fundamentals to advanced.' },
            { title: `${topic} Visualizations on VisuAlgo`, url: 'https://visualgo.net', type: 'article', description: 'Interactive visual animations of algorithms step-by-step.' },
            { title: `${topic} Complete Video Course`, url: 'https://www.youtube.com', type: 'video', description: 'Comprehensive lecture covering patterns and solutions.' },
            { title: `${topic} Top Interview 150`, url: 'https://leetcode.com/studyplan/top-interview-150/', type: 'practice', description: 'High-frequency industry interview questions.' },
            { title: `${topic} Quick Reference Cheat Sheet`, url: 'https://www.geeksforgeeks.org', type: 'article', description: 'Formulas, complexity chart, and key code templates.' }
        ];
    }
};

module.exports = {
    getChatResponse,
    getLearningPlan,
    generateDynamicLearningPlan,
    generateAdditionalResources,
    callGroq,
    callGemini
};
