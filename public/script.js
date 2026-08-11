const setupScreen = document.getElementById("setupScreen");
const quizScreen = document.getElementById("quizScreen");

const generateBtn = document.getElementById("generateBtn");
const notesInput = document.getElementById("notesInput");

const fileInput = document.getElementById("fileInput");
const browseBtn = document.getElementById("browseBtn");
const uploadCard = document.getElementById("uploadCard");

const selectedFiles = document.getElementById("selectedFiles");
const fileList = document.getElementById("fileList");
const clearFiles = document.getElementById("clearFiles");

const characterCount = document.getElementById("characterCount");

const numberOptions = document.querySelectorAll(".number-option");
const difficulty = document.getElementById("difficulty");

const questionTypeCheckboxes = document.querySelectorAll(
    '.choice-item input[type="checkbox"]'
);

const questionProgress = document.getElementById("questionProgress");
const progressFill = document.getElementById("progressFill");

const quizTitle = document.getElementById("quizTitle");
const quizDescription = document.getElementById("quizDescription");

const questionType = document.getElementById("questionType");
const questionNumber = document.getElementById("questionNumber");
const questionText = document.getElementById("questionText");
const answerArea = document.getElementById("answerArea");

const previousQuestion = document.getElementById("previousQuestion");
const nextQuestion = document.getElementById("nextQuestion");
const backToSetup = document.getElementById("backToSetup");

const toast = document.getElementById("toast");
const toastMessage = document.getElementById("toastMessage");

let selectedQuestionCount = 5;
let uploadedFiles = [];

let quizData = [];
let currentQuestionIndex = 0;
let userAnswers = [];

let quizResults = null;

if (notesInput) {
    notesInput.addEventListener("input", () => {
        characterCount.textContent =
            `${notesInput.value.length.toLocaleString()} / 30,000`;
    });
}

if (browseBtn) {
    browseBtn.addEventListener("click", () => {
        fileInput.click();
    });
}

if (fileInput) {
    fileInput.addEventListener("change", () => {
        if (fileInput.files.length > 0) {
            uploadedFiles = [
                ...uploadedFiles,
                ...Array.from(fileInput.files)
            ];

            displayFiles();
        }
    });
}

if (uploadCard) {
    uploadCard.addEventListener("dragover", (event) => {
        event.preventDefault();
        uploadCard.classList.add("dragging");
    });

    uploadCard.addEventListener("dragleave", () => {
        uploadCard.classList.remove("dragging");
    });

    uploadCard.addEventListener("drop", (event) => {
        event.preventDefault();

        uploadCard.classList.remove("dragging");

        const files = Array.from(event.dataTransfer.files);

        if (files.length > 0) {
            uploadedFiles = [
                ...uploadedFiles,
                ...files
            ];

            displayFiles();
        }
    });
}

function displayFiles() {
    if (uploadedFiles.length === 0) {
        selectedFiles.classList.add("hidden");
        fileList.innerHTML = "";
        return;
    }

    selectedFiles.classList.remove("hidden");

    fileList.innerHTML = "";

    uploadedFiles.forEach((file, index) => {
        const item = document.createElement("div");

        item.className = "file-item";

        item.innerHTML = `
            <div class="file-info">
                <div class="file-type">
                    ${getFileExtension(file.name)}
                </div>

                <div>
                    <strong>${escapeHtml(file.name)}</strong>

                    <div class="file-size">
                        ${formatFileSize(file.size)}
                    </div>
                </div>
            </div>

            <button
                type="button"
                class="remove-file"
                onclick="removeFile(${index})"
            >
                Remove
            </button>
        `;

        fileList.appendChild(item);
    });
}

function removeFile(index) {
    uploadedFiles.splice(index, 1);
    displayFiles();
}

window.removeFile = removeFile;

if (clearFiles) {
    clearFiles.addEventListener("click", () => {
        uploadedFiles = [];
        fileInput.value = "";
        displayFiles();
    });
}

