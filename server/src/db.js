const mongoose = require('mongoose');

async function connectDb(uri) {
  mongoose.set('strictQuery', true);
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 4000 });
    console.log(`MongoDB connected: ${uri}`);
  } catch (err) {
    console.error('Could not connect to MongoDB. Start mongod or set MONGO_URI in .env.');
    console.error(err.message);
    process.exit(1);
  }
}

module.exports = { connectDb };
