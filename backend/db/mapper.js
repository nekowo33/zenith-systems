// Turns database rows (snake_case) into the JSON objects the API sends (camelCase).
const { LOW_STOCK } = require('../config');

// Every laptop query starts from this: the laptop, its use cases (as an array) and its rating from the laptop_ratings view.
const LAPTOP_SELECT = `
  SELECT l.*,
         COALESCE((SELECT array_agg(u.use_case ORDER BY u.use_case) FROM laptop_use_cases u WHERE u.laptop_id = l.id), '{}') AS use_cases,
         r.avg_rating, COALESCE(r.review_count, 0) AS review_count
  FROM laptops l
  LEFT JOIN laptop_ratings r ON r.laptop_id = l.id`;

function availability(stockQty) {
  if (stockQty <= 0) return 'Out of Stock';
  if (stockQty <= LOW_STOCK) return 'Low Stock';
  return 'In Stock';
}

function toLaptop(r) {
  return {
    id: r.id,
    slug: r.slug,
    brand: r.brand,
    model: r.model,
    category: r.category,
    pricePhp: r.price_php,
    cpu: r.cpu,
    gpu: r.gpu ?? null,
    ramGb: r.ram_gb,
    storageGb: r.storage_gb,
    display: r.display ?? null,
    batteryHours: r.battery_hours ?? null,
    weightKg: r.weight_kg ?? null,
    os: r.os,
    imageUrl: r.image_url ?? null,
    summary: r.summary ?? null,
    releaseYear: r.release_year ?? null,
    useCases: r.use_cases || [],
    stockQty: r.stock_qty,
    availability: availability(r.stock_qty),
    rating: { average: r.avg_rating ?? null, count: r.review_count || 0 },
  };
}

module.exports = { LAPTOP_SELECT, availability, toLaptop };
