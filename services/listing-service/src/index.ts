// services/listing-service/src/index.ts
import express, { Express, Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { Pool } from 'pg';
import admin from 'firebase-admin';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';

dotenv.config();

const app: Express = express();
const port = process.env.PORT || 3002;

app.use(cors());
app.use(express.json());

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

admin.initializeApp({
  credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_CREDENTIALS || '{}')),
});

const bucket = admin.storage().bucket();
const upload = multer({ storage: multer.memoryStorage() });

// Middleware: Verify JWT
export const verifyToken = (req: Request, res: Response, next: Function) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) {
    return res.status(401).json({ error: 'No token provided' });
  }
  try {
    (req as any).user = { token }; // Simplified for now
    next();
  } catch (error) {
    return res.status(401).json({ error: 'Invalid token' });
  }
};

// Routes: Listings
app.post('/listings', verifyToken, upload.array('images', 5), async (req: Request, res: Response) => {
  try {
    const { title, description, category_id, price, quantity, is_negotiable } = req.body;
    const seller_id = (req as any).user?.seller_id || 'placeholder'; // From token

    if (!title || !description || !category_id || !price) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Upload images to Firebase
    const files = (req as any).files || [];
    const imageUrls: string[] = [];

    for (const file of files) {
      const fileName = `listings/${uuidv4()}/${file.originalname}`;
      const fileUpload = bucket.file(fileName);

      await fileUpload.save(file.buffer, {
        metadata: {
          contentType: file.mimetype,
        },
      });

      const [url] = await fileUpload.getSignedUrl({
        version: 'v4',
        action: 'read',
        expires: Date.now() + 365 * 24 * 60 * 60 * 1000,
      });

      imageUrls.push(url);
    }

    // Save to database
    const result = await pool.query(
      'INSERT INTO listings (seller_id, title, description, category_id, price, quantity, is_negotiable, image_urls, status) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *',
      [seller_id, title, description, category_id, price, quantity || 1, is_negotiable || false, JSON.stringify(imageUrls), 'active']
    );

    res.status(201).json({
      success: true,
      data: result.rows[0],
      message: 'Listing created',
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/listings', async (req: Request, res: Response) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const offset = (page - 1) * limit;

    const result = await pool.query(
      'SELECT * FROM listings WHERE status = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3',
      ['active', limit, offset]
    );

    const total = await pool.query(
      'SELECT COUNT(*) FROM listings WHERE status = $1',
      ['active']
    );

    res.json({
      success: true,
      data: result.rows,
      pagination: {
        page,
        limit,
        total: parseInt(total.rows[0].count),
      },
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/listings/:id', async (req: Request, res: Response) => {
  try {
    const result = await pool.query(
      'SELECT * FROM listings WHERE id = $1',
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Listing not found' });
    }

    res.json({
      success: true,
      data: result.rows[0],
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/listings/category/:categoryId', async (req: Request, res: Response) => {
  try {
    const result = await pool.query(
      'SELECT * FROM listings WHERE category_id = $1 AND status = $2 ORDER BY created_at DESC',
      [req.params.categoryId, 'active']
    );

    res.json({
      success: true,
      data: result.rows,
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

app.put('/listings/:id', verifyToken, async (req: Request, res: Response) => {
  try {
    const { title, description, price, quantity, is_negotiable } = req.body;

    const result = await pool.query(
      'UPDATE listings SET title = COALESCE($1, title), description = COALESCE($2, description), price = COALESCE($3, price), quantity = COALESCE($4, quantity), is_negotiable = COALESCE($5, is_negotiable), updated_at = NOW() WHERE id = $6 RETURNING *',
      [title, description, price, quantity, is_negotiable, req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Listing not found' });
    }

    res.json({
      success: true,
      data: result.rows[0],
      message: 'Listing updated',
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

app.delete('/listings/:id', verifyToken, async (req: Request, res: Response) => {
  try {
    await pool.query(
      'DELETE FROM listings WHERE id = $1',
      [req.params.id]
    );

    res.json({
      success: true,
      message: 'Listing deleted',
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// Categories
app.get('/categories', async (req: Request, res: Response) => {
  try {
    const result = await pool.query('SELECT * FROM categories ORDER BY name');
    res.json({
      success: true,
      data: result.rows,
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/health', (req: Request, res: Response) => {
  res.json({ status: 'ok', service: 'listing-service' });
});

app.listen(port, () => {
  console.log(`Listing Service running on port ${port}`);
});

export default app;
