-- ==========================================================
-- Cloudflare D1 SQL Database Schema for Eveyka Platform
-- ==========================================================

-- 1. Users Table
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    display_name TEXT DEFAULT '',
    photo_url TEXT DEFAULT '',
    role TEXT DEFAULT 'user', -- 'user' or 'admin'
    is_premium INTEGER DEFAULT 0, -- 0 = false, 1 = true
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_login DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 2. Feed Media Table (Public videos and images)
CREATE TABLE IF NOT EXISTS media (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL, -- 'image' or 'video'
    url TEXT NOT NULL,
    urls_json TEXT, -- Multi-slide gallery JSON string
    storage_location TEXT DEFAULT 'r2',
    r2_key TEXT,
    title TEXT DEFAULT 'Untitled',
    description TEXT DEFAULT '',
    tags TEXT DEFAULT '',
    likes INTEGER DEFAULT 0,
    views INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 3. Post Comments Table
CREATE TABLE IF NOT EXISTS comments (
    id TEXT PRIMARY KEY,
    media_id TEXT NOT NULL,
    user_email TEXT,
    username TEXT DEFAULT 'anonymous',
    user_avatar TEXT DEFAULT '',
    text TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (media_id) REFERENCES media(id) ON DELETE CASCADE
);

-- 4. AI Companion & Support Chat Messages Table
CREATE TABLE IF NOT EXISTS chat_messages (
    id TEXT PRIMARY KEY,
    user_email TEXT NOT NULL,
    sender TEXT NOT NULL, -- 'user', 'assistant', or 'admin'
    message TEXT NOT NULL,
    image_url TEXT,
    is_read INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 5. AI API Keys & Models Configuration Table
CREATE TABLE IF NOT EXISTS ai_keys (
    id TEXT PRIMARY KEY,
    provider TEXT NOT NULL, -- 'openrouter'
    label TEXT,
    key_string TEXT NOT NULL,
    default_model TEXT,
    models_json TEXT,
    is_active INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 6. Private Vault / Chat Exclusive Images Table
CREATE TABLE IF NOT EXISTS private_vault_images (
    id TEXT PRIMARY KEY,
    title TEXT,
    url TEXT NOT NULL,
    r2_key TEXT,
    category TEXT DEFAULT 'general',
    is_blurred INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 7. Analytics & Visitor Telemetry Sessions Table
CREATE TABLE IF NOT EXISTS analytics_sessions (
    id TEXT PRIMARY KEY,
    session_id TEXT UNIQUE NOT NULL,
    device_type TEXT,
    user_agent TEXT,
    page_views INTEGER DEFAULT 1,
    duration_seconds INTEGER DEFAULT 0,
    started_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 8. OTP Verifications Table (Forgot Password & Security)
CREATE TABLE IF NOT EXISTS otp_verifications (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL,
    otp_code TEXT NOT NULL,
    expires_at DATETIME NOT NULL,
    is_verified INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 9. VIP Membership Plans Table
CREATE TABLE IF NOT EXISTS vip_plans (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    duration_days INTEGER NOT NULL,
    price REAL NOT NULL,
    original_price REAL,
    description TEXT,
    badge_text TEXT,
    features_json TEXT,
    is_active INTEGER DEFAULT 1,
    display_order INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 10. Coupons & Promotional Discounts Table
CREATE TABLE IF NOT EXISTS coupons (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    discount_type TEXT NOT NULL, -- 'percentage' or 'flat'
    discount_value REAL NOT NULL,
    min_order_amount REAL DEFAULT 0,
    max_discount_amount REAL,
    usage_limit INTEGER DEFAULT 100,
    used_count INTEGER DEFAULT 0,
    valid_from DATETIME,
    valid_until DATETIME,
    is_active INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 11. Payment Gateway Configuration Table
CREATE TABLE IF NOT EXISTS payment_settings (
    id TEXT PRIMARY KEY DEFAULT 'default',
    gateway_name TEXT DEFAULT 'razorpay',
    key_id TEXT NOT NULL,
    key_secret TEXT NOT NULL,
    webhook_secret TEXT,
    currency TEXT DEFAULT 'INR',
    is_live_mode INTEGER DEFAULT 0,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 12. VIP Transactions / Subscriptions Table
CREATE TABLE IF NOT EXISTS transactions (
    id TEXT PRIMARY KEY,
    user_email TEXT NOT NULL,
    plan_id TEXT NOT NULL,
    coupon_code TEXT,
    amount REAL NOT NULL,
    discount_amount REAL DEFAULT 0,
    currency TEXT DEFAULT 'INR',
    razorpay_order_id TEXT NOT NULL,
    razorpay_payment_id TEXT,
    razorpay_signature TEXT,
    status TEXT DEFAULT 'pending',
    started_at DATETIME,
    expires_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 13. User Daily Chat & Media Usage Quotas Table
CREATE TABLE IF NOT EXISTS user_daily_usage (
    id TEXT PRIMARY KEY,
    user_email TEXT NOT NULL,
    date_str TEXT NOT NULL,
    replies_count INTEGER DEFAULT 0,
    images_sent_count INTEGER DEFAULT 0,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_email, date_str)
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_chat_user ON chat_messages(user_email, created_at);
CREATE INDEX IF NOT EXISTS idx_media_created ON media(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_comments_media ON comments(media_id, created_at);
CREATE INDEX IF NOT EXISTS idx_otp_email ON otp_verifications(email, expires_at);
CREATE INDEX IF NOT EXISTS idx_trans_user ON transactions(user_email, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_daily_usage ON user_daily_usage(user_email, date_str);

