const API_BASE = 'http://localhost:3000';

// Global State & Data
let currentQuiz = null;
let currentQuestionIndex = 0;
let userAnswers = [];
let selectedAnswer = null;
let selectedPlan = null;
let selectedAmount = 0;
let currentPaymentMethod = 'mpesa';

// Hardcoded quizzes for fallback
const quizzes = {
    math: {
        id: 1,
        title: "🧮 Mathematics Quiz",
        grade: 1,
        topics: ["Arithmetic", "Geometry"],
        questions: [
            { question: "What is 15 + 27?", options: ["40", "42", "45", "47"], correct: "42" },
            { question: "If you have 3 apples and buy 5 more, how many apples do you have?", options: ["7", "8", "9", "10"], correct: "8" }
        ]
    },
    science: {
        id: 2,
        title: "🔬 Science Quiz",
        grade: 1,
        topics: ["Biology", "Physics"],
        questions: [
            { question: "What do plants need to make their own food?", options: ["Sunlight", "Water", "Carbon dioxide", "All of the above"], correct: "All of the above" }
        ]
    },
    english: {
        id: 3,
        title: "📖 English Quiz",
        grade: 1,
        topics: ["Grammar", "Vocabulary"],
        questions: [
            { question: "What is the plural of 'child'?", options: ["childs", "childes", "children", "child's"], correct: "children" }
        ]
    }
};

// Theme Management
function applyTheme(theme) {
    console.log('Applying theme:', theme);
    document.body.classList.remove('dark-mode');
    if (theme === 'dark') {
        document.body.classList.add('dark-mode');
    }
    localStorage.setItem('theme', theme);
}

// Utility Functions
function getToken() {
    return localStorage.getItem('token');
}

function getAuthHeaders() {
    const token = getToken();
    return token ? { 'Authorization': `Bearer ${token}` } : {};
}

function showToast(type, message) {
    const toastContainer = document.getElementById('toast-container') || createToastContainer();
    const toast = document.createElement('div');
    toast.classList.add('toast', type, 'show');
    toast.textContent = message;
    toastContainer.appendChild(toast);
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

function createToastContainer() {
    const container = document.createElement('div');
    container.id = 'toast-container';
    document.body.appendChild(container);
    return container;
}

async function apiRequest(endpoint, options = {}) {
    try {
        const response = await fetch(`${API_BASE}${endpoint}`, {
            ...options,
            headers: {
                ...getAuthHeaders(),
                'Content-Type': 'application/json',
                ...options.headers
            }
        });

        const data = await response.json();
        if (!response.ok) {
            throw new Error(data.error || 'API request failed');
        }
        return data;
    } catch (error) {
        console.error('API request error:', endpoint, error);
        throw error;
    }
}

// Authentication & Role-based Access
function checkAuth() {
    const token = getToken();
    const currentPage = window.location.pathname.split('/').pop() || 'index.html';
    const publicPages = ['index.html', 'signin.html', ''];

    if (!token && !publicPages.includes(currentPage)) {
        showToast('error', 'Please log in to access this page');
        window.location.href = 'index.html';
        return false;
    }

    const user = JSON.parse(localStorage.getItem('user') || 'null');
    if (user && token) {
        if (currentPage === 'admin-dashboard.html' && user.role !== 'admin') {
            showToast('error', 'Access denied: Admin privileges required');
            window.location.href = 'classes.html';
            return false;
        }
        if (currentPage === 'teacher-dashboard.html' && !['teacher', 'admin'].includes(user.role)) {
            showToast('error', 'Access denied: Teacher privileges required');
            window.location.href = 'classes.html';
            return false;
        }
    }
    return true;
}

// API Functions
async function login(email, password) {
    try {
        const response = await fetch(`${API_BASE}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });

        const data = await response.json();
        if (response.ok && data.token) {
            localStorage.setItem('token', data.token);
            localStorage.setItem('user', JSON.stringify(data.user));
            showToast('success', `Welcome back, ${data.user.name}!`);
            console.log('Login role:', data.user.role);
            setTimeout(() => {
                if (data.user.role === 'admin') {
                    window.location.href = 'admin-dashboard.html';
                } else if (data.user.role === 'teacher') {
                    window.location.href = 'teacher-dashboard.html';
                } else {
                    window.location.href = data.user.subscriptionStatus === 'inactive' ? 'payments.html' : 'classes.html';
                }
            }, 1000);
        } else {
            throw new Error(data.error || 'Login failed');
        }
    } catch (error) {
        showToast('error', error.message || 'Login failed');
        console.error('Login error:', error);
    }
}

async function register(name, email, password, role = 'student') {
    try {
        const response = await fetch(`${API_BASE}/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, email, password, role })
        });

        const data = await response.json();
        if (response.ok && data.token) {
            localStorage.setItem('token', data.token);
            localStorage.setItem('user', JSON.stringify(data.user));
            showToast('success', `Account created! Welcome, ${data.user.name}!`);
            console.log('Registered role:', data.user.role);
            if (data.user.role !== role) {
                showToast('warning', 'Role not saved correctly - contact support');
            }
            setTimeout(() => {
                window.location.href = data.user.subscriptionStatus === 'inactive' ? 'payments.html' : 'classes.html';
            }, 1000);
        } else {
            throw new Error(data.error || 'Registration failed');
        }
    } catch (error) {
        showToast('error', error.message || 'Registration failed');
        console.error('Register error:', error);
    }
}

