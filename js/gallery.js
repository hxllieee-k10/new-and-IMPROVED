
/* =====================================
   PHOTOBOOTH — MEMORY WALL
   Flip Card + Personalisation
   Individual Sharing + Share Wall
===================================== */

(function () {
    "use strict";

    const DB_NAME = "photobooth-wall-db";
    const STORE_NAME = "strips";

    const wall = document.getElementById("galleryGrid");
    const emptyState = document.getElementById("emptyState");
    const stripCount = document.getElementById("stripCount");

    const modal = document.getElementById("stripModal");
    const modalContent = document.getElementById("modalContent");
    const modalImage = document.getElementById("modalImage");
    const modalDate = document.getElementById("modalDate");

    const flipCard = document.getElementById("flipCard");
    const flipButton = document.getElementById("modalFlip");

    const backName = document.getElementById("backName");
    const backMessage = document.getElementById("backMessage");

    const backPreviewName = document.getElementById("backPreviewName");
    const backPreviewMessage = document.getElementById("backPreviewMessage");

    const saveBackButton = document.getElementById("saveBackDetails");
    const backSaveStatus = document.getElementById("backSaveStatus");

    const closeModal = document.getElementById("closeModal");
    const backdrop = document.getElementById("modalBackdrop");

    const downloadButton = document.getElementById("modalDownload");
    const shareButton = document.getElementById("modalShare");
    const deleteButton = document.getElementById("modalDelete");

    const deleteModal = document.getElementById("deleteModal");
    const cancelDelete = document.getElementById("cancelDelete");
    const confirmDelete = document.getElementById("confirmDelete");
    const deleteBackdrop = document.getElementById("deleteBackdrop");

    /* CLOUDFLARE TURNSTILE */

    const shareVerification =
        document.getElementById("shareVerification");

    const turnstileWidget =
        document.getElementById("turnstileWidget");

    const shareVerificationStatus =
        document.getElementById("shareVerificationStatus");

    const TURNSTILE_SITE_KEY = "0x4AAAAAAGWsKHOvVekHcJ-x";

    let turnstileWidgetId = null;
    let shareInProgress = false;

    /* WALL SHARING */

    const shareWallButton = document.getElementById("shareWallButton");
    const wallShareModal = document.getElementById("wallShareModal");
    const wallShareBackdrop = document.getElementById("wallShareBackdrop");
    const closeWallShare = document.getElementById("closeWallShare");
    const shareSelectedOption = document.getElementById("shareSelectedOption");
    const shareEntireOption = document.getElementById("shareEntireOption");

    const wallSelectionToolbar = document.getElementById("wallSelectionToolbar");
    const selectedStripCount = document.getElementById("selectedStripCount");
    const selectAllStrips = document.getElementById("selectAllStrips");
    const cancelWallSelection = document.getElementById("cancelWallSelection");
    const continueWallSelection = document.getElementById("continueWallSelection");

    let selectionMode = false;
    let selectedStripIds = new Set();
    let wallShareType = "selected";
    let wallPreviewOverlay = null;
    let wallTurnstileWidgetId = null;
    let wallShareInProgress = false;

    let db = null;
    let strips = [];
    let currentStrip = null;
    let showingBack = false;

    /* DATABASE */

    function openDatabase() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(DB_NAME, 1);

            request.onsuccess = () => {
                db = request.result;
                resolve(db);
            };

            request.onerror = () => reject(request.error);

            request.onupgradeneeded = () => {
                const database = request.result;

                if (!database.objectStoreNames.contains(STORE_NAME)) {
                    database.createObjectStore(STORE_NAME, {
                        keyPath: "id"
                    });
                }
            };
        });
    }

    function loadStrips() {
        return new Promise((resolve, reject) => {
            const transaction = db.transaction(STORE_NAME, "readonly");
            const request = transaction.objectStore(STORE_NAME).getAll();

            request.onsuccess = () => resolve(request.result || []);
            request.onerror = () => reject(request.error);
        });
    }

    function updateStripInDatabase(strip) {
        return new Promise((resolve, reject) => {
            const transaction = db.transaction(STORE_NAME, "readwrite");

            transaction.objectStore(STORE_NAME).put(strip);

            transaction.oncomplete = () => resolve();
            transaction.onerror = () => reject(transaction.error);
            transaction.onabort = () => reject(transaction.error);
        });
    }

    /* DATE */

    function formatDate(dateValue) {
        if (!dateValue) return "A little memory";

        const date = new Date(dateValue);

        if (Number.isNaN(date.getTime())) {
            return "A little memory";
        }

        return date.toLocaleDateString("en-MY", {
            day: "numeric",
            month: "short",
            year: "numeric"
        });
    }

    /* TIME */

    function formatTime(dateValue) {
        if (!dateValue) return "";

        const date = new Date(dateValue);

        if (Number.isNaN(date.getTime())) {
            return "";
        }

        return date.toLocaleTimeString("en-MY", {
            hour: "2-digit",
            minute: "2-digit",
            hour12: true
        });
    }

    /* RENDER WALL */

    function renderWall() {
        wall.innerHTML = "";

        stripCount.textContent = strips.length;
        emptyState.hidden = strips.length > 0;

        const rotations = [-5, 3, -2, 5, -4, 2, -3, 4];

        const tapeStyles = [
            "",
            "tape-pink",
            "tape-white",
            "tape-peach",
            "tape-lavender",
            "tape-yellow"
        ];

        strips.forEach((strip, index) => {
            if (!strip.image) return;

            const wrapper = document.createElement("div");
            wrapper.className = "wall-strip-wrap";

            wrapper.classList.toggle(
                "is-selected",
                selectedStripIds.has(String(strip.id))
            );

            const item = document.createElement("button");

            item.type = "button";
            item.className = "wall-strip";
            item.dataset.stripId = String(strip.id);

            item.setAttribute(
                "aria-label",
                "Open photostrip from " + formatDate(strip.createdAt)
            );

            item.setAttribute(
                "aria-pressed",
                selectedStripIds.has(String(strip.id)) ? "true" : "false"
            );

            item.style.setProperty(
                "--rotation",
                rotations[index % rotations.length] + "deg"
            );

            const tape = document.createElement("span");
            tape.className = "wall-tape";

            const tapeStyle = tapeStyles[index % tapeStyles.length];

            if (tapeStyle) {
                tape.classList.add(tapeStyle);
            }

            const image = document.createElement("img");

            image.className = "wall-strip-image";
            image.src = strip.thumbnail || strip.image;
            image.alt = "Saved photostrip";
            image.loading = "lazy";

            const info = document.createElement("div");
            info.className = "wall-strip-info";

            const captionText = (
                typeof strip.caption === "string"
                    ? strip.caption.trim()
                    : ""
            );

            if (captionText) {
                const caption = document.createElement("div");

                caption.className = "wall-strip-caption";
                caption.textContent = captionText;

                info.appendChild(caption);
            }

            const date = document.createElement("div");

            date.className = "wall-strip-date";
            date.textContent = formatDate(strip.createdAt);

            info.appendChild(date);

            const timeText = formatTime(strip.createdAt);

            if (timeText) {
                const time = document.createElement("div");

                time.className = "wall-strip-time";
                time.textContent = timeText;

                info.appendChild(time);
            }

            item.append(tape, image, info);

            /* SELECT STRIP */

            item.addEventListener("click", () => {
                if (selectionMode) {
                    setStripSelected(
                        strip.id,
                        !selectedStripIds.has(String(strip.id))
                    );
                } else {
                    openViewer(strip);
                }
            });

            wrapper.appendChild(item);
            wall.appendChild(wrapper);
        });

        updateSelectionUI();
    }

    /* SELECT / DESELECT INDIVIDUAL STRIP */

 function setStripSelected(stripId, selected) {
    const id = String(stripId);

    if (selected) {
        selectedStripIds.add(id);
    } else {
        selectedStripIds.delete(id);
    }

    const wrapper = wall.querySelector(
        `.wall-strip[data-strip-id="${CSS.escape(id)}"]`
    )?.parentElement;

    if (wrapper) {
        wrapper.classList.toggle("is-selected", selected);
    }

    updateSelectionUI();
}
    /* UPDATE SELECTION INTERFACE */

    function updateSelectionUI() {
        const selectedCount = selectedStripIds.size;

        if (selectedStripCount) {
            selectedStripCount.textContent =
                selectedCount + " selected";
        }

        if (continueWallSelection) {
            continueWallSelection.disabled =
                selectedCount === 0;
        }

        const availableIds = strips
            .filter(strip => strip.image)
            .map(strip => String(strip.id));

        const allSelected =
            availableIds.length > 0 &&
            availableIds.every(id => selectedStripIds.has(id));

        if (selectAllStrips) {
            selectAllStrips.textContent =
                allSelected ? "Deselect All" : "Select All";
        }

        wall.querySelectorAll(".wall-strip-wrap").forEach(wrapper => {
            const card = wrapper.querySelector(".wall-strip");

            if (!card) return;

            const selected = selectedStripIds.has(
                String(card.dataset.stripId)
            );

            wrapper.classList.toggle("is-selected", selected);

            card.setAttribute(
                "aria-pressed",
                selected ? "true" : "false"
            );
        });
    }

    /* START SELECTION MODE */

    function startSelectionMode() {
        selectionMode = true;
        selectedStripIds.clear();

        if (wallSelectionToolbar) {
            wallSelectionToolbar.hidden = false;
        }

        if (wallShareModal) {
            wallShareModal.classList.remove("open");
        }

        renderWall();
    }

    /* STOP SELECTION MODE */

    function stopSelectionMode() {
        selectionMode = false;
        selectedStripIds.clear();

        if (wallSelectionToolbar) {
            wallSelectionToolbar.hidden = true;
        }

        renderWall();
    }

    /* BACK PREVIEW */

    function updateBackPreview() {
        backPreviewName.textContent = backName.value.trim();
        backPreviewMessage.textContent = backMessage.value.trim();
    }

    /* FLIP */

    function setFlipState(flipped) {
        showingBack = flipped;

        flipCard.classList.toggle("is-flipped", flipped);
        modalContent.classList.toggle("showing-back", flipped);

        flipButton.innerHTML = flipped
            ? "<span>↻</span> View front"
            : "<span>↻</span> Flip photostrip";
    }

    flipButton.addEventListener("click", () => {
        setFlipState(!showingBack);
    });

    backName.addEventListener("input", updateBackPreview);
    backMessage.addEventListener("input", updateBackPreview);

    /* OPEN VIEWER */

    function openViewer(strip) {
        currentStrip = strip;

        modalImage.src = strip.image;
        modalDate.textContent = formatDate(strip.createdAt);

        const details = strip.backDetails || {};

        backName.value = details.name || "";
        backMessage.value = details.message || "";

        updateBackPreview();

        backSaveStatus.textContent = "";

        setFlipState(false);

        modal.classList.add("open");
        modal.setAttribute("aria-hidden", "false");

        document.body.style.overflow = "hidden";

        closeModal.focus();
    }

    /* SIZE CARD TO MATCH ORIGINAL IMAGE */

    function updateCardSize() {
        if (!modalImage.naturalWidth || !modalImage.naturalHeight) {
            return;
        }

        const ratio =
            modalImage.naturalWidth / modalImage.naturalHeight;

        const maxHeight = Math.min(
            window.innerHeight * 0.46,
            460
        );

        const maxWidth = Math.min(
            260,
            window.innerWidth * 0.72
        );

        let width = Math.min(maxWidth, maxHeight * ratio);
        let height = width / ratio;

        if (height > maxHeight) {
            height = maxHeight;
            width = height * ratio;
        }

        flipCard.style.width = width + "px";
        flipCard.style.height = height + "px";
    }

    modalImage.addEventListener("load", updateCardSize);
    window.addEventListener("resize", updateCardSize);

    /* SAVE PERSONALISATION */

    saveBackButton.addEventListener("click", async () => {
        if (!currentStrip) return;

        const originalText = saveBackButton.textContent;

        saveBackButton.disabled = true;
        saveBackButton.textContent = "Saving...";

        try {
            currentStrip.backDetails = {
                name: backName.value.trim(),
                message: backMessage.value.trim()
            };

            await updateStripInDatabase(currentStrip);

            const index = strips.findIndex(
                strip => strip.id === currentStrip.id
            );

            if (index !== -1) {
                strips[index] = currentStrip;
            }

            updateBackPreview();

            backSaveStatus.textContent =
                "Your personalisation has been saved.";

        } catch (error) {
            console.error("Unable to save personalisation:", error);

            backSaveStatus.textContent =
                "Unable to save. Please try again.";

        } finally {
            saveBackButton.disabled = false;
            saveBackButton.textContent = originalText;
        }
    });

    /* CLOSE VIEWER */

    function hideViewer() {
        modal.classList.remove("open");
        modal.setAttribute("aria-hidden", "true");

        document.body.style.overflow = "";

        currentStrip = null;

        setFlipState(false);
    }

    closeModal.addEventListener("click", hideViewer);
    backdrop.addEventListener("click", hideViewer);

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            if (wallPreviewOverlay) {
                closeWallPreview();
            } else if (deleteModal.classList.contains("open")) {
                hideDeleteConfirmation();
            } else if (modal.classList.contains("open")) {
                hideViewer();
            } else if (wallShareModal?.classList.contains("open")) {
                hideWallShareOptions();
            } else if (selectionMode) {
                stopSelectionMode();
            }
        }
    });

    /* TEXT WRAPPING FOR EXPORTED IMAGE */

    function wrapText(ctx, text, maxWidth) {
        const words = text.split(/\s+/);
        const lines = [];

        let line = "";

        words.forEach(word => {
            const testLine = line
                ? line + " " + word
                : word;

            if (
                ctx.measureText(testLine).width > maxWidth &&
                line
            ) {
                lines.push(line);
                line = word;
            } else {
                line = testLine;
            }
        });

        if (line) {
            lines.push(line);
        }

        return lines;
    }

    /* DRAW SOFT GRADIENT */

    function drawBackGradient(ctx, width, height) {
        const base = ctx.createLinearGradient(
            0, 0, width, height
        );

        base.addColorStop(0, "#FFF9F6");
        base.addColorStop(0.48, "#F8EDEF");
        base.addColorStop(1, "#F1EAF6");

        ctx.fillStyle = base;
        ctx.fillRect(0, 0, width, height);

        const glows = [
            {
                x: width * 0.12,
                y: height * 0.12,
                radius: width * 0.48,
                colour: "rgba(244,210,216,0.95)"
            },
            {
                x: width * 0.90,
                y: height * 0.20,
                radius: width * 0.45,
                colour: "rgba(246,222,201,0.90)"
            },
            {
                x: width * 0.78,
                y: height * 0.90,
                radius: width * 0.48,
                colour: "rgba(218,207,235,0.90)"
            }
        ];

        glows.forEach(glow => {
            const gradient = ctx.createRadialGradient(
                glow.x,
                glow.y,
                0,
                glow.x,
                glow.y,
                glow.radius
            );

            gradient.addColorStop(0, glow.colour);
            gradient.addColorStop(1, "rgba(255,255,255,0)");

            ctx.fillStyle = gradient;
            ctx.fillRect(0, 0, width, height);
        });
    }

    /* CREATE BACK IMAGE */

    function createBackBlob() {
        return new Promise((resolve, reject) => {
            if (!currentStrip) {
                reject(new Error("No photostrip selected."));
                return;
            }

            const image = new Image();

            image.onload = () => {
                const ratio =
                    image.naturalWidth / image.naturalHeight;

                const width = 900;
                const height = Math.round(width / ratio);

                const canvas = document.createElement("canvas");

                canvas.width = width;
                canvas.height = height;

                const ctx = canvas.getContext("2d");

                if (!ctx) {
                    reject(new Error("Canvas is unavailable."));
                    return;
                }

                const centerX = width / 2;
                const scale = width / 900;

                /* BACKGROUND */

                drawBackGradient(ctx, width, height);

                /* BRAND */

                const first = "photo";
                const second = "booth.";

                const brandFontSize = 57 * scale;

                ctx.font = `600 ${brandFontSize}px Georgia`;

                const firstWidth = ctx.measureText(first).width;
                const secondWidth = ctx.measureText(second).width;

                const startX =
                    centerX - (firstWidth + secondWidth) / 2;

                ctx.textAlign = "left";
                ctx.textBaseline = "middle";

                ctx.fillStyle = "#302C2C";

                ctx.fillText(
                    first,
                    startX,
                    height * 0.12
                );

                ctx.fillStyle = "#BD7D8C";

                ctx.fillText(
                    second,
                    startX + firstWidth,
                    height * 0.12
                );

                /* CLUB NAME */

                ctx.textAlign = "center";
                ctx.fillStyle = "#947C78";
                ctx.font = `600 ${21 * scale}px Arial`;

                ctx.fillText(
                    "PCGHS STEM CLUB",
                    centerX,
                    height * 0.17
                );

                /* PERSONAL DETAILS */

                const name =
                    currentStrip.backDetails?.name?.trim() || "";

                const message =
                    currentStrip.backDetails?.message?.trim() || "";

                if (name || message) {
                    const sections = [];
                    const maxTextWidth = width * 0.76;

                    /* NAME */

                    if (name) {
                        let fontSize = 38 * scale;

                        ctx.font = `500 ${fontSize}px Georgia`;

                        let lines = wrapText(
                            ctx,
                            name,
                            maxTextWidth
                        );

                        while (
                            lines.length > 3 &&
                            fontSize > 25 * scale
                        ) {
                            fontSize -= 2 * scale;

                            ctx.font = `500 ${fontSize}px Georgia`;

                            lines = wrapText(
                                ctx,
                                name,
                                maxTextWidth
                            );
                        }

                        sections.push({
                            lines,
                            font: `500 ${fontSize}px Georgia`,
                            color: "#765C64",
                            lineHeight: fontSize * 1.4
                        });
                    }

                    /* MESSAGE */

                    if (message) {
                        let fontSize = 25 * scale;

                        ctx.font = `${fontSize}px Arial`;

                        let lines = wrapText(
                            ctx,
                            message,
                            maxTextWidth
                        );

                        while (
                            lines.length > 6 &&
                            fontSize > 18 * scale
                        ) {
                            fontSize -= 1 * scale;

                            ctx.font = `${fontSize}px Arial`;

                            lines = wrapText(
                                ctx,
                                message,
                                maxTextWidth
                            );
                        }

                        sections.push({
                            lines,
                            font: `${fontSize}px Arial`,
                            color: "#806F75",
                            lineHeight: fontSize * 1.65
                        });
                    }

                    /* SPACING */

                    const sectionGap = 20 * scale;

                    const totalHeight = sections.reduce(
                        (total, section) => {
                            return total +
                                section.lines.length * section.lineHeight;
                        },
                        0
                    ) + (sections.length > 1 ? sectionGap : 0);

                    let y = height * 0.53 - totalHeight / 2;

                    ctx.textAlign = "center";
                    ctx.textBaseline = "middle";

                    sections.forEach((section, index) => {
                        ctx.font = section.font;
                        ctx.fillStyle = section.color;

                        section.lines.forEach(line => {
                            ctx.fillText(line, centerX, y);
                            y += section.lineHeight;
                        });

                        if (index < sections.length - 1) {
                            y += sectionGap;
                        }
                    });
                }

                /* EXPORT */

                canvas.toBlob(blob => {
                    if (blob) {
                        resolve(blob);
                    } else {
                        reject(new Error("Unable to create image."));
                    }
                }, "image/png");
            };

            image.onerror = () => {
                reject(new Error("Unable to load photostrip."));
            };

            image.src = currentStrip.image;
        });
    }

    /* GET CURRENT SIDE AS IMAGE */

    async function getCurrentSideBlob() {
        if (!currentStrip) {
            throw new Error("No photostrip selected.");
        }

        if (showingBack) {
            return await createBackBlob();
        }

        const response = await fetch(currentStrip.image);

        if (!response.ok) {
            throw new Error("Unable to load photostrip.");
        }

        return await response.blob();
    }

    /* SAVE IMAGE */

    async function saveImage() {
        if (!currentStrip) return;

        try {
            const blob = await getCurrentSideBlob();
            const url = URL.createObjectURL(blob);

            const side = showingBack ? "back" : "front";

            const link = document.createElement("a");

            link.href = url;

            link.download =
                "photobooth-memory-" +
                currentStrip.id +
                "-" +
                side +
                ".png";

            document.body.appendChild(link);
            link.click();
            link.remove();

            setTimeout(() => URL.revokeObjectURL(url), 1500);

        } catch (error) {
            console.error("Save failed:", error);

            alert("Unable to save this image. Please try again.");
        }
    }

    downloadButton.addEventListener("click", saveImage);
    shareButton.addEventListener("click", openShareVerification);

    /* INDIVIDUAL SHARE VERIFICATION */

    function openShareVerification() {
        if (!currentStrip || shareInProgress) return;

        if (!window.turnstile) {
            alert(
                "Security verification is unavailable. Please refresh the page."
            );
            return;
        }

        shareVerification.hidden = false;

        shareVerificationStatus.textContent =
            "Please complete the security check.";

        if (turnstileWidgetId !== null) {
            window.turnstile.reset(turnstileWidgetId);
            return;
        }

        turnstileWidgetId = window.turnstile.render(
            "#turnstileWidget",
            {
                sitekey: TURNSTILE_SITE_KEY,
                action: "share",

                callback: function (token) {
                    shareImage(token);
                },

                "expired-callback": function () {
                    shareVerificationStatus.textContent =
                        "Verification expired. Please try again.";
                },

                "error-callback": function () {
                    shareVerificationStatus.textContent =
                        "Verification failed. Please try again.";
                }
            }
        );
    }

    /* SHARE INDIVIDUAL IMAGE */

    async function shareImage(turnstileToken) {
        if (!currentStrip || shareInProgress) return;

        shareInProgress = true;

        shareVerificationStatus.textContent =
            "Creating your share link...";

        try {
            if (
                typeof currentStrip.image !== "string" ||
                !currentStrip.image.startsWith("data:image/")
            ) {
                throw new Error("Photostrip image is unavailable.");
            }

            const { data, error } =
                await window.photoboothSupabase.functions.invoke(
                    "create-share",
                    {
                        body: {
                            imageDataUrl: currentStrip.image,
                            caption: currentStrip.caption || null,
                            turnstileToken: turnstileToken
                        }
                    }
                );

            if (error) throw error;

            if (!data || !data.success || !data.shareToken) {
                throw new Error(
                    data?.error || "Could not create share link."
                );
            }

            const shareUrl = new URL(
                "shared.html",
                window.location.href
            );

            shareUrl.searchParams.set("token", data.shareToken);

            const link = shareUrl.href;

            try {
                await navigator.clipboard.writeText(link);
                alert("Your share link has been copied!");
            } catch {
                prompt("Copy your photobooth share link:", link);
            }

            shareVerification.hidden = true;
            shareVerificationStatus.textContent = "";

            window.turnstile.reset(turnstileWidgetId);

        } catch (error) {
            console.error("Share link creation failed:", error);

            shareVerificationStatus.textContent =
                error.message || "Unable to create your share link.";

            if (turnstileWidgetId !== null) {
                window.turnstile.reset(turnstileWidgetId);
            }

        } finally {
            shareInProgress = false;
        }
    }

    /* WALL SHARE OPTIONS */

    function showWallShareOptions() {
        if (!strips.some(strip => strip.image)) {
            alert("There are no saved photostrips to share yet.");
            return;
        }

        wallShareModal?.classList.add("open");

        wallShareModal?.setAttribute("aria-hidden", "false");

        document.body.style.overflow = "hidden";
    }

    function hideWallShareOptions() {
        wallShareModal?.classList.remove("open");

        wallShareModal?.setAttribute("aria-hidden", "true");

        if (
            !modal.classList.contains("open") &&
            !wallPreviewOverlay
        ) {
            document.body.style.overflow = "";
        }
    }

    shareWallButton?.addEventListener(
        "click",
        showWallShareOptions
    );

    closeWallShare?.addEventListener(
        "click",
        hideWallShareOptions
    );

    wallShareBackdrop?.addEventListener(
        "click",
        hideWallShareOptions
    );

    shareSelectedOption?.addEventListener("click", () => {
        hideWallShareOptions();
        startSelectionMode();
    });

    shareEntireOption?.addEventListener("click", () => {
        hideWallShareOptions();

        const allStrips = strips.filter(strip => strip.image);

        if (!allStrips.length) return;

        wallShareType = "entire";

        openWallSharePreview(allStrips);
    });

    /* SELECT ALL */

    selectAllStrips?.addEventListener("click", () => {
        const allIds = strips
            .filter(strip => strip.image)
            .map(strip => String(strip.id));

        const allSelected =
            allIds.length > 0 &&
            allIds.every(id => selectedStripIds.has(id));

        if (allSelected) {
            selectedStripIds.clear();
        } else {
            selectedStripIds = new Set(allIds);
        }

        renderWall();
    });

    cancelWallSelection?.addEventListener(
        "click",
        stopSelectionMode
    );

    continueWallSelection?.addEventListener("click", () => {
        const selected = strips.filter(
            strip =>
                selectedStripIds.has(String(strip.id)) &&
                strip.image
        );

        if (!selected.length) return;

        wallShareType = "selected";

        openWallSharePreview(selected);
    });

    /* WALL SHARE PREVIEW STYLES */

    function ensureWallShareStyles() {
        if (document.getElementById("wallShareRuntimeStyles")) {
            return;
        }

        const style = document.createElement("style");

        style.id = "wallShareRuntimeStyles";

        style.textContent = `
            .wall-strip-wrap {
                position: relative;
                min-width: 0;
            }

            /* SELECTED STRIP BORDER — NO CHECKBOX */

            .wall-strip-wrap.is-selected .wall-strip {
                outline: 3px solid #BD7D8C;
                outline-offset: 5px;
                border-radius: 2px;
            }

            .wall-share-preview-overlay {
                position: fixed;
                inset: 0;
                z-index: 10050;
                display: grid;
                place-items: center;
                padding: 22px;
                background: rgba(35, 29, 31, .52);
                backdrop-filter: blur(7px);
                overflow-y: auto;
            }

            .wall-share-preview-content {
                position: relative;
                width: min(680px, 100%);
                max-height: min(88vh, 900px);
                overflow: auto;
                padding: 28px;
                border: 1px solid rgba(160, 125, 130, .2);
                border-radius: 24px;
                background: #fffaf8;
                color: #393133;
                box-shadow: 0 24px 80px rgba(35, 25, 28, .2);
            }

            .wall-share-preview-header {
                position: relative;
                padding-right: 42px;
                margin-bottom: 20px;
            }

            .wall-share-preview-header h2 {
                margin: 0 0 7px;
                font: 600 25px/1.2 'Playfair Display', Georgia, serif;
            }

            .wall-share-preview-header p {
                margin: 0;
                color: #897a7b;
                font: 14px/1.5 'DM Sans', Arial, sans-serif;
            }

            .wall-share-preview-close {
                position: absolute;
                top: -5px;
                right: 0;
                width: 36px;
                height: 36px;
                border: 0;
                border-radius: 50%;
                background: #f3e8e7;
                color: #57494b;
                font-size: 25px;
                cursor: pointer;
            }

            .wall-share-preview-list {
                display: grid;
                grid-template-columns: repeat(
                    auto-fill,
                    minmax(125px, 1fr)
                );
                gap: 13px;
                max-height: 320px;
                overflow-y: auto;
                padding: 4px 3px 12px;
            }

            .wall-share-preview-card {
                min-width: 0;
                padding: 9px;
                border: 1px solid #eee2df;
                border-radius: 15px;
                background: #fff;
            }

            .wall-share-preview-card img {
                display: block;
                width: 100%;
                height: 155px;
                object-fit: contain;
                border-radius: 9px;
                background: #f8f1ef;
            }

            .wall-share-preview-details {
                display: grid;
                gap: 4px;
                padding: 9px 2px 1px;
                font: 12px/1.4 'DM Sans', Arial, sans-serif;
            }

            .wall-share-preview-details strong {
                overflow: hidden;
                color: #59494d;
                text-overflow: ellipsis;
                white-space: nowrap;
                font-weight: 600;
            }

            .wall-share-preview-details span {
                color: #9b8b8b;
            }

            .wall-share-preview-verification {
                margin-top: 18px;
                padding: 18px;
                border: 1px solid #ead8d8;
                border-radius: 17px;
                background: #fbf1f0;
            }

            .wall-share-preview-verification h3 {
                margin: 0 0 6px;
                color: #554448;
                font: 600 16px 'DM Sans', Arial, sans-serif;
            }

            .wall-share-preview-verification > p {
                margin: 0 0 13px;
                color: #887779;
                font: 13px/1.5 'DM Sans', Arial, sans-serif;
            }

            .wall-share-turnstile {
                min-height: 66px;
                overflow: hidden;
            }

            .wall-share-preview-status {
                margin: 10px 0 0 !important;
                color: #795c64 !important;
                overflow-wrap: anywhere;
            }

            .wall-share-preview-actions {
                display: flex;
                justify-content: flex-end;
                gap: 10px;
                margin-top: 20px;
            }

            .wall-share-preview-actions button {
                min-height: 42px;
                padding: 0 17px;
                border-radius: 999px;
                font: 600 13px 'DM Sans', Arial, sans-serif;
                cursor: pointer;
            }

            .wall-share-preview-cancel {
                border: 1px solid #e7d9d7;
                background: #fff;
                color: #76676a;
            }

            .wall-share-preview-continue {
                border: 1px solid #bd7d8c;
                background: #bd7d8c;
                color: #fff;
            }

            .wall-share-preview-continue:disabled {
                opacity: .6;
                cursor: not-allowed;
            }

            @media (max-width: 560px) {
                .wall-share-preview-overlay {
                    padding: 12px;
                }

                .wall-share-preview-content {
                    padding: 20px 16px;
                    border-radius: 19px;
                    max-height: 92vh;
                }

                .wall-share-preview-header h2 {
                    font-size: 22px;
                }

                .wall-share-preview-list {
                    grid-template-columns: repeat(
                        2,
                        minmax(0, 1fr)
                    );
                    gap: 9px;
                    max-height: 280px;
                }

                .wall-share-preview-card img {
                    height: 135px;
                }

                .wall-share-preview-actions {
                    flex-direction: column-reverse;
                }

                .wall-share-preview-actions button {
                    width: 100%;
                }
            }
        `;

        document.head.appendChild(style);
    }

    /* OPEN WALL SHARE PREVIEW */

    function openWallSharePreview(selectedStrips) {
        ensureWallShareStyles();

        closeWallPreview();

        const previewStrips = selectedStrips.slice();

        wallPreviewOverlay = document.createElement("div");

        wallPreviewOverlay.className =
            "wall-share-preview-overlay";

        wallPreviewOverlay.setAttribute("role", "dialog");

        wallPreviewOverlay.setAttribute("aria-modal", "true");

        wallPreviewOverlay.setAttribute(
            "aria-labelledby",
            "wallSharePreviewTitle"
        );

        const header = document.createElement("div");

        header.className = "wall-share-preview-header";

        const heading = document.createElement("h2");

        heading.id = "wallSharePreviewTitle";
        heading.textContent = "Your memory collection";

        const description = document.createElement("p");

        description.textContent =
            `You're about to share ${previewStrips.length} ` +
            `${previewStrips.length === 1
                ? "photostrip"
                : "photostrips"}.`;

        const closeButton = document.createElement("button");

        closeButton.type = "button";
        closeButton.className = "wall-share-preview-close";
        closeButton.textContent = "×";

        closeButton.setAttribute(
            "aria-label",
            "Close preview"
        );

        closeButton.addEventListener(
            "click",
            closeWallPreview
        );

        header.append(heading, description, closeButton);

        const list = document.createElement("div");

        list.className = "wall-share-preview-list";

        previewStrips.forEach(strip => {
            const card = document.createElement("div");

            card.className = "wall-share-preview-card";

            const image = document.createElement("img");

            image.src = strip.thumbnail || strip.image;
            image.alt = "Photostrip preview";
            image.loading = "lazy";

            const details = document.createElement("div");

            details.className = "wall-share-preview-details";

            const captionText =
                typeof strip.caption === "string"
                    ? strip.caption.trim()
                    : "";

            if (captionText) {
                const caption = document.createElement("strong");
                caption.textContent = captionText;
                details.appendChild(caption);
            }

            const date = document.createElement("span");

            date.textContent = formatDate(strip.createdAt);

            details.appendChild(date);

            card.append(image, details);

            list.appendChild(card);
        });

        /* VERIFICATION PANEL */

        const verification = document.createElement("section");

        verification.className =
            "wall-share-preview-verification";

        verification.hidden = true;

        const verificationTitle = document.createElement("h3");

        verificationTitle.textContent =
            "One little security check";

        const verificationText = document.createElement("p");

        verificationText.textContent =
            "Complete the check below before creating your share link.";

        const challenge = document.createElement("div");

        challenge.className = "wall-share-turnstile";
        challenge.id = "wallShareTurnstile";

        const status = document.createElement("p");

        status.className = "wall-share-preview-status";

        status.setAttribute("aria-live", "polite");

        verification.append(
            verificationTitle,
            verificationText,
            challenge,
            status
        );

        /* ACTIONS */

        const actions = document.createElement("div");

        actions.className = "wall-share-preview-actions";

        const cancelButton = document.createElement("button");

        cancelButton.type = "button";
        cancelButton.className = "wall-share-preview-cancel";
        cancelButton.textContent = "Cancel";

        cancelButton.addEventListener(
            "click",
            closeWallPreview
        );

        const continueButton = document.createElement("button");

        continueButton.type = "button";

        continueButton.className =
            "wall-share-preview-continue";

        continueButton.textContent =
            "Continue to security check";

        continueButton.addEventListener("click", () => {
            showWallShareVerification(
                previewStrips,
                verification,
                status,
                continueButton
            );
        });

        actions.append(cancelButton, continueButton);

        const content = document.createElement("div");

        content.className = "wall-share-preview-content";

        content.append(
            header,
            list,
            verification,
            actions
        );

        wallPreviewOverlay.appendChild(content);

        wallPreviewOverlay.addEventListener("click", event => {
            if (event.target === wallPreviewOverlay) {
                closeWallPreview();
            }
        });

        document.body.appendChild(wallPreviewOverlay);

        document.body.style.overflow = "hidden";

        closeButton.focus();

        wallPreviewOverlay._continueButton = continueButton;
        wallPreviewOverlay._verification = verification;

        if (selectionMode && wallSelectionToolbar) {
            wallSelectionToolbar.hidden = true;
        }
    }

    /* CLOSE WALL PREVIEW */

    function closeWallPreview() {
        if (!wallPreviewOverlay) return;

        if (
            wallTurnstileWidgetId !== null &&
            window.turnstile &&
            typeof window.turnstile.remove === "function"
        ) {
            try {
                window.turnstile.remove(wallTurnstileWidgetId);
            } catch (error) {
                console.warn(
                    "Could not remove wall verification widget:",
                    error
                );
            }
        }

        wallTurnstileWidgetId = null;

        wallPreviewOverlay.remove();

        wallPreviewOverlay = null;

        if (selectionMode) {
            stopSelectionMode();
        } else if (!modal.classList.contains("open")) {
            document.body.style.overflow = "";
        }
    }

    /* SHOW WALL SHARE VERIFICATION */

    function showWallShareVerification(
        selectedStrips,
        verification,
        status,
        continueButton
    ) {
        if (!window.turnstile) {
            status.textContent =
                "Security verification is unavailable. Please refresh the page.";

            verification.hidden = false;

            return;
        }

        verification.hidden = false;

        continueButton.disabled = true;

        continueButton.textContent =
            "Complete the security check below";

        if (wallTurnstileWidgetId !== null) {
            window.turnstile.reset(wallTurnstileWidgetId);
            return;
        }

        wallTurnstileWidgetId = window.turnstile.render(
            "#wallShareTurnstile",
            {
                sitekey: TURNSTILE_SITE_KEY,
                action: "share-wall",

                callback: token => {
                    createWallShare(
                        selectedStrips,
                        token,
                        status
                    );
                },

                "expired-callback": () => {
                    status.textContent =
                        "Verification expired. Please try again.";

                    continueButton.disabled = false;

                    continueButton.textContent =
                        "Try security check again";
                },

                "error-callback": () => {
                    status.textContent =
                        "Verification failed. Please try again.";

                    continueButton.disabled = false;

                    continueButton.textContent =
                        "Try security check again";
                }
            }
        );
    }

    /* CREATE WALL SHARE */

    async function createWallShare(
        selectedStrips,
        turnstileToken,
        status
    ) {
        if (wallShareInProgress) return;

        wallShareInProgress = true;

        status.textContent =
            "Preparing your memory collection...";

        try {
            if (!window.photoboothSupabase) {
                throw new Error(
                    "Sharing service is unavailable. Please refresh the page."
                );
            }

            const payloadStrips = selectedStrips.map(strip => {
                if (
                    typeof strip.image !== "string" ||
                    !strip.image.startsWith("data:image/")
                ) {
                    throw new Error(
                        "One of the photostrips cannot be shared. Please try saving it again."
                    );
                }

                return {
                    imageDataUrl: strip.image,

                    caption:
                        typeof strip.caption === "string"
                            ? strip.caption.trim()
                            : null,

                    createdAt: strip.createdAt || null,

                    backDetails: strip.backDetails || null
                };
            });

            status.textContent =
                "Creating your share link...";

            const { data, error } =
                await window.photoboothSupabase.functions.invoke(
                    "create-wall-share",
                    {
                        body: {
                            shareType: wallShareType,
                            strips: payloadStrips,
                            turnstileToken
                        }
                    }
                );

            if (error) throw error;

            if (
                !data ||
                !data.success ||
                !data.shareToken
            ) {
                throw new Error(
                    data?.error ||
                    "Could not create your Wall share link."
                );
            }

            const shareUrl = new URL(
                "shared-wall.html",
                window.location.href
            );

            shareUrl.searchParams.set(
                "token",
                data.shareToken
            );

            const link = shareUrl.href;

            status.textContent =
                "Your share link is ready.";

            try {
                await navigator.clipboard.writeText(link);

                status.textContent =
                    "Link copied! Your memory collection is ready to share.";

            } catch {
                window.prompt(
                    "Copy your photobooth Wall link:",
                    link
                );
            }

            const continueButton =
                wallPreviewOverlay?._continueButton;

            if (continueButton) {
                continueButton.textContent = "Link created";
                continueButton.disabled = true;
            }

            if (
                wallTurnstileWidgetId !== null &&
                window.turnstile
            ) {
                window.turnstile.reset(
                    wallTurnstileWidgetId
                );
            }

            if (selectionMode) {
                stopSelectionMode();
            }

        } catch (error) {
            console.error(
                "Wall share creation failed:",
                error
            );

            status.textContent =
                error.message ||
                "Unable to create your Wall share link.";

            if (
                wallTurnstileWidgetId !== null &&
                window.turnstile
            ) {
                window.turnstile.reset(
                    wallTurnstileWidgetId
                );
            }

            const continueButton =
                wallPreviewOverlay?._continueButton;

            if (continueButton) {
                continueButton.disabled = false;
                continueButton.textContent = "Try again";
            }

        } finally {
            wallShareInProgress = false;
        }
    }

    /* DELETE CONFIRMATION */

    function showDeleteConfirmation() {
        deleteModal.classList.add("open");

        deleteModal.setAttribute(
            "aria-hidden",
            "false"
        );
    }

    function hideDeleteConfirmation() {
        deleteModal.classList.remove("open");

        deleteModal.setAttribute(
            "aria-hidden",
            "true"
        );
    }

    deleteButton.addEventListener(
        "click",
        showDeleteConfirmation
    );

    cancelDelete.addEventListener(
        "click",
        hideDeleteConfirmation
    );

    deleteBackdrop.addEventListener(
        "click",
        hideDeleteConfirmation
    );

    /* DELETE FROM DATABASE */

    confirmDelete.addEventListener("click", () => {
        if (!currentStrip || !db) return;

        const deletedId = currentStrip.id;

        const transaction = db.transaction(
            STORE_NAME,
            "readwrite"
        );

        transaction.objectStore(STORE_NAME).delete(deletedId);

        transaction.oncomplete = () => {
            strips = strips.filter(
                strip => strip.id !== deletedId
            );

            selectedStripIds.delete(String(deletedId));

            hideDeleteConfirmation();

            hideViewer();

            renderWall();
        };

        transaction.onerror = () => {
            alert(
                "Unable to delete this memory. Please try again."
            );
        };
    });

    /* INITIALISE */

    async function initialise() {
        try {
            await openDatabase();

            strips = await loadStrips();

            strips.sort((a, b) => {
                return new Date(b.createdAt) -
                    new Date(a.createdAt);
            });

            renderWall();

        } catch (error) {
            console.error(
                "Photobooth Wall error:",
                error
            );

            wall.innerHTML = `
                <p style="text-align:center;color:#A06464;">
                    Unable to load your memories. Please refresh the page.
                </p>
            `;
        }
    }

    initialise();

})();
