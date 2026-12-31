const GIS_SCRIPT_SRC = "https://accounts.google.com/gsi/client";

export const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || "";

let gisLoadPromise = null;

function loadGoogleIdentityScript() {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Google sign-in is only available in the browser."));
  }

  if (window.google?.accounts?.oauth2) {
    return Promise.resolve(window.google);
  }

  if (!gisLoadPromise) {
    gisLoadPromise = new Promise((resolve, reject) => {
      const existing = document.querySelector(`script[src="${GIS_SCRIPT_SRC}"]`);
      if (existing) {
        existing.addEventListener("load", () => resolve(window.google), { once: true });
        existing.addEventListener(
          "error",
          () => {
            gisLoadPromise = null;
            reject(new Error("Could not load Google sign-in script."));
          },
          { once: true }
        );
        return;
      }

      const script = document.createElement("script");
      script.src = GIS_SCRIPT_SRC;
      script.async = true;
      script.defer = true;
      script.onload = () => {
        if (window.google?.accounts?.oauth2) {
          resolve(window.google);
        } else {
          gisLoadPromise = null;
          reject(new Error("Google Identity Services did not initialize."));
        }
      };
      script.onerror = () => {
        gisLoadPromise = null;
        reject(new Error("Could not load Google sign-in script. Check your network connection."));
      };
      document.head.appendChild(script);
    });
  }

  return gisLoadPromise;
}

/**
 * Opens Google's OAuth 2.0 account chooser popup via Google Identity Services
 * and resolves with a short-lived Google OAuth access token.
 */
export async function requestGoogleAccessToken() {
  if (!GOOGLE_CLIENT_ID) {
    throw new Error("Google sign-in is not configured (missing VITE_GOOGLE_CLIENT_ID).");
  }

  const google = await loadGoogleIdentityScript();

  return new Promise((resolve, reject) => {
    const tokenClient = google.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: "openid email profile",
      callback: (response) => {
        if (response?.error) {
          const msg =
            response.error === "access_denied"
              ? "Google sign-in was cancelled."
              : response.error_description || "Google sign-in failed. Please try again.";
          reject(new Error(msg));
          return;
        }
        if (!response?.access_token) {
          reject(new Error("Google did not return an access token."));
          return;
        }
        resolve(response.access_token);
      },
      error_callback: (err) => {
        if (err?.type === "popup_closed") {
          reject(new Error("Google sign-in popup was closed before completing."));
          return;
        }
        if (err?.type === "popup_failed_to_open") {
          reject(new Error("Popup was blocked by your browser. Please allow popups for this site."));
          return;
        }
        reject(new Error("Google sign-in could not be completed."));
      },
    });

    tokenClient.requestAccessToken({ prompt: "select_account" });
  });
}
