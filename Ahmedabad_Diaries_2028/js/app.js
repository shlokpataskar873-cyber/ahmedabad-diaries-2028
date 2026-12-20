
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

const loadedCategories = new Set();

let currentFiles = [];
let currentIndex = 0;
let zoomLevel = 1;
let touchStartX = 0;
let touchStartY = 0;


// GOOGLE APPS SCRIPT CONNECTION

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

            reject(
                new Error("Unable to connect to Google Apps Script.")
            );
        };

        timeout = setTimeout(() => {

            delete window[callbackName];

            script.remove();

            reject(
                new Error("Server connection timed out.")
            );

        }, 30000);

        script.src =
            SCRIPT_URL + "?" + params.toString();

        document.body.appendChild(script);
    });
}


// LOGIN PAGE

const loginForm =
    document.getElementById("loginForm");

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

                message.textContent =
                    result.message || "Incorrect password.";

                return;
            }

            sessionStorage.setItem(
                "sitePassword",
                password
            );

            window.location.href = "home.html";

        } catch (error) {

            message.textContent =
                "Unable to connect. Please try again.";

            console.error(error);
        }

    });
}


// HOME PAGE INITIALIZATION

const isHomePage =
    document.getElementById("gallery-area") !== null;

if (isHomePage) {

    if (!sitePassword) {

        window.location.replace("index.html");

    } else {

        document.querySelectorAll("[data-target]")
            .forEach(button => {

                button.addEventListener("click", async () => {

                    const targetId = button.dataset.target;

                    const category =
                        CATEGORIES.find(
                            name => SECTION_IDS[name] === targetId
                        );

                    if (!category) return;

                    document.querySelectorAll(".gallery-section")
                        .forEach(section => {
                            section.hidden = true;
                        });

                    const selectedGallery =
                        document.getElementById(targetId);

                    selectedGallery.hidden = false;

                    selectedGallery.scrollIntoView({
                        behavior: "smooth",
                        block: "start"
                    });

                    if (!loadedCategories.has(category)) {
                        await loadCategory(category);
                    }

                });

            });

        initializePhotoViewer();
    }
}


// LOAD SELECTED CATEGORY

async function loadCategory(category) {

    const section =
        document.getElementById(SECTION_IDS[category]);

    if (!section) return;

    const grid =
        section.querySelector(".memory-grid");

    if (!grid) return;

    grid.textContent = "Loading memories...";

    try {

        const result = await sendRequest({
            category: category,
            password: sitePassword
        });

        if (!result.success) {

            grid.textContent =
                result.message || "Unable to load memories.";

            return;
        }

        grid.innerHTML = "";

        const files = result.files || [];

        if (files.length === 0) {

            grid.textContent =
                "No memories uploaded yet.";

            loadedCategories.add(category);

            return;
        }

        files.forEach((file, index) => {

            const card = document.createElement("div");

            card.className = "memory-card";

            if (
                file.mimeType &&
                file.mimeType.startsWith("image/")
            ) {

                const image = document.createElement("img");

                image.src = file.url;
                image.alt = file.name;
                image.loading = "lazy";

                image.addEventListener("click", () => {
                    openViewer(files, index);
                });

                card.appendChild(image);

            } else if (
                file.mimeType &&
                file.mimeType.startsWith("video/")
            ) {

                const videoButton =
                    document.createElement("button");

                videoButton.className = "open-video";

                videoButton.textContent = "▶ Play Video";

                videoButton.addEventListener("click", () => {
                    openViewer(files, index);
                });

                card.appendChild(videoButton);

            } else {

                return;
            }

            const name = document.createElement("p");

            name.textContent = file.name;

            card.appendChild(name);

            grid.appendChild(card);

        });

        loadedCategories.add(category);

    } catch (error) {

        grid.textContent =
            "Unable to load memories. Please try again.";

        console.error(error);
    }
}


// PHOTO AND VIDEO VIEWER