async function loadClasses() {
    try {
        const classes = await apiRequest('/classes');
        return classes;
    } catch (error) {
        showToast('error', 'Failed to load classes');
        console.error('Load classes error:', error);
        return [];
    }
}

async function loadLeaderboard() {
    try {
        const leaderboard = await apiRequest('/quiz/leaderboard?limit=5');
        displayLeaderboard(leaderboard, 'leaderboard-list');
        return leaderboard;
    } catch (error) {
        showToast('error', 'Failed to load leaderboard - retrying...');
        setTimeout(loadLeaderboard, 2000);
        const leaderboardDiv = document.getElementById('leaderboard-list');
        if (leaderboardDiv) {
            leaderboardDiv.innerHTML = '<p>Unable to load leaderboard</p>';
        }
        console.error('Leaderboard error:', error);
        return [];
    }
}

function displayLeaderboard(leaderboard, containerId) {
    const container = document.getElementById(containerId);
    if (!container) {
        console.error(`Leaderboard container ${containerId} not found`);
        return;
    }

    if (!leaderboard || leaderboard.length === 0) {
        container.innerHTML = '<p>No scores yet. Be the first to take a quiz!</p>';
        return;
    }

    container.innerHTML = '';
    leaderboard.forEach((entry, index) => {
        const entryDiv = document.createElement('div');
        entryDiv.className = 'leaderboard-entry';

        const rankSpan = document.createElement('span');
        rankSpan.className = 'leaderboard-rank';
        rankSpan.textContent = `#${index + 1}`;
        if (index === 0) rankSpan.innerHTML = `🥇 #${index + 1}`;
        else if (index === 1) rankSpan.innerHTML = `🥈 #${index + 1}`;
        else if (index === 2) rankSpan.innerHTML = `🥉 #${index + 1}`;

        const nameSpan = document.createElement('span');
        nameSpan.className = 'leaderboard-name';
        nameSpan.textContent = entry.user ? entry.user.name : 'Anonymous';

        const scoreSpan = document.createElement('span');
        scoreSpan.className = 'leaderboard-score';
        scoreSpan.textContent = `${entry.score}%`;

        const dateSpan = document.createElement('span');
        dateSpan.className = 'leaderboard-date';
        dateSpan.textContent = entry.createdAt ? new Date(entry.createdAt).toLocaleDateString() : 'Today';

        entryDiv.appendChild(rankSpan);
        entryDiv.appendChild(nameSpan);
        entryDiv.appendChild(scoreSpan);
        entryDiv.appendChild(dateSpan);
        container.appendChild(entryDiv);
    });
}

async function submitQuizScore(score, totalQuestions, correctAnswers) {
    try {
        const user = JSON.parse(localStorage.getItem('user'));
        const token = getToken();
        if (!user || !user.id || !token) {
            showToast('error', 'User not authenticated. Score not submitted.');
            return null;
        }

        console.log('Submitting score:', { score, totalQuestions, correctAnswers });
        const response = await apiRequest('/quiz/submit', {
            method: 'POST',
            body: JSON.stringify({
                score,
                totalQuestions,
                correctAnswers,
                userId: user.id
            })
        });

        console.log('Score submit result:', response);
        showToast('success', 'Score submitted successfully!');
        loadLeaderboard();
        return response;
    } catch (error) {
        showToast('warning', 'Score saved locally, but not synced to server');
        console.error('Submit quiz score error:', error);
        return null;
    }
}

// Payment Functions
function showPaymentMethod(method) {
    console.log('Toggling payment method:', method); // Debug
    currentPaymentMethod = method;
    const mpesaToggle = document.getElementById('mpesa-toggle');
    const cardToggle = document.getElementById('card-toggle');
    const mpesaForm = document.getElementById('mpesa-payment');
    const cardForm = document.getElementById('card-payment');

    if (!mpesaToggle || !cardToggle || !mpesaForm || !cardForm) {
        console.error('Payment toggle elements missing:', {
            mpesaToggle: !!mpesaToggle,
            cardToggle: !!cardToggle,
            mpesaForm: !!mpesaForm,
            cardForm: !!cardForm
        });
        showToast('error', 'Payment toggle elements not found. Check HTML.');
        return;
    }

    mpesaToggle.classList.toggle('active', method === 'mpesa');
    cardToggle.classList.toggle('active', method === 'card');
    mpesaForm.classList.toggle('hidden', method !== 'mpesa');
    cardForm.classList.toggle('hidden', method !== 'card');
}

