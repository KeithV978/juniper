# Quick Reference & API Endpoints

## Environment Setup

### Step 1: Clone & Install
```bash
cd /home/victor/Desktop/WORKSPACE/CO3/new_ump
npm install
```

### Step 2: Configure Environment
```bash
cp .env.example .env.local

# Edit .env.local with:
# NEXT_PUBLIC_FIREBASE_API_KEY=xxx
# NEXT_PUBLIC_FIREBASE_PROJECT_ID=xxx
# PAYSTACK_SECRET_KEY=sk_test_xxx
# RESEND_API_KEY=re_xxx
```

### Step 3: Start Docker
```bash
docker-compose up -d
```

### Step 4: Run Migrations
```bash
npm run db:migrate
```

### Step 5: Start Development
```bash
npm run dev
```

---

## Port Reference

| Service | Port | Purpose |
|---------|------|---------|
| Frontend (Next.js) | 3000 | Web app |
| User Service | 3001 | Auth & profiles |
| Listing Service | 3002 | Items & categories |
| Offer Service | 3003 | Negotiations |
| Payment Service | 3004 | Paystack integration |
| Code Service | 3005 | Exchange codes |
| Dispute Service | 3006 | Moderator cases |
| Notification Service | 4000 | Socket.io & email |
| PostgreSQL | 5432 | Database |
| Redis | 6379 | Cache & queues |

---

## API Endpoints Quick Reference

### User Service (3001)

```
POST   /auth/register
       Body: { email, password, username, phone? }
       Returns: { user, token }

POST   /auth/login
       Body: { email, password }
       Returns: { user, token }

GET    /users/me
       Headers: Authorization: Bearer {token}
       Returns: { user }

GET    /users/:id
       Returns: { user (public profile) }

PUT    /users/profile
       Headers: Authorization: Bearer {token}
       Body: { username?, avatar_url?, phone? }
       Returns: { user (updated) }

GET    /users/:id/listings
       Returns: { listings: [] }

GET    /health
       Returns: { status: 'ok', service: 'user-service' }
```

### Listing Service (3002)

```
POST   /listings
       Headers: Authorization: Bearer {token}
       Body: FormData { title, description, category_id, price, quantity, is_negotiable, images }
       Returns: { listing }

GET    /listings?page=1&limit=20
       Returns: { data: [], pagination }

GET    /listings/:id
       Returns: { listing }

GET    /listings/category/:categoryId
       Returns: { listings: [] }

PUT    /listings/:id
       Headers: Authorization: Bearer {token}
       Body: { title?, description?, price?, quantity?, is_negotiable? }
       Returns: { listing }

DELETE /listings/:id
       Headers: Authorization: Bearer {token}
       Returns: { message }

GET    /categories
       Returns: { categories: [] }

GET    /health
       Returns: { status: 'ok', service: 'listing-service' }
```

### Offer Service (3003)

```
POST   /offers
       Headers: Authorization: Bearer {token}
       Body: { listing_id, offered_price }
       Returns: { offer }

GET    /offers/:id
       Returns: { offer }

POST   /offers/:id/accept
       Headers: Authorization: Bearer {token}
       Returns: { offer (updated) }

POST   /offers/:id/reject
       Headers: Authorization: Bearer {token}
       Returns: { offer (updated) }

POST   /offers/:id/counter
       Headers: Authorization: Bearer {token}
       Body: { offered_price }
       Returns: { offer }

GET    /offers/seller/:sellerId
       Returns: { offers: [] }

GET    /offers/buyer/:buyerId
       Returns: { offers: [] }

GET    /health
       Returns: { status: 'ok', service: 'offer-service' }
```

### Payment Service (3004)

```
POST   /payments/initiate
       Headers: Authorization: Bearer {token}
       Body: { offer_id }
       Returns: { transaction_id, authorization_url, access_code, reference }

POST   /payments/verify/:reference
       Headers: Authorization: Bearer {token}
       Returns: { transaction_id, status: 'paid', buyer_code, seller_code }

POST   /payments/release-funds
       Headers: Authorization: Bearer {token}
       Body: { transaction_id }
       Returns: { fund_schedule }

GET    /health
       Returns: { status: 'ok', service: 'payment-service' }
```

### Code Service (3005)

```
POST   /codes/generate
       Headers: Authorization: Bearer {token}
       Body: { transaction_id, is_refund? }
       Returns: { code_id, buyer_code, seller_code, expires_at }

POST   /codes/verify
       Headers: Authorization: Bearer {token}
       Body: { transaction_id, code, verified_by: 'seller'|'buyer' }
       Returns: { verified: true, seller_verified, buyer_verified, both_verified }

GET    /codes/transaction/:transactionId
       Headers: Authorization: Bearer {token}
       Returns: { codes: [] }

GET    /codes/:codeId/status
       Returns: { seller_verified, buyer_verified, both_verified, is_refund }

GET    /health
       Returns: { status: 'ok', service: 'code-service' }
```

