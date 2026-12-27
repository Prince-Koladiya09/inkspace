const express  = require('express');
const cors     = require('cors');
const helmet   = require('helmet');

const commentRoutes = require('./routes/comment.routes');
const { errorHandler } = require('./utils/errors');
const { requestLogger } = require('./utils/logger');

const app = express();

app.use(helmet());
app.use(cors({
  origin: (process.env.ALLOWED_ORIGINS || 'http://localhost:3000').split(','),
  credentials: true,
}));
app.use(express.json({ limit: '50kb' }));
app.use(requestLogger);

app.use((req, res, next) => {
  const cid = req.headers['x-correlation-id'];
  if (cid) res.setHeader('x-correlation-id', cid);
  req.tracing = { correlationId: cid || 'none' };
  next();
});

app.use('/api/comments', commentRoutes);

const probes = express.Router();
app.use(probes);
app.locals.probes = probes;

app.use((req, res) => {
  res.status(404).json({ success: false, errorCode: 'NOT_FOUND', message: 'Route not found' });
});

app.use(errorHandler('comment-service'));

module.exports = app;
