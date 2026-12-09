/* =====================================
   PHOTOBOOTH — AI GESTURE RECOGNITION
   MediaPipe Hand Landmarker
===================================== */

(function () {
    "use strict";

    const MODEL_URL =
        "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";

    const MEDIAPIPE_VERSION = "0.10.14";

    let landmarker = null;
    let videoElement = null;
    let callbacks = {};

    let animationFrame = null;
    let isRunning = false;
    let isLoading = false;

    let lastDetectionTime = 0;

    let candidateGesture = null;
    let candidateSince = 0;

    let lastFiredGesture = null;
    let neutralSince = 0;

    const HOLD_DURATION = 900;
    const NEUTRAL_DURATION = 600;
    const DETECTION_INTERVAL = 50;


    /* =====================================
       STATUS
    ===================================== */

    function reportStatus(message, active = false) {
        if (typeof callbacks.onStatus === "function") {
            callbacks.onStatus(message, active);
        }
    }


    /* =====================================
       HAND LANDMARK HELPERS
    ===================================== */

    function distance(a, b) {
        const dx = a.x - b.x;
        const dy = a.y - b.y;

        return Math.sqrt(dx * dx + dy * dy);
    }


    function isFingerExtended(landmarks, tipIndex, pipIndex, mcpIndex) {
        const tip = landmarks[tipIndex];
        const pip = landmarks[pipIndex];
        const mcp = landmarks[mcpIndex];

        return (
            tip.y < pip.y &&
            pip.y < mcp.y
        );
    }


    function isFingerFolded(landmarks, tipIndex, pipIndex) {
        const tip = landmarks[tipIndex];
        const pip = landmarks[pipIndex];

        return tip.y > pip.y;
    }


    /* =====================================
       GESTURE CLASSIFICATION
    ===================================== */

    function classifyGesture(landmarks) {
        if (!landmarks || landmarks.length < 21) {
            return null;
        }

        const thumbTip = landmarks[4];
        const indexTip = landmarks[8];

        const palmWidth = distance(
            landmarks[5],
            landmarks[17]
        );

        const thumbIndexDistance = distance(
            thumbTip,
            indexTip
        );


        const indexExtended = isFingerExtended(
            landmarks, 8, 6, 5
        );

        const middleExtended = isFingerExtended(
            landmarks, 12, 10, 9
        );

        const ringExtended = isFingerExtended(
            landmarks, 16, 14, 13
        );

        const pinkyExtended = isFingerExtended(
            landmarks, 20, 18, 17
        );


        const indexFolded = isFingerFolded(
            landmarks, 8, 6
        );

        const middleFolded = isFingerFolded(
            landmarks, 12, 10
        );

        const ringFolded = isFingerFolded(
            landmarks, 16, 14
        );

        const pinkyFolded = isFingerFolded(
            landmarks, 20, 18
        );


        /*
         * OK SIGN
         */

        const isOK =
            palmWidth > 0 &&
            thumbIndexDistance < palmWidth * 0.28 &&
            middleExtended &&
            ringExtended &&
            pinkyExtended;

        if (isOK) {
            return "ok";
        }


        /*
         * OPEN PALM
         */

        const isOpenPalm =
            indexExtended &&
            middleExtended &&
            ringExtended &&
            pinkyExtended;

        if (isOpenPalm) {
            return "open-palm";
        }


        /*
         * PEACE SIGN
         */

        const isPeace =
            indexExtended &&
            middleExtended &&
            ringFolded &&
            pinkyFolded;

        if (isPeace) {
            return "peace";
        }


        /*
         * ROCK SIGN
         * Index and pinky extended.
         * Middle and ring folded.
         */

        const isRock =
            indexExtended &&
            pinkyExtended &&
            middleFolded &&
            ringFolded;

        if (isRock) {
            return "rock";
        }


        /*
         * FIST
         * All four fingers folded.
         */

        const isFist =
            indexFolded &&
            middleFolded &&
            ringFolded &&
            pinkyFolded;

        if (isFist) {
            return "fist";
        }


        return null;
    }


    /* =====================================
       STABLE GESTURE DETECTION
    ===================================== */

    function processGesture(gesture, now) {
        if (!gesture) {
            candidateGesture = null;
            candidateSince = 0;

            if (!neutralSince) {
                neutralSince = now;
            }

            if (now - neutralSince >= NEUTRAL_DURATION) {
                lastFiredGesture = null;
            }

            return;
        }

        neutralSince = 0;

        if (gesture === lastFiredGesture) {
            candidateGesture = null;
            candidateSince = 0;
            return;
        }

        if (gesture !== candidateGesture) {
            candidateGesture = gesture;
            candidateSince = now;
            return;
        }

        if (now - candidateSince >= HOLD_DURATION) {
            lastFiredGesture = gesture;
            candidateGesture = null;
            candidateSince = 0;

            if (typeof callbacks.onGesture === "function") {
                callbacks.onGesture(gesture);
            }
        }
    }


    /* =====================================
       CAMERA DETECTION LOOP
    ===================================== */

    function detectFrame() {
        if (!isRunning) return;

        animationFrame = requestAnimationFrame(detectFrame);

        if (
            !videoElement ||
            videoElement.readyState < 2 ||
            !landmarker
        ) {
            return;
        }

        const now = performance.now();

        if (now - lastDetectionTime < DETECTION_INTERVAL) {
            return;
        }

        lastDetectionTime = now;

        if (
            typeof callbacks.isBusy === "function" &&
            callbacks.isBusy()
        ) {
            candidateGesture = null;
            candidateSince = 0;
            return;
        }

        try {
            const result = landmarker.detectForVideo(
                videoElement,
                now
            );

            const landmarks =
                result.landmarks && result.landmarks.length
                    ? result.landmarks[0]
                    : null;

            const gesture = classifyGesture(landmarks);

            processGesture(gesture, now);

        } catch (error) {
            console.error(
                "Photobooth gesture detection error:",
                error
            );
        }
    }


    /* =====================================
       RESUME DETECTION
    ===================================== */

    function resume() {
        if (!landmarker || isRunning) return;

        isRunning = true;

        candidateGesture = null;
        candidateSince = 0;
        neutralSince = 0;

        lastDetectionTime = 0;

        reportStatus(
            "AI is active. Show a gesture to begin.",
            true
        );

        animationFrame = requestAnimationFrame(detectFrame);
    }


    /* =====================================
       PAUSE DETECTION
    ===================================== */

    function pause() {
        isRunning = false;

        if (animationFrame !== null) {
            cancelAnimationFrame(animationFrame);
            animationFrame = null;
        }
    }


    /* =====================================
       LOAD MODEL AND START
    ===================================== */

    async function start(video, options = {}) {
        if (isLoading) return;

        videoElement = video;
        callbacks = options;

        if (!videoElement) {
            throw new Error("Camera video element not found.");
        }

        if (!videoElement.srcObject) {
            throw new Error("Please enable the camera first.");
        }

        isLoading = true;

        try {
            reportStatus("Loading AI hand recognition...", false);

            if (!landmarker) {
                const vision = await import(
                    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@" +
                    MEDIAPIPE_VERSION
                );

                const fileset = await vision.FilesetResolver.forVisionTasks(
                    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@" +
                    MEDIAPIPE_VERSION +
                    "/wasm"
                );

                landmarker =
                    await vision.HandLandmarker.createFromOptions(
                        fileset,
                        {
                            baseOptions: {
                                modelAssetPath: MODEL_URL,
                                delegate: "GPU"
                            },
                            runningMode: "VIDEO",
                            numHands: 1
                        }
                    );
            }

            resume();

        } catch (error) {
            console.error(
                "Could not start gesture recognition:",
                error
            );

            reportStatus(
                "Could not load AI. Check your internet connection and try again.",
                false
            );

            throw error;

        } finally {
            isLoading = false;
        }
    }


    /* =====================================
       STOP AND CLEAN UP
    ===================================== */

    function stop() {
        pause();

        if (landmarker) {
            landmarker.close();
            landmarker = null;
        }

        videoElement = null;

        candidateGesture = null;
        candidateSince = 0;
        lastFiredGesture = null;
        neutralSince = 0;

        reportStatus("AI gesture control is off.", false);
    }


    /* =====================================
       PUBLIC API
    ===================================== */

    window.PhotoboothGestures = {
        start,
        stop,
        pause,
        resume
    };

})();