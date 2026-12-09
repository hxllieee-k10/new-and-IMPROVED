/* =====================================
   PHOTOBOOTH — CAMERA CONTROLLER
   NORMAL + FAST MODE
   AUTOMATIC AI GESTURE RECOGNITION
   INDEXEDDB SESSION STORAGE
===================================== */

(function () {
    "use strict";


    /* =====================================
       ELEMENTS
    ===================================== */

    const elements = {

        video: document.getElementById("cameraVideo"),
        canvas: document.getElementById("captureCanvas"),

        cameraFrame: document.getElementById("cameraFrame"),

        startCamera: document.getElementById("startCamera"),
        flipCamera: document.getElementById("flipCamera"),
        captureButton: document.getElementById("captureButton"),

        placeholder: document.getElementById("cameraPlaceholder"),
        countdownOverlay: document.getElementById("countdownOverlay"),
        countdownNumber: document.getElementById("countdownNumber"),
        flash: document.getElementById("cameraFlash"),

        cameraStatus: document.getElementById("cameraStatus"),
        cameraResolution: document.getElementById("cameraResolution"),

        countdownSelect: document.getElementById("countdownSelect"),

        photoCount: document.getElementById("photoCount"),

        sessionLayoutName: document.getElementById("sessionLayoutName"),
        sessionProgressCount: document.getElementById("sessionProgressCount"),
        sessionProgressFill: document.getElementById("sessionProgressFill"),
        frameInstruction: document.getElementById("frameInstruction"),
        captureInstruction: document.getElementById("captureInstruction"),
        sessionCompleteMessage: document.getElementById("sessionCompleteMessage"),

        gestureStatus: document.getElementById("gestureStatus"),
        gestureStatusText: document.getElementById("gestureStatusText"),

        normalModeButton: document.getElementById("normalModeButton"),
        fastModeButton: document.getElementById("fastModeButton"),

        normalGestureGuide: document.getElementById("normalGestureGuide"),
        fastGestureGuide: document.getElementById("fastGestureGuide"),

        gestureModeDescription: document.getElementById("gestureModeDescription"),

        cameraControls: document.querySelector(".camera-controls")

    };


    /* =====================================
       LOAD SETUP
    ===================================== */

    let setup = null;

    try {

        setup = JSON.parse(
            sessionStorage.getItem("photobooth-setup")
        );

    } catch (error) {

        setup = null;

    }


    if (
        !setup ||
        !Number.isInteger(Number(setup.frameCount)) ||
        Number(setup.frameCount) < 1
    ) {

        alert("Please choose your layout and template first.");

        window.location.href = "templates.html";

        return;

    }


    /* =====================================
       SESSION SETTINGS
    ===================================== */

    const FRAME_COUNT = Number(setup.frameCount);

    const SHOTS_PER_FRAME = 2;

    const REQUIRED_PHOTOS =
        FRAME_COUNT * SHOTS_PER_FRAME;

    const OUTPUT_WIDTH = 1200;
    const OUTPUT_HEIGHT = 900;

    const LANDSCAPE_RATIO = 4 / 3;

    const REDIRECT_DELAY = 1000;


    /* =====================================
       INDEXEDDB SETTINGS
    ===================================== */

    const DB_NAME = "photobooth-session-db";
    const DB_VERSION = 1;
    const STORE_NAME = "sessions";


    /* =====================================
       INDEXEDDB FUNCTIONS
    ===================================== */

    function createSessionId() {

        if (
            window.crypto &&
            typeof window.crypto.randomUUID === "function"
        ) {

            return window.crypto.randomUUID();

        }

        return "session-" +
            Date.now() +
            "-" +
            Math.random().toString(36).slice(2);

    }


    function openSessionDatabase() {

        return new Promise(function (resolve, reject) {

            const request = indexedDB.open(
                DB_NAME,
                DB_VERSION
            );


            request.onupgradeneeded = function () {

                const db = request.result;

                if (!db.objectStoreNames.contains(STORE_NAME)) {

                    db.createObjectStore(STORE_NAME, {
                        keyPath: "id"
                    });

                }

            };


            request.onsuccess = function () {

                resolve(request.result);

            };


            request.onerror = function () {

                reject(request.error);

            };

        });

    }


    async function saveSessionToDatabase(record) {

        const db = await openSessionDatabase();

        return new Promise(function (resolve, reject) {

            const transaction = db.transaction(
                STORE_NAME,
                "readwrite"
            );


            transaction.objectStore(STORE_NAME).put(record);


            transaction.oncomplete = function () {

                db.close();

                resolve();

            };


            transaction.onerror = function () {

                const error = transaction.error;

                db.close();

                reject(error);

            };


            transaction.onabort = function () {

                const error = transaction.error;

                db.close();

                reject(error);

            };

        });

    }


    /* =====================================
       STATE
    ===================================== */

    let cameraStream = null;

    let currentFacingMode = "user";

    let photos = [];

    let isCapturing = false;
    let gestureEnabled = false;
    let isCompleting = false;

    let isFastSequenceRunning = false;

    let shootingMode = "normal";

    let sessionSaveFailed = false;

    // Countdown selected before Fast Mode starts.
    let fastCountdown = 3;


    /* =====================================
       INITIAL SESSION DETAILS
    ===================================== */

    elements.sessionLayoutName.textContent =
        setup.layoutName || "Your photobooth layout";


    /* =====================================
       GESTURE STATUS
    ===================================== */

    function setGestureStatus(message, active = false) {

        if (elements.gestureStatusText) {

            elements.gestureStatusText.textContent = message;

        }

        if (elements.gestureStatus) {

            elements.gestureStatus.classList.toggle(
                "active",
                active
            );

        }

    }


    /* =====================================
       MODE UI
    ===================================== */

    function updateModeUI() {

        const isFast = shootingMode === "fast";


        elements.normalModeButton.classList.toggle(
            "active",
            !isFast
        );

        elements.fastModeButton.classList.toggle(
            "active",
            isFast
        );


        elements.normalModeButton.setAttribute(
            "aria-pressed",
            String(!isFast)
        );

        elements.fastModeButton.setAttribute(
            "aria-pressed",
            String(isFast)
        );


        elements.normalGestureGuide.hidden = isFast;

        elements.fastGestureGuide.hidden = !isFast;


        elements.gestureModeDescription.textContent = isFast

            ? "Preset your countdown using gestures. Show a peace sign when you're ready to start automatic shooting."

            : "Use gestures to change your countdown and capture photos individually.";


        updateControls();

    }


    /* =====================================
       CHANGE MODE
    ===================================== */

    function changeShootingMode(mode) {

        if (
            isCapturing ||
            isFastSequenceRunning ||
            isCompleting ||
            sessionSaveFailed
        ) {

            return;

        }


        if (mode !== "normal" && mode !== "fast") {

            return;

        }


        shootingMode = mode;

        updateModeUI();


        setGestureStatus(

            gestureEnabled

                ? mode === "fast"
                    ? "Fast Mode ready. Choose a timer, then show peace to start."
                    : "Normal Mode ready. Show a gesture to control your camera."

                : "AI will start automatically when your camera connects.",

            gestureEnabled

        );

    }


    /* =====================================
       CURRENT FRAME
    ===================================== */

    function getCurrentFrameNumber() {

        return Math.min(
            Math.floor(photos.length / SHOTS_PER_FRAME) + 1,
            FRAME_COUNT
        );

    }


    /* =====================================
       HANDLE AI GESTURES
    ===================================== */

    function handleGesture(gesture) {

        if (
            !gestureEnabled ||
            isCapturing ||
            isCompleting ||
            isFastSequenceRunning ||
            sessionSaveFailed
        ) {

            return;

        }


        /* TIMER: 0 SECONDS */

        if (gesture === "fist") {

            elements.countdownSelect.value = "0";

            setGestureStatus(
                "Countdown set to 0 seconds.",
                true
            );

            return;

        }


        /* TIMER: 3 SECONDS */

        if (gesture === "ok") {

            elements.countdownSelect.value = "3";

            setGestureStatus(
                "Countdown set to 3 seconds.",
                true
            );

            return;

        }


        /* TIMER: 5 SECONDS */

        if (gesture === "rock") {

            elements.countdownSelect.value = "5";

            setGestureStatus(
                "Countdown set to 5 seconds.",
                true
            );

            return;

        }


        /* TIMER: 10 SECONDS */

        if (gesture === "open-palm") {

            elements.countdownSelect.value = "10";

            setGestureStatus(
                "Countdown set to 10 seconds.",
                true
            );

            return;

        }


        /* PEACE SIGN */

        if (gesture === "peace") {

            if (shootingMode === "fast") {

                setGestureStatus(
                    "Peace sign detected! Starting automatic session...",
                    true
                );

                startFastSequence();

            } else {

                setGestureStatus(
                    "Peace sign detected. Taking photo...",
                    true
                );

                capturePhoto();

            }

        }

    }


    /* =====================================
       AUTOMATIC AI STARTUP
    ===================================== */

    async function startGestureAI() {

        if (
            gestureEnabled ||
            !cameraStream ||
            !window.PhotoboothGestures
        ) {

            return;

        }


        setGestureStatus(
            "Loading AI hand recognition...",
            false
        );


        try {

            await window.PhotoboothGestures.start(
                elements.video,
                {

                    onGesture: handleGesture,

                    onStatus: setGestureStatus,

                    isBusy: function () {

                        return (
                            isCapturing ||
                            isCompleting ||
                            isFastSequenceRunning ||
                            sessionSaveFailed
                        );

                    }

                }
            );


            gestureEnabled = true;


            setGestureStatus(

                shootingMode === "fast"

                    ? "AI ready. Choose your countdown, then show peace to start."

                    : "AI ready. Show a gesture to control your camera.",

                true

            );


        } catch (error) {

            console.error(
                "AI startup failed:",
                error
            );


            gestureEnabled = false;


            setGestureStatus(
                "AI could not load. Check your internet connection.",
                false
            );

        }

    }


    /* =====================================
       FAST MODE AUTOMATIC SEQUENCE
    ===================================== */

    async function startFastSequence() {

        if (
            shootingMode !== "fast" ||
            isFastSequenceRunning ||
            isCapturing ||
            isCompleting ||
            sessionSaveFailed ||
            photos.length >= REQUIRED_PHOTOS
        ) {

            return;

        }


        if (!cameraStream) {

            setGestureStatus(
                "Please enable your camera first.",
                false
            );

            return;

        }


        /*
         * SAVE THE COUNTDOWN BEFORE STARTING.
         * IT CANNOT CHANGE DURING THIS SESSION.
         */

        fastCountdown =
            Number(elements.countdownSelect.value);


        isFastSequenceRunning = true;

        updateControls();


        elements.normalModeButton.disabled = true;
        elements.fastModeButton.disabled = true;


        setGestureStatus(
            "Fast session started! Countdown locked at " +
            fastCountdown +
            " seconds.",
            true
        );


        elements.captureInstruction.textContent =
            " Automatic photo session in progress. Keep posing!";


        /*
         * TAKE ALL REQUIRED PHOTOS.
         * NO EXTRA WAIT BETWEEN PHOTOS.
         */

        for (
            let i = 0;
            i < REQUIRED_PHOTOS;
            i++
        ) {

            if (isCompleting) break;


            const previousCount = photos.length;


            const success =
                await capturePhoto(fastCountdown);


            if (
                !success ||
                photos.length === previousCount
            ) {

                if (!isCompleting) {

                    isFastSequenceRunning = false;

                    elements.normalModeButton.disabled = false;
                    elements.fastModeButton.disabled = false;


                    if (!sessionSaveFailed) {

                        setGestureStatus(
                            "The sequence stopped because a photo could not be captured.",
                            false
                        );

                    }


                    updateControls();

                }

                return;

            }

        }


        isFastSequenceRunning = false;

    }


    /* =====================================
       CAMERA SUPPORT
    ===================================== */

    function cameraSupported() {

        return !!(
            navigator.mediaDevices &&
            navigator.mediaDevices.getUserMedia
        );

    }


    /* =====================================
       STOP CAMERA
    ===================================== */

    function stopCamera() {

        if (cameraStream) {

            cameraStream.getTracks().forEach(function (track) {

                track.stop();

            });

            cameraStream = null;

        }


        if (elements.video) {

            elements.video.srcObject = null;

        }

    }


    /* =====================================
       START CAMERA
    ===================================== */

    async function startCamera() {

        if (
            isCompleting ||
            isFastSequenceRunning ||
            sessionSaveFailed
        ) {

            return;

        }


        if (!cameraSupported()) {

            alert(
                "Camera access requires HTTPS or localhost."
            );

            return;

        }


        if (
            gestureEnabled &&
            window.PhotoboothGestures
        ) {

            window.PhotoboothGestures.pause();

        }


        stopCamera();


        elements.cameraStatus.textContent =
            "Connecting camera...";


        elements.startCamera.disabled = true;
        elements.flipCamera.disabled = true;


        try {

            cameraStream =
                await navigator.mediaDevices.getUserMedia({

                    audio: false,

                    video: {

                        facingMode: {
                            exact: currentFacingMode
                        },

                        width: {
                            ideal: 1280
                        },

                        height: {
                            ideal: 960
                        }

                    }

                });


            await activateCamera();


        } catch (error) {

            console.warn(
                "Preferred camera unavailable:",
                error
            );


            try {

                stopCamera();


                cameraStream =
                    await navigator.mediaDevices.getUserMedia({

                        audio: false,

                        video: {

                            facingMode: {
                                ideal: currentFacingMode
                            },

                            width: {
                                ideal: 1280
                            },

                            height: {
                                ideal: 960
                            }

                        }

                    });


                await activateCamera();


            } catch (fallbackError) {

                console.error(
                    "Camera error:",
                    fallbackError
                );


                stopCamera();

                showCameraError(fallbackError);

            }

        } finally {

            elements.startCamera.disabled = false;

        }

    }


    /* =====================================
       ACTIVATE CAMERA
    ===================================== */

    async function activateCamera() {

        elements.video.srcObject = cameraStream;

        await elements.video.play();

        updateControls();


        const track =
            cameraStream.getVideoTracks()[0];

        const settings =
            track.getSettings();


        currentFacingMode =
            settings.facingMode || currentFacingMode;


        updateCameraAppearance();


        elements.video.classList.add("visible");

        elements.placeholder.classList.add("hidden");

        elements.flipCamera.disabled = false;


        elements.cameraStatus.textContent =
            currentFacingMode === "environment"
                ? "Back camera connected"
                : "Front camera connected";


        document.querySelector(".session-status")
            ?.classList.add("connected");

        document.querySelector(".live-indicator")
            ?.classList.add("active");


        updateResolution();


        // START AI AUTOMATICALLY
        await startGestureAI();

    }


    /* =====================================
       CAMERA ERROR
    ===================================== */

    function showCameraError(error) {

        elements.cameraStatus.textContent =
            "Camera unavailable";


        elements.video.classList.remove("visible");

        elements.placeholder.classList.remove("hidden");

        elements.captureButton.disabled = true;

        elements.flipCamera.disabled = true;


        let message =
            "Unable to access your camera.";


        if (
            error.name === "NotAllowedError" ||
            error.name === "PermissionDeniedError"
        ) {

            message =
                "Camera permission was denied. Please allow camera access in your browser settings.";

        }

        else if (error.name === "NotFoundError") {

            message =
                "No camera was found on this device.";

        }

        else if (error.name === "NotReadableError") {

            message =
                "Your camera may already be in use by another application.";

        }


        alert(message);

    }


    /* =====================================
       CAMERA APPEARANCE
    ===================================== */

    function updateCameraAppearance() {

        const isFrontCamera =
            currentFacingMode === "user";


        elements.video.classList.toggle(
            "front-camera",
            isFrontCamera
        );

        elements.video.classList.toggle(
            "rear-camera",
            !isFrontCamera
        );

    }


    /* =====================================
       RESOLUTION
    ===================================== */

    function updateResolution() {

        elements.cameraResolution.textContent =
            elements.video.videoWidth + " × " +
            elements.video.videoHeight;

    }


    /* =====================================
       SWITCH CAMERA
    ===================================== */

    async function switchCamera() {

        if (
            isCapturing ||
            isFastSequenceRunning ||
            isCompleting ||
            sessionSaveFailed ||
            !cameraStream
        ) {

            return;

        }


        const previousMode = currentFacingMode;

        currentFacingMode =
            previousMode === "user"
                ? "environment"
                : "user";


        elements.cameraStatus.textContent =
            "Switching camera...";


        await startCamera();


        if (!cameraStream) {

            currentFacingMode = previousMode;

            await startCamera();

        }

    }


    /* =====================================
       COUNTDOWN
    ===================================== */

    function runCountdown(seconds) {

        return new Promise(function (resolve) {

            let count = seconds;


            elements.countdownOverlay.classList.add("active");

            elements.countdownNumber.textContent = count;


            const interval = setInterval(function () {

                count--;


                if (count > 0) {

                    elements.countdownNumber.textContent =
                        count;

                } else {

                    clearInterval(interval);

                    elements.countdownOverlay.classList.remove(
                        "active"
                    );

                    resolve();

                }

            }, 1000);

        });

    }


    /* =====================================
       FLASH EFFECT
    ===================================== */

    function flashEffect() {

        return new Promise(function (resolve) {

            elements.flash.classList.remove("active");

            void elements.flash.offsetWidth;

            elements.flash.classList.add("active");

            setTimeout(resolve, 350);

        });

    }


    /* =====================================
       CAPTURE PHOTO
    ===================================== */

    async function capturePhoto(countdownOverride = null) {

        if (
            !cameraStream ||
            isCapturing ||
            isCompleting ||
            sessionSaveFailed ||
            photos.length >= REQUIRED_PHOTOS
        ) {

            return false;

        }


        isCapturing = true;

        updateControls();


        try {

            const seconds =
                countdownOverride === null
                    ? Number(elements.countdownSelect.value)
                    : Number(countdownOverride);


            if (seconds > 0) {

                await runCountdown(seconds);

            }


            const videoWidth =
                elements.video.videoWidth;

            const videoHeight =
                elements.video.videoHeight;


            if (!videoWidth || !videoHeight) {

                throw new Error("Camera is not ready.");

            }


            /* LANDSCAPE 4:3 CROP */

            const sourceRatio =
                videoWidth / videoHeight;

            let cropWidth = videoWidth;
            let cropHeight = videoHeight;


            if (sourceRatio > LANDSCAPE_RATIO) {

                cropWidth =
                    videoHeight * LANDSCAPE_RATIO;

            }

            else if (sourceRatio < LANDSCAPE_RATIO) {

                cropHeight =
                    videoWidth / LANDSCAPE_RATIO;

            }


            const cropX =
                (videoWidth - cropWidth) / 2;

            const cropY =
                (videoHeight - cropHeight) / 2;


            elements.canvas.width = OUTPUT_WIDTH;
            elements.canvas.height = OUTPUT_HEIGHT;


            const context =
                elements.canvas.getContext("2d");


            context.save();


            /* MIRROR FRONT CAMERA */

            if (currentFacingMode === "user") {

                context.translate(OUTPUT_WIDTH, 0);

                context.scale(-1, 1);

            }


            context.drawImage(

                elements.video,

                cropX,
                cropY,

                cropWidth,
                cropHeight,

                0,
                0,

                OUTPUT_WIDTH,
                OUTPUT_HEIGHT

            );


            context.restore();


            await flashEffect();


            /* SAVE PHOTO */

            const photo = {

                id: createSessionId(),

                image: elements.canvas.toDataURL(
                    "image/jpeg",
                    0.92
                ),

                camera: currentFacingMode,

                orientation: "landscape",

                width: OUTPUT_WIDTH,

                height: OUTPUT_HEIGHT,

                frameNumber: getCurrentFrameNumber(),

                shotNumber:
                    (photos.length % SHOTS_PER_FRAME) + 1,

                createdAt: new Date().toISOString()

            };


            photos.push(photo);

            updateProgress();


            /* FINISH SESSION */

            if (photos.length >= REQUIRED_PHOTOS) {

                await completeSession();

            }


            return true;


        } catch (error) {

            console.error(
                "Capture failed:",
                error
            );


            if (error.name === "SessionSaveError") {

                alert(
                    "Your photos were captured, but the session could not be saved. Your photos are still here. Press the capture button to retry saving."
                );

            } else {

                alert(
                    "Something went wrong while capturing your photo."
                );

            }


            return false;


        } finally {

            isCapturing = false;

            updateControls();

        }

    }


    /* =====================================
       UPDATE PROGRESS
    ===================================== */

    function updateProgress() {

        const count = photos.length;

        const percentage =
            (count / REQUIRED_PHOTOS) * 100;


        elements.photoCount.textContent =
            String(count).padStart(2, "0");


        elements.sessionProgressCount.textContent =
            count + " / " + REQUIRED_PHOTOS;


        elements.sessionProgressFill.style.width =
            percentage + "%";


        if (count >= REQUIRED_PHOTOS) {

            elements.frameInstruction.textContent =
                "All frames captured!";

            elements.captureInstruction.textContent =
                sessionSaveFailed
                    ? " Photos captured. Retry saving your session."
                    : " Your photo session is complete.";

            return;

        }


        const frameNumber =
            getCurrentFrameNumber();

        const shotNumber =
            (count % SHOTS_PER_FRAME) + 1;


        elements.frameInstruction.textContent =
            "Frame " + frameNumber +
            " of " + FRAME_COUNT +
            " · Shot " + shotNumber +
            " of " + SHOTS_PER_FRAME;


        elements.captureInstruction.textContent =

            shootingMode === "fast"

                ? " Automatic photo session in progress..."

                : shotNumber === 1

                    ? " First shot! Get ready for your second pose."

                    : " One more shot for this frame!";

    }


    /* =====================================
       UPDATE CONTROLS
    ===================================== */

    function updateControls() {

        const complete =
            photos.length >= REQUIRED_PHOTOS;

        const hasCamera =
            !!cameraStream;

        const fastLocked =
            shootingMode === "fast";


        const retryingSave = sessionSaveFailed;


        elements.captureButton.disabled =

            (!hasCamera && !retryingSave) ||
            isCapturing ||
            isCompleting ||
            (complete && !retryingSave) ||
            (fastLocked && !retryingSave);


        elements.flipCamera.disabled =

            !hasCamera ||
            isCapturing ||
            isFastSequenceRunning ||
            isCompleting ||
            retryingSave;


        elements.countdownSelect.disabled =

            fastLocked ||
            isCapturing ||
            isCompleting ||
            retryingSave;


        if (elements.cameraControls) {

            elements.cameraControls.classList.toggle(
                "fast-mode-locked",
                fastLocked
            );

        }


        elements.normalModeButton.disabled =

            isCapturing ||
            isFastSequenceRunning ||
            isCompleting ||
            retryingSave;


        elements.fastModeButton.disabled =

            isCapturing ||
            isFastSequenceRunning ||
            isCompleting ||
            retryingSave;

    }


    /* =====================================
       COMPLETE SESSION
       SAVE PHOTOS TO INDEXEDDB
    ===================================== */

    async function completeSession() {

        if (isCompleting) return;

        if (photos.length !== REQUIRED_PHOTOS) return;


        isCompleting = true;

        updateControls();


        try {

            const frames = [];


            for (let i = 0; i < FRAME_COUNT; i++) {

                frames.push({

                    frameNumber: i + 1,

                    shots: photos.filter(function (photo) {

                        return photo.frameNumber === i + 1;

                    })

                });

            }


            /* CREATE SESSION RECORD */

            const sessionId = createSessionId();

            const session = {

                id: sessionId,

                setup: setup,

                frames: frames,

                photos: photos,

                createdAt: new Date().toISOString(),

                selectedPhotos: null,

                selectedAt: null

            };


            /* SAVE TO INDEXEDDB */

            await saveSessionToDatabase(session);


            /* SAVE ONLY THE SESSION POINTER */

            sessionStorage.removeItem("photobooth-session");
            sessionStorage.removeItem("photobooth-selections");
            sessionStorage.removeItem("photobooth-selected-photos");


            sessionStorage.setItem(
                "photobooth-session-id",
                sessionId
            );


            sessionSaveFailed = false;


            /* STOP AI */

            gestureEnabled = false;

            if (window.PhotoboothGestures) {

                window.PhotoboothGestures.stop();

            }


            /* STOP CAMERA */

            stopCamera();


            elements.cameraStatus.textContent =
                "Photo session complete";


            setGestureStatus(
                "Your photos are ready!",
                false
            );


            /* SHOW COMPLETION MESSAGE */

            if (elements.sessionCompleteMessage) {

                elements.sessionCompleteMessage.hidden = false;

            }


            elements.captureButton.disabled = true;
            elements.flipCamera.disabled = true;

            elements.normalModeButton.disabled = true;
            elements.fastModeButton.disabled = true;


            /* REDIRECT */

            setTimeout(function () {

                window.location.href = "select.html";

            }, REDIRECT_DELAY);


        } catch (error) {

            console.error(
                "Session could not be saved:",
                error
            );


            isCompleting = false;

            sessionSaveFailed = true;


            setGestureStatus(
                "Your photos are safe in this page. Press capture to retry saving.",
                false
            );


            updateProgress();

            updateControls();


            const saveError = new Error(
                "IndexedDB session save failed."
            );

            saveError.name = "SessionSaveError";

            throw saveError;

        }

    }


    /* =====================================
       RETRY SESSION SAVE
    ===================================== */

    async function retrySessionSave() {

        if (
            !sessionSaveFailed ||
            isCompleting ||
            photos.length !== REQUIRED_PHOTOS
        ) {

            return;

        }


        sessionSaveFailed = false;

        await completeSession();

    }


    /* =====================================
       EVENT LISTENERS
    ===================================== */

    elements.startCamera.addEventListener(
        "click",
        startCamera
    );


    elements.flipCamera.addEventListener(
        "click",
        switchCamera
    );


    elements.captureButton.addEventListener(
        "click",
        function () {

            if (sessionSaveFailed) {

                retrySessionSave();

                return;

            }


            if (shootingMode === "normal") {

                capturePhoto();

            }

        }
    );


    elements.countdownSelect.addEventListener(
        "change",
        function () {

            if (shootingMode === "fast") {

                // The timer is locked after the sequence begins.

                if (isFastSequenceRunning) {

                    elements.countdownSelect.value =
                        String(fastCountdown);

                }

            }

        }
    );


    elements.normalModeButton.addEventListener(
        "click",
        function () {

            changeShootingMode("normal");

        }
    );


    elements.fastModeButton.addEventListener(
        "click",
        function () {

            changeShootingMode("fast");

        }
    );


    /* =====================================
       CLEANUP
    ===================================== */

    window.addEventListener(
        "pagehide",
        function () {

            gestureEnabled = false;

            if (window.PhotoboothGestures) {

                window.PhotoboothGestures.stop();

            }

            stopCamera();

        }
    );


    /* =====================================
       INITIALIZE
    ===================================== */

    elements.flipCamera.disabled = true;


    elements.cameraFrame.classList.remove(
        "orientation-portrait"
    );

    elements.cameraFrame.classList.add(
        "orientation-landscape"
    );


    setGestureStatus(
        "Enable your camera to start AI automatically.",
        false
    );


    updateModeUI();

    updateProgress();

    updateControls();


    console.log(
        "Photobooth initialized — Normal and Fast modes ready."
    );


})();