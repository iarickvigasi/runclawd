import { currentUser, UserButton } from '@shikigami/auth/nextjs';
import { redirect } from 'next/navigation';

export default async function DashboardPage() {
  const user = await currentUser();
  if (!user) redirect('/unauthorized');

  const name = user.firstName || user.emailAddresses[0]?.emailAddress || 'User';
  const email = user.emailAddresses[0]?.emailAddress || '';

  return (
    <main style={{ padding: '2rem', maxWidth: '600px', margin: '0 auto' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <h1>Welcome, {name}</h1>
        <UserButton afterSignOutUrl="/" />
      </div>
      <p>Email: {email}</p>
      <p style={{ color: '#666', marginTop: '2rem' }}>
        This is a stub home page. The real chat interface will replace this in
        Phase 3.
      </p>
    </main>
  );
}
