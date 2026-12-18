// OpenAPI 3 description of the Zenith REST API. Served as interactive docs at /api/docs (Swagger UI).
const ok = (description, example) => ({ description, content: { 'application/json': { example } } });
const err = (description, message) => ok(description, { error: message });
const body = (example, required = true) => ({ required, content: { 'application/json': { example } } });
const secured = [{ bearerAuth: [] }];
const idParam = (name = 'id', desc = 'Numeric id') => ({ name, in: 'path', required: true, schema: { type: 'integer' }, description: desc });
const q = (name, description, type = 'string', extra = {}) => ({ name, in: 'query', required: false, description, schema: { type, ...extra } });

const laptop = {
  id: 1, slug: 'acer-aspire-5-i5-1335u', brand: 'Acer', model: 'Aspire 5 (Core i5-1335U)', category: 'everyday', pricePhp: 32990,
  cpu: 'Intel Core i5-1335U', gpu: null, ramGb: 16, storageGb: 512, display: '15.6-inch FHD IPS', batteryHours: 8.5, weightKg: 1.7,
  os: 'Windows 11 Home', imageUrl: '/images/laptops/acer-aspire-5-i5-1335u.png', summary: '...', releaseYear: 2024,
  useCases: ['office', 'school'], stockQty: 12, availability: 'In Stock', rating: { average: 4.5, count: 2 },
};
const address = { first: 'Maria', middle: 'S', last: 'Cruz', mobile: '9171234567', backup: '', street: '12 Rizal St', subdivision: 'Sunrise Village',
  zip: '6400', city: 'Catarman', province: 'Northern Samar', country: 'Philippines', region: 'Visayas' };
const order = {
  id: 7, subtotalPhp: 64990, discountPhp: 3250, deliveryFeePhp: 200, totalPhp: 61940, promoCode: 'ZENITH5', paymentMethod: 'E-Wallet',
  region: 'Visayas', branch: 'Cebu branch', status: 'shipped', createdAt: '2026-12-10T03:21:00Z',
  shipping: { name: 'Maria S Cruz', phone: '+639171234567', backupPhone: null, address: '12 Rizal St, Sunrise Village, Catarman, Northern Samar, 6400, Philippines' },
  items: [{ id: 9, quantity: 1, unitPricePhp: 64990, laptop: { id: 4, brand: 'ASUS', model: 'TUF Gaming A15' } }],
  history: [{ status: 'pending', note: 'Order placed.', at: '2026-12-10T03:21:00Z' }, { status: 'paid', note: 'Payment confirmed.', at: '2026-12-10T05:00:00Z' }],
};

