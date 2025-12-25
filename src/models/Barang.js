import db from '../database/db.js';

class Barang {
  static findAll(filters = {}) {
    let query = `
      SELECT b.*, 
        k.id as kategori_id, k.name as kategori_name, k.description as kategori_description
      FROM barang b
      LEFT JOIN kategori k ON b.kategori_id = k.id
      WHERE 1=1
    `;
    const params = [];
    
    if (filters.kategoriId) {
      query += ' AND b.kategori_id = ?';
      params.push(filters.kategoriId);
    }
    
    if (filters.kondisi) {
      query += ' AND b.kondisi = ?';
      params.push(filters.kondisi);
    }
    
    if (filters.stokStatus === 'low') {
      query += ' AND b.stok <= b.stok_minimum';
    } else if (filters.stokStatus === 'normal') {
      query += ' AND b.stok > b.stok_minimum';
    }
    
    if (filters.search) {
      query += ' AND b.name LIKE ?';
      params.push(`%${filters.search}%`);
    }
    
    // Pagination
    const page = filters.page || 1;
    const limit = filters.limit || 10;
    const offset = (page - 1) * limit;
    
    query += ' ORDER BY b.updated_at DESC';
    query += ` LIMIT ${limit} OFFSET ${offset}`;
    
    const items = db.prepare(query).all(...params);
    
    // Format results
    return items.map(item => this.formatBarang(item));
  }
  
  static findById(id) {
    const item = db.prepare(`
      SELECT b.*, 
        k.id as kategori_id, k.name as kategori_name, k.description as kategori_description
      FROM barang b
      LEFT JOIN kategori k ON b.kategori_id = k.id
      WHERE b.id = ?
    `).get(id);
    
    return item ? this.formatBarang(item) : null;
  }
  
