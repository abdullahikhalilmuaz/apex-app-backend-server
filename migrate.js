require("dotenv").config();
const mongoose = require("mongoose");
const Student = require("./models/Student");

const CLASS_ORDER = [
  "Primary 5", "Primary 4", "Primary 3", "Primary 2", "Primary 1",
  "Nursery 2", "Nursery 1", "Pre-Nursery"
];

async function migrate() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log("✅ Connected to MongoDB");

    const students = await Student.find({ isActive: true });
    console.log(`Found ${students.length} active students.`);

    students.sort((a, b) => {
      let indexA = CLASS_ORDER.indexOf(a.class);
      let indexB = CLASS_ORDER.indexOf(b.class);
      if (indexA === -1) indexA = 99;
      if (indexB === -1) indexB = 99;
      if (indexA !== indexB) return indexA - indexB;
      return (a.firstName || "").localeCompare(b.firstName || "");
    });

    console.log("🧹 Clearing old admission numbers safely...");
    // FIX: Unset the field entirely so it bypasses the unique index
    await Student.updateMany({}, { $unset: { admissionNumber: "" } });

    let counter = 1;
    for (const student of students) {
      const paddedNum = String(counter).padStart(4, "0");
      const newAdmissionNumber = `AGA/KT/26/${paddedNum}`;
      
      const fullName = [student.firstName, student.middleName, student.lastName].filter(Boolean).join(" ");
      console.log(`${student.class.padEnd(12)} | ${fullName.padEnd(30)} -> ${newAdmissionNumber}`);
      
      await Student.findByIdAndUpdate(student._id, { 
        $set: { admissionNumber: newAdmissionNumber } 
      });
      
      counter++;
    }

    console.log(`\n✅ Successfully migrated and renumbered ${students.length} students!`);
  } catch (err) {
    console.error("❌ Error:", err.message);
  } finally {
    mongoose.disconnect();
  }
}

migrate();