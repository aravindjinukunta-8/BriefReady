
/*
============================================================
 BRIEFREADY v7.0
 COMPLETE PROJECT REQUIREMENT ANALYZER
 PART 1 OF 4 — CORE ENGINE
============================================================
*/

(() => {
"use strict";

/* ==========================================================
   1. CONFIGURATION
========================================================== */

const CONFIG = Object.freeze({
    APP_NAME: "BriefReady",
    VERSION: "7.0",
    MAX_INPUT: 5000,
    MIN_INPUT: 20,
    MAX_QUESTIONS: 25,
    MAX_REQUIREMENTS: 100,
    AUTO_SCROLL: true,
    DOWNLOAD_FILENAME: "BriefReady_Project_Report.txt"
});

/* ==========================================================
   2. DOM CONNECTION
========================================================== */

const DOM = {
    input: document.getElementById("projectRequest"),
    analyze: document.getElementById("analyzeBtn"),
    clear: document.getElementById("clearBtn"),
    results: document.getElementById("results"),
    counter: document.getElementById("characterCount")
};

/* ==========================================================
   3. APPLICATION STATE
========================================================== */

const state = {
    originalRequest: "",
    sentences: [],
    category: "General Project",

    requirements: [],
    clearRequirements: [],
    unclearRequirements: [],
    missingRequirements: [],

    contradictions: [],
    risks: [],
    questions: [],
    dependencies: [],
    priorities: [],

    answers: {},
    editedBrief: "",
    generatedBrief: "",

    complexity: "Not evaluated",
    status: "Not analyzed",

    analysisComplete: false,
    isAnalyzing: false,

    lastAnalysis: null,
    errors: []
};

/* ==========================================================
   4. UTILITY FUNCTIONS
========================================================== */

const Utils = {

    clean(value) {
        return String(value ?? "")
            .replace(/\r\n/g, "\n")
            .replace(/\r/g, "\n")
            .replace(/[ \t]+/g, " ")
            .trim();
    },

    normalize(value) {
        return this.clean(value)
            .toLowerCase()
            .replace(/[’‘]/g, "'")
            .replace(/[“”]/g, '"')
            .replace(/\s+/g, " ");
    },

    escapeHTML(value) {
        return String(value ?? "").replace(
            /[&<>"']/g,
            character => {
                const entities = {
                    "&": "&amp;",
                    "<": "&lt;",
                    ">": "&gt;",
                    '"': "&quot;",
                    "'": "&#39;"
                };

                return entities[character];
            }
        );
    },

    unique(array) {
        return [...new Set(array)];
    },

    contains(text, keywords) {
        const normalized = this.normalize(text);

        return keywords.some(keyword =>
            normalized.includes(this.normalize(keyword))
        );
    },

    count(text, keywords) {
        const normalized = this.normalize(text);

        return keywords.filter(keyword =>
            normalized.includes(this.normalize(keyword))
        ).length;
    },

    capitalize(value) {
        const text = String(value ?? "");

        if (!text) return "";

        return text.charAt(0).toUpperCase() +
            text.slice(1);
    },

    makeId() {
        return "br-" +
            Math.random().toString(36).slice(2, 11);
    },

    date() {
        return new Date().toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "long",
            year: "numeric"
        });
    },

    time() {
        return new Date().toLocaleTimeString("en-IN", {
            hour: "2-digit",
            minute: "2-digit"
        });
    },

    countWords(text) {
        const cleaned = this.clean(text);

        return cleaned
            ? cleaned.split(/\s+/).length
            : 0;
    },

    truncate(text, limit = 150) {
        const value = this.clean(text);

        if (value.length <= limit) {
            return value;
        }

        return value.slice(0, limit) + "...";
    },

    formatList(items) {
        if (!items || !items.length) {
            return "None identified";
        }

        return items.join(", ");
    },

    severityRank(severity) {
        const ranks = {
            High: 3,
            Medium: 2,
            Low: 1
        };

        return ranks[severity] || 0;
    },

    isEmpty(value) {
        return !String(value ?? "").trim();
    },

    download(filename, content, type = "text/plain") {
        const blob = new Blob(
            [content],
            { type: type + ";charset=utf-8" }
        );

        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");

        anchor.href = url;
        anchor.download = filename;

        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();

        window.setTimeout(() => {
            URL.revokeObjectURL(url);
        }, 1500);
    }
};

/* ==========================================================
   5. INPUT VALIDATION
========================================================== */

function validateInput(value) {

    const text = Utils.clean(value);

    if (!text) {
        return {
            valid: false,
            message: "Please enter a project request."
        };
    }

    if (text.length < CONFIG.MIN_INPUT) {
        return {
            valid: false,
            message:
                "Please provide more project details. " +
                "Your request is too short."
        };
    }

    if (text.length > CONFIG.MAX_INPUT) {
        return {
            valid: false,
            message:
                "The request exceeds the 5000 character limit."
        };
    }

    if (!/[a-zA-Z]/.test(text)) {
        return {
            valid: false,
            message:
                "Please enter a meaningful project description."
        };
    }

    if (!/[a-zA-Z]{2,}/.test(text)) {
        return {
            valid: false,
            message:
                "Please provide a valid project description."
        };
    }

    return {
        valid: true,
        message: "Input validated successfully."
    };
}

/* ==========================================================
   6. SENTENCE EXTRACTION
========================================================== */

function extractSentences(text) {

    const normalized = String(text ?? "")
        .replace(/\r\n/g, "\n")
        .replace(/\r/g, "\n");

    const lines = normalized.split(/\n+/);
    const sentences = [];

    lines.forEach(line => {

        const cleaned = Utils.clean(line);

        if (!cleaned) return;

        const pieces = cleaned.match(
            /[^.!?]+(?:[.!?]+|$)/g
        ) || [cleaned];

        pieces.forEach(piece => {

            const sentence = Utils.clean(piece);

            if (sentence.length >= 2) {
                sentences.push(sentence);
            }
        });
    });

    return Utils.unique(sentences)
        .slice(0, CONFIG.MAX_REQUIREMENTS);
}

/* ==========================================================
   7. PROJECT CATEGORY KEYWORDS
========================================================== */

const CATEGORY_KEYWORDS = {

    "E-commerce / Marketplace": [
        "e-commerce",
        "ecommerce",
        "online store",
        "shopping cart",
        "product catalogue",
        "product catalog",
        "marketplace",
        "online shopping",
        "checkout",
        "buy products",
        "sell products"
    ],

    "Website / Web Application": [
        "website",
        "web application",
        "web app",
        "webpage",
        "landing page",
        "web portal",
        "browser application",
        "business website"
    ],

    "Mobile Application": [
        "mobile app",
        "mobile application",
        "android app",
        "ios app",
        "smartphone application",
        "play store",
        "app store"
    ],

    "AI / Machine Learning": [
        "artificial intelligence",
        "machine learning",
        "generative ai",
        "ai chatbot",
        "chatbot",
        "ai model",
        "prediction model",
        "natural language processing",
        "computer vision"
    ],

    "Management System": [
        "management system",
        "employee management",
        "student management",
        "inventory management",
        "hospital management",
        "library management",
        "school management"
    ],

    "Portfolio / Personal Website": [
        "portfolio",
        "personal website",
        "resume website",
        "personal branding",
        "developer portfolio"
    ],

    "Booking / Reservation System": [
        "booking system",
        "reservation system",
        "appointment booking",
        "ticket booking",
        "hotel booking",
        "schedule booking"
    ],

    "Education / Learning Platform": [
        "e-learning",
        "learning platform",
        "online course",
        "education platform",
        "student portal",
        "quiz platform",
        "online classes"
    ],

    "Finance / Payment Application": [
        "banking application",
        "finance application",
        "payment application",
        "digital wallet",
        "transaction system",
        "expense tracker",
        "financial management"
    ],

    "Social Networking Platform": [
        "social media",
        "social networking",
        "messaging platform",
        "community platform",
        "social platform"
    ],

    "Healthcare Application": [
        "healthcare application",
        "medical application",
        "hospital portal",
        "patient management",
        "doctor appointment",
        "medical records"
    ],

    "Task / Project Management": [
        "task management",
        "project management",
        "team collaboration",
        "task tracking",
        "workflow management",
        "kanban board"
    ]
};

/* ==========================================================
   8. PROJECT CATEGORY DETECTION
========================================================== */

function detectProjectCategory(text) {

    const normalized = Utils.normalize(text);

    let selectedCategory = "General Project";
    let highestScore = 0;

    Object.entries(CATEGORY_KEYWORDS).forEach(
        ([category, keywords]) => {

            const score = Utils.count(
                normalized,
                keywords
            );

            if (score > highestScore) {
                highestScore = score;
                selectedCategory = category;
            }
        }
    );

    return selectedCategory;
}

/* ==========================================================
   9. REQUIREMENT CLASSIFICATION KEYWORDS
========================================================== */

const REQUIREMENT_KEYWORDS = {

    authentication: [
        "login",
        "log in",
        "sign in",
        "register",
        "registration",
        "sign up",
        "authentication",
        "password",
        "user account",
        "user accounts"
    ],

    payment: [
        "payment",
        "upi",
        "razorpay",
        "stripe",
        "paypal",
        "transaction",
        "checkout",
        "billing",
        "refund",
        "online purchase"
    ],

    security: [
        "security",
        "secure",
        "encryption",
        "privacy",
        "data protection",
        "authorization",
        "two-factor",
        "2fa",
        "access control"
    ],

    database: [
        "database",
        "mysql",
        "mongodb",
        "postgresql",
        "firebase",
        "data storage",
        "store data",
        "data management"
    ],

    design: [
        "design",
        "interface",
        "ui",
        "ux",
        "responsive",
        "layout",
        "color scheme",
        "theme",
        "wireframe"
    ],

    administration: [
        "admin",
        "administrator",
        "admin panel",
        "manage users",
        "manage products",
        "admin dashboard"
    ],

    notifications: [
        "notification",
        "email alert",
        "sms",
        "push notification",
        "reminder",
        "email notification"
    ],

    search: [
        "search",
        "filter",
        "sorting",
        "sort products",
        "search products"
    ],

    reporting: [
        "report",
        "analytics",
        "statistics",
        "export data",
        "generate report"
    ],

    performance: [
        "performance",
        "fast loading",
        "speed",
        "scalable",
        "high traffic",
        "response time"
    ],

    accessibility: [
        "accessibility",
        "screen reader",
        "keyboard navigation",
        "wcag",
        "accessible design"
    ],

    integration: [
        "api",
        "integration",
        "third-party",
        "external service",
        "connect with",
        "integrate with"
    ],

    navigation: [
        "navigation",
        "menu",
        "navbar",
        "navigation bar",
        "pages",
        "routing"
    ],

    media: [
        "image upload",
        "file upload",
        "video upload",
        "document upload",
        "media gallery"
    ],

    communication: [
        "chat",
        "messaging",
        "communication",
        "live chat",
        "messages"
    ]
};

/* ==========================================================
   10. REQUIREMENT CLASSIFICATION
========================================================== */

function classifyRequirement(sentence) {

    const normalized = Utils.normalize(sentence);
    const categories = [];

    Object.entries(REQUIREMENT_KEYWORDS).forEach(
        ([category, keywords]) => {

            if (Utils.contains(normalized, keywords)) {
                categories.push(category);
            }
        }
    );

    return categories.length
        ? categories
        : ["general"];
}

/* ==========================================================
   11. UNCLEAR LANGUAGE DETECTION
========================================================== */

const UNCLEAR_TERMS = [
    "user-friendly",
    "easy to use",
    "modern",
    "attractive",
    "beautiful",
    "good performance",
    "fast",
    "secure",
    "scalable",
    "high quality",
    "best",
    "advanced",
    "simple",
    "smooth",
    "efficient",
    "professional",
    "affordable",
    "soon",
    "as required",
    "etc",
    "appropriate",
    "suitable",
    "good design",
    "nice interface",
    "highly responsive",
    "very fast",
    "excellent experience"
];

function detectUnclearLanguage(sentence) {

    const normalized = Utils.normalize(sentence);

    return UNCLEAR_TERMS.filter(term =>
        normalized.includes(term)
    );
}

/* ==========================================================
   12. REQUIREMENT EXTRACTION
========================================================== */

function extractRequirements(sentences) {

    return sentences.map((sentence, index) => {

        const unclearTerms =
            detectUnclearLanguage(sentence);

        return {
            id: Utils.makeId(),
            number: index + 1,
            text: sentence,

            categories:
                classifyRequirement(sentence),

            unclearTerms,

            status:
                unclearTerms.length > 0
                    ? "unclear"
                    : "clear",

            priority: "Medium",

            source: "Client Request",

            dependencies: []
        };
    });
}

/* ==========================================================
   13. REQUIREMENT FILTERING
========================================================== */

function getClearRequirements(requirements) {

    return requirements.filter(
        requirement =>
            requirement.status === "clear"
    );
}

function getUnclearRequirements(requirements) {

    return requirements.filter(
        requirement =>
            requirement.status === "unclear"
    );
}

/* ==========================================================
   14. BASIC MISSING INFORMATION RULES
========================================================== */

const MISSING_INFORMATION_RULES = [

    {
        name: "Target audience",
        keywords: [
            "target audience",
            "customers",
            "users",
            "students",
            "employees",
            "patients",
            "visitors"
        ]
    },

    {
        name: "Project deadline",
        keywords: [
            "deadline",
            "delivery date",
            "complete by",
            "launch date",
            "timeline",
            "project duration"
        ]
    },

    {
        name: "Budget",
        keywords: [
            "budget",
            "cost",
            "price",
            "investment",
            "estimated amount"
        ]
    },

    {
        name: "Technology stack",
        keywords: [
            "html",
            "css",
            "javascript",
            "react",
            "angular",
            "vue",
            "python",
            "java",
            "node.js",
            "technology",
            "tech stack"
        ]
    },

    {
        name: "Platform",
        keywords: [
            "website",
            "web application",
            "web app",
            "mobile app",
            "android",
            "ios",
            "desktop application"
        ]
    },

    {
        name: "Design preferences",
        keywords: [
            "design",
            "ui",
            "ux",
            "color scheme",
            "theme",
            "wireframe",
            "reference website"
        ]
    },

    {
        name: "Maintenance and support",
        keywords: [
            "maintenance",
            "support",
            "updates",
            "bug fixes",
            "technical support"
        ]
    }
];

/* ==========================================================
   15. MISSING INFORMATION DETECTION
========================================================== */

function detectMissingInformation(text) {

    const normalized = Utils.normalize(text);
    const missing = [];

    MISSING_INFORMATION_RULES.forEach(rule => {

        const found = Utils.contains(
            normalized,
            rule.keywords
        );

        if (!found) {
            missing.push({
                id: Utils.makeId(),
                name: rule.name,
                status: "missing",
                explanation:
                    rule.name +
                    " details were not clearly identified."
            });
        }
    });

    return missing;
}

/* ==========================================================
   PART 1 COMPLETE
   Continue directly with Part 2.
========================================================== */

/*
=========================================================
 BRIEFREADY v7.0
 PART 2 OF 4 — ANALYSIS AND RISK ENGINE
=========================================================
 Adds:
 1. Requirement prioritization
 2. Contradiction detection
 3. Authentication conflict detection
 4. Payment conflict detection
 5. Platform conflict detection
 6. Internet requirement conflict detection
 7. Public/private access conflict detection
 8. Potential risk detection
 9. Risk severity scoring
10. Dependency detection
11. Requirement grouping
12. Analysis statistics
=========================================================
*/

// -------------------------------------------------------
// 1. REQUIREMENT PRIORITIZATION
// -------------------------------------------------------

const PRIORITY_RULES = [
    {
        name: "Authentication",
        priority: "High",
        keywords: [
            "login",
            "log in",
            "sign in",
            "register",
            "registration",
            "authentication",
            "password",
            "user account",
            "signup",
            "sign up"
        ]
    },
    {
        name: "Payment",
        priority: "High",
        keywords: [
            "payment",
            "upi",
            "checkout",
            "transaction",
            "billing",
            "refund",
            "payment gateway",
            "credit card",
            "debit card"
        ]
    },
    {
        name: "Security",
        priority: "High",
        keywords: [
            "security",
            "secure",
            "encryption",
            "privacy",
            "authorization",
            "access control",
            "data protection"
        ]
    },
    {
        name: "Database",
        priority: "High",
        keywords: [
            "database",
            "store data",
            "save data",
            "records",
            "user data",
            "data storage"
        ]
    },
    {
        name: "Core Functionality",
        priority: "High",
        keywords: [
            "order",
            "booking",
            "purchase",
            "submit",
            "upload",
            "download",
            "create",
            "manage",
            "track"
        ]
    },
    {
        name: "Administration",
        priority: "Medium",
        keywords: [
            "admin",
            "administrator",
            "dashboard",
            "manage users",
            "manage products",
            "manage orders"
        ]
    },
    {
        name: "Integration",
        priority: "Medium",
        keywords: [
            "api",
            "integration",
            "third party",
            "external service",
            "maps",
            "email service"
        ]
    },
    {
        name: "Notifications",
        priority: "Medium",
        keywords: [
            "notification",
            "email alert",
            "sms",
            "message",
            "reminder"
        ]
    },
    {
        name: "Search",
        priority: "Medium",
        keywords: [
            "search",
            "filter",
            "sort",
            "find products"
        ]
    },
    {
        name: "Reporting",
        priority: "Medium",
        keywords: [
            "report",
            "analytics",
            "statistics",
            "export data"
        ]
    }
];

function getRequirementPriority(requirement) {
    const text = Utils.normalize(
        typeof requirement === "string"
            ? requirement
            : requirement.text || ""
    );

    for (const rule of PRIORITY_RULES) {
        if (Utils.contains(text, rule.keywords)) {
            return {
                priority: rule.priority,
                reason: rule.name
            };
        }
    }

    return {
        priority: "Low",
        reason: "General requirement"
    };
}

function prioritizeRequirements(requirements) {
    return requirements.map((requirement, index) => {
        const result = getRequirementPriority(requirement);

        return {
            ...requirement,
            id: requirement.id || Utils.makeId("priority"),
            order: index + 1,
            priority: result.priority,
            priorityReason: result.reason
        };
    });
}

function sortRequirementsByPriority(requirements) {
    const rank = {
        High: 1,
        Medium: 2,
        Low: 3
    };

    return [...requirements].sort((a, b) => {
        return rank[a.priority] - rank[b.priority];
    });
}

function countPriorities(requirements) {
    return {
        high: requirements.filter(
            item => item.priority === "High"
        ).length,

        medium: requirements.filter(
            item => item.priority === "Medium"
        ).length,

        low: requirements.filter(
            item => item.priority === "Low"
        ).length
    };
}

// -------------------------------------------------------
// 2. TEXT PATTERN HELPERS
// -------------------------------------------------------

function hasAnyPhrase(text, phrases) {
    const normalized = Utils.normalize(text);

    return phrases.some(phrase =>
        normalized.includes(Utils.normalize(phrase))
    );
}

function hasPositiveStatement(text, phrases) {
    const normalized = Utils.normalize(text);

    return phrases.some(phrase => {
        const pattern = new RegExp(
            "(?:^|[^a-z])" +
            phrase
                .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
                .replace(/\s+/g, "\\s+") +
            "(?:$|[^a-z])",
            "i"
        );

        if (!pattern.test(normalized)) {
            return false;
        }

        const index = normalized.search(pattern);

        const before = normalized.slice(
            Math.max(0, index - 35),
            index
        );

        const negativePattern =
            /\b(no|not|never|without|doesn't|doesnt|don't|dont|shouldn't|shouldnt|mustn't|mustnt|cannot|can't|cant|isn't|isnt|aren't|arent)\b/i;

        return !negativePattern.test(before);
    });
}

function hasNegativeStatement(text, phrases) {
    const normalized = Utils.normalize(text);

    return phrases.some(phrase => {
        const escaped = phrase
            .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
            .replace(/\s+/g, "\\s+");

        const pattern = new RegExp(
            "\\b(?:no|not|never|without|doesn't|doesnt|don't|dont|shouldn't|shouldnt|mustn't|mustnt|cannot|can't|cant|isn't|isnt|aren't|arent)\\b" +
            "[\\s\\w]{0,35}?" +
            escaped,
            "i"
        );

        return pattern.test(normalized);
    });
}

// -------------------------------------------------------
// 3. CONTRADICTION DEFINITIONS
// -------------------------------------------------------

const CONTRADICTION_RULES = [
    {
        id: "authentication-conflict",
        title: "Login requirement conflict",
        positive: [
            "require login",
            "requires login",
            "must login",
            "must log in",
            "must sign in",
            "login required",
            "authentication required",
            "users must register",
            "users must log in",
            "customers must register",
            "customers must log in",
            "register and log in"
        ],
        negative: [
            "no login",
            "without login",
            "not require login",
            "does not require login",
            "doesn't require login",
            "no authentication",
            "without authentication",
            "not require authentication",
            "does not require authentication",
            "public access without login"
        ],
        explanation:
            "The request appears to require login in one place but also describes access without login or authentication.",
        question:
            "Should users be required to register and log in, or should the website allow public access without login?"
    },
    {
        id: "payment-conflict",
        title: "Payment requirement conflict",
        positive: [
            "online payment required",
            "must pay online",
            "payment is required",
            "customers must pay",
            "online checkout required"
        ],
        negative: [
            "no online payment",
            "without online payment",
            "payment is not required",
            "cash only",
            "do not accept online payment",
            "does not accept online payment"
        ],
        explanation:
            "The request may require online payment while also rejecting or excluding online payment.",
        question:
            "Should customers pay online, pay offline, or have both payment options?"
    },
    {
        id: "platform-conflict",
        title: "Platform requirement conflict",
        positive: [
            "android app",
            "android application",
            "ios app",
            "ios application",
            "mobile application",
            "mobile app"
        ],
        negative: [
            "website only",
            "web only",
            "browser only",
            "not a mobile app",
            "no mobile application",
            "desktop only"
        ],
        explanation:
            "The requested platform may include a mobile application while another statement restricts the project to a website or desktop platform.",
        question:
            "Should the product be a website, a mobile application, or both?"
    },
    {
        id: "internet-conflict",
        title: "Internet connectivity conflict",
        positive: [
            "requires internet",
            "internet connection required",
            "online access required",
            "must be online"
        ],
        negative: [
            "works offline",
            "without internet",
            "no internet required",
            "offline access",
            "must work offline"
        ],
        explanation:
            "The request may describe both mandatory internet access and offline operation.",
        question:
            "Should the product work only online, or should it also support offline functionality?"
    },
    {
        id: "access-conflict",
        title: "Access restriction conflict",
        positive: [
            "private access",
            "only registered users",
            "restricted access",
            "members only",
            "admin approval required"
        ],
        negative: [
            "public access",
            "open to everyone",
            "anyone can access",
            "no registration required",
            "public website"
        ],
        explanation:
            "The request may describe both restricted access and unrestricted public access.",
        question:
            "Should the product be publicly accessible or restricted to approved or registered users?"
    }
];

// -------------------------------------------------------
// 4. CONTRADICTION DETECTION
// -------------------------------------------------------

function detectRuleContradictions(text) {
    const contradictions = [];

    for (const rule of CONTRADICTION_RULES) {
        const positiveFound = hasPositiveStatement(
            text,
            rule.positive
        );

        const negativeFound = hasNegativeStatement(
            text,
            rule.negative
        );

        if (positiveFound && negativeFound) {
            contradictions.push({
                id: rule.id,
                title: rule.title,
                explanation: rule.explanation,
                question: rule.question,
                severity: "High",
                type: "Contradiction",
                source: "Rule-based pattern detection"
            });
        }
    }

    return contradictions;
}

function detectContradictions(text, requirements) {
    const results = detectRuleContradictions(text);

    const normalizedText = Utils.normalize(text);

    const extraRules = [
        {
            id: "free-paid-conflict",
            title: "Free and paid service conflict",
            positive: [
                "paid subscription",
                "subscription fee",
                "monthly payment",
                "paid membership"
            ],
            negative: [
                "completely free",
                "no subscription fee",
                "free for everyone",
                "no payment required"
            ],
            explanation:
                "The request may describe a paid subscription and a completely free service.",
            question:
                "Will the service be free, subscription-based, or offer both free and paid plans?"
        },
        {
            id: "public-private-data-conflict",
            title: "Data visibility conflict",
            positive: [
                "private user data",
                "confidential records",
                "restricted records"
            ],
            negative: [
                "publicly visible data",
                "everyone can view records",
                "public records for everyone"
            ],
            explanation:
                "The request may describe information as both private and publicly accessible.",
            question:
                "Which information should be private, and which information should be publicly visible?"
        }
    ];

    for (const rule of extraRules) {
        if (
            hasPositiveStatement(normalizedText, rule.positive) &&
            hasNegativeStatement(normalizedText, rule.negative)
        ) {
            results.push({
                id: rule.id,
                title: rule.title,
                explanation: rule.explanation,
                question: rule.question,
                severity: "Medium",
                type: "Contradiction",
                source: "Rule-based pattern detection"
            });
        }
    }

    return Utils.unique(
        results,
        item => item.id
    );
}

// -------------------------------------------------------
// 5. POTENTIAL RISK DEFINITIONS
// -------------------------------------------------------

const RISK_RULES = [
    {
        id: "security-unspecified",
        title: "Security details not specified",
        keywords: [
            "login",
            "register",
            "authentication",
            "password",
            "user account"
        ],
        required: [
            "encryption",
            "password hashing",
            "security",
            "access control"
        ],
        severity: "High",
        explanation:
            "The request includes user accounts or authentication, but detailed security measures are not clearly described.",
        recommendation:
            "Clarify password protection, access control, secure sessions, and data protection."
    },
    {
        id: "payment-unspecified",
        title: "Payment handling needs clarification",
        keywords: [
            "payment",
            "upi",
            "checkout",
            "transaction",
            "billing"
        ],
        required: [
            "payment gateway",
            "transaction verification",
            "refund",
            "payment confirmation"
        ],
        severity: "High",
        explanation:
            "Payment functionality is requested, but transaction handling and payment confirmation details may be missing.",
        recommendation:
            "Specify the payment provider, transaction verification, failed-payment handling, and refund process."
    },
    {
        id: "data-storage-unspecified",
        title: "Data storage details not specified",
        keywords: [
            "database",
            "save data",
            "store data",
            "user records",
            "orders",
            "booking"
        ],
        required: [
            "database",
            "data storage",
            "backup",
            "data retention"
        ],
        severity: "Medium",
        explanation:
            "The request involves information that may need to be stored, but storage and backup expectations are unclear.",
        recommendation:
            "Clarify what information is stored, how long it is retained, and whether backups are required."
    },
    {
        id: "performance-unspecified",
        title: "Performance expectations are unclear",
        keywords: [
            "website",
            "application",
            "platform",
            "system"
        ],
        required: [
            "response time",
            "performance",
            "concurrent users",
            "load testing"
        ],
        severity: "Medium",
        explanation:
            "No measurable performance expectations are provided.",
        recommendation:
            "Specify expected users, acceptable loading times, and performance requirements."
    },
    {
        id: "admin-unspecified",
        title: "Administrative responsibilities are unclear",
        keywords: [
            "admin",
            "administrator",
            "manage products",
            "manage orders",
            "manage users"
        ],
        required: [
            "admin role",
            "admin dashboard",
            "permissions",
            "management access"
        ],
        severity: "Medium",
        explanation:
            "Administrative functionality is mentioned or implied, but the exact permissions and responsibilities may need clarification.",
        recommendation:
            "Define administrator permissions and the operations administrators can perform."
    },
    {
        id: "notification-unspecified",
        title: "Notification behavior is unclear",
        keywords: [
            "booking",
            "order",
            "payment",
            "registration",
            "appointment"
        ],
        required: [
            "email notification",
            "sms notification",
            "push notification",
            "notification"
        ],
        severity: "Low",
        explanation:
            "The project includes actions where users may expect updates, but notification behavior is not clearly defined.",
        recommendation:
            "Clarify whether users need email, SMS, or in-app notifications."
    },
    {
        id: "accessibility-unspecified",
        title: "Accessibility expectations are not specified",
        keywords: [
            "website",
            "web application",
            "mobile application",
            "platform"
        ],
        required: [
            "accessibility",
            "keyboard navigation",
            "screen reader",
            "wcag"
        ],
        severity: "Low",
        explanation:
            "Accessibility requirements are not described in the project request.",
        recommendation:
            "Consider keyboard support, readable contrast, labels, and assistive technology compatibility."
    },
    {
        id: "maintenance-unspecified",
        title: "Maintenance expectations are unclear",
        keywords: [
            "website",
            "application",
            "software",
            "platform",
            "system"
        ],
        required: [
            "maintenance",
            "support",
            "updates",
            "monitoring"
        ],
        severity: "Low",
        explanation:
            "The request does not clearly explain who will maintain the product after launch.",
        recommendation:
            "Clarify responsibility for updates, bug fixes, monitoring, and ongoing support."
    },
    {
        id: "backup-unspecified",
        title: "Backup and recovery details are unclear",
        keywords: [
            "database",
            "user data",
            "customer data",
            "orders",
            "records"
        ],
        required: [
            "backup",
            "recovery",
            "restore",
            "disaster recovery"
        ],
        severity: "Medium",
        explanation:
            "The project may store important information, but backup and recovery expectations are not described.",
        recommendation:
            "Clarify backup frequency, recovery expectations, and data restoration responsibilities."
    }
];

// -------------------------------------------------------
// 6. RISK DETECTION HELPERS
// -------------------------------------------------------

function requirementMentions(text, keywords) {
    return hasAnyPhrase(text, keywords);
}

function hasRelatedSpecification(text, requiredTerms) {
    return hasAnyPhrase(text, requiredTerms);
}

function calculateRiskScore(severity, missingDetails) {
    const base = {
        High: 8,
        Medium: 5,
        Low: 2
    }[severity] || 1;

    return Math.min(
        10,
        base + Math.min(missingDetails, 2)
    );
}

function buildRisk(rule) {
    return {
        id: rule.id,
        title: rule.title,
        severity: rule.severity,
        explanation: rule.explanation,
        recommendation: rule.recommendation,
        score: calculateRiskScore(
            rule.severity,
            1
        ),
        type: "Potential Risk",
        source: "Rule-based heuristic"
    };
}

// -------------------------------------------------------
// 7. POTENTIAL RISK DETECTION
// -------------------------------------------------------

function detectPotentialRisks(text, requirements) {
    const normalizedText = Utils.normalize(text);

    const risks = [];

    for (const rule of RISK_RULES) {
        const relevant = requirementMentions(
            normalizedText,
            rule.keywords
        );

        if (!relevant) {
            continue;
        }

        const specificationExists = hasRelatedSpecification(
            normalizedText,
            rule.required
        );

        if (!specificationExists) {
            risks.push(buildRisk(rule));
        }
    }

    return Utils.unique(
        risks,
        item => item.id
    );
}

function sortRisksBySeverity(risks) {
    const rank = {
        High: 1,
        Medium: 2,
        Low: 3
    };

    return [...risks].sort((a, b) => {
        return rank[a.severity] - rank[b.severity];
    });
}

function countRisks(risks) {
    return {
        high: risks.filter(
            risk => risk.severity === "High"
        ).length,

        medium: risks.filter(
            risk => risk.severity === "Medium"
        ).length,

        low: risks.filter(
            risk => risk.severity === "Low"
        ).length,

        total: risks.length
    };
}

// -------------------------------------------------------
// 8. DEPENDENCY DEFINITIONS
// -------------------------------------------------------

const DEPENDENCY_RULES = [
    {
        id: "authentication-security",
        trigger: [
            "login",
            "log in",
            "register",
            "registration",
            "authentication",
            "password"
        ],
        dependency: "User authentication and security",
        explanation:
            "Account functionality generally depends on secure authentication and appropriate access controls.",
        priority: "High"
    },
    {
        id: "payment-order",
        trigger: [
            "payment",
            "upi",
            "checkout",
            "transaction"
        ],
        dependency: "Payment processing and transaction verification",
        explanation:
            "Payment functionality generally depends on payment processing and reliable transaction status handling.",
        priority: "High"
    },
    {
        id: "product-order",
        trigger: [
            "place order",
            "purchase products",
            "buy products",
            "shopping cart",
            "add to cart"
        ],
        dependency: "Product catalogue and order management",
        explanation:
            "Customers need product information and order management to complete purchases.",
        priority: "High"
    },
    {
        id: "booking-calendar",
        trigger: [
            "booking",
            "appointment",
            "reservation",
            "schedule"
        ],
        dependency: "Availability and scheduling management",
        explanation:
            "Booking functionality generally depends on availability records and scheduling rules.",
        priority: "High"
    },
    {
        id: "notification-service",
        trigger: [
            "notification",
            "email alert",
            "sms",
            "reminder"
        ],
        dependency: "Notification delivery service",
        explanation:
            "Notification features depend on a defined delivery method and message handling.",
        priority: "Medium"
    },
    {
        id: "search-data",
        trigger: [
            "search",
            "filter",
            "sort",
            "find products"
        ],
        dependency: "Structured and searchable data",
        explanation:
            "Search and filtering require organized data and suitable search rules.",
        priority: "Medium"
    },
    {
        id: "admin-roles",
        trigger: [
            "admin dashboard",
            "administrator",
            "manage users",
            "manage products"
        ],
        dependency: "Administrator roles and permissions",
        explanation:
            "Administrative functions need clearly defined permissions and protected management access.",
        priority: "Medium"
    },
    {
        id: "reporting-data",
        trigger: [
            "analytics",
            "reports",
            "statistics",
            "dashboard report"
        ],
        dependency: "Reliable data collection and reporting",
        explanation:
            "Reporting depends on consistent data collection and defined reporting metrics.",
        priority: "Medium"
    },
    {
        id: "file-upload-storage",
        trigger: [
            "upload files",
            "upload images",
            "document upload",
            "file upload"
        ],
        dependency: "File storage and upload validation",
        explanation:
            "File uploads need storage, file type validation, and size limits.",
        priority: "Medium"
    },
    {
        id: "communication-messaging",
        trigger: [
            "chat",
            "messaging",
            "send messages",
            "communication"
        ],
        dependency: "Message delivery and conversation storage",
        explanation:
            "Messaging features generally require message handling and conversation records.",
        priority: "Medium"
    },
    {
        id: "maps-location",
        trigger: [
            "maps",
            "location tracking",
            "gps",
            "nearby places"
        ],
        dependency: "Location services and location permissions",
        explanation:
            "Location features may depend on device permissions and a location provider.",
        priority: "Medium"
    },
    {
        id: "media-playback",
        trigger: [
            "video streaming",
            "audio streaming",
            "video player",
            "media playback"
        ],
        dependency: "Media hosting and playback support",
        explanation:
            "Media features need suitable hosting, formats, and playback support.",
        priority: "Medium"
    }
];

// -------------------------------------------------------
// 9. DEPENDENCY DETECTION
// -------------------------------------------------------

function detectDependencies(text) {
    const normalized = Utils.normalize(text);

    const dependencies = [];

    for (const rule of DEPENDENCY_RULES) {
        if (!hasAnyPhrase(normalized, rule.trigger)) {
            continue;
        }

        dependencies.push({
            id: rule.id,
            dependency: rule.dependency,
            explanation: rule.explanation,
            priority: rule.priority,
            type: "Dependency"
        });
    }

    return Utils.unique(
        dependencies,
        item => item.id
    );
}

function sortDependencies(dependencies) {
    const rank = {
        High: 1,
        Medium: 2,
        Low: 3
    };

    return [...dependencies].sort((a, b) => {
        return rank[a.priority] - rank[b.priority];
    });
}

// -------------------------------------------------------
// 10. REQUIREMENT GROUPING
// -------------------------------------------------------

function groupRequirements(requirements) {
    const groups = {
        Functional: [],
        Authentication: [],
        Payment: [],
        Security: [],
        Design: [],
        Data: [],
        Integration: [],
        Other: []
    };

    for (const requirement of requirements) {
        const category = requirement.category || "Other";
        const text = Utils.normalize(requirement.text);

        if (
            category.toLowerCase().includes("authentication") ||
            hasAnyPhrase(text, [
                "login",
                "register",
                "password",
                "sign in"
            ])
        ) {
            groups.Authentication.push(requirement);
            continue;
        }

        if (
            category.toLowerCase().includes("payment") ||
            hasAnyPhrase(text, [
                "payment",
                "upi",
                "checkout"
            ])
        ) {
            groups.Payment.push(requirement);
            continue;
        }

        if (
            category.toLowerCase().includes("security") ||
            hasAnyPhrase(text, [
                "security",
                "encryption",
                "privacy"
            ])
        ) {
            groups.Security.push(requirement);
            continue;
        }

        if (
            category.toLowerCase().includes("design") ||
            hasAnyPhrase(text, [
                "design",
                "layout",
                "color",
                "responsive"
            ])
        ) {
            groups.Design.push(requirement);
            continue;
        }

        if (
            category.toLowerCase().includes("database") ||
            hasAnyPhrase(text, [
                "database",
                "store data",
                "save data",
                "records"
            ])
        ) {
            groups.Data.push(requirement);
            continue;
        }

        if (
            category.toLowerCase().includes("integration") ||
            hasAnyPhrase(text, [
                "api",
                "integration",
                "third party"
            ])
        ) {
            groups.Integration.push(requirement);
            continue;
        }

        if (
            category &&
            category !== "General"
        ) {
            groups.Functional.push(requirement);
        } else {
            groups.Other.push(requirement);
        }
    }

    return groups;
}

function getNonEmptyGroups(groups) {
    return Object.entries(groups)
        .filter(([, items]) => items.length > 0)
        .map(([name, items]) => ({
            name,
            count: items.length,
            items
        }));
}

// -------------------------------------------------------
// 11. ANALYSIS STATISTICS
// -------------------------------------------------------

function calculateRequirementStatistics(requirements) {
    const total = requirements.length;

    const categories = {};

    for (const requirement of requirements) {
        const category = requirement.category || "General";

        categories[category] =
            (categories[category] || 0) + 1;
    }

    return {
        total,
        categories,
        uniqueCategories: Object.keys(categories).length
    };
}

function calculateAnalysisStatistics(data) {
    const requirements = data.requirements || [];
    const risks = data.risks || [];
    const contradictions = data.contradictions || [];
    const dependencies = data.dependencies || [];

    const priorities = countPriorities(requirements);
    const riskCounts = countRisks(risks);

    return {
        requirements: requirements.length,
        highPriority: priorities.high,
        mediumPriority: priorities.medium,
        lowPriority: priorities.low,
        risks: riskCounts.total,
        highRisks: riskCounts.high,
        mediumRisks: riskCounts.medium,
        lowRisks: riskCounts.low,
        contradictions: contradictions.length,
        dependencies: dependencies.length
    };
}

// -------------------------------------------------------
// 12. ANALYSIS QUALITY INDICATORS
// -------------------------------------------------------

function getReviewStatus(data) {
    const contradictions = data.contradictions || [];
    const unclear = data.unclearRequirements || [];
    const missing = data.missingRequirements || [];
    const risks = data.risks || [];

    if (contradictions.length > 0) {
        return {
            label: "Needs Client Clarification",
            reason:
                "Potentially conflicting requirements need confirmation.",
            level: "High"
        };
    }

    if (unclear.length > 0 || missing.length > 0) {
        return {
            label: "Needs Client Clarification",
            reason:
                "Some requirements or project details need clarification.",
            level: "Medium"
        };
    }

    if (risks.some(risk => risk.severity === "High")) {
        return {
            label: "Review Recommended",
            reason:
                "Important implementation details should be reviewed.",
            level: "Medium"
        };
    }

    return {
        label: "Ready for Detailed Planning",
        reason:
            "No major ambiguity was detected by the rule-based checks.",
        level: "Low"
    };
}

// -------------------------------------------------------
// 13. CLIENT CLARIFICATION QUESTION HELPERS
// -------------------------------------------------------

function createQuestion(
    id,
    question,
    reason,
    priority = "Medium"
) {
    return {
        id,
        question,
        reason,
        priority,
        answer: ""
    };
}

function createContradictionQuestions(contradictions) {
    return contradictions.map(item => {
        return createQuestion(
            "conflict-" + item.id,
            item.question,
            item.explanation,
            "High"
        );
    });
}

function createRiskQuestions(risks) {
    return risks
        .filter(risk =>
            risk.severity === "High"
        )
        .map(risk => {
            return createQuestion(
                "risk-" + risk.id,
                risk.recommendation,
                risk.explanation,
                "High"
            );
        });
}

// -------------------------------------------------------
// 14. ANALYSIS ENGINE HELPERS
// -------------------------------------------------------

function buildRequirementAnalysis(requirements) {
    const prioritized = prioritizeRequirements(requirements);

    return {
        all: prioritized,
        sorted: sortRequirementsByPriority(prioritized),
        grouped: groupRequirements(prioritized),
        statistics: calculateRequirementStatistics(prioritized),
        priorities: countPriorities(prioritized)
    };
}

function buildRiskAnalysis(text, requirements) {
    const contradictions = detectContradictions(
        text,
        requirements
    );

    const risks = detectPotentialRisks(
        text,
        requirements
    );

    return {
        contradictions,
        risks: sortRisksBySeverity(risks),
        statistics: countRisks(risks)
    };
}

function buildDependencyAnalysis(text) {
    const dependencies = detectDependencies(text);

    return {
        all: dependencies,
        sorted: sortDependencies(dependencies),
        count: dependencies.length
    };
}

// -------------------------------------------------------
// 15. PART 2 VALIDATION HELPERS
// -------------------------------------------------------

function validateAnalysisData(data) {
    const errors = [];

    if (!data || typeof data !== "object") {
        errors.push("Analysis data is missing.");
        return errors;
    }

    if (!Array.isArray(data.requirements)) {
        errors.push("Requirements must be an array.");
    }

    if (!Array.isArray(data.risks)) {
        errors.push("Risks must be an array.");
    }

    if (!Array.isArray(data.contradictions)) {
        errors.push("Contradictions must be an array.");
    }

    if (!Array.isArray(data.dependencies)) {
        errors.push("Dependencies must be an array.");
    }

    return errors;
}

function getSeverityLabel(score) {
    if (score >= 8) {
        return "High";
    }

    if (score >= 5) {
        return "Medium";
    }

    return "Low";
}

function getPriorityDescription(priority) {
    const descriptions = {
        High: "Important for the core project workflow.",
        Medium: "Important supporting functionality.",
        Low: "Additional detail or improvement."
    };

    return descriptions[priority] ||
        "Priority not determined.";
}

// -------------------------------------------------------
// END OF PART 2
// Continue directly with Part 3.
// Do not close the main IIFE yet.
// -------------------------------------------------------

/*
=========================================================
 BRIEFREADY v7.0
 PART 3 OF 4 — MAIN ANALYZER AND BRIEF GENERATOR
=========================================================
 Adds:
 1. Main analysis controller
 2. Context-aware clarification questions
 3. Missing requirement questions
 4. Complexity calculation
 5. Project scope analysis
 6. Implementation recommendations
 7. Project brief generation
 8. Editable brief preparation
 9. Client clarification summary
10. Analysis result preparation
=========================================================
*/

// -------------------------------------------------------
// 1. CLARIFICATION QUESTION DEFINITIONS
// -------------------------------------------------------

const CLARIFICATION_RULES = [
    {
        id: "target-audience",
        keywords: [
            "website",
            "application",
            "platform",
            "system",
            "software"
        ],
        check: [
            "target audience",
            "target users",
            "intended users",
            "for students",
            "for customers",
            "for employees"
        ],
        question:
            "Who is the primary target audience for this project?",
        reason:
            "The intended users are not clearly identified.",
        priority: "Medium"
    },
    {
        id: "deadline",
        keywords: [
            "website",
            "application",
            "platform",
            "project",
            "system"
        ],
        check: [
            "deadline",
            "delivery date",
            "completion date",
            "launch date",
            "within days",
            "within weeks",
            "within months"
        ],
        question:
            "What is the expected project completion or delivery date?",
        reason:
            "The project timeline is not specified.",
        priority: "Medium"
    },
    {
        id: "budget",
        keywords: [
            "website",
            "application",
            "platform",
            "project",
            "system"
        ],
        check: [
            "budget",
            "project cost",
            "development cost",
            "price range",
            "estimated cost"
        ],
        question:
            "What is the expected project budget or cost range?",
        reason:
            "The available budget is not specified.",
        priority: "Medium"
    },
    {
        id: "technology",
        keywords: [
            "website",
            "application",
            "platform",
            "software",
            "system"
        ],
        check: [
            "technology stack",
            "tech stack",
            "programming language",
            "framework",
            "react",
            "angular",
            "vue",
            "node.js",
            "python",
            "java",
            "database"
        ],
        question:
            "Are there any preferred programming languages, frameworks, or database technologies?",
        reason:
            "Technology preferences are not clearly specified.",
        priority: "Low"
    },
    {
        id: "design",
        keywords: [
            "website",
            "application",
            "platform",
            "interface"
        ],
        check: [
            "design preference",
            "design reference",
            "color scheme",
            "brand guidelines",
            "figma",
            "wireframe",
            "prototype"
        ],
        question:
            "Do you have any design references, brand guidelines, or preferred visual styles?",
        reason:
            "Visual design expectations may need clarification.",
        priority: "Low"
    },
    {
        id: "maintenance",
        keywords: [
            "website",
            "application",
            "platform",
            "software",
            "system"
        ],
        check: [
            "maintenance",
            "ongoing support",
            "technical support",
            "updates",
            "bug fixes"
        ],
        question:
            "Who will handle maintenance, updates, and bug fixes after launch?",
        reason:
            "Post-launch responsibilities are not specified.",
        priority: "Low"
    }
];

// -------------------------------------------------------
// 2. CONTEXT-AWARE QUESTION GENERATION
// -------------------------------------------------------

function isRuleRelevant(text, rule) {
    return hasAnyPhrase(text, rule.keywords);
}

function isRuleAlreadyAddressed(text, rule) {
    return hasAnyPhrase(text, rule.check);
}

function generateClarificationQuestions(text) {
    const questions = [];

    for (const rule of CLARIFICATION_RULES) {
        if (!isRuleRelevant(text, rule)) {
            continue;
        }

        if (isRuleAlreadyAddressed(text, rule)) {
            continue;
        }

        questions.push(
            createQuestion(
                rule.id,
                rule.question,
                rule.reason,
                rule.priority
            )
        );
    }

    return questions;
}

function mergeClarificationQuestions(...questionGroups) {
    const combined = questionGroups.flat();

    return Utils.unique(
        combined,
        item => item.id
    );
}

function sortQuestionsByPriority(questions) {
    const rank = {
        High: 1,
        Medium: 2,
        Low: 3
    };

    return [...questions].sort((a, b) => {
        return rank[a.priority] - rank[b.priority];
    });
}

// -------------------------------------------------------
// 3. PROJECT COMPLEXITY DEFINITIONS
// -------------------------------------------------------

const COMPLEXITY_FACTORS = {
    authentication: {
        keywords: [
            "login",
            "register",
            "authentication",
            "user account"
        ],
        points: 2
    },

    payment: {
        keywords: [
            "payment",
            "upi",
            "checkout",
            "transaction"
        ],
        points: 3
    },

    database: {
        keywords: [
            "database",
            "store data",
            "save data",
            "records"
        ],
        points: 2
    },

    administration: {
        keywords: [
            "admin dashboard",
            "administrator",
            "manage users",
            "manage products"
        ],
        points: 2
    },

    integrations: {
        keywords: [
            "api",
            "integration",
            "third party",
            "external service"
        ],
        points: 3
    },

    notifications: {
        keywords: [
            "notification",
            "email alert",
            "sms",
            "reminder"
        ],
        points: 1
    },

    reporting: {
        keywords: [
            "analytics",
            "reports",
            "statistics"
        ],
        points: 2
    },

    search: {
        keywords: [
            "search",
            "filter",
            "sort"
        ],
        points: 1
    },

    media: {
        keywords: [
            "video streaming",
            "audio streaming",
            "media upload",
            "file upload"
        ],
        points: 2
    },

    location: {
        keywords: [
            "gps",
            "maps",
            "location tracking",
            "nearby places"
        ],
        points: 2
    }
};

// -------------------------------------------------------
// 4. COMPLEXITY CALCULATION
// -------------------------------------------------------

function calculateComplexityFactors(text) {
    const normalized = Utils.normalize(text);

    const factors = [];

    for (const [name, rule] of Object.entries(
        COMPLEXITY_FACTORS
    )) {
        if (hasAnyPhrase(normalized, rule.keywords)) {
            factors.push({
                name,
                points: rule.points,
                description:
                    name.charAt(0).toUpperCase() +
                    name.slice(1) +
                    " functionality detected."
            });
        }
    }

    return factors;
}

function calculateComplexityScore(text, requirements, risks, dependencies) {
    let score = 1;

    const factors = calculateComplexityFactors(text);

    for (const factor of factors) {
        score += factor.points;
    }

    score += Math.min(requirements.length, 10);

    score += Math.min(
        dependencies.length,
        5
    );

    score += Math.min(
        risks.filter(
            risk => risk.severity === "High"
        ).length,
        3
    );

    return {
        score: Math.min(score, 40),
        factors
    };
}

function getComplexityLevel(score) {
    if (score <= 7) {
        return {
            level: "Low",
            description:
                "The project appears to have a relatively small scope and limited implementation dependencies."
        };
    }

    if (score <= 17) {
        return {
            level: "Medium",
            description:
                "The project includes several features and may require multiple development components."
        };
    }

    return {
        level: "High",
        description:
            "The project appears to involve multiple interconnected features, dependencies, or technical considerations."
    };
}

// -------------------------------------------------------
// 5. PROJECT SCOPE ANALYSIS
// -------------------------------------------------------

function detectScopeKeywords(text) {
    const scopeRules = [
        {
            name: "User Management",
            keywords: [
                "users",
                "customers",
                "accounts",
                "registration"
            ]
        },
        {
            name: "Product or Content Management",
            keywords: [
                "products",
                "services",
                "content",
                "catalogue"
            ]
        },
        {
            name: "Transactions",
            keywords: [
                "payment",
                "purchase",
                "orders",
                "booking"
            ]
        },
        {
            name: "Communication",
            keywords: [
                "messages",
                "chat",
                "notifications",
                "email"
            ]
        },
        {
            name: "Administration",
            keywords: [
                "admin",
                "dashboard",
                "manage"
            ]
        },
        {
            name: "Data and Reporting",
            keywords: [
                "reports",
                "analytics",
                "statistics",
                "database"
            ]
        }
    ];

    const result = [];

    for (const rule of scopeRules) {
        if (hasAnyPhrase(text, rule.keywords)) {
            result.push(rule.name);
        }
    }

    return result;
}

function summarizeProjectScope(text, requirements) {
    const areas = detectScopeKeywords(text);

    return {
        areas,
        requirementCount: requirements.length,
        description: areas.length
            ? "The project request mentions " +
              areas.join(", ") +
              "."
            : "The project scope needs further clarification."
    };
}

// -------------------------------------------------------
// 6. IMPLEMENTATION RECOMMENDATIONS
// -------------------------------------------------------

function generateRecommendations(data) {
    const recommendations = [];

    if (data.contradictions.length > 0) {
        recommendations.push({
            id: "resolve-conflicts",
            title: "Resolve conflicting requirements",
            description:
                "Confirm the intended behavior for every detected contradiction before development begins.",
            priority: "High"
        });
    }

    if (data.risks.some(
        risk => risk.severity === "High"
    )) {
        recommendations.push({
            id: "review-high-risks",
            title: "Review important potential risks",
            description:
                "Clarify security, payment, and other high-impact implementation details.",
            priority: "High"
        });
    }

    if (data.unclearRequirements.length > 0) {
        recommendations.push({
            id: "clarify-requirements",
            title: "Clarify vague requirements",
            description:
                "Replace subjective descriptions with measurable and testable expectations.",
            priority: "High"
        });
    }

    if (data.missingRequirements.length > 0) {
        recommendations.push({
            id: "complete-project-details",
            title: "Complete project details",
            description:
                "Discuss missing project information with the client before finalizing the scope.",
            priority: "Medium"
        });
    }

    if (data.dependencies.length > 0) {
        recommendations.push({
            id: "plan-dependencies",
            title: "Plan feature dependencies",
            description:
                "Identify the supporting components required for the requested functionality.",
            priority: "Medium"
        });
    }

    recommendations.push({
        id: "confirm-acceptance",
        title: "Define acceptance criteria",
        description:
            "Agree on how each major requirement will be tested and accepted.",
        priority: "Medium"
    });

    recommendations.push({
        id: "review-before-development",
        title: "Review the project brief",
        description:
            "Share the prepared brief with the client and confirm all important decisions.",
        priority: "Medium"
    });

    return Utils.unique(
        recommendations,
        item => item.id
    );
}

// -------------------------------------------------------
// 7. PROJECT DESCRIPTION GENERATION
// -------------------------------------------------------

function createProjectDescription(text, category) {
    const cleanText = Utils.clean(text);

    if (!cleanText) {
        return "No project description provided.";
    }

    const shortText = Utils.truncate(
        cleanText,
        450
    );

    return (
        "This project is classified as " +
        category +
        ". The client describes the following objective: " +
        shortText
    );
}

// -------------------------------------------------------
// 8. REQUIREMENT SUMMARY GENERATION
// -------------------------------------------------------

function formatRequirementList(requirements) {
    if (!requirements.length) {
        return "No clear requirements were extracted.";
    }

    return requirements.map((item, index) => {
        return (
            (index + 1) +
            ". " +
            item.text +
            " [" +
            item.priority +
            " priority]"
        );
    }).join("\n");
}

function formatRiskList(risks) {
    if (!risks.length) {
        return "No potential risks were detected by the current rules.";
    }

    return risks.map((risk, index) => {
        return (
            (index + 1) +
            ". " +
            risk.title +
            " (" +
            risk.severity +
            ")\n" +
            risk.explanation +
            "\nRecommendation: " +
            risk.recommendation
        );
    }).join("\n\n");
}

function formatContradictionList(contradictions) {
    if (!contradictions.length) {
        return "No potential contradictions were detected.";
    }

    return contradictions.map((item, index) => {
        return (
            (index + 1) +
            ". " +
            item.title +
            "\n" +
            item.explanation +
            "\nQuestion: " +
            item.question
        );
    }).join("\n\n");
}

function formatDependencyList(dependencies) {
    if (!dependencies.length) {
        return "No specific dependencies were detected.";
    }

    return dependencies.map((item, index) => {
        return (
            (index + 1) +
            ". " +
            item.dependency +
            "\n" +
            item.explanation
        );
    }).join("\n\n");
}

// -------------------------------------------------------
// 9. CLARIFICATION SUMMARY
// -------------------------------------------------------

function formatQuestionList(questions) {
    if (!questions.length) {
        return "No additional clarification questions were generated.";
    }

    return questions.map((item, index) => {
        return (
            (index + 1) +
            ". " +
            item.question +
            "\nReason: " +
            item.reason
        );
    }).join("\n\n");
}

function getUnansweredQuestions(questions, answers) {
    return questions.filter(question => {
        return !Utils.clean(
            answers[question.id] || ""
        );
    });
}

function countAnsweredQuestions(questions, answers) {
    return questions.filter(question => {
        return Boolean(
            Utils.clean(answers[question.id] || "")
        );
    }).length;
}

// -------------------------------------------------------
// 10. EDITABLE PROJECT BRIEF
// -------------------------------------------------------

function generateEditableBrief(data) {
    const statistics = data.statistics;
    const complexity = data.complexity;

    const sections = [
        "BRIEFREADY — PROJECT BRIEF",
        "========================================",
        "",
        "1. PROJECT OVERVIEW",
        "----------------------------------------",
        "Project Category: " + data.category,
        "Review Status: " + data.reviewStatus.label,
        "Complexity: " + complexity.level,
        "",
        data.description,
        "",
        "2. ORIGINAL CLIENT REQUEST",
        "----------------------------------------",
        data.originalRequest,
        "",
        "3. CLEARLY STATED REQUIREMENTS",
        "----------------------------------------",
        formatRequirementList(data.requirements),
        "",
        "4. UNCLEAR REQUIREMENTS",
        "----------------------------------------",
        data.unclearRequirements.length
            ? data.unclearRequirements.map(
                (item, index) =>
                    (index + 1) + ". " + item.text
              ).join("\n")
            : "No unclear requirements detected.",
        "",
        "5. MISSING PROJECT INFORMATION",
        "----------------------------------------",
        data.missingRequirements.length
            ? data.missingRequirements.map(
                (item, index) =>
                    (index + 1) + ". " + item
              ).join("\n")
            : "No missing information detected by the current rules.",
        "",
        "6. POTENTIAL CONTRADICTIONS",
        "----------------------------------------",
        formatContradictionList(data.contradictions),
        "",
        "7. POTENTIAL RISKS",
        "----------------------------------------",
        formatRiskList(data.risks),
        "",
        "8. FEATURE DEPENDENCIES",
        "----------------------------------------",
        formatDependencyList(data.dependencies),
        "",
        "9. CLIENT CLARIFICATION QUESTIONS",
        "----------------------------------------",
        formatQuestionList(data.questions),
        "",
        "10. IMPLEMENTATION RECOMMENDATIONS",
        "----------------------------------------",
        data.recommendations.map(
            (item, index) =>
                (index + 1) +
                ". " +
                item.title +
                "\n" +
                item.description
        ).join("\n\n"),
        "",
        "11. ANALYSIS STATISTICS",
        "----------------------------------------",
        "Total Requirements: " + statistics.requirements,
        "High Priority: " + statistics.highPriority,
        "Medium Priority: " + statistics.mediumPriority,
        "Low Priority: " + statistics.lowPriority,
        "Potential Risks: " + statistics.risks,
        "Potential Contradictions: " + statistics.contradictions,
        "Dependencies: " + statistics.dependencies,
        "",
        "12. ANALYSIS LIMITATIONS",
        "----------------------------------------",
        "This report was generated using predefined rule-based checks.",
        "It does not replace professional technical review or client confirmation.",
        "",
        "Generated by BriefReady."
    ];

    return sections.join("\n");
}

// -------------------------------------------------------
// 11. CLIENT ANSWER INTEGRATION
// -------------------------------------------------------

function applyAnswersToQuestions(questions, answers) {
    return questions.map(question => ({
        ...question,
        answer: Utils.clean(
            answers[question.id] || ""
        )
    }));
}

function buildAnsweredQuestionSummary(questions, answers) {
    const answered = applyAnswersToQuestions(
        questions,
        answers
    );

    return answered.filter(
        item => item.answer
    );
}

function appendAnswersToBrief(brief, questions, answers) {
    const answered = buildAnsweredQuestionSummary(
        questions,
        answers
    );

    if (!answered.length) {
        return brief;
    }

    const answerSection = [
        "",
        "13. CLIENT ANSWERS",
        "----------------------------------------"
    ];

    for (const item of answered) {
        answerSection.push(
            "Question: " + item.question
        );

        answerSection.push(
            "Answer: " + item.answer
        );

        answerSection.push("");
    }

    return brief + "\n" + answerSection.join("\n");
}

// -------------------------------------------------------
// 12. MAIN PROJECT ANALYZER
// -------------------------------------------------------

function analyzeProject(requestText) {
    const validation = validateInput(requestText);

    if (!validation.valid) {
        return {
            success: false,
            errors: validation.errors
        };
    }

    const originalRequest = Utils.clean(requestText);

    const sentences = extractSentences(originalRequest);

    const category = detectProjectCategory(
        originalRequest
    );

    const extractedRequirements = extractRequirements(
        sentences
    );

    const requirementAnalysis = buildRequirementAnalysis(
        extractedRequirements
    );

    const unclearRequirements = getUnclearRequirements(
        extractedRequirements
    );

    const missingRequirements = detectMissingInformation(
        originalRequest
    );

    const riskAnalysis = buildRiskAnalysis(
        originalRequest,
        extractedRequirements
    );

    const dependencyAnalysis = buildDependencyAnalysis(
        originalRequest
    );

    const questionsFromMissing = generateClarificationQuestions(
        originalRequest
    );

    const questionsFromConflicts = createContradictionQuestions(
        riskAnalysis.contradictions
    );

    const questionsFromRisks = createRiskQuestions(
        riskAnalysis.risks
    );

    const questions = sortQuestionsByPriority(
        mergeClarificationQuestions(
            questionsFromMissing,
            questionsFromConflicts,
            questionsFromRisks
        )
    ).slice(0, 15);

    const complexityResult = calculateComplexityScore(
        originalRequest,
        requirementAnalysis.all,
        riskAnalysis.risks,
        dependencyAnalysis.all
    );

    const complexityLevel = getComplexityLevel(
        complexityResult.score
    );

    const complexity = {
        ...complexityResult,
        ...complexityLevel
    };

    const statistics = calculateAnalysisStatistics({
        requirements: requirementAnalysis.all,
        risks: riskAnalysis.risks,
        contradictions: riskAnalysis.contradictions,
        dependencies: dependencyAnalysis.all
    });

    const analysisData = {
        originalRequest,
        sentences,
        category,

        requirements: requirementAnalysis.all,

        unclearRequirements,

        missingRequirements,

        contradictions: riskAnalysis.contradictions,

        risks: riskAnalysis.risks,

        dependencies: dependencyAnalysis.all,

        questions,

        complexity,

        statistics
    };

    const reviewStatus = getReviewStatus(
        analysisData
    );

    const scope = summarizeProjectScope(
        originalRequest,
        requirementAnalysis.all
    );

    const description = createProjectDescription(
        originalRequest,
        category
    );

    const recommendations = generateRecommendations({
        ...analysisData,
        reviewStatus
    });

    const result = {
        ...analysisData,

        reviewStatus,

        scope,

        description,

        recommendations,

        requirementGroups: requirementAnalysis.grouped,

        requirementStatistics:
            requirementAnalysis.statistics,

        generatedAt: new Date().toISOString(),

        engine: "BriefReady Rule-Based Analysis Engine"
    };

    result.generatedBrief = generateEditableBrief(
        result
    );

    result.editedBrief = result.generatedBrief;

    const errors = validateAnalysisData({
        requirements: result.requirements,
        risks: result.risks,
        contradictions: result.contradictions,
        dependencies: result.dependencies
    });

    if (errors.length > 0) {
        throw new Error(errors.join(" "));
    }

    return {
        success: true,
        data: result
    };
}

// -------------------------------------------------------
// 13. STATE UPDATE
// -------------------------------------------------------

function updateAnalysisState(data) {
    state.originalRequest = data.originalRequest;
    state.sentences = data.sentences;
    state.category = data.category;
    state.requirements = data.requirements;
    state.clearRequirements = getClearRequirements(
        data.requirements
    );
    state.unclearRequirements = data.unclearRequirements;
    state.missingRequirements = data.missingRequirements;
    state.contradictions = data.contradictions;
    state.risks = data.risks;
    state.questions = data.questions;
    state.dependencies = data.dependencies;
    state.priorities = countPriorities(
        data.requirements
    );
    state.answers = {};
    state.generatedBrief = data.generatedBrief;
    state.editedBrief = data.generatedBrief;
    state.complexity = data.complexity;
    state.status = data.reviewStatus;
    state.analysisComplete = true;
    state.lastAnalysis = data.generatedAt;
    state.errors = [];
}

// -------------------------------------------------------
// 14. REGENERATE BRIEF AFTER ANSWERS
// -------------------------------------------------------

function regenerateBriefWithAnswers() {
    if (!state.analysisComplete) {
        return "";
    }

    const baseData = {
        originalRequest: state.originalRequest,
        category: state.category,
        reviewStatus: state.status,
        complexity: state.complexity,
        statistics: calculateAnalysisStatistics({
            requirements: state.requirements,
            risks: state.risks,
            contradictions: state.contradictions,
            dependencies: state.dependencies
        }),
        description: createProjectDescription(
            state.originalRequest,
            state.category
        ),
        requirements: state.requirements,
        unclearRequirements: state.unclearRequirements,
        missingRequirements: state.missingRequirements,
        contradictions: state.contradictions,
        risks: state.risks,
        dependencies: state.dependencies,
        questions: state.questions,
        recommendations: generateRecommendations({
            requirements: state.requirements,
            unclearRequirements: state.unclearRequirements,
            missingRequirements: state.missingRequirements,
            contradictions: state.contradictions,
            risks: state.risks,
            dependencies: state.dependencies
        })
    };

    const brief = generateEditableBrief(baseData);

    return appendAnswersToBrief(
        brief,
        state.questions,
        state.answers
    );
}

// -------------------------------------------------------
// 15. ANALYSIS RESULT SUMMARY
// -------------------------------------------------------

function getAnalysisSummary(data) {
    return {
        category: data.category,
        status: data.reviewStatus.label,
        requirements: data.requirements.length,
        unclear: data.unclearRequirements.length,
        missing: data.missingRequirements.length,
        risks: data.risks.length,
        contradictions: data.contradictions.length,
        dependencies: data.dependencies.length,
        questions: data.questions.length,
        complexity: data.complexity.level
    };
}

function createAnalysisTimestamp() {
    return new Date().toLocaleString();
}

// -------------------------------------------------------
// 16. PART 3 VALIDATION
// -------------------------------------------------------

function validateGeneratedBrief(brief) {
    if (typeof brief !== "string") {
        return {
            valid: false,
            message: "The generated brief is not text."
        };
    }

    if (brief.trim().length < 50) {
        return {
            valid: false,
            message: "The generated brief is incomplete."
        };
    }

    return {
        valid: true,
        message: "Brief generated successfully."
    };
}

function getQuestionProgress() {
    const total = state.questions.length;

    const answered = countAnsweredQuestions(
        state.questions,
        state.answers
    );

    return {
        total,
        answered,
        remaining: total - answered,
        percentage: total
            ? Math.round((answered / total) * 100)
            : 100
    };
}

// -------------------------------------------------------
// END OF PART 3
// Continue directly with Part 4.
// Do not close the main IIFE yet.
// -------------------------------------------------------

/*
=========================================================
 BRIEFREADY v7.0
 PART 4 OF 4 — USER INTERFACE AND EVENT CONTROLLER
=========================================================
 Adds:
 1. Analyze button functionality
 2. Clear button functionality
 3. Character counter
 4. Results rendering
 5. Requirement display
 6. Risk display
 7. Contradiction display
 8. Dependency display
 9. Clarification answer inputs
10. Editable project brief
11. Copy brief
12. Download brief
13. Regenerate brief
14. Error handling
15. Event initialization
=========================================================
*/

// -------------------------------------------------------
// 1. HTML ESCAPING AND DISPLAY HELPERS
// -------------------------------------------------------

function safeText(value) {
    return Utils.escapeHTML(
        String(value ?? "")
    );
}

function displayValue(value, fallback = "Not specified") {
    const cleanValue = Utils.clean(
        String(value ?? "")
    );

    return cleanValue
        ? safeText(cleanValue)
        : safeText(fallback);
}

function createSectionTitle(title, description = "") {
    return `
        <div class="result-section-heading">
            <h3>${safeText(title)}</h3>
            ${
                description
                    ? `<p>${safeText(description)}</p>`
                    : ""
            }
        </div>
    `;
}

function createEmptyMessage(message) {
    return `
        <p class="result-empty-message">
            ${safeText(message)}
        </p>
    `;
}

function createStatusClass(value) {
    return String(value || "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-");
}

// -------------------------------------------------------
// 2. REQUIREMENT DISPLAY
// -------------------------------------------------------

function renderRequirementItem(requirement, index) {
    const item = typeof requirement === "string"
        ? {
            text: requirement,
            priority: "Low",
            category: "General"
        }
        : requirement;

    return `
        <article class="result-item">
            <div class="result-item-header">
                <strong>
                    ${index + 1}. ${safeText(item.text)}
                </strong>

                <span class="status-label ${createStatusClass(item.priority)}">
                    ${safeText(item.priority || "Low")}
                </span>
            </div>

            <p class="result-item-meta">
                Category: ${safeText(item.category || "General")}
            </p>

            ${
                item.priorityReason
                    ? `<p class="result-item-meta">Priority reason: ${safeText(item.priorityReason)}</p>`
                    : ""
            }
        </article>
    `;
}

function renderRequirements(requirements) {
    if (!requirements.length) {
        return createEmptyMessage(
            "No clear requirements were extracted."
        );
    }

    return requirements
        .map(renderRequirementItem)
        .join("");
}

// -------------------------------------------------------
// 3. UNCLEAR REQUIREMENTS DISPLAY
// -------------------------------------------------------

function renderUnclearRequirements(items) {
    if (!items.length) {
        return createEmptyMessage(
            "No unclear requirements were detected."
        );
    }

    return items.map((item, index) => {
        const content = typeof item === "string"
            ? item
            : item.text || "Unclear requirement";

        return `
            <article class="result-item">
                <strong>${index + 1}. ${safeText(content)}</strong>
                <p class="result-item-meta">
                    This statement may need a more specific explanation.
                </p>
            </article>
        `;
    }).join("");
}

// -------------------------------------------------------
// 4. MISSING INFORMATION DISPLAY
// -------------------------------------------------------

function renderMissingInformation(items) {
    if (!items.length) {
        return createEmptyMessage(
            "No missing information was detected by the current rules."
        );
    }

    return items.map((item, index) => {
        const content = typeof item === "string"
            ? item
            : item.title || item.name || item.text || "Unspecified detail";

        return `
            <article class="result-item">
                <strong>${index + 1}. ${safeText(content)}</strong>
                <p class="result-item-meta">
                    Consider confirming this detail with the client.
                </p>
            </article>
        `;
    }).join("");
}

// -------------------------------------------------------
// 5. CONTRADICTION DISPLAY
// -------------------------------------------------------

function renderContradictions(items) {
    if (!items.length) {
        return createEmptyMessage(
            "No potential contradictions were detected by the current rules."
        );
    }

    return items.map((item, index) => {
        return `
            <article class="result-item risk-item">
                <div class="result-item-header">
                    <strong>
                        ${index + 1}. ${safeText(item.title)}
                    </strong>

                    <span class="status-label high">
                        ${safeText(item.severity || "High")}
                    </span>
                </div>

                <p>${safeText(item.explanation)}</p>

                <p class="result-recommendation">
                    <strong>Client clarification:</strong>
                    ${safeText(item.question)}
                </p>
            </article>
        `;
    }).join("");
}

// -------------------------------------------------------
// 6. POTENTIAL RISK DISPLAY
// -------------------------------------------------------

function renderRisks(items) {
    if (!items.length) {
        return createEmptyMessage(
            "No potential risks were detected by the current rules."
        );
    }

    return items.map((item, index) => {
        return `
            <article class="result-item risk-item">
                <div class="result-item-header">
                    <strong>
                        ${index + 1}. ${safeText(item.title)}
                    </strong>

                    <span class="status-label ${createStatusClass(item.severity)}">
                        ${safeText(item.severity)}
                    </span>
                </div>

                <p>${safeText(item.explanation)}</p>

                <p class="result-recommendation">
                    <strong>Recommendation:</strong>
                    ${safeText(item.recommendation)}
                </p>
            </article>
        `;
    }).join("");
}

// -------------------------------------------------------
// 7. DEPENDENCY DISPLAY
// -------------------------------------------------------

function renderDependencies(items) {
    if (!items.length) {
        return createEmptyMessage(
            "No specific feature dependencies were detected."
        );
    }

    return items.map((item, index) => {
        return `
            <article class="result-item">
                <div class="result-item-header">
                    <strong>
                        ${index + 1}. ${safeText(item.dependency)}
                    </strong>

                    <span class="status-label ${createStatusClass(item.priority)}">
                        ${safeText(item.priority)}
                    </span>
                </div>

                <p>${safeText(item.explanation)}</p>
            </article>
        `;
    }).join("");
}

// -------------------------------------------------------
// 8. RECOMMENDATION DISPLAY
// -------------------------------------------------------

function renderRecommendations(items) {
    if (!items.length) {
        return createEmptyMessage(
            "No additional recommendations."
        );
    }

    return items.map((item, index) => {
        return `
            <article class="result-item">
                <div class="result-item-header">
                    <strong>
                        ${index + 1}. ${safeText(item.title)}
                    </strong>

                    <span class="status-label ${createStatusClass(item.priority)}">
                        ${safeText(item.priority)}
                    </span>
                </div>

                <p>${safeText(item.description)}</p>
            </article>
        `;
    }).join("");
}

// -------------------------------------------------------
// 9. SUMMARY CARDS
// -------------------------------------------------------

function renderSummaryCards(data) {
    const statistics = data.statistics;

    const cards = [
        {
            title: "Clearly Stated",
            value: data.requirements.length,
            description: "Extracted requirements"
        },
        {
            title: "Unclear",
            value: data.unclearRequirements.length,
            description: "Need clarification"
        },
        {
            title: "Missing",
            value: data.missingRequirements.length,
            description: "Details not specified"
        },
        {
            title: "Potential Risks",
            value: statistics.risks,
            description: "Items to review"
        }
    ];

    return `
        <div class="summary-grid">
            ${cards.map(card => `
                <article class="summary-card">
                    <h4>${safeText(card.title)}</h4>
                    <div class="summary-card-value">
                        ${card.value}
                    </div>
                    <p>${safeText(card.description)}</p>
                </article>
            `).join("")}
        </div>
    `;
}

// -------------------------------------------------------
// 10. PRIORITY SUMMARY
// -------------------------------------------------------

function renderPrioritySummary(requirements) {
    const priorities = countPriorities(requirements);

    return `
        <div class="priority-summary">
            <div class="priority-box">
                <strong>${priorities.high}</strong>
                <span>High priority</span>
            </div>

            <div class="priority-box">
                <strong>${priorities.medium}</strong>
                <span>Medium priority</span>
            </div>

            <div class="priority-box">
                <strong>${priorities.low}</strong>
                <span>Low priority</span>
            </div>
        </div>
    `;
}

// -------------------------------------------------------
// 11. COMPLEXITY DISPLAY
// -------------------------------------------------------

function renderComplexity(complexity) {
    return `
        <article class="result-item">
            <div class="result-item-header">
                <strong>
                    ${safeText(complexity.level)} Complexity
                </strong>

                <span class="status-label ${createStatusClass(complexity.level)}">
                    Score: ${complexity.score}/40
                </span>
            </div>

            <p>${safeText(complexity.description)}</p>

            ${
                complexity.factors.length
                    ? `
                        <h4>Detected complexity factors</h4>
                        <ul>
                            ${complexity.factors.map(factor => `
                                <li>
                                    ${safeText(factor.name)}
                                    — ${factor.points} points
                                </li>
                            `).join("")}
                        </ul>
                    `
                    : createEmptyMessage(
                        "No additional complexity factors were detected."
                    )
            }

            <p class="result-item-meta">
                This is a rule-based estimate, not a final development effort calculation.
            </p>
        </article>
    `;
}

// -------------------------------------------------------
// 12. CLARIFICATION QUESTION DISPLAY
// -------------------------------------------------------

function renderClarificationQuestions(questions) {
    if (!questions.length) {
        return createEmptyMessage(
            "No additional clarification questions were generated."
        );
    }

    return `
        <div class="clarification-list">
            ${questions.map((item, index) => `
                <article class="result-item question-item">
                    <div class="result-item-header">
                        <strong>
                            ${index + 1}. ${safeText(item.question)}
                        </strong>

                        <span class="status-label ${createStatusClass(item.priority)}">
                            ${safeText(item.priority)}
                        </span>
                    </div>

                    <p class="result-item-meta">
                        ${safeText(item.reason)}
                    </p>

                    <label for="answer-${safeText(item.id)}">
                        Client answer
                    </label>

                    <input
                        type="text"
                        id="answer-${safeText(item.id)}"
                        data-question-id="${safeText(item.id)}"
                        value="${safeText(state.answers[item.id] || "")}"
                        placeholder="Enter the client's answer..."
                    />
                </article>
            `).join("")}
        </div>

        <p id="answerProgress" class="result-item-meta">
            ${getQuestionProgress().answered}
            of ${getQuestionProgress().total}
            questions answered.
        </p>
    `;
}

// -------------------------------------------------------
// 13. REVIEW STATUS DISPLAY
// -------------------------------------------------------

function renderReviewStatus(status) {
    return `
        <article class="review-status">
            <h3>Review Status</h3>

            <strong class="status-label ${createStatusClass(status.level)}">
                ${safeText(status.label)}
            </strong>

            <p>${safeText(status.reason)}</p>
        </article>
    `;
}

// -------------------------------------------------------
// 14. PROJECT BRIEF EDITOR
// -------------------------------------------------------

function renderBriefEditor(brief) {
    return `
        <section class="brief-editor-section">
            <div class="result-section-heading">
                <h3>Editable Project Brief</h3>
                <p>
                    Review and edit the generated brief before sharing it.
                </p>
            </div>

            <textarea
                id="editableBrief"
                rows="22"
                spellcheck="true"
                aria-label="Editable project brief"
            >${safeText(brief)}</textarea>

            <div class="brief-actions">
                <button
                    type="button"
                    id="copyBrief"
                >
                    Copy Brief
                </button>

                <button
                    type="button"
                    id="downloadBrief"
                >
                    Download Brief
                </button>

                <button
                    type="button"
                    id="regenerateBrief"
                >
                    Regenerate Brief
                </button>
            </div>

            <p id="briefMessage" aria-live="polite"></p>
        </section>
    `;
}

// -------------------------------------------------------
// 15. COMPLETE RESULTS RENDERING
// -------------------------------------------------------

function renderAnalysisResults(data) {
    if (!DOM.results) {
        throw new Error(
            'The results element with id="results" was not found.'
        );
    }

    const html = `
        <div class="analysis-results">

            <div class="analysis-header">
                <h2>BriefReady Analysis</h2>

                <p>
                    Analysis completed using predefined
                    rule-based checks.
                </p>

                <p class="result-item-meta">
                    Generated: ${safeText(
                        new Date(data.generatedAt).toLocaleString()
                    )}
                </p>
            </div>

            ${renderReviewStatus(data.reviewStatus)}

            ${createSectionTitle(
                "Analysis Overview",
                "Summary of the project request."
            )}

            ${renderSummaryCards(data)}

            ${createSectionTitle(
                "Project Information"
            )}

            <article class="result-item">
                <p>
                    <strong>Project Category:</strong>
                    ${safeText(data.category)}
                </p>

                <p>
                    <strong>Project Scope:</strong>
                    ${safeText(data.scope.description)}
                </p>
            </article>

            ${createSectionTitle(
                "Requirement Priorities"
            )}

            ${renderPrioritySummary(data.requirements)}

            ${createSectionTitle(
                "Clearly Stated Requirements"
            )}

            ${renderRequirements(data.requirements)}

            ${createSectionTitle(
                "Unclear Requirements"
            )}

            ${renderUnclearRequirements(
                data.unclearRequirements
            )}

            ${createSectionTitle(
                "Missing Project Information"
            )}

            ${renderMissingInformation(
                data.missingRequirements
            )}

            ${createSectionTitle(
                "Potential Contradictions",
                "Statements that may conflict and need client confirmation."
            )}

            ${renderContradictions(data.contradictions)}

            ${createSectionTitle(
                "Potential Risks",
                "These are possible concerns identified by rule-based checks, not confirmed defects."
            )}

            ${renderRisks(data.risks)}

            ${createSectionTitle(
                "Feature Dependencies"
            )}

            ${renderDependencies(data.dependencies)}

            ${createSectionTitle(
                "Project Complexity"
            )}

            ${renderComplexity(data.complexity)}

            ${createSectionTitle(
                "Client Clarification Questions",
                "Enter answers to update the generated project brief."
            )}

            ${renderClarificationQuestions(data.questions)}

            ${createSectionTitle(
                "Implementation Recommendations"
            )}

            ${renderRecommendations(data.recommendations)}

            ${renderBriefEditor(data.generatedBrief)}

            <p class="analysis-disclaimer">
                BriefReady uses predefined rules and keyword patterns.
                Its results should be reviewed and confirmed by the client
                and development team.
            </p>

        </div>
    `;

    DOM.results.innerHTML = html;

    attachResultEventListeners();

    state.editedBrief = data.generatedBrief;
}

// -------------------------------------------------------
// 16. ANSWER INPUT EVENT HANDLERS
// -------------------------------------------------------

function handleQuestionAnswer(event) {
    const target = event.target;

    if (!target || !target.dataset) {
        return;
    }

    const questionId = target.dataset.questionId;

    if (!questionId) {
        return;
    }

    state.answers[questionId] = target.value;

    updateAnswerProgress();
}

function updateAnswerProgress() {
    const progressElement = document.getElementById(
        "answerProgress"
    );

    if (!progressElement) {
        return;
    }

    const progress = getQuestionProgress();

    progressElement.textContent =
        progress.answered +
        " of " +
        progress.total +
        " questions answered.";
}

// -------------------------------------------------------
// 17. BRIEF EDIT EVENT
// -------------------------------------------------------

function handleBriefEdit(event) {
    if (!event.target) {
        return;
    }

    state.editedBrief = event.target.value;
}

// -------------------------------------------------------
// 18. COPY BRIEF
// -------------------------------------------------------

async function copyBriefToClipboard() {
    const editor = document.getElementById(
        "editableBrief"
    );

    const message = document.getElementById(
        "briefMessage"
    );

    if (!editor) {
        return;
    }

    const text = editor.value;

    try {
        if (
            navigator.clipboard &&
            window.isSecureContext
        ) {
            await navigator.clipboard.writeText(text);
        } else {
            editor.focus();
            editor.select();

            const copied = document.execCommand("copy");

            if (!copied) {
                throw new Error(
                    "Clipboard copy was not available."
                );
            }

            editor.setSelectionRange(0, 0);
        }

        if (message) {
            message.textContent =
                "Project brief copied successfully.";
        }
    } catch (error) {
        if (message) {
            message.textContent =
                "Copy failed. Select the brief text and copy it manually.";
        }

        console.error("BriefReady copy error:", error);
    }
}

// -------------------------------------------------------
// 19. DOWNLOAD BRIEF
// -------------------------------------------------------

function downloadBriefFile() {
    const editor = document.getElementById(
        "editableBrief"
    );

    const message = document.getElementById(
        "briefMessage"
    );

    if (!editor) {
        return;
    }

    const content = editor.value;

    if (!content.trim()) {
        if (message) {
            message.textContent =
                "There is no brief to download.";
        }

        return;
    }

    try {
        const blob = new Blob(
            [content],
            {
                type: "text/plain;charset=utf-8"
            }
        );

        const url = URL.createObjectURL(blob);

        const link = document.createElement("a");

        link.href = url;
        link.download = "BriefReady_Project_Brief.txt";

        document.body.appendChild(link);

        link.click();

        link.remove();

        URL.revokeObjectURL(url);

        if (message) {
            message.textContent =
                "Project brief download started.";
        }
    } catch (error) {
        if (message) {
            message.textContent =
                "Unable to download the brief.";
        }

        console.error("BriefReady download error:", error);
    }
}

// -------------------------------------------------------
// 20. REGENERATE BRIEF
// -------------------------------------------------------

function regenerateEditableBrief() {
    if (!state.analysisComplete) {
        return;
    }

    const updatedBrief = regenerateBriefWithAnswers();

    const validation = validateGeneratedBrief(
        updatedBrief
    );

    if (!validation.valid) {
        showResultMessage(validation.message);
        return;
    }

    state.editedBrief = updatedBrief;

    const editor = document.getElementById(
        "editableBrief"
    );

    const message = document.getElementById(
        "briefMessage"
    );

    if (editor) {
        editor.value = updatedBrief;
    }

    if (message) {
        message.textContent =
            "Brief regenerated with the latest client answers.";
    }
}

// -------------------------------------------------------
// 21. RESULT EVENT LISTENERS
// -------------------------------------------------------

function attachResultEventListeners() {
    const answerInputs = DOM.results.querySelectorAll(
        "[data-question-id]"
    );

    answerInputs.forEach(input => {
        input.addEventListener(
            "input",
            handleQuestionAnswer
        );
    });

    const editor = document.getElementById(
        "editableBrief"
    );

    if (editor) {
        editor.addEventListener(
            "input",
            handleBriefEdit
        );
    }

    const copyButton = document.getElementById(
        "copyBrief"
    );

    if (copyButton) {
        copyButton.addEventListener(
            "click",
            copyBriefToClipboard
        );
    }

    const downloadButton = document.getElementById(
        "downloadBrief"
    );

    if (downloadButton) {
        downloadButton.addEventListener(
            "click",
            downloadBriefFile
        );
    }

    const regenerateButton = document.getElementById(
        "regenerateBrief"
    );

    if (regenerateButton) {
        regenerateButton.addEventListener(
            "click",
            regenerateEditableBrief
        );
    }
}

// -------------------------------------------------------
// 22. RESULT MESSAGE
// -------------------------------------------------------

function showResultMessage(message) {
    if (!DOM.results) {
        return;
    }

    const oldMessage = DOM.results.querySelector(
        ".briefready-message"
    );

    if (oldMessage) {
        oldMessage.remove();
    }

    const element = document.createElement("p");

    element.className = "briefready-message";

    element.textContent = String(message);

    DOM.results.prepend(element);
}

// -------------------------------------------------------
// 23. ANALYZE BUTTON STATE
// -------------------------------------------------------

function setAnalyzeButtonLoading(loading) {
    if (!DOM.analyze) {
        return;
    }

    DOM.analyze.disabled = loading;

    DOM.analyze.textContent = loading
        ? "Analyzing..."
        : "Analyze Project";
}

// -------------------------------------------------------
// 24. INPUT CHARACTER COUNTER
// -------------------------------------------------------

function updateCharacterCounter() {
    if (!DOM.input || !DOM.counter) {
        return;
    }

    const length = DOM.input.value.length;

    DOM.counter.textContent =
        length + " / " + CONFIG.maxCharacters + " characters";
}

// -------------------------------------------------------
// 25. ANALYZE BUTTON HANDLER
// -------------------------------------------------------

async function handleAnalyzeClick() {
    if (state.isAnalyzing) {
        return;
    }

    if (!DOM.input) {
        console.error(
            'BriefReady: textarea "projectRequest" not found.'
        );

        return;
    }

    const requestText = DOM.input.value;

    const validation = validateInput(requestText);

    if (!validation.valid) {
        showInputError(validation.errors.join(" "));

        return;
    }

    state.isAnalyzing = true;

    setAnalyzeButtonLoading(true);

    clearInputError();

    try {
        await new Promise(resolve =>
            setTimeout(resolve, 100)
        );

        const result = analyzeProject(requestText);

        if (!result.success) {
            showInputError(
                result.errors.join(" ")
            );

            return;
        }

        updateAnalysisState(result.data);

        renderAnalysisResults(result.data);

        if (DOM.results) {
            DOM.results.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });
        }

    } catch (error) {
        console.error(
            "BriefReady analysis error:",
            error
        );

        showAnalysisError(
            "Something went wrong while analyzing the project. Please check your input and try again."
        );

    } finally {
        state.isAnalyzing = false;

        setAnalyzeButtonLoading(false);
    }
}

