const express = require('express');
const { MongoClient, ObjectId } = require('mongodb');

const app = express();
const port = process.env.PORT || 4000;

// Enhanced logging
console.log('Starting transactions service...');
console.log('MongoDB URI:', process.env.MONGO_URI || 'mongodb://mongo:27017/bank_app');

app.use(express.json());
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
  next();
});

const mongoUri = process.env.MONGO_URI || 'mongodb://mongo:27017/bank_app';
const client = new MongoClient(mongoUri);

// Connection with retry logic
async function connectToMongo() {
  try {
    console.log('Attempting MongoDB connection...');
    await client.connect();
    await client.db().command({ ping: 1 });
    console.log('Successfully connected to MongoDB!');
  } catch (err) {
    console.error('MongoDB connection failed:', err);
    process.exit(1);
  }
}

connectToMongo();

app.get('/api/transactions', async (req, res) => {
  console.log('Handling request for all users transactions');

  try {
    const db = client.db('bank_app');
    const users = await db.collection('users').find({}).toArray();

    const result = users.map(user => ({
      userId: user._id,
      first_name: user.first_name,
      last_name: user.last_name,
      email: user.email,
      balance: user.balance,
      transactions: user.transactions || []
    }));

    console.log(`Returning transactions for ${result.length} users`);
    res.json(result);
  } catch (err) {
    console.error('Error fetching all transactions:', err);
    res.status(500).json({ error: 'Server Error', details: err.message });
  }
});

app.get('/api/transactions/:userId', async (req, res) => {
  console.log(`Handling request for user: ${req.params.userId}`);
  
  try {
    const db = client.db('bank_app');
    
    // Validate user ID
    let userId;
    try {
      userId = new ObjectId(req.params.userId);
    } catch (err) {
      console.error('Invalid user ID format:', err);
      return res.status(400).json({ error: 'Invalid user ID format' });
    }

    // Check user exists
    const user = await db.collection('users').findOne({ _id: userId });
    if (!user) {
      console.log('User not found in database');
      return res.status(404).json({ error: 'User not found' });
    }

    console.log(`Found user with ${user.transactions?.length || 0} transactions`);
    
    const transactions = (user.transactions || []).map(tx => ({
      type: tx.type,
      amount: tx.amount,
      date: tx.date
    }));

    console.log(`Returning ${transactions.length} transactions`);
    res.json({
      userId: user._id,
      first_name: user.first_name,
      last_name: user.last_name,
      email: user.email,
      balance: user.balance,
      transactions
    });
    
  } catch (err) {
    console.error('Error processing request:', err);
    res.status(500).json({ error: 'Server Error', details: err.message });
  }
});

app.listen(port, '0.0.0.0', () => {
  console.log(`Transactions service running on port ${port}`);
});