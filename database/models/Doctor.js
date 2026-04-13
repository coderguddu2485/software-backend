import mongoose from "mongoose";

const doctorSchema = new mongoose.Schema({
  FullName: {
    type: String,
    required: true,
  },
  MobileNo: {
    type: String,
    required: true,
    unique: true 
  },
  password: {
    type: String,
    required: true
  },
  doctorId: {
    type: String,
    required: true,
    unique: true 
  },
  specialization: {
    type: String, 
    required: true
  },
  // --- New Fields Added Below ---
  description: {
    type: String,
    required: true // Stores the doctor's bio/experience
  },
  consultAudio: {
    type: Boolean,
    default: false // Whether the doctor offers audio calls
  },
  priceAudio: {
    type: Number,
    // Field is only required if consultAudio is true
    required: function() { return this.consultAudio; } 
  },
  consultVideo: {
    type: Boolean,
    default: false // Whether the doctor offers video calls
  },
  priceVideo: {
    type: Number,
    // Field is only required if consultVideo is true
    required: function() { return this.consultVideo; }
  },
  isOnline: {
    type: Boolean,
    default: false // New field to track status
  },
  isBusy: { type: Boolean, default: false },
  // ------------------------------
  role: {
    type: String,
    default: "doctor"
  }
}, {
  timestamps: true 
});

const Doctor = mongoose.model("Doctor", doctorSchema);

export default Doctor;