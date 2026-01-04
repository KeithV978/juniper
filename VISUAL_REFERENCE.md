# Visual Reference & Checklists

## ✅ Implementation Checklist

### Backend Services
- [x] User Service (3001) - Firebase Auth, JWT, profiles, roles
- [x] Listing Service (3002) - CRUD, Firebase Storage upload, categories
- [x] Offer Service (3003) - Negotiations, counter-offers, Socket.io
- [x] Payment Service (3004) - Paystack integration, fund schedules
- [x] Code Service (3005) - Generate, validate, hash, expire codes
- [x] Dispute Service (3006) - Escalation, moderator assignment, resolution
- [x] Notification Service (4000) - Socket.io gateway, Resend emails

### Database
- [x] Users table
- [x] Categories table
- [x] Listings table
- [x] Offers table
- [x] Transactions table
- [x] Exchange codes table
- [x] Fund schedules table
- [x] Disputes table
- [x] Indices & constraints

### Infrastructure
- [x] Docker Compose (PostgreSQL + Redis)
- [x] Turborepo configuration
- [x] Environment setup (.env template)
- [x] Database migrations & seed scripts
- [x] Shared types package

### Frontend Foundation
- [x] Next.js 14 setup
- [x] Tailwind CSS configuration
- [x] Redux store (auth, offers, notifications)
- [x] React Query setup
- [x] Firebase SDK integration
- [x] Socket.io client context
- [x] API client with authentication
- [x] Home page placeholder

### Documentation
- [x] README with quick start
- [x] GETTING_STARTED guide
- [x] ARCHITECTURE documentation
- [x] QUICK_REFERENCE (APIs & workflows)
- [x] IMPLEMENTATION_SUMMARY
- [ ] API OpenAPI/Swagger docs (Phase 2)

### Frontend Pages (To Do)
- [ ] Authentication (Register, Login, Forgot Password)
- [ ] Feed (Vertical scroll, TikTok-style)
- [ ] Listing Detail (View item, make offer)
- [ ] Listing Create (Upload images, categories)
- [ ] Offer Widget (Negotiate, view history)
- [ ] Code Exchange (Enter buyer/seller code)
- [ ] Moderator Dashboard (Dispute queue, resolution)
- [ ] User Profile (Account settings, listings)

### Mobile (To Do)
- [ ] Capacitor configuration
- [ ] App icon & splash screen
- [ ] iOS build setup
- [ ] Android build setup
- [ ] Test on emulator
- [ ] EAS Build configuration (optional)

---

## 🎨 User Flows (Visual)

### Purchase Flow
```
┌─────────────────────────────────────────────────────────────┐
│                    PURCHASE FLOW                             │
├─────────────────────────────────────────────────────────────┤
│                                                               │
│  BUYER                          SELLER                        │
│  ─────────────────────────────────────────────────────────   │
│                                                               │
│  1. Browse listings                                           │
│     └─ Sees list of items in feed                            │
│                                                               │
│  2. View listing detail                                       │
│     └─ Can see images, category, seller info                │
│                                                               │
│  3. Make offer                                                │
│     └─ Submit initial price                                 │
│        └─ SELLER NOTIFIED                                    │
│           └─ Seller decides: Accept/Reject/Counter          │
│                                                               │
│  4. Negotiate (if countered)                    ┌─ Counter  │
│     └─ Can counter-counter                       │ offer    │
│        └─ Loop until agreement                   │ back     │
│                                                   │          │
│  5. BUYER PAYS                                    │          │
│     └─ Redirected to Paystack                    │          │
│     └─ Completes payment                         │          │
│     └─ Receives buyer_code (A1B2C3D4)           │          │
│        └─ SELLER NOTIFIED                        │          │
│           └─ Seller receives seller_code         │          │
│                                                   │          │
│  6. SELLER CONFIRMS                              │          │
│     └─ Seller inputs buyer_code                  │          │
│     └─ Code verified ──→ FUNDS RELEASED!         │          │
│                                                   │          │
│  7. ITEM EXCHANGE                                │          │
│     └─ Buyer & Seller exchange items & codes    │          │
│        └─ Both confirm receipt                   │          │
│           └─ Transaction complete                │          │
│                                                   │          │
└─────────────────────────────────────────────────────────────┘
```

### Negotiation Example
```
Initial Offer
Buyer: "I offer ₦5,000" 
  ↓
Seller Counter: "I want ₦7,500"
  ↓
Buyer Counter: "₦6,000?"
  ↓
Seller Counter: "₦6,500 final"
  ↓
Buyer: ✅ ACCEPT
  ↓
Both parties see full history of offers
  ↓
Proceed to payment at ₦6,500
```

