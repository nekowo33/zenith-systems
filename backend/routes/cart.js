const router = require('express').Router();
const auth = require('../middleware/auth');
const c = require('../controllers/cartController');

router.use(auth); // every cart route needs a logged-in customer
router.get('/', c.get);
router.post('/', c.add);
router.post('/merge', c.merge);
router.patch('/:itemId', c.update);
router.delete('/:itemId', c.remove);

module.exports = router;
