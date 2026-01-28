import { SignUp } from '@clerk/nextjs';

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string }>;
}) {
  const params = await searchParams;
  const plan = params.plan;

  const afterSignUpUrl = `/deploy${plan ? `?plan=${plan}` : ''}`;

  return (
    <div className="flex min-h-screen items-center justify-center">
      <SignUp afterSignUpUrl={afterSignUpUrl} />
    </div>
  );
}
