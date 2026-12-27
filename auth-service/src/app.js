const express    = require('express');
const cors       = require('cors');
const helmet     = require('helmet');
const cookieParser = require('cookie-parser');
const rateLimit  = require('express-rate-limit');

const authRoutes = require('./routes/auth.routes');
const userRoutes = require('./routes/user.routes');
const { errorHandler } = require('./utils/errors');
const { requestLogger } = require('./utils/logger');

const app = express();

app.use(helmet());
app.use(cors({
  origin: (process.env.ALLOWED_ORIGINS || 'http://localhost:3000').split(','),
  credentials: true,
}));
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Structured request logging with correlation ID propagation
app.use(requestLogger);

// Forward correlation ID on every response
app.use((req, res, next) => {
  const cid = req.headers['x-correlation-id'];
  if (cid) res.setHeader('x-correlation-id', cid);
  // Attach tracing info so error handler can use it
  req.tracing = { correlationId: cid || 'none' };
  next();
});

// Auth rate limiter
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { success: false, errorCode: 'RATE_LIMIT_EXCEEDED', message: 'Too many auth requests.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Routes
app.use('/api/auth',  authLimiter, authRoutes);
app.use('/api/users', userRoutes);

// 404
const probes = express.Router();
app.use(probes);
app.locals.probes = probes;

app.use((req, res) => {
  res.status(404).json({ success: false, errorCode: 'NOT_FOUND', message: 'Route not found' });
});

// Centralized error handler
app.use(errorHandler('auth-service'));

module.exports = app;
