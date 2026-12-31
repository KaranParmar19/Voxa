import { oauthErrorMessage, roomDestination } from "../utils/roomDestination";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import AuthLayout from "./AuthLayout";
import SignupDispatchButton from "../components/SignupDispatchButton";
import TurnstileWidget from "../components/TurnstileWidget";
import { authAPI, buildGoogleAuthUrl } from "../services/api";
import { Check, Eye, EyeOff } from "lucide-react";

function evaluatePasswordStrength(password) {
  if (!password) return null;
  let score = 0;
  if (password.length >= 6) score += 1;
  if (password.length >= 10) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password) || /[^A-Za-z0-9]/.test(password)) score += 1;

  if (password.length < 6) {
    return { level: 1, label: "Too short", hint: "Use at least 6 characters", tone: "weak" };
  }
  if (score <= 1) {
    return { level: 1, label: "Weak", hint: "Add numbers or mixed case", tone: "weak" };
  }
  if (score === 2) {
    return { level: 2, label: "Fair", hint: "Longer passphrases are stronger", tone: "fair" };
  }
  if (score === 3) {
    return { level: 3, label: "Good", hint: "Solid studio password", tone: "good" };
  }
  return { level: 4, label: "Strong", hint: "Excellent password strength", tone: "strong" };
}

