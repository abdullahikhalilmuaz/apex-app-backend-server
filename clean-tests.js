require("dotenv").config();
const mongoose = require("mongoose");
const Student = require("./models/Student");

async function cleanUp() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    
    // Find anyone with 98xx or the 0061 test
    const badStudents = await Student.find({ 
      $or: [
        { admissionNumber: /^AGA\/KT\/26\/98/ },
        { admissionNumber: "AGA/KT/26/0061" }
      ]
    });

    console.log(`Found ${badStudents.length} test records:`);
    badStudents.forEach(s => console.log(`- ${s.firstName} ${s.lastName} (${s.admissionNumber})`));

    if (process.argv.includes("--execute")) {
      // Permanently delete them from the database
      await Student.deleteMany({ 
        $or: [
          { admissionNumber: /^AGA\/KT\/26\/98/ },
          { admissionNumber: "AGA/KT/26/0061" }
        ]
      });
      console.log("\n✅ Successfully deleted all test records!");
    } else {
      console.log("\n⚠️ PREVIEW ONLY. To actually delete them, run: node clean-tests.js --execute");
    }
  } catch (err) {
    console.error(err);
  } finally {
    mongoose.disconnect();
  }
}

cleanUp();