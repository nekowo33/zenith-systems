const { query } = require('../db/pool');
const { HttpError, wrap } = require('../middleware/error');
const { nonNegInt } = require('../middleware/validate');

// Looks the code up in promo_codes and checks every rule. Used by the cart preview AND by checkout,
// so the discount a customer sees is exactly the discount the server charges.
// `run` lets checkout pass its transaction's query function.
async function checkPromo(code, subtotal, run = query) {
  const clean = typeof code === 'string' ? code.trim().toUpperCase() : '';
  if (!clean) return null;
  const [p] = await run('SELECT * FROM promo_codes WHERE code = $1', [clean]);
  if (!p || !p.is_active) throw new HttpError(400, 'That promo code is not valid');
  if (p.expires_at && new Date(p.expires_at) < new Date()) throw new HttpError(400, 'That promo code has expired');
  if (subtotal < p.min_spend_php)
    throw new HttpError(400, `${p.code} needs a subtotal of at least ₱${p.min_spend_php.toLocaleString('en-PH')}`);
  return {
    code: p.code, description: p.description, discountPercent: p.discount_percent,
    minSpendPhp: p.min_spend_php, expiresAt: p.expires_at,
    discountPhp: Math.round((subtotal * p.discount_percent) / 100),
  };
}

// GET /api/promos/:code?subtotal=50000  - preview a code before checkout
exports.validate = wrap(async (req, res) => {
  const subtotal = req.query.subtotal !== undefined ? nonNegInt(req.query.subtotal, 'subtotal') : 0;
  res.json({ promo: await checkPromo(req.params.code, subtotal) });
});

exports.checkPromo = checkPromo;
