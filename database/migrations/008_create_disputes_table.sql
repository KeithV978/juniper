-- 008_create_disputes_table.sql
CREATE TABLE disputes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id UUID NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  initiated_by UUID NOT NULL REFERENCES users(id),
  moderator_id UUID REFERENCES users(id),
  status VARCHAR(50) DEFAULT 'open' CHECK (status IN ('open', 'in_review', 'resolved', 'closed')),
  reason TEXT NOT NULL,
  buyer_evidence TEXT,
  seller_evidence TEXT,
  resolution VARCHAR(50) CHECK (resolution IN ('buyer_wins', 'seller_wins', 'split_50_50')),
  moderator_notes TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  resolved_at TIMESTAMP
);

CREATE INDEX idx_disputes_transaction_id ON disputes(transaction_id);
CREATE INDEX idx_disputes_moderator_id ON disputes(moderator_id);
CREATE INDEX idx_disputes_status ON disputes(status);
CREATE INDEX idx_disputes_initiated_by ON disputes(initiated_by);
