/* =====================================
   PHOTOBOOTH — SHARE AUTHENTICATION
===================================== */

(function () {
    "use strict";

    const supabase = window.photoboothSupabase;

    if (!supabase) {
        console.error("Supabase client is unavailable.");
        return;
    }

    window.photoboothShareAuth = {
        async signIn(email, password) {
            const { data, error } =
                await supabase.auth.signInWithPassword({
                    email,
                    password
                });

            if (error) throw error;

            return data;
        },

        async signOut() {
            const { error } = await supabase.auth.signOut();

            if (error) throw error;
        },

        async getSession() {
            const { data, error } =
                await supabase.auth.getSession();

            if (error) throw error;

            return data.session;
        },

        async isSignedIn() {
            return Boolean(await this.getSession());
        }
    };
})();