// -------------------------------------------------------
// 26. INPUT ERROR DISPLAY
// -------------------------------------------------------

function showInputError(message) {
    if (!DOM.results) {
        alert(message);
        return;
    }

    DOM.results.innerHTML = `
        <div class="analysis-error" role="alert">
            <h3>Check Your Project Request</h3>
            <p>${safeText(message)}</p>
        </div>
    `;

    DOM.results.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });
}

function clearInputError() {
    if (!DOM.results) {
        return;
    }

    const error = DOM.results.querySelector(
        ".analysis-error"
    );

    if (error) {
        error.remove();
    }
}

function showAnalysisError(message) {
    if (!DOM.results) {
        alert(message);
        return;
    }

    DOM.results.innerHTML = `
        <div class="analysis-error" role="alert">
            <h3>Analysis Error</h3>
            <p>${safeText(message)}</p>
            <p>Please try again.</p>
        </div>
    `;
}

// -------------------------------------------------------
// 27. CLEAR APPLICATION STATE
// -------------------------------------------------------

function resetApplicationState() {
    state.originalRequest = "";
    state.sentences = [];
    state.category = "";
    state.requirements = [];
    state.clearRequirements = [];
    state.unclearRequirements = [];
    state.missingRequirements = [];
    state.contradictions = [];
    state.risks = [];
    state.questions = [];
    state.dependencies = [];
    state.priorities = {};
    state.answers = {};
    state.editedBrief = "";
    state.generatedBrief = "";
    state.complexity = {};
    state.status = "";
    state.analysisComplete = false;
    state.isAnalyzing = false;
    state.lastAnalysis = null;
    state.errors = [];
}

