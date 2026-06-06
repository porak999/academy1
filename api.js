// ===== API Helper =====

const getToken = () => localStorage.getItem('academy_token');
const setToken = (t) => localStorage.setItem('academy_token', t);
const removeToken = () => localStorage.removeItem('academy_token');

const api = {
  headers(isFormData = false) {
    const h = { Authorization: `Bearer ${getToken()}` };
    if (!isFormData) h['Content-Type'] = 'application/json';
    return h;
  },

  async get(path) {
    const r = await fetch(API_BASE + path, { headers: this.headers() });
    return r.json();
  },

  async post(path, data) {
    const r = await fetch(API_BASE + path, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify(data),
    });
    return r.json();
  },

  async postForm(path, formData) {
    const r = await fetch(API_BASE + path, {
      method: 'POST',
      headers: { Authorization: `Bearer ${getToken()}` },
      body: formData,
    });
    return r.json();
  },

  async delete(path) {
    const r = await fetch(API_BASE + path, {
      method: 'DELETE',
      headers: this.headers(),
    });
    return r.json();
  },
};
