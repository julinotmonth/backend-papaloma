import db from '../database/db.js';
import Barang from './Barang.js';

class TransaksiKeluar {
  static findAll(filters = {}) {
    let query = `
      SELECT tk.*,
        b.id as barang_id, b.name as barang_name, b.satuan as barang_satuan,
        k.id as kategori_id, k.name as kategori_name,
        u.id as user_id, u.name as user_name, u.email as user_email, u.role as user_role
      FROM transaksi_keluar tk
      LEFT JOIN barang b ON tk.barang_id = b.id
      LEFT JOIN kategori k ON b.kategori_id = k.id
      LEFT JOIN users u ON tk.created_by = u.id
      WHERE 1=1
    `;
    const params = [];
    
    if (filters.barangId) {
      query += ' AND tk.barang_id = ?';
      params.push(filters.barangId);
    }
    
    if (filters.alasan) {
      query += ' AND tk.alasan = ?';
      params.push(filters.alasan);
    }
    
    if (filters.dateFrom) {
      query += ' AND tk.tanggal >= ?';
      params.push(filters.dateFrom);
    }
    
    if (filters.dateTo) {
      query += ' AND tk.tanggal <= ?';
      params.push(filters.dateTo);
    }
    
    if (filters.search) {
      query += ' AND b.name LIKE ?';
      params.push(`%${filters.search}%`);
    }
    
    // Pagination
    const page = filters.page || 1;
    const limit = filters.limit || 10;
    const offset = (page - 1) * limit;
    
    query += ' ORDER BY tk.tanggal DESC, tk.created_at DESC';
    query += ` LIMIT ${limit} OFFSET ${offset}`;
    
    const items = db.prepare(query).all(...params);
    
    return items.map(item => this.formatTransaksi(item));
  }
  
  static findById(id) {
    const item = db.prepare(`
      SELECT tk.*,
        b.id as barang_id, b.name as barang_name, b.satuan as barang_satuan,
        k.id as kategori_id, k.name as kategori_name,
        u.id as user_id, u.name as user_name, u.email as user_email, u.role as user_role
      FROM transaksi_keluar tk
      LEFT JOIN barang b ON tk.barang_id = b.id
      LEFT JOIN kategori k ON b.kategori_id = k.id
      LEFT JOIN users u ON tk.created_by = u.id
      WHERE tk.id = ?
    `).get(id);
    
    return item ? this.formatTransaksi(item) : null;
  }
  
  static create(data, userId) {
    const now = new Date().toISOString();
    
    // Check stok availability
    const barang = Barang.findById(data.barangId);
    if (!barang) {
      throw new Error('Barang tidak ditemukan');
    }
    if (barang.stok < data.jumlah) {
      throw new Error('Stok tidak mencukupi');
    }
    
    try {
      // Insert transaksi
      const result = db.prepare(`
        INSERT INTO transaksi_keluar (barang_id, jumlah, tanggal, alasan, catatan, created_by, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(
        data.barangId,
        data.jumlah,
        data.tanggal,
        data.alasan,
        data.catatan || null,
        userId,
        now
      );
      
      // Update stok barang
      Barang.updateStok(data.barangId, data.jumlah, 'subtract');
      
      return this.findById(result.lastInsertRowid);
    } catch (error) {
      console.error('Error creating transaksi keluar:', error);
      throw error;
    }
  }
  
  static count(filters = {}) {
    let query = 'SELECT COUNT(*) as count FROM transaksi_keluar WHERE 1=1';
    const params = [];
    
    if (filters.barangId) {
      query += ' AND barang_id = ?';
      params.push(filters.barangId);
    }
    
    if (filters.alasan) {
      query += ' AND alasan = ?';
      params.push(filters.alasan);
    }
    
    if (filters.dateFrom) {
      query += ' AND tanggal >= ?';
      params.push(filters.dateFrom);
    }
    
    if (filters.dateTo) {
      query += ' AND tanggal <= ?';
      params.push(filters.dateTo);
    }
    
    return db.prepare(query).get(...params).count;
  }
  
  static getTotalByMonth(year, month) {
    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const endDate = `${year}-${String(month).padStart(2, '0')}-31`;
    
    const result = db.prepare(`
      SELECT COALESCE(SUM(jumlah), 0) as total
      FROM transaksi_keluar
      WHERE tanggal BETWEEN ? AND ?
    `).get(startDate, endDate);
    
    return result.total;
  }
  
  static getMonthlyTrend(year) {
    const results = [];
    for (let month = 1; month <= 12; month++) {
      results.push({
        month,
        total: this.getTotalByMonth(year, month)
      });
    }
    return results;
  }
  
  static getByReason(dateFrom, dateTo) {
    let query = `
      SELECT alasan, SUM(jumlah) as total
      FROM transaksi_keluar
      WHERE 1=1
    `;
    const params = [];
    
    if (dateFrom) {
      query += ' AND tanggal >= ?';
      params.push(dateFrom);
    }
    
    if (dateTo) {
      query += ' AND tanggal <= ?';
      params.push(dateTo);
    }
    
    query += ' GROUP BY alasan ORDER BY total DESC';
    
    return db.prepare(query).all(...params);
  }
  
  static formatTransaksi(item) {
    return {
      id: item.id,
      barang: {
        id: item.barang_id,
        name: item.barang_name,
        satuan: item.barang_satuan,
        kategori: {
          id: item.kategori_id,
          name: item.kategori_name
        }
      },
      jumlah: item.jumlah,
      tanggal: item.tanggal,
      alasan: item.alasan,
      catatan: item.catatan,
      createdBy: {
        id: item.user_id,
        name: item.user_name,
        email: item.user_email,
        role: item.user_role
      },
      createdAt: item.created_at
    };
  }
}

export default TransaksiKeluar;