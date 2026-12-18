const router = require('express').Router();
const { rateLimit } = require('express-rate-limit');
const auth = require('../middleware/auth');
const c = require('../controllers/authController');

// Brute-force protection: at most 10 FAILED login/register attempts per 15 minutes from one IP address.
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 10, skipSuccessfulRequests: true, standardHeaders: 'draft-7', legacyHeaders: false,
  message: { error: 'Too many attempts. Please wait 15 minutes and try again.' },
});

router.post('/register', limiter, c.register);
router.post('/login', limiter, c.login);
router.get('/me', auth, c.me);

module.exports = router;
