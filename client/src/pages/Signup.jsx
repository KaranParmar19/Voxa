import { useCallback, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Logo, { BrutalistMark } from "../components/Logo";
import SignupDispatchButton from "../components/SignupDispatchButton";
import { requestGoogleAccessToken } from "../services/googleAuth";
import { ArrowLeft, AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import "./auth-pages.css";

function WorkspaceInvitePlate() {
  return (
    <svg
      viewBox="0 0 480 212"
      className="vx-auth-plate"
      role="img"
      aria-label="Schematic showing a room invite connecting teammates to one shared workspace"
    >
      {/* Top invite card */}
      <g transform="translate(10 10)">
        <rect x="6" y="6" width="290" height="72" rx="8" fill="#F23B13" />
        <rect
          x="0"
          y="0"
          width="290"
          height="72"
          rx="8"
          fill="#FAF4EC"
          stroke="#0C0C0E"
          strokeWidth="2.5"
        />
        <text
          x="18"
          y="28"
          fill="#F23B13"
          fontFamily="var(--font-mono)"
          fontSize="10.5"
          fontWeight="700"
        >
          ROOM LINK
        </text>
        <text
          x="18"
          y="53"
          fill="#0C0C0E"
          fontFamily="var(--font-mono)"
          fontSize="14"
          fontWeight="700"
        >
          voxa / room / sprint-board
        </text>
      </g>

      {/* Connector lines */}
      <path
        d="M155 88V118M68 118H378M68 118V138M223 118V138M378 118V138"
        fill="none"
        stroke="#FAF4EC"
        strokeWidth="2"
        strokeDasharray="5 5"
      />

      {/* Three surface blocks */}
      <g transform="translate(10 140)">
        <rect
          x="0"
          y="0"
          width="136"
          height="58"
          rx="6"
          fill="#FFE600"
          stroke="#FAF4EC"
          strokeWidth="1.5"
        />
        <text
          x="68"
          y="35"
          textAnchor="middle"
          fill="#0C0C0E"
          fontFamily="var(--font-script)"
          fontSize="24"
          fontWeight="700"
        >
          Whiteboard
        </text>
      </g>

      <g transform="translate(162 140)">
        <rect
          x="0"
          y="0"
          width="136"
          height="58"
          rx="6"
          fill="#FAF4EC"
          stroke="#FAF4EC"
          strokeWidth="1.5"
        />
        <text
          x="68"
          y="35"
          textAnchor="middle"
          fill="#0C0C0E"
          fontFamily="var(--font-script)"
          fontSize="24"
          fontWeight="700"
        >
          Code editor
        </text>
      </g>

      <g transform="translate(314 140)">
        <rect
          x="0"
          y="0"
          width="136"
          height="58"
          rx="6"
          fill="#F23B13"
          stroke="#FAF4EC"
          strokeWidth="1.5"
        />
        <text
          x="68"
          y="35"
          textAnchor="middle"
          fill="#FAF4EC"
          fontFamily="var(--font-script)"
          fontSize="24"
          fontWeight="700"
        >
          Voice chat
        </text>
      </g>
    </svg>
  );
}

function Signup() {
  const navigate = useNavigate();
  const { signup, googleAuth } = useAuth();
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [dispatchStatus, setDispatchStatus] = useState("idle");
  const [googleLoading, setGoogleLoading] = useState(false);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    if (dispatchStatus === "error") {
      setDispatchStatus("idle");
    }
  };

  const handleDispatchComplete = useCallback(() => {
    navigate("/dashboard");
  }, [navigate]);

  const handleDispatchRewind = useCallback(() => {
    setDispatchStatus("idle");
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading || dispatchStatus === "success") return;
    setError("");

    if (formData.password !== formData.confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    if (formData.password.length < 6) {
      setError("Password must be at least 6 characters");
      return;
    }

    setLoading(true);
    setDispatchStatus("pending");
    const result = await signup(
      formData.name,
      formData.email,
      formData.password
    );
    if (result.success) {
      setDispatchStatus("success");
    } else {
      setError(result.error);
      setDispatchStatus("error");
      setLoading(false);
    }
  };

  const handleGoogleSignup = async () => {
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
      setError(err.message || "Google sign-up failed. Please try again.");
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="vx-auth">
      {/* Left: Full-Bleed Obsidian Ink Poster */}
      <aside className="vx-auth-poster is-obsidian" aria-label="Voxa workspace preview">
        <div className="vx-auth-poster-top">
          <Logo variant="light" />
        </div>

        <div className="vx-auth-poster-body">
          <h2 className="vx-auth-headline">
            Open a
            <br />
            <em>shared</em>
            <br />
            room.
          </h2>
          <div className="vx-auth-plate-wrap">
            <WorkspaceInvitePlate />
          </div>
        </div>

        <div className="vx-auth-poster-foot">
          <p>
            One link brings your team into the same board, code buffer, and
            voice channel.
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
            <h1>Open your workspace</h1>
            <p>Create an account to start and save collaborative rooms.</p>
          </header>

          {error && (
            <div className="vx-auth-alert" role="alert" aria-live="polite">
              <AlertCircle size={16} aria-hidden="true" style={{ flexShrink: 0 }} />
              <span>{error}</span>
            </div>
          )}

          <button
            onClick={handleGoogleSignup}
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
            <span>{googleLoading ? "Connecting to Google…" : "Sign up with Google"}</span>
          </button>

          <div className="vx-auth-divider" aria-hidden="true">
            <span />
            <span>or create with email</span>
            <span />
          </div>

          <form onSubmit={handleSubmit} noValidate className="vx-auth-form">
            <div className="vx-auth-field">
              <label htmlFor="signup-name">Your name</label>
              <input
                id="signup-name"
                type="text"
                name="name"
                autoComplete="name"
                value={formData.name}
                onChange={handleChange}
                required
                placeholder="Your Name"
                className="vx-auth-input"
              />
            </div>

            <div className="vx-auth-field">
              <label htmlFor="signup-email">Work email</label>
              <input
                id="signup-email"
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

            <div className="vx-auth-row-2">
              <div className="vx-auth-field">
                <label htmlFor="signup-password">Password</label>
                <div className="vx-auth-input-wrap">
                  <input
                    id="signup-password"
                    type={showPassword ? "text" : "password"}
                    name="password"
                    autoComplete="new-password"
                    value={formData.password}
                    onChange={handleChange}
                    required
                    placeholder="At least 6 characters"
                    className="vx-auth-input has-toggle"
                  />
                  <button
                    type="button"
                    className="vx-auth-eye"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    onClick={() => setShowPassword((v) => !v)}
                  >
                    {showPassword ? (
                      <EyeOff size={16} aria-hidden="true" />
                    ) : (
                      <Eye size={16} aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <div className="vx-auth-field">
                <label htmlFor="signup-confirm">Confirm</label>
                <div className="vx-auth-input-wrap">
                  <input
                    id="signup-confirm"
                    type={showConfirm ? "text" : "password"}
                    name="confirmPassword"
                    autoComplete="new-password"
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    required
                    placeholder="Repeat password"
                    className="vx-auth-input has-toggle"
                  />
                  <button
                    type="button"
                    className="vx-auth-eye"
                    aria-label={
                      showConfirm ? "Hide confirm password" : "Show confirm password"
                    }
                    onClick={() => setShowConfirm((v) => !v)}
                  >
                    {showConfirm ? (
                      <EyeOff size={16} aria-hidden="true" />
                    ) : (
                      <Eye size={16} aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            <SignupDispatchButton
              status={dispatchStatus}
              disabled={googleLoading}
              label="Create workspace account"
              pendingLabel="Opening your workspace…"
              endText="Workspace ready"
              srHint="Create studio account"
              ariaLabel="Create workspace account or Create studio account"
              onComplete={handleDispatchComplete}
              onRewind={handleDispatchRewind}
            />
          </form>

          <div className="vx-auth-switch">
            <span>Already have an account?</span>
            <Link to="/login">Sign in</Link>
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

export default Signup;
