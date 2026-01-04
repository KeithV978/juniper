// services/user-service/src/index.ts
import express, { Express, Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { Pool } from 'pg';
import admin from 'firebase-admin';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';

dotenv.config();

const app: Express = express();
const port = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Database
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

// Firebase Admin
admin.initializeApp({
  credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_CREDENTIALS || '{}')),
});

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

// Middleware: Verify JWT
export const verifyToken = (req: Request, res: Response, next: Function) => {
  const token = req.headers.authorization?.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'No token provided' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    (req as any).user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({ error: 'Invalid token' });
  }
};

// Routes: Auth
app.post('/auth/register', async (req: Request, res: Response) => {
  try {
    const { email, password, username, phone } = req.body;

    if (!email || !password || !username) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Create Firebase user
    const firebaseUser = await admin.auth().createUser({
      email,
      password,
    });

    // Save to PostgreSQL
    const result = await pool.query(
      'INSERT INTO users (firebase_uid, email, phone, username, role) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [firebaseUser.uid, email, phone || null, username, 'user']
    );

    const token = jwt.sign(
      { uid: firebaseUser.uid, user_id: result.rows[0].id, email },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.status(201).json({
      success: true,
      data: { user: result.rows[0], token },
      message: 'User registered successfully',
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

app.post('/auth/login', async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password required' });
    }

    // Verify with Firebase
    const firebaseUser = await admin.auth().getUserByEmail(email);

    // Get user from PostgreSQL
    const result = await pool.query(
      'SELECT * FROM users WHERE firebase_uid = $1',
      [firebaseUser.uid]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const token = jwt.sign(
      { uid: firebaseUser.uid, user_id: result.rows[0].id, email },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      success: true,
      data: { user: result.rows[0], token },
      message: 'Login successful',
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// Routes: Users
app.get('/users/me', verifyToken, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.user_id;
    const result = await pool.query(
      'SELECT * FROM users WHERE id = $1',
      [userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({
      success: true,
      data: result.rows[0],
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/users/:id', async (req: Request, res: Response) => {
  try {
    const result = await pool.query(
      'SELECT id, email, username, avatar_url, created_at FROM users WHERE id = $1',
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({
      success: true,
      data: result.rows[0],
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

app.put('/users/profile', verifyToken, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.user_id;
    const { username, avatar_url, phone } = req.body;

    const result = await pool.query(
      'UPDATE users SET username = COALESCE($1, username), avatar_url = COALESCE($2, avatar_url), phone = COALESCE($3, phone), updated_at = NOW() WHERE id = $4 RETURNING *',
      [username, avatar_url, phone, userId]
    );

    res.json({
      success: true,
      data: result.rows[0],
      message: 'Profile updated',
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/users/:id/listings', async (req: Request, res: Response) => {
  try {
    const result = await pool.query(
      'SELECT * FROM listings WHERE seller_id = $1 AND status = $2',
      [req.params.id, 'active']
    );

    res.json({
      success: true,
      data: result.rows,
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// Health check
app.get('/health', (req: Request, res: Response) => {
  res.json({ status: 'ok', service: 'user-service' });
});

app.listen(port, () => {
  console.log(`User Service running on port ${port}`);
});

export default app;
