import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DB_PATH = path.join(__dirname, 'db.json');

// Cloudflare D1 HTTP API / Cloudflare Worker Binding Configuration
const CLOUDFLARE_ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID;
const CLOUDFLARE_D1_DATABASE_ID = process.env.CLOUDFLARE_D1_DATABASE_ID;
const CLOUDFLARE_API_TOKEN = process.env.CLOUDFLARE_API_TOKEN;

const hasCloudflareD1 = !!(CLOUDFLARE_ACCOUNT_ID && CLOUDFLARE_D1_DATABASE_ID && CLOUDFLARE_API_TOKEN);

/**
 * Executes a SQL query against Cloudflare D1 REST API
 */
export async function executeD1Query(sql, params = []) {
  if (!hasCloudflareD1) return null;
  try {
    const url = `https://api.cloudflare.com/client/v4/accounts/${CLOUDFLARE_ACCOUNT_ID}/d1/database/${CLOUDFLARE_D1_DATABASE_ID}/query`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${CLOUDFLARE_API_TOKEN}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ sql, params })
    });
    const data = await res.json();
    if (data.success && data.result && data.result[0]) {
      return data.result[0].results || [];
    }
    return null;
  } catch (err) {
    console.error('Cloudflare D1 Query Execution Error:', err);
    return null;
  }
}

// Initial DB template for local/fallback database storage
function getInitialDB() {
  const salt = bcrypt.genSaltSync(10);
  const adminPasswordHash = bcrypt.hashSync('Eveyka2026!', salt);

  return {
    admin: {
      username: 'admin',
      email: 'heyeveyka@gmail.com',
      passwordHash: adminPasswordHash,
      role: 'admin',
      isPremium: true
    },
    users: [
      {
        id: 'usr_admin',
        email: 'heyeveyka@gmail.com',
        passwordHash: adminPasswordHash,
        displayName: 'Eveyka Admin',
        photoURL: '',
        role: 'admin',
        isPremium: true,
        createdAt: new Date().toISOString(),
        lastLogin: new Date().toISOString()
      }
    ],
    media: [],
    chatMessages: {},
    aiKeys: [],
    privateImages: [],
    analytics: {
      totalPageViews: 0,
      sessions: []
    },
    vipPlans: [
      {
        id: 'plan_day',
        name: '1 Day VIP Pass',
        durationDays: 1,
        price: 49,
        originalPrice: 99,
        badgeText: 'STARTER',
        description: 'Instant 24-hour full access to VIP Calling, Unlimited Photos & Chats',
        features: [
          'Unlimited Audio & Video Calls',
          'Unlimited HD Photos & Private Vault',
          'Unlimited AI Chat & Fast Replies',
          'Access to all VIP Feed Posts',
          'VIP Golden Badge'
        ],
        isActive: true,
        displayOrder: 1,
        createdAt: new Date().toISOString()
      },
      {
        id: 'plan_week',
        name: '7 Days Super VIP',
        durationDays: 7,
        price: 199,
        originalPrice: 399,
        badgeText: 'HOT OFFER',
        description: 'Complete 1-Week Unrestricted VIP Access',
        features: [
          'Unlimited Audio & Video Calls',
          'Unlimited HD Photos & Private Vault',
          'Unlimited AI Chat & Fast Replies',
          'Access to all VIP Feed Posts',
          'Priority Call Connection',
          'VIP Golden Badge'
        ],
        isActive: true,
        displayOrder: 2,
        createdAt: new Date().toISOString()
      },
      {
        id: 'plan_month',
        name: '1 Month Ultra VIP',
        durationDays: 30,
        price: 499,
        originalPrice: 999,
        badgeText: 'MOST POPULAR 🔥',
        description: 'Full 30 Days Unlimited Experience with all perks',
        features: [
          'Unlimited Audio & Video Calls',
          'Unlimited HD Photos & Private Vault',
          'Unlimited AI Chat & Fast Replies',
          'Access to all VIP Feed Posts',
          'Priority Call Connection',
          'Exclusive New Photos First Access',
          'VIP Golden Crown Badge'
        ],
        isActive: true,
        displayOrder: 3,
        createdAt: new Date().toISOString()
      },
      {
        id: 'plan_year',
        name: '1 Year Royal VIP',
        durationDays: 365,
        price: 1499,
        originalPrice: 3999,
        badgeText: 'BEST VALUE 👑',
        description: 'Full Year Complete VIP Access with Maximum Savings',
        features: [
          'All Month VIP Features Included',
          '365 Days Unlimited Calls & Media',
          'Never run out of messages or pictures',
          'VIP Royal Crown Profile Badge',
          '24/7 Priority Support'
        ],
        isActive: true,
        displayOrder: 4,
        createdAt: new Date().toISOString()
      }
    ],
    coupons: [
      {
        id: 'coupon_welcome',
        code: 'WELCOME50',
        discountType: 'percentage',
        discountValue: 50,
        minOrderAmount: 0,
        maxDiscountAmount: 200,
        usageLimit: 500,
        usedCount: 0,
        validUntil: '2030-12-31T23:59:59.000Z',
        isActive: true,
        createdAt: new Date().toISOString()
      },
      {
        id: 'coupon_flat100',
        code: 'VIP100',
        discountType: 'flat',
        discountValue: 100,
        minOrderAmount: 200,
        maxDiscountAmount: 100,
        usageLimit: 200,
        usedCount: 0,
        validUntil: '2030-12-31T23:59:59.000Z',
        isActive: true,
        createdAt: new Date().toISOString()
      }
    ],
    paymentSettings: {
      gatewayName: 'razorpay',
      keyId: process.env.RAZORPAY_KEY_ID || 'rzp_test_eveykaDemoKey',
      keySecret: process.env.RAZORPAY_KEY_SECRET || 'eveykaSecretPlaceholder',
      webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',
      currency: 'INR',
      isLiveMode: false,
      updatedAt: new Date().toISOString()
    },
    transactions: [],
    userDailyUsage: {}
  };
}

