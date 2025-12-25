import db from '../database/db.js';
import bcrypt from 'bcryptjs';

class User {
  static findAll(filters = {}) {
    let query = 'SELECT id, name, email, role, status, avatar, last_login, created_at, updated_at FROM users WHERE 1=1';
    const params = [];
    
    if (filters.status) {
      query += ' AND status = ?';
      params.push(filters.status);
    }
    
    if (filters.role) {
      query += ' AND role = ?';
      params.push(filters.role);
    }
    
    if (filters.search) {
      query += ' AND (name LIKE ? OR email LIKE ?)';
      params.push(`%${filters.search}%`, `%${filters.search}%`);
    }
    
    query += ' ORDER BY created_at DESC';
    
    return db.prepare(query).all(...params);
  }
  
  static findById(id) {
    return db.prepare(`
      SELECT id, name, email, role, status, avatar, last_login, created_at, updated_at 
      FROM users WHERE id = ?
    `).get(id);
  }
  
  static findByEmail(email) {
    return db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  }
  
  static create({ name, email, password, role = 'admin', status = 'active' }) {
    const hashedPassword = bcrypt.hashSync(password, 10);
    const now = new Date().toISOString();
    
    const result = db.prepare(`
      INSERT INTO users (name, email, password, role, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(name, email, hashedPassword, role, status, now, now);
    
    return this.findById(result.lastInsertRowid);
  }
  
  static update(id, data) {
    const allowedFields = ['name', 'email', 'role', 'status', 'avatar'];
    const updates = [];
    const params = [];
    
    for (const field of allowedFields) {
      if (data[field] !== undefined) {
        updates.push(`${field} = ?`);
        params.push(data[field]);
      }
    }
    
    if (updates.length === 0) return this.findById(id);
    
    updates.push('updated_at = ?');
    params.push(new Date().toISOString());
    params.push(id);
    
    db.prepare(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`).run(...params);
    
    return this.findById(id);
  }
  
  static updatePassword(id, newPassword) {
    const hashedPassword = bcrypt.hashSync(newPassword, 10);
    db.prepare('UPDATE users SET password = ?, updated_at = ? WHERE id = ?')
      .run(hashedPassword, new Date().toISOString(), id);
  }
  
  static updateLastLogin(id) {
    db.prepare('UPDATE users SET last_login = ? WHERE id = ?')
      .run(new Date().toISOString(), id);
  }
  
  static delete(id) {
    return db.prepare('DELETE FROM users WHERE id = ?').run(id);
  }
  
  static verifyPassword(plainPassword, hashedPassword) {
    return bcrypt.compareSync(plainPassword, hashedPassword);
  }
  
  static count(filters = {}) {
    let query = 'SELECT COUNT(*) as count FROM users WHERE 1=1';
    const params = [];
    
    if (filters.status) {
      query += ' AND status = ?';
      params.push(filters.status);
    }
    
    if (filters.role) {
      query += ' AND role = ?';
      params.push(filters.role);
    }
    
    return db.prepare(query).get(...params).count;
  }
}

export default User;
