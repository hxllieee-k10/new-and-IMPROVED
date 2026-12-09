
/* =====================================
   PHOTOBOOTH — PUBLIC SHARED VIEWER
===================================== */

(function () {
    "use strict";

    const supabase = window.photoboothSupabase;

    const loadingState = document.getElementById("loadingState");
    const errorState = document.getElementById("errorState");
    const errorMessage = document.getElementById("errorMessage");
    const photoState = document.getElementById("photoState");

    const sharedImage = document.getElementById("sharedImage");
    const sharedCaption = document.getElementById("sharedCaption");
    const saveButton = document.getElementById("saveSharedPhoto");
    let currentImageUrl = null;

    function showError(message) {
        loadingState.classList.add("hidden");
        photoState.classList.add("hidden");

        errorMessage.textContent = message;
        errorState.classList.remove("hidden");
    }

    async function loadSharedStrip() {
        try {
            if (!supabase) {
                throw new Error("Photobooth could not connect to the server.");
            }

            const params = new URLSearchParams(window.location.search);
            const token = params.get("token");

            if (!token) {
                throw new Error("This share link is incomplete.");
            }

            const { data, error } =
                await supabase.functions.invoke("view-share", {
                    body: { token }
                });

            if (error) {
                throw error;
            }

            if (!data || !data.success || !data.imageUrl) {
                throw new Error(
                    data?.error || "This photostrip is unavailable."
                );
            }

currentImageUrl = data.imageUrl;
sharedImage.src = currentImageUrl;
            sharedImage.onload = function () {
                loadingState.classList.add("hidden");
                errorState.classList.add("hidden");
                photoState.classList.remove("hidden");
            };

            sharedImage.onerror = function () {
                showError("We couldn't display this photostrip.");
            };

            if (data.caption && data.caption.trim()) {
                sharedCaption.textContent = data.caption;
                sharedCaption.classList.remove("hidden");
            } else {
                sharedCaption.classList.add("hidden");
            }

        } catch (error) {
            console.error("Shared photostrip failed to load:", error);

            showError(
                error.message || "Something went wrong while opening this memory."
            );
        }
    }
async function saveSharedPhoto() {
    if (!currentImageUrl) return;

    try {
        saveButton.disabled = true;
        saveButton.innerHTML = "Preparing photo...";

        const response = await fetch(currentImageUrl);

        if (!response.ok) {
            throw new Error("Could not download the photo.");
        }

        const blob = await response.blob();
        const objectUrl = URL.createObjectURL(blob);

        const link = document.createElement("a");
        link.href = objectUrl;
        link.download = "photobooth-memory.jpg";

        document.body.appendChild(link);
        link.click();
        link.remove();

        URL.revokeObjectURL(objectUrl);

        saveButton.innerHTML = "Photo saved";

    } catch (error) {
        console.error("Photo download failed:", error);
        alert("Unable to save this photo. Please try again.");
        saveButton.innerHTML = "Save photo";

    } finally {
        saveButton.disabled = false;
    }
}

saveButton.addEventListener("click", saveSharedPhoto);
    loadSharedStrip();

})();
