import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';

// Routes
import healthRoutes from './routes/health.routes.js';
import userRoutes from './routes/user.routes.js';
import uploadRoutes from './routes/upload.routes.js';
import categoryRoutes from './routes/category.routes.js';
import addressRoutes from './routes/address.routes.js';
import itemRoutes from './routes/item.routes.js';
import messageRoutes from './routes/message.routes.js';
import profileRoutes from './routes/profile.routes.js';

// Middleware
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';

const app = express();

// Security & best-practice middleware
app.use(helmet());
// The browser only sends the login cookie to an origin we name.
app.use(
  cors({
    origin: process.env.CLIENT_URL ?? 'http://localhost:5173',
    credentials: true,
  }),
);
app.use(express.json());
app.use(morgan('dev'));
app.use(cookieParser());

// Behind Render's proxy every request would look like it came from one address
if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

// The limits only apply in production, so working locally never hits a 429
const skipLimit = () => process.env.NODE_ENV !== 'production';

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 1000,
  skip: skipLimit,
});
app.use(limiter);

// Login and register get a much lower limit, they are what attackers try
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  skip: skipLimit,
});
app.use('/api/users/register', authLimiter);
app.use('/api/users/logon', authLimiter);

// Routes
app.use('/api/users', userRoutes);
app.use('/api/claims', messageRoutes);
app.use('/api/health', healthRoutes);
app.use('/api/uploads', uploadRoutes);
app.use('/api/items', itemRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/addresses', addressRoutes);

// Root route
app.get('/', (_req, res) => {
  res.send('Backend API is running');
});

// Keep these last, in this order
app.use(notFound);
app.use(errorHandler);

export default app;
