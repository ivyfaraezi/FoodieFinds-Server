import dns from "node:dns";
dns.setServers(["8.8.8.8", "8.8.4.4"]);

import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { MongoClient, ServerApiVersion, ObjectId } from "mongodb";

dotenv.config();

const app = express();
const port = process.env.PORT || 5000;

// Middleware
app.use(
  cors({
    origin: ["https://foodiefinds-450ce.web.app"],
    credentials: true,
  }),
);
app.use(express.json());

// MongoDB Connection with caching for serverless
const uri = process.env.MONGODB_URI;
let cachedClient = null;
let cachedDb = null;

async function connectToDatabase() {
  if (cachedClient && cachedDb) {
    return { client: cachedClient, db: cachedDb };
  }

  const client = new MongoClient(uri, {
    serverApi: {
      version: ServerApiVersion.v1,
      strict: true,
      deprecationErrors: true,
    },
  });

  await client.connect();
  const db = client.db("foodiefinds");

  cachedClient = client;
  cachedDb = db;

  console.log("Connected to MongoDB!");
  return { client, db };
}

// ============ ROOT ROUTES ============

app.get("/", (req, res) => {
  res.send("Local Food Lovers Network Server is running!");
});

app.get("/health", (req, res) => {
  res.send({ status: "OK", timestamp: new Date() });
});

// ============ USER ROUTES ============

// Save or update user on login/register
app.post("/api/users", async (req, res) => {
  try {
    const { db } = await connectToDatabase();
    const usersCollection = db.collection("users");

    const user = req.body;
    const query = { email: user.email };
    const options = { upsert: true };
    const updateDoc = {
      $set: {
        ...user,
        lastLogin: new Date(),
      },
      $setOnInsert: {
        createdAt: new Date(),
      },
    };
    const result = await usersCollection.updateOne(query, updateDoc, options);
    res.send(result);
  } catch (error) {
    res.status(500).send({ error: error.message });
  }
});

// Get user by email
app.get("/api/users/:email", async (req, res) => {
  try {
    const { db } = await connectToDatabase();
    const usersCollection = db.collection("users");

    const email = req.params.email;
    const user = await usersCollection.findOne({ email });
    res.send(user || {});
  } catch (error) {
    res.status(500).send({ error: error.message });
  }
});

// ============ REVIEW ROUTES ============

// Create a new review
app.post("/api/reviews", async (req, res) => {
  try {
    const { db } = await connectToDatabase();
    const reviewsCollection = db.collection("reviews");

    const review = req.body;
    review.createdAt = new Date();

    const result = await reviewsCollection.insertOne(review);
    res.send(result);
  } catch (error) {
    res.status(500).send({ error: error.message });
  }
});

// Get all reviews (sorted by date descending) with optional search
app.get("/api/reviews", async (req, res) => {
  try {
    const { db } = await connectToDatabase();
    const reviewsCollection = db.collection("reviews");

    const { search } = req.query;
    let query = {};

    // Search by food name using $regex
    if (search) {
      query.foodName = { $regex: search, $options: "i" };
    }

    const reviews = await reviewsCollection
      .find(query)
      .sort({ createdAt: -1 })
      .toArray();
    res.send(reviews);
  } catch (error) {
    res.status(500).send({ error: error.message });
  }
});

// Get featured reviews (top 6 by rating)
app.get("/api/reviews/featured", async (req, res) => {
  try {
    const { db } = await connectToDatabase();
    const reviewsCollection = db.collection("reviews");

    const reviews = await reviewsCollection
      .find({})
      .sort({ rating: -1, createdAt: -1 })
      .limit(6)
      .toArray();
    res.send(reviews);
  } catch (error) {
    res.status(500).send({ error: error.message });
  }
});

// Get reviews by user email (for My Reviews page)
app.get("/api/reviews/user/:email", async (req, res) => {
  try {
    const { db } = await connectToDatabase();
    const reviewsCollection = db.collection("reviews");

    const email = req.params.email;
    const reviews = await reviewsCollection
      .find({ userEmail: email })
      .sort({ createdAt: -1 })
      .toArray();
    res.send(reviews);
  } catch (error) {
    res.status(500).send({ error: error.message });
  }
});

// Get single review by ID
app.get("/api/reviews/:id", async (req, res) => {
  try {
    const { db } = await connectToDatabase();
    const reviewsCollection = db.collection("reviews");

    const id = req.params.id;
    const review = await reviewsCollection.findOne({ _id: new ObjectId(id) });
    if (!review) {
      return res.status(404).send({ error: "Review not found" });
    }
    res.send(review);
  } catch (error) {
    res.status(500).send({ error: error.message });
  }
});

// Update review
app.put("/api/reviews/:id", async (req, res) => {
  try {
    const { db } = await connectToDatabase();
    const reviewsCollection = db.collection("reviews");

    const id = req.params.id;
    const updatedReview = req.body;
    delete updatedReview._id;
    updatedReview.updatedAt = new Date();

    const result = await reviewsCollection.updateOne(
      { _id: new ObjectId(id) },
      { $set: updatedReview },
    );
    res.send(result);
  } catch (error) {
    res.status(500).send({ error: error.message });
  }
});

// Delete review
app.delete("/api/reviews/:id", async (req, res) => {
  try {
    const { db } = await connectToDatabase();
    const reviewsCollection = db.collection("reviews");

    const id = req.params.id;
    const result = await reviewsCollection.deleteOne({
      _id: new ObjectId(id),
    });
    res.send(result);
  } catch (error) {
    res.status(500).send({ error: error.message });
  }
});

// ============ FAVORITES ROUTES ============

// Add to favorites
app.post("/api/favorites", async (req, res) => {
  try {
    const { db } = await connectToDatabase();
    const favoritesCollection = db.collection("favorites");

    const favorite = req.body;

    // Check if already favorited
    const existing = await favoritesCollection.findOne({
      userEmail: favorite.userEmail,
      reviewId: favorite.reviewId,
    });

    if (existing) {
      return res.status(400).send({ error: "Already in favorites" });
    }

    favorite.addedAt = new Date();
    const result = await favoritesCollection.insertOne(favorite);
    res.send(result);
  } catch (error) {
    res.status(500).send({ error: error.message });
  }
});

// Get favorites by user email
app.get("/api/favorites/:email", async (req, res) => {
  try {
    const { db } = await connectToDatabase();
    const favoritesCollection = db.collection("favorites");

    const email = req.params.email;
    const favorites = await favoritesCollection
      .find({ userEmail: email })
      .sort({ addedAt: -1 })
      .toArray();
    res.send(favorites);
  } catch (error) {
    res.status(500).send({ error: error.message });
  }
});

// Delete a favorite
app.delete("/api/favorites/:id", async (req, res) => {
  try {
    const { db } = await connectToDatabase();
    const favoritesCollection = db.collection("favorites");

    const id = req.params.id;
    const result = await favoritesCollection.deleteOne({
      _id: new ObjectId(id),
    });
    res.send(result);
  } catch (error) {
    res.status(500).send({ error: error.message });
  }
});

// Start server for local development
if (process.env.NODE_ENV !== "production") {
  app.listen(port, () => {
    console.log(`Local Food Lovers Server running on port ${port}`);
  });
}

// Export for Vercel
export default app;
