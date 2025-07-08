const API_BASE_URL = 'http://localhost:5000/api';

class APIService {
  
  async request(endpoint, options = {}) {
    const url = `${API_BASE_URL}${endpoint}`;
    const config = {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      ...options,
    };

    try {
      const response = await fetch(url, config);
      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.error || `HTTP error! status: ${response.status}`);
      }
      
      return data;
    } catch (error) {
      console.error('API request failed:', error);
      throw error;
    }
  }

  // Vocabulary API methods
  async getVocabulary() {
    return this.request('/vocabulary/');
  }

  async createVocabulary(vocabularyData) {
    return this.request('/vocabulary/', {
      method: 'POST',
      body: JSON.stringify(vocabularyData),
    });
  }

  async updateVocabulary(id, vocabularyData) {
    return this.request(`/vocabulary/${id}`, {
      method: 'PUT',
      body: JSON.stringify(vocabularyData),
    });
  }

  async deleteVocabulary(id) {
    return this.request(`/vocabulary/${id}`, {
      method: 'DELETE',
    });
  }

  async seedVocabulary() {
    return this.request('/vocabulary/seed', {
      method: 'POST',
    });
  }

  // Authentication API methods
  async login(email, password) {
    return this.request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  }

  async register(email, password) {
    return this.request('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  }
}

export default new APIService();