function getFileExtension(filename) {
    const extension =
        filename.split(".").pop().toUpperCase();

    return extension.length > 5
        ? "FILE"
        : extension;
}

function formatFileSize(bytes) {
    if (bytes < 1024) {
        return `${bytes} B`;
    }

    if (bytes < 1024 * 1024) {
        return `${(bytes / 1024).toFixed(1)} KB`;
    }

    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function escapeHtml(value) {
    const div = document.createElement("div");
    div.textContent = value;
    return div.innerHTML;
}

numberOptions.forEach((button) => {
    button.addEventListener("click", () => {
        numberOptions.forEach((item) => {
            item.classList.remove("active");
        });

        button.classList.add("active");

        selectedQuestionCount =
            Number(button.dataset.value);
    });
});

generateBtn.addEventListener("click", async () => {

    const notes = notesInput.value.trim();

    if (!notes && uploadedFiles.length === 0) {
        showToast(
            "Please add your nursing notes first."
        );
        return;
    }

    const selectedTypes =
        Array.from(questionTypeCheckboxes)
            .filter((checkbox) => checkbox.checked)
            .map((checkbox) => checkbox.value);

    if (selectedTypes.length === 0) {
        showToast(
            "Please select at least one question type."
        );
        return;
    }

    generateBtn.disabled = true;

    generateBtn.innerHTML = `
        <span class="generate-icon">✦</span>
        <span>Creating your quiz...</span>
    `;

    try {

        const formData = new FormData();

        formData.append(
            "notes",
            notes
        );

        formData.append(
            "questionCount",
            selectedQuestionCount
        );

        formData.append(
            "difficulty",
            difficulty.value
        );

        formData.append(
            "questionTypes",
            JSON.stringify(selectedTypes)
        );

        uploadedFiles.forEach((file) => {
            formData.append(
                "files",
                file
            );
        });

        const response = await fetch(
            "/api/generate-quiz",
            {
                method: "POST",
                body: formData
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.error ||
                "Unable to generate quiz."
            );
        }

        quizData =
            normalizeQuizData(data);

        if (!quizData.length) {
            throw new Error(
                "No questions were returned by AI."
            );
        }

        currentQuestionIndex = 0;

        userAnswers =
            new Array(quizData.length)
                .fill(null);

        quizResults = null;

        showQuiz();

    } catch (error) {

        console.error(
            "Quiz generation error:",
            error
        );

        showToast(
            error.message ||
            "Unable to generate the quiz. Please try again."
        );

    } finally {

        generateBtn.disabled = false;

        generateBtn.innerHTML = `
            <span class="generate-icon">✦</span>
            <span>Generate My Quiz</span>
            <span class="generate-arrow">→</span>
        `;
    }
});

function normalizeQuizData(data) {

    const quiz =
        data.quiz || data;

    if (!quiz) {
        return [];
    }

    let questions =
        quiz.questions || [];

    if (typeof questions === "string") {
        try {
            questions =
                JSON.parse(questions);
        } catch {
            return [];
        }
    }

    if (!Array.isArray(questions)) {
        return [];
    }

    quizTitle.textContent =
        quiz.title ||
        "Nursing Practice Quiz";

    quizDescription.textContent =
        quiz.description ||
        `${questions.length} questions generated from your study material.`;

    return questions
        .map((question, index) => ({
            number:
                question.number ||
                index + 1,

            question:
                question.question ||
                question.questionText ||
                question.text ||
                "",

            type:
                question.type ||
                question.questionType ||
                "Multiple Choice",

            options:
                Array.isArray(question.options)
                    ? question.options
                    : [],

            answer:
                question.correctAnswer ??
                question.answer ??
                question.correct ??
                "",

            explanation:
                question.explanation ||
                question.rationale ||
                "",

            keyPoint:
                question.keyPoint ||
                ""
        }))
        .filter(
            question =>
                question.question
        );
}

function showQuiz() {

    setupScreen.classList.add("hidden");

    quizScreen.classList.remove("hidden");

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });

    renderQuestion();
}

