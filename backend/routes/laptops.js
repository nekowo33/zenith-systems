const router = require('express').Router();
const auth = require('../middleware/auth');
const c = require('../controllers/laptopController');
const r = require('../controllers/reviewController');

// Fixed paths (/compare, /featured, /brands) must come before /:id
router.get('/', c.list);
router.get('/compare', c.compare);
router.get('/featured', c.featured);
router.get('/brands', c.brands);
router.get('/:id', c.getOne);

// Reviews are a sub-resource of a laptop
router.get('/:id/reviews', r.list);
router.post('/:id/reviews', auth, r.upsert);
router.delete('/:id/reviews/mine', auth, r.removeMine);

module.exports = router;
