const { HttpError } = require('./error');

// Positive integer from a number or digit-string, else null.
function toPosInt(v) {
  if (typeof v === 'number') return Number.isInteger(v) && v >= 1 ? v : null;
  if (typeof v === 'string' && /^\d+$/.test(v.trim())) {
    const n = Number(v);
    return n >= 1 ? n : null;
  }
  return null;
}

// Query param must be a single string.
function str(v, name) {
  if (typeof v !== 'string') throw new HttpError(400, `${name} must be a single value`);
  return v.trim();
}

// Non-negative integer query param.
function nonNegInt(v, name) {
  const s = str(v, name);
  if (!/^\d+$/.test(s)) throw new HttpError(400, `${name} must be a non-negative integer`);
  return Number(s);
}

module.exports = { toPosInt, str, nonNegInt };

// Validates and normalizes a delivery address (used by /api/addresses and /api/orders).
const { REGIONS } = require('../config');
function cleanAddress(a) {
  if (!a || typeof a !== 'object') throw new HttpError(400, 'A delivery address is required');
  const s = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const out = {
    first: s(a.first, 60), middle: s(a.middle, 2), last: s(a.last, 60),
    mobile: s(a.mobile, 10), backup: s(a.backup, 10),
    street: s(a.street, 150), subdivision: s(a.subdivision, 100), zip: s(a.zip, 10),
    city: s(a.city, 80), province: s(a.province, 80), country: s(a.country, 60) || 'Philippines',
    region: s(a.region, 60), label: s(a.label, 60),
  };
  if (!out.first || !out.last) throw new HttpError(400, 'First and last name are required');
  if (!/^9\d{9}$/.test(out.mobile)) throw new HttpError(400, 'mobile must be 10 digits starting with 9 (after +63)');
  if (out.backup && !/^\d{10}$/.test(out.backup)) throw new HttpError(400, 'backup must be 10 digits (after +63)');
  if (!out.street || !out.city || !out.province) throw new HttpError(400, 'street, city and province are required');
  if (!REGIONS.some((r) => r.name === out.region)) throw new HttpError(400, 'region must be one of: ' + REGIONS.map((r) => r.name).join(', '));
  if (!out.label) out.label = out.city;
  return out;
}
module.exports.cleanAddress = cleanAddress;
