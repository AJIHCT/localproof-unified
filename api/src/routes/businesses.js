const express = require('express');
const supabase = require('../db');
const { authenticateAdmin } = require('../middleware/auth');

const router = express.Router();

const PUBLIC_FIELDS = 'id, name, slug, address, city, state, zip, phone, latitude, longitude, google_review_url, website_url, logo_url';

// Get business by slug (public)
router.get('/slug/:slug', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('businesses').select(PUBLIC_FIELDS).eq('slug', req.params.slug).single();
    if (error || !data) return res.status(404).json({ error: 'Business not found' });
    res.json(data);
  } catch (err) {
    console.error('Business error:', err);
    res.status(500).json({ error: 'Failed to fetch business' });
  }
});

// Get business by ID (public)
router.get('/:id', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('businesses').select(PUBLIC_FIELDS).eq('id', req.params.id).single();
    if (error || !data) return res.status(404).json({ error: 'Business not found' });
    res.json(data);
  } catch (err) {
    console.error('Business error:', err);
    res.status(500).json({ error: 'Failed to fetch business' });
  }
});

// Get business stats (admin)
router.get('/:id/stats', authenticateAdmin, async (req, res) => {
  try {
    const bizId = req.params.id;
    const [enrollRes, checkinRes, shareRes, redeemRes] = await Promise.all([
      supabase.from('enrollments').select('id', { count: 'exact', head: true }).eq('business_id', bizId),
      supabase.from('checkins').select('id', { count: 'exact', head: true }).eq('business_id', bizId),
      supabase.from('shares').select('id', { count: 'exact', head: true }).eq('business_id', bizId),
      supabase.from('redemptions').select('id', { count: 'exact', head: true }).eq('business_id', bizId),
    ]);

    res.json({
      totalCustomers: enrollRes.count || 0,
      totalCheckins: checkinRes.count || 0,
      totalShares: shareRes.count || 0,
      totalRedemptions: redeemRes.count || 0,
    });
  } catch (err) {
    console.error('Stats error:', err);
    res.status(500).json({ error: 'Failed to fetch stats' });
  }
});

module.exports = router;
