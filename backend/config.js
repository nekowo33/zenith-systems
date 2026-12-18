// Store rules that the server enforces (the front-end shows the same numbers, but the server decides).
// Promo codes now live in the promo_codes table instead of here.
module.exports = {
  REGIONS: [
    { name: 'Metro Manila', branch: 'Manila branch', fee: 150 },
    { name: 'Luzon (outside Metro Manila)', branch: 'Manila branch', fee: 250 },
    { name: 'Visayas', branch: 'Cebu branch', fee: 200 },
    { name: 'Mindanao', branch: 'Davao branch', fee: 250 },
  ],
  PAYMENTS: ['Debit/Credit Card', 'E-Wallet'], // no cash on delivery
  MAX_ADDRESSES: 10,
  LOW_STOCK: 5,
  CATEGORIES: ['everyday', 'work', 'gaming', 'creator', 'programming', 'chromebook', 'two_in_one', 'macbook', 'budget'],
  USE_CASES: ['school', 'office', 'creating', 'gaming', 'programming'],
  // Order status flow: an order can only move forward along these arrows (or be cancelled early).
  ORDER_STATUSES: ['pending', 'paid', 'shipped', 'delivered', 'cancelled'],
  NEXT_STATUS: { pending: ['paid', 'cancelled'], paid: ['shipped', 'cancelled'], shipped: ['delivered'], delivered: [], cancelled: [] },
};
