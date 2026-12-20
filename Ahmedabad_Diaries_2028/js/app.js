
const SCRIPT_URL =
"https://script.google.com/macros/s/AKfycbyRGE8iHO3YUPGIPgKDx5m1Ag5xj7en0px3Vz6AZ6XUgCqjy2qz1Uv0CsNthGCVTPkz/exec";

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

let sitePassword =
    sessionStorage.getItem("sitePassword") || "";

// CONNECT DIRECTLY TO GOOGLE APPS SCRIPT
function sendRequest(data) {
    return new Promise((resolve, reject) => {
        const callbackName =
            "galleryCallback_" +
            Date.now() + "_" +
            Math.random().toString(36).slice(2);

        const script = document.createElement("script");

        const params = new URLSearchParams({
            callback: callbackName,
            password: data.password,
            category: data.category
        });

        let timeout;

        window[callbackName] = function(result) {
            clearTimeout(timeout);
            delete window[callbackName];
            script.remove();
            resolve(result);
        };

        script.onerror = function() {
            clearTimeout(timeout);
            delete window[callbackName];
            script.remove();
            reject(new Error("Unable to connect to Google Apps Script."));
        };

        timeout = setTimeout(() => {
            delete window[callbackName];
            script.remove();
            reject(new Error("Server connection timed out."));
        }, 30000);

        script.src = SCRIPT_URL + "?" + params.toString();

        document.body.appendChild(script);
    });
}

// LOGIN PAGE
const loginForm = document.getElementById("loginForm");

if (loginForm) {
    loginForm.addEventListener("submit", async function(event) {
        event.preventDefault();

        const password =
            document.getElementById("password").value.trim();

        const message =
            document.getElementById("loginMessage");

        message.textContent = "Verifying password...";

        try {
            const result = await sendRequest({
                category: "Photos",
                password: password
            });

            if (!result.success) {
                message.textContent = result.message;
                return;
            }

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
const isHomePage = CATEGORIES.some(category =>
    document.getElementById(SECTION_IDS[category])
);

if (isHomePage) {
    if (!sitePassword) {
        window.location.replace("index.html");
    } else {
        CATEGORIES.forEach(category => {
            loadCategory(category);
        });
    }
}

// LOAD EACH CATEGORY
async function loadCategory(category) {
    const section =
        document.getElementById(SECTION_IDS[category]);

    if (!section) return;

    const grid = section.querySelector(".memory-grid");

    if (!grid) return;

    grid.textContent = "Loading memories...";

    try {
        const result = await sendRequest({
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

            if (
                file.mimeType &&
                file.mimeType.startsWith("image/")
            ) {
                const image = document.createElement("img");

                image.src = file.url;
                image.alt = file.name;
                image.loading = "lazy";

                image.style.cssText =
                    "width:100%;height:220px;" +
                    "object-fit:cover;border-radius:7px;";

                card.appendChild(image);

            } else if (
                file.mimeType &&
                file.mimeType.startsWith("video/")
            ) {
                const video = document.createElement("iframe");

                video.src =
                    "https://drive.google.com/file/d/" +
                    encodeURIComponent(file.id) +
                    "/preview";

                video.title = file.name;
                video.allow = "autoplay; fullscreen";

                video.style.cssText =
                    "width:100%;height:220px;border:0;";

                card.appendChild(video);

            } else {
                return;
            }

            const name = document.createElement("p");
            name.textContent = file.name;

            card.appendChild(name);
            grid.appendChild(card);
        });

    } catch (error) {
        grid.textContent =
            "Unable to load memories. Please try again.";

        console.error(error);
    }
}