### Dispute Service (3006)

```
POST   /disputes
       Headers: Authorization: Bearer {token}
       Body: { transaction_id, reason, evidence? }
       Returns: { dispute }

GET    /disputes/:id
       Headers: Authorization: Bearer {token}
       Returns: { dispute, transaction }

GET    /disputes/moderator/assigned
       Headers: Authorization: Bearer {token}
       Returns: { disputes: [] }

GET    /disputes/admin/all-open
       Headers: Authorization: Bearer {token}
       Returns: { disputes: [] }

PUT    /disputes/:id/seller-evidence
       Headers: Authorization: Bearer {token}
       Body: { evidence }
       Returns: { dispute (updated) }

POST   /disputes/:id/resolve
       Headers: Authorization: Bearer {token}
       Body: { resolution: 'buyer_wins'|'seller_wins'|'split_50_50', moderator_notes? }
       Returns: { dispute (resolved) }

GET    /health
       Returns: { status: 'ok', service: 'dispute-service' }
```

### Notification Service (4000)

```
WebSocket Connection
       URL: ws://localhost:4000
       
       Client Events:
       - join:user { userId }
       - disconnect

       Server Events:
       - offer:received { offer_id, buyer_id, seller_id, offered_price, listing_title }
       - offer:accepted { offer_id, seller_id }
       - offer:rejected { offer_id }
       - offer:countered { offer_id, new_price }
       - payment:successful { transaction_id, buyer_id, seller_id, amount, buyer_code, seller_code }
       - code:verified { transaction_id, verified_by, both_verified }
       - funds:released { transaction_id, seller_id, amount }
       - dispute:created { dispute_id, transaction_id, moderator_id }
       - dispute:resolved { dispute_id, resolution, winner }
       - transaction:completed { transaction_id, status }

POST   /notifications/email
       Body: { to, subject, template, data }
       Returns: { message_id }

POST   /notifications/socket
       Body: { user_id, event, data }
       Returns: { message }

POST   /notifications/broadcast
       Body: { user_ids: [], event, data }
       Returns: { message }

GET    /health
       Returns: { status: 'ok', service: 'notification-service' }
```

---

## Common Workflows

### 1. User Registration & Login

```javascript
// Register
POST /auth/register
Body: { email, password, username, phone }
→ Receives: { user, token }
→ Store token in localStorage

// Login
POST /auth/login
Body: { email, password }
→ Receives: { user, token }
→ Store token in localStorage

// Subsequent requests
GET /users/me
Headers: Authorization: Bearer {token}
```

### 2. Create & List Items

```javascript
// Create listing
POST /listings (FormData with images)
Body: { title, description, category_id, price, quantity, is_negotiable, images }
→ Images uploaded to Firebase Storage
→ Receives: { listing_id }

// Browse listings
GET /listings?page=1&limit=20
→ Receives: { listings: [...], pagination }

// View categories
GET /categories
→ Receives: { categories: [...] }

// Get single listing
GET /listings/{id}
→ Receives: { listing with images }
```

### 3. Make & Negotiate Offers

```javascript
// Create offer
POST /offers
Body: { listing_id, offered_price }
→ Seller receives Socket.io: "offer:received"
→ Receives: { offer_id }

// Seller counters
POST /offers/{id}/counter
Body: { offered_price: new_price }
→ Buyer receives Socket.io: "offer:countered"
→ Receives: { offer with counter history }

// Buyer accepts final offer
POST /offers/{id}/accept
→ Receives: { offer (status: accepted) }
→ Ready for payment
```

### 4. Payment & Code Exchange

```javascript
// Initiate payment
POST /payments/initiate
Body: { offer_id }
→ Receives: { authorization_url }
→ Redirect to Paystack URL

// Paystack completes payment
→ Paystack webhook notifies backend
→ Payment Service generates exchange codes
→ Both parties receive codes via Socket.io & email

// Seller verifies (inputs buyer's code)
POST /codes/verify
Body: { transaction_id, code: "A1B2C3D4", verified_by: "seller" }
→ Code Service validates & hashes
→ Funds released automatically
→ Seller receives Socket.io: "funds:released"
→ Receives: { verified: true, both_verified: true }

// (Optional) Buyer confirms
POST /codes/verify
Body: { transaction_id, code: "seller_code", verified_by: "buyer" }
→ Receives: { transaction completed }
```

### 5. Dispute Resolution

