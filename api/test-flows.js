/**
 * End-to-end test of all core LocalProof API flows.
 * Run: node test-flows.js
 */
const crypto = require('crypto');

const API = 'http://localhost:3001/api';
const UNIQUE = crypto.randomBytes(4).toString('hex');

async function request(method, path, body, token) {
  const opts = {
    method,
    headers: { 'Content-Type': 'application/json' },
  };
  if (token) opts.headers['Authorization'] = `Bearer ${token}`;
  if (body) opts.body = JSON.stringify(body);

  const res = await fetch(`${API}${path}`, opts);
  const text = await res.text();
  let json;
  try { json = JSON.parse(text); } catch { json = text; }
  return { status: res.status, data: json };
}

function assert(condition, msg) {
  if (!condition) throw new Error(`ASSERTION FAILED: ${msg}`);
}

let passed = 0;
let failed = 0;
const failures = [];

async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    failed++;
    failures.push({ name, error: err.message });
    console.log(`  ✗ ${name}`);
    console.log(`    ${err.message}`);
  }
}

(async () => {
  console.log('\n=== LocalProof API End-to-End Tests ===\n');

  // Shared state across tests
  let customerToken, customerId;
  let adminToken, adminId, businessId, widgetKey;
  let postId, shareId, checkinId;

  // ─── 1. BUSINESS + ADMIN SETUP ───
  // We need a business + admin first. Use seed data or create via Supabase directly.
  // Let's check if seed data exists first, then create fresh if needed.

  console.log('--- Setup: Business + Admin ---');

  await test('Seed business exists or create one', async () => {
    // Try to find existing seeded business
    const { status, data } = await request('GET', '/businesses/slug/jenkins-ford-lincoln');
    if (status === 200 && data.id) {
      businessId = data.id;
      console.log(`    Using existing business: ${businessId}`);
    } else {
      // Create via Supabase directly since there's no public business creation endpoint
      const { createClient } = require('@supabase/supabase-js');
      require('dotenv').config();
      const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);

      const wk = 'test_' + crypto.randomBytes(16).toString('hex');
      const { data: biz, error } = await supabase
        .from('businesses')
        .upsert({
          name: 'Test Dealership ' + UNIQUE,
          slug: 'test-dealer-' + UNIQUE,
          address: '123 Main St',
          city: 'Crystal River',
          state: 'FL',
          zip: '34428',
          phone: '(352) 555-0100',
          latitude: 28.9197,
          longitude: -82.5924,
          checkin_radius_meters: 150,
          widget_key: wk,
        }, { onConflict: 'slug' })
        .select()
        .single();
      assert(!error, `Create business failed: ${error?.message}`);
      businessId = biz.id;
      widgetKey = wk;
      console.log(`    Created business: ${businessId}`);
    }
    assert(businessId, 'No business ID');
  });

  await test('Fetch business widgetKey for later', async () => {
    // Get widget key via direct Supabase query
    const { createClient } = require('@supabase/supabase-js');
    require('dotenv').config();
    const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);
    const { data } = await supabase.from('businesses').select('widget_key').eq('id', businessId).single();
    widgetKey = data.widget_key;
    assert(widgetKey, 'No widget key found');
    console.log(`    Widget key: ${widgetKey}`);
  });

  await test('Admin login or create admin', async () => {
    // Try seeded admin first
    let { status, data } = await request('POST', '/auth/admin/login', {
      email: 'admin@jenkinsford.com',
      password: 'admin123',
    });

    if (status === 200 && data.token) {
      adminToken = data.token;
      adminId = data.admin.id;
      // The seeded admin might be for a different business — update businessId to match
      if (data.admin.business_id) businessId = data.admin.business_id;
      console.log(`    Logged in as seeded admin`);
    } else {
      // Create admin via Supabase
      const bcrypt = require('bcryptjs');
      const { createClient } = require('@supabase/supabase-js');
      require('dotenv').config();
      const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);

      const hash = await bcrypt.hash('testpass123', 10);
      const email = `admin-${UNIQUE}@test.com`;
      const { data: adm, error } = await supabase
        .from('admins')
        .upsert({
          business_id: businessId,
          email,
          name: 'Test Admin',
          password_hash: hash,
          role: 'admin',
        }, { onConflict: 'email' })
        .select()
        .single();
      assert(!error, `Create admin failed: ${error?.message}`);

      const loginRes = await request('POST', '/auth/admin/login', { email, password: 'testpass123' });
      assert(loginRes.status === 200, `Admin login failed: ${JSON.stringify(loginRes.data)}`);
      adminToken = loginRes.data.token;
      adminId = loginRes.data.admin.id;
      console.log(`    Created + logged in as new admin`);
    }
    assert(adminToken, 'No admin token');
  });

  // Re-fetch business widget key now that businessId might have changed
  await test('Re-confirm widgetKey for final businessId', async () => {
    const { createClient } = require('@supabase/supabase-js');
    require('dotenv').config();
    const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);
    const { data } = await supabase.from('businesses').select('widget_key').eq('id', businessId).single();
    widgetKey = data.widget_key;
    assert(widgetKey, 'No widget key');
  });

  // ─── 2. CUSTOMER REGISTRATION ───
  console.log('\n--- Flow 1: Customer Registration ---');

  await test('Register new customer', async () => {
    const { status, data } = await request('POST', '/auth/register', {
      email: `customer-${UNIQUE}@test.com`,
      name: 'Test Customer',
      password: 'testpass123',
      businessId,
    });
    assert(status === 201, `Expected 201, got ${status}: ${JSON.stringify(data)}`);
    assert(data.token, 'No token returned');
    assert(data.user.id, 'No user ID');
    customerToken = data.token;
    customerId = data.user.id;
  });

  await test('GET /auth/me returns customer', async () => {
    const { status, data } = await request('GET', '/auth/me', null, customerToken);
    assert(status === 200, `Expected 200, got ${status}`);
    assert(data.role === 'customer', `Expected role=customer, got ${data.role}`);
    assert(data.name === 'Test Customer', `Name mismatch: ${data.name}`);
  });

  await test('Duplicate registration returns 409', async () => {
    const { status } = await request('POST', '/auth/register', {
      email: `customer-${UNIQUE}@test.com`,
      name: 'Dupe',
      password: 'testpass123',
    });
    assert(status === 409, `Expected 409, got ${status}`);
  });

  // ─── 3. CREATE POST ───
  console.log('\n--- Flow 2: Create Post (Admin) ---');

  await test('Admin creates a post', async () => {
    const { status, data } = await request('POST', '/posts', {
      title: `Test Post ${UNIQUE}`,
      body: 'Come visit us today!',
      postType: 'general',
      sharePoints: 25,
    }, adminToken);
    assert(status === 201, `Expected 201, got ${status}: ${JSON.stringify(data)}`);
    assert(data.id, 'No post ID');
    postId = data.id;
  });

  await test('Customer can see post in feed', async () => {
    const { status, data } = await request('GET', `/posts/${businessId}`, null, customerToken);
    assert(status === 200, `Expected 200, got ${status}`);
    assert(Array.isArray(data), 'Expected array');
    const found = data.find(p => p.id === postId);
    assert(found, 'Created post not found in feed');
  });

  // ─── 4. RECORD SHARE ───
  console.log('\n--- Flow 3: Record Share ---');

  await test('Customer shares post on Facebook', async () => {
    const { status, data } = await request('POST', '/shares', {
      postId,
      platform: 'facebook',
    }, customerToken);
    assert(status === 201, `Expected 201, got ${status}: ${JSON.stringify(data)}`);
    assert(data.id, 'No share ID');
    assert(data.points_awarded === 25, `Expected 25 points, got ${data.points_awarded}`);
    shareId = data.id;
  });

  await test('Duplicate share returns 409', async () => {
    const { status } = await request('POST', '/shares', {
      postId,
      platform: 'facebook',
    }, customerToken);
    assert(status === 409, `Expected 409, got ${status}`);
  });

  await test('Customer shares on different platform succeeds', async () => {
    const { status, data } = await request('POST', '/shares', {
      postId,
      platform: 'x',
    }, customerToken);
    assert(status === 201, `Expected 201, got ${status}: ${JSON.stringify(data)}`);
  });

  await test('My shares returns history', async () => {
    const { status, data } = await request('GET', `/shares/my/${businessId}`, null, customerToken);
    assert(status === 200, `Expected 200, got ${status}`);
    assert(data.length >= 2, `Expected ≥2 shares, got ${data.length}`);
  });

  // ─── 5. GPS CHECK-IN ───
  console.log('\n--- Flow 4: GPS Check-in ---');

  await test('Check-in within radius succeeds', async () => {
    const { status, data } = await request('POST', '/checkins', {
      businessId,
      latitude: 28.9198,    // ~10m from business
      longitude: -82.5925,
      comment: 'Great visit!',
      rating: 5,
    }, customerToken);
    assert(status === 201, `Expected 201, got ${status}: ${JSON.stringify(data)}`);
    assert(data.id, 'No checkin ID');
    assert(data.verified === true, 'Not verified');
    assert(data.points_awarded === 50, `Expected 50 points, got ${data.points_awarded}`);
    checkinId = data.id;
  });

  await test('Check-in outside radius fails', async () => {
    const { status, data } = await request('POST', '/checkins', {
      businessId,
      latitude: 29.0000,   // ~9km away
      longitude: -82.5924,
    }, customerToken);
    assert(status === 400, `Expected 400, got ${status}`);
    assert(data.error.includes('Too far'), `Expected "Too far" error, got: ${data.error}`);
  });

  await test('Second check-in same day awards 0 points', async () => {
    const { status, data } = await request('POST', '/checkins', {
      businessId,
      latitude: 28.9197,
      longitude: -82.5924,
    }, customerToken);
    assert(status === 201, `Expected 201, got ${status}: ${JSON.stringify(data)}`);
    assert(data.points_awarded === 0, `Expected 0 points (daily cap), got ${data.points_awarded}`);
    assert(data.already_checked_in_today === true, 'Should indicate already checked in');
  });

  await test('My check-in history', async () => {
    const { status, data } = await request('GET', `/checkins/my/${businessId}`, null, customerToken);
    assert(status === 200, `Expected 200, got ${status}`);
    assert(data.length >= 2, `Expected ≥2 checkins, got ${data.length}`);
  });

  await test('Admin sees business check-ins', async () => {
    const { status, data } = await request('GET', `/checkins/business/${businessId}`, null, adminToken);
    assert(status === 200, `Expected 200, got ${status}`);
    assert(data.length >= 1, 'No checkins for admin');
  });

  // ─── 6. POINTS BALANCE ───
  console.log('\n--- Flow 5: Points Balance ---');

  await test('Points balance reflects earned points', async () => {
    const { status, data } = await request('GET', `/points/${businessId}`, null, customerToken);
    assert(status === 200, `Expected 200, got ${status}: ${JSON.stringify(data)}`);
    // signup(25) + share_fb(25) + share_x(25) + checkin(50) = 125
    assert(data.balance === 125, `Expected balance=125, got ${data.balance}`);
    assert(data.totalEarned === 125, `Expected totalEarned=125, got ${data.totalEarned}`);
    assert(data.history.length >= 4, `Expected ≥4 ledger entries, got ${data.history.length}`);
  });

  await test('Admin leaderboard', async () => {
    const { status, data } = await request('GET', `/points/leaderboard/${businessId}`, null, adminToken);
    assert(status === 200, `Expected 200, got ${status}`);
    assert(Array.isArray(data), 'Expected array');
  });

  // ─── 7. REWARDS + REDEMPTION ───
  console.log('\n--- Flow 6: Rewards + Redemption ---');

  let rewardId;
  await test('Admin creates reward', async () => {
    const { status, data } = await request('POST', '/rewards', {
      name: 'Test Reward',
      description: '10% off',
      pointsCost: 100,
      rewardType: 'discount',
    }, adminToken);
    assert(status === 201, `Expected 201, got ${status}: ${JSON.stringify(data)}`);
    rewardId = data.id;
  });

  await test('Customer sees rewards', async () => {
    const { status, data } = await request('GET', `/rewards/${businessId}`, null, customerToken);
    assert(status === 200, `Expected 200, got ${status}`);
    const found = data.find(r => r.id === rewardId);
    assert(found, 'Created reward not in list');
  });

  await test('Customer redeems reward', async () => {
    const { status, data } = await request('POST', `/rewards/${rewardId}/redeem`, {}, customerToken);
    assert(status === 201, `Expected 201, got ${status}: ${JSON.stringify(data)}`);
    assert(data.code, 'No redemption code');
    assert(data.code.startsWith('LP-'), `Code format wrong: ${data.code}`);
    assert(data.points_spent === 100, `Expected 100 spent, got ${data.points_spent}`);
  });

  await test('Points balance reduced after redemption', async () => {
    const { status, data } = await request('GET', `/points/${businessId}`, null, customerToken);
    assert(status === 200, `Expected 200, got ${status}`);
    // 125 - 100 = 25
    assert(data.balance === 25, `Expected balance=25, got ${data.balance}`);
  });

  await test('Insufficient points blocks redemption', async () => {
    // Create expensive reward
    const { data: exp } = await request('POST', '/rewards', {
      name: 'Expensive',
      pointsCost: 9999,
    }, adminToken);
    const { status } = await request('POST', `/rewards/${exp.id}/redeem`, {}, customerToken);
    assert(status === 400, `Expected 400, got ${status}`);
  });

  // ─── 8. REVIEWS ───
  console.log('\n--- Flow 7: Reviews ---');

  await test('Customer records Google review', async () => {
    const { status, data } = await request('POST', '/reviews', {
      businessId,
      platform: 'google',
    }, customerToken);
    assert(status === 201, `Expected 201, got ${status}: ${JSON.stringify(data)}`);
    assert(data.points_awarded === 50, `Expected 50, got ${data.points_awarded}`);
  });

  await test('Duplicate review returns 409', async () => {
    const { status } = await request('POST', '/reviews', {
      businessId,
      platform: 'google',
    }, customerToken);
    assert(status === 409, `Expected 409, got ${status}`);
  });

  // ─── 9. WIDGET + SCHEMA ───
  console.log('\n--- Flow 8: Widget + Schema ---');

  await test('Widget data endpoint returns business + checkins', async () => {
    const { status, data } = await request('GET', `/widget/${widgetKey}`);
    assert(status === 200, `Expected 200, got ${status}: ${JSON.stringify(data)}`);
    assert(data.business, 'No business in widget data');
    assert(data.business.name, 'No business name');
    assert(data.stats, 'No stats');
    assert(typeof data.stats.totalCheckins === 'number', 'No totalCheckins');
    assert(data.recentCheckins, 'No recentCheckins');
  });

  await test('Widget JSON-LD schema is valid', async () => {
    const { status, data } = await request('GET', `/widget/${widgetKey}/schema`);
    assert(status === 200, `Expected 200, got ${status}: ${JSON.stringify(data)}`);
    assert(data['@context'] === 'https://schema.org', 'Wrong @context');
    assert(data['@type'] === 'AutoDealer', 'Wrong @type');
    assert(data.name, 'No name in schema');
    assert(data.geo, 'No geo in schema');
    if (data.aggregateRating) {
      assert(data.aggregateRating.ratingValue, 'No ratingValue');
      assert(data.aggregateRating.reviewCount, 'No reviewCount');
    }
    if (data.review) {
      assert(Array.isArray(data.review), 'review should be array');
      assert(data.review[0]['@type'] === 'Review', 'review item wrong type');
    }
  });

  await test('Widget embed.js returns JavaScript', async () => {
    const res = await fetch(`${API}/widget/${widgetKey}/embed.js`);
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    const ct = res.headers.get('content-type');
    assert(ct.includes('javascript'), `Wrong content-type: ${ct}`);
    const body = await res.text();
    assert(body.includes('localproof-widget'), 'Script missing widget container ID');
    assert(body.includes(widgetKey), 'Script missing widget key');
  });

  // ─── 10. BUSINESS STATS (ADMIN) ───
  console.log('\n--- Flow 9: Business Stats ---');

  await test('Admin business stats', async () => {
    const { status, data } = await request('GET', `/businesses/${businessId}/stats`, null, adminToken);
    assert(status === 200, `Expected 200, got ${status}: ${JSON.stringify(data)}`);
    assert(typeof data.totalCustomers === 'number', 'No totalCustomers');
    assert(typeof data.totalCheckins === 'number', 'No totalCheckins');
    assert(typeof data.totalShares === 'number', 'No totalShares');
    assert(typeof data.totalRedemptions === 'number', 'No totalRedemptions');
  });

  // ─── 11. AUTH EDGE CASES ───
  console.log('\n--- Flow 10: Auth Edge Cases ---');

  await test('No token returns 401', async () => {
    const { status } = await request('GET', '/auth/me');
    assert(status === 401, `Expected 401, got ${status}`);
  });

  await test('Bad token returns 401', async () => {
    const { status } = await request('GET', '/auth/me', null, 'invalid-token');
    assert(status === 401, `Expected 401, got ${status}`);
  });

  await test('Customer cannot access admin routes', async () => {
    const { status } = await request('POST', '/posts', { title: 'Hack' }, customerToken);
    assert(status === 403, `Expected 403, got ${status}`);
  });

  // ─── SUMMARY ───
  console.log('\n' + '='.repeat(50));
  console.log(`Results: ${passed} passed, ${failed} failed out of ${passed + failed}`);
  if (failures.length > 0) {
    console.log('\nFailures:');
    failures.forEach(f => console.log(`  ✗ ${f.name}: ${f.error}`));
  }
  console.log('='.repeat(50) + '\n');

  process.exit(failed > 0 ? 1 : 0);
})();
