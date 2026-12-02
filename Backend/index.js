import "dotenv/config";
import express from "express";
import { createServer } from "node:http";
import { Server } from "socket.io";
import dbConnection from "./src/DBConnection/MongoDBConnection.js";
import index from "./src/Routes/main.js";
import cors from "cors";
import path from "node:path";
import adminRoutes from "./src/Routes/Admin.js";

const app = express();
const port = process.env.PORT || 8000;

app.use(cors({
  origin: '*',
  methods: ["GET", "POST", "PUT", "DELETE"],
  credentials: true,
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Static folder (for old local uploads)
app.use("/uploads", express.static(path.join(process.cwd(), "uploads")));

app.use("/books", index);
app.use("/admin", adminRoutes);

app.use((error, _req, res, _next) => {
  if (error instanceof SyntaxError && error.status === 400 && "body" in error) {
    return res.status(400).json({
      message: "Invalid JSON body",
      example: { status: "Processing" }
    });
  }

  return res.status(500).json({ message: "Server error", error: error.message });
});

const server = createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST", "PUT", "DELETE"],
  },
});

app.set("io", io);

dbConnection();

server.listen(port, () => {
  console.log(`🚀 Server running on port ${port}`);
});