function renderQuestion() {

    const question =
        quizData[currentQuestionIndex];

    if (!question) {
        return;
    }

    const totalQuestions =
        quizData.length;

    const currentNumber =
        currentQuestionIndex + 1;

    questionProgress.textContent =
        `Question ${currentNumber} of ${totalQuestions}`;

    questionNumber.textContent =
        `${currentNumber} / ${totalQuestions}`;

    questionType.textContent =
        question.type;

    questionText.textContent =
        question.question;

    const percentage =
        (currentNumber /
            totalQuestions) *
        100;

    progressFill.style.width =
        `${percentage}%`;

    answerArea.innerHTML = "";

    renderAnswer(question);

    previousQuestion.disabled =
        currentQuestionIndex === 0;

    if (
        currentQuestionIndex ===
        totalQuestions - 1
    ) {
        nextQuestion.textContent =
            "Finish Quiz →";
    } else {
        nextQuestion.textContent =
            "Next →";
    }
}

function renderAnswer(question) {

    const type =
        question.type.toLowerCase();

    const previousAnswer =
        userAnswers[
            currentQuestionIndex
        ];

    if (
        type.includes("multiple") ||
        type.includes("choice")
    ) {

        const options =
            question.options.length
                ? question.options
                : [
                    "Option A",
                    "Option B",
                    "Option C",
                    "Option D"
                ];

        options.forEach((option) => {

            const button =
                document.createElement(
                    "button"
                );

            button.type = "button";

            button.className =
                "answer-option";

            button.textContent =
                option;

            if (
                previousAnswer ===
                option
            ) {
                button.classList.add(
                    "selected"
                );
            }

            button.addEventListener(
                "click",
                () => {

                    document
                        .querySelectorAll(
                            ".answer-option"
                        )
                        .forEach(
                            item => {
                                item.classList
                                    .remove(
                                        "selected"
                                    );
                            }
                        );

                    button.classList.add(
                        "selected"
                    );

                    userAnswers[
                        currentQuestionIndex
                    ] = option;
                }
            );

            answerArea.appendChild(
                button
            );
        });

        return;
    }

    if (
        type.includes("true") ||
        type.includes("false")
    ) {

        [
            "True",
            "False"
        ].forEach((option) => {

            const button =
                document.createElement(
                    "button"
                );

            button.type = "button";

            button.className =
                "answer-option";

            button.textContent =
                option;

            if (
                previousAnswer ===
                option
            ) {
                button.classList.add(
                    "selected"
                );
            }

            button.addEventListener(
                "click",
                () => {

                    document
                        .querySelectorAll(
                            ".answer-option"
                        )
                        .forEach(
                            item => {
                                item.classList
                                    .remove(
                                        "selected"
                                    );
                            }
                        );

                    button.classList.add(
                        "selected"
                    );

                    userAnswers[
                        currentQuestionIndex
                    ] = option;
                }
            );

            answerArea.appendChild(
                button
            );
        });

        return;
    }

    const textarea =
        document.createElement(
            "textarea"
        );

    textarea.className =
        "answer-input";

    textarea.placeholder =
        "Type your answer here...";

    textarea.value =
        previousAnswer || "";

    textarea.addEventListener(
        "input",
        () => {

            userAnswers[
                currentQuestionIndex
            ] = textarea.value;
        }
    );

    answerArea.appendChild(
        textarea
    );
}

nextQuestion.addEventListener(
    "click",
    () => {

        const currentAnswer =
            userAnswers[
                currentQuestionIndex
            ];

        if (
            currentAnswer === null ||
            currentAnswer === undefined ||
            String(currentAnswer).trim() === ""
        ) {
            showToast(
                "Please answer the question first."
            );
            return;
        }

        if (
            currentQuestionIndex <
            quizData.length - 1
        ) {

            currentQuestionIndex++;

            renderQuestion();

            window.scrollTo({
                top: 0,
                behavior: "smooth"
            });

            return;
        }

        calculateResults();
    }
);

