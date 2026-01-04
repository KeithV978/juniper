-- 007_create_fund_schedules_table.sql
CREATE TABLE fund_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id UUID NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  seller_id UUID NOT NULL REFERENCES users(id),
  amount DECIMAL(10, 2) NOT NULL,
  status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'released', 'refunded')),
  release_at TIMESTAMP NOT NULL,
  released_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_fund_schedules_transaction_id ON fund_schedules(transaction_id);
CREATE INDEX idx_fund_schedules_seller_id ON fund_schedules(seller_id);
CREATE INDEX idx_fund_schedules_status ON fund_schedules(status);
CREATE INDEX idx_fund_schedules_release_at ON fund_schedules(release_at);
