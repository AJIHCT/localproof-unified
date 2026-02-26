const express = require('express');
const crypto = require('crypto');
const supabase = require('../db');
const { authenticateCustomer, authenticateAdmin } = require('../middleware/auth');
const { deductPoints } = require('../services/points');

const router = express.Router();

function generateCode() {
  return `LP-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

// Admin list — all rewards including inactive
router.get('/business/:id', authenticateAdmin, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('rewards')
      .select('*')
      .eq('business_id', req.params.id)
      .order('created_at', { ascending: false });

    if (error) throw error;
    res.json(data);
  } catch (err) {
    console.error('Admin rewards error:', err);
    res.status(500).json({ error: 'Failed to fetch rewards' });
  }
});

// Available rewards for a business
router.get('/:businessId', authenticateCustomer, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('rewards')
      .select('*')
      .eq('business_id', req.params.businessId)
      .eq('is_active', true)
      .order('points_cost', { ascending: true });
    if (error) throw error;
    res.json(data);
  } catch (err) {
    console.error('Rewards error:', err);
    res.status(500).json({ error: 'Failed to fetch rewards' });
  }
});

// Create reward (admin)
router.post('/', authenticateAdmin, async (req, res) => {
  try {
    const { name, description, pointsCost, rewardType } = req.body;
    if (!name || !pointsCost) return res.status(400).json({ error: 'Name and pointsCost required' });

    const { data, error } = await supabase
      .from('rewards')
      .insert({
        business_id: req.user.businessId,
        name,
        description: description || null,
        points_cost: pointsCost,
        reward_type: rewardType || 'discount',
      })
      .select()
      .single();
    if (error) throw error;
    res.status(201).json(data);
  } catch (err) {
    console.error('Create reward error:', err);
    res.status(500).json({ error: 'Failed to create reward' });
  }
});

// Update reward (admin)
router.put('/:id', authenticateAdmin, async (req, res) => {
  try {
    const { name, description, pointsCost, rewardType, isActive } = req.body;
    const updates = {};
    if (name !== undefined) updates.name = name;
    if (description !== undefined) updates.description = description;
    if (pointsCost !== undefined) updates.points_cost = pointsCost;
    if (rewardType !== undefined) updates.reward_type = rewardType;
    if (isActive !== undefined) updates.is_active = isActive;

    const { data, error } = await supabase
      .from('rewards')
      .update(updates)
      .eq('id', req.params.id)
      .eq('business_id', req.user.businessId)
      .select()
      .single();
    if (error) return res.status(404).json({ error: 'Reward not found' });
    res.json(data);
  } catch (err) {
    console.error('Update reward error:', err);
    res.status(500).json({ error: 'Failed to update reward' });
  }
});

// Redeem reward (customer)
router.post('/:id/redeem', authenticateCustomer, async (req, res) => {
  try {
    const { data: reward } = await supabase
      .from('rewards').select('*').eq('id', req.params.id).eq('is_active', true).single();
    if (!reward) return res.status(404).json({ error: 'Reward not found or inactive' });

    const { data: enrollment } = await supabase
      .from('enrollments').select('*')
      .eq('user_id', req.user.id).eq('business_id', reward.business_id).single();
    if (!enrollment || enrollment.points_balance < reward.points_cost) {
      return res.status(400).json({ error: 'Insufficient points', needed: reward.points_cost, balance: enrollment?.points_balance || 0 });
    }

    const { data: redemption, error } = await supabase
      .from('redemptions')
      .insert({
        user_id: req.user.id,
        reward_id: reward.id,
        business_id: reward.business_id,
        points_spent: reward.points_cost,
        code: generateCode(),
      })
      .select()
      .single();
    if (error) throw error;

    await deductPoints(req.user.id, reward.business_id, reward.points_cost, redemption.id);

    const { data: rwd } = await supabase.from('rewards').select('total_redeemed').eq('id', reward.id).single();
    await supabase.from('rewards').update({ total_redeemed: (rwd?.total_redeemed || 0) + 1 }).eq('id', reward.id);

    res.status(201).json({ ...redemption, reward_name: reward.name });
  } catch (err) {
    console.error('Redeem error:', err);
    res.status(500).json({ error: 'Redemption failed' });
  }
});

module.exports = router;
