require("dotenv").config();

const express = require("express");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");
const supabase = require("./supabase");
const path = require("path");

const app = express();
const isProduction = process.env.NODE_ENV === "production";

app.use(helmet({
    contentSecurityPolicy: {
        reportOnly: false,
        directives: {
            defaultSrc: ["'self'"],

            scriptSrc: [
                "'self'",
                "https://cdn.jsdelivr.net"
            ],

            styleSrc: [
                "'self'",
                "'unsafe-inline'",
                "https://fonts.googleapis.com"
            ],

            fontSrc: [
                "'self'",
                "https://fonts.gstatic.com"
            ],

            imgSrc: ["'self'", "data:"],

            connectSrc: [
                "'self'",
                process.env.SUPABASE_URL
            ],

            objectSrc: ["'none'"],
            frameAncestors: ["'none'"],
            formAction: ["'self'"],
            baseUri: ["'self'"],
            upgradeInsecureRequests: null
        }
    },

    strictTransportSecurity: isProduction
    ? {
        maxAge: 31536000,
        includeSubDomains: false
    }
    : false,

    xFrameOptions: {
        action: "deny"
    }
}));
app.use(express.json());
const quotationLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        message: "Too many quotation requests. Please try again in 15 minutes."
    }
});

// ADMIN AUTHENTICATION

async function requireAuth(req, res, next) {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                message: "Authentication required."
            });
        }

        const token = authHeader.split(" ")[1];

        const { data: { user }, error } =
            await supabase.auth.getUser(token);

        if (error || !user) {
            return res.status(401).json({
                message: "Invalid or expired login."
            });
        }

        if (
            !process.env.ADMIN_EMAIL ||
            user.email?.toLowerCase() !==
            process.env.ADMIN_EMAIL.toLowerCase()
        ) {
            return res.status(403).json({
                message: "Administrator access only."
            });
        }

        req.user = user;

res.setHeader("Cache-Control", "no-store");

next();

    } catch (error) {
        console.error(error.message);

        res.status(500).json({
            message: "Authentication failed."
        });
    }
}


// HOME ENDPOINT

app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "..", "index.html"));
});
app.get("/website", (req, res) => {
    res.sendFile(path.join(__dirname, "..", "index.html"));
});

app.get("/style.css", (req, res) => {
    res.sendFile(path.join(__dirname, "..", "style.css"));
});
app.get("/script.js", (req, res) => {
    res.sendFile(path.join(__dirname, "..", "script.js"));
});


// DATABASE CONNECTION TEST




// SUBMIT QUOTATION REQUEST

app.post("/quotations", quotationLimiter, async (req, res) => {
    try {
        const {
            customerName,
            customerPhone,
            eventDate,
            eventLocation,
            equipmentNeeded
        } = req.body ?? {};

        const fields = [
            customerName,
            customerPhone,
            eventDate,
            eventLocation,
            equipmentNeeded
        ];

        if (fields.some(field =>
            typeof field !== "string" || !field.trim()
        )) {
            return res.status(400).json({
                message: "Please complete all required fields."
            });
        }

        if (
    customerName.trim().length > 100 ||
    customerPhone.trim().length > 25 ||
    eventLocation.trim().length > 200 ||
    equipmentNeeded.trim().length > 2000
) {
    return res.status(400).json({
        message: "One or more fields exceed the allowed length."
    });
}

const phone = customerPhone.trim();
const phoneDigits = phone.replace(/\D/g, "");

if (
    !/^\+?[\d\s()-]+$/.test(phone) ||
    phoneDigits.length < 10 ||
    phoneDigits.length > 15
) {
    return res.status(400).json({
        message: "Please enter a valid phone number."
    });
}

const date = eventDate.trim();
const parsedDate = new Date(date);

const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Johannesburg",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
}).format(new Date());

if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    Number.isNaN(parsedDate.getTime()) ||
    parsedDate.toISOString().slice(0, 10) !== date ||
    date < today
) {
    return res.status(400).json({
        message: "Please select a valid event date today or in the future."
    });
}

        const { error } = await supabase
            .from("quotation_requests")
            .insert({
                customer_name: customerName.trim(),
                customer_phone: customerPhone.trim(),
                event_date: eventDate.trim(),
                event_location: eventLocation.trim(),
                equipment_needed: equipmentNeeded.trim()
            });

        if (error) {
            throw error;
        }

        res.status(201).json({
            message: "Your quotation request was received successfully!"
        });

    } catch (error) {
        console.error(error.message);

        res.status(500).json({
            message: "Unable to submit your quotation request."
        });
    }
});


// ADMIN DASHBOARD

app.get("/admin", (req, res) => {
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    res.setHeader("Cache-Control", "no-store");

    res.sendFile(path.join(__dirname, "admin.html"));
});
app.get("/admin.js", (req, res) => {
    res.sendFile(path.join(__dirname, "admin.js"));
});

// RETRIEVE QUOTATIONS

app.get("/quotations", requireAuth, async (req, res) => {
    try {
        const { data, error } = await supabase
            .from("quotation_requests")
            .select("*")
            .order("created_at", { ascending: false });

        if (error) {
            throw error;
        }

        res.json(data);

    } catch (error) {
        console.error(error.message);

        res.status(500).json({
            message: "Unable to retrieve quotation requests."
        });
    }
});


// UPDATE QUOTATION STATUS

app.put("/quotations/:id/status", requireAuth, async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body ?? {};

        const allowedStatuses = [
            "New",
            "Contacted",
            "Quotation sent",
            "Booking confirmed",
            "Event completed",
            "Cancelled"
        ];

        if (!/^[1-9]\d*$/.test(id)) {
            return res.status(400).json({
                message: "Invalid quotation ID."
            });
        }

        if (!allowedStatuses.includes(status)) {
            return res.status(400).json({
                message: "Invalid quotation status."
            });
        }

        const { data, error } = await supabase
            .from("quotation_requests")
            .update({ status })
            .eq("id", id)
            .select("id, status")
            .maybeSingle();

        if (error) {
            throw error;
        }

        if (!data) {
            return res.status(404).json({
                message: "Quotation not found."
            });
        }

        res.json({
            message: "Quotation status updated successfully.",
            quotation: data
        });

    } catch (error) {
        console.error("Status update error:", error.message);

        res.status(500).json({
            message: "Unable to update quotation status."
        });
    }
});


// UPDATE QUOTATION NOTES

app.put("/quotations/:id/notes", requireAuth, async (req, res) => {
    try {
        const { id } = req.params;
        const { notes } = req.body ?? {};

        if (!/^[1-9]\d*$/.test(id)) {
            return res.status(400).json({
                message: "Invalid quotation ID."
            });
        }

        if (typeof notes !== "string" || notes.length > 2000) {
            return res.status(400).json({
                message: "Notes must not exceed 2000 characters."
            });
        }

        const { data, error } = await supabase
            .from("quotation_requests")
            .update({ notes: notes.trim() })
            .eq("id", id)
            .select("id, notes")
            .maybeSingle();

        if (error) {
            throw error;
        }

        if (!data) {
            return res.status(404).json({
                message: "Quotation not found."
            });
        }

        res.json({
            message: "Notes updated successfully.",
            quotation: data
        });

    } catch (error) {
        console.error(error.message);

        res.status(500).json({
            message: "Unable to update notes."
        });
    }
});


// START SERVER

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`Pearl Event Hire server running on port ${PORT}`);
});