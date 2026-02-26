const express = require('express');
const supabase = require('../db');
const { authenticateCustomer, authenticateAdmin } = require('../middleware/auth');

const router = express.Router();

// Admin list — all posts including inactive
router.get('/business/:id', authenticateAdmin, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('posts')
      .select('*')
      .eq('business_id', req.params.id)
      .order('created_at', { ascending: false });

    if (error) throw error;
    res.json(data);
  } catch (err) {
    console.error('Admin posts error:', err);
    res.status(500).json({ error: 'Failed to fetch posts' });
  }
});

// Get feed for business (customer)
router.get('/:businessId', authenticateCustomer, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('posts')
      .select('id, title, body, image_url, post_type, share_points, total_shares, created_at')
      .eq('business_id', req.params.businessId)
      .eq('is_active', true)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) throw error;
    res.json(data);
  } catch (err) {
    console.error('Feed error:', err);
    res.status(500).json({ error: 'Failed to fetch feed' });
  }
});

// Create post (admin)
router.post('/', authenticateAdmin, async (req, res) => {
  try {
    const { title, body, imageUrl, postType, sharePoints } = req.body;
    if (!title) return res.status(400).json({ error: 'Title required' });

    const { data, error } = await supabase
      .from('posts')
      .insert({
        business_id: req.user.businessId,
        admin_id: req.user.id,
        title,
        body: body || null,
        image_url: imageUrl || null,
        post_type: postType || 'general',
        share_points: sharePoints || 25,
      })
      .select()
      .single();

    if (error) throw error;
    res.status(201).json(data);
  } catch (err) {
    console.error('Create post error:', err);
    res.status(500).json({ error: 'Failed to create post' });
  }
});

// Update post (admin)
router.put('/:id', authenticateAdmin, async (req, res) => {
  try {
    const { title, body, imageUrl, postType, sharePoints, isActive } = req.body;
    const updates = {};
    if (title !== undefined) updates.title = title;
    if (body !== undefined) updates.body = body;
    if (imageUrl !== undefined) updates.image_url = imageUrl;
    if (postType !== undefined) updates.post_type = postType;
    if (sharePoints !== undefined) updates.share_points = sharePoints;
    if (isActive !== undefined) updates.is_active = isActive;

    const { data, error } = await supabase
      .from('posts')
      .update(updates)
      .eq('id', req.params.id)
      .eq('business_id', req.user.businessId)
      .select()
      .single();

    if (error) return res.status(404).json({ error: 'Post not found' });
    res.json(data);
  } catch (err) {
    console.error('Update post error:', err);
    res.status(500).json({ error: 'Failed to update post' });
  }
});

// Delete post (admin)
router.delete('/:id', authenticateAdmin, async (req, res) => {
  try {
    const { error } = await supabase
      .from('posts')
      .delete()
      .eq('id', req.params.id)
      .eq('business_id', req.user.businessId);

    if (error) throw error;
    res.json({ deleted: true });
  } catch (err) {
    console.error('Delete post error:', err);
    res.status(500).json({ error: 'Failed to delete post' });
  }
});

module.exports = router;
