
const SCRIPT_URL =
"https://script.google.com/macros/s/AKfycbyRGE8iHO3YUPGIPgKDx5m1Ag5xj7en0px3Vz6AZ6XUgCqjy2qz1Uv0CsNthGCVTPkz/exec";


const CATEGORIES = [
    "Photos", "Videos", "Portraits",
    "Day 01", "Day 02", "Day 03",
    "Day 04", "Day 05", "Day 06"
];

const SECTION_IDS = {
    "Photos": "photos",
    "Videos": "videos",
    "Portraits": "portraits",
    "Day 01": "day1",
    "Day 02": "day2",
    "Day 03": "day3",
    "Day 04": "day4",
    "Day 05": "day5",
    "Day 06": "day6"
};

let sitePassword = sessionStorage.getItem("sitePassword") || "";
let adminPassword = "";

// Send requests to Google Apps Script
async function sendRequest(data) {

    const response = await fetch(SCRIPT_URL, {
        method: "POST",
        headers: {
            "Content-Type": "text/plain;charset=utf-8"
        },
        body: JSON.stringify(data)
    });

    if (!response.ok) {
        throw new Error("Server connection failed.");
    }

    return await response.json();
}

// LOGIN PAGE
const loginForm = document.getElementById("loginForm");

if (loginForm) {

    loginForm.addEventListener("submit", async function(event) {

        event.preventDefault();

        const password = document.getElementById("password").value.trim();
        const message = document.getElementById("loginMessage");

        message.textContent = "Verifying password...";

        try {

            const result = await sendRequest({
                action: "list",
                category: "Photos",
                password: password
            });

            if (!result.success) {
                message.textContent = result.message;
                return;
            }

            sitePassword = password;
            sessionStorage.setItem("sitePassword", password);

            window.location.href = "home.html";

        } catch (error) {

            message.textContent =
                "Unable to connect. Please try again.";

            console.error(error);
        }
    });
}

// HOME PAGE
if (document.getElementById("uploadForm")) {

    if (!sitePassword) {
        window.location.replace("index.html");
    } else {
        initializeHome();
    }
}

async function initializeHome() {

    await Promise.all(
        CATEGORIES.map(category => loadCategory(category))
    );

    document.getElementById("uploadForm")
        .addEventListener("submit", uploadFiles);

    document.getElementById("adminUnlock")
        .addEventListener("click", unlockAdmin);
}

// UPLOAD MULTIPLE FILES
async function uploadFiles(event) {

    event.preventDefault();

    const category = document.getElementById("category").value;
    const input = document.getElementById("files");
    const message = document.getElementById("uploadMessage");
    const button = event.submitter ||
        document.querySelector("#uploadForm button[type='submit']");

    const files = Array.from(input.files);

    if (!category || files.length === 0) {
        message.textContent = "Select a category and files.";
        return;
    }

    button.disabled = true;

    let successful = 0;
    let failed = 0;

    for (const file of files) {

        if (
            !file.type.startsWith("image/") &&
            !file.type.startsWith("video/")
        ) {
            failed++;
            continue;
        }

        if (file.size > 10 * 1024 * 1024) {
            failed++;
            continue;
        }

        message.textContent =
            "Uploading " + (successful + failed + 1) +
            " of " + files.length + "...";

        try {

            const base64 = await new Promise((resolve, reject) => {

                const reader = new FileReader();

                reader.onload = () =>
                    resolve(reader.result.split(",")[1]);

                reader.onerror = () =>
                    reject(new Error("File reading failed."));

                reader.readAsDataURL(file);
            });

            const result = await sendRequest({
                action: "upload",
                password: sitePassword,
                category: category,
                fileName: file.name,
                mimeType: file.type,
                base64: base64
            });

            if (result.success) {
                successful++;
            } else {
                failed++;
            }

        } catch (error) {

            failed++;
            console.error(error);
        }
    }

    message.textContent =
        successful + " uploaded successfully. " +
        failed + " failed.";

    button.disabled = false;
    input.value = "";

    await loadCategory(category);
}

