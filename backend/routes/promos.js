const router = require('express').Router();
const c = require('../controllers/promoController');

router.get('/:code', c.validate);

module.exports = router;
