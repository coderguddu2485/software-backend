// 1. IMPORT CORE TOOLS FIRST
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer } from 'http'; // Required for Socket.io
import { Server } from 'socket.io'; // Required for Socket.io
// 2. DEFINE PATHS IMMEDIATELY
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 3. INITIALIZE DOTENV BEFORE ANY OTHER IMPORTS
// This must happen before "userRoute" is imported
dotenv.config({ path: path.join(__dirname, '../.env') }); 

// 4. NOW IMPORT YOUR APP FILES
import express from "express";
import cors from "cors";
import { connectDB } from "../database/config/db.js";
import userRoute from "../route/userRoute.js";
import Doctor from '../database/models/Doctor.js';

const app = express();
app.use(express.json()); 
app.use(express.urlencoded({ extended: true }));
const httpServer = createServer(app); 

// 4. Define 'io' so it's not "undefined"
const io = new Server(httpServer, {
  cors: {
    origin: "*", // Allows frontend to connect
  }
});

app.use(express.json());
app.use(cors());

// Now userRoute will have access to the environment variables
app.use("/", userRoute); 

const doctorSockets = new Map();

io.on("connection", (socket) => {
  console.log("New client connected:", socket.id);

  // When a doctor logs in, they emit 'doctor-online' with their ID
  socket.on("doctor-online", async (doctorId) => {
    doctorSockets.set(socket.id, doctorId); // Map this socket to the doctor
    await Doctor.findByIdAndUpdate(doctorId, { isOnline: true });
    io.emit("status-update"); // Tell all clients to refresh the online count
  });

  socket.on("disconnect", async () => {
    const doctorId = doctorSockets.get(socket.id);
    if (doctorId) {
      await Doctor.findByIdAndUpdate(doctorId, { isOnline: false });
      doctorSockets.delete(socket.id); // Remove from active sessions
      io.emit("status-update");
    }
    console.log("Client disconnected:", socket.id);
  });
});
const PORT = process.env.PORT || 3000;
connectDB();
//

httpServer.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log("Razorpay Key Loaded:", process.env.RAZORPAY_KEY_ID ? "YES" : "NO");
});