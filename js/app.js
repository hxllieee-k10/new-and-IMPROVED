/* =====================================
   PHOTOBOOTH — APP CONTROLLER
===================================== */

(function () {

    "use strict";

    const elements = {
        menuToggle: document.getElementById("menuToggle"),
        navLinks: document.getElementById("navLinks"),
        currentYear: document.getElementById("currentYear")
    };


    /* CURRENT YEAR */

    if (elements.currentYear) {
        elements.currentYear.textContent = new Date().getFullYear();
    }


    /* MOBILE NAVIGATION */

    if (elements.menuToggle && elements.navLinks) {

        elements.menuToggle.addEventListener("click", function () {

            const isOpen = elements.navLinks.classList.toggle("open");

            elements.menuToggle.textContent = isOpen ? "✕" : "☰";

            elements.menuToggle.setAttribute(
                "aria-expanded",
                String(isOpen)
            );

        });


        /* CLOSE MENU AFTER NAVIGATION */

        elements.navLinks.querySelectorAll("a").forEach(function (link) {

            link.addEventListener("click", function () {

                elements.navLinks.classList.remove("open");

                elements.menuToggle.textContent = "☰";

                elements.menuToggle.setAttribute(
                    "aria-expanded",
                    "false"
                );

            });

        });


        /* CLOSE MENU WHEN RESIZED TO DESKTOP */

        window.addEventListener("resize", function () {

            if (window.innerWidth > 650) {

                elements.navLinks.classList.remove("open");

                elements.menuToggle.textContent = "☰";

                elements.menuToggle.setAttribute(
                    "aria-expanded",
                    "false"
                );

            }

        });

    }


    console.log("Photobooth application initialized.");

})();