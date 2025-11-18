const express = require('express');
const router = express.Router();

// Import controller functions and middleware
const { registerUser, loginUser } = require('./authController');
const authMiddleware = require('./middleware/authMiddleware');
const User = require('./User');

// @route   POST api/auth/register
// @desc    Register a new user
// @access  Public
router.post('/register', registerUser);

// @route   POST api/auth/login
// @desc    Authenticate user & get token (Login)
// @access  Public
router.post('/login', loginUser);

// @route   GET api/auth/me
// @desc    Get current logged-in user's data
// @access  Private
router.get('/me', authMiddleware, async (req, res) => {
  try {
    // The authMiddleware has validated the token and attached the user's ID to req.user
    const user = await User.findById(req.user.id).select('-password');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.json(user);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
});

module.exports = router;
