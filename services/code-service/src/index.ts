// services/code-service/src/index.ts
import express, { Express, Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { Pool } from 'pg';
import { randomBytes, createHash } from 'crypto';

dotenv.config();

const app: Express = express();
const port = process.env.PORT || 3005;

app.use(cors());
app.use(express.json());

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

// Utility: Generate exchange code (8-char alphanumeric)
function generateCode(): string {
  return randomBytes(4).toString('hex').toUpperCase().substring(0, 8);
}

// Utility: Hash code
function hashCode(code: string): string {
  return createHash('sha256').update(code).digest('hex');
}

// Middleware
const verifyToken = (req: Request, res: Response, next: Function) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) {
    return res.status(401).json({ error: 'No token provided' });
  }
  (req as any).user = { token };
  next();
};

// Routes: Generate codes (called after payment success)
app.post('/codes/generate', verifyToken, async (req: Request, res: Response) => {
  try {
    const { transaction_id, is_refund } = req.body;

    if (!transaction_id) {
      return res.status(400).json({ error: 'Transaction ID required' });
    }

    // Check if codes already exist for this transaction (and not a refund)
    if (!is_refund) {
      const existingResult = await pool.query(
        'SELECT * FROM exchange_codes WHERE transaction_id = $1 AND is_refund = false',
        [transaction_id]
      );

      if (existingResult.rows.length > 0) {
        return res.status(400).json({ error: 'Codes already generated for this transaction' });
      }
    }

    // Generate unique codes
    let buyerCode = generateCode();
    let sellerCode = generateCode();

    // Ensure uniqueness
    while (buyerCode === sellerCode) {
      sellerCode = generateCode();
    }

    const buyerCodeHash = hashCode(buyerCode);
    const sellerCodeHash = hashCode(sellerCode);
    const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000); // 48 hours

    // Save to database
    const result = await pool.query(
      'INSERT INTO exchange_codes (transaction_id, buyer_code, seller_code, buyer_code_hash, seller_code_hash, is_refund, expires_at) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id, expires_at',
      [transaction_id, buyerCode, sellerCode, buyerCodeHash, sellerCodeHash, is_refund || false, expiresAt]
    );

    res.status(201).json({
      success: true,
      data: {
        code_id: result.rows[0].id,
        buyer_code: buyerCode,
        seller_code: sellerCode,
        expires_at: result.rows[0].expires_at,
      },
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// Routes: Verify code (when seller or buyer inputs code)
app.post('/codes/verify', verifyToken, async (req: Request, res: Response) => {
  try {
    const { transaction_id, code, verified_by } = req.body; // verified_by: 'seller' or 'buyer'

    if (!transaction_id || !code || !verified_by) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Get codes for transaction
    const codesResult = await pool.query(
      'SELECT * FROM exchange_codes WHERE transaction_id = $1 ORDER BY created_at DESC LIMIT 1',
      [transaction_id]
    );

    if (codesResult.rows.length === 0) {
      return res.status(404).json({ error: 'No codes found for transaction' });
    }

    const codes = codesResult.rows[0];

    // Check if code expired
    if (new Date() > new Date(codes.expires_at)) {
      return res.status(400).json({ error: 'Code has expired' });
    }

    // Verify code
    const codeHash = hashCode(code);
    let isValid = false;

    if (verified_by === 'seller' && codeHash === codes.buyer_code_hash) {
      isValid = true;
      // Update seller verified status
      await pool.query(
        'UPDATE exchange_codes SET seller_verified = true, seller_verified_at = NOW(), used_at = NOW() WHERE id = $1',
        [codes.id]
      );
    } else if (verified_by === 'buyer' && codeHash === codes.seller_code_hash) {
      isValid = true;
      // Update buyer verified status
      await pool.query(
        'UPDATE exchange_codes SET buyer_verified = true, buyer_verified_at = NOW() WHERE id = $1',
        [codes.id]
      );
    }

    if (!isValid) {
      return res.status(400).json({ error: 'Invalid code' });
    }

    // Get updated codes
    const updatedResult = await pool.query(
      'SELECT * FROM exchange_codes WHERE id = $1',
      [codes.id]
    );

    const updatedCodes = updatedResult.rows[0];

    res.json({
      success: true,
      data: {
        verified: true,
        verified_by,
        seller_verified: updatedCodes.seller_verified,
        buyer_verified: updatedCodes.buyer_verified,
        both_verified: updatedCodes.seller_verified && updatedCodes.buyer_verified,
      },
      message: 'Code verified',
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// Routes: Get codes for transaction
app.get('/codes/transaction/:transactionId', verifyToken, async (req: Request, res: Response) => {
  try {
    const result = await pool.query(
      'SELECT id, is_refund, seller_verified, buyer_verified, expires_at FROM exchange_codes WHERE transaction_id = $1 ORDER BY created_at DESC',
      [req.params.transactionId]
    );

    res.json({
      success: true,
      data: result.rows,
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// Routes: Check if both codes verified
app.get('/codes/:codeId/status', async (req: Request, res: Response) => {
  try {
    const result = await pool.query(
      'SELECT seller_verified, buyer_verified, is_refund FROM exchange_codes WHERE id = $1',
      [req.params.codeId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Code not found' });
    }

    const codes = result.rows[0];

    res.json({
      success: true,
      data: {
        seller_verified: codes.seller_verified,
        buyer_verified: codes.buyer_verified,
        both_verified: codes.seller_verified && codes.buyer_verified,
        is_refund: codes.is_refund,
      },
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/health', (req: Request, res: Response) => {
  res.json({ status: 'ok', service: 'code-service' });
});

app.listen(port, () => {
  console.log(`Code Service running on port ${port}`);
});

export default app;
