import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  FullName: {
    type: String,
    required: true,
    // unique: true
  },
  MobileNo:{
    type:String,
    required:true
  },
  password: {
    type: String,
    required: true
  }

}, {
  timestamps: true
});

const User = mongoose.model("User", userSchema);

export default User;