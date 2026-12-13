const router = require('express').Router();
const auth = require('../middleware/auth');
const c = require('../controllers/addressController');

router.use(auth);
router.get('/', c.list);
router.post('/', c.create);
router.delete('/:id', c.remove);

module.exports = router;
