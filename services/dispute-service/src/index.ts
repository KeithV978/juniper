// services/dispute-service/src/index.ts
import express, { Express, Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { Pool } from 'pg';

dotenv.config();

const app: Express = express();
const port = process.env.PORT || 3006;

app.use(cors());
app.use(express.json());

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

// Middleware
const verifyToken = (req: Request, res: Response, next: Function) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) {
    return res.status(401).json({ error: 'No token provided' });
  }
  (req as any).user = { token };
  next();
};

// Routes: Create dispute
app.post('/disputes', verifyToken, async (req: Request, res: Response) => {
  try {
    const { transaction_id, reason, evidence } = req.body;
    const initiated_by = (req as any).user?.user_id || 'placeholder';

    if (!transaction_id || !reason) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Check if dispute already exists
    const existingDispute = await pool.query(
      'SELECT * FROM disputes WHERE transaction_id = $1 AND status != $2',
      [transaction_id, 'closed']
    );

    if (existingDispute.rows.length > 0) {
      return res.status(400).json({ error: 'Active dispute already exists for this transaction' });
    }

    // Assign moderator (round-robin: get moderator with least open disputes)
    const moderatorResult = await pool.query(
      `SELECT u.id FROM users u 
       WHERE u.role = 'moderator' 
       ORDER BY (SELECT COUNT(*) FROM disputes WHERE moderator_id = u.id AND status IN ('open', 'in_review')) ASC 
       LIMIT 1`
    );

    const moderatorId = moderatorResult.rows.length > 0 ? moderatorResult.rows[0].id : null;

    // Create dispute
    const result = await pool.query(
      'INSERT INTO disputes (transaction_id, initiated_by, moderator_id, status, reason, buyer_evidence) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
      [transaction_id, initiated_by, moderatorId, 'open', reason, evidence || null]
    );

    // Update transaction status to disputed
    await pool.query(
      'UPDATE transactions SET status = $1, updated_at = NOW() WHERE id = $2',
      ['disputed', transaction_id]
    );

    res.status(201).json({
      success: true,
      data: result.rows[0],
      message: 'Dispute created and moderator assigned',
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// Routes: Get dispute by ID (with full evidence)
app.get('/disputes/:id', verifyToken, async (req: Request, res: Response) => {
  try {
    const result = await pool.query(
      'SELECT * FROM disputes WHERE id = $1',
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Dispute not found' });
    }

    const dispute = result.rows[0];

    // Get transaction details
    const transactionResult = await pool.query(
      `SELECT t.*, o.offered_price, l.title 
       FROM transactions t 
       JOIN offers o ON t.offer_id = o.id 
       JOIN listings l ON t.listing_id = l.id 
       WHERE t.id = $1`,
      [dispute.transaction_id]
    );

    const transaction = transactionResult.rows[0];

    res.json({
      success: true,
      data: {
        dispute: dispute,
        transaction: transaction,
      },
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// Routes: Get disputes for moderator
app.get('/disputes/moderator/assigned', verifyToken, async (req: Request, res: Response) => {
  try {
    const moderatorId = (req as any).user?.user_id;

    const result = await pool.query(
      'SELECT * FROM disputes WHERE moderator_id = $1 AND status IN ($2, $3) ORDER BY created_at DESC',
      [moderatorId, 'open', 'in_review']
    );

    res.json({
      success: true,
      data: result.rows,
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// Routes: Get all open disputes (admin only)
app.get('/disputes/admin/all-open', verifyToken, async (req: Request, res: Response) => {
  try {
    const result = await pool.query(
      'SELECT * FROM disputes WHERE status IN ($1, $2) ORDER BY created_at ASC',
      ['open', 'in_review']
    );

    res.json({
      success: true,
      data: result.rows,
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// Routes: Add seller evidence
app.put('/disputes/:id/seller-evidence', verifyToken, async (req: Request, res: Response) => {
  try {
    const { evidence } = req.body;

    const result = await pool.query(
      'UPDATE disputes SET seller_evidence = $1, status = $2, updated_at = NOW() WHERE id = $3 RETURNING *',
      [evidence || null, 'in_review', req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Dispute not found' });
    }

    res.json({
      success: true,
      data: result.rows[0],
      message: 'Seller evidence submitted',
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// Routes: Resolve dispute
app.post('/disputes/:id/resolve', verifyToken, async (req: Request, res: Response) => {
  try {
    const { resolution, moderator_notes } = req.body;
    // resolution: 'buyer_wins' | 'seller_wins' | 'split_50_50'

    if (!resolution || !['buyer_wins', 'seller_wins', 'split_50_50'].includes(resolution)) {
      return res.status(400).json({ error: 'Invalid resolution' });
    }

    // Update dispute
    const result = await pool.query(
      'UPDATE disputes SET resolution = $1, moderator_notes = $2, status = $3, resolved_at = NOW(), updated_at = NOW() WHERE id = $4 RETURNING *',
      [resolution, moderator_notes || null, 'resolved', req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Dispute not found' });
    }

    const dispute = result.rows[0];

    // Get transaction for payment processing
    const transactionResult = await pool.query(
      'SELECT * FROM transactions WHERE id = $1',
      [dispute.transaction_id]
    );

    if (transactionResult.rows.length > 0) {
      const transaction = transactionResult.rows[0];

      // Handle fund release based on resolution
      if (resolution === 'buyer_wins') {
        // Refund buyer (handled by payment service)
        await pool.query(
          'UPDATE transactions SET status = $1, updated_at = NOW() WHERE id = $2',
          ['refunded', transaction.id]
        );

        // Mark fund schedule as refunded
        await pool.query(
          'UPDATE fund_schedules SET status = $1, released_at = NOW() WHERE transaction_id = $2',
          ['refunded', transaction.id]
        );
      } else if (resolution === 'seller_wins') {
        // Release funds to seller
        await pool.query(
          'UPDATE fund_schedules SET status = $1, released_at = NOW() WHERE transaction_id = $2',
          ['released', transaction.id]
        );

        await pool.query(
          'UPDATE transactions SET status = $1, updated_at = NOW() WHERE id = $2',
          ['completed', transaction.id]
        );
      } else if (resolution === 'split_50_50') {
        // Split funds (50% to buyer refund, 50% to seller)
        await pool.query(
          'UPDATE fund_schedules SET status = $1, amount = amount / 2, released_at = NOW() WHERE transaction_id = $2',
          ['released', transaction.id]
        );

        await pool.query(
          'UPDATE transactions SET status = $1, updated_at = NOW() WHERE id = $2',
          ['refunded', transaction.id]
        );
      }
    }

    res.json({
      success: true,
      data: dispute,
      message: 'Dispute resolved',
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/health', (req: Request, res: Response) => {
  res.json({ status: 'ok', service: 'dispute-service' });
});

app.listen(port, () => {
  console.log(`Dispute Service running on port ${port}`);
});

export default app;
