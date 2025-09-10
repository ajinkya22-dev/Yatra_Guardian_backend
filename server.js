const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const passport = require('passport');
const session = require('express-session'); // Add this
const { connectDB } = require('./config/db');

// Load ENV config BEFORE loading passport strategies so they see vars
dotenv.config();

// Initialize passport configuration (now env vars are available)
require('./config/passport');

if (process.env.BASE_URL) {
  console.log('[Config] BASE_URL =', process.env.BASE_URL);
}

const app = express();

// setup cors
app.use(cors({
  origin: "*", // Allow requests from any origin (change this in production)
  credentials: true  // Allow credentials (important for cookies)
}));

// middlewares
app.use(express.json());

// ⚡ Add express-session middleware BEFORE passport.session()
app.use(session({
  secret: process.env.SESSION_SECRET || 'your_secret_key',  // Use env variable for security
  resave: false,
  saveUninitialized: false,
}));

app.use(passport.initialize());
app.use(passport.session());  // Enable persistent login sessions

// Routes import
const authRoutes = require('./routes/authRoutes');
const tripRoutes = require('./routes/tripRoutes');
const groupRoutes = require('./routes/groupRoutes');

// Use routes
app.use('/api/auth', authRoutes);
app.use('/api/trips', tripRoutes);
app.use('/api/groups', groupRoutes);

// Connect to Cosmos DB and start server
async function startServer() {
  try {
    await connectDB();
    
    const port = process.env.PORT || 5000;
    app.listen(port, () => {
      console.log(`Server running on port ${port}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer();
