
    const SUPABASE_URL = "https://tjyssbiiaepbvcdztxrd.supabase.co";
    const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_AbjAvNqReyUJ2YYbIETS7Q_mBnF5C7e";

    const supabaseClient = window.supabase.createClient(
        SUPABASE_URL,
        SUPABASE_PUBLISHABLE_KEY
    );
let allQuotations = [];
const loginForm = document.getElementById("loginForm");
const loginSection = document.getElementById("loginSection");
const dashboardSection = document.getElementById("dashboardSection");
const loginMessage = document.getElementById("loginMessage");
const loginButton = document.getElementById("loginButton");

loginForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const email = document.getElementById("adminEmail").value.trim();
    const password = document.getElementById("adminPassword").value;

    loginButton.disabled = true;
    loginButton.textContent = "Signing in...";
    loginMessage.textContent = "";

    try {
        const { data, error } =
            await supabaseClient.auth.signInWithPassword({
                email: email,
                password: password
            });

        if (error) {
            throw error;
        }

        const response = await fetch("/quotations", {
            headers: {
                Authorization: `Bearer ${data.session.access_token}`
            }
        });

        if (!response.ok) {
            await supabaseClient.auth.signOut();
            throw new Error("Administrator access denied.");
        }
        const quotations = await response.json();

  allQuotations = quotations; 

updateStatistics(quotations);
displayQuotations(quotations);

        loginSection.hidden = true;
        dashboardSection.hidden = false;

        loginForm.reset();

    } catch (error) {
        loginMessage.textContent =
            "Unable to sign in. Check your credentials and access permissions.";

    } finally {
        loginButton.disabled = false;
        loginButton.textContent = "Sign In";
    }
});


const logoutButton = document.getElementById("logoutButton");

logoutButton.addEventListener("click", async function() {
    const { error } = await supabaseClient.auth.signOut();

    if (error) {
        alert("Unable to log out. Please try again.");
        return;
    }

    allQuotations = [];

    updateStatistics([]);
    displayQuotations([]);

    document.getElementById("searchRequests").value = "";
    document.getElementById("statusFilter").value = "All";

    dashboardSection.hidden = true;
    loginSection.hidden = false;

    loginForm.reset();
    loginMessage.textContent = "";
});


async function restoreSession() {
    try {
        const { data, error } =
            await supabaseClient.auth.getSession();

        if (error || !data.session) {
            return;
        }

        const response = await fetch("/quotations", {
            headers: {
                Authorization: `Bearer ${data.session.access_token}`
            }
        });

        if (!response.ok) {
            await supabaseClient.auth.signOut();
            return;
        }

        const quotations = await response.json();

allQuotations = quotations;
updateStatistics(quotations);
displayQuotations(quotations);
        loginSection.hidden = true;
        dashboardSection.hidden = false;

    } catch (error) {
        console.error("Session restoration failed:", error);
    }
}

