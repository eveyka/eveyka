import express from 'express';
import cors from 'cors';
import multer from 'multer';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { S3Client, PutObjectCommand, DeleteObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import Razorpay from 'razorpay';
import crypto from 'crypto';
import authMiddleware, { adminMiddleware, optionalAuthMiddleware } from './middleware/auth.js';
import { readDB, writeDB } from './db.js';
import { getUserMemory, saveUserMemory, extractAndStoreFacts, buildRealGirlPrompt, generateRealGirlFallback } from './memoryEngine.js';

// Load environment variables
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'eveyka-super-secret-key-2026';

// Redirect uploads path to /tmp on Vercel's read-only serverless environment
const UPLOADS_DIR = process.env.VERCEL ? '/tmp' : path.join(__dirname, 'uploads');

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(UPLOADS_DIR));

// Ensure uploads directory exists locally
if (!process.env.VERCEL) {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

// Cloudflare R2 / S3 Storage Client Initialization
const R2_ACCESS_KEY_ID = process.env.R2_ACCESS_KEY_ID;
const R2_SECRET_ACCESS_KEY = process.env.R2_SECRET_ACCESS_KEY;
const R2_ENDPOINT = process.env.R2_ENDPOINT;
const R2_BUCKET_NAME = process.env.R2_BUCKET_NAME;
const R2_PUBLIC_URL = process.env.R2_PUBLIC_URL;

const hasR2Credentials = !!(R2_ACCESS_KEY_ID && R2_SECRET_ACCESS_KEY && R2_ENDPOINT && R2_BUCKET_NAME);

let s3Client = null;

if (hasR2Credentials) {
  try {
    s3Client = new S3Client({
      endpoint: R2_ENDPOINT,
      credentials: {
        accessKeyId: R2_ACCESS_KEY_ID,
        secretAccessKey: R2_SECRET_ACCESS_KEY,
      },
      region: 'auto',
    });
    console.log('Cloudflare R2 storage client successfully initialized.');
  } catch (err) {
    console.error('Failed to initialize Cloudflare R2 client:', err);
  }
} else {
  console.warn('Cloudflare R2 credentials are not set in .env. Falling back to local hosting.');
}

const getR2Url = (key) => {
  if (!R2_PUBLIC_URL || R2_PUBLIC_URL.includes('/api/media/stream')) {
    return `/api/media/stream?key=${encodeURIComponent(key)}`;
  }
  const publicBase = R2_PUBLIC_URL.endsWith('/') ? R2_PUBLIC_URL : `${R2_PUBLIC_URL}/`;
  return `${publicBase}${key}`;
};

// Ensure database is initialized
readDB();

// --- Multer Configuration for uploads ---
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const fileFilter = (req, file, cb) => {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'video/mp4', 'video/quicktime', 'video/webm'];
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only standard images and videos are supported.'), false);
  }
};

const upload = multer({ 
  storage, 
  fileFilter,
  limits: { fileSize: 100 * 1024 * 1024 } // 100MB limit
});

// VIP & Subscription Helper Functions
export function checkIsUserVip(user) {
  if (!user) return false;
  if (user.role === 'admin' || user.email === 'heyeveyka@gmail.com') return true;
  if (user.isPremium === true || user.isVip === true) {
    if (user.vipExpiresAt) {
      const expiryTime = new Date(user.vipExpiresAt).getTime();
      return expiryTime > Date.now();
    }
    return true;
  }
  return false;
}

export function getTodayDateString() {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
  } catch {
    return new Date().toISOString().split('T')[0];
  }
}

export function getUserDailyUsageRecord(db, userEmail) {
  const cleanEmail = (userEmail || '').toLowerCase().trim();
  const dateStr = getTodayDateString();
  if (!db.userDailyUsage) db.userDailyUsage = {};
  if (!db.userDailyUsage[cleanEmail]) db.userDailyUsage[cleanEmail] = {};
  if (!db.userDailyUsage[cleanEmail][dateStr]) {
    db.userDailyUsage[cleanEmail][dateStr] = {
      repliesCount: 0,
      imagesSentCount: 0,
      updatedAt: new Date().toISOString()
    };
  }
  return {
    record: db.userDailyUsage[cleanEmail][dateStr],
    dateStr,
    cleanEmail
  };
}

// Helper to create JWT payload
function generateToken(user) {
  const isVip = checkIsUserVip(user);
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      username: user.email,
      role: user.role || 'user',
      isAdmin: user.role === 'admin' || user.email === 'heyeveyka@gmail.com',
      isPremium: isVip,
      isVip: isVip,
      vipExpiresAt: user.vipExpiresAt || null,
      vipPlanId: user.vipPlanId || null
    },
    JWT_SECRET,
    { expiresIn: '30d' }
  );
}

// =========================================================================
// 1. AUTHENTICATION & USER MANAGEMENT ROUTES (CLOUDFLARE D1 / NATIVE JWT)
// =========================================================================

// 1.1 User / Admin Registration
app.post('/api/auth/register', (req, res) => {
  const { email, password, displayName } = req.body;
  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required' });
  }

  const cleanEmail = email.trim().toLowerCase();
  const db = readDB();

  // Check if email is already taken
  const existingUser = (db.users || []).find(u => u.email.toLowerCase() === cleanEmail);
  if (existingUser) {
    return res.status(400).json({ message: 'An account with this email already exists' });
  }

  const salt = bcrypt.genSaltSync(10);
  const passwordHash = bcrypt.hashSync(password, salt);
  const isAdminUser = cleanEmail === 'heyeveyka@gmail.com';

  const newUser = {
    id: 'usr_' + Date.now() + '_' + Math.round(Math.random() * 1000),
    email: cleanEmail,
    passwordHash: passwordHash,
    displayName: displayName || cleanEmail.split('@')[0],
    photoURL: '',
    role: isAdminUser ? 'admin' : 'user',
    isPremium: isAdminUser,
    createdAt: new Date().toISOString(),
    lastLogin: new Date().toISOString()
  };

  db.users.push(newUser);
  writeDB(db);

  const token = generateToken(newUser);
  res.status(201).json({
    token,
    user: {
      id: newUser.id,
      email: newUser.email,
      displayName: newUser.displayName,
      photoURL: newUser.photoURL,
      role: newUser.role,
      isPremium: newUser.isPremium
    }
  });
});

// 1.2 User / Admin Login
app.post('/api/auth/login', (req, res) => {
  const { username, email, password } = req.body;
  const loginIdentifier = (email || username || '').trim().toLowerCase();

  if (!loginIdentifier || !password) {
    return res.status(400).json({ message: 'Email and password are required' });
  }

  const db = readDB();

  // 1. Check legacy admin user
  if (db.admin && (loginIdentifier === db.admin.username.toLowerCase() || loginIdentifier === (db.admin.email || '').toLowerCase())) {
    const isMatch = bcrypt.compareSync(password, db.admin.passwordHash);
    if (isMatch) {
      const adminUser = {
        id: 'usr_admin',
        email: 'heyeveyka@gmail.com',
        displayName: 'Eveyka Admin',
        photoURL: '',
        role: 'admin',
        isPremium: true
      };
      const token = generateToken(adminUser);
      return res.json({ token, user: adminUser, username: adminUser.email });
    }
  }

  // 2. Check users array
  const user = (db.users || []).find(u => u.email.toLowerCase() === loginIdentifier || (u.username && u.username.toLowerCase() === loginIdentifier));
  if (user) {
    const isMatch = bcrypt.compareSync(password, user.passwordHash);
    if (isMatch) {
      user.lastLogin = new Date().toISOString();
      const isAdminAccount = user.email.toLowerCase() === 'heyeveyka@gmail.com';
      if (isAdminAccount) {
        user.role = 'admin';
        user.isPremium = true;
      }
      writeDB(db);

      const isVip = isAdminAccount || checkIsUserVip(user);
      const token = generateToken({
        ...user,
        role: isAdminAccount ? 'admin' : (user.role || 'user'),
        isPremium: isVip
      });

      return res.json({
        token,
        username: user.email,
        user: {
          id: user.id,
          email: user.email,
          displayName: user.displayName || user.email.split('@')[0],
          photoURL: user.photoURL || '',
          role: isAdminAccount ? 'admin' : 'user',
          isPremium: isVip,
          isVip: isVip
        }
      });
    }
  }

  res.status(400).json({ message: 'Invalid email or password' });
});

// In-memory OTP storage for local server mode
const localOtps = new Map();

// 1.2.1 Send Password Reset OTP
app.post('/api/auth/forgot-password/send-otp', (req, res) => {
  const email = (req.body.email || '').trim().toLowerCase();
  if (!email || !email.includes('@')) {
    return res.status(400).json({ message: 'Valid email address is required' });
  }

  const db = readDB();
  const user = (db.users || []).find(u => u.email.toLowerCase() === email);
  const isAdmin = email === 'heyeveyka@gmail.com';

  if (!user && !isAdmin) {
    return res.status(404).json({ message: 'No account found with this email address' });
  }

  const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
  localOtps.set(email, {
    otp: otpCode,
    expiresAt: Date.now() + 10 * 60 * 1000,
    verified: false
  });

  console.log(`[AUTH] Password reset OTP for ${email}: ${otpCode}`);

  res.json({
    success: true,
    message: `Verification code sent to ${email}`,
    expiresIn: '10 minutes'
  });
});

// 1.2.2 Verify OTP
app.post('/api/auth/forgot-password/verify-otp', (req, res) => {
  const email = (req.body.email || '').trim().toLowerCase();
  const otp = (req.body.otp || req.body.otpCode || '').trim();

  if (!email || !otp) {
    return res.status(400).json({ message: 'Email and 6-digit verification code are required' });
  }

  const record = localOtps.get(email);
  if (!record || record.otp !== otp || Date.now() > record.expiresAt) {
    return res.status(400).json({ message: 'Invalid or expired verification code' });
  }

  record.verified = true;
  res.json({ success: true, verified: true, message: 'Code verified successfully' });
});

