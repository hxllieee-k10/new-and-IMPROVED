/* =====================================
   PHOTOBOOTH — PHOTO SELECTION
   ALL FRAMES + FULL IMAGE DISPLAY
   INDEXEDDB SESSION STORAGE
===================================== */

(function () {

    "use strict";


    /* =====================================
       ELEMENTS
    ===================================== */

    const elements = {

        layoutName: document.getElementById("selectionLayoutName"),

        progressCount: document.getElementById("selectionProgressCount"),
        progressFill: document.getElementById("selectionProgressFill"),

        allFramesGrid: document.getElementById("allFramesGrid"),

        finishSelection: document.getElementById("finishSelection")

    };


    /* =====================================
       DATABASE SETTINGS
    ===================================== */

    const DB_NAME = "photobooth-session-db";
    const DB_VERSION = 1;
    const STORE_NAME = "sessions";


    /* =====================================
       STATE
    ===================================== */

    let session = null;
    let frames = [];
    let frameCount = 0;

    let selectedPhotos = [];

    let isFinishing = false;


    /* =====================================
       OPEN DATABASE
    ===================================== */

    function openSessionDatabase() {

        return new Promise(function (resolve, reject) {

            const request = indexedDB.open(DB_NAME, DB_VERSION);

            request.onsuccess = function () {
                resolve(request.result);
            };

            request.onerror = function () {
                reject(request.error);
            };

            request.onupgradeneeded = function () {

                const db = request.result;

                if (!db.objectStoreNames.contains(STORE_NAME)) {

                    db.createObjectStore(STORE_NAME, {
                        keyPath: "id"
                    });

                }

            };

        });

    }


    /* =====================================
       GET SESSION FROM DATABASE
    ===================================== */

    async function getSessionFromDatabase(sessionId) {

        const db = await openSessionDatabase();

        return new Promise(function (resolve, reject) {

            const transaction = db.transaction(
                STORE_NAME,
                "readonly"
            );

            const store = transaction.objectStore(STORE_NAME);

            const request = store.get(sessionId);

            request.onsuccess = function () {
                resolve(request.result || null);
            };

            request.onerror = function () {
                reject(request.error);
            };

            transaction.oncomplete = function () {
                db.close();
            };

            transaction.onerror = function () {
                db.close();
                reject(transaction.error);
            };

        });

    }


    /* =====================================
       SAVE SESSION TO DATABASE
    ===================================== */

    async function saveSessionToDatabase(record) {

        const db = await openSessionDatabase();

        return new Promise(function (resolve, reject) {

            const transaction = db.transaction(
                STORE_NAME,
                "readwrite"
            );

            const store = transaction.objectStore(STORE_NAME);

            store.put(record);

            transaction.oncomplete = function () {

                db.close();
                resolve();

            };

            transaction.onerror = function () {

                db.close();
                reject(transaction.error);

            };

            transaction.onabort = function () {

                db.close();
                reject(transaction.error);

            };

        });

    }


    /* =====================================
       PHOTO IDENTIFICATION
    ===================================== */

    function getPhotoKey(photo, frameIndex, shotIndex) {

        if (photo.id !== undefined && photo.id !== null) {
            return String(photo.id);
        }

        return "photo-" + frameIndex + "-" + shotIndex;

    }


    /* =====================================
       BUILD FRAMES
    ===================================== */

    function buildFrames(photos) {

        const groupedFrames = new Map();

        photos.forEach(function (photo, index) {

            let frameNumber = Number(photo.frameNumber);

            if (!Number.isFinite(frameNumber)) {

                frameNumber = Math.floor(index / 2) + 1;

            }

            if (!groupedFrames.has(frameNumber)) {

                groupedFrames.set(frameNumber, []);

            }

            groupedFrames.get(frameNumber).push(photo);

        });


        const sortedFrameNumbers = Array.from(
            groupedFrames.keys()
        ).sort(function (a, b) {
            return a - b;
        });


        return sortedFrameNumbers.map(function (frameNumber) {

            const shots = groupedFrames.get(frameNumber);

            shots.sort(function (a, b) {

                return Number(a.shotNumber || 0) -
                    Number(b.shotNumber || 0);

            });

            return {
                frameNumber: frameNumber,
                shots: shots
            };

        });

    }


    /* =====================================
       FIND PHOTO
    ===================================== */

    function findPhotoByKey(frameIndex, key) {

        if (
            key === null ||
            key === undefined ||
            !frames[frameIndex]
        ) {
            return null;
        }

        const shots = frames[frameIndex].shots || [];

        for (let i = 0; i < shots.length; i++) {

            const photo = shots[i];

            if (
                getPhotoKey(photo, frameIndex, i) === String(key)
            ) {
                return photo;
            }

        }

        return null;

    }


    /* =====================================
       RESTORE PREVIOUS SELECTIONS
    ===================================== */

    function restoreSelections() {

        try {

            const saved = JSON.parse(
                sessionStorage.getItem("photobooth-selections")
            );

            if (
                saved &&
                Array.isArray(saved.selectedPhotos) &&
                saved.selectedPhotos.length === frameCount
            ) {

                selectedPhotos = saved.selectedPhotos.map(
                    function (key, index) {

                        if (key === null || key === undefined) {
                            return null;
                        }

                        return findPhotoByKey(index, key)
                            ? String(key)
                            : null;

                    }
                );

            }

        } catch (error) {

            console.warn("No previous selections found.");

        }

    }


    /* =====================================
       SAVE SELECTIONS
       ONLY SMALL PHOTO IDS ARE STORED
    ===================================== */

    function saveSelections() {

        try {

            sessionStorage.setItem(
                "photobooth-selections",
                JSON.stringify({
                    selectedPhotos: selectedPhotos
                })
            );

        } catch (error) {

            console.warn("Could not save selection progress:", error);

        }

    }


    /* =====================================
       GET SELECTED PHOTO
    ===================================== */

    function getSelectedPhoto(frameIndex) {

        return findPhotoByKey(
            frameIndex,
            selectedPhotos[frameIndex]
        );

    }


    /* =====================================
       SELECT PHOTO
    ===================================== */

    function selectPhoto(frameIndex, photo, shotIndex) {

        if (isFinishing) return;

        selectedPhotos[frameIndex] = getPhotoKey(
            photo,
            frameIndex,
            shotIndex
        );

        saveSelections();

        renderPage();

    }


    /* =====================================
       CREATE PHOTO OPTION
    ===================================== */

    function createPhotoOption(photo, frameIndex, shotIndex) {

        const photoKey = getPhotoKey(
            photo,
            frameIndex,
            shotIndex
        );

        const isSelected =
            String(selectedPhotos[frameIndex]) === photoKey;


        const button = document.createElement("button");

        button.type = "button";
        button.className = "photo-choice";

        if (isSelected) {
            button.classList.add("selected");
        }


        /* IMAGE */

        const image = document.createElement("img");

        image.src = photo.image;

        image.alt =
            "Frame " + (frameIndex + 1) +
            ", option " + (shotIndex + 1);

        image.loading = "lazy";


        /* FOOTER */

        const footer = document.createElement("div");

        footer.className = "photo-choice-footer";


        const details = document.createElement("div");


        const title = document.createElement("strong");

        title.textContent = "Option " + (shotIndex + 1);


        const description = document.createElement("small");

        description.textContent = isSelected
            ? "Your selected photo"
            : "Tap to select";


        details.appendChild(title);
        details.appendChild(description);


        const check = document.createElement("span");

        check.className = "photo-choice-check";

        check.textContent = isSelected ? "✓" : "";


        footer.appendChild(details);
        footer.appendChild(check);


        button.appendChild(image);
        button.appendChild(footer);


        /* CLICK EVENT */

        button.addEventListener("click", function () {

            selectPhoto(frameIndex, photo, shotIndex);

        });


        return button;

    }


    /* =====================================
       RENDER ALL FRAMES
    ===================================== */

    function renderAllFrames() {

        elements.allFramesGrid.innerHTML = "";


        frames.forEach(function (frame, frameIndex) {

            const frameCard = document.createElement("article");

            frameCard.className = "selection-frame-card";


            /* HEADING */

            const heading = document.createElement("div");

            heading.className = "selection-frame-heading";


            const title = document.createElement("h3");

            title.textContent =
                "Frame " + String(frameIndex + 1).padStart(2, "0");


            const status = document.createElement("span");

            status.className = "frame-selection-status";


            const selectedPhoto = getSelectedPhoto(frameIndex);


            if (selectedPhoto) {

                status.textContent = "Selected";
                status.classList.add("complete");

            } else {

                status.textContent = "Not selected";

            }


            heading.appendChild(title);
            heading.appendChild(status);


            /* OPTIONS */

            const options = document.createElement("div");

            options.className = "frame-photo-options";


            const shots = frame.shots || [];


            if (shots.length !== 2) {

                const error = document.createElement("p");

                error.className = "selection-error";

                error.textContent =
                    "This frame does not contain two photos. Please check your camera session.";

                options.appendChild(error);

            } else {

                shots.forEach(function (photo, shotIndex) {

                    options.appendChild(
                        createPhotoOption(
                            photo,
                            frameIndex,
                            shotIndex
                        )
                    );

                });

            }


            frameCard.appendChild(heading);
            frameCard.appendChild(options);

            elements.allFramesGrid.appendChild(frameCard);

        });

    }


    /* =====================================
       UPDATE PROGRESS
    ===================================== */

    function updateProgress() {

        const selectedCount = selectedPhotos.filter(
            function (key) {

                return key !== null && key !== undefined;

            }
        ).length;


        const percentage = frameCount > 0
            ? (selectedCount / frameCount) * 100
            : 0;


        elements.progressCount.textContent =
            selectedCount + " / " + frameCount + " selected";


        elements.progressFill.style.width =
            percentage + "%";


        const allSelected = selectedCount === frameCount;


        elements.finishSelection.disabled =
            !allSelected || isFinishing;


        if (allSelected) {

            elements.finishSelection.innerHTML =
                'Continue to editor <span>→</span>';

        } else {

            elements.finishSelection.innerHTML =
                'Choose ' + (frameCount - selectedCount) +
                ' more <span>→</span>';

        }

    }


    /* =====================================
       FINISH SELECTION
    ===================================== */

    async function finishSelection() {

        if (isFinishing) return;


        const chosenPhotos = frames.map(function (frame, index) {

            return getSelectedPhoto(index);

        });


        if (chosenPhotos.some(function (photo) {
            return !photo;
        })) {

            alert("Please choose one photo for every frame.");

            return;

        }


        isFinishing = true;

        updateProgress();


        try {

            /* SAVE SELECTED PHOTO IDS ONLY */

            session.selectedPhotos = chosenPhotos.map(
                function (photo, index) {

                    return getPhotoKey(
                        photo,
                        index,
                        frames[index].shots.indexOf(photo)
                    );

                }
            );

            session.selectedAt = new Date().toISOString();


            /* UPDATE INDEXEDDB RECORD */

            await saveSessionToDatabase(session);


            /* REMOVE OLD LARGE SESSION DATA */

            sessionStorage.removeItem("photobooth-session");
            sessionStorage.removeItem("photobooth-selected-photos");
            sessionStorage.removeItem("phoyobotth-selections");

            /* KEEP ONLY THE SESSION POINTER */

            sessionStorage.setItem(
                "photobooth-session-id",
                session.id
            );


            /* GO TO EDITOR */

            window.location.href = "editor.html";

        } catch (error) {

            console.error("Could not save photo selections:", error);

            isFinishing = false;

            updateProgress();

            alert(
                "Your selections could not be saved. Please try again."
            );

        }

    }


    /* =====================================
       RENDER PAGE
    ===================================== */

    function renderPage() {

        renderAllFrames();

        updateProgress();

    }


    /* =====================================
       INITIALIZE
    ===================================== */

    async function initialize() {

        try {

            const sessionId = sessionStorage.getItem(
                "photobooth-session-id"
            );


            if (!sessionId) {

                throw new Error("Session ID not found.");

            }


            session = await getSessionFromDatabase(sessionId);


            if (
                !session ||
                !session.setup ||
                !Array.isArray(session.photos)
            ) {

                throw new Error("Photo session could not be loaded.");

            }


            /* ENSURE EVERY PHOTO HAS AN ID */

            let needsSave = false;


            session.photos.forEach(function (photo, index) {

                if (
                    photo.id === undefined ||
                    photo.id === null
                ) {

                    const frameIndex = Math.floor(index / 2);
                    const shotIndex = index % 2;

                    photo.id =
                        "photo-" + frameIndex + "-" + shotIndex;

                    needsSave = true;

                }

            });


            if (needsSave) {

                await saveSessionToDatabase(session);

            }


            /* BUILD FRAME GROUPS */

            frames = buildFrames(session.photos);

            frameCount = frames.length;


            if (
                frameCount === 0 ||
                frames.some(function (frame) {
                    return frame.shots.length !== 2;
                })
            ) {

                throw new Error("Some frames do not contain exactly two photos.");

            }


            selectedPhotos = new Array(frameCount).fill(null);


            /* RESTORE PREVIOUS SELECTIONS */

            restoreSelections();


            /* PAGE TITLE */

            elements.layoutName.textContent =
                session.setup.layoutName || "Your photostrip";


            /* EVENTS */

            elements.finishSelection.addEventListener(
                "click",
                finishSelection
            );


            /* INITIAL RENDER */

            renderPage();


            console.log(
                "Photobooth photo selection initialized successfully."
            );

        } catch (error) {

            console.error("Photo selection initialization failed:", error);

            elements.allFramesGrid.innerHTML = "";

            const message = document.createElement("p");

            message.className = "selection-error";

            message.textContent =
                "Your photo session could not be loaded. Please return to setup and try again.";

            elements.allFramesGrid.appendChild(message);

            elements.finishSelection.disabled = true;

        }

    }


    initialize();

})();