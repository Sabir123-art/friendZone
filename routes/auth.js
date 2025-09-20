const express = require('express');
const router = express.Router();
const {
  registerUser,
  loginUser,
  forgotPassword,
  logoutUser
} = require('../controllers/authController');
const { requireLocation } = require('../middleware/location');

router.post('/register', requireLocation, registerUser);
router.post('/login', loginUser);
router.post('/forgot-password', forgotPassword);
router.post('/logout', logoutUser);

module.exports = router;