// 1.2.3 Reset Password
app.post('/api/auth/forgot-password/reset', (req, res) => {
  const email = (req.body.email || '').trim().toLowerCase();
  const otp = (req.body.otp || req.body.otpCode || '').trim();
  const newPassword = req.body.newPassword || req.body.password;

  if (!email || !otp || !newPassword) {
    return res.status(400).json({ message: 'Missing required fields' });
  }

  if (typeof newPassword !== 'string' || newPassword.length < 6) {
    return res.status(400).json({ message: 'Password must be at least 6 characters long' });
  }

  const record = localOtps.get(email);
  if (!record || record.otp !== otp || !record.verified || Date.now() > record.expiresAt) {
    return res.status(400).json({ message: 'Verification expired or invalid. Please request a new code.' });
  }

  const db = readDB();
  const user = (db.users || []).find(u => u.email.toLowerCase() === email);
  const passwordHash = bcrypt.hashSync(newPassword, 10);

  if (user) {
    user.passwordHash = passwordHash;
    writeDB(db);
  } else if (email === 'heyeveyka@gmail.com') {
    if (!db.users) db.users = [];
    db.users.push({
      id: 'usr_admin',
      email: 'heyeveyka@gmail.com',
      passwordHash,
      displayName: 'Eveyka Admin',
      photoURL: '',
      role: 'admin',
      isPremium: true,
      createdAt: new Date().toISOString()
    });
    writeDB(db);
  }

  localOtps.delete(email);

  res.json({ success: true, message: 'Password has been reset successfully! Please sign in.' });
});

// 1.3 Get Current User Profile (Token Verify)
app.get('/api/auth/me', authMiddleware, (req, res) => {
  const userEmail = (req.user.email || req.user.username || '').toLowerCase();
  const db = readDB();

  if (userEmail === 'heyeveyka@gmail.com' || req.user.role === 'admin') {
    return res.json({
      id: 'usr_admin',
      email: 'heyeveyka@gmail.com',
      displayName: 'Eveyka Admin',
      photoURL: '',
      role: 'admin',
      isPremium: true,
      isVip: true,
      vipExpiresAt: null,
      vipPlanId: 'admin_unlimited'
    });
  }

  const user = (db.users || []).find(u => u.email.toLowerCase() === userEmail);
  if (!user) {
    const isVip = checkIsUserVip(req.user);
    return res.json({
      id: req.user.id || 'usr_unknown',
      email: userEmail,
      displayName: userEmail.split('@')[0],
      photoURL: '',
      role: 'user',
      isPremium: isVip,
      isVip: isVip,
      vipExpiresAt: null,
      vipPlanId: null
    });
  }

  const isVip = checkIsUserVip(user);
  res.json({
    id: user.id,
    email: user.email,
    displayName: user.displayName || user.email.split('@')[0],
    photoURL: user.photoURL || '',
    role: user.role || 'user',
    isPremium: isVip,
    isVip: isVip,
    vipExpiresAt: user.vipExpiresAt || null,
    vipPlanId: user.vipPlanId || null
  });
});

// 1.4 Update User Profile (Display Name & Photo)
app.put('/api/auth/profile', authMiddleware, (req, res) => {
  const userEmail = (req.user.email || req.user.username || '').toLowerCase();
  const { displayName, photoURL } = req.body;
  const db = readDB();

  const userIndex = (db.users || []).findIndex(u => u.email.toLowerCase() === userEmail);
  if (userIndex !== -1) {
    if (displayName !== undefined) db.users[userIndex].displayName = displayName;
    if (photoURL !== undefined) db.users[userIndex].photoURL = photoURL;
    writeDB(db);

    const isVip = checkIsUserVip(db.users[userIndex]);
    return res.json({
      id: db.users[userIndex].id,
      email: db.users[userIndex].email,
      displayName: db.users[userIndex].displayName,
      photoURL: db.users[userIndex].photoURL,
      role: db.users[userIndex].role,
      isPremium: isVip,
      isVip: isVip,
      vipExpiresAt: db.users[userIndex].vipExpiresAt || null,
      vipPlanId: db.users[userIndex].vipPlanId || null
    });
  }

  res.json({ success: true, displayName, photoURL });
});

// 1.4b Public Admin Profile
app.get(['/api/public/admin-profile', '/api/admin/public-profile'], (req, res) => {
  const db = readDB();
  const admin = (db.users || []).find(u => u.role === 'admin' || u.email === 'heyeveyka@gmail.com' || u.isAdmin);
  res.json({
    displayName: admin?.displayName || 'Eveyka',
    photoURL: admin?.photoURL || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=150&auto=format&fit=crop&q=80'
  });
});

// 1.5 List Users Telemetry (Admin Only)
app.get('/api/users', adminMiddleware, (req, res) => {
  const db = readDB();
  const usersList = (db.users || []).map(u => ({
    id: u.id,
    email: u.email,
    displayName: u.displayName || u.email.split('@')[0],
    photoURL: u.photoURL || '',
    role: u.role || 'user',
    isPremium: checkIsUserVip(u),
    isVip: checkIsUserVip(u),
    vipExpiresAt: u.vipExpiresAt || null,
    vipPlanId: u.vipPlanId || null,
    createdAt: u.createdAt || new Date().toISOString(),
    lastLogin: u.lastLogin || u.createdAt || new Date().toISOString()
  }));

  res.json(usersList);
});

// =========================================================================
// 2. PUBLIC MEDIA & FEED ENDPOINTS
// =========================================================================

// 2.1 Public Media Listing
app.get('/api/media', (req, res) => {
  const db = readDB();
  res.json(db.media || []);
});

// 2.2 Secure media proxy/streaming endpoint
app.get('/api/media/stream', async (req, res) => {
  const key = req.query.key;
  if (!key) {
    return res.status(400).send('Missing media key');
  }

  if (key.includes('..') || (!key.startsWith('uploads/') && !key.startsWith('avatars/') && !key.startsWith('vault/'))) {
    return res.status(403).send('Access denied');
  }

  if (!s3Client) {
    return res.status(500).send('Storage client not initialized');
  }

  try {
    const command = new GetObjectCommand({
      Bucket: R2_BUCKET_NAME,
      Key: key
    });

    const s3Response = await s3Client.send(command);
    res.setHeader('Content-Type', s3Response.ContentType || 'application/octet-stream');
    if (s3Response.ContentLength) {
      res.setHeader('Content-Length', s3Response.ContentLength);
    }
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    s3Response.Body.pipe(res);
  } catch (err) {
    console.error('Failed to stream media from R2:', err);
    res.status(404).send('Media not found');
  }
});

// 2.3 Like Media
app.post('/api/media/:id/like', (req, res) => {
  const db = readDB();
  const index = (db.media || []).findIndex(m => m.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ message: 'Media not found' });
  }
  db.media[index].likes = (db.media[index].likes || 0) + 1;
  writeDB(db);
  res.json({ likes: db.media[index].likes });
});

// 2.4 Get Comments
app.get('/api/media/:id/comments', (req, res) => {
  const db = readDB();
  const mediaItem = (db.media || []).find(m => m.id === req.params.id);
  res.json(mediaItem ? (mediaItem.comments || []) : []);
});

// 2.5 Add Comment
app.post('/api/media/:id/comments', (req, res) => {
  const { text, username, userAvatar } = req.body;
  if (!text) {
    return res.status(400).json({ message: 'Comment text is required' });
  }

  const db = readDB();
  let index = (db.media || []).findIndex(m => m.id === req.params.id);
  
  if (index === -1) {
    const newMediaStub = {
      id: req.params.id,
      title: 'Post Sync',
      type: 'image',
      url: '',
      createdAt: new Date().toISOString(),
      likes: 0,
      views: 0,
      comments: []
    };
    db.media.push(newMediaStub);
    index = db.media.length - 1;
  }

  if (!db.media[index].comments) {
    db.media[index].comments = [];
  }

  const newComment = {
    id: 'comment-' + Date.now() + '-' + Math.round(Math.random() * 1000),
    text,
    username: username || 'anonymous_user',
    userAvatar: userAvatar || '',
    createdAt: new Date().toISOString()
  };

  db.media[index].comments.push(newComment);
  writeDB(db);

  res.status(201).json(newComment);
});

// 2.6 Presigned R2 URL for Direct Client Uploads
app.post('/api/media/presign', adminMiddleware, async (req, res) => {
  if (!s3Client) {
    return res.status(400).json({ message: 'Cloudflare R2 storage is not configured on this server.' });
  }

  const { filename, contentType } = req.body;
  if (!filename || !contentType) {
    return res.status(400).json({ message: 'Filename and contentType parameters are required.' });
  }

  try {
    const uniqueKey = `uploads/${Date.now()}-${filename}`;
    const uploadParams = {
      Bucket: R2_BUCKET_NAME,
      Key: uniqueKey,
      ContentType: contentType,
    };

    const command = new PutObjectCommand(uploadParams);
    const uploadUrl = await getSignedUrl(s3Client, command, { expiresIn: 900 });

    const finalUrl = getR2Url(uniqueKey);

    res.json({
      uploadUrl,
      finalUrl,
      r2Key: uniqueKey
    });
  } catch (err) {
    console.error('Failed to generate pre-signed URL:', err);
    res.status(500).json({ message: 'Failed to generate pre-signed upload signature.' });
  }
});

// 2.7 Confirm Media Upload
app.post('/api/media/confirm-upload', adminMiddleware, async (req, res) => {
  const { title, description, url, urls, type, tags, r2Key, category, location, aspectRatio, filter, postType, isVip, hideLikes, disableComments } = req.body;
  if (!url || !type) {
    return res.status(400).json({ message: 'URL and Type parameters are required.' });
  }

  const db = readDB();

  const effectiveType = postType === 'reel' ? 'reel' : (type || 'image');

  const newMedia = {
    id: 'media-' + Date.now(),
    type: effectiveType,
    mediaType: type || (effectiveType === 'reel' ? 'video' : 'image'),
    postType: postType || (urls && urls.length > 1 ? 'carousel' : (effectiveType === 'reel' ? 'reel' : 'post')),
    url,
    urls: urls || null,
    storageLocation: 'r2',
    r2Key,
    title: title || (effectiveType === 'reel' ? 'Reel' : 'Post'),
    description: description || '',
    category: category || (effectiveType === 'reel' ? 'Reels' : 'General'),
    location: location || '',
    aspectRatio: aspectRatio || (effectiveType === 'reel' ? '9:16' : '1:1'),
    filter: filter || 'normal',
    isVip: isVip === true || isVip === 'true',
    hideLikes: hideLikes === true || hideLikes === 'true',
    disableComments: disableComments === true || disableComments === 'true',
    tags: tags ? (typeof tags === 'string' ? tags.split(',').map(t => t.trim()).filter(Boolean) : tags) : [],
    comments: [],
    createdAt: new Date().toISOString(),
    likes: 0,
    views: 0
  };

  db.media.unshift(newMedia);
  writeDB(db);

  res.status(201).json(newMedia);
});

