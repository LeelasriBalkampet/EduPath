// API utility for making authenticated requests to the backend

const getBaseUrl = () => {
    if (import.meta.env.VITE_API_URL) {
        return import.meta.env.VITE_API_URL;
    }
    if (typeof window !== 'undefined') {
        if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
            return 'http://localhost:5000';
        }
        if (localStorage.getItem('edupath_api_url')) {
            return localStorage.getItem('edupath_api_url');
        }
    }
    return 'https://edupath-6djz.onrender.com';
};

class ApiClient {
    constructor() {
        this.baseURL = getBaseUrl();
    }

    // Pre-warm the backend server (wakes up free-tier cloud containers)
    async ping() {
        try {
            await fetch(`${this.baseURL}/`, { method: 'GET', mode: 'cors' });
        } catch {
            // Silently ignore background ping errors
        }
    }

    // Get auth token from localStorage
    getToken() {
        return localStorage.getItem('authToken');
    }

    // Set auth token in localStorage
    setToken(token) {
        localStorage.setItem('authToken', token);
    }

    // Remove auth token from localStorage
    removeToken() {
        localStorage.removeItem('authToken');
    }

    // Make HTTP request
    async request(endpoint, options = {}) {
        const url = `${this.baseURL}${endpoint}`;
        const token = this.getToken();

        const headers = {
            'Content-Type': 'application/json',
            ...options.headers,
        };

        // Add auth token if available
        if (token) {
            headers['Authorization'] = `Bearer ${token}`;
        }

        const config = {
            ...options,
            headers,
        };

        try {
            const response = await fetch(url, config);
            const data = await response.json().catch(() => null);
            if (!response.ok || !data) {
                const message = data?.error || (response.status === 404 ? 'This feature is missing from the running backend. Restart the updated backend.' : `Backend request failed (HTTP ${response.status}). Check your backend terminal.`);
                throw Object.assign(new Error(message),{status:response.status});
            }

            return data;
        } catch (error) {
            console.error('API request error:', error);
            throw error;
        }
    }

    // GET request
    async get(endpoint) {
        return this.request(endpoint, { method: 'GET' });
    }

    // POST request
    async post(endpoint, data) {
        return this.request(endpoint, {
            method: 'POST',
            body: JSON.stringify(data),
        });
    }

    // PUT request
    async put(endpoint, data) {
        return this.request(endpoint, {
            method: 'PUT',
            body: JSON.stringify(data),
        });
    }

    // DELETE request
    async delete(endpoint) {
        return this.request(endpoint, { method: 'DELETE' });
    }

    // Auth endpoints
    auth = {
        register: (data) => this.post('/api/auth/register', data),
        login: (data) => this.post('/api/auth/login', data),
        logout: () => this.post('/api/auth/logout'),
        getProfile: () => this.get('/api/auth/me'),
    };

    // Student endpoints
    students = {
        getAll: () => this.get('/api/students'),
        getById: (id) => this.get(`/api/students/${id}`),
        update: (id, data) => this.put(`/api/students/${id}`, data),
        delete: (id) => this.delete(`/api/students/${id}`),
        updateLanguage: (id, language) => this.put(`/api/students/${id}/language`, { language }),
        addResource: (studentId, data) => this.post(`/api/students/${studentId}/resources`, data),
        removeResource: (studentId, resourceId) => this.delete(`/api/students/${studentId}/resources/${resourceId}`),
    };

    // Quiz endpoints
    quizzes = {
        getAll: (params) => {
            const query = new URLSearchParams(params).toString();
            return this.get(`/api/quizzes${query ? `?${query}` : ''}`);
        },
        getById: (id) => this.get(`/api/quizzes/${id}`),
        create: (data) => this.post('/api/quizzes', data),
        update: (id, data) => this.put(`/api/quizzes/${id}`, data),
        delete: (id) => this.delete(`/api/quizzes/${id}`),
        generate: (topic, difficulty, count) => this.post('/api/quizzes/generate', { topic, difficulty, count }),
        draft: (topic, difficulty) => this.post('/api/quizzes/draft', { topic, difficulty }),
        start: (id) => this.post(`/api/quizzes/${id}/start`, {}),
        submitInitial: (id, answers) => this.post(`/api/quizzes/session/${id}/initial`, { answers }),
        submitVerification: (id, answers, writtenAnswers) => this.post(`/api/quizzes/session/${id}/finish`, { answers, writtenAnswers }),
        coursePractice: (courseId, lessonId) => this.post(`/api/quizzes/course/${courseId}/${lessonId}`, {}),
        finishPractice: (id, answers) => this.post(`/api/quizzes/session/${id}/practice`, { answers }),
        getAttempts: (studentId) => this.get(`/api/quizzes/attempts/${studentId}`),
    };

    courses = {
        list: () => this.get('/api/courses'),
        activity: () => this.get('/api/courses/activity'),
        pulse: () => this.post('/api/courses/activity/pulse', {}),
        community: () => this.get('/api/courses/community'),
        shareCommunity: sharing => this.put('/api/courses/community', {sharing}),
        schedule: (id, lessonId, date) => this.put(`/api/courses/${id}/lessons/${lessonId}/schedule`,{date}),
        recommendations: (id, lessonId) => this.get(`/api/courses/${id}/lessons/${lessonId}/recommendations`),
        generate: data => this.post('/api/courses/generate', data),
        enroll: id => this.post(`/api/courses/${id}/enroll`, {}),
        complete: (id, lessonId, completed) => this.put(`/api/courses/${id}/lessons/${lessonId}/completion`, {completed}),
        publish: (id, published) => this.put(`/api/courses/${id}/publish`, {published}),
        addResource: (id, lessonId, data) => this.post(`/api/courses/${id}/lessons/${lessonId}/resources`, data),
        updateResource: (id, lessonId, resourceId, data) => this.put(`/api/courses/${id}/lessons/${lessonId}/resources/${resourceId}`, data),
        deleteResource: (id, lessonId, resourceId) => this.delete(`/api/courses/${id}/lessons/${lessonId}/resources/${resourceId}`)
    };

    // Chat endpoints
    chat = {
        speechStatus: () => this.get('/api/chat/speech/status'),
        speech: (text, language, signal) => this.request('/api/chat/speech', { method: 'POST', body: JSON.stringify({ text, language }), signal }),
        sendMessage: (message, language) => this.post('/api/chat', { message, language }),
        getHistory: (userId) => this.get(`/api/chat/history/${userId}`),
        clearHistory: (userId) => this.delete(`/api/chat/history/${userId}`),
    };

    // AI endpoints
    ai = {
        generateLearningPlan: (quizId, days) => this.post('/api/ai/generate-learning-plan', { quizId, days }),
        getLatestLearningPlan: () => this.get('/api/ai/learning-plan/latest'),
        getAllLearningPlans: () => this.get('/api/ai/learning-plans'),
        getLearningPlanById: (planId) => this.get(`/api/ai/learning-plan/${planId}`),
        deleteLearningPlan: (planId) => this.delete(`/api/ai/learning-plan/${planId}`),
        markResourceComplete: (planId, dayNumber, resourceIndex, completed) =>
            this.put(`/api/ai/learning-plan/${planId}/resource`, { dayNumber, resourceIndex, completed }),
        submitConfidence: (planId, confidenceLevel) =>
            this.put(`/api/ai/learning-plan/${planId}/confidence`, { confidenceLevel }),
    };

    // Admin endpoints
    admin = {
        getAllLearningPlans: () => this.get('/api/ai/admin/all-plans'),
    };
}

// Export singleton instance
const api = new ApiClient();
export default api;