export function readDB() {
  try {
    if (process.env.VERCEL) {
      if (!fs.existsSync(DB_PATH)) {
        return getInitialDB();
      }
      const data = fs.readFileSync(DB_PATH, 'utf8');
      return JSON.parse(data);
    }

    if (!fs.existsSync(DB_PATH)) {
      const initDB = getInitialDB();
      fs.writeFileSync(DB_PATH, JSON.stringify(initDB, null, 2));
      return initDB;
    }
    const data = fs.readFileSync(DB_PATH, 'utf8');
    const parsed = JSON.parse(data);
    
    // Ensure essential structure keys exist
    if (!parsed.users) parsed.users = [];
    if (!parsed.chatMessages) parsed.chatMessages = {};
    if (!parsed.aiKeys) parsed.aiKeys = [];
    if (!parsed.privateImages) parsed.privateImages = [];
    if (!parsed.media) parsed.media = [];
    if (!parsed.analytics) parsed.analytics = { totalPageViews: 0, sessions: [] };
    if (!parsed.vipPlans || parsed.vipPlans.length === 0) {
      parsed.vipPlans = getInitialDB().vipPlans;
    }
    if (!parsed.coupons) parsed.coupons = getInitialDB().coupons;
    if (!parsed.paymentSettings) parsed.paymentSettings = getInitialDB().paymentSettings;
    if (!parsed.transactions) parsed.transactions = [];
    if (!parsed.userDailyUsage) parsed.userDailyUsage = {};
    
    return parsed;
  } catch (err) {
    console.error('Error reading database file:', err);
    return getInitialDB();
  }
}

export function writeDB(data) {
  if (process.env.VERCEL) return;
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
  } catch (err) {
    console.error('Error writing to database file:', err);
  }
}
