import { roomDestination } from "../utils/roomDestination";
import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import AuthLayout from "./AuthLayout";
import { requestGoogleAccessToken } from "../services/googleAuth";
import { ArrowRight, Check, Eye, EyeOff, Loader2 } from "lucide-react";

function Login() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { login, googleAuth } = useAuth();
  const [formData, setFormData] = useState({ email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(() => searchParams.get("error") || "");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const emailDone = /\S+@\S+\.\S+/.test(formData.email.trim());
  const passwordDone = formData.password.trim().length > 0;

  const passState = useMemo(
    () => ({
      name: formData.email.includes("@")
        ? formData.email.split("@")[0]
        : "",
      email: formData.email,
      steps: [
        { id: "email", num: "01", label: "EMAIL", done: emailDone },
        { id: "key", num: "02", label: "KEY", done: passwordDone },
      ],
    }),
    [formData.email, emailDone, passwordDone]
  );

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    if (error) setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading || googleLoading) return;
    setError("");
    if (!formData.email.trim() || !formData.password.trim()) {
      setError("Enter your work email and password to continue.");
      return;
    }
    setLoading(true);
    const result = await login(formData.email, formData.password);
    if (result.success) {
      navigate(roomDestination(window.location.search), { replace: true });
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
        navigate(roomDestination(window.location.search), { replace: true });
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
    <AuthLayout
      onGoogle={handleGoogleLogin}
      googleLoading={googleLoading}
      loading={loading}
      error={error}
      passState={passState}
    >
      <form onSubmit={handleSubmit} noValidate className="vx-auth-form">
        <div className="vx-ledger-grid">
          <div className={`vx-ledger-cell${error ? " is-invalid" : ""}`}>
            <div className="vx-ledger-cell-head">
              <label htmlFor="login-email">
                <span className="vx-ledger-num">01</span> Work email
              </label>
              {emailDone && (
                <span className="vx-ledger-cell-done" aria-hidden="true">
                  <Check size={12} strokeWidth={3} />
                </span>
              )}
            </div>
            <input
              id="login-email"
              type="email"
              name="email"
              autoComplete="email"
              value={formData.email}
              onChange={handleChange}
              aria-invalid={!!error}
              required
              placeholder="email@example.com"
              className="vx-auth-input"
            />
          </div>

          <div className={`vx-ledger-cell${error ? " is-invalid" : ""}`}>
            <div className="vx-ledger-cell-head">
              <label htmlFor="login-password">
                <span className="vx-ledger-num">02</span> Password
              </label>
              {passwordDone && (
                <span className="vx-ledger-cell-done" aria-hidden="true">
                  <Check size={12} strokeWidth={3} />
                </span>
              )}
            </div>
            <div className="vx-auth-input-wrap">
              <input
                id="login-password"
                type={showPassword ? "text" : "password"}
                name="password"
                autoComplete="current-password"
                value={formData.password}
                onChange={handleChange}
                aria-invalid={!!error}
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
        </div>

        <div className="vx-ledger-action">
          <div className="vx-ledger-hint">
            <strong>Return to workspace</strong>
            <span>Restores your recent rooms, boards, and code buffers.</span>
          </div>

          <div className="vx-ledger-cta-wrap">
            <button
              type="submit"
              disabled={loading}
              aria-label="Step inside to sign in to room"
              className="vx-auth-submit"
            >
              {loading ? (
                <>
                  <Loader2
                    className="vx-auth-spinner"
                    size={19}
                    aria-hidden="true"
                  />{" "}
                  Signing in…
                </>
              ) : (
                <>
                  Step inside <ArrowRight size={19} aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </AuthLayout>
  );
}

export default Login;
