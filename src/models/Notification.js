import db from '../database/db.js';

class Notification {
  static findAll(filters = {}) {
    let query = `
      SELECT n.*, u.name as user_name
      FROM notifications n
      LEFT JOIN users u ON n.user_id = u.id
      WHERE 1=1
    `;
    const params = [];
    
    // Filter by user (null = global notifications, or specific user)
    if (filters.userId !== undefined) {
      query += ' AND (n.user_id IS NULL OR n.user_id = ?)';
      params.push(filters.userId);
    }
    
    if (filters.read !== undefined) {
      query += ' AND n.read = ?';
      params.push(filters.read ? 1 : 0);
    }
    
    if (filters.type) {
      query += ' AND n.type = ?';
      params.push(filters.type);
    }
    
    // Pagination
    const page = filters.page || 1;
    const limit = filters.limit || 20;
    const offset = (page - 1) * limit;
    
    query += ' ORDER BY n.created_at DESC';
    query += ` LIMIT ${limit} OFFSET ${offset}`;
    
    return db.prepare(query).all(...params);
  }
  
  static findById(id) {
    return db.prepare(`
      SELECT n.*, u.name as user_name
      FROM notifications n
      LEFT JOIN users u ON n.user_id = u.id
      WHERE n.id = ?
    `).get(id);
  }
  
  static create({ userId, type, title, message }) {
    const result = db.prepare(`
      INSERT INTO notifications (user_id, type, title, message, read, created_at)
      VALUES (?, ?, ?, ?, 0, ?)
    `).run(
      userId || null,
      type || 'info',
      title,
      message,
      new Date().toISOString()
    );
    
    return this.findById(result.lastInsertRowid);
  }
  
  static markAsRead(id) {
    db.prepare('UPDATE notifications SET read = 1 WHERE id = ?').run(id);
    return this.findById(id);
  }
  
  static markAllAsRead(userId) {
    if (userId) {
      db.prepare('UPDATE notifications SET read = 1 WHERE user_id IS NULL OR user_id = ?').run(userId);
    } else {
      db.prepare('UPDATE notifications SET read = 1').run();
    }
  }
  
  static delete(id) {
    return db.prepare('DELETE FROM notifications WHERE id = ?').run(id);
  }
  
  static deleteAll(userId) {
    if (userId) {
      return db.prepare('DELETE FROM notifications WHERE user_id IS NULL OR user_id = ?').run(userId);
    }
    return db.prepare('DELETE FROM notifications').run();
  }
  
  static count(filters = {}) {
    let query = 'SELECT COUNT(*) as count FROM notifications WHERE 1=1';
    const params = [];
    
    if (filters.userId !== undefined) {
      query += ' AND (user_id IS NULL OR user_id = ?)';
      params.push(filters.userId);
    }
    
    if (filters.read !== undefined) {
      query += ' AND read = ?';
      params.push(filters.read ? 1 : 0);
    }
    
    return db.prepare(query).get(...params).count;
  }
  
  static getUnreadCount(userId) {
    let query = 'SELECT COUNT(*) as count FROM notifications WHERE read = 0';
    const params = [];
    
    if (userId) {
      query += ' AND (user_id IS NULL OR user_id = ?)';
      params.push(userId);
    }
    
    return db.prepare(query).get(...params).count;
  }
  
  // Create low stock notifications
  static createLowStockNotification(barang) {
    return this.create({
      userId: null, // Global notification
      type: 'warning',
      title: 'Stok Menipis',
      message: `${barang.name} tersisa ${barang.stok} ${barang.satuan} (minimum: ${barang.stokMinimum} ${barang.satuan})`
    });
  }
  
  // Create transaction notification
  static createTransactionNotification(type, barang, jumlah, userName) {
    const isIncoming = type === 'masuk';
    return this.create({
      userId: null,
      type: isIncoming ? 'success' : 'info',
      title: isIncoming ? 'Barang Masuk' : 'Barang Keluar',
      message: `${jumlah} ${barang.satuan} ${barang.name} telah ${isIncoming ? 'ditambahkan' : 'dikeluarkan'} oleh ${userName}`
    });
  }
}

export default Notification;
