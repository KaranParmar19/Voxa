import { useState } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Logo, { BrutalistMark } from "../components/Logo";
import { requestGoogleAccessToken } from "../services/googleAuth";
import { ArrowLeft, AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import "./auth-pages.css";

function StudioRoomSchematic() {
  return (
    <svg
      viewBox="0 0 480 220"
      className="vx-auth-plate"
      role="img"
      aria-label="Schematic of a Voxa room combining whiteboard, code buffer, and audio track"
    >
      {/* Paper Whiteboard Sheet */}
      <g transform="translate(10 14)">
        <rect x="6" y="6" width="276" height="164" rx="8" fill="#0C0C0E" />
        <rect
          x="0"
          y="0"
          width="276"
          height="164"
          rx="8"
          fill="#FAF4EC"
          stroke="#0C0C0E"
          strokeWidth="2.5"
        />
        <line x1="0" y1="30" x2="276" y2="30" stroke="#0C0C0E" strokeWidth="2" />
        <text
          x="14"
          y="20"
          fill="#0C0C0E"
          fontFamily="var(--font-mono)"
          fontSize="10.5"
          fontWeight="700"
        >
          BOARD · architecture-sync
        </text>

        {/* Flow diagram inside board */}
        <rect
          x="18"
          y="54"
          width="74"
          height="42"
          rx="4"
          fill="#FFE600"
          stroke="#0C0C0E"
          strokeWidth="2"
        />
        <text
          x="55"
          y="80"
          textAnchor="middle"
          fill="#0C0C0E"
          fontFamily="var(--font-script)"
          fontSize="20"
          fontWeight="700"
        >
          Canvas
        </text>

        <path
          d="M92 75H136M129 69L137 75L129 81"
          fill="none"
          stroke="#0C0C0E"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        <rect
          x="140"
          y="46"
          width="112"
          height="58"
          rx="4"
          fill="#FFFFFF"
          stroke="#0C0C0E"
          strokeWidth="2"
        />
        <text
          x="196"
          y="71"
          textAnchor="middle"
          fill="#0C0C0E"
          fontFamily="var(--font-script)"
          fontSize="19"
          fontWeight="700"
        >
          Yjs Relay
        </text>
        <text
          x="196"
          y="91"
          textAnchor="middle"
          fill="#52525B"
          fontFamily="var(--font-mono)"
          fontSize="9.5"
        >
          room: sync
        </text>

        {/* Audio bar strip */}
        <rect
          x="18"
          y="120"
          width="234"
          height="28"
          rx="14"
          fill="#0C0C0E"
        />
        <g stroke="#FFE600" strokeWidth="2.4" strokeLinecap="round">
          <line x1="36" y1="130" x2="36" y2="138" />
          <line x1="43" y1="126" x2="43" y2="142" />
          <line x1="50" y1="129" x2="50" y2="139" />
          <line x1="57" y1="125" x2="57" y2="143" />
          <line x1="64" y1="131" x2="64" y2="137" />
        </g>
        <text
          x="78"
          y="138"
          fill="#FAF4EC"
          fontFamily="var(--font-mono)"
          fontSize="10"
          fontWeight="600"
        >
          WebRTC voice active
        </text>
      </g>

      {/* Overlapping Obsidian Code Card */}
      <g transform="translate(244 74)">
        <rect x="6" y="6" width="218" height="128" rx="8" fill="#FFE600" />
        <rect
          x="0"
          y="0"
          width="218"
          height="128"
          rx="8"
          fill="#0C0C0E"
          stroke="#FAF4EC"
          strokeWidth="2"
        />
        <text
          x="16"
          y="26"
          fill="#FFE600"
          fontFamily="var(--font-mono)"
          fontSize="10"
          fontWeight="700"
        >
          socketRelay.ts
        </text>
        <line x1="16" y1="36" x2="202" y2="36" stroke="rgba(250,244,236,0.2)" />
        <g fontFamily="var(--font-mono)" fontSize="11" fill="#FAF4EC">
          <text x="16" y="58" fill="#FFE600">
            export function join() &#123;
          </text>
          <text x="28" y="78">room.attachCanvas();</text>
          <text x="28" y="96" fill="#FF8F70">
            return room.sync();
          </text>
          <text x="16" y="114">&#125;</text>
        </g>
      </g>
    </svg>
  );
}

function Login() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { login, googleAuth } = useAuth();
  const [formData, setFormData] = useState({ email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(() => searchParams.get("error") || "");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    const result = await login(formData.email, formData.password);
    if (result.success) {
      navigate("/dashboard");
    } else {
      setError(result.error);
    }
    setLoading(false);
  };

  const handleGoogleLogin = async () => {
    setError("");
    setGoogleLoading(true);
    try {
      const accessToken = await requestGoogleAccessToken();
      const result = await googleAuth({ accessToken });
      if (result.success) {
        navigate("/dashboard");
      } else {
        setError(result.error);
      }
    } catch (err) {
      setError(err.message || "Google sign-in failed. Please try again.");
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="vx-auth">
      {/* Left: Full-Bleed Vermilion Poster */}
      <aside className="vx-auth-poster is-vermilion" aria-label="Voxa studio overview">
        <div className="vx-auth-poster-top">
          <Logo variant="vermilion" />
        </div>

        <div className="vx-auth-poster-body">
          <h2 className="vx-auth-headline">
            Pick up
            <br />
            <em>where you</em>
            <br />
            left off.
          </h2>
          <div className="vx-auth-plate-wrap">
            <StudioRoomSchematic />
          </div>
        </div>

        <div className="vx-auth-poster-foot">
          <p>
            Whiteboard, shared code editor, and browser audio waiting in the
            same room.
          </p>
        </div>
      </aside>

      {/* Right: Archival Paper Form Workspace */}
      <main className="vx-auth-panel">
        <div className="vx-auth-panel-top">
          <Link to="/" className="vx-auth-back">
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Back to home</span>
          </Link>
          <span className="vx-auth-panel-mark">
            <BrutalistMark color="#F23B13" size={28} />
          </span>
        </div>

        <div className="vx-auth-form-shell">
          <header className="vx-auth-header">
            <h1>Sign in</h1>
            <p>Return to your saved boards, code buffers, and room threads.</p>
          </header>

          {error && (
            <div className="vx-auth-alert" role="alert" aria-live="polite">
              <AlertCircle size={16} aria-hidden="true" style={{ flexShrink: 0 }} />
              <span>{error}</span>
            </div>
          )}

          <button
            onClick={handleGoogleLogin}
            type="button"
            disabled={googleLoading || loading}
            className="vx-auth-google"
          >
            {googleLoading ? (
              <Loader2
                size={16}
                aria-hidden="true"
                style={{ animation: "spin 1s linear infinite" }}
              />
            ) : (
              <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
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
            <span>{googleLoading ? "Connecting to Google…" : "Continue with Google"}</span>
          </button>

          <div className="vx-auth-divider" aria-hidden="true">
            <span />
            <span>or sign in with email</span>
            <span />
          </div>

          <form onSubmit={handleSubmit} noValidate className="vx-auth-form">
            <div className="vx-auth-field">
              <label htmlFor="login-email">Work email</label>
              <input
                id="login-email"
                type="email"
                name="email"
                autoComplete="email"
                value={formData.email}
                onChange={handleChange}
                required
                placeholder="email@example.com"
                className="vx-auth-input"
              />
            </div>

            <div className="vx-auth-field">
              <label htmlFor="login-password">Password</label>
              <div className="vx-auth-input-wrap">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  name="password"
                  autoComplete="current-password"
                  value={formData.password}
                  onChange={handleChange}
                  required
                  placeholder="Enter your password"
                  className="vx-auth-input has-toggle"
                />
                <button
                  type="button"
                  className="vx-auth-eye"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((v) => !v)}
                >
                  {showPassword ? (
                    <EyeOff size={17} aria-hidden="true" />
                  ) : (
                    <Eye size={17} aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              aria-label="Step inside to sign in to room"
              className="vx-auth-submit is-ink"
            >
              {loading ? (
                <>
                  <Loader2
                    size={16}
                    aria-hidden="true"
                    style={{ animation: "spin 1s linear infinite" }}
                  />
                  <span>Stepping inside…</span>
                  <span className="sr-only">Sign in to room</span>
                </>
              ) : (
                <>
                  <span>Step inside</span>
                  <span className="sr-only">Sign in to room</span>
                </>
              )}
            </button>
          </form>

          <div className="vx-auth-switch">
            <span>New to Voxa?</span>
            <Link to="/signup">Create an account</Link>
          </div>
        </div>

        <footer className="vx-auth-legal">
          <span>Voxa Workspace</span>
          <div className="vx-auth-legal-links">
            <Link to="/terms">Terms</Link>
            <Link to="/privacy">Privacy</Link>
          </div>
        </footer>
      </main>
    </div>
  );
}

export default Login;
