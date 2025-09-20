const Post = require('../models/Post');
const Notification = require('../models/Notification');
const User = require('../models/User');
const { cloudinary } = require('../config/cloudinary');

// Extract hashtags from text
const extractHashtags = (text) => {
  const hashtagRegex = /#\w+/g;
  const matches = text.match(hashtagRegex);
  return matches ? matches.map(tag => tag.substring(1).toLowerCase()) : [];
};

// Create a new post
const createPost = async (req, res) => {
  try {
    const { text } = req.body;
    const hashtags = extractHashtags(text);

    let postData = {
      userId: req.user._id,
      content: { text },
      hashtags,
      location: req.user.location
    };

    // Handle image upload
    if (req.files && req.files.image) {
      postData.content.image = {
        public_id: req.files.image[0].filename,
        url: req.files.image[0].path
      };
    }

    // Handle video upload
    if (req.files && req.files.video) {
      postData.content.video = {
        public_id: req.files.video[0].filename,
        url: req.files.video[0].path
      };
    }

    const post = await Post.create(postData);
    const populatedPost = await Post.findById(post._id)
      .populate('userId', 'firstName lastName username profilePicture');

    res.status(201).json(populatedPost);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Get all posts for a user
const getUserPosts = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const posts = await Post.find({ userId: req.params.userId })
      .populate('userId', 'firstName lastName username profilePicture')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    res.json({
      posts,
      currentPage: page,
      totalPages: Math.ceil(posts.length / limit)
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Get a single post
const getPost = async (req, res) => {
  try {
    const post = await Post.findById(req.params.postId)
      .populate('userId', 'firstName lastName username profilePicture')
      .populate('likes', 'firstName lastName username profilePicture')
      .populate('comments.userId', 'firstName lastName username profilePicture');

    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    res.json(post);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Update a post
const updatePost = async (req, res) => {
  try {
    const { text } = req.body;
    const hashtags = extractHashtags(text);

    const post = await Post.findById(req.params.postId);

    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    // Check if user owns the post
    if (post.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to update this post' });
    }

    post.content.text = text || post.content.text;
    post.hashtags = hashtags;

    const updatedPost = await post.save();
    const populatedPost = await Post.findById(updatedPost._id)
      .populate('userId', 'firstName lastName username profilePicture');

    res.json(populatedPost);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Delete a post
const deletePost = async (req, res) => {
  try {
    const post = await Post.findById(req.params.postId);

    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    // Check if user owns the post or is admin
    if (post.userId.toString() !== req.user._id.toString() && !req.user.isAdmin) {
      return res.status(403).json({ message: 'Not authorized to delete this post' });
    }

    // Delete media from cloudinary if exists
    if (post.content.image && post.content.image.public_id) {
      await cloudinary.uploader.destroy(post.content.image.public_id);
    }

    if (post.content.video && post.content.video.public_id) {
      await cloudinary.uploader.destroy(post.content.video.public_id, { resource_type: 'video' });
    }

    await Post.findByIdAndDelete(req.params.postId);

    res.json({ message: 'Post deleted successfully' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Like/Unlike a post
const likePost = async (req, res) => {
  try {
    const post = await Post.findById(req.params.postId);

    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    const isLiked = post.likes.includes(req.user._id);

    if (isLiked) {
      // Unlike
      post.likes.pull(req.user._id);
      await post.save();
      
      res.json({ message: 'Post unliked successfully' });
    } else {
      // Like
      post.likes.push(req.user._id);
      await post.save();

      // Create notification if not the post owner
      if (post.userId.toString() !== req.user._id.toString()) {
        await Notification.create({
          recipient: post.userId,
          sender: req.user._id,
          type: 'like',
          post: post._id
        });
      }

      res.json({ message: 'Post liked successfully' });
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Add comment to a post
const addComment = async (req, res) => {
  try {
    const { text } = req.body;

    const post = await Post.findById(req.params.postId);

    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    const comment = {
      userId: req.user._id,
      text
    };

    post.comments.push(comment);
    await post.save();

    // Create notification if not the post owner
    if (post.userId.toString() !== req.user._id.toString()) {
      await Notification.create({
        recipient: post.userId,
        sender: req.user._id,
        type: 'comment',
        post: post._id,
        comment: text
      });
    }

    const populatedPost = await Post.findById(post._id)
      .populate('comments.userId', 'firstName lastName username profilePicture');

    res.json(populatedPost.comments[populatedPost.comments.length - 1]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Delete comment from a post
const deleteComment = async (req, res) => {
  try {
    const post = await Post.findById(req.params.postId);

    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    const comment = post.comments.id(req.params.commentId);

    if (!comment) {
      return res.status(404).json({ message: 'Comment not found' });
    }

    // Check if user owns the comment or is admin
    if (comment.userId.toString() !== req.user._id.toString() && !req.user.isAdmin) {
      return res.status(403).json({ message: 'Not authorized to delete this comment' });
    }

    post.comments.pull({ _id: req.params.commentId });
    await post.save();

    res.json({ message: 'Comment deleted successfully' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Search posts by hashtag
const searchPostsByHashtag = async (req, res) => {
  try {
    const { hashtag } = req.params;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const posts = await Post.find({ 
      hashtags: { $in: [hashtag.toLowerCase()] },
      userId: { $nin: req.user.blockedUsers }
    })
    .populate('userId', 'firstName lastName username profilePicture')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit);

    res.json({
      posts,
      currentPage: page,
      totalPages: Math.ceil(posts.length / limit)
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

module.exports = {
  createPost,
  getUserPosts,
  getPost,
  updatePost,
  deletePost,
  likePost,
  addComment,
  deleteComment,
  searchPostsByHashtag
};