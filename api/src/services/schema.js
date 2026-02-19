const supabase = require('../db');

async function generateSchema(business) {
  // Get recent check-ins with ratings — join via user_id
  const { data: checkins } = await supabase
    .from('checkins')
    .select('*, users(name)')
    .eq('business_id', business.id)
    .not('rating', 'is', null)
    .order('created_at', { ascending: false })
    .limit(20);

  // Calculate aggregate rating
  const { data: allRated } = await supabase
    .from('checkins')
    .select('rating')
    .eq('business_id', business.id)
    .not('rating', 'is', null);

  let avgRating = 0;
  let reviewCount = 0;
  if (allRated && allRated.length > 0) {
    reviewCount = allRated.length;
    avgRating = (allRated.reduce((sum, r) => sum + r.rating, 0) / reviewCount).toFixed(1);
  }

  const reviews = (checkins || []).map((c) => {
    const userName = c.users?.name || 'Anonymous';
    const parts = userName.split(' ');
    const displayName = parts.length > 1
      ? `${parts[0]} ${parts[parts.length - 1][0]}.`
      : parts[0];

    return {
      '@type': 'Review',
      author: { '@type': 'Person', name: displayName },
      reviewRating: { '@type': 'Rating', ratingValue: String(c.rating) },
      ...(c.comment && { reviewBody: c.comment }),
      datePublished: new Date(c.created_at).toISOString().split('T')[0],
      locationCreated: {
        '@type': 'Place',
        geo: {
          '@type': 'GeoCoordinates',
          latitude: String(c.latitude),
          longitude: String(c.longitude),
        },
      },
    };
  });

  return {
    '@context': 'https://schema.org',
    '@type': 'AutoDealer',
    name: business.name,
    ...(business.phone && { telephone: business.phone }),
    ...(business.website_url && { url: business.website_url }),
    address: {
      '@type': 'PostalAddress',
      streetAddress: business.address || '',
      addressLocality: business.city || '',
      addressRegion: business.state || '',
      postalCode: business.zip || '',
    },
    geo: {
      '@type': 'GeoCoordinates',
      latitude: String(business.latitude),
      longitude: String(business.longitude),
    },
    ...(reviewCount > 0 && {
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: String(avgRating),
        reviewCount: String(reviewCount),
      },
    }),
    ...(reviews.length > 0 && { review: reviews }),
  };
}

module.exports = { generateSchema };
