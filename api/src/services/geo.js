// Haversine formula — returns distance in meters between two lat/lng points
function distanceMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000; // Earth radius in meters
  const toRad = (deg) => (deg * Math.PI) / 180;

  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function isWithinRadius(userLat, userLng, bizLat, bizLng, radiusMeters) {
  const dist = distanceMeters(userLat, userLng, bizLat, bizLng);
  return { within: dist <= radiusMeters, distance: Math.round(dist * 100) / 100 };
}

module.exports = { distanceMeters, isWithinRadius };
