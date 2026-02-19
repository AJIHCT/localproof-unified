const express = require('express');
const supabase = require('../db');
const { generateSchema } = require('../services/schema');

const router = express.Router();

// Widget data (public — no auth)
router.get('/:widgetKey', async (req, res) => {
  try {
    const { data: business } = await supabase
      .from('businesses').select('*').eq('widget_key', req.params.widgetKey).single();
    if (!business) return res.status(404).json({ error: 'Widget key not found' });

    // Recent check-ins
    const { data: checkins } = await supabase
      .from('checkins')
      .select('comment, rating, created_at, photo_url, users(name)')
      .eq('business_id', business.id)
      .eq('verified', true)
      .order('created_at', { ascending: false })
      .limit(5);

    // Aggregate stats
    const { data: allCheckins } = await supabase
      .from('checkins')
      .select('rating')
      .eq('business_id', business.id);

    const total = allCheckins?.length || 0;
    const rated = (allCheckins || []).filter(c => c.rating != null);
    const avgRating = rated.length > 0
      ? (rated.reduce((s, c) => s + c.rating, 0) / rated.length).toFixed(1)
      : null;

    // Flatten user name from join
    const recentCheckins = (checkins || []).map(c => ({
      comment: c.comment,
      rating: c.rating,
      created_at: c.created_at,
      photo_url: c.photo_url,
      user_name: c.users?.name || 'Anonymous',
    }));

    res.json({
      business: { name: business.name, address: business.address, city: business.city, state: business.state },
      recentCheckins,
      stats: { totalCheckins: total, avgRating, ratingCount: rated.length },
    });
  } catch (err) {
    console.error('Widget error:', err);
    res.status(500).json({ error: 'Widget data failed' });
  }
});

// JSON-LD schema (public)
router.get('/:widgetKey/schema', async (req, res) => {
  try {
    const { data: business } = await supabase
      .from('businesses').select('*').eq('widget_key', req.params.widgetKey).single();
    if (!business) return res.status(404).json({ error: 'Widget key not found' });

    const schema = await generateSchema(business);
    res.json(schema);
  } catch (err) {
    console.error('Schema error:', err);
    res.status(500).json({ error: 'Schema generation failed' });
  }
});

// Embeddable widget script (public)
router.get('/:widgetKey/embed.js', async (req, res) => {
  const widgetKey = req.params.widgetKey;
  const apiBase = `${req.protocol}://${req.get('host')}`;

  const script = `
(function() {
  var container = document.getElementById('localproof-widget');
  if (!container) return;

  var apiBase = '${apiBase}';
  var widgetKey = '${widgetKey}';

  fetch(apiBase + '/api/widget/' + widgetKey)
    .then(function(r) { return r.json(); })
    .then(function(data) {
      var html = '<div style="font-family:system-ui,-apple-system,sans-serif;max-width:400px;border:1px solid #e2e8f0;border-radius:12px;padding:20px;background:#fff;">';
      html += '<h3 style="margin:0 0 12px;">' + data.business.name + '</h3>';
      if (data.stats.avgRating) {
        html += '<div style="margin-bottom:12px;font-size:18px;">';
        var stars = Math.round(parseFloat(data.stats.avgRating));
        for (var i = 0; i < 5; i++) html += i < stars ? '\\u2605' : '\\u2606';
        html += ' <span style="font-size:14px;color:#64748b;">' + data.stats.avgRating + ' (' + data.stats.ratingCount + ' reviews)</span></div>';
      }
      html += '<div style="font-size:14px;color:#64748b;margin-bottom:12px;">' + data.stats.totalCheckins + ' verified visits</div>';
      data.recentCheckins.forEach(function(c) {
        html += '<div style="border-top:1px solid #f1f5f9;padding:8px 0;font-size:14px;">';
        html += '<strong>' + c.user_name.split(' ')[0] + '</strong>';
        if (c.rating) { html += ' \\u2014 '; for (var j = 0; j < c.rating; j++) html += '\\u2605'; }
        if (c.comment) html += '<div style="color:#475569;margin-top:2px;">' + c.comment + '</div>';
        html += '</div>';
      });
      html += '<div style="text-align:center;margin-top:12px;font-size:11px;color:#94a3b8;">Powered by LocalProof</div></div>';
      container.innerHTML = html;
    });

  fetch(apiBase + '/api/widget/' + widgetKey + '/schema')
    .then(function(r) { return r.json(); })
    .then(function(schema) {
      var s = document.createElement('script');
      s.type = 'application/ld+json';
      s.textContent = JSON.stringify(schema);
      document.head.appendChild(s);
    });
})();
`;

  res.set('Content-Type', 'application/javascript');
  res.send(script);
});

module.exports = router;