// LOAD CATEGORY
async function loadCategory(category) {

    const section = document.getElementById(
        SECTION_IDS[category]
    );

    if (!section) return;

    const grid = section.querySelector(".memory-grid");

    grid.innerHTML = "Loading memories...";

    try {

        const result = await sendRequest({
            action: "list",
            category: category,
            password: sitePassword
        });

        if (!result.success) {
            grid.textContent = result.message;
            return;
        }

        grid.innerHTML = "";

        const files = result.files || [];

        if (files.length === 0) {
            grid.textContent = "No memories uploaded yet.";
            return;
        }

        files.forEach(file => {

            const card = document.createElement("div");

            card.style.cssText =
                "background:#f5f5f5;padding:12px;" +
                "border-radius:10px;margin:10px;";

            if (file.mimeType.startsWith("image/")) {

                const image = document.createElement("img");

                image.src = file.url;
                image.alt = file.name;
                image.loading = "lazy";

                image.style.cssText =
                    "width:100%;height:220px;" +
                    "object-fit:cover;border-radius:7px;";

                card.appendChild(image);

            } else if (file.mimeType.startsWith("video/")) {

                const video = document.createElement("iframe");

                video.src =
                    "https://drive.google.com/file/d/" +
                    encodeURIComponent(file.id) + "/preview";

                video.title = file.name;
                video.allow = "autoplay";

                video.style.cssText =
                    "width:100%;height:220px;border:0;";

                card.appendChild(video);
            }

            const name = document.createElement("p");
            name.textContent = file.name;

            card.appendChild(name);

            const download = document.createElement("a");

            download.href =
                "https://drive.google.com/uc?export=download&id=" +
                encodeURIComponent(file.id);

            download.textContent = "Download";
            download.target = "_blank";
            download.rel = "noopener";

            card.appendChild(download);

            // Only show delete control after admin verification
            if (adminPassword) {

                const deleteButton = document.createElement("button");

                deleteButton.textContent = "Delete";
                deleteButton.style.cssText =
                    "display:block;margin-top:10px;padding:8px;" +
                    "background:#a22;color:white;border:0;" +
                    "border-radius:5px;cursor:pointer;";

                deleteButton.addEventListener("click", () =>
                    deleteFile(category, file.id)
                );

                card.appendChild(deleteButton);
            }

            grid.appendChild(card);
        });

    } catch (error) {

        grid.textContent = "Unable to load memories.";
        console.error(error);
    }
}

// ADMIN VERIFICATION
async function unlockAdmin() {

    const enteredPassword =
        document.getElementById("adminPassword").value;

    const message = document.getElementById("adminMessage");

    message.textContent = "Checking admin password...";

    try {

        const result = await sendRequest({
            action: "verifyAdmin",
            adminPassword: enteredPassword
        });

        if (!result.success) {
            message.textContent = result.message;
            adminPassword = "";
            return;
        }

        adminPassword = enteredPassword;

        message.textContent = "Admin access granted.";

        await Promise.all(
            CATEGORIES.map(category => loadCategory(category))
        );

    } catch (error) {

        message.textContent = "Unable to verify admin access.";
        console.error(error);
    }
}

// DELETE FILE - ADMIN ONLY
async function deleteFile(category, fileId) {

    if (!adminPassword) {
        alert("Admin access required.");
        return;
    }

    if (!confirm("Are you sure you want to delete this file?")) {
        return;
    }

    try {

        const result = await sendRequest({
            action: "delete",
            adminPassword: adminPassword,
            category: category,
            fileId: fileId
        });

        if (!result.success) {
            alert(result.message);
            return;
        }

        alert("File deleted successfully.");

        await loadCategory(category);

    } catch (error) {

        alert("Unable to delete file.");
        console.error(error);
    }
}