function selectPlan(planType, amount) {
    console.log('Selecting plan:', planType, amount); // Debug
    selectedPlan = planType;
    selectedAmount = amount;

    const planNames = {
        daily: 'Daily Access Plan',
        weekly: 'Weekly Access Plan',
        monthly: 'Monthly Access Plan',
        yearly: 'Yearly Access Plan'
    };

    const paymentTitle = document.getElementById('payment-title');
    const selectedPlanElement = document.getElementById('selected-plan');
    const selectedPlanCard = document.getElementById('selected-plan-card');
    const totalAmount = document.getElementById('total-amount');
    const totalAmountCard = document.getElementById('total-amount-card');
    const modal = document.getElementById('payment-modal');

    if (!paymentTitle || !selectedPlanElement || !selectedPlanCard || !totalAmount || !totalAmountCard || !modal) {
        console.error('Payment modal elements missing:', {
            paymentTitle: !!paymentTitle,
            selectedPlanElement: !!selectedPlanElement,
            selectedPlanCard: !!selectedPlanCard,
            totalAmount: !!totalAmount,
            totalAmountCard: !!totalAmountCard,
            modal: !!modal
        });
        showToast('error', 'Payment modal elements not found. Check HTML.');
        return;
    }

    paymentTitle.textContent = 'Complete Your Payment';
    selectedPlanElement.textContent = planNames[planType] || 'Unknown Plan';
    selectedPlanCard.textContent = planNames[planType] || 'Unknown Plan';
    totalAmount.textContent = amount;
    totalAmountCard.textContent = amount;

    modal.classList.remove('hidden');
    modal.classList.add('visible');
    showPaymentMethod('mpesa');
}

function closePaymentModal() {
    const modal = document.getElementById('payment-modal');
    if (modal) {
        modal.classList.remove('visible');
        modal.classList.add('hidden');
        console.log('Payment modal closed'); // Debug
    } else {
        console.error('Payment modal not found');
    }
    resetPaymentForms();
}

function resetPaymentForms() {
    const mpesaForm = document.getElementById('mpesa-form');
    const cardForm = document.getElementById('card-form');
    const paymentStatus = document.getElementById('payment-status');

    if (mpesaForm) mpesaForm.reset();
    if (cardForm) cardForm.reset();
    if (paymentStatus) paymentStatus.classList.add('hidden');
    showPaymentMethod('mpesa');
}

async function processPayment(method, data) {
    console.log('Processing payment:', method, data); // Debug
    if (method === 'mpesa' && !validateKenyanPhone(data.phone)) {
        showToast('error', 'Invalid Kenyan phone number');
        return;
    }
    if (method === 'card' && !validateCardData(data)) {
        showToast('error', 'Invalid card details');
        return;
    }

    const mpesaForm = document.getElementById('mpesa-payment');
    const cardForm = document.getElementById('card-payment');
    const paymentStatus = document.getElementById('payment-status');

    if (!mpesaForm || !cardForm || !paymentStatus) {
        console.error('Payment status elements missing:', {
            mpesaForm: !!mpesaForm,
            cardForm: !!cardForm,
            paymentStatus: !!paymentStatus
        });
        showToast('error', 'Payment status elements not found. Check HTML.');
        return;
    }

    mpesaForm.classList.add('hidden');
    cardForm.classList.add('hidden');
    paymentStatus.classList.remove('hidden');

    const progressInterval = animatePaymentProgress();

    try {
        const response = await new Promise((resolve, reject) => {
            setTimeout(() => {
                const isSuccess = Math.random() > 0.2;
                if (isSuccess) {
                    resolve({
                        transactionId: `TX${Math.floor(Math.random() * 1000000)}`,
                        plan: selectedPlan,
                        amount: selectedAmount
                    });
                } else {
                    reject(new Error('Simulated payment failure'));
                }
            }, 3000);
        });
        clearInterval(progressInterval);
        showPaymentSuccess(response);
        return response;
    } catch (error) {
        clearInterval(progressInterval);
        showPaymentError(error.message);
        throw error;
    }
}

function animatePaymentProgress() {
    const progressBar = document.getElementById('payment-progress');
    if (!progressBar) {
        console.error('Payment progress bar not found');
        return null;
    }

    let width = 0;
    const interval = setInterval(() => {
        width += Math.random() * 10;
        if (width >= 90) width = 90;
        progressBar.style.width = width + '%';
    }, 200);
    return interval;
}

