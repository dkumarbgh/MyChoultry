// Run with: node src/seed.js
// Wipes and repopulates the database with demo data.
const bcrypt = require("bcryptjs");
const db = require("./db");

const DEMO_PASSWORD = "password123";

db.exec(`
  DELETE FROM payments;
  DELETE FROM bookings;
  DELETE FROM user_halls;
  DELETE FROM users;
  DELETE FROM halls;
`);

const insertHall = db.prepare(
  "INSERT INTO halls (name, location, capacity, rate) VALUES (?,?,?,?)"
);
const halls = [
  insertHall.run("Ganapathi Mantapa", "Vontikoppal, Mysuru", 500, 45000),
  insertHall.run("Sharada Kalyana Mandira", "Saraswathipuram, Mysuru", 800, 65000),
  insertHall.run("Rajarajeshwari Hall", "JP Nagar, Mysuru", 300, 28000),
];
const [hall1, hall2, hall3] = halls.map((r) => r.lastInsertRowid);

const hash = (pw) => bcrypt.hashSync(pw, 10);
const insertUser = db.prepare(
  "INSERT INTO users (name, phone, password_hash, role) VALUES (?,?,?,?)"
);
const insertUserHall = db.prepare(
  "INSERT INTO user_halls (user_id, hall_id) VALUES (?,?)"
);

const superAdminId = insertUser.run(
  "Ramesh Iyengar", "9448010001", hash(DEMO_PASSWORD), "super_admin"
).lastInsertRowid;

const managerId1 = insertUser.run(
  "Sujatha K.", "9845020002", hash(DEMO_PASSWORD), "hall_manager"
).lastInsertRowid;
insertUserHall.run(managerId1, hall1);

const managerId2 = insertUser.run(
  "Vinay Kumar", "9964030003", hash(DEMO_PASSWORD), "hall_manager"
).lastInsertRowid;
insertUserHall.run(managerId2, hall2);

const managerId3 = insertUser.run(
  "Farida Begum", "9740040004", hash(DEMO_PASSWORD), "hall_manager"
).lastInsertRowid;
insertUserHall.run(managerId3, hall3);

const insertBooking = db.prepare(`
  INSERT INTO bookings (hall_id, customer_name, phone, event_type, event_date, total, created_by)
  VALUES (?,?,?,?,?,?,?)
`);
const insertPayment = db.prepare(
  "INSERT INTO payments (booking_id, amount, recorded_by) VALUES (?,?,?)"
);

function booking(hallId, customer, phone, eventType, date, total, advance, createdBy) {
  const id = insertBooking.run(hallId, customer, phone, eventType, date, total, createdBy).lastInsertRowid;
  if (advance > 0) insertPayment.run(id, advance, createdBy);
}

booking(hall1, "Nataraj & Shwetha", "9845012233", "Wedding", "2026-09-14", 45000, 45000, managerId1);
booking(hall2, "Kavya Reddy", "9964088110", "Reception", "2026-09-18", 65000, 30000, managerId2);
booking(hall3, "Prakash Rao", "9740055671", "Naming Ceremony", "2026-09-20", 28000, 10000, managerId3);
booking(hall1, "Manjunath Gowda", "9448022119", "Engagement", "2026-09-25", 45000, 45000, managerId1);
booking(hall2, "Deepa & Arjun", "9611034456", "Wedding", "2026-10-02", 65000, 25000, managerId2);
booking(hall3, "Sanjay Urs", "9008077213", "Birthday", "2026-08-22", 28000, 28000, managerId3);
booking(hall1, "Lakshmi Devi", "9886041982", "Wedding", "2026-08-05", 45000, 45000, managerId1);
booking(hall2, "Ravindra & Sowmya", "9900561234", "Wedding", "2026-07-19", 65000, 65000, managerId2);

console.log("Seed complete.\n");
console.log("Demo accounts (all use password: " + DEMO_PASSWORD + ")");
console.log("  Super admin   -> phone 9448010001 (Ramesh Iyengar)");
console.log("  Hall manager  -> phone 9845020002 (Sujatha K. — Ganapathi Mantapa)");
console.log("  Hall manager  -> phone 9964030003 (Vinay Kumar — Sharada Kalyana Mandira)");
console.log("  Hall manager  -> phone 9740040004 (Farida Begum — Rajarajeshwari Hall)");
