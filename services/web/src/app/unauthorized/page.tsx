import Link from 'next/link';

export default function UnauthorizedPage() {
  return (
    <main
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '100vh',
      }}
    >
      <h1>Not Authorized</h1>
      <p>You must be signed in to access this page.</p>
      <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
        <Link href="/sign-in">Sign In</Link>
        <Link href="/">Back to Home</Link>
      </div>
    </main>
  );
}