// -------------------------------------------------------
// 28. EMPTY RESULTS DISPLAY
// -------------------------------------------------------

function renderEmptyState() {
    if (!DOM.results) {
        return;
    }

    DOM.results.innerHTML = `
        <div class="empty-state">
            <h2>Your analysis will appear here</h2>

            <p>
                Enter your project request above and click
                Analyze Project to identify requirements,
                potential risks, contradictions, and missing details.
            </p>
        </div>
    `;
}

// -------------------------------------------------------
// 29. CLEAR BUTTON HANDLER
// -------------------------------------------------------

function handleClearClick() {
    if (state.isAnalyzing) {
        return;
    }

    if (DOM.input) {
        DOM.input.value = "";
    }

    resetApplicationState();

    updateCharacterCounter();

    renderEmptyState();

    clearInputError();

    if (DOM.input) {
        DOM.input.focus();
    }
}

// -------------------------------------------------------
// 30. INPUT EVENT HANDLER
// -------------------------------------------------------

function handleInputChange() {
    updateCharacterCounter();

    clearInputError();
}

// -------------------------------------------------------
// 31. INITIALIZE APPLICATION
// -------------------------------------------------------

function initializeBriefReady() {
    if (!DOM.input) {
        console.error(
            'BriefReady initialization failed: "projectRequest" not found.'
        );

        return;
    }

    if (!DOM.analyze) {
        console.error(
            'BriefReady initialization failed: "analyzeBtn" not found.'
        );

        return;
    }

    if (!DOM.clear) {
        console.error(
            'BriefReady initialization failed: "clearBtn" not found.'
        );

        return;
    }

    if (!DOM.results) {
        console.error(
            'BriefReady initialization failed: "results" not found.'
        );

        return;
    }

    DOM.analyze.addEventListener(
        "click",
        handleAnalyzeClick
    );

    DOM.clear.addEventListener(
        "click",
        handleClearClick
    );

    DOM.input.addEventListener(
        "input",
        handleInputChange
    );

    updateCharacterCounter();

    renderEmptyState();

    console.info(
        "BriefReady v7.0 initialized successfully."
    );
}

// -------------------------------------------------------
// 32. START APPLICATION
// -------------------------------------------------------

if (document.readyState === "loading") {
    document.addEventListener(
        "DOMContentLoaded",
        initializeBriefReady
    );
} else {
    initializeBriefReady();
}

// -------------------------------------------------------
// END OF PART 4
// CLOSE MAIN APPLICATION SCOPE
// -------------------------------------------------------

})();
