// User types
export interface User {
  id: string;
  firebase_uid: string;
  email: string;
  phone?: string;
  username: string;
  avatar_url?: string;
  role: 'user' | 'moderator' | 'admin';
  permissions?: string[];
  created_at: Date;
  updated_at: Date;
}

// Listing types
export interface Category {
  id: string;
  name: string;
  return_policy_days: number;
  description?: string;
}

export interface Listing {
  id: string;
  seller_id: string;
  title: string;
  description: string;
  category_id: string;
  price: number;
  quantity: number;
  is_negotiable: boolean;
  image_urls: string[];
  video_url?: string;
  status: 'active' | 'sold' | 'draft' | 'inactive';
  created_at: Date;
  updated_at: Date;
}

// Offer types
export type OfferStatus = 'pending' | 'accepted' | 'rejected' | 'countered' | 'expired';

export interface Offer {
  id: string;
  listing_id: string;
  buyer_id: string;
  seller_id: string;
  offered_price: number;
  status: OfferStatus;
  counter_history: OfferCounter[];
  created_at: Date;
  updated_at: Date;
  expires_at: Date;
}

export interface OfferCounter {
  offered_by_id: string;
  offered_price: number;
  status: 'pending' | 'accepted' | 'rejected';
  created_at: Date;
}

// Transaction types
export type TransactionStatus = 'pending' | 'paid' | 'code_verified' | 'completed' | 'disputed' | 'refunded';

export interface Transaction {
  id: string;
  offer_id: string;
  buyer_id: string;
  seller_id: string;
  listing_id: string;
  amount: number;
  status: TransactionStatus;
  paystack_reference?: string;
  created_at: Date;
  updated_at: Date;
}

// Exchange Code types
export interface ExchangeCode {
  id: string;
  transaction_id: string;
  buyer_code: string;
  seller_code: string;
  buyer_code_hash: string;
  seller_code_hash: string;
  is_refund: boolean;
  seller_verified: boolean;
  seller_verified_at?: Date;
  buyer_verified: boolean;
  buyer_verified_at?: Date;
  used_at?: Date;
  expires_at: Date;
  created_at: Date;
}

// Fund Schedule types
export interface FundSchedule {
  id: string;
  transaction_id: string;
  seller_id: string;
  amount: number;
  status: 'pending' | 'released' | 'refunded';
  release_at: Date;
  released_at?: Date;
  created_at: Date;
}

// Dispute types
export type DisputeStatus = 'open' | 'in_review' | 'resolved' | 'closed';
export type DisputeResolution = 'buyer_wins' | 'seller_wins' | 'split_50_50';

export interface Dispute {
  id: string;
  transaction_id: string;
  initiated_by: string;
  moderator_id?: string;
  status: DisputeStatus;
  reason: string;
  buyer_evidence?: string;
  seller_evidence?: string;
  resolution?: DisputeResolution;
  moderator_notes?: string;
  created_at: Date;
  updated_at: Date;
  resolved_at?: Date;
}

// API Response types
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

// Socket.io events
export interface OfferNotification {
  offer_id: string;
  buyer_id: string;
  seller_id: string;
  offered_price: number;
  listing_title: string;
}

export interface PaymentNotification {
  transaction_id: string;
  buyer_id: string;
  seller_id: string;
  amount: number;
  status: 'successful' | 'pending' | 'failed';
}

export interface CodeNotification {
  transaction_id: string;
  recipient_id: string;
  code: string;
  is_refund: boolean;
}

export interface DisputeNotification {
  dispute_id: string;
  transaction_id: string;
  status: DisputeStatus;
  moderator_id?: string;
}
