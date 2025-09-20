const express = require('express');
const router = express.Router();
const {
  adminLogin,
  getAllUsers,
  getUserById,
  updateUserByAdmin,
  deleteUserByAdmin,
  getAllPosts,
  deletePostByAdmin,
  getPlatformAnalytics
} = require('../controllers/adminController');
const { protect, admin } = require('../middleware/auth');

// Admin login route (public)
router.post('/login', adminLogin);

// All other routes are protected and require admin privileges
router.use(protect);
router.use(admin);

router.get('/users', getAllUsers);
router.get('/users/:userId', getUserById);
router.put('/users/:userId', updateUserByAdmin);
router.delete('/users/:userId', deleteUserByAdmin);
router.get('/posts', getAllPosts);
router.delete('/posts/:postId', deletePostByAdmin);
router.get('/analytics', getPlatformAnalytics);

module.exports = router;