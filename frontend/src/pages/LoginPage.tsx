import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthLayout } from '../components/AuthLayout';
import { FormFeedback } from '../components/FormFeedback';
import { InputField } from '../components/InputField';
import { useAuth } from '../context/AuthContext';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: string[] = [];
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) nextErrors.push('Valid email is required');
    if (!password) nextErrors.push('Password is required');
    setErrors(nextErrors);
    setServerError('');
    if (nextErrors.length) return;
    setBusy(true);
    try {
      await login(email.trim(), password);
      navigate('/', { replace: true });
    } catch (error) {
      setServerError(error instanceof Error ? error.message : 'Unable to sign in');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout>
      <h1 className="mb-6 text-2xl font-semibold">Sign In</h1>
      <form onSubmit={submit} noValidate className="space-y-4">
        <InputField label="Email" type="email" value={email} onChange={setEmail} />
        <InputField label="Password" type="password" value={password} onChange={setPassword} />
        <FormFeedback errors={errors} serverError={serverError} />
        <button type="submit" disabled={busy} className="w-full rounded-lg bg-indigo-500 px-4 py-2 font-semibold">Sign In</button>
      </form>
      <p className="mt-5 text-sm text-slate-400">New here? <Link className="text-indigo-300" to="/register">Create an account</Link></p>
    </AuthLayout>
  );
}
