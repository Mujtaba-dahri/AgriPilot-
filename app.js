const bcrypt = require("bcrypt");
const express = require("express");
const db = require("./config/db");
const session = require("express-session");

const app = express();
app.use(express.static("public"));

app.set("view engine", "ejs");

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(session({
    secret: process.env.SESSION_SECRET || "agripilot-session-secret-change-this",
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        maxAge: 24 * 60 * 60 * 1000
    }
}));

app.get("/", (req, res) => {
    res.render("home");
});

app.get("/register", (req, res) => {
    res.render("register");
});

app.post("/register", async (req, res) => {

    const { name, email, password } = req.body;

    try {

        const hashedPassword = await bcrypt.hash(password, 10);

        const sql = "INSERT INTO users (name, email, password) VALUES (?, ?, ?)";

        db.query(sql, [name, email, hashedPassword], (err, result) => {

            if (err) {
                if (err.code === "ER_DUP_ENTRY") {
                    return res.send("Email already registered!");
                }

                return res.send("Registration failed!");
            }

            res.send("Registration Successful! Your account has been created.");

        });

    } catch (error) {
        res.send("Something went wrong!");
    }

});

app.get("/login", (req, res) => {
    res.render("login");
});

app.post("/login", (req, res) => {

    const { email, password } = req.body;

    const sql = "SELECT * FROM users WHERE email = ?";

    db.query(sql, [email], async (err, results) => {

        if (err) {
            return res.send("Database error!");
        }

        if (results.length === 0) {
            return res.send("Email not registered!");
        }

        const user = results[0];

        const isMatch = await bcrypt.compare(
            password,
            user.password
        );

        if (!isMatch) {
            return res.send("Incorrect password!");
        }

        req.session.user = {
            id: user.id,
            name: user.name,
            email: user.email
        };

        res.redirect("/dashboard");

    });

});
app.get("/dashboard", (req, res) => {

    if (!req.session.user) {
        return res.redirect("/login");
    }

    res.render("dashboard", {
        user: req.session.user
    });

});
app.get("/logout", (req, res) => {

    req.session.destroy((err) => {

        if (err) {
            return res.send("Logout failed!");
        }

        res.redirect("/login");

    });

});

// Show Crop Management
app.get("/crops", (req, res) => {

    if (!req.session.user) {
        return res.redirect("/login");
    }

    const sql = "SELECT * FROM crops WHERE user_id = ? ORDER BY id DESC";

    db.query(sql, [req.session.user.id], (err, results) => {

        if (err) return res.send("Database error!");

        res.render("crops", { crops: results });

    });

});


// Add New Crop
app.post("/crops/add", (req, res) => {

    if (!req.session.user) {
        return res.redirect("/login");
    }

    const { crop_name, crop_type, planting_date } = req.body;

    const sql = `
        INSERT INTO crops (user_id, crop_name, crop_type, planting_date)
        VALUES (?, ?, ?, ?)
    `;

    db.query(sql, [
        req.session.user.id,
        crop_name,
        crop_type,
        planting_date
    ], (err) => {

        if (err) return res.send("Crop could not be added!");

        res.redirect("/crops");

    });

});


// Delete Crop
app.post("/crops/delete/:id", (req, res) => {

    if (!req.session.user) {
        return res.redirect("/login");
    }

    const sql = "DELETE FROM crops WHERE id = ? AND user_id = ?";

    db.query(sql, [
        req.params.id,
        req.session.user.id
    ], (err) => {

        if (err) return res.send("Crop deletion failed!");

        res.redirect("/crops");

    });

});
// Edit Crop - Show Form
app.get("/crops/edit/:id", (req, res) => {
    if (!req.session.user) {
        return res.redirect("/login");
    }

    const sql = "SELECT * FROM crops WHERE id = ? AND user_id = ?";

    db.query(sql, [req.params.id, req.session.user.id], (err, results) => {
        if (err) throw err;

        if (results.length === 0) {
            return res.send("Crop not found!");
        }

        const crop = results[0];

        crop.planting_date = crop.planting_date instanceof Date
            ? crop.planting_date.toISOString().split("T")[0]
            : String(crop.planting_date || "").slice(0, 10);

        res.render("edit-crop", { crop });
    });
});