previousQuestion.addEventListener(
    "click",
    () => {

        if (
            currentQuestionIndex > 0
        ) {

            currentQuestionIndex--;

            renderQuestion();

            window.scrollTo({
                top: 0,
                behavior: "smooth"
            });
        }
    }
);

backToSetup.addEventListener(
    "click",
    () => {

        quizScreen.classList.add(
            "hidden"
        );

        setupScreen.classList.remove(
            "hidden"
        );

        window.scrollTo({
            top: 0,
            behavior: "smooth"
        });
    }
);

function calculateResults() {

    let correct = 0;

    const results =
        quizData.map(
            (question, index) => {

                const userAnswer =
                    userAnswers[index];

                const correctAnswer =
                    question.answer;

                const isCorrect =
                    compareAnswers(
                        userAnswer,
                        correctAnswer
                    );

                if (isCorrect) {
                    correct++;
                }

                return {
                    ...question,
                    userAnswer,
                    isCorrect
                };
            }
        );

    const total =
        quizData.length;

    const percentage =
        Math.round(
            (correct / total) * 100
        );

    quizResults = {
        correct,
        total,
        percentage,
        results
    };

    showResults();
}

function compareAnswers(
    userAnswer,
    correctAnswer
) {

    if (
        userAnswer === null ||
        userAnswer === undefined
    ) {
        return false;
    }

    const user =
        String(userAnswer)
            .trim()
            .toLowerCase();

    const correct =
        String(correctAnswer)
            .trim()
            .toLowerCase();

    if (!user || !correct) {
        return false;
    }

    return user === correct;
}

function showResults() {

    quizScreen.classList.add(
        "hidden"
    );

    let resultsScreen =
        document.getElementById(
            "resultsScreen"
        );

    if (!resultsScreen) {

        resultsScreen =
            document.createElement(
                "section"
            );

        resultsScreen.id =
            "resultsScreen";

        resultsScreen.className =
            "results-screen";

        document.body.appendChild(
            resultsScreen
        );
    }

    resultsScreen.classList.remove(
        "hidden"
    );

    const {
        correct,
        total,
        percentage,
        results
    } = quizResults;

    let status;
    let message;

    if (percentage >= 90) {
        status = "Excellent Work!";
        message =
            "You have demonstrated a strong understanding of the material.";
    } else if (percentage >= 75) {
        status = "Great Job!";
        message =
            "You have a good understanding of the material, with a few areas to review.";
    } else if (percentage >= 60) {
        status = "Keep Practicing!";
        message =
            "You understand some of the material, but reviewing your mistakes will help strengthen your knowledge.";
    } else {
        status = "Needs Review";
        message =
            "Take some time to review the material and try another quiz.";
    }

    const incorrectCount =
        total - correct;

document.documentElement.style.setProperty(
    "--score",
    percentage
);
    
    resultsScreen.innerHTML = `
        <div class="results-container">

            <div class="results-header">

                <div class="results-icon">
                    ✦
                </div>

                <span class="results-label">
                    QUIZ COMPLETE
                </span>

                <h1>
                    ${status}
                </h1>

                <p>
                    ${message}
                </p>

            </div>

            <div class="score-card">

                <div class="score-circle">
                    <div>
                        <strong>
                            ${percentage}%
                        </strong>

                        <span>
                            Score
                        </span>
                    </div>
                </div>

                <div class="score-details">

                    <div class="score-stat">
                        <strong>
                            ${correct}
                        </strong>

                        <span>
                            Correct
                        </span>
                    </div>

                    <div class="score-stat">
                        <strong>
                            ${incorrectCount}
                        </strong>

                        <span>
                            Incorrect
                        </span>
                    </div>

                    <div class="score-stat">
                        <strong>
                            ${total}
                        </strong>

                        <span>
                            Total
                        </span>
                    </div>

                </div>

            </div>

            <div class="results-section">

                <div class="section-heading">
                    <span>REVIEW YOUR ANSWERS</span>
                </div>

                <div class="review-list">

                    ${results
                        .map(
                            (result, index) =>
                                createResultCard(
                                    result,
                                    index
                                )
                        )
                        .join("")}

                </div>

            </div>

            <div class="results-actions">

                <button
                    class="primary-result-button"
                    id="tryAgainButton"
                >
                    <span>↻</span>
                    Try Another Quiz
                </button>

                <button
                    class="secondary-result-button"
                    id="newMaterialButton"
                >
                    Create Quiz From New Material
                </button>

            </div>

        </div>
    `;

    document
        .getElementById(
            "tryAgainButton"
        )
        .addEventListener(
            "click",
            () => {

                resultsScreen.classList.add(
                    "hidden"
                );

                quizScreen.classList.remove(
                    "hidden"
                );

                currentQuestionIndex = 0;

                userAnswers =
                    new Array(
                        quizData.length
                    ).fill(null);

                renderQuestion();

                window.scrollTo({
                    top: 0,
                    behavior: "smooth"
                });
            }
        );

    document
        .getElementById(
            "newMaterialButton"
        )
        .addEventListener(
            "click",
            () => {

                resultsScreen.classList.add(
                    "hidden"
                );

                setupScreen.classList.remove(
                    "hidden"
                );

                quizData = [];

                userAnswers = [];

                currentQuestionIndex = 0;

                window.scrollTo({
                    top: 0,
                    behavior: "smooth"
                });
            }
        );

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });
}

