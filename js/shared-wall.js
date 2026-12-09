
/* =====================================
   PHOTOBOOTH — SHARED MEMORY WALL
   Original scrapbook layout
   Read-only flip viewer
===================================== */

(function () {
    "use strict";

    const supabase = window.photoboothSupabase;

    const loadingState = document.getElementById("loadingState");
    const errorState = document.getElementById("errorState");
    const errorMessage = document.getElementById("errorMessage");
    const wallState = document.getElementById("wallState");

    const gallery = document.getElementById("sharedWallGallery");
    const photoCount = document.getElementById("wallPhotoCount");
    const createdDate = document.getElementById("wallCreatedDate");

    const tapeClasses = [
        "tape-pink",
        "tape-white",
        "tape-peach",
        "tape-lavender",
        "tape-yellow"
    ];

    let strips = [];
    let activeStripIndex = 0;
    let viewer = null;
/* ---------------------------------
   WALL DECORATIONS
--------------------------------- */

function addWallDecorations() {
    const wall = document.querySelector(".wall-main");

    if (!wall || wall.querySelector(".shared-wall-decorations")) {
        return;
    }

    const decorations = document.createElement("div");

    decorations.className = "shared-wall-decorations";
    decorations.setAttribute("aria-hidden", "true");

    decorations.style.cssText = `
        position: absolute;
        inset: 0;
        overflow: hidden;
        pointer-events: none;
        z-index: 0;
    `;

    const stars = [
        { top: "12%", left: "8%", size: "19px", color: "#D9A5B0", symbol: "✦" },
        { top: "24%", left: "91%", size: "15px", color: "#D6B99B", symbol: "✧" },
        { top: "48%", left: "4%", size: "14px", color: "#C7B6D9", symbol: "✧" },
        { top: "65%", left: "95%", size: "20px", color: "#D9A5B0", symbol: "✦" },
        { top: "82%", left: "13%", size: "13px", color: "#D6B99B", symbol: "✧" },
        { top: "89%", left: "82%", size: "17px", color: "#C7B6D9", symbol: "✦" }
    ];

    stars.forEach(star => {
        const decoration = document.createElement("span");

        decoration.textContent = star.symbol;

        decoration.style.cssText = `
            position: absolute;
            top: ${star.top};
            left: ${star.left};
            font-size: ${star.size};
            color: ${star.color};
            opacity: 0.65;
            user-select: none;
        `;

        decorations.appendChild(decoration);
    });

    wall.appendChild(decorations);
}
    /* ---------------------------------
       INITIALISE
    --------------------------------- */

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init, {
            once: true
        });
    } else {
        init();
    }

    /* ---------------------------------
       SHARED WALL CLICK HANDLER
    --------------------------------- */

    gallery.addEventListener("click", event => {
        const card = event.target.closest(".wall-strip");

        if (!card || !gallery.contains(card)) return;

        const index = Array.from(gallery.children).indexOf(card);

        if (index !== -1) {
            openViewer(index);
        }
    });

    async function init() {

        const params = new URLSearchParams(window.location.search);
        const shareToken = params.get("token");

        if (!shareToken) {
            showError("This shared wall link is incomplete.");
            return;
        }

        if (!supabase) {
            showError(
                "The memory wall could not connect. Please try again later."
            );
            return;
        }

        await loadSharedWall(shareToken);
    }

    /* ---------------------------------
       LOAD SHARED WALL
    --------------------------------- */

    async function loadSharedWall(shareToken) {
        try {
            const { data, error } = await supabase.functions.invoke(
                "get-wall-share",
                {
                    body: { shareToken }
                }
            );

            if (error) {
                throw error;
            }

            if (
                !data ||
                !data.success ||
                !Array.isArray(data.strips)
            ) {
                throw new Error("This shared wall is unavailable.");
            }

            strips = data.strips;

            if (!strips.length) {
                showError(
                    "There are no memories available on this wall."
                );
                return;
            }

            renderWall(data.createdAt);

            loadingState.classList.add("hidden");
            errorState.classList.add("hidden");
            wallState.classList.remove("hidden");

        } catch (error) {
            console.error("Shared wall error:", error);

            showError(
                error.message ||
                "This shared wall may no longer be available."
            );
        }
    }

    /* ---------------------------------
       RENDER WALL
    --------------------------------- */

    function renderWall(wallCreatedAt) {
        gallery.innerHTML = "";
        gallery.classList.add("memory-wall");

        photoCount.textContent =
            `${strips.length} ${strips.length === 1 ? "memory" : "memories"}`;

        if (wallCreatedAt) {
            createdDate.textContent = formatDate(wallCreatedAt);
        }

        strips.forEach((strip, index) => {
            const card = document.createElement("button");

            card.type = "button";
            card.className = "wall-strip";

            card.style.setProperty(
                "--rotation",
                `${getRotation(index)}deg`
            );

            card.style.animationDelay =
                `${Math.min(index * 0.055, 0.5)}s`;

            card.setAttribute(
                "aria-label",
                `Open memory ${index + 1}`
            );

            const tape = document.createElement("span");

            tape.className =
                `wall-tape ${tapeClasses[index % tapeClasses.length]}`;

            const image = document.createElement("img");

            image.className = "wall-strip-image";
            image.src = strip.imageUrl;
            image.alt =
                strip.caption || `Photobooth memory ${index + 1}`;

            image.loading = "lazy";
            image.draggable = false;

            const info = document.createElement("div");
            info.className = "wall-strip-info";

            if (strip.caption && strip.caption.trim()) {
                const caption = document.createElement("div");

                caption.className = "wall-strip-caption";
                caption.textContent = strip.caption;

                info.appendChild(caption);
            }

            if (strip.createdAt) {
                const dateParts = getDateParts(strip.createdAt);

                const date = document.createElement("div");

                date.className = "wall-strip-date";
                date.textContent = dateParts.date;

                info.appendChild(date);

                if (dateParts.time) {
                    const time = document.createElement("div");

                    time.className = "wall-strip-time";
                    time.textContent = dateParts.time;

                    info.appendChild(time);
                }
            }

            card.appendChild(tape);
            card.appendChild(image);

            if (info.children.length) {
                card.appendChild(info);
            }

            gallery.appendChild(card);
        });
    }

    function getRotation(index) {
        const rotations = [
            -3, 2, -1.5, 3, -2, 1.5, -3.5, 2.5
        ];

        return rotations[index % rotations.length];
    }

   

    /* ---------------------------------
       VIEWER CREATION
    --------------------------------- */

    function createViewer() {
        if (viewer) return;

        viewer = document.createElement("div");

        viewer.className = "shared-strip-modal";

        viewer.innerHTML = `
            <div class="shared-modal-content"
                 role="dialog"
                 aria-modal="true"
                 aria-label="View memory">

                <button class="shared-modal-close"
                        type="button"
                        aria-label="Close viewer">
                    ×
                </button>

                <div class="shared-flip-hint">
                    TAP TO FLIP YOUR MEMORY
                </div>

                <div class="modal-photo-area">

                    <div class="flip-card">

                        <div class="flip-card-inner">

                            <div class="flip-card-front">

                                <img class="shared-viewer-image"
                                     src=""
                                     alt="Photobooth memory">

                            </div>

                            <div class="flip-card-back">

                                <div class="back-brand">

                                    <div class="back-wordmark">
                                        photo<span>booth.</span>
                                    </div>

                                    <small>PCGHS STEM CLUB</small>

                                </div>

                                <div class="back-message-area">

                                    <h2 class="shared-back-name"></h2>

                                    <p class="shared-back-message"></p>

                                </div>

                            </div>

                        </div>

                    </div>

                </div>

                <button class="shared-viewer-button flip-button"
                        type="button">
                    ↻ Flip photo
                </button>

                <button class="shared-viewer-button primary download-button"
                        type="button">
                    ↓ Save photo
                </button>

            </div>
        `;

        document.body.appendChild(viewer);

        viewer.querySelector(".shared-modal-close")
            .addEventListener("click", closeViewer);

        viewer.querySelector(".flip-button")
            .addEventListener("click", flipViewer);

        viewer.querySelector(".download-button")
            .addEventListener("click", downloadActiveStrip);

        viewer.addEventListener("click", event => {
            if (event.target === viewer) {
                closeViewer();
            }
        });
    }

    /* ---------------------------------
       OPEN VIEWER
    --------------------------------- */

    function openViewer(index) {
        createViewer();

        const strip = strips[index];

        if (!strip) return;

        activeStripIndex = index;

        const card = viewer.querySelector(".flip-card");

        const image = viewer.querySelector(
            ".shared-viewer-image"
        );

        const name = viewer.querySelector(
            ".shared-back-name"
        );

        const message = viewer.querySelector(
            ".shared-back-message"
        );

        // Always reset to the front when opening another strip.
        card.classList.remove("is-flipped");

        image.src = strip.imageUrl;

        image.alt =
            strip.caption || "Photobooth memory";

        // Read-only personalisation.
        const details = strip.backDetails || {};

        name.textContent = details.name || "";
        message.textContent = details.message || "";

        viewer.classList.add("visible");

        document.body.style.overflow = "hidden";
    }

    /* ---------------------------------
       FLIP VIEWER
    --------------------------------- */

    function flipViewer() {
        if (!viewer) return;

        const card = viewer.querySelector(".flip-card");

        card.classList.toggle("is-flipped");
    }

    /* ---------------------------------
       CLOSE VIEWER
    --------------------------------- */

    function closeViewer() {
        if (!viewer) return;

        viewer.classList.remove("visible");

        const card = viewer.querySelector(".flip-card");

        if (card) {
            card.classList.remove("is-flipped");
        }

        document.body.style.overflow = "";

        activeStripIndex = 0;
    }

    /* ---------------------------------
       DOWNLOAD
    --------------------------------- */

    async function downloadActiveStrip() {
        const strip = strips[activeStripIndex];

        if (!strip || !strip.imageUrl) return;

        const button = viewer.querySelector(".download-button");

        const originalText = button.textContent;

        button.disabled = true;
        button.textContent = "Saving...";

        try {
            const response = await fetch(strip.imageUrl);

            if (!response.ok) {
                throw new Error(
                    "Unable to download this photo."
                );
            }

            const blob = await response.blob();

            const objectUrl = URL.createObjectURL(blob);

            const link = document.createElement("a");

            link.href = objectUrl;

            link.download =
                `photobooth-memory-${activeStripIndex + 1}.${getExtension(blob.type)}`;

            document.body.appendChild(link);

            link.click();

            link.remove();

            URL.revokeObjectURL(objectUrl);

        } catch (error) {
            console.error("Download error:", error);

            alert(
                "Sorry, this photo could not be saved. Please try again."
            );

        } finally {
            button.disabled = false;
            button.textContent = originalText;
        }
    }

    function getExtension(mimeType) {
        const extensions = {
            "image/png": "png",
            "image/webp": "webp",
            "image/jpeg": "jpg"
        };

        return extensions[mimeType] || "jpg";
    }

    /* ---------------------------------
       DATE FORMATTING
    --------------------------------- */

    function formatDate(value) {
        const date = new Date(value);

        if (Number.isNaN(date.getTime())) {
            return "";
        }

        return date.toLocaleDateString("en-MY", {
            day: "numeric",
            month: "short",
            year: "numeric"
        });
    }

    function getDateParts(value) {
        const date = new Date(value);

        if (Number.isNaN(date.getTime())) {
            return {
                date: "",
                time: ""
            };
        }

        return {
            date: date.toLocaleDateString("en-MY", {
                day: "numeric",
                month: "short",
                year: "numeric"
            }),

            time: date.toLocaleTimeString("en-MY", {
                hour: "numeric",
                minute: "2-digit",
                hour12: true
            })
        };
    }

    /* ---------------------------------
       ERROR STATE
    --------------------------------- */

    function showError(message) {
        loadingState.classList.add("hidden");

        wallState.classList.add("hidden");

        errorMessage.textContent = message;

        errorState.classList.remove("hidden");
    }

    /* ---------------------------------
       KEYBOARD
    --------------------------------- */

    document.addEventListener("keydown", event => {
        if (
            !viewer ||
            !viewer.classList.contains("visible")
        ) {
            return;
        }

        if (event.key === "Escape") {
            closeViewer();
        }

        if (
            event.key === " " &&
            event.target === document.body
        ) {
            event.preventDefault();
            flipViewer();
        }
    });

})();