### Dispute Resolution Flow
```
Transaction Disputed
     ↓
Moderator Auto-Assigned (round-robin)
     ↓
Moderator Sees:
├─ Listing details + images
├─ Offer history (all counter-offers)
├─ Payment receipt
├─ Code exchange logs
├─ Buyer claim + evidence
└─ Seller response + evidence
     ↓
Moderator Decides:
├─ Buyer Wins (₦6,500 refunded to buyer, seller keeps ₦0)
├─ Seller Wins (₦6,500 released to seller, buyer keeps ₦0)
└─ 50-50 Split (₦3,250 to buyer, ₦3,250 to seller)
     ↓
Both parties notified of decision
     ↓
Funds processed automatically
```

---

## 💾 Database Schema (Text Representation)

```
USERS
├─ id (UUID)
├─ firebase_uid (string, unique)
├─ email (string, unique)
├─ phone (string, optional)
├─ username (string, unique)
├─ avatar_url (string, optional)
├─ role (enum: user | moderator | admin)
├─ permissions (array of strings)
├─ created_at (timestamp)
└─ updated_at (timestamp)

CATEGORIES
├─ id (UUID)
├─ name (string, unique)
├─ return_policy_days (integer)
└─ description (text, optional)

LISTINGS
├─ id (UUID)
├─ seller_id (FK → users.id)
├─ title (string)
├─ description (text)
├─ category_id (FK → categories.id)
├─ price (decimal)
├─ quantity (integer)
├─ is_negotiable (boolean)
├─ image_urls (array of strings)
├─ video_url (string, optional)
├─ status (enum: active | sold | draft | inactive)
├─ created_at (timestamp)
└─ updated_at (timestamp)

OFFERS
├─ id (UUID)
├─ listing_id (FK → listings.id)
├─ buyer_id (FK → users.id)
├─ seller_id (FK → users.id)
├─ offered_price (decimal)
├─ status (enum: pending | accepted | rejected | countered | expired)
├─ counter_history (JSON array)
├─ created_at (timestamp)
├─ updated_at (timestamp)
└─ expires_at (timestamp)

TRANSACTIONS
├─ id (UUID)
├─ offer_id (FK → offers.id)
├─ buyer_id (FK → users.id)
├─ seller_id (FK → users.id)
├─ listing_id (FK → listings.id)
├─ amount (decimal)
├─ status (enum: pending | paid | code_verified | completed | disputed | refunded)
├─ paystack_reference (string, optional)
├─ created_at (timestamp)
└─ updated_at (timestamp)

EXCHANGE_CODES
├─ id (UUID)
├─ transaction_id (FK → transactions.id)
├─ buyer_code (string, unique) ← e.g., "A1B2C3D4"
├─ seller_code (string, unique) ← e.g., "X9Y8Z7W6"
├─ buyer_code_hash (string) ← SHA256 hash
├─ seller_code_hash (string) ← SHA256 hash
├─ is_refund (boolean)
├─ seller_verified (boolean)
├─ seller_verified_at (timestamp, optional)
├─ buyer_verified (boolean)
├─ buyer_verified_at (timestamp, optional)
├─ used_at (timestamp, optional)
├─ expires_at (timestamp)
└─ created_at (timestamp)

FUND_SCHEDULES
├─ id (UUID)
├─ transaction_id (FK → transactions.id)
├─ seller_id (FK → users.id)
├─ amount (decimal)
├─ status (enum: pending | released | refunded)
├─ release_at (timestamp) ← When funds should/were released
├─ released_at (timestamp, optional)
└─ created_at (timestamp)

DISPUTES
├─ id (UUID)
├─ transaction_id (FK → transactions.id)
├─ initiated_by (FK → users.id)
├─ moderator_id (FK → users.id, optional)
├─ status (enum: open | in_review | resolved | closed)
├─ reason (text)
├─ buyer_evidence (text, optional) ← URL or description
├─ seller_evidence (text, optional) ← URL or description
├─ resolution (enum: buyer_wins | seller_wins | split_50_50, optional)
├─ moderator_notes (text, optional)
├─ created_at (timestamp)
├─ updated_at (timestamp)
└─ resolved_at (timestamp, optional)
```

---

## 📊 Service Dependencies

