const express = require('express');
const supabase = require('../db');
const { authenticateCustomer } = require('../middleware/auth');
const { POINTS, awardPoints } = require('../services/points');

const router = express.Router();

// Record a review
router.post('/', authenticateCustomer, async (req, res) => {
  try {
    const { businessId, platform } = req.body;
    if (!businessId || !platform) return res.status(400).json({ error: 'businessId and platform required' });
    if (!['google', 'facebook', 'yelp'].includes(platform)) {
      return res.status(400).json({ error: 'Platform must be google, facebook, or yelp' });
    }

    const { data: enrollment } = await supabase
      .from('enrollments').select('id')
      .eq('user_id', req.user.id).eq('business_id', businessId).single();
    if (!enrollment) return res.status(403).json({ error: 'Not enrolled in this business' });

    const points = platform === 'google' ? POINTS.review_google : POINTS.review_facebook;

    const { data: review, error } = await supabase
      .from('reviews')
      .insert({ user_id: req.user.id, business_id: businessId, platform, points_awarded: points })
      .select()
      .single();

    if (error) {
      if (error.code === '23505') return res.status(409).json({ error: 'Already reviewed this business on this platform' });
      throw error;
    }

    await awardPoints(req.user.id, businessId, points, 'review', review.id);
    res.status(201).json(review);
  } catch (err) {
    console.error('Review error:', err);
    res.status(500).json({ error: 'Failed to record review' });
  }
});

module.exports = router;