  static create(data) {
    const now = new Date().toISOString();
    
    const result = db.prepare(`
      INSERT INTO barang (
        name, kategori_id, satuan, stok, stok_minimum, harga_per_unit,
        lokasi, kondisi, tanggal_kadaluarsa, catatan, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      data.name,
      data.kategoriId,
      data.satuan,
      data.stok || 0,
      data.stokMinimum || 0,
      data.hargaPerUnit || 0,
      data.lokasi,
      data.kondisi || 'baik',
      data.tanggalKadaluarsa || null,
      data.catatan || null,
      now,
      now
    );
    
    const newId = result.lastInsertRowid;
    console.log('Created barang with ID:', newId);
    
    if (newId) {
      return this.findById(newId);
    }
    
    // Fallback: return basic data if findById fails
    return {
      id: newId,
      name: data.name,
      kategori: { id: data.kategoriId },
      satuan: data.satuan,
      stok: data.stok || 0,
      stokMinimum: data.stokMinimum || 0,
      hargaPerUnit: data.hargaPerUnit || 0,
      lokasi: data.lokasi,
      kondisi: data.kondisi || 'baik',
      tanggalKadaluarsa: data.tanggalKadaluarsa,
      catatan: data.catatan,
      createdAt: now,
      updatedAt: now
    };
  }
  
  static update(id, data) {
    const allowedFields = {
      name: 'name',
      kategoriId: 'kategori_id',
      satuan: 'satuan',
      stok: 'stok',
      stokMinimum: 'stok_minimum',
      hargaPerUnit: 'harga_per_unit',
      lokasi: 'lokasi',
      kondisi: 'kondisi',
      tanggalKadaluarsa: 'tanggal_kadaluarsa',
      catatan: 'catatan'
    };
    
    const updates = [];
    const params = [];
    
    for (const [jsField, dbField] of Object.entries(allowedFields)) {
      if (data[jsField] !== undefined) {
        updates.push(`${dbField} = ?`);
        params.push(data[jsField]);
      }
    }
    
    if (updates.length === 0) return this.findById(id);
    
    updates.push('updated_at = ?');
    params.push(new Date().toISOString());
    params.push(id);
    
    db.prepare(`UPDATE barang SET ${updates.join(', ')} WHERE id = ?`).run(...params);
    
    return this.findById(id);
  }
  
  static updateStok(id, jumlah, operation = 'add') {
    const barang = this.findById(id);
    if (!barang) throw new Error('Barang tidak ditemukan');
    
    let newStok;
    if (operation === 'add') {
      newStok = barang.stok + jumlah;
    } else {
      newStok = barang.stok - jumlah;
      if (newStok < 0) throw new Error('Stok tidak mencukupi');
    }
    
    db.prepare('UPDATE barang SET stok = ?, updated_at = ? WHERE id = ?')
      .run(newStok, new Date().toISOString(), id);
    
    return this.findById(id);
  }
  
  static delete(id) {
    // Check for existing transactions
    const masukCount = db.prepare('SELECT COUNT(*) as count FROM transaksi_masuk WHERE barang_id = ?').get(id).count;
    const keluarCount = db.prepare('SELECT COUNT(*) as count FROM transaksi_keluar WHERE barang_id = ?').get(id).count;
    
    if (masukCount > 0 || keluarCount > 0) {
      throw new Error('Barang memiliki riwayat transaksi, tidak dapat dihapus');
    }
    
    return db.prepare('DELETE FROM barang WHERE id = ?').run(id);
  }
  
  static count(filters = {}) {
    let query = 'SELECT COUNT(*) as count FROM barang WHERE 1=1';
    const params = [];
    
    if (filters.kategoriId) {
      query += ' AND kategori_id = ?';
      params.push(filters.kategoriId);
    }
    
    if (filters.kondisi) {
      query += ' AND kondisi = ?';
      params.push(filters.kondisi);
    }
    
    if (filters.stokStatus === 'low') {
      query += ' AND stok <= stok_minimum';
    }
    
    if (filters.search) {
      query += ' AND name LIKE ?';
      params.push(`%${filters.search}%`);
    }
    
    return db.prepare(query).get(...params).count;
  }
  
  static getLowStockItems() {
    const items = db.prepare(`
      SELECT b.*, 
        k.id as kategori_id, k.name as kategori_name, k.description as kategori_description
      FROM barang b
      LEFT JOIN kategori k ON b.kategori_id = k.id
      WHERE b.stok <= b.stok_minimum
      ORDER BY b.stok ASC
    `).all();
    
    return items.map(item => this.formatBarang(item));
  }
  
  static getDamagedItems() {
    const items = db.prepare(`
      SELECT b.*, 
        k.id as kategori_id, k.name as kategori_name, k.description as kategori_description
      FROM barang b
      LEFT JOIN kategori k ON b.kategori_id = k.id
      WHERE b.kondisi IN ('rusak', 'kadaluarsa')
      ORDER BY b.updated_at DESC
    `).all();
    
    return items.map(item => this.formatBarang(item));
  }
  
  static getTotalValue() {
    return db.prepare('SELECT SUM(stok * harga_per_unit) as total FROM barang').get().total || 0;
  }
  
  static getTopUsedItems(limit = 8) {
    return db.prepare(`
      SELECT b.name, SUM(tk.jumlah) as value
      FROM transaksi_keluar tk
      JOIN barang b ON tk.barang_id = b.id
      GROUP BY b.id
      ORDER BY value DESC
      LIMIT ?
    `).all(limit);
  }
  
  static formatBarang(item) {
    return {
      id: item.id,
      name: item.name,
      kategori: {
        id: item.kategori_id,
        name: item.kategori_name,
        description: item.kategori_description
      },
      satuan: item.satuan,
      stok: item.stok,
      stokMinimum: item.stok_minimum,
      hargaPerUnit: item.harga_per_unit,
      lokasi: item.lokasi,
      kondisi: item.kondisi,
      tanggalKadaluarsa: item.tanggal_kadaluarsa,
      catatan: item.catatan,
      createdAt: item.created_at,
      updatedAt: item.updated_at
    };
  }
}

export default Barang;