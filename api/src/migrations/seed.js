const path = require('path');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

async function seed() {
  const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);

  try {
    const widgetKey = 'jfl_' + crypto.randomBytes(16).toString('hex');
    const adminPassword = await bcrypt.hash('admin123', 10);

    // Create business
    const { data: biz, error: bizErr } = await supabase
      .from('businesses')
      .upsert({
        name: 'Jenkins Ford Lincoln',
        slug: 'jenkins-ford-lincoln',
        address: '2400 N Citrus Ave',
        city: 'Crystal River',
        state: 'FL',
        zip: '34428',
        phone: '(352) 795-0222',
        latitude: 28.9197,
        longitude: -82.5924,
        checkin_radius_meters: 150,
        widget_key: widgetKey,
      }, { onConflict: 'slug' })
      .select()
      .single();
    if (bizErr) throw bizErr;

    // Create admin
    const { error: adminErr } = await supabase
      .from('admins')
      .upsert({
        business_id: biz.id,
        email: 'admin@jenkinsford.com',
        name: 'Jenkins Admin',
        password_hash: adminPassword,
        role: 'admin',
      }, { onConflict: 'email' });
    if (adminErr) throw adminErr;

    // Create rewards
    const rewards = [
      { name: '10% Off Next Service', description: 'Save 10% on your next service visit', points_cost: 100, reward_type: 'discount' },
      { name: 'Free Oil Change', description: 'Complimentary standard oil change', points_cost: 250, reward_type: 'freebie' },
      { name: 'Free Car Detail', description: 'Full interior and exterior detail', points_cost: 400, reward_type: 'freebie' },
      { name: '$50 Off Any Purchase', description: '$50 discount on any purchase or service', points_cost: 500, reward_type: 'discount' },
      { name: 'VIP Test Drive Event Access', description: 'Exclusive access to new model test drive events', points_cost: 750, reward_type: 'vip' },
    ];

    for (const r of rewards) {
      await supabase.from('rewards').insert({ ...r, business_id: biz.id });
    }

    console.log('Seed completed!');
    console.log(`Business ID: ${biz.id}`);
    console.log(`Widget Key:  ${widgetKey}`);
    console.log('Admin login: admin@jenkinsford.com / admin123');
  } catch (err) {
    console.error('Seed failed:', err.message || err);
    process.exit(1);
  }
}

seed();
