const express = require('express');
const supabase = require('../db');
const { authenticateAdmin } = require('../middleware/auth');

const router = express.Router();

// All redemptions for business (admin)
router.get('/business/:id', authenticateAdmin, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('redemptions')
      .select('*, users(name), rewards(name)')
      .eq('business_id', req.params.id)
      .order('redeemed_at', { ascending: false });
    if (error) throw error;
    res.json(data);
  } catch (err) {
    console.error('Redemptions error:', err);
    res.status(500).json({ error: 'Failed to fetch redemptions' });
  }
});

// Mark redemption as used (admin)
router.put('/:id/use', authenticateAdmin, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('redemptions')
      .update({ status: 'used', used_at: new Date().toISOString() })
      .eq('id', req.params.id)
      .eq('business_id', req.user.businessId)
      .eq('status', 'active')
      .select()
      .single();
    if (error || !data) return res.status(404).json({ error: 'Redemption not found or already used' });
    res.json(data);
  } catch (err) {
    console.error('Use redemption error:', err);
    res.status(500).json({ error: 'Failed to mark redemption' });
  }
});

module.exports = router;
