-- ============================================================
-- FERTILE CANVAS - COMPLETE DATABASE MIGRATION
-- Based on ER Diagram from Null Byte Team
-- PostgreSQL
-- ============================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- DROP TABLES (for fresh migration, in reverse dependency order)
-- ============================================================
DROP TABLE IF EXISTS task_schedule CASCADE;
DROP TABLE IF EXISTS harvest_record CASCADE;
DROP TABLE IF EXISTS alert CASCADE;
DROP TABLE IF EXISTS market_price CASCADE;
DROP TABLE IF EXISTS cultivation_plan CASCADE;
DROP TABLE IF EXISTS crop_fertilizers_plan CASCADE;
DROP TABLE IF EXISTS crop_aer_suitability CASCADE;
DROP TABLE IF EXISTS pest_disease_catalog CASCADE;
DROP TABLE IF EXISTS natural_hazard_guideline CASCADE;
DROP TABLE IF EXISTS fertilizers_catalog CASCADE;
DROP TABLE IF EXISTS crop CASCADE;
DROP TABLE IF EXISTS agro_ecological_region CASCADE;
DROP TABLE IF EXISTS soil_type CASCADE;
DROP TABLE IF EXISTS land CASCADE;
DROP TABLE IF EXISTS otp CASCADE;
DROP TABLE IF EXISTS "user" CASCADE;

