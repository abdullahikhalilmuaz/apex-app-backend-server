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
    
    // FIX: Only fetch ACTIVE students, ignoring soft-deleted ones
    const students = await Student.find({ isActive: true });
    
    // Sort from Primary 5 down to Pre-Nursery
    students.sort((a, b) => {
      let indexA = CLASS_ORDER.indexOf(a.class);
      let indexB = CLASS_ORDER.indexOf(b.class);
      if (indexA === -1) indexA = 99;
      if (indexB === -1) indexB = 99;
      if (indexA !== indexB) return indexA - indexB;
      return (a.firstName || "").localeCompare(b.firstName || "");
    });

    let counter = 1;
    const updates = [];

    for (const student of students) {
      const paddedNum = String(counter).padStart(4, "0");
      const newAdmissionNumber = `AGA/KT/26/${paddedNum}`;
      
      // FIX: Include middle name
      const fullName = [student.firstName, student.middleName, student.lastName]
        .filter(Boolean)
        .join(" ");
      
      console.log(`${student.class.padEnd(12)} | ${fullName.padEnd(30)} -> ${newAdmissionNumber}`);
      
      updates.push({
        updateOne: {
          filter: { _id: student._id },
          update: { $set: { admissionNumber: newAdmissionNumber } }
        }
      });
      counter++;
    }

    console.log(`\nTotal active students found: ${students.length}`);

    if (process.argv.includes("--execute")) {
      console.log("Executing database updates...");
      await Student.bulkWrite(updates);
      console.log("✅ Successfully reset all admission numbers!");
    } else {
      console.log("\n⚠️ PREVIEW ONLY. To save, run: node migrate.js --execute");
    }
  } catch (err) {
    console.error(err);
  } finally {
    mongoose.disconnect();
  }
}
migrate();