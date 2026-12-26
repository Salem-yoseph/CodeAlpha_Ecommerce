const PORT = Number(process.env.PORT) || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-in-production-vero-goods';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';
const FREE_SHIPPING_THRESHOLD = 100;
const STANDARD_SHIPPING_COST = 9.99;

if (!process.env.JWT_SECRET) {
  console.warn(
    'Warning: JWT_SECRET is not set in environment; using a development fallback secret. Set JWT_SECRET in .env for production.'
  );
}

module.exports = {
  PORT,
  JWT_SECRET,
  JWT_EXPIRES_IN,
  FREE_SHIPPING_THRESHOLD,
  STANDARD_SHIPPING_COST,
};
