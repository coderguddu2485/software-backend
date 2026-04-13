import mongoose from "mongoose";

const paymentSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    }, 
    doctorId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Doctor",
        required: true
    },
    amount: {
        type: Number,
        required: true
    },
    serviceType: {
        type: String,
        enum: ["audio", "video"],
        required: true
    },
    paymentStatus: {
        type: String,
        enum: ["pending", "completed", "failed"],
        default: "pending"
    },
    roomId: { type: String }, // MUST be present
    isFinished: { type: Boolean, default: false }, // New field to track session completion
    razorpayOrderId: {
        type: String,
        required: true
    }
}, { timestamps: true });

export default mongoose.model("Payment", paymentSchema);