require("dotenv").config();
const mongoose = require("mongoose");
const Student = require("./models/Student");

async function fix() {
  await mongoose.connect(process.env.MONGODB_URI);
  
  // Find the test student
  const testStudent = await Student.findOne({ 
    $or: [{ admissionNumber: "AGA/KT/26/9887" }, { firstName: "Test" }] 
  });

  if (testStudent) {
    // Change their number to 0061 so the next one is 0062
    testStudent.admissionNumber = "AGA/KT/26/0061";
    await testStudent.save();
    console.log("✅ Fixed! The test student is now 0061.");
  } else {
    console.log("No 9887 or Test student found. You are safe!");
  }
  mongoose.disconnect();
}
fix();