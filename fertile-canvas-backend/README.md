# 🌿 Fertile Canvas — Backend API

**Node.js + Express + PostgreSQL** backend for the Fertile Canvas Agricultural Intelligence Platform, built for Sri Lankan farmers.

---

## 📁 Project Structure

```
fertile-canvas-backend/
├── src/
│   ├── index.js                  # Entry point
│   ├── app.js                    # Express app setup, middleware, routes
│   ├── config/
│   │   ├── database.js           # PostgreSQL pool + helpers
│   │   └── logger.js             # Winston logger
│   ├── controllers/
│   │   ├── auth.controller.js    # OTP auth, register, JWT
│   │   ├── land.controller.js    # Land & soil management
│   │   ├── crop.controller.js    # Crops, recommendations, cultivation
│   │   ├── market.controller.js  # Market prices, profit projector
│   │   ├── pest.controller.js    # Pest diagnosis, alerts
│   │   └── dashboard.controller.js
│   ├── middleware/
│   │   ├── auth.js               # JWT protect middleware
│   │   ├── validate.js           # express-validator runner
│   │   └── errorHandler.js       # Global error handler
│   ├── routes/
│   │   ├── auth.routes.js
│   │   ├── land.routes.js
│   │   ├── crop.routes.js
│   │   ├── market.routes.js
│   │   ├── pest.routes.js
│   │   └── dashboard.routes.js
│   └── utils/
│       ├── jwt.js                # Token generation/verification
│       ├── otp.js                # OTP generation, SMS via Twilio
│       └── response.js           # Standardized API responses
├── migrations/
│   ├── 001_initial_schema.sql    # All tables (from ER diagram)
│   ├── 002_seed_data.sql         # Crops, soils, AER, pests seed
│   └── run.js                    # Migration runner
├── logs/                         # Auto-created on first run
├── uploads/                      # File uploads directory
├── .env.example                  # Environment template
└── package.json
```

---

## ⚡ Quick Start

### 1. Prerequisites
- Node.js 18+
- PostgreSQL 14+
- (Optional) Twilio account for real SMS

### 2. Setup

```bash
# Clone and install
cd fertile-canvas-backend
npm install

# Configure environment
cp .env.example .env
# Edit .env with your database credentials

# Create database
psql -U postgres -c "CREATE DATABASE fertile_canvas;"

# Run migrations + seed data
npm run migrate

# Start server
npm run dev
```

### 3. Verify
```
GET http://localhost:3000/health
```

---

## 🔐 Authentication Flow

```
1. POST /api/auth/otp/request    → Send OTP to phone
2. POST /api/auth/otp/verify     → Verify OTP
   └── If user exists:   Returns { access_token, refresh_token, user }
   └── If new user:      Returns { requires_registration: true, phone }
3. POST /api/auth/register       → Register + OTP → Returns tokens
4. POST /api/auth/token/refresh  → Refresh access token
5. POST /api/auth/logout         → Revoke tokens
```

All protected routes require:
```
Authorization: Bearer <access_token>
```

---

## 📡 Complete API Reference

### 🔑 Auth  `/api/auth`

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/otp/request` | No | Request OTP for phone |
| POST | `/otp/verify` | No | Verify OTP, login |
| POST | `/register` | No | Register new account |
| POST | `/password/request-reset` | No | Request password reset OTP |
| POST | `/password/confirm-reset` | No | Confirm OTP + set new password |
| POST | `/token/refresh` | No | Refresh access token |
| POST | `/logout` | ✅ | Logout (revoke token) |
| GET | `/me` | ✅ | Get current user |
| PATCH | `/me` | ✅ | Update profile |

---

### 🌾 Lands  `/api/lands`

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/` | Get all my lands |
| POST | `/` | Add new land |
| GET | `/:id` | Get land detail (with active plans) |
| PATCH | `/:id` | Update land |
| DELETE | `/:id` | Delete land |
| PATCH | `/:id/soil` | Update soil pH / type |
| GET | `/soil-types` | List all soil types |
| GET | `/aer-regions` | List all AER regions |

**POST `/api/lands` body:**
```json
{
  "nickname": "Maheeli North Extension",
  "latitude": 8.3114,
  "longitude": 80.4037,
  "total_area_acres": 2.5,
  "district": "Anuradhapura",
  "gn_division": "Medawachchiya",
  "asc_division": "Anuradhapura",
  "aer_id": "<uuid>",
  "soil_type_id": "<uuid>",
  "ph": 6.2,
  "water_source": "irrigation_tank",
  "terrain_type": "flat_plain",
  "cultivation_type": "lowland"
}
```

---