// 2.8 Upload Media via Multer (Fallback / Local / Direct)
app.post('/api/media/upload', adminMiddleware, upload.single('mediaFile'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: 'No file uploaded' });
  }

  const { title, description, tags, category, location, aspectRatio, filter, postType, isVip, hideLikes, disableComments } = req.body;
  const db = readDB();

  const isVideo = req.file.mimetype.startsWith('video/');
  const effectiveType = postType === 'reel' ? 'reel' : (isVideo ? 'video' : 'image');

  let finalUrl = `/uploads/${req.file.filename}`;
  let storageLocation = 'local';
  let r2Key = null;

  if (s3Client) {
    try {
      const fileStream = fs.createReadStream(req.file.path);
      const uniqueKey = `uploads/${Date.now()}-${req.file.filename}`;
      
      const uploadParams = {
        Bucket: R2_BUCKET_NAME,
        Key: uniqueKey,
        Body: fileStream,
        ContentType: req.file.mimetype,
      };

      await s3Client.send(new PutObjectCommand(uploadParams));

      finalUrl = getR2Url(uniqueKey);
      storageLocation = 'r2';
      r2Key = uniqueKey;

      fs.unlinkSync(req.file.path);
    } catch (s3Error) {
      console.error('R2 upload failed, using local hosting:', s3Error);
    }
  }

  const newMedia = {
    id: 'media-' + Date.now(),
    type: effectiveType,
    mediaType: isVideo ? 'video' : 'image',
    postType: postType || (isVideo ? 'reel' : 'post'),
    filename: req.file.filename,
    url: finalUrl,
    storageLocation,
    r2Key,
    title: title || (effectiveType === 'reel' ? 'Reel' : 'Post'),
    description: description || '',
    category: category || (effectiveType === 'reel' ? 'Reels' : 'General'),
    location: location || '',
    aspectRatio: aspectRatio || (effectiveType === 'reel' ? '9:16' : '1:1'),
    filter: filter || 'normal',
    isVip: isVip === true || isVip === 'true',
    hideLikes: hideLikes === true || hideLikes === 'true',
    disableComments: disableComments === true || disableComments === 'true',
    tags: tags ? (typeof tags === 'string' ? tags.split(',').map(t => t.trim()).filter(Boolean) : tags) : [],
    comments: [],
    createdAt: new Date().toISOString(),
    likes: 0,
    views: 0
  };

  db.media.unshift(newMedia);
  writeDB(db);

  res.status(201).json(newMedia);
});

// 2.9 Delete Media
app.delete('/api/media/:id', adminMiddleware, async (req, res) => {
  const db = readDB();
  const index = (db.media || []).findIndex(m => m.id === req.params.id);
  const r2KeyToDelete = req.query.r2Key || (index !== -1 ? db.media[index].r2Key : null);

  if (r2KeyToDelete && s3Client) {
    try {
      await s3Client.send(new DeleteObjectCommand({
        Bucket: R2_BUCKET_NAME,
        Key: r2KeyToDelete
      }));
    } catch (s3Error) {
      console.error(`Failed to delete key ${r2KeyToDelete} from R2:`, s3Error);
    }
  }

  if (index !== -1) {
    const mediaItem = db.media[index];
    if (mediaItem.storageLocation !== 'r2' && !process.env.VERCEL && mediaItem.filename) {
      const filePath = path.join(UPLOADS_DIR, mediaItem.filename);
      if (fs.existsSync(filePath)) {
        try { fs.unlinkSync(filePath); } catch {}
      }
    }
    db.media.splice(index, 1);
    writeDB(db);
  }

  res.json({ message: 'Media deleted successfully' });
});

// 2.10 Edit Media Details
app.put('/api/media/:id', adminMiddleware, (req, res) => {
  const { title, description } = req.body;
  const db = readDB();
  const index = (db.media || []).findIndex(m => m.id === req.params.id);
  
  if (index !== -1) {
    if (title !== undefined) db.media[index].title = title;
    if (description !== undefined) db.media[index].description = description;
    writeDB(db);
    return res.json(db.media[index]);
  }

  res.json({ message: 'Media updated' });
});

// 2.11 Avatar Upload
app.post('/api/avatar/upload', authMiddleware, upload.single('avatarFile'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: 'No file uploaded' });
  }

  let finalUrl = `/uploads/${req.file.filename}`;

  if (s3Client) {
    try {
      const fileStream = fs.createReadStream(req.file.path);
      const uniqueKey = `avatars/${Date.now()}-${req.file.filename}`;

      const uploadParams = {
        Bucket: R2_BUCKET_NAME,
        Key: uniqueKey,
        Body: fileStream,
        ContentType: req.file.mimetype,
      };

      await s3Client.send(new PutObjectCommand(uploadParams));

      finalUrl = getR2Url(uniqueKey);
      fs.unlinkSync(req.file.path);
    } catch (s3Error) {
      console.error('R2 avatar upload failed, using local fallback:', s3Error);
    }
  }

  res.status(200).json({ url: finalUrl });
});

// =========================================================================
// 3. CHAT MESSAGES PERSISTENCE & HISTORY ENDPOINTS
// =========================================================================

// 3.1 Get Chat Messages for User
app.get('/api/chat/messages', authMiddleware, (req, res) => {
  const requestedEmail = req.query.email || req.user.email || req.user.username;
  const cleanEmail = (requestedEmail || '').toLowerCase();
  const db = readDB();

  const userMessages = (db.chatMessages && db.chatMessages[cleanEmail]) ? db.chatMessages[cleanEmail] : [];
  res.json(userMessages);
});

// 3.2 Save a Chat Message
app.post('/api/chat/messages', authMiddleware, (req, res) => {
  const { sender, text, message, image_url, imageUrl, is_read } = req.body;
  const userEmail = ((req.body.userEmail || req.user.email || req.user.username) || '').toLowerCase();

  if (!userEmail) {
    return res.status(400).json({ message: 'User email is required' });
  }

  const db = readDB();
  if (!db.chatMessages) db.chatMessages = {};
  if (!db.chatMessages[userEmail]) db.chatMessages[userEmail] = [];

  const newMsg = {
    id: 'msg_' + Date.now() + '_' + Math.round(Math.random() * 1000),
    userEmail,
    sender: sender || 'user',
    text: text || message || '',
    imageUrl: imageUrl || image_url || null,
    isRead: is_read ? 1 : 0,
    createdAt: new Date().toISOString()
  };

  db.chatMessages[userEmail].push(newMsg);
  writeDB(db);

  res.status(201).json(newMsg);
});

// 3.3 Clear Chat Messages
app.delete('/api/chat/messages', authMiddleware, (req, res) => {
  const userEmail = ((req.query.email || req.user.email || req.user.username) || '').toLowerCase();
  const db = readDB();

  if (db.chatMessages && db.chatMessages[userEmail]) {
    db.chatMessages[userEmail] = [];
    writeDB(db);
  }

  res.json({ message: 'Chat history cleared successfully' });
});

// =========================================================================
// 4. ADMIN AI KEYS & MODELS CONFIGURATION
// =========================================================================

// 4.1 Get AI Keys
app.get('/api/admin/keys', adminMiddleware, (req, res) => {
  const db = readDB();
  res.json(db.aiKeys || []);
});

// In-memory cache for OpenRouter live free models (15 min cache)
let openRouterFreeModelsCache = {
  models: [],
  timestamp: 0
};

let globalModelRotationIndex = 0;

const FALLBACK_FREE_MODELS = [
  'meta-llama/llama-3.3-70b-instruct:free',
  'google/gemini-2.0-flash-exp:free',
  'google/gemini-2.0-flash-lite-preview-02-05:free',
  'deepseek/deepseek-chat:free',
  'deepseek/deepseek-r1:free',
  'qwen/qwen-2.5-72b-instruct:free',
  'mistralai/mistral-7b-instruct:free',
  'cognitivecomputations/dolphin3.0-r1-mistral-24b:free',
  'openchat/openchat-7b:free'
];

async function getOpenRouterFreeModels(apiKey, forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && openRouterFreeModelsCache.models.length > 0 && (now - openRouterFreeModelsCache.timestamp < 15 * 60 * 1000)) {
    return openRouterFreeModelsCache.models;
  }

  try {
    const headers = { 'Content-Type': 'application/json' };
    if (apiKey) headers['Authorization'] = `Bearer ${apiKey}`;
    const res = await fetch('https://openrouter.ai/api/v1/models', { headers });
    if (res.ok) {
      const data = await res.json();
      if (data.data && Array.isArray(data.data)) {
        const freeModels = data.data
          .filter(m => {
            if (!m || !m.id) return false;
            const isFreeSuffix = m.id.toLowerCase().endsWith(':free');
            const isZeroPrice = m.pricing && 
              parseFloat(m.pricing.prompt || '1') === 0 && 
              parseFloat(m.pricing.completion || '1') === 0;
            return isFreeSuffix || isZeroPrice;
          })
          .map(m => m.id);
        
        if (freeModels.length > 0) {
          const unique = Array.from(new Set(freeModels));
          openRouterFreeModelsCache = {
            models: unique,
            timestamp: now
          };
          console.log(`[OpenRouter Models] Successfully refreshed ${unique.length} live free models from OpenRouter.`);
          return unique;
        }
      }
    }
  } catch (err) {
    console.warn('Failed to fetch OpenRouter free models from live API:', err);
  }

  return openRouterFreeModelsCache.models.length > 0 ? openRouterFreeModelsCache.models : FALLBACK_FREE_MODELS;
}

