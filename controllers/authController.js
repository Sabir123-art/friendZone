const User = require('../models/User');
const jwt = require('jsonwebtoken');
const validator = require('validator');

// =========================
// Generate JWT Token
// =========================
const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: '30d',
  });
};

// =========================
// @desc    Register a new user
// @route   POST /api/auth/register
// @access  Public
// =========================
const registerUser = async (req, res) => {
  try {
    const {
      firstName,
      lastName,
      username,
      email,
      mobileNumber,
      password,
      DOB,
      bloodGroup,
      city,
      locality,
      address,
      profilePicture,
    } = req.body;

    // --------- Validations ----------
    if (!firstName || !lastName || !username || !email || !mobileNumber || !password || !DOB || !bloodGroup || !city || !locality || !address) {
      return res.status(400).json({ message: 'All required fields must be provided' });
    }

    // Validate email
    if (!validator.isEmail(email)) {
      return res.status(400).json({ message: 'Please provide a valid email' });
    }

    // Validate mobile number
    if (!validator.isMobilePhone(mobileNumber, 'any')) {
      return res.status(400).json({ message: 'Please provide a valid mobile number' });
    }

    // Validate password strength
    if (!validator.isStrongPassword(password, {
      minLength: 6,
      minLowercase: 1,
      minUppercase: 1,
      minNumbers: 1,
      minSymbols: 0,
    })) {
      return res.status(400).json({
        message:
          'Password must be at least 6 characters with at least one lowercase letter, one uppercase letter, and one number',
      });
    }

    // Check if user already exists
    const userExists = await User.findOne({
      $or: [{ email }, { username }, { mobileNumber }],
    });

    if (userExists) {
      return res.status(400).json({ message: 'User already exists' });
    }

    // Validate location
    if (!req.userLocation) {
      return res.status(400).json({ message: 'Location access is required to register' });
    }

    // Create user
    const user = await User.create({
      firstName,
      lastName,
      username,
      email,
      mobileNumber,
      password,
      DOB,
      bloodGroup,
      location: req.userLocation,
      city,
      locality,
      address,
      profilePicture,
      isLocationEnabled: true,
    });

    if (user) {
      return res.status(201).json({
        _id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        username: user.username,
        email: user.email,
        mobileNumber: user.mobileNumber,
        token: generateToken(user._id),
      });
    } else {
      return res.status(400).json({ message: 'Invalid user data' });
    }
  } catch (error) {
    console.error('Register Error:', error.message);
    res.status(500).json({ message: 'Server error' });
  }
};

// =========================
// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
// =========================
const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Validate input
    if (!email || !password) {
      return res.status(400).json({ message: 'Please provide both email and password' });
    }

    const user = await User.findOne({ email }).select('+password');

    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const isMatch = await user.matchPassword(password);

    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    // Ensure location services are enabled
    if (!user.isLocationEnabled) {
      return res.status(400).json({
        message: 'Please enable location services to use the application',
      });
    }

    res.json({
      _id: user._id,
      firstName: user.firstName,
      lastName: user.lastName,
      username: user.username,
      email: user.email,
      mobileNumber: user.mobileNumber,
      token: generateToken(user._id),
    });
  } catch (error) {
    console.error('Login Error:', error.message);
    res.status(500).json({ message: 'Server error' });
  }
};

// =========================
// @desc    Forgot password
// @route   POST /api/auth/forgot-password
// @access  Public
// =========================
const forgotPassword = async (req, res) => {
  try {
    const { email, newPassword } = req.body;

    // Validate inputs
    if (!email || !newPassword) {
      return res.status(400).json({ message: 'Email and new password are required' });
    }

    // Validate new password strength
    if (!validator.isStrongPassword(newPassword, {
      minLength: 6,
      minLowercase: 1,
      minUppercase: 1,
      minNumbers: 1,
      minSymbols: 0,
    })) {
      return res.status(400).json({
        message:
          'New password must be at least 6 characters with at least one lowercase letter, one uppercase letter, and one number',
      });
    }

    const user = await User.findOne({ email }).select('+password');

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    user.password = newPassword;
    await user.save();

    res.json({ message: 'Password reset successfully' });
  } catch (error) {
    console.error('Forgot Password Error:', error.message);
    res.status(500).json({ message: 'Server error' });
  }
};

// =========================
// @desc    Logout user
// @route   POST /api/auth/logout
// @access  Private
// =========================
const logoutUser = async (req, res) => {
  try {
    // In a stateless JWT system, logout is handled by client removing token
    res.json({ message: 'Logged out successfully' });
  } catch (error) {
    console.error('Logout Error:', error.message);
    res.status(500).json({ message: 'Server error' });
  }
};

module.exports = {
  registerUser,
  loginUser,
  forgotPassword,
  logoutUser,
};
