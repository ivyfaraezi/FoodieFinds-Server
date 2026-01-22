import express from "express";
import cors from "cors";
import dotenv from "dotenv";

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