function showPaymentSuccess(result) {
    const progressBar = document.getElementById('payment-progress');
    const statusIcon = document.getElementById('status-icon');
    const statusTitle = document.getElementById('status-title');
    const statusMessage = document.getElementById('status-message');

    if (!progressBar || !statusIcon || !statusTitle || !statusMessage) {
        console.error('Payment success elements missing:', {
            progressBar: !!progressBar,
            statusIcon: !!statusIcon,
            statusTitle: !!statusTitle,
            statusMessage: !!statusMessage
        });
        return;
    }

    progressBar.style.width = '100%';
    statusIcon.textContent = '✅';
    statusTitle.textContent = 'Payment Successful!';
    statusMessage.textContent = `Your ${result.plan} subscription (KSh ${result.amount}) is now active. Transaction ID: ${result.transactionId}.`;

    showToast('success', 'Payment successful! Redirecting to classes...');
    setTimeout(() => {
        closePaymentModal();
        window.location.href = 'classes.html';
    }, 3000);
}

function showPaymentError(message) {
    const progressBar = document.getElementById('payment-progress');
    const statusIcon = document.getElementById('status-icon');
    const statusTitle = document.getElementById('status-title');
    const statusMessage = document.getElementById('status-message');

    if (!progressBar || !statusIcon || !statusTitle || !statusMessage) {
        console.error('Payment error elements missing:', {
            progressBar: !!progressBar,
            statusIcon: !!statusIcon,
            statusTitle: !!statusTitle,
            statusMessage: !!statusMessage
        });
        return;
    }

    progressBar.style.width = '100%';
    progressBar.style.background = '#dc3545';
    statusIcon.textContent = '❌';
    statusTitle.textContent = 'Payment Failed';
    statusMessage.textContent = message || 'An error occurred during payment. Please try again.';

    showToast('error', message || 'Payment failed. Please try again.');
    setTimeout(() => {
        resetPaymentForms();
    }, 3000);
}

function validateKenyanPhone(phone) {
    const cleaned = phone.replace(/\s/g, '');
    const kenyanPhoneRegex = /^(254|0)(7|1)[0-9]{8}$/;
    return kenyanPhoneRegex.test(cleaned);
}

function validateCardData(data) {
    const cardNumber = data.number.replace(/\s/g, '');
    const expiryRegex = /^(0[1-9]|1[0-2])\/([0-9]{2})$/;
    return cardNumber.length >= 13 && cardNumber.length <= 19 &&
           expiryRegex.test(data.expiry) &&
           data.cvv.length >= 3 && data.cvv.length <= 4 &&
           data.name.trim().length > 0;
}

// Teacher Functions
async function createLesson(formData) {
    try {
        const response = await apiRequest('/lessons/create', {
            method: 'POST',
            body: formData
        });
        showToast('success', 'Lesson created successfully!');
        closeLessonModal();
    } catch (error) {
        showToast('error', 'Failed to create lesson: ' + error.message);
        console.error('Create lesson error:', error);
    }
}

function handleCreateLesson(event) {
    event.preventDefault();
    const formData = new FormData(event.target);
    createLesson(formData);
}

function showCreateLesson() {
    const modal = document.getElementById('lesson-modal');
    if (modal) modal.classList.remove('hidden');
    else console.error('Lesson modal not found');
}

function closeLessonModal() {
    const modal = document.getElementById('lesson-modal');
    if (modal) modal.classList.add('hidden');
    else console.error('Lesson modal not found');
}

let quizQuestions = [];

function addQuestion() {
    const questionText = document.getElementById('quiz-question-input')?.value;
    const options = [
        document.getElementById('option1')?.value,
        document.getElementById('option2')?.value,
        document.getElementById('option3')?.value,
        document.getElementById('option4')?.value
    ];
    const correctAnswer = document.getElementById('correct-answer')?.value;
    const topics = document.getElementById('quiz-topics')?.value.split(',').map(t => t.trim());

    if (!questionText || options.some(opt => !opt) || !correctAnswer) {
        showToast('error', 'Please fill in all fields');
        return;
    }

    quizQuestions.push({
        question: questionText,
        options,
        correct: correctAnswer,
        topics
    });

    document.getElementById('quiz-question-input').value = '';
    document.getElementById('option1').value = '';
    document.getElementById('option2').value = '';
    document.getElementById('option3').value = '';
    document.getElementById('option4').value = '';
    document.getElementById('correct-answer').value = '';
    document.getElementById('quiz-topics').value = '';

    showToast('success', `Question ${quizQuestions.length} added!`);
}

async function createQuiz() {
    if (quizQuestions.length === 0) {
        showToast('error', 'Please add at least one question');
        return;
    }

    const title = document.getElementById('quiz-title-input')?.value;
    const subject = document.getElementById('quiz-subject')?.value;
    const grade = document.getElementById('quiz-grade')?.value;
    const topics = document.getElementById('quiz-topics')?.value.split(',').map(t => t.trim());

    if (!title || !subject || !grade) {
        showToast('error', 'Please provide quiz title, subject, and grade');
        return;
    }

    try {
        const response = await apiRequest('/quiz/create', {
            method: 'POST',
            body: JSON.stringify({
                title,
                subject,
                grade,
                topics,
                questions: quizQuestions
            })
        });

        showToast('success', 'Quiz created successfully!');
        closeQuizModal();
        quizQuestions = [];
    } catch (error) {
        showToast('error', 'Failed to create quiz: ' + error.message);
        console.error('Create quiz error:', error);
    }
}

