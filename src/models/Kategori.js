import db from '../database/db.js';

class Kategori {
  static findAll() {
    return db.prepare(`
      SELECT k.*, 
        (SELECT COUNT(*) FROM barang WHERE kategori_id = k.id) as barang_count
      FROM kategori k
      ORDER BY k.name ASC
    `).all();
  }
  
  static findById(id) {
    return db.prepare(`
      SELECT k.*, 
        (SELECT COUNT(*) FROM barang WHERE kategori_id = k.id) as barang_count
      FROM kategori k
      WHERE k.id = ?
    `).get(id);
  }
  
  static findByName(name) {
    return db.prepare('SELECT * FROM kategori WHERE name = ?').get(name);
  }
  
  static create({ name, description }) {
    const now = new Date().toISOString();
    const result = db.prepare(`
      INSERT INTO kategori (name, description, created_at, updated_at)
      VALUES (?, ?, ?, ?)
    `).run(name, description || null, now, now);
    
    return this.findById(result.lastInsertRowid);
  }
  
  static update(id, { name, description }) {
    const updates = [];
    const params = [];
    
    if (name !== undefined) {
      updates.push('name = ?');
      params.push(name);
    }
    
    if (description !== undefined) {
      updates.push('description = ?');
      params.push(description);
    }
    
    if (updates.length === 0) return this.findById(id);
    
    updates.push('updated_at = ?');
    params.push(new Date().toISOString());
    params.push(id);
    
    db.prepare(`UPDATE kategori SET ${updates.join(', ')} WHERE id = ?`).run(...params);
    
    return this.findById(id);
  }
  
  static delete(id) {
    // Check if kategori has barang
    const barangCount = db.prepare('SELECT COUNT(*) as count FROM barang WHERE kategori_id = ?').get(id).count;
    if (barangCount > 0) {
      throw new Error('Kategori masih memiliki barang, tidak dapat dihapus');
    }
    
    return db.prepare('DELETE FROM kategori WHERE id = ?').run(id);
  }
  
  static count() {
    return db.prepare('SELECT COUNT(*) as count FROM kategori').get().count;
  }
  
  // Get kategori distribution for chart
  static getDistribution() {
    return db.prepare(`
      SELECT k.name, COUNT(b.id) as value
      FROM kategori k
      LEFT JOIN barang b ON b.kategori_id = k.id
      GROUP BY k.id
      HAVING COUNT(b.id) > 0
      ORDER BY value DESC
    `).all();
  }
}

export default Kategori;
