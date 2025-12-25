# Papaloma Inventory Backend API

Backend API untuk sistem manajemen inventaris Restoran Papaloma, dibangun dengan Node.js, Express, dan SQLite.

## 🚀 Fitur

- **Autentikasi JWT** - Login/logout dengan token
- **Role-based Access Control** - Super Admin dan Admin
- **CRUD Barang** - Kelola data barang inventaris
- **Transaksi Masuk/Keluar** - Catat pergerakan stok
- **Dashboard Stats** - Statistik dan chart data
- **Laporan** - Generate berbagai jenis laporan
- **Notifikasi** - Alert stok rendah dan aktivitas
- **Activity Logs** - Riwayat aktivitas user

## 📋 Prasyarat

- Node.js v18+ 
- npm atau yarn

## 🛠️ Instalasi

1. **Clone atau extract project**

2. **Install dependencies**
   ```bash
   cd papaloma-backend
   npm install
   ```

3. **Setup environment**
   ```bash
   cp .env.example .env
   # Edit .env sesuai kebutuhan
   ```

4. **Seed database**
   ```bash
   npm run db:seed
   ```

5. **Jalankan server**
   ```bash
   # Development (dengan auto-reload)
   npm run dev
   
   # Production
   npm start
   ```

Server akan berjalan di `http://localhost:3000`

## 🔐 Demo Accounts

| Role | Email | Password |
|------|-------|----------|
| Super Admin | superadmin@papaloma.id | password123 |
| Admin | admin@papaloma.id | password123 |

## 📚 API Endpoints

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/login` | Login user |
| GET | `/api/auth/me` | Get current user |
| POST | `/api/auth/logout` | Logout user |
| PUT | `/api/auth/profile` | Update profile |
| PUT | `/api/auth/change-password` | Change password |

### Users (Super Admin only)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/users` | Get all users |
| GET | `/api/users/:id` | Get user by ID |
| POST | `/api/users` | Create user |
| PUT | `/api/users/:id` | Update user |
| DELETE | `/api/users/:id` | Delete user |
| POST | `/api/users/:id/reset-password` | Reset password |
| POST | `/api/users/:id/toggle-status` | Toggle active status |

### Kategori
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/kategori` | Get all kategori |
| GET | `/api/kategori/:id` | Get kategori by ID |
| POST | `/api/kategori` | Create kategori |
| PUT | `/api/kategori/:id` | Update kategori |
| DELETE | `/api/kategori/:id` | Delete kategori |
| GET | `/api/kategori/distribution` | Get kategori distribution |

### Barang
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/barang` | Get all barang (paginated) |
| GET | `/api/barang/:id` | Get barang by ID |
| POST | `/api/barang` | Create barang |
| PUT | `/api/barang/:id` | Update barang |
| DELETE | `/api/barang/:id` | Delete barang |
| GET | `/api/barang/low-stock` | Get low stock items |
| GET | `/api/barang/damaged` | Get damaged items |
| GET | `/api/barang/top-used` | Get top used items |

### Transaksi Masuk
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/transaksi-masuk` | Get all (paginated) |
| GET | `/api/transaksi-masuk/:id` | Get by ID |
| POST | `/api/transaksi-masuk` | Create transaksi |
| GET | `/api/transaksi-masuk/monthly-trend` | Get monthly trend |
| GET | `/api/transaksi-masuk/total-current-month` | Get current month total |

### Transaksi Keluar
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/transaksi-keluar` | Get all (paginated) |
| GET | `/api/transaksi-keluar/:id` | Get by ID |
| POST | `/api/transaksi-keluar` | Create transaksi |
| GET | `/api/transaksi-keluar/monthly-trend` | Get monthly trend |
| GET | `/api/transaksi-keluar/total-current-month` | Get current month total |
| GET | `/api/transaksi-keluar/by-reason` | Get grouped by reason |

### Dashboard
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/dashboard/stats` | Get dashboard statistics |
| GET | `/api/dashboard/chart-data` | Get chart data |
| GET | `/api/dashboard/kategori-distribution` | Get kategori distribution |
| GET | `/api/dashboard/low-stock` | Get low stock items |
| GET | `/api/dashboard/top-used` | Get top used items |
| GET | `/api/dashboard/recent-activities` | Get recent activities |

### Notifications
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/notifications` | Get all notifications |
| GET | `/api/notifications/unread-count` | Get unread count |
| PUT | `/api/notifications/:id/read` | Mark as read |
| PUT | `/api/notifications/read-all` | Mark all as read |
| DELETE | `/api/notifications/:id` | Delete notification |
| DELETE | `/api/notifications` | Delete all notifications |

### Laporan
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/laporan/stok` | Stock report |
| GET | `/api/laporan/masuk` | Incoming goods report |
| GET | `/api/laporan/keluar` | Outgoing goods report |
| GET | `/api/laporan/penyusutan` | Damaged/expired report |
| GET | `/api/laporan/comprehensive` | Comprehensive report |

### Activity Logs
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/activity-logs/me` | Get my activity logs |
| GET | `/api/activity-logs` | Get all logs (Super Admin) |

## 📦 Request & Response Format

### Login Request
```json
POST /api/auth/login
{
  "email": "admin@papaloma.id",
  "password": "password123"
}
```

### Success Response
```json
{
  "success": true,
  "message": "Login berhasil",
  "data": {
    "user": {
      "id": 1,
      "name": "Admin",
      "email": "admin@papaloma.id",
      "role": "admin"
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

### Error Response
```json
{
  "success": false,
  "message": "Email atau password salah"
}
```

### Paginated Response
```json
{
  "success": true,
  "message": "Success",
  "data": [...],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 100,
    "totalPages": 10
  }
}
```

## 🔒 Authentication

Semua endpoint (kecuali `/api/auth/login`) memerlukan JWT token di header:

```
Authorization: Bearer <your-jwt-token>
```

## 📁 Struktur Project

```
papaloma-backend/
├── database/           # SQLite database file
├── src/
│   ├── config/         # Configuration
│   ├── controllers/    # Request handlers
│   ├── database/       # Database connection & seed
│   ├── middleware/     # Auth, validation, error handling
│   ├── models/         # Data models
│   ├── routes/         # API routes
│   ├── utils/          # Helper utilities
│   └── index.js        # App entry point
├── .env                # Environment variables
├── .env.example        # Environment template
├── package.json
└── README.md
```

## 🔧 Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| PORT | Server port | 3000 |
| NODE_ENV | Environment | development |
| JWT_SECRET | JWT secret key | - |
| JWT_EXPIRES_IN | Token expiry | 7d |
| DB_PATH | SQLite database path | ./database/papaloma.db |
| CORS_ORIGIN | Allowed CORS origin | http://localhost:5173 |

## 📝 License

MIT License