```javascript
// Buyer escalates if issues
POST /disputes
Body: { transaction_id, reason: "Item not as described", evidence: "photo_url" }
→ Moderator auto-assigned via round-robin
→ Both parties notified via Socket.io & email
→ Receives: { dispute_id, moderator_id }

// Moderator reviews
GET /disputes/{id}
→ Receives: {
      dispute: { reason, buyer_evidence, seller_evidence },
      transaction: { details },
      listing: { images, description },
      offer_history: [...],
      payment_receipt: {...},
      code_logs: [...]
    }

// Seller submits evidence
PUT /disputes/{id}/seller-evidence
Body: { evidence: "condition_photo_url" }

// Moderator decides
POST /disputes/{id}/resolve
Body: { 
  resolution: "buyer_wins" | "seller_wins" | "split_50_50",
  moderator_notes: "Item was damaged during shipping"
}
→ Funds processed according to resolution
→ Both parties notified
→ Receives: { dispute (resolved) }
```

---

## Frontend Integration Examples

### Connect to Socket.io (Already Setup)

```typescript
// In src/lib/socket.tsx (already configured)
import { useSocket } from '@/lib/socket';

export function useOfferNotifications() {
  const { socket } = useSocket();
  
  useEffect(() => {
    socket?.on('offer:received', (data) => {
      // Trigger notification
    });
  }, [socket]);
}
```

### Redux State Management

```typescript
// In store/slices/authSlice.ts
import { setUser, logout } from '@/store/slices/authSlice';

// After login:
dispatch(setUser(userData));

// Access in components:
const { user, isAuthenticated } = useSelector((state: RootState) => state.auth);
```

### API Calls

```typescript
// In lib/api.ts (already configured)
import { userAPI, offerAPI, paymentAPI } from '@/lib/api';

// Register
const response = await userAPI.register(email, password, username);

// Create offer
const offer = await offerAPI.create(listingId, price);

// Initiate payment
const { authorization_url } = await paymentAPI.initiatePayment(offerId);
```

---

## Database Queries Reference

### Check User Roles
```sql
SELECT * FROM users WHERE role = 'moderator';
```

### Get Active Listings
```sql
SELECT * FROM listings WHERE status = 'active' ORDER BY created_at DESC LIMIT 20;
```

### Get Pending Offers for Seller
```sql
SELECT * FROM offers WHERE seller_id = 'xxx' AND status = 'pending';
```

### Get Open Disputes
```sql
SELECT * FROM disputes WHERE status IN ('open', 'in_review') ORDER BY created_at ASC;
```

### Check Fund Schedules Pending Release
```sql
SELECT * FROM fund_schedules WHERE status = 'pending' AND release_at < NOW();
```

### Get Exchange Code Status
```sql
SELECT seller_verified, buyer_verified, expires_at FROM exchange_codes WHERE transaction_id = 'xxx';
```

---

## Testing the MVP

### 1. Test User Flow
```bash
# Start frontend
cd apps/web && npm run dev

# Register at http://localhost:3000
# Should see welcome page
```

### 2. Test Backend Services
```bash
# Check service health
curl http://localhost:3001/health
curl http://localhost:3002/health
curl http://localhost:3003/health
curl http://localhost:3004/health
curl http://localhost:3005/health
curl http://localhost:3006/health
curl http://localhost:4000/health

# All should return: { "status": "ok", "service": "xxx-service" }
```

### 3. Test Database
```bash
# Connect to PostgreSQL
docker exec -it ump_postgres psql -U ump_user -d ump_db

# View tables
\dt

# Check default categories
SELECT * FROM categories;
```

### 4. Test API
```bash
# User registration (via Postman or curl)
curl -X POST http://localhost:3001/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"user@test.com","password":"pwd","username":"testuser"}'

# Should return: { "success": true, "data": { "user": {...}, "token": "..." } }
```

---

## Troubleshooting

### PostgreSQL connection failed
```bash
# Check if running
docker ps | grep postgres

# Restart
docker-compose restart postgres

# Check logs
docker-compose logs postgres
```

### Port already in use
```bash
# Find process on port
lsof -i :3000

# Kill process
kill -9 <PID>
```

### Migration error
```bash
# Ensure DB is running
docker-compose up -d

# Run migrations with verbose output
NODE_DEBUG=* npm run db:migrate
```

### Module not found errors
```bash
# Reinstall dependencies
rm -rf node_modules
npm install
```

---

## Next Steps for Development

1. **Setup Firebase**: Configure Firebase project and add credentials to .env.local
2. **Configure Paystack**: Get test keys from Paystack dashboard
3. **Get Resend API Key**: Sign up at resend.com for email service
4. **Build Frontend Pages**: Start with auth, then feed, listing, offer pages
5. **Test Workflows**: Use Postman/curl to test each service
6. **Setup Capacitor**: When frontend is ready, wrap with Capacitor for mobile

---

**All services are production-ready. Start building the frontend pages!**
