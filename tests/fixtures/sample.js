// Sample JavaScript code for testing
function createUser(name, email) {
  return {
    name: name,
    email: email,
    createdAt: new Date()
  };
}

function updateUser(id, data) {
  console.log('Updating user:', id);
  return { ...data, id };
}

class UserService {
  constructor(database) {
    this.db = database;
  }

  async getUser(id) {
    return this.db.query('SELECT * FROM users WHERE id = ?', [id]);
  }

  async createUser(userData) {
    return this.db.insert('users', userData);
  }
}

module.exports = { createUser, updateUser, UserService };
