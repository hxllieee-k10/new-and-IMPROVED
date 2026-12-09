/* =====================================
   PHOTOBOOTH — SETUP CONTROLLER
===================================== */

(function () {
    "use strict";

    const layouts = [
        { id: "strip-2", name: "Mini Strip", frames: 2, type: "strip", description: "2 photos" },
        { id: "strip-3", name: "Classic Strip", frames: 3, type: "strip", description: "3 photos" },
        { id: "strip-4", name: "Four Moments", frames: 4, type: "strip", description: "4 photos" },
        { id: "strip-5", name: "Long Strip", frames: 5, type: "strip", description: "5 photos" },

        { id: "strip-6", name: "Memory Lane", frames: 6, type: "grid", columns: 2, rows: 3, description: "2 × 3 grid" },
        { id: "strip-8", name: "Full Story", frames: 8, type: "grid", columns: 2, rows: 4, description: "2 × 4 grid" },

        { id: "grid-4", name: "Square Grid", frames: 4, type: "grid", columns: 2, rows: 2, description: "2 × 2 grid" },
        { id: "collage-3", name: "Mixed Collage", frames: 3, type: "collage", description: "Mixed frames" }
    ];

    const templates = [
        { id: "vintage", name: "Vintage Beige", theme: "theme-vintage", description: "Warm & timeless" },
        { id: "bw", name: "Classic B&W", theme: "theme-bw", description: "Simple monochrome" },
        { id: "pink", name: "Soft Pink", theme: "theme-pink", description: "Soft & sweet" },
        { id: "retro", name: "Retro Film", theme: "theme-retro", description: "Old film style" },
        { id: "korean", name: "Korean Minimal", theme: "theme-korean", description: "Clean & minimal" },
        { id: "scrapbook", name: "Scrapbook", theme: "theme-scrapbook", description: "Paper-inspired" },
        { id: "cherry", name: "Cherry Red", theme: "theme-cherry", description: "Bold & playful" },
        { id: "blue", name: "Baby Blue", theme: "theme-blue", description: "Cool & calm" },
        { id: "midnight", name: "Midnight", theme: "theme-midnight", description: "Dark & modern" },
        { id: "polaroid", name: "Polaroid", theme: "theme-polaroid", description: "Instant-photo style" },
        { id: "lavender", name: "Lavender", theme: "theme-lavender", description: "Soft purple" },
        { id: "sage", name: "Sage Green", theme: "theme-sage", description: "Natural & muted" }
    ];

    const elements = {
        layoutGrid: document.getElementById("layoutGrid"),
        templateGrid: document.getElementById("templateGrid"),
        preview: document.getElementById("setupPreview"),
        previewPhotos: document.getElementById("previewPhotos"),
        layoutLabel: document.getElementById("layoutSelectionLabel"),
        templateLabel: document.getElementById("templateSelectionLabel"),
        previewLayoutName: document.getElementById("previewLayoutName"),
        previewTemplateName: document.getElementById("previewTemplateName"),
        startButton: document.getElementById("startButton")
    };

    let selectedLayout = "strip-3";
    let selectedTemplate = "pink";

    /* =====================================
       LAYOUT MINIATURES
    ===================================== */

    function createLayoutArt(layout) {
        const wrapper = document.createElement("div");
        wrapper.className = "layout-art";

        const art = document.createElement("div");

        art.className =
            layout.type === "grid"
                ? "layout-grid-art"
                : layout.type === "collage"
                    ? "layout-collage-art"
                    : "layout-strip";

        if (layout.type === "grid") {
            art.style.gridTemplateColumns =
                `repeat(${layout.columns || 2}, minmax(0, 1fr))`;

            art.style.gridTemplateRows =
                `repeat(${layout.rows || 2}, minmax(0, 1fr))`;
        }

        for (let i = 0; i < layout.frames; i++) {
            const cell = document.createElement("span");
            cell.className = "layout-cell";
            art.appendChild(cell);
        }

        wrapper.appendChild(art);
        return wrapper;
    }

    /* =====================================
       RENDER LAYOUT CARDS
    ===================================== */

    function renderLayouts() {
        elements.layoutGrid.innerHTML = "";

        layouts.forEach(layout => {
            const card = document.createElement("button");
            card.type = "button";
            card.className = "layout-card";
            card.dataset.layout = layout.id;

            card.appendChild(createLayoutArt(layout));

            const name = document.createElement("strong");
            name.textContent = layout.name;

            const description = document.createElement("small");
            description.textContent = layout.description;

            card.append(name, description);

            card.addEventListener("click", () => {
                selectedLayout = layout.id;
                updateSelection();
            });

            elements.layoutGrid.appendChild(card);
        });
    }

    /* =====================================
       TEMPLATE MINIATURES
       Finished-strip branding, without photos
    ===================================== */

    function createTemplateArt(template) {
        const art = document.createElement("div");
        art.className = `template-art ${template.theme}`;

        const strip = document.createElement("div");
        strip.className = "template-art-strip";

        const brand = document.createElement("div");
        brand.className = "template-art-brand";

        const wordmark = document.createElement("div");
        wordmark.className = "template-art-wordmark";

        const photo = document.createElement("span");
        photo.textContent = "photo";

        const booth = document.createElement("span");
        booth.textContent = "booth.";

        wordmark.append(photo, booth);

        const club = document.createElement("div");
        club.className = "template-art-club";

        brand.append(wordmark, club);

        const emptyPhotoArea = document.createElement("div");
        emptyPhotoArea.className = "template-art-photo-area";

        const caption = document.createElement("div");
        caption.className = "template-art-caption";
        caption.textContent = "caption";

        strip.append(brand, emptyPhotoArea, caption);
        art.appendChild(strip);

        return art;
    }

    /* =====================================
       RENDER TEMPLATE CARDS
    ===================================== */

    function renderTemplates() {
        elements.templateGrid.innerHTML = "";

        templates.forEach(template => {
            const card = document.createElement("button");
            card.type = "button";
            card.className = "template-card";
            card.dataset.template = template.id;

            card.appendChild(createTemplateArt(template));

            const name = document.createElement("strong");
            name.textContent = template.name;

            const description = document.createElement("small");
            description.textContent = template.description;

            card.append(name, description);

            card.addEventListener("click", () => {
                selectedTemplate = template.id;
                updateSelection();
            });

            elements.templateGrid.appendChild(card);
        });
    }

    /* =====================================
       LIVE SETUP PREVIEW
    ===================================== */

    function updatePreview() {
        const layout = layouts.find(item => item.id === selectedLayout);
        const template = templates.find(item => item.id === selectedTemplate);

        elements.preview.className =
            `setup-preview ${template.theme}`;

        elements.previewPhotos.innerHTML = "";

        elements.previewPhotos.style.display =
            layout.type === "grid" || layout.type === "collage"
                ? "grid"
                : "flex";

        elements.previewPhotos.style.gridTemplateColumns = "";
        elements.previewPhotos.style.gridTemplateRows = "";
        elements.previewPhotos.style.flexDirection = "";

        if (layout.type === "grid") {
            elements.previewPhotos.style.gridTemplateColumns =
                `repeat(${layout.columns || 2}, minmax(0, 1fr))`;

            elements.previewPhotos.style.gridTemplateRows =
                `repeat(${layout.rows || 2}, minmax(0, 1fr))`;

        } else if (layout.type === "collage") {
            elements.previewPhotos.style.gridTemplateColumns = "1.3fr 1fr";
            elements.previewPhotos.style.gridTemplateRows = "1fr 1fr";

        } else {
            elements.previewPhotos.style.flexDirection = "column";
        }

        for (let i = 0; i < layout.frames; i++) {
            const cell = document.createElement("div");
            cell.className = "preview-photo-cell";

            if (layout.type === "collage" && i === 0) {
                cell.style.gridRow = "span 2";
            }

            elements.previewPhotos.appendChild(cell);
        }

        // Update the live preview's two-colour logo if present.
        const previewBrand = elements.preview.querySelector(".preview-brand");

        if (previewBrand) {
            previewBrand.innerHTML = `
                <div class="preview-wordmark">
                    <span>photo</span><span>booth.</span>
                </div>
                <div class="preview-club">PCGHS STEM CLUB</div>
            `;
        }

        // Set a default caption if the preview has a caption element.
        const previewCaption = elements.preview.querySelector(".preview-caption");

        if (previewCaption && !previewCaption.textContent.trim()) {
            previewCaption.textContent = "caption";
        }

        elements.previewLayoutName.textContent = layout.name;
        elements.previewTemplateName.textContent = template.name;
        elements.layoutLabel.textContent = `${layout.frames} frames selected`;
        elements.templateLabel.textContent = template.name;
    }

    /* =====================================
       UPDATE SELECTED CARDS
    ===================================== */

    function updateSelection() {
        document.querySelectorAll(".layout-card").forEach(card => {
            const active = card.dataset.layout === selectedLayout;
            card.classList.toggle("selected", active);
            card.setAttribute("aria-pressed", String(active));
        });

        document.querySelectorAll(".template-card").forEach(card => {
            const active = card.dataset.template === selectedTemplate;
            card.classList.toggle("selected", active);
            card.setAttribute("aria-pressed", String(active));
        });

        updatePreview();
    }

    /* =====================================
       SAVE AND OPEN CAMERA
    ===================================== */

    function startPhotobooth() {
        const layout = layouts.find(item => item.id === selectedLayout);
        const template = templates.find(item => item.id === selectedTemplate);

        const setup = {
            layoutId: layout.id,
            layoutName: layout.name,
            frameCount: layout.frames,
            layoutType: layout.type,
            layoutColumns: layout.columns || null,
            layoutRows: layout.rows || null,
            templateId: template.id,
            templateName: template.name,
            templateTheme: template.theme,
            shotsPerFrame: 2,
            createdAt: new Date().toISOString()
        };

        sessionStorage.setItem(
            "photobooth-setup",
            JSON.stringify(setup)
        );

        sessionStorage.removeItem("photobooth-session");
        sessionStorage.removeItem("photobooth-selected-template");

        window.location.href = "studio.html";
    }

    /* =====================================
       INITIALISE
    ===================================== */

    function init() {
        if (
            !elements.layoutGrid ||
            !elements.templateGrid ||
            !elements.preview ||
            !elements.previewPhotos ||
            !elements.startButton
        ) {
            console.error("Photobooth setup: required HTML elements are missing.");
            return;
        }

        renderLayouts();
        renderTemplates();
        updateSelection();

        elements.startButton.addEventListener(
            "click",
            startPhotobooth
        );
    }

    init();

})();