// Auto-recovery function when all models fail:
// 1. Fetches fresh live free models directly from OpenRouter
// 2. Removes old dead/failed models from DB keys
// 3. Automatically selects and updates active keys with the new free models
// 4. Returns candidate model pairs for immediate retry
async function autoRecoverAndPruneModels(db, failedModelsSet = new Set()) {
  console.log('[AI Auto-Recovery] Initiating model prune and fresh OpenRouter free models sync...');
  const keysList = db.aiKeys || [];
  const activeKeys = keysList.filter(k => k.status === 'active' && k.key);
  if (activeKeys.length === 0) return [];

  const apiKeyToUse = activeKeys[0].key;
  const liveFreshModels = await getOpenRouterFreeModels(apiKeyToUse, true); // force live refresh

  const freshModelsList = (liveFreshModels && liveFreshModels.length > 0) ? liveFreshModels : FALLBACK_FREE_MODELS;

  // Filter out any models that failed during the current request cycle
  const availableFreshModels = freshModelsList.filter(m => !failedModelsSet.has(m));
  const modelsToAssign = availableFreshModels.length > 0 ? availableFreshModels : freshModelsList;

  // Update all active keys in DB: remove old failed models, set newly discovered live free models
  activeKeys.forEach(k => {
    const keyIdx = db.aiKeys.findIndex(existing => existing.id === k.id);
    if (keyIdx !== -1) {
      console.log(`[AI Auto-Recovery] Updating key "${db.aiKeys[keyIdx].label || k.id}" with ${modelsToAssign.length} fresh free models. Old failed models pruned.`);
      db.aiKeys[keyIdx].models = [...modelsToAssign];
      db.aiKeys[keyIdx].model = modelsToAssign[0] || '';
      // Reset failure counts for the new model list
      if (!db.aiKeys[keyIdx].modelStats) db.aiKeys[keyIdx].modelStats = {};
      modelsToAssign.forEach(m => {
        if (db.aiKeys[keyIdx].modelStats[m]) {
          db.aiKeys[keyIdx].modelStats[m].consecutiveFailures = 0;
          db.aiKeys[keyIdx].modelStats[m].lastStatus = 'healthy';
        }
      });
    }
  });

  writeDB(db);

  // Build candidate pairs for immediate retry
  const freshPairs = [];
  activeKeys.forEach(keyObj => {
    modelsToAssign.forEach(model => {
      freshPairs.push({ keyObj, model, apiKey: keyObj.key });
    });
  });

  return freshPairs;
}

// 4.1.1 Fetch OpenRouter Live Free Models
app.get('/api/admin/keys/free-models', adminMiddleware, async (req, res) => {
  const apiKey = req.headers['x-api-key'] || process.env.OPENROUTER_API_KEY;
  const forceRefresh = req.query.refresh === 'true';
  const models = await getOpenRouterFreeModels(apiKey, forceRefresh);
  res.json({ success: true, models, count: models.length });
});

// 4.1.2 Auto-recover and sync free models directly from OpenRouter
app.post('/api/admin/keys/auto-sync-free', adminMiddleware, async (req, res) => {
  const db = readDB();
  const freshPairs = await autoRecoverAndPruneModels(db);
  const updatedKeys = db.aiKeys || [];
  res.json({ success: true, keys: updatedKeys, count: freshPairs.length });
});

// 4.2 Add or Update AI Key
app.post('/api/admin/keys', adminMiddleware, async (req, res) => {
  const { id, label, key, keyString, model, models, status, isAutoFree } = req.body;
  const keyVal = key || keyString;
  if (!keyVal) {
    return res.status(400).json({ message: 'Key string is required' });
  }

  const db = readDB();
  if (!db.aiKeys) db.aiKeys = [];

  let finalModels = models && models.length > 0 ? models : (model ? [model] : []);
  if (isAutoFree || finalModels.length === 0) {
    const discovered = await getOpenRouterFreeModels(keyVal);
    if (discovered.length > 0) {
      finalModels = discovered;
    }
  }

  const existingIdx = id ? db.aiKeys.findIndex(k => k.id === id) : -1;
  const keyObj = {
    id: id || ('key_' + Date.now()),
    provider: 'openrouter',
    label: label || (isAutoFree ? 'OpenRouter (Auto Free)' : 'OpenRouter Key'),
    key: keyVal,
    model: finalModels[0] || '',
    models: finalModels,
    isAutoFree: !!isAutoFree,
    status: status || 'active',
    createdAt: new Date().toISOString()
  };

  if (existingIdx !== -1) {
    db.aiKeys[existingIdx] = { ...db.aiKeys[existingIdx], ...keyObj };
  } else {
    db.aiKeys.push(keyObj);
  }

  writeDB(db);
  res.status(201).json(keyObj);
});

// 4.3 Delete AI Key
app.delete('/api/admin/keys/:id', adminMiddleware, (req, res) => {
  const db = readDB();
  if (db.aiKeys) {
    db.aiKeys = db.aiKeys.filter(k => k.id !== req.params.id);
    writeDB(db);
  }
  res.json({ message: 'Key deleted successfully' });
});

// 4.4 Verify AI Key & Model Live
app.post('/api/admin/keys/verify', adminMiddleware, async (req, res) => {
  const { apiKey, model } = req.body;
  if (!apiKey || !model) {
    return res.status(400).json({ success: false, error: 'API Key and Model are required' });
  }

  const endpoint = 'https://openrouter.ai/api/v1/chat/completions';

  try {
    const testRes = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
        'HTTP-Referer': 'https://heyeveyka.com',
        'X-Title': 'Eveyka Verification'
      },
      body: JSON.stringify({
        model: model,
        messages: [{ role: 'user', content: 'Say OK' }],
        max_tokens: 5
      })
    });

    if (testRes.ok) {
      return res.json({ success: true, message: 'Verification succeeded!' });
    } else {
      const errBody = await testRes.text();
      return res.status(400).json({ success: false, error: `Provider error (${testRes.status}): ${errBody}` });
    }
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// =========================================================================
// 5. PRIVATE VAULT IMAGES MANAGEMENT
// =========================================================================

// 5.1 Get Private Images Vault
app.get('/api/admin/private-images', adminMiddleware, (req, res) => {
  const db = readDB();
  res.json(db.privateImages || []);
});

// 5.2 Upload Single/Bulk Private Vault Images
app.post('/api/admin/private-images', adminMiddleware, upload.single('imageFile'), async (req, res) => {
  let { title, category, url, r2Key } = req.body;
  let finalUrl = url;

  if (req.file) {
    finalUrl = `/uploads/${req.file.filename}`;
    if (s3Client) {
      try {
        const fileStream = fs.createReadStream(req.file.path);
        const uniqueKey = `vault/${Date.now()}-${req.file.filename}`;

        const uploadParams = {
          Bucket: R2_BUCKET_NAME,
          Key: uniqueKey,
          Body: fileStream,
          ContentType: req.file.mimetype,
        };

        await s3Client.send(new PutObjectCommand(uploadParams));

        finalUrl = getR2Url(uniqueKey);
        r2Key = uniqueKey;
        fs.unlinkSync(req.file.path);
      } catch (s3Error) {
        console.error('R2 private vault upload failed, using local hosting:', s3Error);
      }
    }
  }

  if (!finalUrl) {
    return res.status(400).json({ message: 'Image file or URL is required' });
  }

  const db = readDB();
  if (!db.privateImages) db.privateImages = [];

  const newPrivateImage = {
    id: 'private-' + Date.now() + '-' + Math.round(Math.random() * 1000),
    title: title || 'Private Photo',
    url: finalUrl,
    r2Key: r2Key || null,
    category: category || 'selfie',
    isBlurred: true,
    createdAt: new Date().toISOString()
  };

  db.privateImages.unshift(newPrivateImage);
  writeDB(db);

  res.status(201).json(newPrivateImage);
});

// 5.3 Delete Private Image
app.delete('/api/admin/private-images/:id', adminMiddleware, async (req, res) => {
  const db = readDB();
  if (db.privateImages) {
    const idx = db.privateImages.findIndex(img => img.id === req.params.id);
    if (idx !== -1) {
      const img = db.privateImages[idx];
      if (img.r2Key && s3Client) {
        try {
          await s3Client.send(new DeleteObjectCommand({
            Bucket: R2_BUCKET_NAME,
            Key: img.r2Key
          }));
        } catch {}
      }
      db.privateImages.splice(idx, 1);
      writeDB(db);
    }
  }
  res.json({ message: 'Private image deleted successfully' });
});

// 5.4 Update Private Image Metadata
app.put('/api/admin/private-images/:id', adminMiddleware, (req, res) => {
  const { title, category } = req.body;
  const db = readDB();
  if (db.privateImages) {
    const idx = db.privateImages.findIndex(img => img.id === req.params.id);
    if (idx !== -1) {
      if (title !== undefined) db.privateImages[idx].title = title;
      if (category !== undefined) db.privateImages[idx].category = category;
      writeDB(db);
      return res.json(db.privateImages[idx]);
    }
  }
  res.json({ message: 'Private image updated' });
});

// =========================================================================
// 6. ANALYTICS & TELEMETRY DASHBOARD
// =========================================================================

// 6.1 Register Visit
app.post('/api/analytics/visit', (req, res) => {
  const { sessionId, deviceType, userAgent } = req.body;
  if (!sessionId) {
    return res.status(400).json({ message: 'Session ID is required' });
  }

  const db = readDB();
  db.analytics.totalPageViews = (db.analytics.totalPageViews || 0) + 1;

  const existingIdx = (db.analytics.sessions || []).findIndex(s => s.sessionId === sessionId);
  if (existingIdx === -1) {
    db.analytics.sessions.push({
      sessionId,
      deviceType: deviceType || 'unknown',
      userAgent: userAgent || '',
      startedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      durationSeconds: 0
    });
  } else {
    db.analytics.sessions[existingIdx].updatedAt = new Date().toISOString();
  }

  writeDB(db);
  res.json({ success: true });
});

