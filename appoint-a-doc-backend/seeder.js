import "dotenv/config";
import { faker } from "@faker-js/faker";
import bcrypt from "bcrypt";
import mongoose from "mongoose";
import connectDB from "./src/config/db.js";
import User from "./src/models/user.model.js";
import Doctor from "./src/models/doctor.model.js";
import Appointment from "./src/models/Appointment.model.js";

// ─── Constants ────────────────────────────────────────────────────────────────

const SEED_PASSWORD = "abcd1234";
const SALT_ROUNDS = 10;
const USER_COUNT = 10;
const DOCTOR_COUNT = 10;
const APPT_COUNT = 20;

const SPECIALITIES = [
  "Cardiology",
  "Dermatology",
  "Neurology",
  "Orthopedics",
  "Pediatrics",
  "Gynecology",
  "Ophthalmology",
  "ENT Specialist",
  "Psychiatry",
  "General Practice",
];

const DEGREES = ["MD", "MBBS", "BDS", "DO", "MS", "DM", "MCh"];

const GENDERS = ["Male", "Female", "Other", "Not specified"];

const TIME_SLOTS = [
  "08:00 AM",
  "08:30 AM",
  "09:00 AM",
  "09:30 AM",
  "10:00 AM",
  "10:30 AM",
  "11:00 AM",
  "11:30 AM",
  "12:00 PM",
  "12:30 PM",
  "01:00 PM",
  "01:30 PM",
  "02:00 PM",
  "02:30 PM",
  "03:00 PM",
  "03:30 PM",
  "04:00 PM",
  "04:30 PM",
  "05:00 PM",
  "05:30 PM",
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Pick a random element from an array */
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

/** Generate a DiceBear avatar URL using a random seed string */
const avatarUrl = () =>
  `https://api.dicebear.com/7.x/avataaars/svg?seed=${faker.string.alphanumeric(12)}`;

/** Generate a Pravatar photo URL (1–70 available) */
const pravaUrl = () =>
  `https://i.pravatar.cc/300?img=${faker.number.int({ min: 1, max: 70 })}`;

// ─── Seed Users ───────────────────────────────────────────────────────────────

async function seedUsers(hashedPassword) {
  const docs = [];

  for (let i = 0; i < USER_COUNT; i++) {
    const firstName = faker.person.firstName();
    const lastName = faker.person.lastName();

    docs.push({
      name: `${firstName} ${lastName}`,
      email: faker.internet
        .email({ firstName, lastName, provider: "mailseed.dev" })
        .toLowerCase(),
      password: hashedPassword,
      profilePicture: avatarUrl(),
      address: {
        line1: faker.location.streetAddress(),
        line2: `${faker.location.city()}, ${faker.location.state({ abbreviated: true })}`,
      },
      gender: pick(GENDERS),
      dateOfBirth: faker.date.birthdate({ min: 18, max: 75, mode: "age" }),
      phone: faker.string.numeric(10),
    });
  }

  const created = await User.insertMany(docs);
  console.log(`✅ Created ${created.length} users`);
  return created;
}

// ─── Seed Doctors ─────────────────────────────────────────────────────────────

async function seedDoctors(hashedPassword) {
  const docs = [];

  for (let i = 0; i < DOCTOR_COUNT; i++) {
    const firstName = faker.person.firstName();
    const lastName = faker.person.lastName();
    const speciality = pick(SPECIALITIES);
    const degree = pick(DEGREES);
    const name = `Dr. ${firstName} ${lastName}`;

    docs.push({
      name,
      email: faker.internet
        .email({ firstName, lastName, provider: "docseed.dev" })
        .toLowerCase(),
      password: hashedPassword,
      speciality,
      experience: faker.number.int({ min: 1, max: 30 }),
      profilePicture: pravaUrl(),
      degree,
      about: [
        `${name} is a board-certified ${speciality} specialist holding a ${degree} degree.`,
        faker.lorem.sentence(),
        faker.lorem.sentence(),
      ].join(" "),
      availability: faker.datatype.boolean({ probability: 0.85 }),
      fees: faker.number.int({ min: 300, max: 2500 }),
      address: {
        line1: faker.location.streetAddress(),
        line2: `${faker.location.city()}, ${faker.location.state({ abbreviated: true })}`,
      },
      slots_booked: {},
      date: Date.now(),
    });
  }

  const created = await Doctor.insertMany(docs);
  console.log(`✅ Created ${created.length} doctors`);
  return created;
}

// ─── Seed Appointments ────────────────────────────────────────────────────────

async function seedAppointments(users, doctors) {
  const docs = [];

  for (let i = 0; i < APPT_COUNT; i++) {
    const user = pick(users);
    const doctor = pick(doctors);

    // ~50 % of appointments are paid; ~30 % of those are completed
    const isPaid = faker.datatype.boolean({ probability: 0.5 });
    const isCompleted = isPaid && faker.datatype.boolean({ probability: 0.3 });

    docs.push({
      userId: user._id.toString(),
      doctorId: doctor._id.toString(),

      // Appointment is always in the future (within the next 60 days)
      slotDate: faker.date.soon({ days: 60 }),
      slotTime: pick(TIME_SLOTS),

      // Denormalised snapshot of the user at booking time
      userData: {
        _id: user._id.toString(),
        name: user.name,
        email: user.email,
        phone: user.phone,
        gender: user.gender,
        dateOfBirth: user.dateOfBirth,
        address: user.address,
        profilePicture: user.profilePicture,
      },

      // Denormalised snapshot of the doctor at booking time
      doctorData: {
        _id: doctor._id.toString(),
        name: doctor.name,
        email: doctor.email,
        speciality: doctor.speciality,
        degree: doctor.degree,
        experience: doctor.experience,
        fees: doctor.fees,
        address: doctor.address,
        profilePicture: doctor.profilePicture,
        about: doctor.about,
        availability: doctor.availability,
      },

      amount: doctor.fees,
      payment: isPaid,
      cancelled: false,
      isCompleted,
    });
  }

  const created = await Appointment.insertMany(docs);
  console.log(`✅ Created ${created.length} appointments`);
  return created;
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  try {
    console.log("🌱 Starting database seeding...\n");

    await connectDB();

    // Hash the shared test password once up-front
    console.log(
      `🔐 Hashing password ("${SEED_PASSWORD}") — this may take a moment...`,
    );
    const hashedPassword = bcrypt.hashSync(SEED_PASSWORD, SALT_ROUNDS);
    console.log("🔐 Password hashed.\n");

    // ── Warn / clear existing data ──────────────────────────────────────────
    const [uCount, dCount, aCount] = await Promise.all([
      User.countDocuments(),
      Doctor.countDocuments(),
      Appointment.countDocuments(),
    ]);

    if (uCount > 0 || dCount > 0 || aCount > 0) {
      console.log("⚠️  Existing data detected:");
      console.log(`   Users        : ${uCount}`);
      console.log(`   Doctors      : ${dCount}`);
      console.log(`   Appointments : ${aCount}`);
      console.log("\n🗑️  Clearing collections before re-seeding...");

      await Promise.all([
        User.deleteMany({}),
        Doctor.deleteMany({}),
        Appointment.deleteMany({}),
      ]);

      console.log("🗑️  Collections cleared.\n");
    }

    // ── Create records in dependency order ──────────────────────────────────
    const users = await seedUsers(hashedPassword);
    const doctors = await seedDoctors(hashedPassword);
    await seedAppointments(users, doctors);

    // ── Summary ─────────────────────────────────────────────────────────────
    console.log(
      "\n✨ Seeding complete! Database now contains fresh test data.",
    );
    console.log(
      "\n📋 Seed credentials (all users & doctors share the same password):",
    );
    console.log(`   Password : ${SEED_PASSWORD}`);
    console.log("   Emails   : check your DB or the console output above.\n");
  } catch (err) {
    console.error("\n❌ Seeding failed:", err.message);

    if (err.code === 11000) {
      const key = JSON.stringify(err.keyValue ?? {});
      console.error(`💡 Duplicate key error on field: ${key}`);
      console.error(
        "   Try running the seeder again — it will clear old data first.",
      );
    } else {
      console.error(err);
    }

    process.exit(1);
  } finally {
    await mongoose.connection.close();
    console.log("🔌 Database connection closed.");
    process.exit(0);
  }
}

main();
