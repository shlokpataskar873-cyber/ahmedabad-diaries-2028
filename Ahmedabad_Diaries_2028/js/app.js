
const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbyRGE8iHO3YUPGIPgKDx5m1Ag5xj7en0px3Vz6AZ6XUgCqjy2qz1Uv0CsNthGCVTPkz/exec";

const CATEGORIES = [
    "Photos",
    "Videos",
    "Portraits",
    "Day 01",
    "Day 02",
    "Day 03",
    "Day 04",
    "Day 05",
    "Day 06"
];

const loginForm = document.getElementById("loginForm");
const passwordInput = document.getElementById("password");
const loginMessage = document.getElementById("loginMessage");

let sitePassword = "";

// Create gallery container
const gallery = document.createElement("div");
gallery.id = "photoGallery";
gallery.style.display = "none";

loginForm.insertAdjacentElement("afterend", gallery);

// Create navigation
function createGallery() {
    gallery.innerHTML = `
        <div style="max-width:1100px;margin:30px auto;padding:20px;">

            <h1 style="text-align:center;">
                Ahmedabad Diaries 2028
            </h1>

            <p style="text-align:center;">
                Your Picnic Memories
            </p>

            <div id="categoryButtons"
                style="display:flex;flex-wrap:wrap;
                justify-content:center;gap:10px;
                margin:25px 0;">
            </div>

            <h2 id="categoryTitle" style="text-align:center;">
                Photos
            </h2>

            <p id="galleryMessage"
                style="text-align:center;">
            </p>

            <div id="photoGrid"
                style="display:grid;
                grid-template-columns:
                repeat(auto-fit,minmax(220px,1fr));
                gap:15px;">
            </div>

        </div>
    `;

    const buttons = document.getElementById("categoryButtons");

    CATEGORIES.forEach(category => {

        const button = document.createElement("button");

        button.textContent = category;

        button.style.cssText = `
            padding:12px 20px;
            border:none;
            border-radius:6px;
            background:#222;
            color:white;
            cursor:pointer;
            font-size:14px;
        `;

        button.addEventListener("click", () => {
            loadCategory(category);
        });

        buttons.appendChild(button);
    });

    loadCategory("Photos");
}

// Connect with Google Apps Script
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

// Login
loginForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    sitePassword = passwordInput.value.trim();

    if (!sitePassword) {
        loginMessage.textContent = "Please enter the password.";
        return;
    }

    loginMessage.textContent = "Verifying password...";

    try {

        // Verify password through the Photos folder
        const result = await sendRequest({
            action: "list",
            category: "Photos",
            password: sitePassword
        });

        if (!result.success) {
            loginMessage.textContent = result.message;
            sitePassword = "";
            return;
        }

        // Successful login
        loginMessage.textContent = "";

        loginForm.style.display = "none";

        createGallery();

        gallery.style.display = "block";

    } catch (error) {

        loginMessage.textContent =
            "Unable to connect. Please try again.";

        console.error(error);
    }
});

// Load selected folder
async function loadCategory(category) {

    const photoGrid = document.getElementById("photoGrid");
    const categoryTitle = document.getElementById("categoryTitle");
    const galleryMessage = document.getElementById("galleryMessage");

    categoryTitle.textContent = category;

    photoGrid.innerHTML = "";

    galleryMessage.textContent = "Loading photos...";

    try {

        const result = await sendRequest({
            action: "list",
            category: category,
            password: sitePassword
        });

        if (!result.success) {
            galleryMessage.textContent = result.message;
            return;
        }

        const files = result.files || [];

        if (files.length === 0) {
            galleryMessage.textContent =
                "No photos available in this folder yet.";
            return;
        }

        galleryMessage.textContent =
            files.length + " files found";

        files.forEach(file => {

            const card = document.createElement("div");

            card.style.cssText = `
                background:#f5f5f5;
                border-radius:10px;
                overflow:hidden;
                padding:10px;
            `;

            if (file.mimeType.startsWith("image/")) {

                const image = document.createElement("img");

                image.src = file.url;
                image.alt = file.name;
                image.loading = "lazy";

                image.style.cssText = `
                    width:100%;
                    height:220px;
                    object-fit:cover;
                    border-radius:7px;
                    cursor:pointer;
                `;

                image.addEventListener("click", () => {
                    openPhoto(file.url, file.name);
                });

                card.appendChild(image);

            } else if (file.mimeType.startsWith("video/")) {

                const videoLabel = document.createElement("div");

                videoLabel.textContent = "VIDEO";

                videoLabel.style.cssText = `
                    height:220px;
                    display:flex;
                    align-items:center;
                    justify-content:center;
                    background:#222;
                    color:white;
                    font-size:22px;
                    border-radius:7px;
                `;

                card.appendChild(videoLabel);

            } else {

                const fileLabel = document.createElement("div");

                fileLabel.textContent = "FILE";

                card.appendChild(fileLabel);
            }

            const name = document.createElement("p");

            name.textContent = file.name;

            name.style.cssText = `
                font-size:13px;
                color:#333;
                overflow-wrap:anywhere;
            `;

            card.appendChild(name);

            photoGrid.appendChild(card);
        });

    } catch (error) {

        galleryMessage.textContent =
            "Unable to load files. Please try again.";

        console.error(error);
    }
}

// Full-screen photo viewer
function openPhoto(url, name) {

    const overlay = document.createElement("div");

    overlay.style.cssText = `
        position:fixed;
        inset:0;
        background:rgba(0,0,0,0.95);
        display:flex;
        align-items:center;
        justify-content:center;
        z-index:9999;
        padding:20px;
    `;

    const image = document.createElement("img");

    image.src = url;
    image.alt = name;

    image.style.cssText = `
        max-width:100%;
        max-height:85vh;
        object-fit:contain;
    `;

    const close = document.createElement("button");

    close.textContent = "✕";

    close.style.cssText = `
        position:absolute;
        top:20px;
        right:20px;
        padding:12px 16px;
        border:none;
        border-radius:5px;
        cursor:pointer;
        font-size:18px;
    `;

    close.addEventListener("click", () => {
        overlay.remove();
    });

    overlay.addEventListener("click", event => {
        if (event.target === overlay) {
            overlay.remove();
        }
    });

    overlay.appendChild(image);
    overlay.appendChild(close);

    document.body.appendChild(overlay);
}
