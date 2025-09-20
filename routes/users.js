const express = require('express');
const router = express.Router();
const {
  getUserProfile,
  updateUserProfile,
  updateProfilePicture,
  followUser,
  blockUser,
  searchUsers,
  getUserFeed
} = require('../controllers/userController');
const { uploadProfile, handleUploadError } = require('../middleware/upload');
const { protect } = require('../middleware/auth');

// All routes are protected
router.use(protect);

router.get('/feed', getUserFeed);
router.get('/search', searchUsers);
router.get('/:userId', getUserProfile);
router.put('/profile', updateUserProfile);
router.put('/profile/picture', uploadProfile.single('image'), handleUploadError, updateProfilePicture);
router.post('/:userId/follow', followUser);
router.post('/:userId/block', blockUser);

module.exports = router;