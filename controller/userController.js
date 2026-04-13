// Add .js to the end of the import path
import mongoose from 'mongoose';
import User from '../database/models/User.js'; 
import Doctor from '../database/models/Doctor.js';
import Payment from '../database/models/Payment.js'; // Import your model
import crypto from 'node:crypto'; // The 'node:' prefix is the modern way to call built-in modules
import Razorpay from 'razorpay';
let razorpayInstance;
const getRazorpay = () => {
    if (!razorpayInstance) {
        razorpayInstance = new Razorpay({
            key_id: process.env.RAZORPAY_KEY_ID,
            key_secret: process.env.RAZORPAY_KEY_SECRET,
        });
    }
    return razorpayInstance;
};
// User Registration Function



export const register = async (req, res) => {
  try {
    const { FullName,MobileNo,password } = req.body;
    const user = new User({ FullName, MobileNo,password });
    console.log(user);
    await user.save();
    res.json({ message: user });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not save user" });
  }
  };



  /// login function
//verifyPayment

export const Login = async (req, res) => {
  try {
    const { identifier, password } = req.body; 

    // Search for the user using the MobileNo field
 const user = await User.findOne({ MobileNo: identifier.trim() });

    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    if (user.password !== password) {
      return res.status(401).json({ error: "Invalid password" });
    }

    res.status(200).json({ message: "Login successful", user });
  } catch (error) {
    res.status(500).json({ error: "Server error" });
  }
};

// Get Doctors by Specialization Function


export const getDoctorsBySpecialization = async (req, res) => {
  try {
    // We use req.params because the data is part of the URL path
    const { specialization } = req.params; 

    // Find doctors where specialization matches (case-insensitive)
    const doctors = await Doctor.find({ 
      specialization: { $regex: new RegExp(specialization, "i") } 
    });

    if (doctors.length === 0) {
      return res.status(404).json({ message: `No doctors found for ${specialization}` });
    }

    res.status(200).json(doctors);
  } catch (error) {
    res.status(500).json({ error: "Server error" });
  }
};


// Doctor Registration Function (New) - This is an additional function to handle doctor registration, which can be called from a new route if needed.