-- ============================================================
-- USERS TABLE
-- ============================================================
CREATE TABLE "user" (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    phone           VARCHAR(20) UNIQUE NOT NULL,
    name            VARCHAR(150),
    national_id     VARCHAR(20),
    password_hash   VARCHAR(255),
    preferred_lang  VARCHAR(10) DEFAULT 'en' CHECK (preferred_lang IN ('en', 'si', 'ta')),
    created_at      TIMESTAMP DEFAULT NOW(),
    updated_at      TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_user_phone ON "user"(phone);

-- ============================================================
-- OTP TABLE
-- ============================================================
CREATE TABLE otp (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id     UUID REFERENCES "user"(id) ON DELETE CASCADE,
    phone       VARCHAR(20) NOT NULL,
    otp_code    VARCHAR(6) NOT NULL,
    expires_at  TIMESTAMP NOT NULL,
    is_used     BOOLEAN DEFAULT FALSE,
    created_at  TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_otp_phone ON otp(phone);
CREATE INDEX idx_otp_user_id ON otp(user_id);

-- ============================================================
-- SOIL TYPE TABLE
-- ============================================================
CREATE TABLE soil_type (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name                VARCHAR(100) NOT NULL,
    default_ph_min      DECIMAL(4,2),
    default_ph_max      DECIMAL(4,2),
    drainage_capacity   VARCHAR(20) CHECK (drainage_capacity IN ('poor', 'moderate', 'good', 'excessive')),
    nutrient_level      VARCHAR(20) CHECK (nutrient_level IN ('low', 'moderate', 'high'))
);

-- ============================================================
-- AGRO ECOLOGICAL REGION TABLE
-- ============================================================
CREATE TABLE agro_ecological_region (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name        VARCHAR(100) NOT NULL,
    description TEXT
);

-- ============================================================
-- LAND TABLE
-- ============================================================
CREATE TABLE land (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id         UUID NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
    nickname        VARCHAR(100) NOT NULL,
    latitude        DECIMAL(10,7),
    longitude       DECIMAL(10,7),
    total_area_acres DECIMAL(10,2),
    district        VARCHAR(100),
    gn_division     VARCHAR(100),
    asc_division    VARCHAR(100),
    aer_id          UUID REFERENCES agro_ecological_region(id),
    soil_type_id    UUID REFERENCES soil_type(id),
    ph              DECIMAL(4,2),
    water_source    VARCHAR(30) CHECK (water_source IN ('rain_fed', 'irrigation_tank', 'river', 'well', 'canal')),
    terrain_type    VARCHAR(30) CHECK (terrain_type IN ('flat_plain', 'undulating', 'sloping', 'highland')),
    cultivation_type VARCHAR(20) CHECK (cultivation_type IN ('lowland', 'highland')),
    created_at      TIMESTAMP DEFAULT NOW(),
    updated_at      TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_land_user_id ON land(user_id);
CREATE INDEX idx_land_location ON land(latitude, longitude);

-- ============================================================
-- FERTILIZERS CATALOG
-- ============================================================
CREATE TABLE fertilizers_catalog (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name                VARCHAR(100) NOT NULL,
    type                VARCHAR(30) CHECK (type IN ('organic', 'inorganic', 'bio')),
    nitrogen_content    DECIMAL(5,2),
    phosphorus_content  DECIMAL(5,2),
    potassium_content   DECIMAL(5,2)
);

-- ============================================================
-- CROP TABLE
-- ============================================================
CREATE TABLE crop (
    id                      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name                    VARCHAR(100) NOT NULL,
    scientific_name         VARCHAR(150),
    ideal_ph_min            DECIMAL(4,2),
    ideal_ph_max            DECIMAL(4,2),
    ideal_temp_min          DECIMAL(5,2),
    ideal_temp_max          DECIMAL(5,2),
    water_req_mm_per_week   DECIMAL(7,2),
    growing_duration_days   INTEGER,
    expected_yield_per_acre_kg DECIMAL(10,2),
    image_url               VARCHAR(500)
);

CREATE INDEX idx_crop_name ON crop(name);

-- ============================================================
-- CROP AER SUITABILITY
-- ============================================================
CREATE TABLE crop_aer_suitability (
    id      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    crop_id UUID NOT NULL REFERENCES crop(id) ON DELETE CASCADE,
    aer_id  UUID NOT NULL REFERENCES agro_ecological_region(id) ON DELETE CASCADE,
    UNIQUE(crop_id, aer_id)
);

-- ============================================================
-- CROP FERTILIZERS PLAN
-- ============================================================
CREATE TABLE crop_fertilizers_plan (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    crop_id             UUID NOT NULL REFERENCES crop(id) ON DELETE CASCADE,
    fertilizer_id       UUID NOT NULL REFERENCES fertilizers_catalog(id) ON DELETE CASCADE,
    application_stage   VARCHAR(50),
    amount_per_acre_kg  DECIMAL(10,2)
);

-- ============================================================
-- PEST & DISEASE CATALOG
-- ============================================================
CREATE TABLE pest_disease_catalog (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    crop_id             UUID REFERENCES crop(id) ON DELETE SET NULL,
    hazzard_name        VARCHAR(150) NOT NULL,
    symptoms            TEXT,
    recommended_cure    TEXT,
    image_url           VARCHAR(500)
);

CREATE INDEX idx_pest_crop_id ON pest_disease_catalog(crop_id);

-- ============================================================
-- NATURAL HAZARD GUIDELINE
-- ============================================================
CREATE TABLE natural_hazard_guideline (
    id                      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    hazard_type             VARCHAR(50) CHECK (hazard_type IN ('drought', 'flood', 'heavy_rain', 'heat_wave', 'cold_wave', 'strong_wind')),
    description             TEXT,
    prevention_measures     TEXT,
    recovery_action         TEXT
);

-- ============================================================
-- CULTIVATION PLAN
-- ============================================================
CREATE TABLE cultivation_plan (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    land_id         UUID NOT NULL REFERENCES land(id) ON DELETE CASCADE,
    crop_id         UUID NOT NULL REFERENCES crop(id),
    planted_date    DATE,
    status          VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'completed', 'abandoned')),
    created_at      TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_cultivation_land_id ON cultivation_plan(land_id);
CREATE INDEX idx_cultivation_crop_id ON cultivation_plan(crop_id);

-- ============================================================
-- TASK SCHEDULE
-- ============================================================
CREATE TABLE task_schedule (
    id                          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    cultivation_id              UUID NOT NULL REFERENCES cultivation_plan(id) ON DELETE CASCADE,
    pest_disease_catalog_id     UUID REFERENCES pest_disease_catalog(id) ON DELETE SET NULL,
    fertilizer_catalog_id       UUID REFERENCES fertilizers_catalog(id) ON DELETE SET NULL,
    natural_hazard_guideline_id UUID REFERENCES natural_hazard_guideline(id) ON DELETE SET NULL,
    task_type                   VARCHAR(30) CHECK (task_type IN ('irrigation', 'fertilize', 'pesticide', 'harvest', 'soil_prep', 'sowing', 'monitoring')),
    scheduled_date              DATE NOT NULL,
    status                      VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'done', 'skipped')),
    notes                       TEXT,
    created_at                  TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_task_cultivation_id ON task_schedule(cultivation_id);
CREATE INDEX idx_task_scheduled_date ON task_schedule(scheduled_date);

-- ============================================================
-- HARVEST RECORD
-- ============================================================
CREATE TABLE harvest_record (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    cultivation_id      UUID NOT NULL REFERENCES cultivation_plan(id) ON DELETE CASCADE,
    harvest_date        DATE NOT NULL,
    yield_kg            DECIMAL(10,2),
    sold_price_per_kg   DECIMAL(10,2),
    notes               TEXT,
    created_at          TIMESTAMP DEFAULT NOW()
);

-- ============================================================
-- ALERT TABLE
-- ============================================================
CREATE TABLE alert (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    cultivation_id  UUID REFERENCES cultivation_plan(id) ON DELETE CASCADE,
    land_id         UUID REFERENCES land(id) ON DELETE CASCADE,
    alert_type      VARCHAR(30) CHECK (alert_type IN ('weather', 'pest', 'market', 'task', 'system')),
    message         TEXT NOT NULL,
    severity        VARCHAR(10) DEFAULT 'info' CHECK (severity IN ('info', 'warning', 'critical')),
    created_at      TIMESTAMP DEFAULT NOW(),
    is_read         BOOLEAN DEFAULT FALSE
);

CREATE INDEX idx_alert_land_id ON alert(land_id);
CREATE INDEX idx_alert_cultivation_id ON alert(cultivation_id);

-- ============================================================
-- MARKET PRICE TABLE
-- ============================================================
CREATE TABLE market_price (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    crop_id         UUID NOT NULL REFERENCES crop(id) ON DELETE CASCADE,
    market_location VARCHAR(100) NOT NULL,
    recorded_date   DATE NOT NULL,
    price_per_kg    DECIMAL(10,2) NOT NULL
);

CREATE INDEX idx_market_crop_id ON market_price(crop_id);
CREATE INDEX idx_market_date ON market_price(recorded_date);
CREATE INDEX idx_market_location ON market_price(market_location);

-- ============================================================
-- REFRESH TOKENS (for JWT refresh)
-- ============================================================
CREATE TABLE IF NOT EXISTS refresh_token (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id     UUID NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
    token       TEXT NOT NULL UNIQUE,
    expires_at  TIMESTAMP NOT NULL,
    created_at  TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_refresh_token_user_id ON refresh_token(user_id);
CREATE INDEX idx_refresh_token_token ON refresh_token(token);