function initializePhotoViewer() {

    const viewer =
        document.getElementById("photoViewer");

    if (!viewer) return;

    const viewerImage =
        document.getElementById("viewerImage");

    const viewerVideo =
        document.getElementById("viewerVideo");

    const photoCounter =
        document.getElementById("photoCounter");


    function showCurrentFile() {

        const file = currentFiles[currentIndex];

        if (!file) return;

        zoomLevel = 1;

        viewerImage.style.transform = "scale(1)";

        viewerImage.style.display = "none";

        viewerVideo.style.display = "none";

        viewerVideo.src = "";

        if (file.mimeType.startsWith("image/")) {

            viewerImage.src = file.url;

            viewerImage.alt = file.name;

            viewerImage.style.display = "block";

        } else if (file.mimeType.startsWith("video/")) {

            viewerVideo.src =
                "https://drive.google.com/file/d/" +
                encodeURIComponent(file.id) +
                "/preview";

            viewerVideo.style.display = "block";
        }

        photoCounter.textContent =
            (currentIndex + 1) +
            " / " +
            currentFiles.length;
    }


    function openViewer(files, index) {

        currentFiles = files;

        currentIndex = index;

        viewer.classList.add("active");

        document.body.style.overflow = "hidden";

        showCurrentFile();
    }


    function closeViewer() {

        viewer.classList.remove("active");

        document.body.style.overflow = "";

        viewerImage.src = "";

        viewerVideo.src = "";

        currentFiles = [];

        currentIndex = 0;

        zoomLevel = 1;
    }


    function nextFile() {

        if (!currentFiles.length) return;

        currentIndex =
            (currentIndex + 1) % currentFiles.length;

        showCurrentFile();
    }


    function previousFile() {

        if (!currentFiles.length) return;

        currentIndex =
            (currentIndex - 1 + currentFiles.length) %
            currentFiles.length;

        showCurrentFile();
    }


    function zoomIn() {

        if (viewerImage.style.display === "none") return;

        zoomLevel = Math.min(zoomLevel + 0.25, 4);

        viewerImage.style.transform =
            "scale(" + zoomLevel + ")";
    }


    function zoomOut() {

        if (viewerImage.style.display === "none") return;

        zoomLevel = Math.max(zoomLevel - 0.25, 1);

        viewerImage.style.transform =
            "scale(" + zoomLevel + ")";
    }


    function resetZoom() {

        zoomLevel = 1;

        viewerImage.style.transform = "scale(1)";
    }


    document.getElementById("closeViewer")
        .addEventListener("click", closeViewer);

    document.getElementById("nextPhoto")
        .addEventListener("click", nextFile);

    document.getElementById("previousPhoto")
        .addEventListener("click", previousFile);

    document.getElementById("zoomIn")
        .addEventListener("click", zoomIn);

    document.getElementById("zoomOut")
        .addEventListener("click", zoomOut);

    document.getElementById("resetZoom")
        .addEventListener("click", resetZoom);


    // MOBILE SWIPING

    viewer.addEventListener("touchstart", event => {

        touchStartX =
            event.changedTouches[0].screenX;

        touchStartY =
            event.changedTouches[0].screenY;

    }, { passive: true });


    viewer.addEventListener("touchend", event => {

        if (!viewer.classList.contains("active")) return;

        const touchEndX =
            event.changedTouches[0].screenX;

        const touchEndY =
            event.changedTouches[0].screenY;

        const differenceX =
            touchEndX - touchStartX;

        const differenceY =
            touchEndY - touchStartY;

        if (
            Math.abs(differenceX) > 60 &&
            Math.abs(differenceX) > Math.abs(differenceY)
        ) {

            if (differenceX < 0) {
                nextFile();
            } else {
                previousFile();
            }
        }

    }, { passive: true });


    // KEYBOARD CONTROLS

    document.addEventListener("keydown", event => {

        if (!viewer.classList.contains("active")) return;

        if (event.key === "Escape") closeViewer();

        if (event.key === "ArrowRight") nextFile();

        if (event.key === "ArrowLeft") previousFile();

        if (event.key === "+" || event.key === "=") zoomIn();

        if (event.key === "-") zoomOut();

    });


    // MAKE VIEWER FUNCTIONS AVAILABLE TO GALLERY

    window.openViewer = openViewer;
}
