// Store rules that the server enforces (the front-end shows the same numbers, but the server decides).
module.exports = {
  REGIONS: [
    { name: 'Metro Manila', branch: 'Manila branch', fee: 150 },
    { name: 'Luzon (outside Metro Manila)', branch: 'Manila branch', fee: 250 },
    { name: 'Visayas', branch: 'Cebu branch', fee: 200 },
    { name: 'Mindanao', branch: 'Davao branch', fee: 250 },
  ],
  PROMOS: { ZENITH5: 0.05 }, // code -> discount rate
  PAYMENTS: ['Debit/Credit Card', 'E-Wallet'], // no cash on delivery
  MAX_ADDRESSES: 10,
  LOW_STOCK: 5,
  // Order status flow: an order can only move forward along these arrows (or be cancelled early).
  ORDER_STATUSES: ['pending', 'paid', 'shipped', 'delivered', 'cancelled'],
  NEXT_STATUS: { pending: ['paid', 'cancelled'], paid: ['shipped', 'cancelled'], shipped: ['delivered'], delivered: [], cancelled: [] },
};