function displayQuotations(quotations) {
    const quotationList = document.getElementById("quotationList");

    quotationList.replaceChildren();

    if (quotations.length === 0) {
        quotationList.textContent = "No quotation requests found.";
        return;
    }

    quotations.forEach(quotation => {
        const card = document.createElement("div");
        card.className = "quotation-card";

        const name = document.createElement("h3");
        name.textContent = quotation.customer_name;

        card.appendChild(name);

        const details = [
            ["Phone", quotation.customer_phone],
            ["Event Date", quotation.event_date],
            ["Event Location", quotation.event_location],
            ["Equipment Needed", quotation.equipment_needed],
            ["Status", quotation.status]
        ];

        details.forEach(([label, value]) => {
            const paragraph = document.createElement("p");
            const heading = document.createElement("strong");

            heading.textContent = label + ": ";

            paragraph.appendChild(heading);
            paragraph.appendChild(document.createTextNode(value));

            card.appendChild(paragraph);
        });

        
const statusLabel = document.createElement("label");
statusLabel.textContent = "Update Status";
statusLabel.htmlFor = `status-${quotation.id}`;

const statusSelect = document.createElement("select");
statusSelect.className = "status-select";
statusSelect.id = `status-${quotation.id}`;

const statuses = [
    "New",
    "Contacted",
    "Quotation sent",
    "Booking confirmed",
    "Event completed",
    "Cancelled"
];

statuses.forEach(status => {
    const option = document.createElement("option");

    option.value = status;
    option.textContent = status;
    option.selected = status === quotation.status;

    statusSelect.appendChild(option);
});

const updateButton = document.createElement("button");
updateButton.textContent = "Update Status";
updateButton.className = "update-status-button";


updateButton.addEventListener("click", async function() {
    updateButton.disabled = true;
    updateButton.textContent = "Updating...";

    try {
        const { data, error } =
            await supabaseClient.auth.getSession();

        if (error || !data.session) {
            throw new Error("Please sign in again.");
        }

        const response = await fetch(
            `/quotations/${quotation.id}/status`,
            {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${data.session.access_token}`
                },
                body: JSON.stringify({
                    status: statusSelect.value
                })
            }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message);
        }

        quotation.status = result.quotation.status;

        updateStatistics(allQuotations);

        searchRequests.dispatchEvent(new Event("input"));

        alert("Quotation status updated successfully!");

    } catch (error) {
        alert(error.message);
        console.error(error);

    } finally {
        updateButton.disabled = false;
        updateButton.textContent = "Update Status";
    }
});

const saveNotesButton = document.createElement("button");
saveNotesButton.textContent = "Save Notes";
saveNotesButton.className = "save-notes-button";

saveNotesButton.addEventListener("click", async function() {
    saveNotesButton.disabled = true;
    saveNotesButton.textContent = "Saving...";

    try {
        const { data, error } =
            await supabaseClient.auth.getSession();

        if (error || !data.session) {
            throw new Error("Please sign in again.");
        }

        const response = await fetch(
            `/quotations/${quotation.id}/notes`,
            {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${data.session.access_token}`
                },
                body: JSON.stringify({
                    notes: notesInput.value
                })
            }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message);
        }

        quotation.notes = result.quotation.notes;
        notesInput.value = quotation.notes;

        alert("Notes saved successfully!");

    } catch (error) {
        alert(error.message);
        console.error(error);

    } finally {
        saveNotesButton.disabled = false;
        saveNotesButton.textContent = "Save Notes";
    }
});

card.appendChild(statusLabel);
card.appendChild(statusSelect);
card.appendChild(updateButton);


const notesLabel = document.createElement("label");
notesLabel.textContent = "Internal Notes";
notesLabel.htmlFor = `notes-${quotation.id}`;

const notesInput = document.createElement("textarea");
notesInput.id = `notes-${quotation.id}`;
notesInput.className = "notes-input";
notesInput.rows = 5;
notesInput.maxLength = 2000;
notesInput.placeholder = "Add customer notes, deposit details or delivery arrangements...";
notesInput.value = quotation.notes || "";



card.appendChild(notesLabel);
card.appendChild(notesInput);
card.appendChild(saveNotesButton);
        
quotationList.appendChild(card);
    });
}

function updateStatistics(quotations) {
    document.getElementById("totalRequests").textContent =
        quotations.length;

    document.getElementById("newRequests").textContent =
        quotations.filter(q => q.status === "New").length;

    document.getElementById("contactedRequests").textContent =
        quotations.filter(q => q.status === "Contacted").length;

    document.getElementById("quotesSent").textContent =
        quotations.filter(q => q.status === "Quotation sent").length;

    document.getElementById("confirmedRequests").textContent =
        quotations.filter(q => q.status === "Booking confirmed").length;

    document.getElementById("completedRequests").textContent =
        quotations.filter(q => q.status === "Event completed").length;

    document.getElementById("cancelledRequests").textContent =
        quotations.filter(q => q.status === "Cancelled").length;
}

const searchRequests = document.getElementById("searchRequests");
const statusFilter = document.getElementById("statusFilter");

function filterQuotations() {
    const searchTerm = searchRequests.value.trim().toLowerCase();
    const selectedStatus = statusFilter.value;

    const filteredQuotations = allQuotations.filter(quotation => {

        const matchesSearch = [
            quotation.customer_name,
            quotation.customer_phone,
            quotation.event_location,
            quotation.equipment_needed,
            quotation.event_date,
            quotation.status
        ].some(value =>
            String(value ?? "").toLowerCase().includes(searchTerm)
        );

        const matchesStatus =
            selectedStatus === "All" ||
            quotation.status === selectedStatus;

        return matchesSearch && matchesStatus;
    });

    displayQuotations(filteredQuotations);
}

searchRequests.addEventListener("input", filterQuotations);

statusFilter.addEventListener("change", filterQuotations);

restoreSession();

