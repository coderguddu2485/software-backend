import express from "express";

import {register,Login,getDoctorsBySpecialization,registerDoctor,createOrder,verifyPayment,joinVideoRoom,getDoctorsBySpecializationAndService,getOnlineCount, toggleDoctorStatus,getDoctorRequests,DoctorLogin,getDoctorEarnings,finishSession,toggleBusyStatus} from "../controller/userController.js";
const route=express.Router();
route.post("/register",register);
route.post("/login", Login); // New login endpoint
route.get("/doctors/:specialization", getDoctorsBySpecialization); // New endpoint to get doctors by 
route.post('/register-doctor', registerDoctor); // New endpoint for doctor registration

route.post('/create-order', createOrder);
route.post('/verify-payment', verifyPayment);
route.post('/join-room', joinVideoRoom);
route.get('/doctors/:specialization', getDoctorsBySpecializationAndService);// New endpoint to get 
// doctors by specialization and service type
route.get("/online-doctors-count", getOnlineCount);  // New endpoint to get count of online doctors
route.post("/doctor/toggle-status", toggleDoctorStatus);
route.get("/doctor-requests/:doctorId", getDoctorRequests); // New endpoint to get doctor requests
route.post("/doctor-login", DoctorLogin); // New endpoint for doctor login
route.get("/doctor-earnings/:doctorId", getDoctorEarnings); // New endpoint to get doctor earnings
route.post("/finish-session", finishSession); // New endpoint to mark session as completed
route.post("/doctor/toggle-busy", toggleBusyStatus); // New endpoint to toggle doctor status
export default route;
