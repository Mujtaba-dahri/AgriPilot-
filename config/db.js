const mysql = require("mysql2");

const db = mysql.createConnection({
    host: "localhost",
    user: "root",
    password: "@Quest123",
    database: "agripilot_db"
});

db.connect((err) => {
    if (err) {
        console.log("Database connection failed:", err);
    } else {
        console.log("AgriPilot Database Connected Successfully!");
    }
});

module.exports = db;