-- 006_create_exchange_codes_table.sql
CREATE TABLE exchange_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id UUID NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  buyer_code VARCHAR(8) NOT NULL UNIQUE,
  seller_code VARCHAR(8) NOT NULL UNIQUE,
  buyer_code_hash VARCHAR(255) NOT NULL,
  seller_code_hash VARCHAR(255) NOT NULL,
  is_refund BOOLEAN DEFAULT FALSE,
  seller_verified BOOLEAN DEFAULT FALSE,
  seller_verified_at TIMESTAMP,
  buyer_verified BOOLEAN DEFAULT FALSE,
  buyer_verified_at TIMESTAMP,
  used_at TIMESTAMP,
  expires_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_exchange_codes_transaction_id ON exchange_codes(transaction_id);
CREATE INDEX idx_exchange_codes_expires_at ON exchange_codes(expires_at);
CREATE INDEX idx_exchange_codes_seller_verified ON exchange_codes(seller_verified);
