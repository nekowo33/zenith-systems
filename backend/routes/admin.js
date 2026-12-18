const router = require('express').Router();
const auth = require('../middleware/auth');
const requireAdmin = require('../middleware/admin');
const c = require('../controllers/adminController');

router.use(auth, requireAdmin); // every admin route needs a valid token AND the admin role
router.get('/stats', c.stats);

router.get('/orders', c.orders);
router.patch('/orders/:id/status', c.setStatus);

router.get('/laptops', c.laptops);
router.post('/laptops', c.createLaptop);
router.patch('/laptops/:id', c.updateLaptop);
router.delete('/laptops/:id', c.deleteLaptop);

router.get('/promos', c.promos);
router.post('/promos', c.createPromo);
router.patch('/promos/:code', c.updatePromo);

module.exports = router;
