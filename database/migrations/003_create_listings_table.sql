-- 003_create_listings_table.sql
CREATE TABLE listings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  category_id UUID NOT NULL REFERENCES categories(id),
  price DECIMAL(10, 2) NOT NULL,
  quantity INTEGER DEFAULT 1,
  is_negotiable BOOLEAN DEFAULT FALSE,
  image_urls TEXT[] DEFAULT ARRAY[]::TEXT[],
  video_url VARCHAR(512),
  status VARCHAR(50) DEFAULT 'draft' CHECK (status IN ('active', 'sold', 'draft', 'inactive')),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_listings_seller_id ON listings(seller_id);
CREATE INDEX idx_listings_category_id ON listings(category_id);
CREATE INDEX idx_listings_status ON listings(status);
