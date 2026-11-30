import mongoose from 'mongoose';
export default async function connectDB() {
  if (!process.env.MONGO_URI) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('MONGO_URI is required in production');
    }
    return console.warn('MONGO_URI not set; API starts without database');
  }

  mongoose.connection.on('connected', () => console.log('MongoDB connected'));
  mongoose.connection.on('reconnected', () => console.log('MongoDB reconnected'));
  mongoose.connection.on('disconnected', () =>
    console.error('MongoDB disconnected'),
  );
  mongoose.connection.on('error', (error) =>
    console.error('MongoDB connection error:', error.name),
  );

  try {
    await mongoose.connect(process.env.MONGO_URI);
  } catch (error) {
    console.error('Initial MongoDB connection failed:', error.name);
    throw error;
  }
}

export function requireDatabase(req, res, next) {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ message: 'Database unavailable' });
  }
  next();
}