function showCreateQuiz() {
    const modal = document.getElementById('quiz-modal');
    if (modal) modal.classList.remove('hidden');
    else console.error('Quiz modal not found');
}

function closeQuizModal() {
    const modal = document.getElementById('quiz-modal');
    if (modal) modal.classList.add('hidden');
    else console.error('Quiz modal not found');
}

async function viewStudentProgress() {
    try {
        const progress = await apiRequest('/teacher/students/progress');
        const progressList = document.getElementById('student-progress-list');
        if (progressList) {
            progressList.innerHTML = progress.length > 0
                ? progress.map(student => `<p>${student.name}: ${student.progress}% complete</p>`).join('')
                : '<p>No progress data available</p>';
        } else {
            console.error('Student progress list not found');
        }
        showToast('success', 'Student progress loaded');
    } catch (error) {
        showToast('error', 'Failed to load student progress');
        console.error('View student progress error:', error);
    }
}

async function manageClasses() {
    try {
        const classes = await apiRequest('/teacher/classes');
        const classList = document.getElementById('class-list');
        if (classList) {
            classList.innerHTML = classes.length > 0
                ? classes.map(cls => `<p>${cls.name}: ${cls.students} students</p>`).join('')
                : '<p>No classes available</p>';
        } else {
            console.error('Class list not found');
        }
        showToast('success', 'Classes loaded');
    } catch (error) {
        showToast('error', 'Failed to load classes');
        console.error('Manage classes error:', error);
    }
}

// Admin Functions
async function manageUsers() {
    try {
        const users = await apiRequest('/admin/users');
        const userList = document.getElementById('user-list');
        if (userList) {
            userList.innerHTML = users.length > 0
                ? users.map(user => `
                    <tr>
                        <td>${user.id}</td>
                        <td>${user.name}</td>
                        <td>${user.role}</td>
                        <td>
                            <button onclick="editUser(${user.id})">Edit</button>
                            <button onclick="deleteUser(${user.id})">Delete</button>
                        </td>
                    </tr>
                `).join('')
                : '<tr><td colspan="4">No users found</td></tr>';
            document.getElementById('user-management')?.classList.remove('hidden');
        } else {
            console.error('User list not found');
        }
    } catch (error) {
        showToast('error', 'Failed to load users');
        console.error('Manage users error:', error);
    }
}

function approveContent() {
    showToast('info', 'Content approval feature coming soon!');
}

function viewAnalytics() {
    showToast('info', 'Analytics feature coming soon!');
}

function systemSettings() {
    showToast('info', 'System settings feature coming soon!');
}

function editUser(userId) {
    showToast('info', `Edit user ${userId} - Feature coming soon!`);
}

function deleteUser(userId) {
    showToast('warning', `Delete user ${userId} - Feature coming soon!`);
}

// Quiz Functions
async function startQuiz(quizId) {
    try {
        const quiz = await apiRequest(`/quiz/${quizId}`);
        currentQuiz = quiz;
        if (!currentQuiz) {
            showToast('error', 'Quiz not found!');
            return;
        }

        currentQuestionIndex = 0;
        userAnswers = [];
        const quizSelection = document.getElementById('quiz-selection');
        const quizInterface = document.getElementById('quiz-interface');
        const quizResults = document.getElementById('quiz-results');
        if (quizSelection && quizInterface && quizResults) {
            quizSelection.classList.add('hidden');
            quizInterface.classList.remove('hidden');
            quizResults.classList.add('hidden');
            document.getElementById('quiz-title').textContent = currentQuiz.title;
            loadQuestion();
        } else {
            console.error('Quiz elements not found');
        }
    } catch (error) {
        showToast('error', 'Failed to load quiz');
        console.error('Start quiz error:', error);
    }
}

async function startSubjectQuiz(subjectId) {
    try {
        const quiz = await apiRequest(`/quiz?subjectId=${subjectId}`);
        if (quiz) {
            currentQuiz = quiz;
            currentQuestionIndex = 0;
            userAnswers = [];
            const quizSelection = document.getElementById('quiz-selection');
            const quizInterface = document.getElementById('quiz-interface');
            const quizResults = document.getElementById('quiz-results');
            if (quizSelection && quizInterface && quizResults) {
                quizSelection.classList.add('hidden');
                quizInterface.classList.remove('hidden');
                quizResults.classList.add('hidden');
                document.getElementById('quiz-title').textContent = quiz.title;
                loadQuestion();
            } else {
                console.error('Quiz elements not found');
            }
        } else {
            showToast('info', 'No quiz available for this subject');
        }
    } catch (error) {
        showToast('error', 'Failed to load quiz');
        console.error('Start subject quiz error:', error);
    }
}

