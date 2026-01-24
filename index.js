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

// Start server
app.listen(port, () => {
  console.log(`Local Food Lovers Server running on port ${port}`);
});