```
FRONTEND
├─ Calls User Service (3001)
├─ Calls Listing Service (3002)
├─ Calls Offer Service (3003)
├─ Calls Payment Service (3004)
├─ Calls Code Service (3005)
├─ Calls Dispute Service (3006)
└─ Listens to Notification Service (4000) via Socket.io

USER SERVICE (3001)
├─ Connects to: Firebase Auth, PostgreSQL
└─ Called by: Frontend, other services for permission checks

LISTING SERVICE (3002)
├─ Connects to: Firebase Storage, PostgreSQL
└─ Called by: Frontend, Offer Service (to get listing details)

OFFER SERVICE (3003)
├─ Connects to: PostgreSQL, Socket.io
├─ Calls: Listing Service (get details)
└─ Called by: Frontend, Payment Service

PAYMENT SERVICE (3004)
├─ Connects to: PostgreSQL, Paystack API
├─ Calls: Code Service (generate codes), Fund scheduler
└─ Called by: Frontend

CODE SERVICE (3005)
├─ Connects to: PostgreSQL
└─ Called by: Payment Service, Frontend, Dispute Service

DISPUTE SERVICE (3006)
├─ Connects to: PostgreSQL
├─ Calls: Code Service (verify codes), Payment Service (process refunds)
└─ Called by: Frontend

NOTIFICATION SERVICE (4000)
├─ Connects to: PostgreSQL, Resend API, Socket.io
├─ Listens to: All other services via webhooks/events
└─ Calls: Frontend (via Socket.io), Email service
```

---

## 🔄 Transaction State Machine

```
OFFER STATES
├─ pending (initial state)
├─ accepted → can proceed to payment
├─ rejected → end state
├─ countered → back to pending for buyer
└─ expired (after 7 days)

TRANSACTION STATES
├─ pending (initial, created when offer accepted)
├─ paid (after Paystack webhook)
├─ code_verified (after seller inputs buyer's code)
├─ completed (transaction finished, buyer confirms receipt)
├─ disputed (escalated by buyer/seller)
└─ refunded (after dispute resolution or refund request)

CODE VERIFICATION STATES
├─ Generated (both codes exist, seller_verified=false, buyer_verified=false)
├─ Seller Verified (seller inputs buyer's code, seller_verified=true)
├─ Buyer Verified (buyer inputs seller's code, buyer_verified=true)
├─ Both Verified (both=true, used_at=NOW())
└─ Expired (if expires_at < NOW())

DISPUTE STATES
├─ open (initial, waiting for moderator review)
├─ in_review (moderator reviewing evidence)
├─ resolved (moderator made decision)
└─ closed (funds processed, case finalized)
```

---

## 📞 Key Endpoints to Test

### Registration Flow
```
POST /auth/register → get token
GET /users/me → verify user

Expected: { user: { id, email, username, role: 'user', ... }, token }
```

### Listing Flow
```
POST /listings → create listing with images
GET /listings → browse
GET /listings/:id → view details

Expected: listing objects with image URLs from Firebase Storage
```

### Offer Flow
```
POST /offers → create offer
GET /offers/:id → view offer details
POST /offers/:id/accept → seller accepts
POST /offers/:id/counter → seller sends counter-offer

Expected: offers with counter_history tracking
Socket.io events: "offer:received", "offer:accepted", "offer:countered"
```

### Payment Flow
```
POST /payments/initiate → get Paystack authorization_url
[User completes Paystack payment]
POST /payments/verify/:reference → verify & generate codes

Expected: codes generated, fund_schedule created
Socket.io events: "payment:successful", codes sent
```

### Code Flow
```
POST /codes/verify → seller inputs buyer's code
GET /codes/:id/status → check verification status

Expected: seller_verified=true, fund_schedule updated
Socket.io events: "code:verified", "funds:released"
```

### Dispute Flow
```
POST /disputes → create dispute
GET /disputes/:id → view with transaction evidence
PUT /disputes/:id/seller-evidence → add evidence
POST /disputes/:id/resolve → moderator decides

Expected: resolution processed, funds distributed
Socket.io events: "dispute:created", "dispute:resolved"
```

---

## 🚀 Development Commands

```bash
# Install all dependencies
npm install

# Start Docker containers
docker-compose up -d

# Run database migrations
npm run db:migrate

# Start all services (watch mode)
npm run dev

# Build all packages
npm run build

# Run linting
npm run lint

# Stop Docker containers
docker-compose down

# View logs
docker-compose logs postgres
docker-compose logs redis

# Connect to database
docker exec -it ump_postgres psql -U ump_user -d ump_db
```

---

