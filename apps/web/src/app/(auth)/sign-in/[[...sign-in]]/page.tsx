import { SignIn } from '@clerk/nextjs';

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string }>;
}) {
  const params = await searchParams;
  const plan = params.plan;

  const afterSignInUrl = `/deploy${plan ? `?plan=${plan}` : ''}`;

  return (
    <div className="flex min-h-screen items-center justify-center">
      <SignIn afterSignInUrl={afterSignInUrl} />
    </div>
  );
}
