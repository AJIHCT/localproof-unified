const express = require('express');
const supabase = require('../db');
const { authenticateCustomer, authenticateAdmin } = require('../middleware/auth');

const router = express.Router();

// My points balance + history
router.get('/:businessId', authenticateCustomer, async (req, res) => {
  try {
    const { data: enrollment } = await supabase
      .from('enrollments')
      .select('points_balance, total_points_earned, total_checkins, total_shares')
      .eq('user_id', req.user.id)
      .eq('business_id', req.params.businessId)
      .single();

    if (!enrollment) return res.json({ balance: 0, totalEarned: 0, history: [] });

    const { data: history } = await supabase
      .from('points_ledger')
      .select('*')
      .eq('user_id', req.user.id)
      .eq('business_id', req.params.businessId)
      .order('created_at', { ascending: false })
      .limit(50);

    res.json({
      balance: enrollment.points_balance,
      totalEarned: enrollment.total_points_earned,
      totalCheckins: enrollment.total_checkins,
      totalShares: enrollment.total_shares,
      history: history || [],
    });
  } catch (err) {
    console.error('Points error:', err);
    res.status(500).json({ error: 'Failed to fetch points' });
  }
});

// Leaderboard (admin)
router.get('/leaderboard/:id', authenticateAdmin, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('enrollments')
      .select('*, users(name, email)')
      .eq('business_id', req.params.id)
      .order('total_points_earned', { ascending: false })
      .limit(25);
    if (error) throw error;
    res.json(data);
  } catch (err) {
    console.error('Leaderboard error:', err);
    res.status(500).json({ error: 'Failed to fetch leaderboard' });
  }
});

module.exports = router;
