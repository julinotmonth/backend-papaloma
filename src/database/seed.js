import bcrypt from 'bcryptjs';
import initSqlJs from 'sql.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dbPath = path.resolve(__dirname, '../../database/papaloma.db');

// Ensure database directory exists
const dbDir = path.dirname(dbPath);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

async function seed() {
  console.log('🌱 Seeding database...');
  
  const SQL = await initSqlJs();
  const db = new SQL.Database();
  
  // Enable foreign keys
  db.run('PRAGMA foreign_keys = ON');
  
  // Create tables
  console.log('📋 Creating tables...');
  
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT CHECK(role IN ('super_admin', 'admin')) NOT NULL DEFAULT 'admin',
      status TEXT CHECK(status IN ('active', 'inactive')) NOT NULL DEFAULT 'active',
      avatar TEXT,
      last_login DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS kategori (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      description TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS barang (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      kategori_id INTEGER NOT NULL,
      satuan TEXT NOT NULL,
      stok INTEGER NOT NULL DEFAULT 0,
      stok_minimum INTEGER NOT NULL DEFAULT 0,
      harga_per_unit REAL NOT NULL DEFAULT 0,
      lokasi TEXT NOT NULL,
      kondisi TEXT CHECK(kondisi IN ('baik', 'rusak', 'kadaluarsa')) NOT NULL DEFAULT 'baik',
      tanggal_kadaluarsa DATE,
      catatan TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (kategori_id) REFERENCES kategori(id) ON DELETE RESTRICT
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS transaksi_masuk (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      barang_id INTEGER NOT NULL,
      jumlah INTEGER NOT NULL,
      tanggal DATE NOT NULL,
      supplier TEXT NOT NULL,
      catatan TEXT,
      created_by INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (barang_id) REFERENCES barang(id) ON DELETE RESTRICT,
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS transaksi_keluar (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      barang_id INTEGER NOT NULL,
      jumlah INTEGER NOT NULL,
      tanggal DATE NOT NULL,
      alasan TEXT NOT NULL,
      catatan TEXT,
      created_by INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (barang_id) REFERENCES barang(id) ON DELETE RESTRICT,
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      type TEXT CHECK(type IN ('warning', 'info', 'success', 'danger')) NOT NULL DEFAULT 'info',
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      read INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS activity_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      action TEXT NOT NULL,
      entity_type TEXT,
      entity_id INTEGER,
      details TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // Create indexes
  db.run('CREATE INDEX IF NOT EXISTS idx_barang_kategori ON barang(kategori_id)');
  db.run('CREATE INDEX IF NOT EXISTS idx_barang_kondisi ON barang(kondisi)');
  db.run('CREATE INDEX IF NOT EXISTS idx_transaksi_masuk_barang ON transaksi_masuk(barang_id)');
  db.run('CREATE INDEX IF NOT EXISTS idx_transaksi_masuk_tanggal ON transaksi_masuk(tanggal)');
  db.run('CREATE INDEX IF NOT EXISTS idx_transaksi_keluar_barang ON transaksi_keluar(barang_id)');
  db.run('CREATE INDEX IF NOT EXISTS idx_transaksi_keluar_tanggal ON transaksi_keluar(tanggal)');
  db.run('CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id)');
  db.run('CREATE INDEX IF NOT EXISTS idx_activity_logs_user ON activity_logs(user_id)');
  
  // Seed Users
  console.log('👤 Seeding users...');
  const hashedPassword = bcrypt.hashSync('password123', 10);
  const now = new Date().toISOString();
  
  db.run(`INSERT INTO users (name, email, password, role, status, last_login, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ['Super Admin', 'superadmin@papaloma.id', hashedPassword, 'super_admin', 'active', now, '2024-01-01T00:00:00.000Z', now]);
  db.run(`INSERT INTO users (name, email, password, role, status, last_login, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ['Admin Restoran', 'admin@papaloma.id', hashedPassword, 'admin', 'active', now, '2024-02-15T00:00:00.000Z', now]);
  
  // Seed Kategori
  console.log('📁 Seeding kategori...');
  const kategoris = [
    ['Daging & Unggas', 'Daging sapi, ayam, ikan'],
    ['Sayuran', 'Sayuran segar'],
    ['Bumbu Dapur', 'Bumbu dan rempah'],
    ['Dairy & Telur', 'Susu, keju, telur'],
    ['Kering & Tepung', 'Beras, tepung, mie'],
    ['Minuman', 'Minuman dan sirup'],
    ['Minyak & Saus', 'Minyak goreng, kecap, saus'],
  ];
  
  kategoris.forEach(([name, description]) => {
    db.run(`INSERT INTO kategori (name, description) VALUES (?, ?)`, [name, description]);
  });
  
  // Seed Barang
  console.log('📦 Seeding barang...');
  const barangs = [
    ['Daging Sapi Wagyu', 1, 'kg', 25, 10, 350000, 'Freezer A1', 'baik', '2025-01-15', 'Premium quality', '2024-01-10', '2024-12-01'],
    ['Ayam Fillet', 1, 'kg', 40, 20, 55000, 'Freezer A2', 'baik', '2024-12-20', null, '2024-02-15', '2024-12-01'],
    ['Bawang Merah', 3, 'kg', 2, 5, 35000, 'Rak Bumbu B1', 'baik', null, null, '2024-03-01', '2024-12-01'],
    ['Bawang Putih', 3, 'kg', 8, 5, 40000, 'Rak Bumbu B1', 'baik', null, null, '2024-03-01', '2024-12-01'],
    ['Susu Segar', 4, 'liter', 15, 10, 18000, 'Chiller C1', 'baik', '2024-12-10', null, '2024-04-01', '2024-12-01'],
    ['Telur Ayam', 4, 'butir', 200, 100, 2500, 'Chiller C2', 'baik', null, null, '2024-04-15', '2024-12-01'],
    ['Beras Premium', 5, 'kg', 100, 50, 15000, 'Gudang D1', 'baik', null, null, '2024-05-01', '2024-12-01'],
    ['Tepung Terigu', 5, 'kg', 30, 20, 12000, 'Gudang D2', 'baik', null, null, '2024-05-15', '2024-12-01'],
    ['Cabai Merah', 2, 'kg', 3, 5, 80000, 'Chiller C3', 'baik', null, null, '2024-06-01', '2024-12-01'],
    ['Wortel', 2, 'kg', 12, 8, 18000, 'Chiller C3', 'baik', null, null, '2024-06-15', '2024-12-01'],
    ['Minyak Goreng', 7, 'liter', 50, 25, 22000, 'Gudang D3', 'baik', null, null, '2024-07-01', '2024-12-01'],
    ['Kecap Manis', 7, 'botol', 20, 10, 25000, 'Rak Bumbu B2', 'baik', null, null, '2024-07-15', '2024-12-01'],
  ];
  
  barangs.forEach(([name, kategoriId, satuan, stok, stokMinimum, hargaPerUnit, lokasi, kondisi, tanggalKadaluarsa, catatan, createdAt, updatedAt]) => {
    db.run(`INSERT INTO barang (name, kategori_id, satuan, stok, stok_minimum, harga_per_unit, lokasi, kondisi, tanggal_kadaluarsa, catatan, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [name, kategoriId, satuan, stok, stokMinimum, hargaPerUnit, lokasi, kondisi, tanggalKadaluarsa, catatan, createdAt, updatedAt]);
  });
  
  // Seed Transaksi Masuk
  console.log('📥 Seeding transaksi masuk...');
  db.run(`INSERT INTO transaksi_masuk (barang_id, jumlah, tanggal, supplier, catatan, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [1, 10, '2024-12-01', 'PT Wagyu Indonesia', 'Pengiriman rutin', 1, '2024-12-01T08:00:00.000Z']);
  db.run(`INSERT INTO transaksi_masuk (barang_id, jumlah, tanggal, supplier, catatan, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [2, 20, '2024-12-02', 'CV Ayam Segar', null, 2, '2024-12-02T09:00:00.000Z']);
  db.run(`INSERT INTO transaksi_masuk (barang_id, jumlah, tanggal, supplier, catatan, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [7, 50, '2024-12-03', 'Toko Beras Makmur', null, 1, '2024-12-03T10:00:00.000Z']);
  
  // Seed Transaksi Keluar
  console.log('📤 Seeding transaksi keluar...');
  db.run(`INSERT INTO transaksi_keluar (barang_id, jumlah, tanggal, alasan, catatan, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [1, 5, '2024-12-01', 'Pemakaian harian', null, 2, '2024-12-01T12:00:00.000Z']);
  db.run(`INSERT INTO transaksi_keluar (barang_id, jumlah, tanggal, alasan, catatan, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [6, 50, '2024-12-02', 'Pemakaian harian', null, 2, '2024-12-02T12:00:00.000Z']);
  
  // Seed Notifications
  console.log('🔔 Seeding notifications...');
  db.run(`INSERT INTO notifications (user_id, type, title, message, read, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
    [null, 'warning', 'Stok Menipis', 'Bawang Merah tersisa 2 kg (minimum: 5 kg)', 0, now]);
  db.run(`INSERT INTO notifications (user_id, type, title, message, read, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
    [null, 'warning', 'Stok Menipis', 'Cabai Merah tersisa 3 kg (minimum: 5 kg)', 0, now]);
  db.run(`INSERT INTO notifications (user_id, type, title, message, read, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
    [null, 'info', 'Barang Masuk', '10 kg Daging Sapi Wagyu telah ditambahkan', 1, new Date(Date.now() - 86400000).toISOString()]);
  
  // Seed Activity Logs
  console.log('📝 Seeding activity logs...');
  db.run(`INSERT INTO activity_logs (user_id, action, entity_type, entity_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
    [1, 'Login', 'user', 1, null, now]);
  db.run(`INSERT INTO activity_logs (user_id, action, entity_type, entity_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
    [1, 'Menambahkan barang: Daging Sapi Wagyu', 'barang', 1, '{"barangName":"Daging Sapi Wagyu"}', new Date(Date.now() - 3600000).toISOString()]);
  db.run(`INSERT INTO activity_logs (user_id, action, entity_type, entity_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
    [2, 'Mencatat barang masuk', 'transaksi_masuk', 1, null, new Date(Date.now() - 7200000).toISOString()]);
  
  // Save database to file
  const data = db.export();
  const buffer = Buffer.from(data);
  fs.writeFileSync(dbPath, buffer);
  
  console.log('✅ Database seeded successfully!');
  console.log(`📁 Database saved to: ${dbPath}`);
  console.log('\n📋 Demo Accounts:');
  console.log('   Super Admin: superadmin@papaloma.id / password123');
  console.log('   Admin: admin@papaloma.id / password123');
  
  process.exit(0);
}

seed().catch((error) => {
  console.error('❌ Seeding failed:', error);
  process.exit(1);
});
