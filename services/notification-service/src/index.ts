// services/notification-service/src/index.ts
import express, { Express, Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { createServer } from 'http';
import { Server as SocketServer } from 'socket.io';
import { Resend } from 'resend';

dotenv.config();

const app: Express = express();
const httpServer = createServer(app);
const io = new SocketServer(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});
const port = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

const resend = new Resend(process.env.RESEND_API_KEY);

// Socket.io connection tracking
const userSockets: { [key: string]: string } = {};

io.on('connection', (socket) => {
  console.log(`User connected: ${socket.id}`);

  socket.on('join:user', (userId) => {
    userSockets[userId] = socket.id;
    socket.join(`user_${userId}`);
    console.log(`User ${userId} joined notifications`);
  });

  socket.on('disconnect', () => {
    const userId = Object.keys(userSockets).find(key => userSockets[key] === socket.id);
    if (userId) {
      delete userSockets[userId];
    }
    console.log(`User disconnected: ${socket.id}`);
  });
});

// Routes: Send email notification
app.post('/notifications/email', async (req: Request, res: Response) => {
  try {
    const { to, subject, template, data } = req.body;

    if (!to || !subject || !template) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Simple email templates
    const templates: { [key: string]: (data: any) => string } = {
      offer_received: (data) => `
        <h2>New Offer Received</h2>
        <p>${data.buyer_username} offered ₦${data.price} for "${data.listing_title}"</p>
        <p><a href="${data.app_url}/offers/${data.offer_id}">View Offer</a></p>
      `,
      offer_accepted: (data) => `
        <h2>Offer Accepted</h2>
        <p>Your offer for "${data.listing_title}" has been accepted!</p>
        <p>Proceed to payment to complete the transaction.</p>
      `,
      payment_successful: (data) => `
        <h2>Payment Successful</h2>
        <p>Your payment for "${data.listing_title}" has been received.</p>
        <p>Your code: ${data.buyer_code}</p>
        <p>Share your code with the seller during item exchange.</p>
      `,
      code_verified: (data) => `
        <h2>Code Verified</h2>
        <p>The exchange code has been verified.</p>
        <p>Funds have been released to the seller. Transaction complete.</p>
      `,
      dispute_assigned: (data) => `
        <h2>New Dispute Assigned</h2>
        <p>A dispute for transaction #${data.transaction_id} has been assigned to you.</p>
        <p><a href="${data.app_url}/moderator/disputes/${data.dispute_id}">Review Dispute</a></p>
      `,
      dispute_resolved: (data) => `
        <h2>Dispute Resolved</h2>
        <p>The dispute for your transaction has been resolved.</p>
        <p>Resolution: ${data.resolution}</p>
      `,
    };

    const htmlContent = templates[template] ? templates[template](data) : '';

    if (!htmlContent) {
      return res.status(400).json({ error: 'Invalid email template' });
    }

    // Send via Resend
    const response = await resend.emails.send({
      from: 'notifications@ump.example.com',
      to,
      subject,
      html: htmlContent,
    });

    res.json({
      success: true,
      data: response,
      message: 'Email sent',
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// Routes: Send Socket.io notification
app.post('/notifications/socket', (req: Request, res: Response) => {
  try {
    const { user_id, event, data } = req.body;

    if (!user_id || !event || !data) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Emit to user's socket
    io.to(`user_${user_id}`).emit(event, data);

    res.json({
      success: true,
      message: 'Notification sent',
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// Routes: Broadcast to multiple users
app.post('/notifications/broadcast', (req: Request, res: Response) => {
  try {
    const { user_ids, event, data } = req.body;

    if (!Array.isArray(user_ids) || !event || !data) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    user_ids.forEach((userId: string) => {
      io.to(`user_${userId}`).emit(event, data);
    });

    res.json({
      success: true,
      message: `Notification sent to ${user_ids.length} users`,
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/health', (req: Request, res: Response) => {
  res.json({ status: 'ok', service: 'notification-service' });
});

httpServer.listen(port, () => {
  console.log(`Notification Service running on port ${port}`);
});

export default app;