// 6.2 Heartbeat Duration
app.post('/api/analytics/heartbeat', (req, res) => {
  const { sessionId, durationSeconds } = req.body;
  if (!sessionId) {
    return res.status(400).json({ message: 'Session ID is required' });
  }

  const db = readDB();
  const sessionIndex = (db.analytics.sessions || []).findIndex(s => s.sessionId === sessionId);

  if (sessionIndex !== -1) {
    db.analytics.sessions[sessionIndex].durationSeconds = Math.max(
      db.analytics.sessions[sessionIndex].durationSeconds || 0,
      durationSeconds || 0
    );
    db.analytics.sessions[sessionIndex].updatedAt = new Date().toISOString();
    writeDB(db);
    return res.json({ success: true });
  }

  res.status(404).json({ message: 'Session not found' });
});

// 6.3 Stats Dashboard (Admin Protected)
app.get('/api/analytics/stats', adminMiddleware, (req, res) => {
  const db = readDB();
  const sessions = db.analytics.sessions || [];

  const totalPageViews = db.analytics.totalPageViews || 0;
  const totalSessions = sessions.length;

  const thirtySecondsAgo = new Date(Date.now() - 30 * 1000);
  const activeSessions = sessions.filter(s => new Date(s.updatedAt) >= thirtySecondsAgo).length;

  let averageDuration = 0;
  if (totalSessions > 0) {
    const totalDuration = sessions.reduce((acc, s) => acc + (s.durationSeconds || 0), 0);
    averageDuration = Math.round(totalDuration / totalSessions);
  }

  const deviceCounts = sessions.reduce((acc, s) => {
    acc[s.deviceType] = (acc[s.deviceType] || 0) + 1;
    return acc;
  }, {});

  const deviceBreakdown = Object.keys(deviceCounts).map(device => ({
    device,
    count: deviceCounts[device],
    percentage: Math.round((deviceCounts[device] / (totalSessions || 1)) * 100) || 0
  }));

  const dailyVisits = {};
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dateStr = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    dailyVisits[dateStr] = 0;
  }
  sessions.forEach(s => {
    const dateStr = new Date(s.startedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    if (dailyVisits[dateStr] !== undefined) {
      dailyVisits[dateStr] += 1;
    }
  });

  const timelineData = Object.keys(dailyVisits).map(date => ({
    date,
    visits: dailyVisits[date]
  }));

  res.json({
    totalPageViews,
    totalSessions,
    activeSessions,
    averageDuration,
    deviceBreakdown,
    timelineData,
    mediaCount: (db.media || []).length
  });
});

// =========================================================================
// 7. SERVER-SIDE AI CHAT COMPLETIONS (DIRECT FROM DATABASE)
// =========================================================================

const parseImgCategories = (categoryStr = '') =>
  categoryStr.toLowerCase().split(',').map(s => s.trim()).filter(Boolean);

const ADULT_CATEGORY_NAMES = ['pussy', 'nude', 'nudes', 'naked', 'boobs', 'ass', 'vagina', 'vegina', 'intimate', 'hot', 'sexy', 'adult', '18+', 'explicit', 'bikini', 'underwear', 'xxx', 'nanga', 'nunga', 'nangi', 'naang', 'gaand', 'chut'];
const isAdultCategory = (category = '') => {
  const tags = parseImgCategories(category);
  return tags.some(c => 
    ADULT_CATEGORY_NAMES.some(adultName => c.includes(adultName) || adultName.includes(c))
  );
};

const getRequestedCategory = (userText) => {
  const lower = userText.toLowerCase().trim();
  if (lower.match(/\b(selfie|face|shakl|chehra|closeup|close-up)\b/)) {
    return 'selfie';
  } else if (lower.match(/\b(body|full body|standing|pose|khada|fullbody|poora)\b/)) {
    return 'full body';
  } else if (lower.match(/\b(pussy|vagina|vegina|chut|bur|hole|boos)\b/)) {
    return 'pussy';
  } else if (lower.match(/\b(boobs|boob|nipple|nipples|doodh)\b/)) {
    return 'boobs';
  } else if (lower.match(/\b(ass|gaand|butt)\b/)) {
    return 'ass';
  } else if (lower.match(/\b(nude|nudes|naked|nangi|naang|nanga|nunga)\b/)) {
    return 'nude';
  } else if (lower.match(/\b(hot|sexy|underwear|bikini|intimate|explicit|xxx|18\+|adult)\b/)) {
    return 'adult';
  }
  return '';
};

const selectPrivateImage = (userText, privateImgs, sentImageIds) => {
  const lower = userText.toLowerCase().trim();
  const targetCategory = getRequestedCategory(userText);
  const adultKeywords = [
    'pussy', 'nude', 'nudes', 'naked', 'boobs', 'boob', 'ass', 'vagina', 'vegina',
    'chut', 'intimate', 'hot', 'sexy', 'adult', '18+', 'nangi', 'naang', 'bikini',
    'underwear', 'xxx', 'explicit', 'nipple', 'nipples', 'gaand', 'bur', 'boos',
    'wet pussy', 'open pussy', 'full nude', 'body nude', 'nanga', 'nunga'
  ];
  const isAdultRequest = targetCategory === 'adult' || adultKeywords.some(k => lower.includes(k));

  const scoredCandidates = privateImgs.map(img => {
    let score = 0;
    const imgCatTags = parseImgCategories(img.category);
    const imgTitle = (img.title || '').toLowerCase();
    const isImgAdult = isAdultCategory(img.category);

    if (isAdultRequest && isImgAdult) score += 30;
    if (targetCategory && imgCatTags.includes(targetCategory)) score += 25;
    for (const tag of imgCatTags) {
      if (lower.includes(tag)) score += 15;
    }

    const queryWords = lower.split(/\s+/);
    for (const word of queryWords) {
      if (word.length > 2) {
        if (imgTitle.includes(word)) score += 10;
        for (const tag of imgCatTags) {
          if (tag.includes(word)) score += 5;
        }
      }
    }

    return { img, score };
  }).filter(c => c.score > 0);

  if (scoredCandidates.length > 0) {
    const highestScore = Math.max(...scoredCandidates.map(c => c.score));
    const topCandidates = scoredCandidates
      .filter(c => c.score === highestScore)
      .map(c => c.img);

    const unsentTop = topCandidates.filter(img => !sentImageIds.includes(img.id));
    if (unsentTop.length > 0) {
      return { bestMatch: unsentTop[Math.floor(Math.random() * unsentTop.length)], replyMessagePatch: null };
    }
    return { bestMatch: topCandidates[0], replyMessagePatch: null };
  } else {
    if (lower.match(/\b(photo|image|pic|selfie|face|picture)\b/) && !isAdultRequest) {
      const selfieImgs = privateImgs.filter(img => parseImgCategories(img.category).includes('selfie'));
      if (selfieImgs.length > 0) {
        return { bestMatch: selfieImgs[Math.floor(Math.random() * selfieImgs.length)], replyMessagePatch: null };
      }
      if (privateImgs.length > 0) {
        return { bestMatch: privateImgs[0], replyMessagePatch: null };
      }
    }
    return { bestMatch: null, pendingMatch: null, replyMessagePatch: null };
  }
};

// Memory Management Endpoints
app.get('/api/chat/memory', optionalAuthMiddleware, (req, res) => {
  const db = readDB();
  const userEmail = req.user?.email || req.query.email || 'guest@eveyka.com';
  const memory = getUserMemory(db, userEmail);
  res.json(memory);
});

app.post('/api/chat/memory/note', optionalAuthMiddleware, (req, res) => {
  const db = readDB();
  const userEmail = req.user?.email || req.body.email || 'guest@eveyka.com';
  const { note } = req.body;
  const memory = getUserMemory(db, userEmail);
  if (note && typeof note === 'string') {
    if (!memory.customNotes) memory.customNotes = [];
    memory.customNotes.push({ text: note, createdAt: new Date().toISOString() });
    saveUserMemory(db, userEmail, memory);
    writeDB(db);
  }
  res.json(memory);
});

app.delete('/api/chat/memory', optionalAuthMiddleware, (req, res) => {
  const db = readDB();
  const userEmail = req.user?.email || req.query.email || 'guest@eveyka.com';
  if (db.userMemories && db.userMemories[userEmail.toLowerCase().trim()]) {
    delete db.userMemories[userEmail.toLowerCase().trim()];
    writeDB(db);
  }
  res.json({ message: 'Memory cleared successfully' });
});

