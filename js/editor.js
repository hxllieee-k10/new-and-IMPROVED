/* =====================================
   PHOTOBOOTH — EDITOR CONTROLLER
   INDEXEDDB SESSION VERSION
===================================== */

(function () {
    "use strict";

    /* =====================================
       SESSION DATABASE
    ===================================== */

    const SESSION_DB_NAME = "photobooth-session-db";
    const SESSION_STORE_NAME = "sessions";

    function openSessionDatabase() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(SESSION_DB_NAME, 1);

            request.onsuccess = () => {
                resolve(request.result);
            };

            request.onerror = () => {
                reject(
                    request.error ||
                    new Error("Could not open the session database.")
                );
            };
        });
    }

    async function getSessionRecord(sessionId) {
        const database = await openSessionDatabase();

        return new Promise((resolve, reject) => {
            let transaction;

            try {
                transaction = database.transaction(
                    SESSION_STORE_NAME,
                    "readonly"
                );

                const request = transaction
                    .objectStore(SESSION_STORE_NAME)
                    .get(sessionId);

                request.onsuccess = () => {
                    resolve(request.result || null);
                };

                request.onerror = () => {
                    reject(
                        request.error ||
                        new Error("Could not retrieve your photos.")
                    );
                };

                transaction.oncomplete = () => {
                    database.close();
                };

                transaction.onerror = () => {
                    database.close();
                };

                transaction.onabort = () => {
                    database.close();
                };

            } catch (error) {
                database.close();
                reject(error);
            }
        });
    }

    /* =====================================
       MISSING SESSION MESSAGE
    ===================================== */

    function showMissingSession(message) {
        const workspace = document.querySelector(".editor-workspace");

        if (workspace) {
            workspace.innerHTML = `
                <div class="control-card">
                    <h2>No selected photos found</h2>
                    <p>${message}</p>
                    <a href="select.html">
                        Return to photo selection
                    </a>
                </div>
            `;
        }
    }

    /* =====================================
       LOAD SESSION
    ===================================== */

    async function initializeEditor() {
        let sessionRecord;

        try {
            const sessionId = sessionStorage.getItem(
                "photobooth-session-id"
            );

            if (!sessionId) {
                showMissingSession(
                    "Your photobooth session could not be found. Please return to the photo selection page."
                );
                return;
            }

            sessionRecord = await getSessionRecord(sessionId);

        } catch (error) {
            console.error("Session loading error:", error);

            showMissingSession(
                "There was a problem loading your photos. Please return to the photo selection page."
            );

            return;
        }

        if (!sessionRecord || !sessionRecord.setup) {
            showMissingSession(
                "Your photobooth session is missing or has expired."
            );
            return;
        }

        const setup = sessionRecord.setup;
        const originalPhotos = sessionRecord.photos || [];

        /*
         * SELECTED PHOTOS
         *
         * selectedPhotos contains photo IDs.
         * Match those IDs with the original photo objects.
         */

        const selectedPhotoIds = sessionRecord.selectedPhotos || [];

        let photos = [];

        if (selectedPhotoIds.length) {

            // Supports photo IDs stored as strings.
            if (typeof selectedPhotoIds[0] === "string" ||
                typeof selectedPhotoIds[0] === "number") {

                photos = selectedPhotoIds.map((photoId) => {
                    return originalPhotos.find(
                        (photo) =>
                            String(photo.id) === String(photoId)
                    );
                }).filter(Boolean);

            } else {
                // Also supports selected photo objects.
                photos = selectedPhotoIds;
            }
        }

        if (!photos.length) {
            showMissingSession(
                "Please return to the photo selection page and choose your photos first."
            );
            return;
        }

        /* =====================================
           ELEMENTS
        ===================================== */

        const elements = {
            preview: document.getElementById("stripPreview"),
            photoContainer: document.getElementById("stripPhotos"),
            captionPreview: document.getElementById("captionPreview"),
            captionText: document.getElementById("captionText"),

            backgroundColour:
                document.getElementById("backgroundColour"),

            backgroundColourText:
                document.getElementById("backgroundColourText"),
            
            restoreColoursButton:
                document.getElementById("restoreColoursButton"),

            captionColour:
                document.getElementById("captionColour"),

            captionColourText:
                document.getElementById("captionColourText"),

            layoutName:
                document.getElementById("previewLayoutName"),

            downloadButton:
                document.getElementById("downloadButton"),

            saveButton:
                document.getElementById("saveButton"),

            message:
                document.getElementById("editorMessage")
        };

        if (
            !elements.preview ||
            !elements.photoContainer ||
            !elements.captionPreview ||
            !elements.captionText ||
            !elements.downloadButton ||
            !elements.saveButton ||
            !elements.message
        ) {
            console.error("Some editor HTML elements are missing.");
            return;
        }

        /* =====================================
           STATE
        ===================================== */

        const state = {
            filter: "original",
            background: null,
            caption: "",
            captionColour: "#8f665c",
            border: "none"
        };

        const FILTERS = {
            original: "none",
            bw: "grayscale(1)",
            vintage: "sepia(0.45) saturate(0.85) contrast(1.05)",
            warm: "sepia(0.2) saturate(1.3)",
            cool: "hue-rotate(12deg) saturate(0.9)",
            soft: "brightness(1.1) contrast(0.85) saturate(0.85)",
            fade: "brightness(1.1) contrast(0.75) saturate(0.75)",
            dramatic: "contrast(1.3) saturate(1.2)"
        };

        const THEMES = {
            vintage: ["#f4e9dc", "#49372c", "#b47b68"],
            bw: ["#f0f0ee", "#292929", "#777777"],
            pink: ["#f9e7ec", "#633e4b", "#c77d96"],
            retro: ["#f2dfc3", "#60452d", "#b66e42"],
            korean: ["#f6f3ed", "#45413d", "#a69a88"],
            scrapbook: ["#f6e9d9", "#674c3e", "#c58d75"],
            cherry: ["#f7e5e3", "#592c32", "#b84f59"],
            blue: ["#e6f0f5", "#344b5b", "#779fb6"],
            midnight: ["#292a32", "#f4eee8", "#c6a1a4"],
            polaroid: ["#fffdf8", "#38342f", "#a88d77"],
            lavender: ["#eee9f6", "#4c405e", "#9b87bc"],
            sage: ["#e8eee4", "#3e5140", "#81977d"]
        };

        const themeId = setup.templateId || "vintage";
        const theme = THEMES[themeId] || THEMES.vintage;

        /*ORIGINAL TEPLATE COLOURS*/
        const originalColours = Object.freeze({
            background: theme[0],
            captionColour: theme[2]
        });
        state.background = originalColours.background;
        state.captionColour = originalColours.captionColour;
        let isSaving = false;
        let isDownloading = false;

        /* =====================================
           VALIDATE PHOTO COUNT
        ===================================== */

        const hasCorrectPhotoCount =
            photos.length === setup.frameCount;

        if (!hasCorrectPhotoCount) {
            showMessage(
                "Some selected photos are missing. Please check your selection."
            );

            elements.downloadButton.disabled = true;
            elements.saveButton.disabled = true;
        }

        /* =====================================
           INITIAL SETTINGS
        ===================================== */

        if (elements.layoutName) {
            elements.layoutName.textContent =
                setup.layoutName || "Your photostrip";
        }

        if (elements.backgroundColour) {
            elements.backgroundColour.value = state.background;
        }

        if (elements.backgroundColourText) {
            elements.backgroundColourText.textContent =
                state.background.toUpperCase();
        }

        if (elements.captionColour) {
            elements.captionColour.value = state.captionColour;
        }

        if (elements.captionColourText) {
            elements.captionColourText.textContent =
                state.captionColour.toUpperCase();
        }

        elements.captionText.value = state.caption;
        elements.captionPreview.textContent = state.caption;

        /* =====================================
           LAYOUT HELPERS
        ===================================== */

        function getGridColumns() {
            return setup.layoutColumns || 2;
        }

        function getGridRows() {
            return setup.layoutRows || 2;
        }

        /* =====================================
           PREVIEW
        ===================================== */

        function renderPreview() {
            elements.preview.className =
                `strip-preview theme-${themeId}`;

            elements.preview.style.setProperty(
                "--strip-background",
                state.background
            );

            elements.preview.style.setProperty(
                "--caption-colour",
                state.captionColour
            );

            elements.photoContainer.innerHTML = "";

            const layoutType = setup.layoutType || "strip";

            elements.photoContainer.className = "strip-photos";

            if (layoutType === "grid") {
                elements.photoContainer.classList.add("layout-grid");

                elements.photoContainer.style.display = "grid";

                elements.photoContainer.style.gridTemplateColumns =
                    `repeat(${getGridColumns()}, minmax(0, 1fr))`;

                elements.photoContainer.style.gridTemplateRows =
                    `repeat(${getGridRows()}, auto)`;

                if (setup.layoutId === "grid-4") {
                    elements.photoContainer.style.aspectRatio = "1 / 1";
                } else {
                    elements.photoContainer.style.aspectRatio = "auto";
                }

            } else if (layoutType === "collage") {
                elements.photoContainer.classList.add("layout-collage");

                elements.photoContainer.style.display = "grid";
                elements.photoContainer.style.gridTemplateColumns =
                    "1.3fr 1fr";

                elements.photoContainer.style.gridTemplateRows =
                    "1fr 1fr";

                elements.photoContainer.style.aspectRatio = "";

            } else {
                elements.photoContainer.classList.add("layout-strip");

                elements.photoContainer.style.display = "flex";
                elements.photoContainer.style.flexDirection = "column";
                elements.photoContainer.style.gridTemplateColumns = "";
                elements.photoContainer.style.gridTemplateRows = "";
                elements.photoContainer.style.aspectRatio = "";
            }

            photos.forEach((photo) => {
                const frame = document.createElement("div");

                frame.className = "strip-photo";

                if (state.border === "white") {
                    frame.classList.add("border-white");
                }

                const img = document.createElement("img");

                img.src = photo.image;
                img.alt =
                    `Selected photo ${photo.frameNumber || ""}`;

                img.style.filter =
                    FILTERS[state.filter] || "none";

                frame.appendChild(img);
                elements.photoContainer.appendChild(frame);
            });

            elements.captionPreview.textContent =
                state.caption.trim() || " ";
        }

        /* =====================================
           FILTER CONTROLS
        ===================================== */

        document.querySelectorAll(".filter-option").forEach((button) => {
            button.addEventListener("click", () => {
                const selectedFilter = button.dataset.filter;

                if (!FILTERS[selectedFilter]) return;

                state.filter = selectedFilter;

                document.querySelectorAll(".filter-option").forEach((item) => {
                    item.classList.toggle("active", item === button);
                });

                renderPreview();
            });
        });

        /* =====================================
           BACKGROUND COLOUR
        ===================================== */

        if (elements.backgroundColour) {
            elements.backgroundColour.addEventListener("input", (event) => {
                state.background = event.target.value;

                elements.backgroundColourText.textContent =
                    state.background.toUpperCase();

                renderPreview();
            });
        }

        document.querySelectorAll("[data-colour]").forEach((button) => {
            button.addEventListener("click", () => {
                state.background = button.dataset.colour;

                elements.backgroundColour.value = state.background;

                elements.backgroundColourText.textContent =
                    state.background.toUpperCase();

                renderPreview();
            });
        });

        /* =====================================
           CAPTION
        ===================================== */

        elements.captionText.addEventListener("input", (event) => {
            state.caption = event.target.value;
            renderPreview();
        });

        if (elements.captionColour) {
            elements.captionColour.addEventListener("input", (event) => {
                state.captionColour = event.target.value;

                elements.captionColourText.textContent =
                    state.captionColour.toUpperCase();

                renderPreview();
            });
        }

        /* =====================================
   RESTORE ORIGINAL COLOURS
===================================== */

if (elements.restoreColoursButton) {
    elements.restoreColoursButton.addEventListener("click", () => {

        // Restore original template colours.
        state.background = originalColours.background;
        state.captionColour = originalColours.captionColour;

        // Update background colour picker.
        if (elements.backgroundColour) {
            elements.backgroundColour.value =
                originalColours.background;
        }

        if (elements.backgroundColourText) {
            elements.backgroundColourText.textContent =
                originalColours.background.toUpperCase();
        }

        // Update caption colour picker.
        if (elements.captionColour) {
            elements.captionColour.value =
                originalColours.captionColour;
        }

        if (elements.captionColourText) {
            elements.captionColourText.textContent =
                originalColours.captionColour.toUpperCase();
        }

        // Refresh preview.
        renderPreview();

        showMessage("Original template colours restored!");
    });
}
        /* =====================================
           BORDER
        ===================================== */

        document.querySelectorAll(".border-option").forEach((button) => {
            button.addEventListener("click", () => {
                state.border = button.dataset.border;

                document.querySelectorAll(".border-option").forEach((item) => {
                    item.classList.toggle("active", item === button);
                });

                renderPreview();
            });
        });

        /* =====================================
           CANVAS HELPERS
        ===================================== */

        function loadImage(source) {
            return new Promise((resolve, reject) => {
                const image = new Image();

                image.onload = () => resolve(image);

                image.onerror = () => reject(
                    new Error("A selected photo could not be loaded.")
                );

                image.src = source;
            });
        }

        function drawCroppedImage(
            ctx,
            image,
            x,
            y,
            width,
            height
        ) {
            const imageRatio = image.width / image.height;
            const frameRatio = width / height;

            let sourceX = 0;
            let sourceY = 0;
            let sourceWidth = image.width;
            let sourceHeight = image.height;

            if (imageRatio > frameRatio) {
                sourceWidth = image.height * frameRatio;
                sourceX = (image.width - sourceWidth) / 2;
            } else {
                sourceHeight = image.width / frameRatio;
                sourceY = (image.height - sourceHeight) / 2;
            }

            ctx.drawImage(
                image,
                sourceX,
                sourceY,
                sourceWidth,
                sourceHeight,
                x,
                y,
                width,
                height
            );
        }

/* =====================================
   RELIABLE BLACK & WHITE PROCESSING
   Pixel-based grayscale conversion
===================================== */

function drawBlackAndWhiteImage(
    ctx,
    image,
    x,
    y,
    width,
    height
) {
    const offscreen = document.createElement("canvas");

    offscreen.width = Math.max(1, Math.ceil(width));
    offscreen.height = Math.max(1, Math.ceil(height));

    const offscreenCtx = offscreen.getContext("2d", {
        willReadFrequently: true
    });

    if (!offscreenCtx) {
        throw new Error("Could not process the photo filter.");
    }

    // Draw the cropped photo first.
    drawCroppedImage(
        offscreenCtx,
        image,
        0,
        0,
        offscreen.width,
        offscreen.height
    );

    // Read the actual image pixels.
    const imageData = offscreenCtx.getImageData(
        0,
        0,
        offscreen.width,
        offscreen.height
    );

    const pixels = imageData.data;

    // Convert every pixel to grayscale.
    for (let i = 0; i < pixels.length; i += 4) {
        const red = pixels[i];
        const green = pixels[i + 1];
        const blue = pixels[i + 2];

        const grayscale =
            0.299 * red +
            0.587 * green +
            0.114 * blue;

        pixels[i] = grayscale;
        pixels[i + 1] = grayscale;
        pixels[i + 2] = grayscale;
    }

    // Write the grayscale pixels back.
    offscreenCtx.putImageData(imageData, 0, 0);

    // Draw the finished grayscale image onto the main canvas.
    ctx.drawImage(
        offscreen,
        x,
        y,
        width,
        height
    );
}

        /* =====================================
           PHOTO POSITIONS
        ===================================== */

        function getPhotoPositions(photoWidth, gap) {
            const type = setup.layoutType || "strip";
            const positions = [];

            /* GRIDS */

            if (type === "grid") {
                const columns = getGridColumns();

                const cellWidth =
                    (photoWidth - gap * (columns - 1)) / columns;

                const cellHeight = setup.layoutId === "grid-4"
                    ? cellWidth
                    : cellWidth * 0.75;

                photos.forEach((photo, index) => {
                    const column = index % columns;
                    const row = Math.floor(index / columns);

                    positions.push({
                        x: column * (cellWidth + gap),
                        y: row * (cellHeight + gap),
                        width: cellWidth,
                        height: cellHeight
                    });
                });

                return positions;
            }

            /* COLLAGE */

            if (type === "collage" && photos.length >= 3) {
                const leftWidth = photoWidth * 0.54;
                const rightWidth = photoWidth - leftWidth - gap;
                const rightHeight = (leftWidth * 1.5 - gap) / 2;

                positions.push({
                    x: 0,
                    y: 0,
                    width: leftWidth,
                    height: rightHeight * 2 + gap
                });

                positions.push({
                    x: leftWidth + gap,
                    y: 0,
                    width: rightWidth,
                    height: rightHeight
                });

                positions.push({
                    x: leftWidth + gap,
                    y: rightHeight + gap,
                    width: rightWidth,
                    height: rightHeight
                });

                return positions;
            }

            /* CLASSIC VERTICAL STRIPS */

            const photoHeight = photoWidth * 0.75;

            photos.forEach((photo, index) => {
                positions.push({
                    x: 0,
                    y: index * (photoHeight + gap),
                    width: photoWidth,
                    height: photoHeight
                });
            });

            return positions;
        }

        /* =====================================
           WRAPPED CAPTION TEXT
        ===================================== */

        function drawWrappedText(
            ctx,
            text,
            x,
            y,
            maxWidth,
            lineHeight
        ) {
            if (!text) return;

            const words = text.split(/\s+/);
            const lines = [];
            let line = "";

            words.forEach((word) => {
                const testLine = line
                    ? `${line} ${word}`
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

            if (line) lines.push(line);

            const totalHeight =
                (lines.length - 1) * lineHeight;

            const startY = y - totalHeight / 2;

            lines.forEach((item, index) => {
                ctx.fillText(
                    item,
                    x,
                    startY + index * lineHeight
                );
            });
        }

        /* =====================================
           CREATE FINISHED STRIP
        ===================================== */

        async function createStripCanvas() {
            if (document.fonts?.ready) {
                await document.fonts.ready;
            }

            const width = 900;
            const padding = 48;
            const photoWidth = width - padding * 2;
            const gap = 18;
            const headerHeight = 112;

            const positions = getPhotoPositions(photoWidth, gap);

            const photosHeight = Math.max(
                ...positions.map((position) =>
                    position.y + position.height
                )
            );

            const photosTop = padding + headerHeight;

            /*
             * CAPTION MEASUREMENTS
             */

            const previewRect =
                elements.preview.getBoundingClientRect();

            const captionRect =
                elements.captionPreview.parentElement.getBoundingClientRect();

            const captionStyle =
                getComputedStyle(elements.captionPreview);

            const captionContainerStyle =
                getComputedStyle(elements.captionPreview.parentElement);

            const scale = width / previewRect.width;

            const captionHeight = captionRect.height * scale;

            const captionPaddingLeft =
                parseFloat(captionContainerStyle.paddingLeft) || 0;

            const captionPaddingRight =
                parseFloat(captionContainerStyle.paddingRight) || 0;

            const captionMaxWidth = (
                captionRect.width -
                captionPaddingLeft -
                captionPaddingRight
            ) * scale;

            const fontSize =
                (parseFloat(captionStyle.fontSize) || 13) * scale;

            let lineHeight = parseFloat(captionStyle.lineHeight);

            if (!Number.isFinite(lineHeight)) {
                lineHeight =
                    (parseFloat(captionStyle.fontSize) || 13) * 1.4;
            } else {
                lineHeight *= scale;
            }

            lineHeight = Math.max(
                lineHeight,
                fontSize * 1.1
            );

            const totalHeight =
                photosTop +
                photosHeight +
                captionHeight +
                padding;

            const canvas = document.createElement("canvas");

            canvas.width = width;
            canvas.height = Math.ceil(totalHeight);

            const ctx = canvas.getContext("2d");

            if (!ctx) {
                throw new Error(
                    "Could not create the photostrip canvas."
                );
            }

            /* BACKGROUND */

            ctx.fillStyle = state.background;

            ctx.fillRect(
                0,
                0,
                width,
                canvas.height
            );

            /* BRAND */

            const ink = themeId === "midnight"
                ? "#f4eee8"
                : theme[1];

            const brandPrimary = ink;
            const brandSecondary = theme[2];

            ctx.textAlign = "left";
            ctx.textBaseline = "alphabetic";

            ctx.font =
                "bold 54px 'Playfair Display', Georgia, serif";

            const firstWord = "photo";
            const secondWord = "booth.";

            const firstWidth =
                ctx.measureText(firstWord).width;

            const secondWidth =
                ctx.measureText(secondWord).width;

            const totalBrandWidth =
                firstWidth + secondWidth;

            const brandStartX =
                (width - totalBrandWidth) / 2;

            const brandY = padding + 55;

            ctx.fillStyle = brandPrimary;

            ctx.fillText(
                firstWord,
                brandStartX,
                brandY
            );

            ctx.fillStyle = brandSecondary;

            ctx.fillText(
                secondWord,
                brandStartX + firstWidth,
                brandY
            );

            ctx.textAlign = "center";
            ctx.fillStyle = ink;

            ctx.font =
                "600 19px 'DM Sans', Arial, sans-serif";

            ctx.letterSpacing = "4px";

            ctx.fillText(
                "PCGHS STEM CLUB",
                width / 2,
                padding + 91
            );

            ctx.letterSpacing = "0px";

            /* LOAD PHOTOS */

            const images = await Promise.all(
                photos.map((photo) => loadImage(photo.image))
            );

/* =====================================
   DRAW PHOTOS
   Mobile-compatible filter rendering
===================================== */

positions.forEach((position, index) => {
    const x = padding + position.x;
    const y = photosTop + position.y;

    ctx.save();

    if (state.filter === "bw") {

        // Apply grayscale directly to the image pixels.
        drawBlackAndWhiteImage(
            ctx,
            images[index],
            x,
            y,
            position.width,
            position.height
        );

    } else {

        // Retain existing filters.
        ctx.filter =
            FILTERS[state.filter] || "none";

        drawCroppedImage(
            ctx,
            images[index],
            x,
            y,
            position.width,
            position.height
        );
    }

    ctx.restore();

    // Preserve the existing white border.
    if (state.border === "white") {
        ctx.save();

        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 12;

        ctx.strokeRect(
            x + 6,
            y + 6,
            position.width - 12,
            position.height - 12
        );

        ctx.restore();
    }
});


            /* CAPTION */

            const captionTop =
                photosTop + photosHeight;

            const captionCentre =
                captionTop + captionHeight / 2;

            ctx.save();

            ctx.fillStyle = state.captionColour;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";

            ctx.font = [
                captionStyle.fontStyle,
                captionStyle.fontWeight,
                `${fontSize}px`,
                captionStyle.fontFamily
            ].join(" ");

            ctx.letterSpacing =
                captionStyle.letterSpacing || "0px";

            drawWrappedText(
                ctx,
                state.caption.trim(),
                width / 2,
                captionCentre,
                captionMaxWidth,
                lineHeight
            );

            ctx.restore();

            return canvas;
        }

        /* =====================================
           CANVAS TO PNG
        ===================================== */

        function canvasToBlob(canvas) {
            return new Promise((resolve, reject) => {
                canvas.toBlob((blob) => {
                    if (blob) {
                        resolve(blob);
                    } else {
                        reject(
                            new Error("Could not create the image file.")
                        );
                    }
                }, "image/png");
            });
        }

        /* =====================================
           DOWNLOAD
        ===================================== */

        elements.downloadButton.addEventListener(
            "click",
            async () => {
                if (isDownloading || isSaving) return;

                try {
                    isDownloading = true;

                    elements.downloadButton.disabled = true;

                    showMessage("Preparing your photostrip...");

                    const canvas = await createStripCanvas();
                    const blob = await canvasToBlob(canvas);

                    const imageURL =
                        URL.createObjectURL(blob);

                    const link =
                        document.createElement("a");

                    link.href = imageURL;

                    link.download =
                        `photobooth-${Date.now()}.png`;

                    document.body.appendChild(link);

                    link.click();
                    link.remove();

                    setTimeout(() => {
                        URL.revokeObjectURL(imageURL);
                    }, 1000);

                    showMessage(
                        "Your photostrip is ready!"
                    );

                } catch (error) {
                    console.error(error);

                    showMessage(
                        "Couldn't create the image. Please try again."
                    );

                } finally {
                    isDownloading = false;

                    elements.downloadButton.disabled =
                        !hasCorrectPhotoCount;
                }
            }
        );

        /* =====================================
           INDEXEDDB — PHOTOBOOTH WALL
           KEEP THIS DATABASE SEPARATE
        ===================================== */

        function openWallDatabase() {
            return new Promise((resolve, reject) => {
                const request = indexedDB.open(
                    "photobooth-wall-db",
                    1
                );

                request.onupgradeneeded = () => {
                    const database = request.result;

                    if (!database.objectStoreNames.contains("strips")) {
                        database.createObjectStore("strips", {
                            keyPath: "id"
                        });
                    }
                };

                request.onsuccess = () => {
                    resolve(request.result);
                };

                request.onerror = () => {
                    reject(
                        request.error ||
                        new Error("Could not open the Wall database.")
                    );
                };
            });
        }

        async function saveStrip(record) {
            const database = await openWallDatabase();

            return new Promise((resolve, reject) => {
                let transaction;

                try {
                    transaction = database.transaction(
                        "strips",
                        "readwrite"
                    );

                    transaction
                        .objectStore("strips")
                        .put(record);

                    transaction.oncomplete = () => {
                        database.close();
                        resolve();
                    };

                    transaction.onerror = () => {
                        database.close();

                        reject(
                            transaction.error ||
                            new Error("The photostrip could not be saved.")
                        );
                    };

                    transaction.onabort = () => {
                        database.close();

                        reject(
                            transaction.error ||
                            new Error("The save operation was cancelled.")
                        );
                    };

                } catch (error) {
                    database.close();
                    reject(error);
                }
            });
        }

        /* =====================================
           SAVE TO WALL AND REDIRECT
        ===================================== */

        elements.saveButton.addEventListener(
            "click",
            async () => {
                if (isSaving || isDownloading) return;

                try {
                    isSaving = true;

                    elements.saveButton.disabled = true;
                    elements.downloadButton.disabled = true;

                    elements.saveButton.textContent = "Saving...";

                    showMessage(
                        "Saving your photostrip to the Wall..."
                    );

                    const canvas = await createStripCanvas();

                    const blob = await canvasToBlob(canvas);

                    const image = await new Promise(
                        (resolve, reject) => {
                            const reader = new FileReader();

                            reader.onload = () => {
                                resolve(reader.result);
                            };

                            reader.onerror = () => {
                                reject(
                                    new Error(
                                        "Could not prepare your photostrip."
                                    )
                                );
                            };

                            reader.readAsDataURL(blob);
                        }
                    );

                    const record = {
                        id: createId(),
                        image,
                        thumbnail: image,
                        setup,
                        settings: { ...state },
                        createdAt: new Date().toISOString()
                    };

                    await saveStrip(record);

                    showMessage(
                        "Saved successfully! Opening your Wall..."
                    );

                    elements.saveButton.textContent = "Saved!";

                    setTimeout(() => {
                        window.location.href = "gallery.html";
                    }, 800);

                } catch (error) {
                    console.error(
                        "Photostrip save error:",
                        error
                    );

                    showMessage(
                        "Couldn't save your strip. Please try again."
                    );

                    elements.saveButton.disabled = false;

                    elements.downloadButton.disabled =
                        !hasCorrectPhotoCount;

                    elements.saveButton.textContent =
                        "Save to Photobooth Wall";

                    isSaving = false;
                }
            }
        );

        /* =====================================
           ID GENERATOR
        ===================================== */

        function createId() {
            if (window.crypto?.randomUUID) {
                return window.crypto.randomUUID();
            }

            return `strip-${Date.now()}-${Math.random()
                .toString(16)
                .slice(2)}`;
        }

        /* =====================================
           STATUS MESSAGE
        ===================================== */

        function showMessage(message) {
            elements.message.textContent = message;
        }

        /* =====================================
           START
        ===================================== */

        renderPreview();
    }

    initializeEditor();

})();
