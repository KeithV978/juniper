// services/payment-service/src/index.ts
import express, { Express, Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { Pool } from 'pg';
import axios from 'axios';

dotenv.config();

const app: Express = express();
const port = process.env.PORT || 3004;

app.use(cors());
app.use(express.json());

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

const PAYSTACK_SECRET = process.env.PAYSTACK_SECRET_KEY || '';
const PAYSTACK_PUBLIC = process.env.PAYSTACK_PUBLIC_KEY || '';
const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

// Middleware
const verifyToken = (req: Request, res: Response, next: Function) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) {
    return res.status(401).json({ error: 'No token provided' });
  }
  (req as any).user = { token };
  next();
};

// Routes: Initiate payment
app.post('/payments/initiate', verifyToken, async (req: Request, res: Response) => {
  try {
    const { offer_id } = req.body;

    if (!offer_id) {
      return res.status(400).json({ error: 'Offer ID required' });
    }

    // Get offer
    const offerResult = await pool.query(
      'SELECT o.*, l.price FROM offers o JOIN listings l ON o.listing_id = l.id WHERE o.id = $1',
      [offer_id]
    );

    if (offerResult.rows.length === 0) {
      return res.status(404).json({ error: 'Offer not found' });
    }

    const offer = offerResult.rows[0];

    // Create transaction
    const transactionResult = await pool.query(
      'INSERT INTO transactions (offer_id, buyer_id, seller_id, listing_id, amount, status) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
      [offer_id, offer.buyer_id, offer.seller_id, offer.listing_id, offer.offered_price, 'pending']
    );

    const transaction = transactionResult.rows[0];

    // Initialize Paystack payment
    try {
      const paystackResponse = await axios.post(
        'https://api.paystack.co/transaction/initialize',
        {
          email: 'buyer@example.com', // In real app, get from user service
          amount: Math.round(offer.offered_price * 100), // Convert to kobo
          metadata: {
            transaction_id: transaction.id,
            offer_id: offer_id,
          },
        },
        {
          headers: {
            Authorization: `Bearer ${PAYSTACK_SECRET}`,
          },
        }
      );

      if (paystackResponse.data.status) {
        res.json({
          success: true,
          data: {
            transaction_id: transaction.id,
            authorization_url: paystackResponse.data.data.authorization_url,
            access_code: paystackResponse.data.data.access_code,
            reference: paystackResponse.data.data.reference,
          },
        });
      }
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// Routes: Verify payment (called from frontend after Paystack callback)
app.post('/payments/verify/:reference', verifyToken, async (req: Request, res: Response) => {
  try {
    const { reference } = req.params;

    if (!reference) {
      return res.status(400).json({ error: 'Payment reference required' });
    }

    // Verify with Paystack
    const verificationResponse = await axios.get(
      `https://api.paystack.co/transaction/verify/${reference}`,
      {
        headers: {
          Authorization: `Bearer ${PAYSTACK_SECRET}`,
        },
      }
    );

    if (!verificationResponse.data.status || !verificationResponse.data.data.status === 'success') {
      return res.status(400).json({ error: 'Payment verification failed' });
    }

    const paymentData = verificationResponse.data.data;
    const transactionId = paymentData.metadata.transaction_id;

    // Update transaction status
    const result = await pool.query(
      'UPDATE transactions SET status = $1, paystack_reference = $2, updated_at = NOW() WHERE id = $3 RETURNING *',
      ['paid', reference, transactionId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Transaction not found' });
    }

    const transaction = result.rows[0];

    // Generate exchange codes (call to code-service)
    const codeServiceResponse = await axios.post(
      `${process.env.CODE_SERVICE_URL || 'http://localhost:3005'}/codes/generate`,
      {
        transaction_id: transactionId,
        is_refund: false,
      },
      {
        headers: {
          Authorization: `Bearer ${(req as any).user.token}`,
        },
      }
    );

    // Create fund schedule (immediate release on code verification)
    await pool.query(
      'INSERT INTO fund_schedules (transaction_id, seller_id, amount, status, release_at) VALUES ($1, $2, $3, $4, NOW()) RETURNING *',
      [transactionId, transaction.seller_id, transaction.amount, 'pending']
    );

    res.json({
      success: true,
      data: {
        transaction_id: transactionId,
        status: 'paid',
        buyer_code: codeServiceResponse.data.data.buyer_code,
        seller_code: codeServiceResponse.data.data.seller_code,
        message: 'Payment successful. Exchange codes generated.',
      },
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// Routes: Release funds (called after code verification)
app.post('/payments/release-funds', verifyToken, async (req: Request, res: Response) => {
  try {
    const { transaction_id } = req.body;

    if (!transaction_id) {
      return res.status(400).json({ error: 'Transaction ID required' });
    }

    // Update fund schedule to released
    const result = await pool.query(
      'UPDATE fund_schedules SET status = $1, released_at = NOW() WHERE transaction_id = $2 RETURNING *',
      ['released', transaction_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Fund schedule not found' });
    }

    // Update transaction status
    await pool.query(
      'UPDATE transactions SET status = $1, updated_at = NOW() WHERE id = $2',
      ['code_verified', transaction_id]
    );

    res.json({
      success: true,
      data: result.rows[0],
      message: 'Funds released to seller',
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/health', (req: Request, res: Response) => {
  res.json({ status: 'ok', service: 'payment-service' });
});

app.listen(port, () => {
  console.log(`Payment Service running on port ${port}`);
});

export default app;
