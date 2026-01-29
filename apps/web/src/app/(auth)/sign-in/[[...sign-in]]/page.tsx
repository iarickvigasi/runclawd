import { SignIn } from '@clerk/nextjs';

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string }>;
}) {
  const params = await searchParams;
  const plan = params.plan;

  const redirectUrl = `/deploy${plan ? `?plan=${plan}` : ''}`;

  return (
    <div className="flex min-h-screen items-center justify-center">
      <SignIn fallbackRedirectUrl={redirectUrl} />
    </div>
  );
}
