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

// Start server
app.listen(port, () => {
  console.log(`Local Food Lovers Server running on port ${port}`);
});
