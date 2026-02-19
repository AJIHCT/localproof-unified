const express = require('express');
const supabase = require('../db');
const { authenticateCustomer } = require('../middleware/auth');
const { awardPoints } = require('../services/points');

const router = express.Router();

// Record a share
router.post('/', authenticateCustomer, async (req, res) => {
  try {
    const { postId, platform } = req.body;
    if (!postId || !platform) return res.status(400).json({ error: 'postId and platform required' });
    if (!['facebook', 'x'].includes(platform)) return res.status(400).json({ error: 'Platform must be facebook or x' });

    // Get post
    const { data: post, error: postErr } = await supabase
      .from('posts').select('*').eq('id', postId).single();
    if (postErr || !post) return res.status(404).json({ error: 'Post not found' });

    // Check enrollment
    const { data: enrollment } = await supabase
      .from('enrollments').select('id')
      .eq('user_id', req.user.id).eq('business_id', post.business_id).single();
    if (!enrollment) return res.status(403).json({ error: 'Not enrolled in this business' });

    // Insert share
    const { data: share, error: shareErr } = await supabase
      .from('shares')
      .insert({
        user_id: req.user.id,
        post_id: postId,
        business_id: post.business_id,
        platform,
        points_awarded: post.share_points,
      })
      .select()
      .single();

    if (shareErr) {
      if (shareErr.code === '23505') return res.status(409).json({ error: 'Already shared this post on this platform' });
      throw shareErr;
    }

    await awardPoints(req.user.id, post.business_id, post.share_points, 'share', share.id);

    // Update counters
    const { data: postData } = await supabase.from('posts').select('total_shares').eq('id', postId).single();
    await supabase.from('posts').update({ total_shares: (postData?.total_shares || 0) + 1 }).eq('id', postId);

    const { data: enrollData } = await supabase.from('enrollments').select('total_shares')
      .eq('user_id', req.user.id).eq('business_id', post.business_id).single();
    await supabase.from('enrollments').update({ total_shares: (enrollData?.total_shares || 0) + 1 })
      .eq('user_id', req.user.id).eq('business_id', post.business_id);

    res.status(201).json(share);
  } catch (err) {
    console.error('Share error:', err);
    res.status(500).json({ error: 'Failed to record share' });
  }
});

// Get my shares for a business
router.get('/my/:businessId', authenticateCustomer, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('shares')
      .select('*, posts(title)')
      .eq('user_id', req.user.id)
      .eq('business_id', req.params.businessId)
      .order('shared_at', { ascending: false });

    if (error) throw error;
    res.json(data);
  } catch (err) {
    console.error('My shares error:', err);
    res.status(500).json({ error: 'Failed to fetch shares' });
  }
});

module.exports = router;
