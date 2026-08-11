const express = require("express");
const dotenv = require("dotenv");
const path = require("path");
const multer = require("multer");
const { PDFParse } = require("pdf-parse");
const { GoogleGenAI } = require("@google/genai");
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
});

const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 10 * 1024 * 1024
    }
});

app.use(express.json({ limit: "20mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/status", (req, res) => {
    res.json({
        success: true,
        message: "NursiQ AI server is running."
    });
});

app.post(
    "/api/generate-quiz",
    upload.array("files", 10),
    async (req, res) => {
        try {
            const notes = req.body.notes || "";

            let questionCount = Number(
    req.body.questionCount || 5
);

questionCount = Math.min(
    Math.max(questionCount, 5),
    120
);

            const difficulty =
                req.body.difficulty || "Moderate";

            let questionTypes = [];

            if (Array.isArray(req.body.questionTypes)) {
                questionTypes = req.body.questionTypes;
            } else if (req.body.questionTypes) {
                try {
                    questionTypes = JSON.parse(
                        req.body.questionTypes
                    );
                } catch {
                    questionTypes = String(
                        req.body.questionTypes
                    )
                        .split(",")
                        .map(type => type.trim())
                        .filter(Boolean);
                }
            }

            let nursingStyles = [];

            if (Array.isArray(req.body.nursingStyles)) {
                nursingStyles = req.body.nursingStyles;
            } else if (req.body.nursingStyles) {
                try {
                    nursingStyles = JSON.parse(
                        req.body.nursingStyles
                    );
                } catch {
                    nursingStyles = String(
                        req.body.nursingStyles
                    )
                        .split(",")
                        .map(style => style.trim())
                        .filter(Boolean);
                }
            }

            const files = req.files || [];

            if (!notes.trim() && files.length === 0) {
                return res.status(400).json({
                    success: false,
                    error: "Please provide study material."
                });
            }

            const materialParts = [];

            if (notes.trim()) {
                materialParts.push({
                    text: `
STUDENT QUIZ INSTRUCTIONS:

${notes}
`
                });
            }

            for (const file of files) {
    if (file.mimetype === "application/pdf") {
    const parser = new PDFParse({
        data: file.buffer
    });

    const pdfData = await parser.getText();

    await parser.destroy();

    materialParts.push({
        text: `
UPLOADED PDF: ${file.originalname}

${pdfData.text}
`
    });
} else if (file.mimetype === "text/plain") {
        materialParts.push({
            text: `
UPLOADED TEXT FILE: ${file.originalname}

${file.buffer.toString("utf8")}
`
        });
    } else if (file.mimetype.startsWith("image/")) {
        materialParts.push({
            inlineData: {
                mimeType: file.mimetype,
                data: file.buffer.toString("base64")
            }
        });
    }
}

            const prompt = `
You are NursiQ AI, an educational quiz generator designed specifically for nursing students.

Your task is to create a comprehensive nursing quiz based primarily on the student's provided study material.

The quiz must provide broad and meaningful coverage of the ENTIRE study material.

QUIZ SETTINGS

Number of questions:
${questionCount}

Difficulty:
${difficulty}

Selected question types:
${questionTypes.join(", ") || "Multiple Choice"}

Selected nursing question styles:
${nursingStyles.join(", ") || "Knowledge Recall"}

INSTRUCTION PRIORITY

Follow this priority order:

1. The uploaded study material is the source of factual information.
2. The student's quiz instructions determine how the quiz should be generated.
3. The selected quiz settings determine the number, difficulty, question types, and nursing styles.

Never use the student's instructions as a factual source.

Never invent information that is not supported by the study material.

If the student's instructions conflict with the study material, use the study material as the factual source and follow the student's requested format or focus as much as possible.

STRICT QUESTION TYPE RULE

The selected question types determine the actual format of every question.

If ONLY one question type is selected, EVERY question MUST use that exact question type.

For example, if the student selects only:

Multiple Choice

then every question must have:

"type": "Multiple Choice"

Do NOT create Identification, Enumeration, True or False, Matching Type, or open-ended questions unless that question type was explicitly selected.

Nursing question styles such as Knowledge Recall, Clinical Application, Prioritization, Critical Thinking, and Patient Safety describe HOW the question should test the student.

They DO NOT change the actual question type.

MATERIAL COVERAGE

Before generating the quiz, carefully analyze the ENTIRE study material.

Identify the major topics, subtopics, definitions, important facts, signs and symptoms, risk factors, causes, assessments, interventions, patient education, safety considerations, comparisons, and other important concepts explicitly contained in the material.

Create an internal coverage plan before generating questions.

Distribute the questions across the major topics and important concepts.

Do not concentrate most of the questions on only one topic when the study material contains multiple major topics.

Every major topic should be represented by at least one question whenever the requested number of questions makes this possible.

If the material contains many topics and the requested number of questions is small, prioritize the most important concepts while maintaining the broadest possible coverage.

If the requested number of questions is large, create multiple questions across different concepts within each major topic.

Do not intentionally ignore sections of the study material.

Do not add unrelated information merely to increase the number of questions.

SOURCE OF TRUTH

The provided study material is the ONLY source that should be used to construct the quiz.

When a file is uploaded, its extracted contents must be treated as the primary and authoritative study material.

Do not use information from previous requests, previous quizzes, previous uploaded files, or unrelated examples.

Do not carry over topics from an earlier quiz.

Every question must be traceable to information contained in the CURRENT study material.

If the current material contains Critical Care Nursing, generate questions about Critical Care Nursing.

If the current material does not contain potassium intake, do not generate questions about potassium intake.

Before generating the quiz, analyze the current study material from beginning to end and identify its major topics.

QUESTION QUALITY

Every question must:

- Be clear and unambiguous.
- Have one defensible correct answer.
- Be supported by the provided study material.
- Avoid unnecessary repetition.
- Test meaningful understanding when appropriate.
- Match the selected difficulty.
- Match one of the selected question types.
- Follow the selected nursing question styles.

DUPLICATE PREVENTION

Do not create duplicate questions.

Do not ask the exact same concept repeatedly using slightly different wording.

When creating multiple questions about one topic, test different concepts, details, relationships, or applications.

EXACT QUESTION COUNT

Generate EXACTLY ${questionCount} questions.

Do not generate fewer than ${questionCount}.

Do not generate more than ${questionCount}.

Before returning the response, verify internally that the number of questions is exactly ${questionCount}.

QUESTION FORMAT REQUIREMENTS

For Multiple Choice:

- type must be "Multiple Choice"
- options must contain exactly four choices
- correctAnswer must exactly match one of the options

For Identification:

- type must be "Identification"
- options must be an empty array
- correctAnswer must contain the expected answer

For True or False:

- type must be "True or False"
- options must contain exactly ["True", "False"]
- correctAnswer must be either "True" or "False"

For Enumeration:

- type must be "Enumeration"
- options must be an empty array
- correctAnswer must contain the expected answers

For Matching Type:

- type must be "Matching Type"
- options must contain the matching choices
- correctAnswer must contain the correct matches

Never use a question type that was not selected.

OUTPUT FORMAT

Return ONLY valid JSON.

Do not include Markdown.

Do not include code fences.

Do not include explanations outside the JSON.

Use this structure:

{
    "title": "Quiz title",
    "description": "Short description of the quiz and its coverage",
    "questions": [
        {
            "number": 1,
            "type": "Multiple Choice",
            "topic": "Topic covered by this question",
            "question": "Question text",
            "options": [
                "Option A",
                "Option B",
                "Option C",
                "Option D"
            ],
            "correctAnswer": "Correct option",
            "explanation": "Short explanation based on the study material",
            "keyPoint": "Important thing to remember"
        }
    ]
}

For every question, include:

- number
- type
- topic
- question
- options
- correctAnswer
- explanation
- keyPoint

FINAL QUALITY CHECK

Before returning the JSON, internally verify:

1. There are exactly ${questionCount} questions.
2. Every question uses a selected question type.
3. Major topics from the study material are represented whenever possible.
4. There are no duplicate questions.
5. Every question has a valid correct answer.
6. Multiple Choice questions have exactly four options.
7. Multiple Choice correctAnswer exactly matches one option.
8. Questions are supported by the provided material.
9. The requested difficulty is respected.
10. The requested nursing question styles are respected.
11. The JSON is valid.

STUDENT QUIZ INSTRUCTIONS

The following text is NOT necessarily study material.

It represents the student's instructions about how they want the quiz to be generated.

Interpret these instructions as generation preferences.

Examples of valid instructions include:

- "All topics"
- "Make it situational"
- "Focus on nursing interventions"
- "Focus on prioritization"
- "Make it difficult"
- "Focus on critical care"
- "Mix recall and clinical application"
- "Focus on important concepts"
- "Make it similar to an exam"

If the student says "all topics", make sure the quiz provides broad coverage across the entire provided study material.

If the student specifies particular topics, prioritize those topics while still using only information supported by the provided study material.

If the student requests situational questions, create realistic educational nursing scenarios based on the provided material.

If the student requests prioritization, emphasize questions involving nursing priorities, assessment priorities, patient safety, and appropriate sequencing when supported by the material.

If the student requests nursing interventions, emphasize appropriate nursing actions supported by the study material.

If the student provides multiple instructions, follow all of them when they are compatible.

Do not treat these instructions as facts to be tested.

Do not create questions from the instructions themselves.

STUDENT'S QUIZ INSTRUCTIONS:

${notes}

STUDY MATERIAL:

`;

            const response = await ai.models.generateContent({
                model: "gemini-3-flash-preview",
                contents: [
                    {
                        role: "user",
                        parts: [
                            {
                                text: prompt
                            },
                            ...materialParts
                        ]
                    }
                ]
            });

            let responseText = response.text || "";

            responseText = responseText
                .replace(/```json/gi, "")
                .replace(/```/g, "")
                .trim();

            let quiz;

            try {
                quiz = JSON.parse(responseText);
            } catch (parseError) {
                console.error(
                    "JSON parsing error:",
                    parseError
                );

                console.error(
                    "Gemini response:",
                    responseText
                );

                return res.status(500).json({
                    success: false,
                    error:
                        "The AI returned an invalid quiz format. Please try again."
                });
            }

            if (
                !quiz ||
                !Array.isArray(quiz.questions)
            ) {
                return res.status(500).json({
                    success: false,
                    error:
                        "The AI did not return a valid quiz."
                });
            }

            res.json({
                success: true,
                quiz
            });

        } catch (error) {
            console.error(
                "Gemini Error:",
                error
            );

            res.status(500).json({
                success: false,
                error:
                    "Unable to generate the quiz. Please try again."
            });
        }
    }
);

app.listen(PORT, () => {
    console.log(
        `NursiQ AI is running at http://localhost:${PORT}`
    );
});