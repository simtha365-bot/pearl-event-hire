const quoteForm = document.getElementById("quoteForm");

quoteForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const submitButton = quoteForm.querySelector("button");

    const quotation = {
        customerName: document.getElementById("customerName").value,
        customerPhone: document.getElementById("customerPhone").value,
        eventDate: document.getElementById("eventDate").value,
        eventLocation: document.getElementById("eventLocation").value,
        equipmentNeeded: document.getElementById("equipmentNeeded").value
    };

    submitButton.disabled = true;
    submitButton.textContent = "Submitting...";

    try {
        const response = await fetch("/quotations", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(quotation)
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message);
        }

        alert("Your quotation request was received successfully!");

        quoteForm.reset();

    } catch (error) {
        alert(error.message || "Unable to submit your quotation request.");
        console.error(error);

    } finally {
        submitButton.disabled = false;
        submitButton.textContent = "Request a Quote";
    }
});