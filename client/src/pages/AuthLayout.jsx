import { Link, useLocation } from "react-router-dom";
import { AlertCircle, ArrowLeft, Check, Loader2 } from "lucide-react";
import Logo from "../components/Logo";
import AuthTraceField from "../components/AuthTraceField";
import TextMotion from "../components/TextMotion";
import { extractRoomCode, sanitizeNextPath } from "../utils/roomDestination";
import "./auth-pages.css";

function getInitials(name, email) {
  const cleanName = (name || "").trim();
  if (cleanName) {
    const parts = cleanName.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return cleanName.slice(0, 2).toUpperCase();
  }
  const cleanEmail = (email || "").trim();
  if (cleanEmail) {
    return cleanEmail[0].toUpperCase();
  }
  return "V";
}

function StudioPassStub({ signup, roomCode, passState }) {
  const name = passState?.name?.trim() || "";
  const email = passState?.email?.trim() || "";
  const steps = passState?.steps || [];
  const allReady = steps.length > 0 && steps.every((s) => s.done);
  const issued = passState?.issued === true;
  const initials = getInitials(name, email);

  const badgeStatus = issued ? "ISSUED" : allReady ? "READY" : "DRAFT";

  return (
    <aside
      className={`vx-pass-stub${allReady ? " is-ready" : ""}${issued ? " is-issued" : ""}`}
      aria-label="Live studio pass preview"
    >
      <div className="vx-pass-spine" aria-hidden="true">
        <span>VOXA</span>
      </div>

      <div className="vx-pass-body">
        <div className="vx-pass-top">
          <span className="vx-pass-code">
            <TextMotion
              text={roomCode ? `ROOM / ${roomCode.toUpperCase()}` : signup ? "PASS / NEW" : "PASS / ACCESS"}
              preset="scramble"
              trigger="onMount"
              delay={0.18}
              duration={0.36}
              stagger={0.02}
            />
          </span>
          <span className={`vx-pass-state is-${badgeStatus.toLowerCase()}`}>
            {badgeStatus}
          </span>
        </div>

        <div className="vx-pass-identity">
          <span className="vx-pass-seal" aria-hidden="true">
            {initials}
          </span>
          <div className="vx-pass-meta">
            <strong className={name ? "" : "is-placeholder"}>
              {name || (signup ? "Your Name" : "Studio Member")}
            </strong>
            <span className={email ? "" : "is-placeholder"}>
              {email || "email@example.com"}
            </span>
          </div>
        </div>

        {steps.length > 0 && (
          <div className="vx-pass-checks" aria-hidden="true">
            {steps.map((step) => (
              <span
                key={step.id}
                className={`vx-pass-check${step.done ? " is-done" : ""}`}
              >
                <i>{step.done ? <Check size={10} strokeWidth={3} /> : step.num}</i>
                {step.label}
              </span>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}

export default function AuthLayout({
  signup,
  onGoogle,
  googleLoading,
  googleAvailable = true,
  loading,
  error,
  passState,
  children,
}) {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const validRoom = extractRoomCode(location.search);
  const switchParams = new URLSearchParams();
  const rawRoom = params.get("room");
  if (/^[a-z0-9]{6}$/i.test(rawRoom || "")) {
    switchParams.set("room", rawRoom.toUpperCase());
    if (params.has("invite")) {
      switchParams.set("invite", params.get("invite") || "");
    }
  } else if (params.get("next")) {
    const safeNext = sanitizeNextPath(params.get("next"), "");
    if (safeNext && safeNext !== "/dashboard") {
      switchParams.set("next", safeNext);
    }
  }
  const suffix = switchParams.toString() ? `?${switchParams.toString()}` : "";
  const googleLabel = signup ? "Sign up with Google" : "Continue with Google";

  return (
    <div className={`vx-auth-sheet ${signup ? "is-signup" : "is-login"}`}>
      <AuthTraceField signup={signup} />

      <header className="vx-auth-nav">
        <div className="vx-auth-nav-left">
          <Link to="/" aria-label="Voxa studio home" className="vx-auth-brand">
            <Logo variant={signup ? "vermilion" : "light"} interactive />
          </Link>
          <span className="vx-auth-edition" aria-hidden="true">
            {validRoom
              ? `Room invite · ${validRoom.toUpperCase()}`
              : signup
                ? "Studio Pass · Admission"
                : "Studio Pass · Member Entry"}
          </span>
        </div>

        <Link to="/" className="vx-auth-back">
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Back to home</span>
        </Link>
      </header>

      <main className="vx-auth-broadsheet">
        <section className="vx-auth-masthead">
          <div className="vx-auth-headline">
            <h1>
              {signup ? (
                <>
                  <TextMotion text="Claim your" preset="split" trigger="onMount" delay={0.04} duration={0.6} />{" "}
                  <em>
                    <TextMotion text="seat" preset="shine" trigger="onMount" delay={0.22} duration={0.56} stagger={0.035} />
                  </em>
                  <span>.</span>
                </>
              ) : (
                <>
                  <TextMotion text="Step" preset="split" trigger="onMount" delay={0.04} duration={0.6} />{" "}
                  <em>
                    <TextMotion text="back in" preset="shine" trigger="onMount" delay={0.2} duration={0.56} stagger={0.035} />
                  </em>
                  <span>.</span>
                </>
              )}
            </h1>
            {validRoom ? (
              <p className="vx-auth-room-notice">
                Direct pass into room <strong>{validRoom.toUpperCase()}</strong>:
                {" "}board, code, and voice ready.
              </p>
            ) : (
              <p className="vx-auth-sub">
                <TextMotion
                  text={
                    signup
                      ? "One pass for the shared whiteboard, live code editor, and peer voice channel."
                      : "Reopen your saved boards, shared code buffers, and active rooms."
                  }
                  preset="swivel"
                  trigger="onMount"
                  delay={0.3}
                  duration={0.58}
                  stagger={0.02}
                />
              </p>
            )}
          </div>

          <StudioPassStub
            signup={signup}
            roomCode={validRoom}
            passState={passState}
          />
        </section>

        {error && (
          <div className="vx-auth-alert" role="alert">
            <AlertCircle size={18} aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <section className="vx-ledger" aria-label={signup ? "Account registration" : "Account sign in"}>
          <div className="vx-ledger-express">
            <div className="vx-ledger-express-copy">
              <span className="vx-ledger-num">00</span>
              <div>
                <strong>
                  <TextMotion text="Express entry" preset="neon" intensity={0.35} trigger="onMount" delay={0.26} duration={0.65} />
                </strong>
                <span>
                  {googleAvailable
                    ? "Sign in with your Google account and return directly to your workspace."
                    : "Google sign-in is unavailable on this server. Use email and password below."}
                </span>
              </div>
            </div>

            <button
              onClick={onGoogle}
              type="button"
              disabled={!googleAvailable || googleLoading || loading}
              className="vx-auth-google"
            >
              {googleLoading ? (
                <Loader2 size={19} className="vx-auth-spinner" aria-hidden="true" />
              ) : (
                <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true">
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
              <span>{googleLoading ? "Connecting to Google…" : googleLabel}</span>
            </button>
          </div>

          {children}

          <div className="vx-ledger-switch">
            <span>
              {signup ? "Already have an account?" : "New to Voxa?"}{" "}
              <Link to={(signup ? "/login" : "/signup") + suffix}>
                {signup ? "Sign in" : "Create an account"}
              </Link>
            </span>
          </div>
        </section>
      </main>

      <footer className="vx-auth-legal">
        <span>© 2026 Voxa Studio</span>
        <div className="vx-auth-legal-links">
          <Link to="/docs">Docs</Link>
          <Link to="/terms">Terms</Link>
          <Link to="/privacy">Privacy</Link>
        </div>
      </footer>
    </div>
  );
}
