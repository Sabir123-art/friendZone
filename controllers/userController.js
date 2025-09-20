const User = require('../models/User');
const Post = require('../models/Post');
const Notification = require('../models/Notification');
const { cloudinary } = require('../config/cloudinary');

// Get user profile
const getUserProfile = async (req, res) => {
  try {
    const user = await User.findById(req.params.userId)
      .select('-password')
      .populate('followers', 'firstName lastName username profilePicture')
      .populate('following', 'firstName lastName username profilePicture');

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Check if the requesting user has blocked this user or vice versa
    if (req.user.blockedUsers.includes(user._id) || user.blockedUsers.includes(req.user._id)) {
      return res.status(403).json({ message: 'Access denied' });
    }

    res.json(user);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Update user profile
const updateUserProfile = async (req, res) => {
  try {
    const {
      firstName,
      lastName,
      username,
      email,
      mobileNumber,
      DOB,
      bloodGroup,
      city,
      locality,
      address
    } = req.body;

    // Check if username or email is already taken by another user
    if (username && username !== req.user.username) {
      const usernameExists = await User.findOne({ username, _id: { $ne: req.user._id } });
      if (usernameExists) {
        return res.status(400).json({ message: 'Username already taken' });
      }
    }

    if (email && email !== req.user.email) {
      const emailExists = await User.findOne({ email, _id: { $ne: req.user._id } });
      if (emailExists) {
        return res.status(400).json({ message: 'Email already taken' });
      }
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      {
        firstName: firstName || req.user.firstName,
        lastName: lastName || req.user.lastName,
        username: username || req.user.username,
        email: email || req.user.email,
        mobileNumber: mobileNumber || req.user.mobileNumber,
        DOB: DOB || req.user.DOB,
        bloodGroup: bloodGroup || req.user.bloodGroup,
        city: city || req.user.city,
        locality: locality || req.user.locality,
        address: address || req.user.address
      },
      { new: true, runValidators: true }
    ).select('-password');

    res.json(updatedUser);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Update profile picture
const updateProfilePicture = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Please upload an image' });
    }

    // Delete old profile picture if exists
    if (req.user.profilePicture && req.user.profilePicture.public_id) {
      await cloudinary.uploader.destroy(req.user.profilePicture.public_id);
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      {
        profilePicture: {
          public_id: req.file.filename,
          url: req.file.path
        }
      },
      { new: true }
    ).select('-password');

    res.json(user);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Follow/Unfollow user
const followUser = async (req, res) => {
  try {
    const userToFollow = await User.findById(req.params.userId);
    
    if (!userToFollow) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (req.user._id.toString() === userToFollow._id.toString()) {
      return res.status(400).json({ message: 'You cannot follow yourself' });
    }

    const isFollowing = req.user.following.includes(userToFollow._id);

    if (isFollowing) {
      // Unfollow
      await User.findByIdAndUpdate(req.user._id, {
        $pull: { following: userToFollow._id }
      });
      
      await User.findByIdAndUpdate(userToFollow._id, {
        $pull: { followers: req.user._id }
      });
      
      res.json({ message: 'User unfollowed successfully' });
    } else {
      // Follow
      await User.findByIdAndUpdate(req.user._id, {
        $addToSet: { following: userToFollow._id }
      });
      
      await User.findByIdAndUpdate(userToFollow._id, {
        $addToSet: { followers: req.user._id }
      });

      // Create notification
      await Notification.create({
        recipient: userToFollow._id,
        sender: req.user._id,
        type: 'follow'
      });

      res.json({ message: 'User followed successfully' });
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Block/Unblock user
const blockUser = async (req, res) => {
  try {
    const userToBlock = await User.findById(req.params.userId);
    
    if (!userToBlock) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (req.user._id.toString() === userToBlock._id.toString()) {
      return res.status(400).json({ message: 'You cannot block yourself' });
    }

    const isBlocked = req.user.blockedUsers.includes(userToBlock._id);

    if (isBlocked) {
      // Unblock
      await User.findByIdAndUpdate(req.user._id, {
        $pull: { blockedUsers: userToBlock._id }
      });
      
      res.json({ message: 'User unblocked successfully' });
    } else {
      // Block
      await User.findByIdAndUpdate(req.user._id, {
        $addToSet: { blockedUsers: userToBlock._id }
      });

      // Remove from followers/following if they exist
      await User.findByIdAndUpdate(req.user._id, {
        $pull: { followers: userToBlock._id, following: userToBlock._id }
      });
      
      await User.findByIdAndUpdate(userToBlock._id, {
        $pull: { followers: req.user._id, following: req.user._id }
      });

      // Create notification
      await Notification.create({
        recipient: userToBlock._id,
        sender: req.user._id,
        type: 'block'
      });

      res.json({ message: 'User blocked successfully' });
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Search users
const searchUsers = async (req, res) => {
  try {
    const { q } = req.query;
    
    if (!q) {
      return res.status(400).json({ message: 'Search query is required' });
    }

    const users = await User.find({
      $and: [
        {
          $or: [
            { username: { $regex: q, $options: 'i' } },
            { firstName: { $regex: q, $options: 'i' } },
            { lastName: { $regex: q, $options: 'i' } }
          ]
        },
        { _id: { $nin: req.user.blockedUsers } },
        { blockedUsers: { $nin: [req.user._id] } }
      ]
    })
    .select('firstName lastName username profilePicture followers following')
    .limit(20);

    res.json(users);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Get user feed
const getUserFeed = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const user = await User.findById(req.user._id);
    const followingIds = user.following;

    const posts = await Post.find({
      userId: { $in: followingIds },
      userId: { $nin: user.blockedUsers }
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
  getUserProfile,
  updateUserProfile,
  updateProfilePicture,
  followUser,
  blockUser,
  searchUsers,
  getUserFeed
};