module.exports = {
  openapi: '3.0.3',
  info: {
    title: 'Zenith Systems API',
    version: '2.0.0',
    description: 'REST API for Zenith Systems, an online laptop store in the Philippines (prices in PHP).\n\n' +
      '**Stack:** Node.js + Express, PostgreSQL on Supabase (`pg` driver), JWT + bcrypt.\n\n' +
      '**Try it:** call `POST /api/auth/login` with a demo account, copy the `token`, click **Authorize** and paste it.\n' +
      'Demo accounts: `admin@zenith.ph` / `Admin12345` (admin) and `juan@zenith.ph` / `Customer123` (customer).\n\n' +
      'Every error has the same shape: `{ "error": "message" }`.',
  },
  servers: [{ url: '/', description: 'This server' }],
  tags: [
    { name: 'System' }, { name: 'Auth' }, { name: 'Laptops' }, { name: 'Reviews' }, { name: 'Quiz' }, { name: 'Promos' },
    { name: 'Cart', description: 'Needs a customer token' }, { name: 'Addresses', description: 'Needs a customer token' },
    { name: 'Orders', description: 'Needs a customer token' }, { name: 'Admin', description: 'Needs a token of an admin account' },
  ],
  components: { securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } } },
  paths: {
    '/api/health': { get: { tags: ['System'], summary: 'Is the API and the Supabase database up?', responses: {
      200: ok('Healthy', { status: 'ok', database: 'connected', provider: 'Supabase (PostgreSQL)', latencyMs: 41, laptops: 20 }),
      503: ok('Database unreachable', { status: 'error', database: 'unreachable' }) } } },

    '/api/auth/register': { post: { tags: ['Auth'], summary: 'Create a customer account', description: 'Password is stored as a bcrypt hash. Rate limited: 10 tries per 15 min.',
      requestBody: body({ fullName: 'Juan Dela Cruz', email: 'juan2@example.com', password: 'secret123' }),
      responses: { 201: ok('Created', { token: 'eyJhbGciOi...', user: { id: 3, fullName: 'Juan Dela Cruz', email: 'juan2@example.com', role: 'customer' } }),
        400: err('Bad input', 'password must be 8 to 72 characters'), 409: err('Email taken', 'Email already registered'), 429: err('Too many tries', 'Too many attempts. Please wait 15 minutes and try again.') } } },
    '/api/auth/login': { post: { tags: ['Auth'], summary: 'Log in and get a JWT (valid 7 days)',
      requestBody: body({ email: 'juan@zenith.ph', password: 'Customer123' }),
      responses: { 200: ok('Logged in', { token: 'eyJhbGciOi...', user: { id: 2, fullName: 'Juan Dela Cruz', email: 'juan@zenith.ph', role: 'customer' } }),
        401: err('Wrong email or password', 'Invalid email or password'), 429: err('Too many tries', 'Too many attempts. Please wait 15 minutes and try again.') } } },
    '/api/auth/me': { get: { tags: ['Auth'], summary: 'Who am I?', security: secured, responses: {
      200: ok('Current user', { user: { id: 2, fullName: 'Juan Dela Cruz', email: 'juan@zenith.ph', role: 'customer' } }), 401: err('No or bad token', 'Authentication required') } } },

    '/api/laptops': { get: { tags: ['Laptops'], summary: 'List, search, filter, sort and page the catalog',
      parameters: [q('q', 'Search brand, model, CPU or GPU', 'string', { example: 'rtx' }),
        q('category', 'everyday, work, gaming, creator, programming, chromebook, two_in_one, macbook, budget'),
        q('brand', 'e.g. Lenovo'), q('useCase', 'school, office, creating, gaming, programming'),
        q('minPrice', 'PHP', 'integer'), q('maxPrice', 'PHP', 'integer'), q('availability', 'in, low or out'),
        q('sort', 'price_asc, price_desc, newest, rating'), q('page', 'Default 1', 'integer'), q('limit', '1-100, default 12', 'integer')],
      responses: { 200: ok('A page of laptops', { items: [laptop], total: 20, page: 1, limit: 12, pages: 2 }), 400: err('Bad filter', 'Invalid category') } } },
    '/api/laptops/featured': { get: { tags: ['Laptops'], summary: '6 newest in-stock laptops', responses: { 200: ok('Featured', { items: [laptop] }) } } },
    '/api/laptops/brands': { get: { tags: ['Laptops'], summary: 'Brands with laptop counts', responses: { 200: ok('Brands', { brands: [{ brand: 'Acer', count: 2 }] }) } } },
    '/api/laptops/compare': { get: { tags: ['Laptops'], summary: 'Get 2-3 laptops side by side', parameters: [{ ...q('ids', 'Comma-separated ids', 'string', { example: '1,2,3' }), required: true }],
      responses: { 200: ok('Laptops in the order asked', { items: [laptop] }), 400: err('Wrong count', 'Provide 2 to 3 distinct ids') } } },
    '/api/laptops/{id}': { get: { tags: ['Laptops'], summary: 'One laptop', parameters: [idParam()], responses: { 200: ok('Laptop', laptop), 404: err('Not found', 'Laptop not found') } } },

    '/api/laptops/{id}/reviews': {
      get: { tags: ['Reviews'], summary: 'Reviews and rating summary for a laptop', parameters: [idParam()], responses: { 200: ok('Reviews',
        { summary: { average: 4.5, count: 2, breakdown: { 5: 1, 4: 1, 3: 0, 2: 0, 1: 0 } }, reviews: [{ id: 1, rating: 5, title: 'Great for school', body: '...', author: 'Juan D.', verified: true, createdAt: '2026-12-01T00:00:00Z' }] }) } },
      post: { tags: ['Reviews'], summary: 'Write (or edit) your review', security: secured, parameters: [idParam()],
        requestBody: body({ rating: 5, title: 'Worth it', body: 'Fast, light and the battery lasts all day.' }),
        responses: { 201: ok('Created', { id: 4, created: true }), 200: ok('Your earlier review was updated', { id: 4, created: false }), 400: err('Bad input', 'rating must be a whole number from 1 to 5') } } },
    '/api/laptops/{id}/reviews/mine': { delete: { tags: ['Reviews'], summary: 'Delete your review', security: secured, parameters: [idParam()], responses: { 200: ok('Deleted', { ok: true }) } } },

    '/api/quiz/recommend': { post: { tags: ['Quiz'], summary: 'Find My Laptop: top 3 matches for 5 answers',
      requestBody: body({ use: 'school', portability: 'carry', budget: '30to50k', priority: 'battery', platform: 'any' }),
      description: 'use: school, light, office, gaming, creating, programming · portability: desk, carry, both · budget: under30k, 30to50k, 50to80k, 80kplus · priority: battery, power, light, screen, price · platform: windows, mac, any',
      responses: { 200: ok('Matches', { matches: [{ rank: 1, score: 92, laptop, reason: 'Chosen because it is made for schoolwork, it is inside your budget and the battery lasts about 16 hours.' }], others: [{ laptop, diffPhp: 4990 }] }),
        400: err('Bad answer', 'budget must be one of: under30k, 30to50k, 50to80k, 80kplus') } } },

    '/api/promos/{code}': { get: { tags: ['Promos'], summary: 'Check a promo code against a subtotal', parameters: [{ name: 'code', in: 'path', required: true, schema: { type: 'string', example: 'ZENITH5' } }, q('subtotal', 'PHP', 'integer', { example: 50000 })],
      responses: { 200: ok('Valid', { promo: { code: 'ZENITH5', description: '5% off any order', discountPercent: 5, minSpendPhp: 0, discountPhp: 2500 } }), 400: err('Invalid, expired or below minimum spend', 'That promo code is not valid') } } },

    '/api/cart': {
      get: { tags: ['Cart'], summary: 'My cart', security: secured, responses: { 200: ok('Cart', { items: [{ id: 5, quantity: 1, laptop }], totalPhp: 32990, count: 1 }) } },
      post: { tags: ['Cart'], summary: 'Add a laptop (adds to quantity if already there)', security: secured, requestBody: body({ laptopId: 1, quantity: 1 }),
        responses: { 200: ok('Updated cart', { items: [], totalPhp: 0, count: 0 }), 400: err('Not enough stock', 'Only 3 in stock'), 404: err('Unknown laptop', 'Laptop not found') } } },
    '/api/cart/merge': { post: { tags: ['Cart'], summary: 'Merge the guest (browser) cart after login', security: secured, requestBody: body({ items: [{ laptopId: 1, quantity: 2 }] }), responses: { 200: ok('Merged cart', { items: [], totalPhp: 0, count: 0 }) } } },
    '/api/cart/{itemId}': {
      patch: { tags: ['Cart'], summary: 'Change quantity', security: secured, parameters: [idParam('itemId', 'Cart item id')], requestBody: body({ quantity: 2 }), responses: { 200: ok('Updated cart', {}), 404: err('Not yours', 'Cart item not found') } },
      delete: { tags: ['Cart'], summary: 'Remove an item', security: secured, parameters: [idParam('itemId', 'Cart item id')], responses: { 200: ok('Updated cart', {}) } } },

    '/api/addresses': {
      get: { tags: ['Addresses'], summary: 'My address book', security: secured, responses: { 200: ok('Addresses', { addresses: [{ id: 1, label: 'Home', ...address }] }) } },
      post: { tags: ['Addresses'], summary: 'Save an address (max 10)', security: secured, requestBody: body({ label: 'Home', ...address }), responses: { 201: ok('Saved', { address: { id: 2, label: 'Home', ...address } }), 400: err('Bad input', 'mobile must be 10 digits starting with 9 (after +63)') } } },
    '/api/addresses/{id}': { delete: { tags: ['Addresses'], summary: 'Delete one of my addresses', security: secured, parameters: [idParam()], responses: { 200: ok('Deleted', { ok: true }) } } },

    '/api/orders': {
      post: { tags: ['Orders'], summary: 'Check out the whole cart (one database transaction)', security: secured,
        description: 'Locks the laptop rows, verifies stock, computes subtotal, promo discount and delivery fee on the server, inserts the order, its items and its first status-history row, reduces stock and empties the cart. Any failure rolls everything back.',
        requestBody: body({ paymentMethod: 'E-Wallet', promoCode: 'ZENITH5', address }),
        responses: { 201: ok('Order placed', { orderId: 7, subtotalPhp: 64990, discountPhp: 3250, deliveryFeePhp: 200, totalPhp: 61940, promoCode: 'ZENITH5', status: 'pending', branch: 'Cebu branch' }),
          400: err('Empty cart, bad address, bad promo or not enough stock', 'Your cart is empty') } },
      get: { tags: ['Orders'], summary: 'My orders, newest first', security: secured, responses: { 200: ok('Orders', { orders: [order] }) } } },
    '/api/orders/{id}': { get: { tags: ['Orders'], summary: 'One of my orders with its tracking history', security: secured, parameters: [idParam()], responses: { 200: ok('Order', { order }), 404: err('Not found or not yours', 'Order not found') } } },

    '/api/admin/stats': { get: { tags: ['Admin'], summary: 'Dashboard numbers (SQL aggregates)', security: secured, responses: {
      200: ok('Stats', { orders: 6, revenuePhp: 401230, averageOrderPhp: 80246, customers: 3, byStatus: { pending: 2, paid: 1, shipped: 1, delivered: 1, cancelled: 1 }, lowStock: 6, outOfStock: 1, activeLaptops: 20,
        topSellers: [{ id: 4, name: 'ASUS TUF Gaming A15', units: 2, revenuePhp: 129980 }], byRegion: [{ region: 'Visayas', orders: 3, revenuePhp: 200000 }] }),
      403: err('Not an admin', 'Admin access only') } } },
    '/api/admin/orders': { get: { tags: ['Admin'], summary: 'All orders (optionally by status)', security: secured, parameters: [q('status', 'pending, paid, shipped, delivered, cancelled')], responses: { 200: ok('Orders', { orders: [{ ...order, customer: { name: 'Juan Dela Cruz', email: 'juan@zenith.ph' } }] }) } } },
    '/api/admin/orders/{id}/status': { patch: { tags: ['Admin'], summary: 'Move an order forward (pending → paid → shipped → delivered, or cancel)', security: secured, parameters: [idParam()],
      requestBody: body({ status: 'paid', note: 'GCash reference 1234' }), responses: { 200: ok('Changed', { id: 7, status: 'paid' }), 400: err('Not allowed', 'An order that is delivered cannot be changed to cancelled') } } },
    '/api/admin/laptops': {
      get: { tags: ['Admin'], summary: 'Whole catalog, including hidden laptops', security: secured, responses: { 200: ok('Laptops', { laptops: [{ ...laptop, isActive: true, unitsSold: 3 }] }) } },
      post: { tags: ['Admin'], summary: 'Add a laptop', security: secured, requestBody: body({ brand: 'Lenovo', model: 'IdeaPad Slim 5', category: 'everyday', pricePhp: 45990, cpu: 'AMD Ryzen 7 8845HS', ramGb: 16, storageGb: 512, os: 'Windows 11 Home', stockQty: 8, useCases: ['school', 'office'], display: '14-inch WUXGA OLED', batteryHours: 12, weightKg: 1.46 }),
        responses: { 201: ok('Created', { laptop: { ...laptop, isActive: true } }), 400: err('Bad input', 'pricePhp is required'), 409: err('Duplicate', 'A laptop with this brand and model already exists') } } },
    '/api/admin/laptops/{id}': {
      patch: { tags: ['Admin'], summary: 'Change any laptop field(s)', security: secured, parameters: [idParam()], requestBody: body({ pricePhp: 44990, stockQty: 15, isActive: true }), responses: { 200: ok('Updated', { laptop: { ...laptop, isActive: true } }) } },
      delete: { tags: ['Admin'], summary: 'Delete a laptop that was never ordered', security: secured, parameters: [idParam()], responses: { 200: ok('Deleted', { ok: true }), 409: err('Has orders', 'This laptop appears in past orders, so it cannot be deleted. Hide it instead.') } } },
    '/api/admin/promos': {
      get: { tags: ['Admin'], summary: 'All promo codes with usage counts', security: secured, responses: { 200: ok('Promos', { promos: [{ code: 'ZENITH5', description: '5% off any order', discountPercent: 5, minSpendPhp: 0, expiresAt: null, isActive: true, timesUsed: 2 }] }) } },
      post: { tags: ['Admin'], summary: 'Create a promo code', security: secured, requestBody: body({ code: 'PASKO10', description: 'Christmas sale: 10% off ₱50,000+', discountPercent: 10, minSpendPhp: 50000, expiresAt: '2026-12-31T23:59:59+08:00' }), responses: { 201: ok('Created', {}), 409: err('Exists', 'That code already exists') } } },
    '/api/admin/promos/{code}': { patch: { tags: ['Admin'], summary: 'Turn a promo code on or off', security: secured, parameters: [{ name: 'code', in: 'path', required: true, schema: { type: 'string' } }], requestBody: body({ isActive: false }), responses: { 200: ok('Updated', {}) } } },
  },
};
