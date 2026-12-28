import { Link, useLocation } from "react-router-dom";
import { ArrowLeft, AlertCircle, Loader2 } from "lucide-react";
import Logo from "../components/Logo";
import runner from "../assets/studio/runner.webp";
import surfer from "../assets/studio/surfer.webp";
import "./auth-pages.css";

function PaperFlight() {
  return (
    <svg className="vx-auth-flight" viewBox="0 0 480 470" fill="none"
      stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"
      aria-hidden="true">
      <path d="M1800 205C1020 140 700 335 498 425C386 475 159 415 179 295C200 174 363 302 217 349C80 393 46 235 188 138"
        strokeDasharray="12 13" />
      <g transform="translate(129 26) rotate(-8 130 80)">
        <path fill="var(--paper)" d="M0 37 266 0 149 186 97 107 59 141 62 80Z" />
        <path fill="var(--accent)" d="M62 80 266 0 97 107 59 141Z" />
        <path fill="currentColor" d="M59 141 77 94 97 107Z" />
        <path d="m16 8-23-13M8 21l-30-2M31 2l-10-24" />
      </g>
      <path fill="currentColor" stroke="none"
        d="M415 176q2 36 28 39-26 3-28 39-3-36-29-39 26-3 29-39ZM57 108q2 21 19 24-17 3-19 24-2-21-19-24 17-3 19-24Z" />
    </svg>
  );
}

export default function AuthLayout({ signup, onGoogle, googleLoading, loading, error, children }) {
  const params = new URLSearchParams(useLocation().search);
  const room = params.get('room');
  let suffix = /^[a-z0-9]{6}$/i.test(room || '') ? '?room=' + room : '';
  if (suffix && params.has('invite')) suffix += '&invite=' + encodeURIComponent(params.get('invite'));
  const googleLabel = signup ? "Sign up with Google" : "Continue with Google";

  return (
    <div className={`vx-auth ${signup ? "vx-signup" : "vx-login"}`}>
      <header className="vx-auth-nav">
        <Link to="/" aria-label="Voxa home" className="vx-auth-wordmark">
          <Logo variant="vermilion" />
        </Link>
        <Link to="/" className="vx-auth-back">
          <ArrowLeft size={18} aria-hidden="true" /> Back to home
        </Link>
      </header>
      <main className="vx-auth-panel">
        <PaperFlight />
        <img className="vx-auth-art" src={signup ? surfer : runner}
          alt="" fetchPriority="high" draggable={false} />
        <div className="vx-auth-form-shell">
          <header className="vx-auth-header">
            <h1>{signup ? <>Join <em>Voxa.</em></> : <>Welcome <em>back.</em></>}</h1>
          </header>

          {error && (
            <div className="vx-auth-alert" role="alert">
              <AlertCircle size={18} aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <button onClick={onGoogle} type="button" disabled={googleLoading || loading}
            className="vx-auth-google">
            {googleLoading ? (
              <Loader2 size={20} className="vx-auth-spinner" aria-hidden="true" />
            ) : (
              <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
            )}
            {googleLoading ? "Connecting to Google…" : googleLabel}
          </button>
          <div className="vx-auth-divider">or use email</div>
          {children}
          <p className="vx-auth-switch">
            {signup ? "Already have an account?" : "New to Voxa?"}{" "}
            <Link to={(signup ? "/login" : "/signup") + suffix}>
              {signup ? "Sign in" : "Create an account"}
            </Link>
          </p>
        </div>
      </main>
      <footer className="vx-auth-legal">
        <span>© 2026 Voxa</span>
        <Link to="/terms">Terms</Link>
        <Link to="/privacy">Privacy</Link>
      </footer>
    </div>
  );
}