function Signup() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { signup } = useAuth();
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState(() =>
    oauthErrorMessage(searchParams.get("oauth_error") || searchParams.get("error") || "")
  );
  const [loading, setLoading] = useState(false);
  const [dispatchStatus, setDispatchStatus] = useState("idle");
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleAvailable, setGoogleAvailable] = useState(true);
  const [turnstileSiteKey, setTurnstileSiteKey] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (url.searchParams.has("oauth_error") || url.searchParams.has("error")) {
      url.searchParams.delete("oauth_error");
      url.searchParams.delete("error");
      const cleanSearch = url.searchParams.toString();
      window.history.replaceState(
        {},
        document.title,
        `${url.pathname}${cleanSearch ? `?${cleanSearch}` : ""}${url.hash}`
      );
    }
  }, []);

  useEffect(() => {
    let active = true;
    authAPI
      .getProviders()
      .then(({ data }) => {
        if (!active) return;
        if (data?.google === false) {
          setGoogleAvailable(false);
        }
        const turnstileEnabled = Boolean(data?.turnstile?.enabled ?? data?.turnstile);
        const siteKey = data?.turnstile?.siteKey || data?.turnstileSiteKey || "";
        if (turnstileEnabled && siteKey) {
          setTurnstileSiteKey(siteKey);
        }
      })
      .catch(() => {
        // Keep Google entry enabled on transient capability check errors
      });
    return () => {
      active = false;
    };
  }, []);

  const strength = useMemo(
    () => evaluatePasswordStrength(formData.password),
    [formData.password]
  );

  const nameDone = formData.name.trim().length > 0;
  const emailDone = /\S+@\S+\.\S+/.test(formData.email.trim());
  const passwordDone = formData.password.length >= 6;
  const confirmMatches =
    formData.confirmPassword.length > 0 &&
    formData.password === formData.confirmPassword;

  const passState = useMemo(
    () => ({
      name: formData.name,
      email: formData.email,
      issued: dispatchStatus === "success",
      steps: [
        { id: "name", num: "01", label: "NAME", done: nameDone },
        { id: "email", num: "02", label: "EMAIL", done: emailDone },
        { id: "key", num: "03", label: "KEY", done: passwordDone && confirmMatches },
      ],
    }),
    [formData.name, formData.email, dispatchStatus, nameDone, emailDone, passwordDone, confirmMatches]
  );

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    if (error) setError("");
    if (dispatchStatus === "error") {
      setDispatchStatus("idle");
    }
  };

  const handleDispatchComplete = useCallback(() => {
    navigate(roomDestination(location.search || window.location.search), { replace: true });
  }, [navigate, location.search]);

  const handleDispatchRewind = useCallback(() => {
    setDispatchStatus("idle");
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading || dispatchStatus === "success") return;
    setError("");

    if (!formData.name.trim()) {
      setError("Enter your name to create an account");
      return;
    }
    if (!formData.email.trim()) {
      setError("Enter your work email to continue");
      return;
    }
    if (formData.password !== formData.confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    if (formData.password.length < 6) {
      setError("Password must be at least 6 characters");
      return;
    }
    if (turnstileSiteKey && !turnstileToken) {
      setError("Complete the verification check before creating an account.");
      return;
    }

    setLoading(true);
    setDispatchStatus("pending");
    const result = await signup(
      formData.name,
      formData.email,
      formData.password,
      turnstileToken
    );
    if (result.success) {
      setDispatchStatus("success");
    } else {
      setError(result.error);
      setDispatchStatus("error");
      setLoading(false);
      if (turnstileSiteKey) {
        setTurnstileToken("");
        setTurnstileResetKey((k) => k + 1);
      }
    }
  };

  const handleGoogleSignup = () => {
    if (loading || googleLoading) return;
    if (!googleAvailable) {
      setError("Google sign-in is not configured on this server. Create an account with email and password instead.");
      return;
    }
    setError("");
    setGoogleLoading(true);
    window.location.assign(
      buildGoogleAuthUrl({ from: "signup", search: location.search || window.location.search })
    );
  };

  const nameInvalid = !!error && !formData.name.trim();
  const emailInvalid = !!error && !formData.email.trim();

  return (
    <AuthLayout
      signup
      onGoogle={handleGoogleSignup}
      googleLoading={googleLoading}
      googleAvailable={googleAvailable}
      loading={loading}
      error={error}
      passState={passState}
    >
      <form onSubmit={handleSubmit} noValidate className="vx-auth-form">
        <div className="vx-ledger-grid">
          <div className={`vx-ledger-cell${nameInvalid ? " is-invalid" : ""}`}>
            <div className="vx-ledger-cell-head">
              <label htmlFor="signup-name">
                <span className="vx-ledger-num">01</span> Your name
              </label>
              {nameDone && (
                <span className="vx-ledger-cell-done" aria-hidden="true">
                  <Check size={12} strokeWidth={3} />
                </span>
              )}
            </div>
            <input
              id="signup-name"
              type="text"
              name="name"
              autoComplete="name"
              value={formData.name}
              onChange={handleChange}
              aria-invalid={nameInvalid}
              required
              placeholder="Full name"
              className="vx-auth-input"
            />
          </div>

          <div className={`vx-ledger-cell${emailInvalid ? " is-invalid" : ""}`}>
            <div className="vx-ledger-cell-head">
              <label htmlFor="signup-email">
                <span className="vx-ledger-num">02</span> Work email
              </label>
              {emailDone && (
                <span className="vx-ledger-cell-done" aria-hidden="true">
                  <Check size={12} strokeWidth={3} />
                </span>
              )}
            </div>
            <input
              id="signup-email"
              type="email"
              name="email"
              autoComplete="email"
              value={formData.email}
              onChange={handleChange}
              aria-invalid={emailInvalid}
              required
              placeholder="email@example.com"
              className="vx-auth-input"
            />
          </div>

          <div className="vx-ledger-cell">
            <div className="vx-ledger-cell-head">
              <label htmlFor="signup-password">
                <span className="vx-ledger-num">03</span> Password
              </label>
              {passwordDone && (
                <span className="vx-ledger-cell-done" aria-hidden="true">
                  <Check size={12} strokeWidth={3} />
                </span>
              )}
            </div>
            <div className="vx-auth-input-wrap">
              <input
                id="signup-password"
                type={showPassword ? "text" : "password"}
                name="password"
                autoComplete="new-password"
                value={formData.password}
                onChange={handleChange}
                aria-describedby={strength ? "signup-pw-strength" : undefined}
                required
                placeholder="6+ characters"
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

          <div className="vx-ledger-cell">
            <div className="vx-ledger-cell-head">
              <label htmlFor="signup-confirm">
                <span className="vx-ledger-num">04</span> Confirm
              </label>
              {confirmMatches && (
                <span className="vx-ledger-cell-done" aria-hidden="true">
                  <Check size={12} strokeWidth={3} />
                </span>
              )}
            </div>
            <div className="vx-auth-input-wrap">
              <input
                id="signup-confirm"
                type={showConfirm ? "text" : "password"}
                name="confirmPassword"
                autoComplete="new-password"
                value={formData.confirmPassword}
                onChange={handleChange}
                required
                placeholder="Type again"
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

        {strength && (
          <div
            className={`vx-pw-strength is-${strength.tone}`}
            id="signup-pw-strength"
            aria-live="polite"
          >
            <div className="vx-pw-bars" aria-hidden="true">
              {[1, 2, 3, 4].map((step) => (
                <span
                  key={step}
                  className={step <= strength.level ? "is-filled" : ""}
                />
              ))}
            </div>
            <div className="vx-pw-meta">
              <strong>{strength.label}</strong>
              <span>{strength.hint}</span>
              {confirmMatches && (
                <em className="vx-pw-match">
                  <Check size={13} aria-hidden="true" /> Matched
                </em>
              )}
            </div>
          </div>
        )}

        {turnstileSiteKey && (
          <TurnstileWidget
            siteKey={turnstileSiteKey}
            action="signup"
            resetKey={turnstileResetKey}
            onToken={(token) => {
              setTurnstileToken(token);
              if (token && error) setError("");
            }}
            onExpire={() => setError("Verification expired. Please confirm again.")}
            onError={() => setError("Verification could not load. Reload the page and try again.")}
          />
        )}

        <div className="vx-ledger-action">
          <div className="vx-ledger-hint">
            <strong>Instant studio access</strong>
            <span>Starts a private workspace with board, code, and voice.</span>
          </div>

          <div className="vx-ledger-cta-wrap">
            <SignupDispatchButton
              status={dispatchStatus}
              disabled={googleLoading}
              label="Create account"
              pendingLabel="Opening your workspace…"
              endText="Workspace ready"
              srHint="Create studio account"
              ariaLabel="Create account - Create workspace account or Create studio account"
              onComplete={handleDispatchComplete}
              onRewind={handleDispatchRewind}
            />
          </div>
        </div>
      </form>
    </AuthLayout>
  );
}

export default Signup;
