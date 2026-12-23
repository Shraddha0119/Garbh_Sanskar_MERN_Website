import React, { useEffect, useRef, useState } from 'react';
import FormInput from './FormInput';
import { strongPassword } from './AuthForm';
import { useI18n } from '../i18n';

/*
  The step after a 6-digit code was emailed.
  kind 'signup': the code finishes creating the account.
  kind 'reset': the code and a new password together change the password.
*/
export default function CodeForm({ verification, onSubmit, onResend, onChangeEmail, onLogin, loading, error, success }) {
  const { t } = useI18n();
  const { kind, email, resendAt } = verification;
  const reset = kind === 'reset';
  const [values, setValues] = useState({ code: '', password: '', confirmPassword: '' });
  const [errors, setErrors] = useState({});
  const [now, setNow] = useState(Date.now());
  const alertRef = useRef(null);
  const wait = Math.max(0, Math.ceil((resendAt - now) / 1000));

  useEffect(() => { document.getElementById('code')?.focus({ preventScroll: true }); }, []);
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= resendAt) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [resendAt]);
  useEffect(() => {
    if (error || success) alertRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [error, success]);

  const change = (e) => {
    const { name, value } = e.target;
    setValues((v) => ({ ...v, [name]: name === 'code' ? value.replace(/\D/g, '').slice(0, 6) : value }));
    setErrors((v) => ({ ...v, [name]: '' }));
  };
  function submit(e) {
    e.preventDefault();
    const x = {};
    if (values.code.length !== 6) x.code = 'Enter the 6-digit code from your email.';
    if (reset && !strongPassword(values.password)) x.password = 'Use 8+ characters, including uppercase, lowercase and a number (maximum 72 bytes).';
    if (reset && values.password !== values.confirmPassword) x.confirmPassword = 'Passwords do not match.';
    setErrors(x);
    const first = Object.keys(x)[0];
    if (first) document.getElementById(first)?.focus();
    else onSubmit(values);
  }
  async function resend() {
    setValues((v) => ({ ...v, code: '' }));
    await onResend();
    document.getElementById('code')?.focus({ preventScroll: true });
  }

  return <div className="auth-form-panel">
    <div className="auth-form-heading">
      <p className="auth-overline">✦ &nbsp; {t(reset ? 'WE’RE HERE TO HELP' : 'ONE LAST STEP')}</p>
      <h2>{t(reset ? 'Create a new password' : 'Verify your email')}</h2>
      <p>{t(reset ? 'If an account exists for this email, a 6-digit code is on its way to:' : 'We have sent a 6-digit code to:')} <strong className="code-email">{email}</strong> <button type="button" className="auth-inline" onClick={onChangeEmail}>{t('Change email')}</button></p>
    </div>
    <form noValidate onSubmit={submit}>
      <div className="code-field">
        <FormInput label={t('6-digit code')} name="code" value={values.code} onChange={change} error={t(errors.code)} inputMode="numeric" autoComplete="one-time-code" enterKeyHint={reset ? 'next' : 'go'} placeholder="••••••"/>
      </div>
      <p className="code-help">{t('The code works for 10 minutes. If you cannot see the email, check your spam folder.')}</p>
      {reset && <>
        {/* Lets a password manager save the new password against the right account. */}
        <input type="text" name="username" autoComplete="username" value={email} readOnly style={{ display: 'none' }}/>
        <FormInput label={t('New Password')} name="password" type="password" value={values.password} onChange={change} error={t(errors.password)} autoComplete="new-password" enterKeyHint="next" placeholder={t('Enter your password')}/>
        <FormInput label={t('Confirm Password')} name="confirmPassword" type="password" value={values.confirmPassword} onChange={change} error={t(errors.confirmPassword)} autoComplete="new-password" enterKeyHint="go" placeholder={t('Re-enter your password')}/>
      </>}
      {error && <p ref={alertRef} className="auth-alert" role="alert">{error}</p>}
      {success && !error && <p ref={alertRef} className="auth-success" role="status">{success}</p>}
      <button type="submit" className="auth-primary" disabled={loading}>{t(loading ? 'Please wait…' : reset ? 'Reset Password' : 'Verify and create account')} <span>→</span></button>
    </form>
    <p className="auth-switch">{t('Did not get the code?')} {wait > 0 ? <span className="code-wait">{t('Send again in {n} seconds', { n: wait })}</span> : <button type="button" onClick={resend} disabled={loading}>{t('Send again')}</button>}</p>
    <p className="auth-switch"><button type="button" onClick={onLogin}>← {t('Back to login')}</button></p>
  </div>;
}