app.post('/api/chat/reply', optionalAuthMiddleware, async (req, res) => {
  const { userText, relationship = 'Friend', contextHistory = [] } = req.body;
  const userEmail = (req.user?.email || req.body.userEmail || 'guest@eveyka.com').toLowerCase().trim();
  const db = readDB();

  const isUserVip = true;
  const { record: dailyUsage } = getUserDailyUsageRecord(db, userEmail);

  // Increment reply counter for telemetry (no paywall limit)
  dailyUsage.repliesCount = (dailyUsage.repliesCount || 0) + 1;
  dailyUsage.updatedAt = new Date().toISOString();
  writeDB(db);

  try {
    // 2. Extract and update user memories in real-time
    const memory = extractAndStoreFacts(db, userEmail, userText);
    writeDB(db);

    const keysList = db.aiKeys || [];
    const privateImgs = db.privateImages || [];
    const activeKeys = keysList.filter(k => k.status === 'active' && k.key);

    const privateImagesContext = privateImgs.length > 0
      ? privateImgs.map(img => `- ID: "${img.id}", Category: "${img.category}", Title: "${img.title || 'no title'}"`).join('\n')
      : 'None';

    // 3. Build Human Real-Girl Prompt with Injected Long-Term Memories & Emotional Directives
    const systemPrompt = buildRealGirlPrompt(userEmail, relationship, memory, privateImagesContext);

    if (activeKeys.length === 0) {
      const fallbackText = generateRealGirlFallback(userText, memory, relationship);
      return res.json({ 
        fallback: false, 
        replyText: fallbackText,
        memory: memory,
        emotionalState: memory.emotionalState,
        userQuota: {
          repliesUsed: dailyUsage.repliesCount,
          repliesLimit: isUserVip ? -1 : 100,
          imagesUsed: dailyUsage.imagesSentCount,
          imagesLimit: isUserVip ? -1 : 2,
          isVip: isUserVip
        }
      });
    }

    const endpoint = 'https://openrouter.ai/api/v1/chat/completions';

    // Build list of candidate { keyObj, model, apiKey } pairs across all active keys
    let candidatePairs = [];
    for (const keyObj of activeKeys) {
      let models = keyObj.models && keyObj.models.length > 0 ? keyObj.models : (keyObj.model ? [keyObj.model] : []);
      if (keyObj.isAutoFree || models.length === 0) {
        const liveFree = await getOpenRouterFreeModels(keyObj.key);
        if (liveFree.length > 0) models = liveFree;
      }
      for (const m of models) {
        if (m && m.trim()) {
          candidatePairs.push({ keyObj, model: m.trim(), apiKey: keyObj.key });
        }
      }
    }

    if (candidatePairs.length === 0) {
      candidatePairs = await autoRecoverAndPruneModels(db);
    }

    const startOffset = candidatePairs.length > 0 ? (globalModelRotationIndex++) % candidatePairs.length : 0;
    const rotatedCandidatePairs = [
      ...candidatePairs.slice(startOffset),
      ...candidatePairs.slice(0, startOffset)
    ];

    let replyText = null;
    const triedModelsThisTurn = new Set();

    for (const pair of rotatedCandidatePairs) {
      const { keyObj, model: modelToTry, apiKey } = pair;
      if (triedModelsThisTurn.has(modelToTry)) {
        continue;
      }
      triedModelsThisTurn.add(modelToTry);

      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 14000);

        const apiRes = await fetch(endpoint, {
          method: 'POST',
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`,
            'HTTP-Referer': 'https://heyeveyka.com',
            'X-Title': 'Eveyka App'
          },
          body: JSON.stringify({
            model: modelToTry,
            messages: [
              { role: 'system', content: systemPrompt },
              ...contextHistory
            ],
            temperature: 0.85,
            max_tokens: 300
          })
        });

        clearTimeout(timeoutId);

        if (apiRes.ok) {
          const apiData = await apiRes.json();
          const content = apiData.choices?.[0]?.message?.content;
          
          const isModerationBlocked = content && (
            content.includes("User Safety: unsafe") || 
            content.includes("Safety Categories:") ||
            content.includes("Response Safety: unsafe")
          );

          if (content && content.trim() && !isModerationBlocked) {
            replyText = content.trim();

            if (db.aiKeys) {
              const keyIdx = db.aiKeys.findIndex(k => k.id === keyObj.id);
              if (keyIdx !== -1) {
                if (!db.aiKeys[keyIdx].modelStats) db.aiKeys[keyIdx].modelStats = {};
                db.aiKeys[keyIdx].modelStats[modelToTry] = { consecutiveFailures: 0, lastStatus: 'working' };
                writeDB(db);
              }
            }
            break;
          }
        } else {
          if (db.aiKeys) {
            const keyIdx = db.aiKeys.findIndex(k => k.id === keyObj.id);
            if (keyIdx !== -1) {
              if (!db.aiKeys[keyIdx].modelStats) db.aiKeys[keyIdx].modelStats = {};
              const cur = db.aiKeys[keyIdx].modelStats[modelToTry] || { consecutiveFailures: 0 };
              const fails = (cur.consecutiveFailures || 0) + 1;
              if (fails >= 4 || apiRes.status === 404 || apiRes.status === 400) {
                db.aiKeys[keyIdx].models = (db.aiKeys[keyIdx].models || []).filter(m => m !== modelToTry);
                delete db.aiKeys[keyIdx].modelStats[modelToTry];
              } else {
                db.aiKeys[keyIdx].modelStats[modelToTry] = { ...cur, consecutiveFailures: fails, lastStatus: 'failed' };
              }
              writeDB(db);
            }
          }
        }
      } catch {
        if (db.aiKeys) {
          const keyIdx = db.aiKeys.findIndex(k => k.id === keyObj.id);
          if (keyIdx !== -1) {
            if (!db.aiKeys[keyIdx].modelStats) db.aiKeys[keyIdx].modelStats = {};
            const cur = db.aiKeys[keyIdx].modelStats[modelToTry] || { consecutiveFailures: 0 };
            const fails = (cur.consecutiveFailures || 0) + 1;
            if (fails >= 4) {
              db.aiKeys[keyIdx].models = (db.aiKeys[keyIdx].models || []).filter(m => m !== modelToTry);
              delete db.aiKeys[keyIdx].modelStats[modelToTry];
            } else {
              db.aiKeys[keyIdx].modelStats[modelToTry] = { ...cur, consecutiveFailures: fails, lastStatus: 'failed' };
            }
            writeDB(db);
          }
        }
      }
    }

    if (!replyText) {
      try {
        const freshPairs = await autoRecoverAndPruneModels(db, triedModelsThisTurn);
        for (const freshPair of freshPairs) {
          const { model: freshModel, apiKey } = freshPair;
          if (triedModelsThisTurn.has(freshModel)) continue;
          triedModelsThisTurn.add(freshModel);

          try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 14000);

            const freshRes = await fetch(endpoint, {
              method: 'POST',
              signal: controller.signal,
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`,
                'HTTP-Referer': 'https://heyeveyka.com',
                'X-Title': 'Eveyka App'
              },
              body: JSON.stringify({
                model: freshModel,
                messages: [
                  { role: 'system', content: systemPrompt },
                  ...contextHistory
                ],
                temperature: 0.85,
                max_tokens: 300
              })
            });

            clearTimeout(timeoutId);

            if (freshRes.ok) {
              const freshData = await freshRes.json();
              const freshContent = freshData.choices?.[0]?.message?.content;
              if (freshContent && freshContent.trim()) {
                replyText = freshContent.trim();
                break;
              }
            }
          } catch {}
        }
      } catch {}
    }

    if (!replyText) {
      replyText = generateRealGirlFallback(userText, memory, relationship);
    }

    let attachedImageUrl = null;
    let attachedImageId = null;
    let isBlurred = false;
    let isVipLocked = false;

    const imageCmdRegex = /\[SEND_IMAGE:\s*([^\]]+)\]/i;
    const match = replyText.match(imageCmdRegex);
    if (match) {
      const forcedId = match[1].trim();
      const target = privateImgs.find(img => img.id === forcedId);
      if (target) {
        attachedImageUrl = target.url;
        attachedImageId = target.id;
      }
      replyText = replyText.replace(imageCmdRegex, '').trim();
    } else if (userText && userText.toLowerCase().match(/\b(photo|image|pic|selfie|dikhao|bhejo|nude|boobs|hot|body)\b/)) {
      const sentIds = contextHistory.map(m => m.imageId).filter(Boolean);
      const { bestMatch } = selectPrivateImage(userText, privateImgs, sentIds);
      if (bestMatch) {
        attachedImageUrl = bestMatch.url;
        attachedImageId = bestMatch.id;
      }
    }

    // Track daily image count for telemetry (all photos unlocked free)
    if (attachedImageUrl) {
      const currentImagesSent = dailyUsage.imagesSentCount || 0;
      dailyUsage.imagesSentCount = currentImagesSent + 1;
      dailyUsage.updatedAt = new Date().toISOString();
      writeDB(db);
    }

    res.json({
      replyText,
      attachedImageUrl,
      attachedImageId,
      isBlurred,
      isVipLocked,
      memory: memory,
      emotionalState: memory.emotionalState,
      userQuota: {
        repliesUsed: dailyUsage.repliesCount,
        repliesLimit: isUserVip ? -1 : 100,
        imagesUsed: dailyUsage.imagesSentCount,
        imagesLimit: isUserVip ? -1 : 2,
        isVip: isUserVip
      }
    });

  } catch (err) {
    console.error('AI chat reply error:', err);
    const fallbackText = generateRealGirlFallback(userText, memory, relationship);
    res.json({ 
      fallback: false, 
      replyText: fallbackText,
      memory: memory,
      emotionalState: memory.emotionalState,
      userQuota: {
        repliesUsed: dailyUsage.repliesCount,
        repliesLimit: isUserVip ? -1 : 100,
        imagesUsed: dailyUsage.imagesSentCount,
        imagesLimit: isUserVip ? -1 : 2,
        isVip: isUserVip
      }
    });
  }
});

// =========================================================================
// 8. VIP PLANS, RAZORPAY PAYMENTS & SUBSCRIPTION MANAGEMENT
// =========================================================================

// Helper: Calculate Coupon Discount
function calculateDiscount(plan, couponCode, db) {
  const originalPrice = Number(plan.price) || 0;
  if (!couponCode || !couponCode.trim()) {
    return { finalAmount: originalPrice, discountAmount: 0, appliedCoupon: null };
  }

  const cleanCode = couponCode.trim().toUpperCase();
  const coupon = (db.coupons || []).find(c => c.code.toUpperCase() === cleanCode && c.isActive);
  if (!coupon) {
    return { finalAmount: originalPrice, discountAmount: 0, appliedCoupon: null, error: 'Invalid or inactive promo coupon' };
  }

  if (coupon.validUntil && new Date(coupon.validUntil).getTime() < Date.now()) {
    return { finalAmount: originalPrice, discountAmount: 0, appliedCoupon: null, error: 'Promo coupon has expired' };
  }

  if (coupon.usageLimit && (coupon.usedCount || 0) >= coupon.usageLimit) {
    return { finalAmount: originalPrice, discountAmount: 0, appliedCoupon: null, error: 'Promo coupon limit exhausted' };
  }

  if (coupon.minOrderAmount && originalPrice < Number(coupon.minOrderAmount)) {
    return { finalAmount: originalPrice, discountAmount: 0, appliedCoupon: null, error: `Minimum order amount of ₹${coupon.minOrderAmount} required` };
  }

  let discount = 0;
  if (coupon.discountType === 'percentage') {
    discount = (originalPrice * (Number(coupon.discountValue) || 0)) / 100;
    if (coupon.maxDiscountAmount && discount > Number(coupon.maxDiscountAmount)) {
      discount = Number(coupon.maxDiscountAmount);
    }
  } else {
    discount = Number(coupon.discountValue) || 0;
  }

  discount = Math.min(discount, originalPrice);
  const finalAmount = Math.max(1, Math.round(originalPrice - discount));

  return {
    finalAmount,
    discountAmount: Math.round(discount),
    appliedCoupon: coupon
  };
}

