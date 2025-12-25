import db from '../database/db.js';

class ActivityLog {
  static findAll(filters = {}) {
    let query = `
      SELECT al.*, u.name as user_name, u.email as user_email
      FROM activity_logs al
      LEFT JOIN users u ON al.user_id = u.id
      WHERE 1=1
    `;
    const params = [];
    
    if (filters.userId) {
      query += ' AND al.user_id = ?';
      params.push(filters.userId);
    }
    
    if (filters.entityType) {
      query += ' AND al.entity_type = ?';
      params.push(filters.entityType);
    }
    
    if (filters.dateFrom) {
      query += ' AND DATE(al.created_at) >= ?';
      params.push(filters.dateFrom);
    }
    
    if (filters.dateTo) {
      query += ' AND DATE(al.created_at) <= ?';
      params.push(filters.dateTo);
    }
    
    // Pagination
    const page = filters.page || 1;
    const limit = filters.limit || 20;
    const offset = (page - 1) * limit;
    
    query += ' ORDER BY al.created_at DESC';
    query += ` LIMIT ${limit} OFFSET ${offset}`;
    
    return db.prepare(query).all(...params);
  }
  
  static findByUser(userId, limit = 10) {
    return db.prepare(`
      SELECT al.*, u.name as user_name
      FROM activity_logs al
      LEFT JOIN users u ON al.user_id = u.id
      WHERE al.user_id = ?
      ORDER BY al.created_at DESC
      LIMIT ?
    `).all(userId, limit);
  }
  
  static create({ userId, action, entityType, entityId, details }) {
    const result = db.prepare(`
      INSERT INTO activity_logs (user_id, action, entity_type, entity_id, details, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      userId,
      action,
      entityType || null,
      entityId || null,
      details ? JSON.stringify(details) : null,
      new Date().toISOString()
    );
    
    return result.lastInsertRowid;
  }
  
  static count(filters = {}) {
    let query = 'SELECT COUNT(*) as count FROM activity_logs WHERE 1=1';
    const params = [];
    
    if (filters.userId) {
      query += ' AND user_id = ?';
      params.push(filters.userId);
    }
    
    if (filters.entityType) {
      query += ' AND entity_type = ?';
      params.push(filters.entityType);
    }
    
    return db.prepare(query).get(...params).count;
  }
  
  // Convenience methods for logging specific actions
  static logLogin(userId) {
    return this.create({
      userId,
      action: 'Login',
      entityType: 'user',
      entityId: userId
    });
  }
  
  static logLogout(userId) {
    return this.create({
      userId,
      action: 'Logout',
      entityType: 'user',
      entityId: userId
    });
  }
  
  static logBarangCreated(userId, barang) {
    return this.create({
      userId,
      action: `Menambahkan barang: ${barang.name}`,
      entityType: 'barang',
      entityId: barang.id,
      details: { barangName: barang.name }
    });
  }
  
  static logBarangUpdated(userId, barang) {
    return this.create({
      userId,
      action: `Mengubah data barang: ${barang.name}`,
      entityType: 'barang',
      entityId: barang.id,
      details: { barangName: barang.name }
    });
  }
  
  static logBarangDeleted(userId, barangName) {
    return this.create({
      userId,
      action: `Menghapus barang: ${barangName}`,
      entityType: 'barang',
      details: { barangName }
    });
  }
  
  static logTransaksiMasuk(userId, barang, jumlah) {
    return this.create({
      userId,
      action: `Mencatat barang masuk: ${jumlah} ${barang.satuan} ${barang.name}`,
      entityType: 'transaksi_masuk',
      details: { barangName: barang.name, jumlah }
    });
  }
  
  static logTransaksiKeluar(userId, barang, jumlah) {
    return this.create({
      userId,
      action: `Mencatat barang keluar: ${jumlah} ${barang.satuan} ${barang.name}`,
      entityType: 'transaksi_keluar',
      details: { barangName: barang.name, jumlah }
    });
  }
}

export default ActivityLog;