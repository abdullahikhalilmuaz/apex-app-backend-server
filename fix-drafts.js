require("dotenv").config();
const mongoose = require("mongoose");
const Exam = require("./models/Exam");

async function fix() {
  await mongoose.connect(process.env.MONGODB_URI);
  
  // Find all drafts and change them to submitted
  const result = await Exam.updateMany(
    { status: "draft" }, 
    { $set: { status: "submitted" } }
  );

  console.log(`✅ Successfully changed ${result.modifiedCount} exams from "draft" to "submitted"!`);
  mongoose.disconnect();
}

fix();