### 🌱 Crops  `/api/crops`

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/` | List all crops (`?search=`) |
| GET | `/:id` | Crop detail + fertilizer plan + pests |
| GET | `/recommend/:land_id` | **AI recommendations for a land** |
| POST | `/cultivation` | Create cultivation plan + auto task schedule |
| GET | `/cultivation/:land_id` | Get cultivation plans for a land |
| GET | `/tasks/:plan_id` | Get task schedule |
| PATCH | `/tasks/:task_id/status` | Mark task done/skipped |
| POST | `/harvest/:plan_id` | Record harvest yield |

**Recommendation Response:**
```json
{
  "land": { "ph": 6.2, "aer_name": "DL1", "water_source": "irrigation_tank" },
  "recommendations": [
    {
      "name": "Paddy Rice (Maha)",
      "score": 85,
      "profitability_score": 484000,
      "avg_market_price": 220,
      "reasons": ["Soil pH is optimal", "Suitable for DL1 zone", "High profit potential"],
      "warnings": []
    }
  ]
}
```

---

### 📈 Market  `/api/market`

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/prices` | All prices (`?crop_id=&location=&days=30`) |
| GET | `/summary` | Latest price per crop with trend % |
| GET | `/history/:crop_id` | Price history + weekly averages |
| GET | `/profit-projection` | `?crop_id=&hectarage=&location=` |
| POST | `/prices` | Add market price entry |

**Profit Projection Response:**
```json
{
  "projection": {
    "estimated_yield_kg": 5500,
    "estimated_gross_lkr": 1210000,
    "estimated_cost_lkr": 110000,
    "estimated_profit_lkr": 1100000,
    "roi_pct": 1000
  }
}
```

---

### 🐛 Pests & Alerts  `/api/pests`

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/` | Pest catalog (`?search=&crop_id=`) |
| GET | `/:id` | Pest detail |
| POST | `/diagnose` | **AI symptom diagnosis** |
| GET | `/alerts/all` | My alerts (`?unread_only=true`) |
| PATCH | `/alerts/:id/read` | Mark alert read |
| POST | `/alerts/read-all` | Mark all alerts read |
| POST | `/alerts/weather` | Trigger weather alert (cron) |
| GET | `/hazards/guidelines` | Natural hazard guidelines |

**POST `/api/pests/diagnose` body:**
```json
{
  "symptoms": "yellowing leaves circular patches drying hopper burn",
  "crop_id": "<optional-uuid>"
}
```

---

### 📊 Dashboard  `/api/dashboard`

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/` | Full dashboard data |

**Response includes:** land summary, active cultivation plans with progress %, upcoming tasks (7 days), unread alerts, market snapshot, recent harvests, yearly revenue.

---

## 🗄️ Database Schema (15 Tables)

```
user                    → Farmers
otp                     → OTP codes for auth
refresh_token           → JWT refresh tokens
land                    → Farm plots
soil_type               → Soil classification catalog
agro_ecological_region  → Sri Lanka AER zones (WL1, DL1, etc.)
crop                    → Crop catalog (28 SL crops)
crop_aer_suitability    → Which crops suit which AER
crop_fertilizers_plan   → Fertilizer schedule per crop
fertilizers_catalog     → Fertilizer types
pest_disease_catalog    → Pests & diseases
natural_hazard_guideline → Drought/flood/heat guidelines
cultivation_plan        → Active farm plans
task_schedule           → Auto-generated task calendar
harvest_record          → Yield & revenue records
alert                   → Weather/pest/market alerts
market_price            → Price history by location & date
```

---

## 🌍 Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | Server port | `3000` |
| `DB_HOST` | PostgreSQL host | `localhost` |
| `DB_NAME` | Database name | `fertile_canvas` |
| `DB_USER` | DB username | `postgres` |
| `DB_PASSWORD` | DB password | *(required)* |
| `JWT_SECRET` | JWT signing secret | *(required)* |
| `JWT_EXPIRES_IN` | Access token TTL | `7d` |
| `TWILIO_ACCOUNT_SID` | Twilio SID | *(dev: logs to console)* |
| `TWILIO_AUTH_TOKEN` | Twilio token | |
| `TWILIO_PHONE_NUMBER` | Sender number | |
| `OTP_EXPIRES_IN_MINUTES` | OTP validity | `10` |
| `OPENWEATHER_API_KEY` | Weather API | |
| `FRONTEND_URL` | CORS origin | `*` |

---

## 🔧 Development Notes

- **OTP in dev mode:** If `TWILIO_ACCOUNT_SID` is not set, OTPs are printed to console — no Twilio account needed for local development.
- **Phone normalization:** All Sri Lankan numbers are normalized to E.164 format (`+94XXXXXXXXX`) automatically.
- **Recommendation engine:** Scores crops 0–100 based on soil pH match (30pts), AER zone (25pts), water source (20pts), market profitability (25pts).
- **Task schedule:** Auto-generated when creating a cultivation plan based on crop's growing duration.

---

## 📦 Dependencies

| Package | Purpose |
|---------|---------|
| `express` | Web framework |
| `pg` | PostgreSQL client |
| `jsonwebtoken` | JWT auth |
| `bcryptjs` | Password hashing |
| `express-validator` | Input validation |
| `express-rate-limit` | Rate limiting |
| `helmet` | Security headers |
| `cors` | Cross-origin config |
| `twilio` | OTP SMS delivery |
| `winston` | Structured logging |
| `morgan` | HTTP request logging |
| `uuid` | UUID generation |
| `dotenv` | Environment config |
| `multer` | File uploads |