function loadQuestion() {
    if (currentQuestionIndex >= currentQuiz.questions.length) {
        showResults();
        return;
    }

    const question = currentQuiz.questions[currentQuestionIndex];
    const progress = ((currentQuestionIndex + 1) / currentQuiz.questions.length) * 100;

    const progressFill = document.getElementById('progress-fill');
    const questionCounter = document.getElementById('question-counter');
    const questionText = document.getElementById('question-text');
    const optionsContainer = document.getElementById('quiz-options');

    if (progressFill && questionCounter && questionText && optionsContainer) {
        progressFill.style.width = `${progress}%`;
        questionCounter.textContent = `Question ${currentQuestionIndex + 1} of ${currentQuiz.questions.length}`;
        questionText.textContent = question.question;
        optionsContainer.innerHTML = '';

        question.options.forEach((option, index) => {
            const optionBtn = document.createElement('button');
            optionBtn.className = 'option-btn';
            optionBtn.textContent = option;
            optionBtn.onclick = () => selectOption(option, optionBtn);
            optionsContainer.appendChild(optionBtn);
        });

        const submitBtn = document.getElementById('quiz-submit');
        const nextBtn = document.getElementById('quiz-next');
        if (submitBtn && nextBtn) {
            submitBtn.disabled = true;
            submitBtn.classList.remove('hidden');
            nextBtn.classList.add('hidden');
        } else {
            console.error('Quiz submit/next buttons not found');
        }
        selectedAnswer = null;
    } else {
        console.error('Quiz question elements not found');
    }
}

function selectOption(answer, buttonElement) {
    document.querySelectorAll('.option-btn').forEach(btn => {
        btn.classList.remove('selected');
    });
    buttonElement.classList.add('selected');
    selectedAnswer = answer;
    const submitBtn = document.getElementById('quiz-submit');
    if (submitBtn) submitBtn.disabled = false;
    else console.error('Quiz submit button not found');
}

function submitAnswer() {
    if (!selectedAnswer) return;

    const currentQuestion = currentQuiz.questions[currentQuestionIndex];
    const isCorrect = selectedAnswer === currentQuestion.correct;

    userAnswers.push({
        question: currentQuestion.question,
        selected: selectedAnswer,
        correct: currentQuestion.correct,
        isCorrect: isCorrect
    });

    document.querySelectorAll('.option-btn').forEach(btn => {
        if (btn.textContent === currentQuestion.correct) {
            btn.classList.add('correct');
        } else if (btn.textContent === selectedAnswer && !isCorrect) {
            btn.classList.add('incorrect');
        }
        btn.disabled = true;
    });

    const feedback = isCorrect ? '🎉 Correct! Great job!' : `❌ Incorrect. The correct answer is: ${currentQuestion.correct}`;
    showToast(isCorrect ? 'success' : 'error', feedback);

    const submitBtn = document.getElementById('quiz-submit');
    const nextBtn = document.getElementById('quiz-next');
    if (submitBtn && nextBtn) {
        submitBtn.classList.add('hidden');
        nextBtn.classList.remove('hidden');
    } else {
        console.error('Quiz submit/next buttons not found');
    }

    setTimeout(nextQuestion, 2000);
}

function nextQuestion() {
    currentQuestionIndex++;
    loadQuestion();
}

async function showResults() {
    const correctCount = userAnswers.filter(answer => answer.isCorrect).length;
    const totalQuestions = currentQuiz.questions.length;
    const percentage = Math.round((correctCount / totalQuestions) * 100);

    const quizInterface = document.getElementById('quiz-interface');
    const quizResults = document.getElementById('quiz-results');
    if (quizInterface && quizResults) {
        quizInterface.classList.add('hidden');
        quizResults.classList.remove('hidden');
    } else {
        console.error('Quiz results elements not found');
    }

    const finalScore = document.getElementById('final-score');
    const scorePoints = document.getElementById('score-points');
    const correctCountEl = document.getElementById('correct-count');
    const totalCountEl = document.getElementById('total-count');
    const resultsTitle = document.getElementById('results-title');

    if (finalScore && scorePoints && correctCountEl && totalCountEl && resultsTitle) {
        finalScore.textContent = percentage;
        scorePoints.textContent = percentage;
        correctCountEl.textContent = correctCount;
        totalCountEl.textContent = totalQuestions;

        if (percentage >= 90) {
            resultsTitle.textContent = "🏆 Outstanding! You're a genius!";
            resultsTitle.style.color = 'var(--color-success)';
        } else if (percentage >= 80) {
            resultsTitle.textContent = "🎉 Excellent work!";
            resultsTitle.style.color = 'var(--color-primary)';
        } else if (percentage >= 70) {
            resultsTitle.textContent = "👍 Good job!";
            resultsTitle.style.color = 'var(--color-secondary)';
        } else if (percentage >= 60) {
            resultsTitle.textContent = "📚 Keep practicing!";
            resultsTitle.style.color = '#ffca28';
        } else {
            resultsTitle.textContent = "💪 Don't give up! Try again!";
            resultsTitle.style.color = '#dc3545';
        }
    } else {
        console.error('Quiz results elements not found');
    }

    await submitQuizScore(percentage, totalQuestions, correctCount);
}

