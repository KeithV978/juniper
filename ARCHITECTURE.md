# Architecture Documentation

## System Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        CLIENT LAYER                              │
├─────────────────────────────────────────────────────────────────┤
│  • Web (Next.js 14) - http://localhost:3000                      │
│  • Mobile (Capacitor wrapper) - iOS/Android apps                 │
│  • Real-time Socket.io connection to Notification Service       │
└─────────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────────┐
│                      API GATEWAY LAYER                           │
├─────────────────────────────────────────────────────────────────┤
│  Routes:                                                         │
│  • /auth/* → User Service (3001)                                 │
│  • /listings/* → Listing Service (3002)                          │
│  • /offers/* → Offer Service (3003)                              │
│  • /payments/* → Payment Service (3004)                          │
│  • /codes/* → Code Service (3005)                                │
│  • /disputes/* → Dispute Service (3006)                          │
│  • /notifications/* → Notification Service (4000)                │
└─────────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────────┐
│                    MICROSERVICES LAYER                           │
├─────────────────────────────────────────────────────────────────┤
│                                                                   │
│  ┌──────────────────┐  ┌──────────────────┐  ┌──────────────┐   │
│  │  User Service    │  │ Listing Service  │  │ Offer Service│   │
│  │   (Port 3001)    │  │  (Port 3002)     │  │ (Port 3003)  │   │
│  │                  │  │                  │  │              │   │
│  │ • Register       │  │ • CRUD Listings  │  │ • Create     │   │
│  │ • Login          │  │ • Upload Images  │  │ • Accept     │   │
│  │ • Profiles       │  │ • Categories     │  │ • Reject     │   │
│  │ • Roles/Perms    │  │ • Return Policy  │  │ • Counter    │   │
│  └──────────────────┘  └──────────────────┘  └──────────────┘   │
│                                                                   │
│  ┌──────────────────┐  ┌──────────────────┐  ┌──────────────┐   │
│  │ Payment Service  │  │  Code Service    │  │Dispute Service   │
│  │  (Port 3004)     │  │  (Port 3005)     │  │ (Port 3006)  │   │
│  │                  │  │                  │  │              │   │
│  │ • Paystack API   │  │ • Generate codes │  │ • Escalate   │   │
│  │ • Webhooks       │  │ • Verify codes   │  │ • Assign Mod │   │
│  │ • Fund Schedules │  │ • Expiry logic   │  │ • Resolve    │   │
│  │ • Refunds        │  │ • Hashing        │  │ • Fund split │   │
│  └──────────────────┘  └──────────────────┘  └──────────────┘   │
│                                                                   │
│  ┌──────────────────────────────────────┐                        │
│  │   Notification Service (Port 4000)   │                        │
│  │                                      │                        │
│  │ • Socket.io Gateway                  │                        │
│  │ • Real-time events                   │                        │
│  │ • Email dispatcher (Resend)          │                        │
│  │ • User connection tracking           │                        │
│  └──────────────────────────────────────┘                        │
│                                                                   │
└─────────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────────┐
│                    DATA PERSISTENCE LAYER                        │
├─────────────────────────────────────────────────────────────────┤
│                                                                   │
│  ┌──────────────────────────┐    ┌──────────────────────────┐   │
│  │   PostgreSQL DB          │    │    Redis Cache/Queue    │   │
│  │   (Port 5432)            │    │    (Port 6379)          │   │
│  │                          │    │                         │   │
│  │ • users                  │    │ • Socket.io adapter     │   │
│  │ • listings               │    │ • Job queue (Bull)      │   │
│  │ • offers                 │    │ • Session caching       │   │
│  │ • transactions           │    │ • Rate limiting         │   │
│  │ • exchange_codes         │    │                         │   │
│  │ • fund_schedules         │    │                         │   │
│  │ • disputes               │    │                         │   │
│  │ • categories             │    │                         │   │
│  └──────────────────────────┘    └──────────────────────────┘   │
│                                                                   │
│  ┌──────────────────────────────────────┐                        │
│  │    Firebase (External Services)      │                        │
│  │                                      │                        │
│  │ • Authentication (Firebase Auth)     │                        │
│  │ • File Storage (Firebase Storage)    │                        │
│  └──────────────────────────────────────┘                        │
│                                                                   │
│  ┌──────────────────────────────────────┐                        │
│  │    Paystack (Payment Gateway)        │                        │
│  │                                      │                        │
│  │ • Payment initialization             │                        │
│  │ • Webhook verification               │                        │
│  └──────────────────────────────────────┘                        │
│                                                                   │
│  ┌──────────────────────────────────────┐                        │
│  │    Resend (Email Service)            │                        │
│  │                                      │                        │
│  │ • Transactional emails               │                        │
│  │ • Notifications                      │                        │
│  └──────────────────────────────────────┘                        │
│                                                                   │
└─────────────────────────────────────────────────────────────────┘
```

---

## Service Communication Flow

### Purchase Transaction Sequence

```
1. OFFER CREATION
   User (web/mobile)
   └─→ POST /offers
       └─→ Offer Service creates offer
           ├─→ Emits socket event: "offer:received" → Seller
           └─→ Returns offer_id

2. OFFER ACCEPTANCE (by seller)
   Seller
   └─→ POST /offers/:id/accept
       └─→ Offer Service updates status
           └─→ Emits socket: "offer:accepted" → Buyer

3. PAYMENT INITIATION
   Buyer
   └─→ POST /payments/initiate
       └─→ Payment Service (3004)
           ├─→ Creates transaction (status: pending)
           ├─→ Calls Paystack API
           └─→ Returns authorization_url

4. PAYSTACK PAYMENT
   Buyer
   └─→ Completes payment on Paystack

5. PAYMENT VERIFICATION
   Paystack (webhook)
   └─→ POST /payments/verify/:reference
       └─→ Payment Service
           ├─→ Verifies with Paystack
           ├─→ Updates transaction (status: paid)
           ├─→ Calls POST /codes/generate
           │   └─→ Code Service
           │       ├─→ Generates buyer_code & seller_code
           │       ├─→ Stores hashed codes in DB
           │       └─→ Returns both codes
           ├─→ Creates fund_schedule (pending)
           └─→ Emits sockets: "payment:successful" to both parties

6. CODE INPUT (by seller)
   Seller
   └─→ POST /codes/verify
       └─→ Code Service
           ├─→ Validates buyer's code (hashed match)
           ├─→ Updates exchange_codes (seller_verified=true)
           ├─→ Checks if both_verified
           └─→ If seller_verified: Emits "code:verified"

7. FUND RELEASE (automatic on seller code verification)
   Code Service (via webhook)
   └─→ POST /payments/release-funds
       └─→ Payment Service
           ├─→ Updates fund_schedule (status: released)
           ├─→ Updates transaction (status: code_verified)
           └─→ Emits "funds:released" to seller

8. BUYER CONFIRMATION (optional, for receipt)
   Buyer
   └─→ POST /codes/verify
       └─→ Code Service validates seller's code
           └─→ Emits "transaction:completed"
```

### Dispute Resolution Sequence

```
1. DISPUTE CREATION
   Buyer/Seller
   └─→ POST /disputes
       └─→ Dispute Service (3006)
           ├─→ Assigns moderator (round-robin)
           ├─→ Updates transaction (status: disputed)
           └─→ Emits "dispute:created" → assigned moderator

2. MODERATOR REVIEW
   Moderator (web dashboard)
   └─→ GET /disputes/:id
       └─→ Dispute Service returns:
           ├─→ Dispute details
           ├─→ Transaction info
           ├─→ Listing + images
           ├─→ Payment receipt
           ├─→ Offer history
           └─→ Code exchange logs

3. EVIDENCE SUBMISSION
   Seller/Buyer
   └─→ PUT /disputes/:id/seller-evidence
       └─→ Dispute Service
           └─→ Updates dispute.seller_evidence

4. MODERATOR DECISION
   Moderator
   └─→ POST /disputes/:id/resolve
       └─→ Dispute Service
           ├─→ Records resolution
           ├─→ Based on resolution:
           │   ├─→ buyer_wins: mark for refund
           │   ├─→ seller_wins: release funds
           │   └─→ split_50_50: split funds
           ├─→ Updates fund_schedule
           ├─→ Updates transaction
           └─→ Emits "dispute:resolved" to both parties

5. FUND DISTRIBUTION
   Payment Service (via fund_schedule)
   └─→ Processes refund/release based on decision
       └─→ Emits "transaction:completed" or "refund:processed"
```

---

## Data Flow: Exchange Code Verification

```
SCENARIO: Seller inputs buyer's code to release funds

1. Seller receives buyer_code in notification/email
   └─→ Seller enters code in app

2. Frontend validates & calls:
   └─→ POST /codes/verify
       ├─ Body: {
       │   transaction_id: "xxx",
       │   code: "A1B2C3D4",
       │   verified_by: "seller"
       │ }
       └─→ Code Service processes

3. Code Service:
   ├─→ Fetches latest exchange_codes for transaction_id
   ├─→ Hashes input code (SHA256)
   ├─→ Compares hash against buyer_code_hash
   ├─→ If match:
   │   ├─→ Updates exchange_codes:
   │   │   ├─ seller_verified = true
   │   │   ├─ seller_verified_at = NOW()
   │   │   └─ used_at = NOW()
   │   ├─→ Checks if buyer_verified (already set from earlier?)
   │   └─→ Returns {verified: true, both_verified: true/false}
   └─→ Emits to Payment Service (via API call)

4. Payment Service receives verification:
   └─→ POST /payments/release-funds
       ├─→ Updates fund_schedule:
       │   ├─ status = "released"
       │   └─ released_at = NOW()
       ├─→ Updates transaction:
       │   └─ status = "code_verified"
       └─→ Emits socket: "funds:released" to seller

5. Seller receives notification:
   ├─→ Real-time Socket.io: "funds:released"
   ├─→ Email via Resend: "Funds released to your account"
   └─→ Dashboard shows fund in wallet/account
```

---

## Real-Time Event Streams

### Socket.io Namespaces & Events

```
/notifications (General user notifications)
├─ offer:received
│   └─ {offer_id, buyer_id, seller_id, offered_price, listing_title}
├─ offer:accepted
│   └─ {offer_id, seller_id}
├─ offer:rejected
│   └─ {offer_id}
├─ offer:countered
│   └─ {offer_id, new_price}
├─ payment:successful
│   └─ {transaction_id, buyer_id, seller_id, amount, buyer_code, seller_code}
├─ code:verified
│   └─ {transaction_id, verified_by, both_verified}
├─ funds:released
│   └─ {transaction_id, seller_id, amount}
├─ dispute:created
│   └─ {dispute_id, transaction_id, moderator_id}
├─ dispute:resolved
│   └─ {dispute_id, resolution, winner}
└─ transaction:completed
    └─ {transaction_id, status}

/moderation (Moderator events)
├─ dispute:assigned
│   └─ {dispute_id, transaction_id}
├─ dispute:evidence_updated
│   └─ {dispute_id, updated_by}
└─ moderator:action_needed
    └─ {action, dispute_count}
```

---

## Service Port Assignments

```
Frontend Layer
├─ Next.js (App Router)        :3000
└─ Notification Service        :4000 (Socket.io)

Microservices
├─ User Service                :3001
├─ Listing Service             :3002
├─ Offer Service               :3003
├─ Payment Service             :3004
├─ Code Service                :3005
└─ Dispute Service             :3006

Data Layer
├─ PostgreSQL                  :5432
└─ Redis                       :6379
```

---

## Error Handling & Resilience

### Service Failures
```
If Payment Service (3004) fails:
├─ Return 500 error to client
├─ Frontend shows: "Payment failed. Retrying..."
├─ Transaction remains in "pending" state
└─ Retry endpoint available

If Code Service (3005) fails:
├─ Funds remain in escrow (fund_schedule: pending)
├─ Notification Service retries email
└─ Moderator can manually verify codes if needed

If Notification Service (4000) fails:
├─ Socket.io client auto-reconnects
├─ Email sent via Resend as fallback
└─ Users check dashboard for missed updates
```

### Data Consistency
- Transactions are atomic (all-or-nothing)
- Exchange codes marked used immediately
- Fund schedules track release state
- Disputes lock transactions during investigation
- No partial state transitions possible

---

## Scalability Considerations

### Current (MVP)
- Single instance of each service
- PostgreSQL as bottleneck
- Redis for session sharing

### Phase 2 Scaling
```
Add multiple instances of each service
├─ Use load balancer (Nginx/HAProxy)
├─ PostgreSQL read replicas
├─ Redis Cluster for distributed caching
├─ Socket.io Redis Adapter for multi-node support
├─ Message queue (Bull/RabbitMQ) for async tasks
└─ CDN for static assets (images/videos)

Database optimization
├─ Indexing on frequently queried fields
├─ Materialized views for analytics
├─ Partition disputes/transactions by date
└─ Archive old completed transactions
```

---

## Security Layers

```
Application Level
├─ Firebase Auth for user authentication
├─ JWT tokens for service-to-service calls
├─ Role-based access control (RBAC) middleware
├─ Input validation on all endpoints
└─ Rate limiting (implement in Phase 2)

Transport Level
├─ HTTPS/TLS for all communications
├─ Socket.io auth tokens
└─ CORS restrictions

Data Level
├─ SHA256 hashing for exchange codes
├─ Password hashing via Firebase
├─ PII encryption at rest (implement in Phase 2)
└─ SQL injection prevention (parameterized queries)

Third-Party Level
├─ Paystack signature verification
├─ Firebase API key restrictions
├─ Resend API key rotation
└─ Webhook source validation
```

---

## Development Workflow

```
1. Start Docker services
   docker-compose up -d

2. Run migrations
   npm run db:migrate

3. Start all services
   npm run dev

4. Frontend accessible at
   http://localhost:3000

5. Logs available via
   turbo logs <service-name>

6. Testing
   npm run test

7. Build for production
   npm run build
```

---

## Deployment Architecture (Production)

```
┌─────────────────────────────────────────────────────┐
│              Frontend (Vercel)                       │
│  • Next.js build deployed via Git                   │
│  • Auto-scaling, CDN, SSL included                  │
│  • Environment variables configured                 │
└─────────────────────────────────────────────────────┘
                        ↓
┌─────────────────────────────────────────────────────┐
│         API Gateway (Railway/Render)                │
│  • Kong or custom Express middleware               │
│  • Routes requests to appropriate service           │
│  • Rate limiting & authentication                   │
└─────────────────────────────────────────────────────┘
                        ↓
┌─────────────────────────────────────────────────────┐
│     Microservices (Railway/Render containers)       │
│  • Each service auto-scales independently            │
│  • Health checks ensure reliability                  │
│  • Container orchestration with Docker              │
└─────────────────────────────────────────────────────┘
                        ↓
┌─────────────────────────────────────────────────────┐
│      PostgreSQL + Redis (Railway managed)           │
│  • Automated backups                                 │
│  • Read replicas for scaling                        │
│  • Monitoring & alerts                              │
└─────────────────────────────────────────────────────┘
```

---

## Performance Optimization Points

1. **Listing Browsing Feed**
   - Paginate with limit=20
   - Cache category filters (Redis)
   - Image lazy loading on frontend
   - Infinite scroll pagination

2. **Offer Negotiation**
   - WebSocket reduces latency
   - Counter-offer history computed client-side
   - Debounce state updates

3. **Payment Processing**
   - Webhook handles verification async
   - Fund release queued (no blocking)
   - Retry logic for failed Paystack calls

4. **Moderator Dashboard**
   - Real-time updates via Socket.io
   - Evidence cached client-side
   - Pagination for dispute queue

---

End of Architecture Documentation
