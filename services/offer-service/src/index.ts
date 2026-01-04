// services/offer-service/src/index.ts
import express, { Express, Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { Pool } from 'pg';
import { createServer } from 'http';
import { Server as SocketServer } from 'socket.io';

dotenv.config();

const app: Express = express();
const httpServer = createServer(app);
const io = new SocketServer(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});
const port = process.env.PORT || 3003;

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

// Offer state machine
type OfferStatus = 'pending' | 'accepted' | 'rejected' | 'countered' | 'expired';

interface OfferCounter {
  offered_by_id: string;
  offered_price: number;
  status: 'pending' | 'accepted' | 'rejected';
  created_at: string;
}

// Routes: Offers
app.post('/offers', verifyToken, async (req: Request, res: Response) => {
  try {
    const { listing_id, offered_price } = req.body;
    const buyer_id = (req as any).user?.buyer_id || 'placeholder';

    if (!listing_id || !offered_price) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Get listing details
    const listingResult = await pool.query(
      'SELECT * FROM listings WHERE id = $1',
      [listing_id]
    );

    if (listingResult.rows.length === 0) {
      return res.status(404).json({ error: 'Listing not found' });
    }

    const listing = listingResult.rows[0];
    const seller_id = listing.seller_id;

    // Create offer
    const result = await pool.query(
      'INSERT INTO offers (listing_id, buyer_id, seller_id, offered_price, status, expires_at) VALUES ($1, $2, $3, $4, $5, NOW() + INTERVAL \'7 days\') RETURNING *',
      [listing_id, buyer_id, seller_id, offered_price, 'pending']
    );

    // Emit socket event
    io.to(`seller_${seller_id}`).emit('offer:received', {
      offer_id: result.rows[0].id,
      buyer_id,
      seller_id,
      offered_price,
      listing_title: listing.title,
    });

    res.status(201).json({
      success: true,
      data: result.rows[0],
      message: 'Offer created',
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/offers/:id', async (req: Request, res: Response) => {
  try {
    const result = await pool.query(
      'SELECT * FROM offers WHERE id = $1',
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Offer not found' });
    }

    res.json({
      success: true,
      data: result.rows[0],
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

app.post('/offers/:id/accept', verifyToken, async (req: Request, res: Response) => {
  try {
    const offerId = req.params.id;

    // Get current offer
    const offerResult = await pool.query(
      'SELECT * FROM offers WHERE id = $1',
      [offerId]
    );

    if (offerResult.rows.length === 0) {
      return res.status(404).json({ error: 'Offer not found' });
    }

    // Update offer status
    const result = await pool.query(
      'UPDATE offers SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *',
      ['accepted', offerId]
    );

    const offer = result.rows[0];

    // Emit socket events
    io.to(`buyer_${offer.buyer_id}`).emit('offer:accepted', {
      offer_id: offer.id,
      seller_id: offer.seller_id,
    });

    res.json({
      success: true,
      data: result.rows[0],
      message: 'Offer accepted',
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

app.post('/offers/:id/reject', verifyToken, async (req: Request, res: Response) => {
  try {
    const result = await pool.query(
      'UPDATE offers SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *',
      ['rejected', req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Offer not found' });
    }

    const offer = result.rows[0];

    io.to(`buyer_${offer.buyer_id}`).emit('offer:rejected', {
      offer_id: offer.id,
    });

    res.json({
      success: true,
      data: result.rows[0],
      message: 'Offer rejected',
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

app.post('/offers/:id/counter', verifyToken, async (req: Request, res: Response) => {
  try {
    const { offered_price } = req.body;
    const offerId = req.params.id;

    if (!offered_price) {
      return res.status(400).json({ error: 'Offered price required' });
    }

    // Get current offer
    const offerResult = await pool.query(
      'SELECT * FROM offers WHERE id = $1',
      [offerId]
    );

    if (offerResult.rows.length === 0) {
      return res.status(404).json({ error: 'Offer not found' });
    }

    const offer = offerResult.rows[0];
    const counterHistory = offer.counter_history || [];

    // Add new counter
    const newCounter: OfferCounter = {
      offered_by_id: (req as any).user?.seller_id || 'placeholder',
      offered_price,
      status: 'pending',
      created_at: new Date().toISOString(),
    };

    counterHistory.push(newCounter);

    // Update offer
    const result = await pool.query(
      'UPDATE offers SET status = $1, counter_history = $2, updated_at = NOW() WHERE id = $3 RETURNING *',
      ['countered', JSON.stringify(counterHistory), offerId]
    );

    // Emit socket event
    io.to(`buyer_${offer.buyer_id}`).emit('offer:countered', {
      offer_id: offer.id,
      new_price: offered_price,
    });

    res.json({
      success: true,
      data: result.rows[0],
      message: 'Counter offer sent',
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/offers/seller/:sellerId', async (req: Request, res: Response) => {
  try {
    const result = await pool.query(
      'SELECT * FROM offers WHERE seller_id = $1 ORDER BY created_at DESC',
      [req.params.sellerId]
    );

    res.json({
      success: true,
      data: result.rows,
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/offers/buyer/:buyerId', async (req: Request, res: Response) => {
  try {
    const result = await pool.query(
      'SELECT * FROM offers WHERE buyer_id = $1 ORDER BY created_at DESC',
      [req.params.buyerId]
    );

    res.json({
      success: true,
      data: result.rows,
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// Socket.io connections
io.on('connection', (socket) => {
  console.log(`User connected: ${socket.id}`);

  socket.on('join:seller', (sellerId) => {
    socket.join(`seller_${sellerId}`);
  });

  socket.on('join:buyer', (buyerId) => {
    socket.join(`buyer_${buyerId}`);
  });

  socket.on('disconnect', () => {
    console.log(`User disconnected: ${socket.id}`);
  });
});

app.get('/health', (req: Request, res: Response) => {
  res.json({ status: 'ok', service: 'offer-service' });
});

httpServer.listen(port, () => {
  console.log(`Offer Service running on port ${port}`);
});

export default app;
