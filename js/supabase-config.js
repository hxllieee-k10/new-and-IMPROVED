/* =====================================
   PHOTOBOOTH — SUPABASE CONFIG
===================================== */

(function () {
    "use strict";

    const SUPABASE_URL = "https://mckgxnlfnrhzpvwsecez.supabase.co";
    const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_jOOE01NQPT2UB-KGFeALRA_xzzA2I0P";

    window.photoboothSupabase = window.supabase.createClient(
        SUPABASE_URL,
        SUPABASE_PUBLISHABLE_KEY
    );
})();