export const registerDoctor = async (req, res) => {
  try {
    // 1. Log the data to verify incoming fields from frontend
    console.log("Doctor registration data received:", req.body);

    // 2. Destructure all new fields from the request body
    const { 
      FullName, 
      MobileNo, 
      password, 
      doctorId, 
      specialization,
      description,    // New field
      consultAudio,   // New field (Boolean)
      priceAudio,     // New field (Number)
      consultVideo,   // New field (Boolean)
      priceVideo      // New field (Number)
    } = req.body;

    // 3. Check if doctor already exists (by Mobile or Doctor ID)
    const existingDoctor = await Doctor.findOne({ 
      $or: [{ MobileNo }, { doctorId }] 
    });

    if (existingDoctor) {
      return res.status(400).json({ error: "Mobile Number or Doctor ID already registered" });
    }
  //getDoctorRequests
    // 4. Create the new Doctor with all specialized fields
    const newDoctor = new Doctor({
      FullName,
      MobileNo,
      password, // Note: In a real app, use bcrypt to hash this
      doctorId,
      specialization,
      description,
      consultAudio,
      priceAudio: consultAudio ? priceAudio : undefined, // Save price only if audio is offered
      consultVideo,
      priceVideo: consultVideo ? priceVideo : undefined, // Save price only if video is offered
      isOnline: false, // Ensure initial state
      isBusy: false    // Explicitly set isBusy to false
    });

    // 5. Save to MongoDB
    await newDoctor.save();

    res.status(201).json({ 
      message: "Doctor registered successfully", 
      doctor: { 
        FullName, 
        specialization,
        consultTypes: {
          audio: consultAudio,
          video: consultVideo
        }
      } 
    });
  } catch (error) {
    console.error("Registration Error:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

// for the taking the data of roomId and onclick on join new Videoroom open where doctor and patient can talk to each other in video call

// Route 1: Create Order


// backend/route/userRoute.js

export const createOrder = async (req, res) => {
    const { amount, doctorId, userId, serviceType } = req.body;
    const rzp = getRazorpay();
    console.log("Creating order with amount:", amount, "for user:", userId, "and doctor:", doctorId, "service type:", serviceType);
    const options = {
        amount: amount * 100, // amount in paise
        currency: "INR",
        receipt: `receipt_${Date.now()}`,
    };
    try {
        const order = await rzp.orders.create(options);
        
        // Required: Store the intent in your database
        const newPayment = new Payment({
            userId,
            doctorId,
            amount,
            serviceType, // captures whether user choose audio or video
            paymentStatus: 'pending',
            razorpayOrderId: order.id 
        });
     
        await newPayment.save();
        res.json(order); 
    } catch (err) {
        console.error(err);
        res.status(500).send("Error creating order");
    }
};

// Function 2: Verifies payment and generates the Room ID for the service
export const verifyPayment = async (req, res) => {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature,doctorId } = req.body;
    
    const body = razorpay_order_id + "|" + razorpay_payment_id;
    const expectedSign = crypto
        .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
        .update(body.toString())
        .digest("hex");

    if (razorpay_signature === expectedSign) {
        // Generate Room ID only AFTER successful payment
        const generatedRoomId = "room_" + Math.random().toString(36).substring(7);
        
        await Payment.findOneAndUpdate(
            { razorpayOrderId: razorpay_order_id }, 
            { 
                paymentStatus: 'completed', 
                razorpayPaymentId: razorpay_payment_id,
                roomId: generatedRoomId,
            }
        );

        await Doctor.findByIdAndUpdate(doctorId, { isBusy: true });

       res.status(200).json({ 
            success: true, 
            roomId: generatedRoomId,
            message: "Payment verified. Doctor is now busy." 
        });
    } else {
        res.status(400).json({ success: false, message: "Verification failed"});
    }
};

// Function 3: Final check before entering the video/audio room
export const joinVideoRoom = async (req, res) => {
  try {
    const { roomId, userId } = req.body; 
    const activeSession = await Payment.findOne({ 
      roomId, userId, paymentStatus: 'completed' 
    });

    if (!activeSession) {
      return res.status(403).json({ error: "Valid payment not found" });
    }

    res.status(200).json({ message: "Access Granted", service: activeSession.serviceType });
  } catch (error) { 
    res.status(500).json({ error: "Server error" });
  }
};

// zFolder/backend/controller/userController.js

export const getDoctorsBySpecializationAndService = async (req, res) => {
  try {
    const { specialization } = req.params; 
    const { type } = req.query; // Capture 'video' or 'audio' from the URL query

    // Base query for specialization (case-insensitive)
    let query = { 
      specialization: { $regex: new RegExp(specialization, "i") },
      isOnline: true, // Only show doctors who are online
      isBusy: false   // Only show doctors who are not currently in a call
    };

    // New filtering logic: Only return doctors offering the requested service
    if (type === 'video') {
      query.consultVideo = true;
     query.priceVideo = { $gt: 0 };
    } else if (type === 'audio') {
      query.consultAudio = true;
      query.priceAudio = { $gt: 0 };
    }

    const doctors = await Doctor.find(query);

    if (doctors.length === 0) {
      return res.status(404).json({ message: `No doctors found for ${specialization}` });
    }
    
    res.status(200).json(doctors);
  } catch (error) {
    res.status(500).json({ error: "Server error" });
  }
};

//online doctor status update function count the online doctor and show in the frontend

export const getOnlineCount = async (req, res) => {
  try {
    const count = await Doctor.countDocuments({isOnline: true, isBusy: false});
    res.status(200).json({ count });
  } catch (error) {
    res.status(500).json({ error: "Server error" });
  }
};


// status of the doctor online or offline and update the status in the database and show in the frontend
export const toggleDoctorStatus = async (req, res) => {
  console.log("Toggle status request received with data:", req.body); // Debug log to verify incoming data
  try {
    const { doctorId, status } = req.body;

    // 1. Create a dynamic query object
    let query = { doctorId: doctorId }; // Start by assuming it's your custom string ID

    // 2. If it's a valid 24-char hex string, also allow searching by MongoDB _id
    if (mongoose.Types.ObjectId.isValid(doctorId)) {
      query = { 
        $or: [
          { doctorId: doctorId }, 
          { _id: new mongoose.Types.ObjectId(doctorId) } 
        ] 
      };
    }

    const updatedDoctor = await Doctor.findOneAndUpdate(
      query,
      { isOnline: status },
      { new: true }
    );

    if (!updatedDoctor) {
      return res.status(404).json({ error: "Doctor not found" });
    }

    res.status(200).json({ success: true, isOnline: updatedDoctor.isOnline });
  } catch (error) {
    console.error("Update Error:", error);
    res.status(500).json({ error: "Failed to update status" });
  }
};

// zFolder/backend/controller/userController.js

export const getDoctorRequests = async (req, res) => {
  try {
    const { doctorId } = req.params;

    const requests = await Payment.aggregate([
      {
        $match: {
          // This matches the string ID even if the DB hasn't converted it to ObjectId yet
          $or: [
            { doctorId: new mongoose.Types.ObjectId(doctorId) },
            { doctorId: doctorId } 
          ],
          paymentStatus: "completed"
        }
      },
      {
        // This "joins" the User collection (like populate)
        $lookup: {
          from: "users",       // The actual name of your users collection in MongoDB
          localField: "userId",
          foreignField: "_id",
          as: "patientDetails"
        }
      },
      { $unwind: "$patientDetails" }, // Turns the array into an object
      {
        $project: {
          _id: 1,
          amount: 1,
          serviceType: 1,
          createdAt: 1,
          roomId: 1,        // Crucial for the doctor to join
          isFinished: 1,    // Crucial for "Live" vs "Completed" distinction
          "userId.FullName": "$patientDetails.FullName",
          "userId.MobileNo": "$patientDetails.MobileNo"
        }
      }
    ]);

    res.status(200).json(requests);
  } catch (error) {
    console.error("Aggregation Error:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
};


// Add this to your userController.js
export const DoctorLogin = async (req, res) => {
  try {
    const { identifier, password } = req.body;

    // Search for doctor by either doctorId OR MobileNo
    const doctor = await Doctor.findOne({
      $or: [
        { doctorId: identifier.trim() },
        { MobileNo: identifier.trim() }
      ]
    });

    if (!doctor) {
      return res.status(404).json({ error: "Doctor account not found" });
    }

    // Verify password (In production, use bcrypt.compare)
    if (doctor.password !== password) {
      return res.status(401).json({ error: "Invalid password" });
    }

    // Return the doctor object with the role explicitly set
    res.status(200).json({ 
      message: "Login successful", 
      user: doctor // Keeping the key as 'user' for frontend consistency
    });
  } catch (error) {
    console.error("Doctor Login Error:", error);
    res.status(500).json({ error: "Server error during doctor login" });
  }
};


// total earning of the doctor from the payment and show in the doctor dashboard
export const getDoctorEarnings = async (req, res) => {
  try {
    const { doctorId } = req.params;

    // FIX: Convert string ID to ObjectId
    const queryId = new mongoose.Types.ObjectId(doctorId);

    // Aggregate to sum the total amount of completed payments
    const earningsData = await Payment.aggregate([
      { 
        $match: { 
          doctorId: queryId, // Use the converted ObjectId here
          paymentStatus: 'completed' 
        } 
      },
      { 
        $group: { 
          _id: "$doctorId", 
          totalEarnings: { $sum: "$amount" } 
        } 
      }
    ]);

    // If no payments found, return 0
    const total = earningsData.length > 0 ? earningsData[0].totalEarnings : 0;
    
    console.log(`Earnings calculated for Doctor ${doctorId}: ₹${total}`);
    res.status(200).json({ totalEarnings: total });
  } catch (error) {
    console.error("Error calculating earnings:", error);
    res.status(500).json({ error: "Server error calculating earnings" });
  }
};

export const finishSession = async (req, res) => {
  const { sessionId } = req.body;
  try {
    const session = await Payment.findById(sessionId);
    if (session) {
      session.isFinished = true;
      await session.save();

      // Release the doctor
      await Doctor.findOneAndUpdate({ doctorId: session.doctorId }, { isBusy: false });
      res.status(200).json({ message: "Session finished and doctor available" });
    }
  } catch (error) {
    res.status(500).json({ error: "Failed to finish session" });
  }
};

// In userController.js
export const toggleBusyStatus = async (req, res) => {
  const { doctorId, status } = req.body;
  try {
    // If you are passing the custom string doctorId from frontend:
    await Doctor.findOneAndUpdate({ doctorId: doctorId }, { isBusy: status });
    
    // OR if you are passing the MongoDB _id:
    // await Doctor.findByIdAndUpdate(doctorId, { isBusy: status });

    res.status(200).json({ success: true, isBusy: status });
  } catch (err) {
    res.status(500).json({ error: "Failed to toggle busy status" });
  }
};

//verifyPayment