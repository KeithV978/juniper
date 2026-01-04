-- 002_create_categories_table.sql
CREATE TABLE categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL UNIQUE,
  return_policy_days INTEGER DEFAULT 14,
  description TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

INSERT INTO categories (name, return_policy_days, description) VALUES
  ('Electronics', 30, 'Electronic items and gadgets'),
  ('Fashion', 14, 'Clothing, shoes, and accessories'),
  ('Books', 7, 'Physical and digital books'),
  ('Services', 0, 'Services (non-returnable)'),
  ('Home & Garden', 14, 'Furniture and home items'),
  ('Sports', 14, 'Sports equipment and gear');
