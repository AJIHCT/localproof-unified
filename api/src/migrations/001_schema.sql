-- LocalProof Unified Platform Schema
-- Run against PostgreSQL / Supabase

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Businesses
CREATE TABLE businesses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  slug VARCHAR(100) UNIQUE NOT NULL,
  address TEXT,
  city VARCHAR(100),
  state VARCHAR(2),
  zip VARCHAR(10),
  phone VARCHAR(20),
  latitude DECIMAL(10, 7) NOT NULL,
  longitude DECIMAL(10, 7) NOT NULL,
  checkin_radius_meters INT DEFAULT 150,
  google_place_id VARCHAR(255),
  google_review_url TEXT,
  website_url TEXT,
  logo_url TEXT,
  widget_key VARCHAR(64) UNIQUE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Users (customers)
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE,
  phone VARCHAR(20) UNIQUE,
  name VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255),
  avatar_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Admin users (business staff)
CREATE TABLE admins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID REFERENCES businesses(id) ON DELETE CASCADE,
  email VARCHAR(255) UNIQUE NOT NULL,
  name VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(20) DEFAULT 'admin',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Business-user enrollment
CREATE TABLE enrollments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  business_id UUID REFERENCES businesses(id) ON DELETE CASCADE,
  points_balance INT DEFAULT 0,
  total_points_earned INT DEFAULT 0,
  total_checkins INT DEFAULT 0,
  total_shares INT DEFAULT 0,
  enrolled_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, business_id)
);

-- Posts (content pushed by business)
CREATE TABLE posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID REFERENCES businesses(id) ON DELETE CASCADE,
  admin_id UUID REFERENCES admins(id) ON DELETE SET NULL,
  title VARCHAR(255) NOT NULL,
  body TEXT,
  image_url TEXT,
  post_type VARCHAR(50) DEFAULT 'general',
  share_points INT DEFAULT 25,
  is_active BOOLEAN DEFAULT true,
  total_shares INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Shares (tracks customer social shares)
CREATE TABLE shares (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  post_id UUID REFERENCES posts(id) ON DELETE CASCADE,
  business_id UUID REFERENCES businesses(id) ON DELETE CASCADE,
  platform VARCHAR(20) NOT NULL,
  points_awarded INT NOT NULL,
  shared_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, post_id, platform)
);

-- Check-ins (GPS verified visits)
CREATE TABLE checkins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  business_id UUID REFERENCES businesses(id) ON DELETE CASCADE,
  latitude DECIMAL(10, 7) NOT NULL,
  longitude DECIMAL(10, 7) NOT NULL,
  distance_meters DECIMAL(10, 2),
  photo_url TEXT,
  comment TEXT,
  rating INT CHECK (rating >= 1 AND rating <= 5),
  points_awarded INT NOT NULL DEFAULT 50,
  verified BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Points ledger (every point transaction)
CREATE TABLE points_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  business_id UUID REFERENCES businesses(id) ON DELETE CASCADE,
  amount INT NOT NULL,
  action VARCHAR(50) NOT NULL,
  reference_id UUID,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Rewards (configured by business)
CREATE TABLE rewards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID REFERENCES businesses(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  points_cost INT NOT NULL,
  reward_type VARCHAR(50) DEFAULT 'discount',
  is_active BOOLEAN DEFAULT true,
  total_redeemed INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Redemptions (customer reward claims)
CREATE TABLE redemptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  reward_id UUID REFERENCES rewards(id) ON DELETE CASCADE,
  business_id UUID REFERENCES businesses(id) ON DELETE CASCADE,
  points_spent INT NOT NULL,
  code VARCHAR(20) UNIQUE NOT NULL,
  status VARCHAR(20) DEFAULT 'active',
  redeemed_at TIMESTAMPTZ DEFAULT NOW(),
  used_at TIMESTAMPTZ
);

-- Reviews (tracking Google/Facebook reviews)
CREATE TABLE reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  business_id UUID REFERENCES businesses(id) ON DELETE CASCADE,
  platform VARCHAR(20) NOT NULL,
  points_awarded INT NOT NULL DEFAULT 50,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, business_id, platform)
);

-- Indexes for common queries
CREATE INDEX idx_posts_business ON posts(business_id, created_at DESC);
CREATE INDEX idx_shares_user ON shares(user_id, business_id);
CREATE INDEX idx_checkins_user ON checkins(user_id, business_id);
CREATE INDEX idx_checkins_business ON checkins(business_id, created_at DESC);
CREATE INDEX idx_points_user ON points_ledger(user_id, business_id);
CREATE INDEX idx_enrollments_user ON enrollments(user_id);
CREATE INDEX idx_enrollments_business ON enrollments(business_id);
CREATE INDEX idx_rewards_business ON rewards(business_id);
CREATE INDEX idx_redemptions_business ON redemptions(business_id);
