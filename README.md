# User Management System

RESTful API สำหรับ User Management System  
**Stack:** Node.js + Express.js + MySQL + Sequelize

---

## 🚀 ขั้นตอนติดตั้งและรัน (Docker Compose)

### 1. Clone repository
```bash
git clone https://github.com/PhattaradanaiKru/backend_developer_test_Nodejs
cd user-management-system
```

### 2. ตั้งค่า Environment Variables
```bash
cp .env.example .env
# แก้ไขค่าใน .env ตามต้องการ (โดยเฉพาะ JWT_SECRET)
```

### 3. รัน ด้วยคำสั่งเดียว
```bash
docker compose up --build
```

ระบบจะ:
- สร้าง MySQL database
- รัน Migration อัตโนมัติ
- Seed ข้อมูลเริ่มต้น (Admin + User)
- เปิด API ที่ `http://localhost:3000`

---

## 🔑 Environment Variables

| ตัวแปร | ค่าเริ่มต้น | คำอธิบาย |
|--------|-----------|---------|
| `PORT` | `3000` | Port ของ App |
| `NODE_ENV` | `development` | Environment |
| `DB_HOST` | `db` | Database host |
| `DB_PORT` | `3306` | Database port |
| `DB_NAME` | `userdb` | ชื่อ Database |
| `DB_USER` | `appuser` | Database user |
| `DB_PASSWORD` | `changeme` | Database password |
| `DB_ROOT_PASSWORD` | `rootpassword` | MySQL root password |
| `JWT_SECRET` | — | **ต้องเปลี่ยน** สำหรับ Production |
| `JWT_EXPIRES_IN` | `15m` | อายุ Access Token |
| `JWT_REFRESH_EXPIRES_IN` | `7d` | อายุ Refresh Token |
| `RATE_LIMIT_WINDOW_MS` | `60000` | หน้าต่างเวลา Rate Limit (ms) |
| `RATE_LIMIT_MAX` | `5` | จำนวนครั้งสูงสุดต่อหน้าต่างเวลา |
| `ALLOWED_ORIGINS` | `http://localhost:3000` | CORS Origins (คั่นด้วย `,`) |

---

## 🗄️ Database Migration & Seed

### Migration (สร้างตาราง)
```bash
# รันภายใน container
docker compose exec app npx sequelize-cli db:migrate

# รันใน local (ต้องมี .env)
npx sequelize-cli db:migrate
```

### Seed Data
```bash
# รันภายใน container
docker compose exec app npx sequelize-cli db:seed:all

# รันใน local
npx sequelize-cli db:seed:all
```

### Undo Migration
```bash
npx sequelize-cli db:migrate:undo:all
npx sequelize-cli db:seed:undo:all
```

---

## 🧪 รัน Test Suite

### ต้องมี Database ทำงานก่อน
```bash
# รัน tests ทั้งหมดพร้อม coverage report
npm test

# หรือ watch mode
npm run test:watch
```

Coverage threshold: **60%** (ตาม requirement)

---

## 📚 API Documentation (Swagger)

เข้าถึงได้ที่: **http://localhost:3000/api-docs**

รองรับ Bearer Token authentication ใน Swagger UI

---

## 👤 Test Accounts (จาก Seed)

| Role | Email | Password |
|------|-------|----------|
| **Admin** | `admin@example.com` | `Admin1234` |
| **User** | `user@example.com` | `User1234` |

---

## 🛠️ Tech Stack

| ส่วน | เทคโนโลยี | เหตุผล |
|-----|-----------|--------|
| **Framework** | Node.js + Express.js | Lightweight, ecosystem ใหญ่, เหมาะกับ RESTful API |
| **Database** | MySQL 8.0 | ใช้งานทั่วไป, ACID compliant, รองรับ production workload |
| **ORM** | Sequelize | Migration, Model validation, รองรับ MySQL ดี |
| **Auth** | JWT (jsonwebtoken) | Stateless, scalable |
| **Password** | bcryptjs | Salt rounds ≥ 10, industry standard |
| **Validation** | express-validator | ครบถ้วน, declarative |
| **Docs** | swagger-jsdoc + swagger-ui | OpenAPI 3.0 standard |
| **Security** | helmet, express-rate-limit | HTTP headers + rate limiting |
| **Testing** | Jest + Supertest | Popular, ครอบคลุม unit + integration |

---

## 📁 โครงสร้าง Project

```
project/
├── src/
│   ├── config/        # database.js, swagger.js
│   ├── controllers/   # auth, user
│   ├── middlewares/   # auth, validate, errorHandler
│   ├── models/        # User model + Sequelize init
│   ├── routes/        # auth.routes, user.routes
│   ├── services/      # Business logic
│   ├── utils/         # response helpers, jwt helpers
│   └── app.js         # Express app entry point
├── migrations/        # Sequelize migration files
├── seeders/           # Seed data
├── tests/             # Jest test files
├── .env.example
├── .gitignore
├── docker-compose.yml
├── Dockerfile
└── README.md
```

---

## 🔐 API Endpoints Summary

### Auth
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/auth/register` | Public | สมัครสมาชิก |
| POST | `/api/auth/login` | Public | เข้าสู่ระบบ (Rate limited: 5/min) |
| POST | `/api/auth/logout` | Bearer | ออกจากระบบ + Blacklist token |
| GET | `/api/auth/me` | Bearer | ดูข้อมูลตัวเอง |
| POST | `/api/auth/refresh` | — | ต่ออายุ Access Token |

### Users
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/users` | Admin | ดูรายการผู้ใช้ทั้งหมด + Pagination |
| GET | `/api/users/:id` | Admin / ตัวเอง | ดูข้อมูลผู้ใช้ |
| PUT | `/api/users/:id` | Admin / ตัวเอง | อัปเดตข้อมูล |
| DELETE | `/api/users/:id` | Admin | ลบผู้ใช้ |
| PATCH | `/api/users/:id/status` | Admin | เปิด/ปิด Account |

---

## 🔍 Health Check

```bash
curl http://localhost:3000/health
```

## 🗄️ phpMyAdmin (Database GUI)

เข้าถึงได้ที่: **http://localhost:8080**