function createResultCard(
    result,
    index
) {

    const statusClass =
        result.isCorrect
            ? "correct"
            : "incorrect";

    const statusText =
        result.isCorrect
            ? "Correct"
            : "Needs Review";

    const userAnswer =
        result.userAnswer ||
        "No answer";

    const correctAnswer =
        result.answer ||
        "Not provided";

    return `
        <article
            class="result-question ${statusClass}"
        >

            <div class="result-question-header">

                <div class="result-question-number">
                    ${String(index + 1).padStart(2, "0")}
                </div>

                <div class="result-status">
                    ${statusText}
                </div>

            </div>

            <h3>
                ${escapeHtml(
                    result.question
                )}
            </h3>

            <div class="answer-review">

                <div class="answer-row">

                    <span>
                        Your answer
                    </span>

                    <strong>
                        ${escapeHtml(
                            String(userAnswer)
                        )}
                    </strong>

                </div>

                ${
                    !result.isCorrect
                        ? `
                            <div class="answer-row correct-answer">

                                <span>
                                    Correct answer
                                </span>

                                <strong>
                                    ${escapeHtml(
                                        String(
                                            correctAnswer
                                        )
                                    )}
                                </strong>

                            </div>
                        `
                        : ""
                }

            </div>

            ${
                result.explanation
                    ? `
                        <div class="explanation-box">

                            <strong>
                                Why?
                            </strong>

                            <p>
                                ${escapeHtml(
                                    result.explanation
                                )}
                            </p>

                        </div>
                    `
                    : ""
            }

            ${
                result.keyPoint
                    ? `
                        <div class="key-point-box">

                            <span>
                                ✦
                            </span>

                            <div>

                                <strong>
                                    Keep in mind
                                </strong>

                                <p>
                                    ${escapeHtml(
                                        result.keyPoint
                                    )}
                                </p>

                            </div>

                        </div>
                    `
                    : ""
            }

        </article>
    `;
}

function showToast(message) {

    toastMessage.textContent =
        message;

    toast.classList.remove(
        "hidden"
    );

    clearTimeout(
        window.toastTimeout
    );

    window.toastTimeout =
        setTimeout(
            () => {
                toast.classList.add(
                    "hidden"
                );
            },
            3500
        );
}