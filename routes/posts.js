const express = require('express');
const router = express.Router();
const {
  createPost,
  getUserPosts,
  getPost,
  updatePost,
  deletePost,
  likePost,
  addComment,
  deleteComment,
  searchPostsByHashtag
} = require('../controllers/postController');
const { uploadPostImage, uploadPostVideo, handleUploadError } = require('../middleware/upload');
const { protect } = require('../middleware/auth');

// All routes are protected
router.use(protect);

router.get('/', getUserPosts);
router.get('/hashtag/:hashtag', searchPostsByHashtag);
router.get('/:postId', getPost);
router.post('/', 
  uploadPostImage.fields([
    { name: 'image', maxCount: 1 },
    { name: 'video', maxCount: 1 }
  ]),
  handleUploadError,
  createPost
);
router.put('/:postId', updatePost);
router.delete('/:postId', deletePost);
router.post('/:postId/like', likePost);
router.post('/:postId/comment', addComment);
router.delete('/:postId/comment/:commentId', deleteComment);

module.exports = router;