// 8.1 Public VIP Plans Listing
app.get('/api/vip/plans', (req, res) => {
  const db = readDB();
  const plans = (db.vipPlans || [])
    .filter(p => p.isActive !== false)
    .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));
  res.json(plans);
});

// 8.2 User VIP Status & Daily Quota Status
app.get('/api/vip/status', authMiddleware, (req, res) => {
  const userEmail = (req.user.email || req.user.username || '').toLowerCase().trim();
  const db = readDB();
  const dbUser = (db.users || []).find(u => u.email.toLowerCase() === userEmail);
  const isVip = checkIsUserVip(dbUser || req.user);
  const { record: dailyUsage } = getUserDailyUsageRecord(db, userEmail);

  let daysRemaining = 0;
  if (dbUser && dbUser.vipExpiresAt) {
    const diff = new Date(dbUser.vipExpiresAt).getTime() - Date.now();
    if (diff > 0) {
      daysRemaining = Math.ceil(diff / (1000 * 60 * 60 * 24));
    }
  }

  res.json({
    isVip,
    vipPlanId: dbUser?.vipPlanId || null,
    vipExpiresAt: dbUser?.vipExpiresAt || null,
    daysRemaining,
    dailyUsage: {
      repliesUsed: dailyUsage.repliesCount || 0,
      repliesLimit: isVip ? -1 : 100,
      imagesUsed: dailyUsage.imagesSentCount || 0,
      imagesLimit: isVip ? -1 : 2
    }
  });
});

// 8.3 Validate Coupon Endpoint
app.post('/api/vip/validate-coupon', authMiddleware, (req, res) => {
  const { planId, couponCode } = req.body;
  if (!planId || !couponCode) {
    return res.status(400).json({ message: 'Plan ID and Coupon Code are required' });
  }

  const db = readDB();
  const plan = (db.vipPlans || []).find(p => p.id === planId);
  if (!plan) {
    return res.status(404).json({ message: 'Selected VIP Plan not found' });
  }

  const result = calculateDiscount(plan, couponCode, db);
  if (result.error) {
    return res.status(400).json({ message: result.error });
  }

  res.json({
    valid: true,
    code: result.appliedCoupon.code,
    discountType: result.appliedCoupon.discountType,
    discountValue: result.appliedCoupon.discountValue,
    discountAmount: result.discountAmount,
    originalAmount: plan.price,
    finalAmount: result.finalAmount
  });
});

// 8.4 Create Razorpay Order
app.post('/api/payment/create-order', authMiddleware, async (req, res) => {
  const { planId, couponCode } = req.body;
  const userEmail = (req.user.email || req.user.username || '').toLowerCase().trim();

  if (!planId) {
    return res.status(400).json({ message: 'Plan ID is required' });
  }

  const db = readDB();
  const plan = (db.vipPlans || []).find(p => p.id === planId && p.isActive !== false);
  if (!plan) {
    return res.status(404).json({ message: 'VIP Plan not found or inactive' });
  }

  const discountResult = calculateDiscount(plan, couponCode, db);
  if (discountResult.error) {
    return res.status(400).json({ message: discountResult.error });
  }

  const finalAmount = discountResult.finalAmount;
  const settings = db.paymentSettings || {};
  const keyId = settings.keyId || process.env.RAZORPAY_KEY_ID;
  const keySecret = settings.keySecret || process.env.RAZORPAY_KEY_SECRET;

  const isDemoKeys = !keyId || !keySecret || keyId.includes('DemoKey') || keyId === 'rzp_test_eveykaDemoKey';

  const orderReceipt = `rcpt_${Date.now()}_${Math.round(Math.random() * 1000)}`;
  let rzpOrderId = '';

  if (!isDemoKeys) {
    try {
      const razorpay = new Razorpay({
        key_id: keyId,
        key_secret: keySecret
      });

      const orderOptions = {
        amount: Math.round(finalAmount * 100), // in paise
        currency: settings.currency || 'INR',
        receipt: orderReceipt,
        notes: {
          userEmail,
          planId: plan.id,
          planName: plan.name,
          couponCode: discountResult.appliedCoupon ? discountResult.appliedCoupon.code : 'NONE'
        }
      };

      const rzpOrder = await razorpay.orders.create(orderOptions);
      rzpOrderId = rzpOrder.id;
    } catch (rzpErr) {
      console.error('Razorpay Order Creation Failed:', rzpErr);
      return res.status(500).json({ 
        message: 'Payment Gateway Error: ' + (rzpErr.error?.description || rzpErr.message || 'Failed to initialize payment') 
      });
    }
  } else {
    // In demo / test-mode without live keys, generate mock order ID
    rzpOrderId = `order_mock_${Date.now()}`;
  }

  // Create pending transaction record
  const transaction = {
    id: `txn_${Date.now()}_${Math.round(Math.random() * 1000)}`,
    userEmail,
    planId: plan.id,
    planName: plan.name,
    durationDays: plan.durationDays,
    couponCode: discountResult.appliedCoupon ? discountResult.appliedCoupon.code : null,
    originalAmount: plan.price,
    discountAmount: discountResult.discountAmount,
    amount: finalAmount,
    currency: settings.currency || 'INR',
    razorpayOrderId: rzpOrderId,
    razorpayPaymentId: null,
    status: 'created',
    createdAt: new Date().toISOString()
  };

  if (!db.transactions) db.transactions = [];
  db.transactions.unshift(transaction);
  writeDB(db);

  res.json({
    orderId: rzpOrderId,
    amount: finalAmount,
    amountPaise: Math.round(finalAmount * 100),
    currency: settings.currency || 'INR',
    keyId: keyId || 'rzp_test_placeholder',
    planName: plan.name,
    planDescription: plan.description,
    userEmail,
    isDemoMode: isDemoKeys
  });
});

// 8.5 Verify Razorpay Payment & Activate VIP
app.post('/api/payment/verify-payment', authMiddleware, async (req, res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature, planId, isDemoMode } = req.body;
  const userEmail = (req.user.email || req.user.username || '').toLowerCase().trim();

  if (!razorpay_order_id) {
    return res.status(400).json({ message: 'Missing payment verification data' });
  }

  const db = readDB();
  const settings = db.paymentSettings || {};
  const keySecret = settings.keySecret || process.env.RAZORPAY_KEY_SECRET;

  const isRealRazorpay = keySecret && !keySecret.includes('Placeholder') && !isDemoMode && razorpay_signature;

  if (isRealRazorpay) {
    try {
      const generatedSignature = crypto
        .createHmac('sha256', keySecret)
        .update(razorpay_order_id + '|' + razorpay_payment_id)
        .digest('hex');

      if (generatedSignature !== razorpay_signature) {
        return res.status(400).json({ message: 'Invalid payment signature. Verification failed.' });
      }
    } catch (sigErr) {
      console.error('Signature verification error:', sigErr);
      return res.status(400).json({ message: 'Signature verification error: ' + sigErr.message });
    }
  }

  // Find transaction
  if (!db.transactions) db.transactions = [];
  const txnIndex = db.transactions.findIndex(t => t.razorpayOrderId === razorpay_order_id || t.userEmail === userEmail);
  
  let targetPlan = (db.vipPlans || []).find(p => p.id === planId);
  if (!targetPlan && txnIndex !== -1) {
    targetPlan = (db.vipPlans || []).find(p => p.id === db.transactions[txnIndex].planId);
  }
  const durationDays = targetPlan ? targetPlan.durationDays : 30;

  // Find user in DB
  const userIndex = (db.users || []).findIndex(u => u.email.toLowerCase() === userEmail);
  if (userIndex === -1 && userEmail !== 'heyeveyka@gmail.com') {
    return res.status(404).json({ message: 'User account not found' });
  }

  // Calculate new expiration date
  const now = Date.now();
  let baseTime = now;
  if (userIndex !== -1 && db.users[userIndex].vipExpiresAt) {
    const existingExpiry = new Date(db.users[userIndex].vipExpiresAt).getTime();
    if (existingExpiry > now) {
      baseTime = existingExpiry; // Extend existing active subscription
    }
  }

  const newExpiresAt = new Date(baseTime + durationDays * 24 * 60 * 60 * 1000).toISOString();

  // Update user VIP status
  if (userIndex !== -1) {
    db.users[userIndex].isPremium = true;
    db.users[userIndex].isVip = true;
    db.users[userIndex].vipPlanId = targetPlan ? targetPlan.id : 'custom';
    db.users[userIndex].vipExpiresAt = newExpiresAt;
  }

  // Update transaction status
  if (txnIndex !== -1) {
    db.transactions[txnIndex].status = 'paid';
    db.transactions[txnIndex].razorpayPaymentId = razorpay_payment_id || `pay_mock_${Date.now()}`;
    db.transactions[txnIndex].razorpaySignature = razorpay_signature || 'mock_signature';
    db.transactions[txnIndex].startedAt = new Date().toISOString();
    db.transactions[txnIndex].expiresAt = newExpiresAt;

    // Increment coupon usage if used
    if (db.transactions[txnIndex].couponCode) {
      const couponIdx = (db.coupons || []).findIndex(c => c.code === db.transactions[txnIndex].couponCode);
      if (couponIdx !== -1) {
        db.coupons[couponIdx].usedCount = (db.coupons[couponIdx].usedCount || 0) + 1;
      }
    }
  }

  writeDB(db);

  // Generate fresh token
  const updatedUser = userIndex !== -1 ? db.users[userIndex] : req.user;
  const newToken = generateToken(updatedUser);

  res.json({
    success: true,
    message: `🎉 VIP Membership activated successfully! Valid for ${durationDays} days.`,
    token: newToken,
    user: {
      id: updatedUser.id,
      email: updatedUser.email,
      displayName: updatedUser.displayName,
      role: updatedUser.role,
      isPremium: true,
      isVip: true,
      vipExpiresAt: newExpiresAt,
      vipPlanId: targetPlan ? targetPlan.id : null
    }
  });
});

