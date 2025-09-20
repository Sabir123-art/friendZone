const geoip = require('geoip-lite');

const getLocationFromIP = (ip) => {
  const geo = geoip.lookup(ip);
  
  if (geo && geo.ll) {
    return {
      type: 'Point',
      coordinates: geo.ll
    };
  }
  
  return null;
};

const validateCoordinates = (coordinates) => {
  if (!Array.isArray(coordinates) || coordinates.length !== 2) {
    return false;
  }
  
  const [longitude, latitude] = coordinates;
  
  if (typeof longitude !== 'number' || typeof latitude !== 'number') {
    return false;
  }
  
  if (longitude < -180 || longitude > 180 || latitude < -90 || latitude > 90) {
    return false;
  }
  
  return true;
};

module.exports = {
  getLocationFromIP,
  validateCoordinates
};