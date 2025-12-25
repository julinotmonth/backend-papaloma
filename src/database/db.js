import initSqlJs from 'sql.js';
import path from 'path';
import fs from 'fs';
import config from '../config/index.js';

let db = null;
let SQL = null;

// Ensure database directory exists
const dbDir = path.dirname(config.dbPath);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

// Save database to file
function saveDatabase() {
  if (db) {
    const data = db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(config.dbPath, buffer);
  }
}

// Initialize database
export async function initializeDatabase() {
  console.log('🔧 Initializing database...');
  
  SQL = await initSqlJs();
  
  // Load existing database or create new one
  try {
    if (fs.existsSync(config.dbPath)) {
      const fileBuffer = fs.readFileSync(config.dbPath);
      db = new SQL.Database(fileBuffer);
    } else {
      db = new SQL.Database();
    }
  } catch (error) {
    console.log('Creating new database...');
    db = new SQL.Database();
  }
  
  // Enable foreign keys
  db.run('PRAGMA foreign_keys = ON');
  
  // Create tables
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

  // Save database
  saveDatabase();
  
  console.log('✅ Database initialized successfully!');
  
  return db;
}

// Database helper class to provide similar API to better-sqlite3
class DatabaseWrapper {
  prepare(sql) {
    const self = this;
    return {
      run: function(...params) {
        try {
          db.run(sql, params);
          // Get last insert rowid properly
          const lastIdResult = db.exec('SELECT last_insert_rowid() as id');
          const lastId = lastIdResult.length > 0 && lastIdResult[0].values.length > 0 
            ? lastIdResult[0].values[0][0] 
            : 0;
          const changes = db.getRowsModified();
          saveDatabase();
          return { lastInsertRowid: lastId, changes: changes };
        } catch (error) {
          console.error('SQL Error:', error.message, 'SQL:', sql);
          throw error;
        }
      },
      get: function(...params) {
        try {
          const stmt = db.prepare(sql);
          if (params.length > 0) {
            stmt.bind(params);
          }
          if (stmt.step()) {
            const columns = stmt.getColumnNames();
            const values = stmt.get();
            stmt.free();
            const result = {};
            columns.forEach((col, i) => result[col] = values[i]);
            return result;
          }
          stmt.free();
          return undefined;
        } catch (error) {
          console.error('SQL Error:', error.message, 'SQL:', sql);
          throw error;
        }
      },
      all: function(...params) {
        try {
          const stmt = db.prepare(sql);
          if (params.length > 0) {
            stmt.bind(params);
          }
          const results = [];
          const columns = stmt.getColumnNames();
          while (stmt.step()) {
            const values = stmt.get();
            const row = {};
            columns.forEach((col, i) => row[col] = values[i]);
            results.push(row);
          }
          stmt.free();
          return results;
        } catch (error) {
          console.error('SQL Error:', error.message, 'SQL:', sql);
          throw error;
        }
      }
    };
  }
  
  exec(sql) {
    try {
      db.run(sql);
      saveDatabase();
    } catch (error) {
      console.error('SQL Error:', error.message);
      throw error;
    }
  }
  
  transaction(fn) {
    return function() {
      try {
        db.run('BEGIN TRANSACTION');
        const result = fn();
        db.run('COMMIT');
        saveDatabase();
        return result;
      } catch (error) {
        db.run('ROLLBACK');
        throw error;
      }
    };
  }
  
  pragma(statement) {
    db.run(`PRAGMA ${statement}`);
  }
}

const dbWrapper = new DatabaseWrapper();
export default dbWrapper;