// 8.6 Razorpay Webhook Receiver
app.post('/api/payment/webhook', express.raw({ type: 'application/json' }), (req, res) => {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || '';
  const signature = req.headers['x-razorpay-signature'];

  if (webhookSecret && signature) {
    try {
      const expectedSignature = crypto
        .createHmac('sha256', webhookSecret)
        .update(JSON.stringify(req.body))
        .digest('hex');

      if (expectedSignature !== signature) {
        return res.status(400).send('Invalid Webhook Signature');
      }
    } catch {
      return res.status(400).send('Webhook Signature Error');
    }
  }

  const event = req.body.event;
  if (event === 'payment.captured' || event === 'order.paid') {
    const paymentEntity = req.body.payload?.payment?.entity;
    const orderId = paymentEntity?.order_id;
    const userEmail = paymentEntity?.notes?.userEmail;

    if (orderId && userEmail) {
      const db = readDB();
      const userIndex = (db.users || []).findIndex(u => u.email.toLowerCase() === userEmail.toLowerCase());
      if (userIndex !== -1) {
        db.users[userIndex].isPremium = true;
        db.users[userIndex].isVip = true;
        const currentExpiry = db.users[userIndex].vipExpiresAt ? new Date(db.users[userIndex].vipExpiresAt).getTime() : Date.now();
        const base = Math.max(Date.now(), currentExpiry);
        db.users[userIndex].vipExpiresAt = new Date(base + 30 * 24 * 60 * 60 * 1000).toISOString();
        writeDB(db);
      }
    }
  }

  res.json({ status: 'ok' });
});

// 8.7 Admin VIP Plans CRUD Endpoints
app.get('/api/admin/vip-plans', adminMiddleware, (req, res) => {
  const db = readDB();
  res.json(db.vipPlans || []);
});

app.post('/api/admin/vip-plans', adminMiddleware, (req, res) => {
  const { id, name, durationDays, price, originalPrice, badgeText, description, features, isActive, displayOrder } = req.body;
  if (!name || !durationDays || price === undefined) {
    return res.status(400).json({ message: 'Plan name, duration (days), and price are required' });
  }

  const db = readDB();
  if (!db.vipPlans) db.vipPlans = [];

  const existingIdx = id ? db.vipPlans.findIndex(p => p.id === id) : -1;
  const planObj = {
    id: id || ('plan_' + Date.now()),
    name,
    durationDays: Number(durationDays),
    price: Number(price),
    originalPrice: originalPrice ? Number(originalPrice) : null,
    badgeText: badgeText || '',
    description: description || '',
    features: Array.isArray(features) ? features : (typeof features === 'string' ? features.split('\n').filter(Boolean) : []),
    isActive: isActive !== false,
    displayOrder: displayOrder ? Number(displayOrder) : 0,
    updatedAt: new Date().toISOString(),
    createdAt: existingIdx !== -1 ? (db.vipPlans[existingIdx].createdAt || new Date().toISOString()) : new Date().toISOString()
  };

  if (existingIdx !== -1) {
    db.vipPlans[existingIdx] = { ...db.vipPlans[existingIdx], ...planObj };
  } else {
    db.vipPlans.push(planObj);
  }

  writeDB(db);
  res.status(201).json(planObj);
});

app.delete('/api/admin/vip-plans/:id', adminMiddleware, (req, res) => {
  const db = readDB();
  if (db.vipPlans) {
    db.vipPlans = db.vipPlans.filter(p => p.id !== req.params.id);
    writeDB(db);
  }
  res.json({ message: 'VIP Plan deleted successfully' });
});

// 8.8 Admin Coupons CRUD Endpoints
app.get('/api/admin/coupons', adminMiddleware, (req, res) => {
  const db = readDB();
  res.json(db.coupons || []);
});

app.post('/api/admin/coupons', adminMiddleware, (req, res) => {
  const { id, code, discountType, discountValue, minOrderAmount, maxDiscountAmount, usageLimit, validUntil, isActive } = req.body;
  if (!code || !discountType || discountValue === undefined) {
    return res.status(400).json({ message: 'Coupon code, discount type, and value are required' });
  }

  const db = readDB();
  if (!db.coupons) db.coupons = [];

  const cleanCode = code.trim().toUpperCase();
  const existingIdx = id ? db.coupons.findIndex(c => c.id === id) : db.coupons.findIndex(c => c.code.toUpperCase() === cleanCode);

  const couponObj = {
    id: id || ('coupon_' + Date.now()),
    code: cleanCode,
    discountType: discountType || 'percentage',
    discountValue: Number(discountValue),
    minOrderAmount: minOrderAmount ? Number(minOrderAmount) : 0,
    maxDiscountAmount: maxDiscountAmount ? Number(maxDiscountAmount) : null,
    usageLimit: usageLimit ? Number(usageLimit) : 100,
    usedCount: existingIdx !== -1 ? (db.coupons[existingIdx].usedCount || 0) : 0,
    validUntil: validUntil || '2030-12-31T23:59:59.000Z',
    isActive: isActive !== false,
    updatedAt: new Date().toISOString(),
    createdAt: existingIdx !== -1 ? (db.coupons[existingIdx].createdAt || new Date().toISOString()) : new Date().toISOString()
  };

  if (existingIdx !== -1) {
    db.coupons[existingIdx] = { ...db.coupons[existingIdx], ...couponObj };
  } else {
    db.coupons.push(couponObj);
  }

  writeDB(db);
  res.status(201).json(couponObj);
});

app.delete('/api/admin/coupons/:id', adminMiddleware, (req, res) => {
  const db = readDB();
  if (db.coupons) {
    db.coupons = db.coupons.filter(c => c.id !== req.params.id);
    writeDB(db);
  }
  res.json({ message: 'Coupon deleted successfully' });
});

// 8.9 Admin Payment Gateway Settings
app.get('/api/admin/payment-settings', adminMiddleware, (req, res) => {
  const db = readDB();
  const settings = db.paymentSettings || {};
  res.json({
    gatewayName: settings.gatewayName || 'razorpay',
    keyId: settings.keyId || '',
    keySecretMasked: settings.keySecret ? (settings.keySecret.substring(0, 4) + '••••••••' + settings.keySecret.slice(-4)) : '',
    hasKeySecret: !!settings.keySecret,
    webhookSecret: settings.webhookSecret || '',
    currency: settings.currency || 'INR',
    isLiveMode: !!settings.isLiveMode,
    updatedAt: settings.updatedAt
  });
});

app.post('/api/admin/payment-settings', adminMiddleware, (req, res) => {
  const { keyId, keySecret, webhookSecret, currency, isLiveMode } = req.body;
  const db = readDB();

  if (!db.paymentSettings) db.paymentSettings = {};

  if (keyId !== undefined) db.paymentSettings.keyId = keyId.trim();
  if (keySecret && keySecret.trim()) db.paymentSettings.keySecret = keySecret.trim();
  if (webhookSecret !== undefined) db.paymentSettings.webhookSecret = webhookSecret.trim();
  if (currency !== undefined) db.paymentSettings.currency = currency.trim();
  if (isLiveMode !== undefined) db.paymentSettings.isLiveMode = !!isLiveMode;
  db.paymentSettings.updatedAt = new Date().toISOString();

  writeDB(db);
  res.json({ success: true, message: 'Payment settings updated successfully' });
});

// 8.10 Admin Transactions History
app.get('/api/admin/transactions', adminMiddleware, (req, res) => {
  const db = readDB();
  res.json(db.transactions || []);
});

// 8.11 Admin Manual Grant / Revoke VIP
app.post('/api/admin/users/grant-vip', adminMiddleware, (req, res) => {
  const { userEmail, days = 30 } = req.body;
  if (!userEmail) {
    return res.status(400).json({ message: 'User email is required' });
  }

  const cleanEmail = userEmail.toLowerCase().trim();
  const db = readDB();
  const userIndex = (db.users || []).findIndex(u => u.email.toLowerCase() === cleanEmail);

  if (userIndex === -1 && cleanEmail !== 'heyeveyka@gmail.com') {
    return res.status(404).json({ message: 'User not found' });
  }

  const durationDays = Number(days) || 30;
  const now = Date.now();
  let baseTime = now;
  if (userIndex !== -1 && db.users[userIndex].vipExpiresAt) {
    const existingExpiry = new Date(db.users[userIndex].vipExpiresAt).getTime();
    if (existingExpiry > now) {
      baseTime = existingExpiry;
    }
  }

  const newExpiresAt = new Date(baseTime + durationDays * 24 * 60 * 60 * 1000).toISOString();

  if (userIndex !== -1) {
    db.users[userIndex].isPremium = true;
    db.users[userIndex].isVip = true;
    db.users[userIndex].vipExpiresAt = newExpiresAt;
    db.users[userIndex].vipPlanId = `manual_grant_${durationDays}d`;
  }

  if (!db.transactions) db.transactions = [];
  db.transactions.unshift({
    id: `manual_${Date.now()}`,
    userEmail: cleanEmail,
    planId: `admin_gift_${durationDays}d`,
    planName: `Admin Gift (${durationDays} Days VIP)`,
    durationDays,
    amount: 0,
    currency: 'INR',
    razorpayOrderId: 'ADMIN_MANUAL_GRANT',
    status: 'paid',
    startedAt: new Date().toISOString(),
    expiresAt: newExpiresAt,
    createdAt: new Date().toISOString()
  });

  writeDB(db);
  res.json({ success: true, message: `Granted ${durationDays} days VIP access to ${cleanEmail}`, expiresAt: newExpiresAt });
});

app.post('/api/admin/users/revoke-vip', adminMiddleware, (req, res) => {
  const { userEmail } = req.body;
  if (!userEmail) {
    return res.status(400).json({ message: 'User email is required' });
  }

  const cleanEmail = userEmail.toLowerCase().trim();
  const db = readDB();
  const userIndex = (db.users || []).findIndex(u => u.email.toLowerCase() === cleanEmail);

  if (userIndex !== -1) {
    db.users[userIndex].isPremium = false;
    db.users[userIndex].isVip = false;
    db.users[userIndex].vipExpiresAt = null;
    db.users[userIndex].vipPlanId = null;
    writeDB(db);
  }

  res.json({ success: true, message: `VIP revoked for ${cleanEmail}` });
});

// Production Client Hosting (index.html)
const clientDistPath = path.join(__dirname, '../dist');
if (fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath));
  app.get('/*splat', (req, res) => {
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });
}

// Start Server (Skip on Vercel)
if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`Eveyka server is running on port ${PORT}`);
  });
}

export default app;