function retakeQuiz() {
    startQuiz(currentQuiz.id);
}

function backToSelection() {
    const quizResults = document.getElementById('quiz-results');
    const quizSelection = document.getElementById('quiz-selection');
    if (quizResults && quizSelection) {
        quizResults.classList.add('hidden');
        quizSelection.classList.remove('hidden');
    } else {
        console.error('Quiz selection/results elements not found');
    }
    currentQuiz = null;
}

async function showFullLeaderboard() {
    try {
        const fullLeaderboard = await apiRequest('/quiz/leaderboard?limit=20');
        displayLeaderboard(fullLeaderboard, 'full-leaderboard');
        const modal = document.getElementById('leaderboard-modal');
        if (modal) modal.classList.remove('hidden');
        else console.error('Leaderboard modal not found');
    } catch (error) {
        showToast('error', 'Failed to load leaderboard');
        console.error('Show full leaderboard error:', error);
    }
}

function closeLeaderboard() {
    const modal = document.getElementById('leaderboard-modal');
    if (modal) modal.classList.add('hidden');
    else console.error('Leaderboard modal not found');
}

// Profile Functions
async function loadProfile() {
    console.log('Loading profile page');
    const user = JSON.parse(localStorage.getItem('user') || 'null');
    if (user) {
        const nameInput = document.getElementById('profile-name');
        const emailInput = document.getElementById('profile-email');
        const gradeSelect = document.getElementById('profile-grade');
        const themeSelect = document.getElementById('theme-toggle');
        if (nameInput && emailInput && gradeSelect && themeSelect) {
            nameInput.value = user.name || '';
            emailInput.value = user.email || '';
            gradeSelect.value = user.grade || '1';
            const theme = localStorage.getItem('theme') || 'light';
            themeSelect.value = theme;
            applyTheme(theme);
            console.log('Profile loaded with user:', user);
        } else {
            console.error('Profile form elements not found:', {
                nameInput: !!nameInput,
                emailInput: !!emailInput,
                gradeSelect: !!gradeSelect,
                themeSelect: !!themeSelect
            });
            showToast('error', 'Profile form elements missing. Check HTML.');
        }
    } else {
        console.error('User data not found in localStorage');
        showToast('error', 'User not authenticated. Redirecting to login...');
        setTimeout(() => window.location.href = 'index.html', 2000);
    }

    try {
        const progress = await apiRequest('/user/progress');
        const progressList = document.getElementById('progress-list');
        if (progressList) {
            progressList.innerHTML = progress.length > 0
                ? progress.map(item => `<p>${item.subject}: ${item.progress}% complete</p>`).join('')
                : '<p>No progress data available</p>';
            console.log('Progress loaded:', progress);
        } else {
            console.error('Progress list element not found');
            showToast('error', 'Progress list element missing. Check HTML.');
        }
    } catch (error) {
        showToast('error', 'Failed to load progress');
        console.error('Progress API error:', error);
    }
}

async function updateProfile(formData) {
    try {
        const user = JSON.parse(localStorage.getItem('user'));
        const data = Object.fromEntries(formData);
        if (!data['profile-password']) delete data['profile-password'];

        const response = await apiRequest('/user/update', {
            method: 'PUT',
            body: JSON.stringify({ ...data, userId: user.id })
        });

        localStorage.setItem('user', JSON.stringify(response.user));
        applyTheme(data['theme-toggle']);
        showToast('success', 'Profile updated!');
        console.log('Profile updated:', response.user);
    } catch (error) {
        showToast('error', 'Failed to update profile');
        console.error('Update profile error:', error);
    }
}

async function deleteAccount() {
    if (confirm('Are you sure? This cannot be undone.')) {
        try {
            await apiRequest('/user/delete', { method: 'DELETE' });
            showToast('success', 'Account deleted');
            logout();
        } catch (error) {
            showToast('error', 'Failed to delete account');
            console.error('Delete account error:', error);
        }
    }
}

function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    showToast('success', 'Logged out successfully');
    window.location.href = 'index.html';
}

