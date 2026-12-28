import { roomDestination } from "../utils/roomDestination";
import { useCallback, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import AuthLayout from "./AuthLayout";
import SignupDispatchButton from "../components/SignupDispatchButton";
import { requestGoogleAccessToken } from "../services/googleAuth";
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

  const strength = useMemo(
    () => evaluatePasswordStrength(formData.password),
    [formData.password]
  );

  const confirmMatches =
    formData.confirmPassword.length > 0 &&
    formData.password === formData.confirmPassword;

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    if (error) setError("");
    if (dispatchStatus === "error") {
      setDispatchStatus("idle");
    }
  };

  const handleDispatchComplete = useCallback(() => {
    navigate(roomDestination(window.location.search), { replace: true });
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
        navigate(roomDestination(window.location.search), { replace: true });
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
    <AuthLayout signup onGoogle={handleGoogleSignup}
      googleLoading={googleLoading} loading={loading} error={error}>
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
            aria-invalid={!!error && !formData.name.trim()}
            required
            placeholder="Full name"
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
            aria-invalid={!!error && !formData.email.trim()}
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
          <div className={`vx-pw-strength is-${strength.tone}`} id="signup-pw-strength" aria-live="polite">
            <div className="vx-pw-bars" aria-hidden="true">
              {[1, 2, 3, 4].map((step) => (
                <span key={step} className={step <= strength.level ? "is-filled" : ""} />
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
      </form>
    </AuthLayout>
  );
}

export default Signup;