// Update Crop
app.post("/crops/edit/:id", (req, res) => {
    if (!req.session.user) {
        return res.redirect("/login");
    }

    const { crop_name, crop_type, planting_date } = req.body;

    const sql = `
        UPDATE crops
        SET crop_name = ?, crop_type = ?, planting_date = ?
        WHERE id = ? AND user_id = ?
    `;

    db.query(
        sql,
        [crop_name, crop_type, planting_date || null, req.params.id, req.session.user.id],
        (err) => {
            if (err) throw err;

            res.redirect("/crops");
        }
    );
});

// Show Expenses Page
app.get("/expenses", (req, res) => {
    if (!req.session.user) {
        return res.redirect("/login");
    }

    const sql = "SELECT * FROM expenses WHERE user_id = ? ORDER BY id DESC";

    db.query(sql, [req.session.user.id], (err, results) => {
        if (err) throw err;

        res.render("expenses", {
            expenses: results
        });
    });
});


// Add Expense
app.post("/expenses/add", (req, res) => {
    if (!req.session.user) {
        return res.redirect("/login");
    }

    const { expense_title, amount, expense_date, description } = req.body;

    const sql = `
        INSERT INTO expenses
        (user_id, expense_title, amount, expense_date, description)
        VALUES (?, ?, ?, ?, ?)
    `;

    db.query(sql, [
        req.session.user.id,
        expense_title,
        amount,
        expense_date || null,
        description
    ], (err) => {
        if (err) throw err;

        res.redirect("/expenses");
    });
});


// Delete Expense
app.post("/expenses/delete/:id", (req, res) => {
    if (!req.session.user) {
        return res.redirect("/login");
    }

    const sql = "DELETE FROM expenses WHERE id = ? AND user_id = ?";

    db.query(sql, [req.params.id, req.session.user.id], (err) => {
        if (err) throw err;

        res.redirect("/expenses");
    });
});

// Weather Page
app.get("/weather", async (req, res) => {

    if (!req.session.user) {
        return res.redirect("/login");
    }

    const city = req.query.city;

    if (!city) {
        return res.render("weather", { weather: null, city: "" });
    }

    try {
        // Find City Coordinates
        const geoResponse = await fetch(
            `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`
        );

        const geoData = await geoResponse.json();

        if (!geoData.results || geoData.results.length === 0) {
            return res.render("weather", {
                weather: null,
                city,
                error: "City not found!"
            });
        }

        const location = geoData.results[0];

        // Get Weather Data
        const weatherResponse = await fetch(
            `https://api.open-meteo.com/v1/forecast?latitude=${location.latitude}&longitude=${location.longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m`
        );

        const weatherData = await weatherResponse.json();

        res.render("weather", {
            weather: weatherData.current,
            city: location.name,
            error: null
        });

    } catch (err) {
        console.log(err);

        res.render("weather", {
            weather: null,
            city,
            error: "Unable to fetch weather data!"
        });
    }

});
// Fertilizer Tips Page
app.get("/tips", (req, res) => {

    if (!req.session.user) {
        return res.redirect("/login");
    }

    res.render("tips");

});

// Crop Search Page
app.get("/search", (req, res) => {

    if (!req.session.user) {
        return res.redirect("/login");
    }

    const query = req.query.crop;

    if (!query) {
        return res.render("search", {
            crops: [],
            query: ""
        });
    }

    const sql = `
        SELECT * FROM crops
        WHERE user_id = ?
        AND crop_name LIKE ?
        ORDER BY id DESC
    `;

    db.query(
        sql,
        [req.session.user.id, `%${query}%`],
        (err, results) => {
            if (err) throw err;

            res.render("search", {
                crops: results,
                query: query
            });
        }
    );

});

// User Profile Page
app.get("/profile", (req, res) => {
    if (!req.session.user) {
        return res.redirect("/login");
    }

    res.render("profile", {
        user: req.session.user
    });
});


app.post("/profile/update", (req, res) => {
    if (!req.session.user) {
        return res.redirect("/login");
    }

    const { name } = req.body;

    if (!name || !name.trim()) {
        return res.send("Name is required!");
    }

    const sql = "UPDATE users SET name = ? WHERE id = ?";

    db.query(
        sql,
        [name.trim(), req.session.user.id],
        (err, result) => {
            if (err) {
                console.log(err);
                return res.send("Profile update failed!");
            }

            req.session.user.name = name.trim();

            res.redirect("/profile");
        }
    );
});



const PORT = 5000;

app.listen(PORT, () => {
    console.log(`AgriPilot running on port ${PORT}`);
});