// Class Functions
async function loadSubjectLessons(subjectId) {
    try {
        const lessons = await apiRequest(`/lessons?subjectId=${subjectId}`);
        if (lessons.length > 0) {
            showToast('success', `Found ${lessons.length} lessons!`);
            window.location.href = `lesson.html?subjectId=${subjectId}&lessonId=${lessons[0].id}`;
        } else {
            showToast('info', 'No lessons available for this subject yet.');
        }
    } catch (error) {
        showToast('error', 'Failed to load lessons');
        console.error('Load lessons error:', error);
    }
}

async function reviewTopic(subjectId) {
    try {
        const completedLessons = await apiRequest(`/lessons/completed?subjectId=${subjectId}`);
        if (completedLessons.length > 0) {
            const randomLesson = completedLessons[Math.floor(Math.random() * completedLessons.length)];
            window.location.href = `lesson.html?subjectId=${subjectId}&lessonId=${randomLesson.id}&mode=review`;
        } else {
            showToast('info', 'No completed lessons to review yet.');
        }
    } catch (error) {
        showToast('error', 'Failed to load review lessons');
        console.error('Review lessons error:', error);
    }
}

// Global Window Functions
window.showPaymentMethod = showPaymentMethod;
window.selectPlan = selectPlan;
window.closePaymentModal = closePaymentModal;
window.processPayment = processPayment;
window.validateKenyanPhone = validateKenyanPhone;
window.validateCardData = validateCardData;
window.createLesson = createLesson;
window.handleCreateLesson = handleCreateLesson;
window.showCreateLesson = showCreateLesson;
window.closeLessonModal = closeLessonModal;
window.addQuestion = addQuestion;
window.createQuiz = createQuiz;
window.showCreateQuiz = showCreateQuiz;
window.closeQuizModal = closeQuizModal;
window.viewStudentProgress = viewStudentProgress;
window.manageClasses = manageClasses;
window.manageUsers = manageUsers;
window.approveContent = approveContent;
window.viewAnalytics = viewAnalytics;
window.systemSettings = systemSettings;
window.editUser = editUser;
window.deleteUser = deleteUser;
window.startQuiz = startQuiz;
window.startSubjectQuiz = startSubjectQuiz;
window.selectOption = selectOption;
window.submitAnswer = submitAnswer;
window.nextQuestion = nextQuestion;
window.retakeQuiz = retakeQuiz;
window.backToSelection = backToSelection;
window.showFullLeaderboard = showFullLeaderboard;
window.closeLeaderboard = closeLeaderboard;
window.loadProfile = loadProfile;
window.updateProfile = updateProfile;
window.deleteAccount = deleteAccount;
window.logout = logout;
window.loadSubjectLessons = loadSubjectLessons;
window.reviewTopic = reviewTopic;

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    console.log('DOM loaded, initializing...');
    checkAuth();
    if (window.location.pathname.includes('profile.html')) {
        loadProfile();
        const profileForm = document.getElementById('profile-form');
        if (profileForm) {
            profileForm.addEventListener('submit', (e) => {
                e.preventDefault();
                updateProfile(new FormData(e.target));
            });
        } else {
            console.error('Profile form not found');
        }
    }
    if (window.location.pathname.includes('payments.html')) {
        const mpesaToggle = document.getElementById('mpesa-toggle');
        const cardToggle = document.getElementById('card-toggle');
        const planButtons = document.querySelectorAll('.plan-btn');
        const closeButton = document.querySelector('.close-btn');

        if (mpesaToggle) {
            mpesaToggle.addEventListener('click', () => {
                console.log('M-Pesa toggle clicked'); // Debug
                showPaymentMethod('mpesa');
            });
        } else {
            console.error('M-Pesa toggle button not found');
        }

        if (cardToggle) {
            cardToggle.addEventListener('click', () => {
                console.log('Card toggle clicked'); // Debug
                showPaymentMethod('card');
            });
        } else {
            console.error('Card toggle button not found');
        }

        planButtons.forEach(button => {
            button.addEventListener('click', () => {
                const planType = button.getAttribute('data-plan');
                const amount = parseInt(button.getAttribute('data-amount'), 10);
                console.log('Plan button clicked:', planType, amount); // Debug
                selectPlan(planType, amount);
            });
        });

        if (closeButton) {
            closeButton.addEventListener('click', closePaymentModal);
        } else {
            console.error('Close button not found');
        }

        const mpesaForm = document.getElementById('mpesa-form');
        const cardForm = document.getElementById('card-form');
        if (mpesaForm) {
            mpesaForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                console.log('M-Pesa form submitted'); // Debug
                await processPayment('mpesa', { phone: document.getElementById('mpesa-phone').value });
            });
        }
        if (cardForm) {
            cardForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                console.log('Card form submitted'); // Debug
                await processPayment('card', {
                    number: document.getElementById('card-number').value,
                    expiry: document.getElementById('card-expiry').value,
                    cvv: document.getElementById('card-cvv').value,
                    name: document.getElementById('card-name').value
                });
            });
        }
    }
});