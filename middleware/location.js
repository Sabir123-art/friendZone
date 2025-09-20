const geoip = require('geoip-lite');

const requireLocation = async (req, res, next) => {
  try {
    // Check if location is provided in request body
    if (req.body.location && req.body.location.coordinates) {
      req.userLocation = req.body.location;
      return next();
    }

    // Fallback to IP-based location
    const ip = req.headers['x-forwarded-for'] || req.connection.remoteAddress;
    const geo = geoip.lookup(ip);
    
    if (geo && geo.ll) {
      req.userLocation = {
        type: 'Point',
        coordinates: geo.ll
      };
      return next();
    }

    return res.status(400).json({ 
      message: 'Please enable location for acess this site.' 
    });
  } catch (error) {
    console.error('Location middleware error:', error);
    return res.status(500).json({ message: 'Error processing location' });
  }
};

module.exports = { requireLocation };