## 🎯 Frontend Components to Build (Priority Order)

### Phase 1: MVP Core
1. **Auth Pages** (most critical)
   - Register page
   - Login page
   - Password reset

2. **Feed Page** (TikTok-style vertical scroll)
   - Vertical scrolling listings
   - "Make Offer" button on each card
   - Filter by category

3. **Listing Detail Page**
   - Image carousel
   - Item details (category, price, negotiable flag)
   - Seller info
   - "Make Offer" form

4. **Offer Widget/Modal**
   - Show current offer status
   - Counter-offer input
   - Accept/Reject buttons
   - Counter history

5. **Code Exchange Page**
   - Buyer: Show buyer_code to seller
   - Seller: Input field for buyer's code
   - Status: verified / pending / expired

6. **Moderator Dashboard**
   - Dispute queue (list)
   - Dispute detail (evidence gallery)
   - Resolution form
   - Confirmation dialog

7. **User Profile Page**
   - Account settings
   - My listings
   - Transaction history
   - Seller rating

### Phase 2: Enhancements
- Search & advanced filters
- Chat/messaging
- User reviews
- Wishlist
- Ratings & reputation

---

## 📊 File Organization Reference

```
src/
├── app/
│   ├── layout.tsx              ✅ Root layout
│   ├── page.tsx                ✅ Home page
│   ├── (auth)/
│   │   ├── login/page.tsx       ⏳ To build
│   │   ├── register/page.tsx    ⏳ To build
│   │   └── forgot-password/...  ⏳ To build
│   ├── feed/page.tsx            ⏳ To build (main feed)
│   ├── listings/
│   │   ├── [id]/page.tsx        ⏳ To build (detail)
│   │   └── create/page.tsx      ⏳ To build
│   ├── offers/[id]/page.tsx     ⏳ To build
│   ├── codes/exchange/page.tsx  ⏳ To build
│   ├── moderator/
│   │   ├── disputes/page.tsx    ⏳ To build (queue)
│   │   └── disputes/[id]/...    ⏳ To build (detail)
│   └── profile/page.tsx         ⏳ To build
│
├── components/
│   ├── providers.tsx            ✅ Redux + Query + Socket
│   ├── layout/
│   │   ├── Header.tsx           ⏳ To build
│   │   ├── Navigation.tsx       ⏳ To build (mobile bottom nav)
│   │   └── Sidebar.tsx          ⏳ To build (desktop)
│   ├── offer/
│   │   ├── OfferWidget.tsx      ⏳ To build
│   │   └── OfferHistory.tsx     ⏳ To build
│   ├── listing/
│   │   ├── ListingCard.tsx      ⏳ To build
│   │   └── ImageCarousel.tsx    ⏳ To build
│   ├── code/
│   │   ├── CodeExchange.tsx     ⏳ To build
│   │   └── CodeDisplay.tsx      ⏳ To build
│   ├── dispute/
│   │   ├── DisputeQueue.tsx     ⏳ To build
│   │   ├── EvidenceGallery.tsx  ⏳ To build
│   │   └── ResolutionForm.tsx   ⏳ To build
│   └── common/
│       ├── Button.tsx           ⏳ To build
│       ├── Modal.tsx            ⏳ To build
│       └── Loader.tsx           ⏳ To build
│
├── store/
│   ├── index.ts                 ✅ Store config
│   └── slices/
│       ├── authSlice.ts         ✅ Auth state
│       ├── offerSlice.ts        ✅ Offers state
│       └── notificationSlice.ts ✅ Notifications state
│
├── lib/
│   ├── api.ts                   ✅ API client
│   ├── firebase.ts              ✅ Firebase config
│   └── socket.tsx               ✅ Socket.io context
│
├── hooks/
│   ├── useAuth.ts               ⏳ To build
│   ├── useSocket.ts             ⏳ To build
│   └── useApi.ts                ⏳ To build
│
└── types/
    └── index.ts                 (use @ump/shared instead)
```

---

## ✨ Success Metrics

- [x] 7 services deployed and tested
- [x] Database migrations run successfully
- [x] All APIs respond to requests
- [x] Socket.io connections working
- [x] Transaction flows documented
- [ ] Frontend pages 100% built
- [ ] End-to-end testing complete
- [ ] Mobile app built & tested
- [ ] Production deployment complete

---

## 💬 Next Step

**Start building the frontend pages!** All backend is ready.

Begin with the Auth pages, then move to Feed, Listing Detail, and Offer Widget.

Good luck! 🚀

