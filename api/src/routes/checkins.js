const express = require('express');
const supabase = require('../db');
const { authenticateCustomer, authenticateAdmin } = require('../middleware/auth');
const { isWithinRadius } = require('../services/geo');
const { POINTS, awardPoints, hasCheckedInToday } = require('../services/points');
const { checkinLimiter } = require('../middleware/rateLimit');

const router = express.Router();

// GPS check-in
router.post('/', authenticateCustomer, checkinLimiter, async (req, res) => {
  try {
    const { businessId, latitude, longitude, photoUrl, comment, rating } = req.body;
    if (!businessId || latitude == null || longitude == null) {
      return res.status(400).json({ error: 'businessId, latitude, and longitude required' });
    }

    // Get business
    const { data: business, error: bizErr } = await supabase
      .from('businesses').select('*').eq('id', businessId).single();
    if (bizErr || !business) return res.status(404).json({ error: 'Business not found' });

    // Verify GPS
    const { within, distance } = isWithinRadius(
      latitude, longitude,
      parseFloat(business.latitude), parseFloat(business.longitude),
      business.checkin_radius_meters
    );
    if (!within) {
      return res.status(400).json({
        error: 'Too far from business location',
        distance: Math.round(distance),
        radius: business.checkin_radius_meters,
      });
    }

    // Auto-enroll
    await supabase.from('enrollments').upsert(
      { user_id: req.user.id, business_id: businessId },
      { onConflict: 'user_id,business_id' }
    );

    // Check daily cooldown
    const alreadyToday = await hasCheckedInToday(req.user.id, businessId);
    const pointsToAward = alreadyToday ? 0 : POINTS.checkin;

    // Record check-in
    const { data: checkin, error: checkinErr } = await supabase
      .from('checkins')
      .insert({
        user_id: req.user.id,
        business_id: businessId,
        latitude, longitude,
        distance_meters: distance,
        photo_url: photoUrl || null,
        comment: comment || null,
        rating: rating || null,
        points_awarded: pointsToAward,
        verified: true,
      })
      .select()
      .single();
    if (checkinErr) throw checkinErr;

    if (pointsToAward > 0) {
      await awardPoints(req.user.id, businessId, pointsToAward, 'checkin', checkin.id);
      const { data: enroll } = await supabase.from('enrollments').select('total_checkins')
        .eq('user_id', req.user.id).eq('business_id', businessId).single();
      await supabase.from('enrollments').update({ total_checkins: (enroll?.total_checkins || 0) + 1 })
        .eq('user_id', req.user.id).eq('business_id', businessId);
    }

    res.status(201).json({ ...checkin, points_awarded: pointsToAward, already_checked_in_today: alreadyToday });
  } catch (err) {
    console.error('Checkin error:', err);
    res.status(500).json({ error: 'Check-in failed' });
  }
});

// My check-in history
router.get('/my/:businessId', authenticateCustomer, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('checkins')
      .select('*')
      .eq('user_id', req.user.id)
      .eq('business_id', req.params.businessId)
      .order('created_at', { ascending: false })
      .limit(50);
    if (error) throw error;
    res.json(data);
  } catch (err) {
    console.error('My checkins error:', err);
    res.status(500).json({ error: 'Failed to fetch check-ins' });
  }
});

// All check-ins for business (admin)
router.get('/business/:id', authenticateAdmin, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('checkins')
      .select('*, users(name)')
      .eq('business_id', req.params.id)
      .order('created_at', { ascending: false })
      .limit(100);
    if (error) throw error;
    res.json(data);
  } catch (err) {
    console.error('Business checkins error:', err);
    res.status(500).json({ error: 'Failed to fetch check-ins' });
  }
});

module.exports = router;
