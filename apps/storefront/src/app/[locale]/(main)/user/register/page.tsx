import { redirect } from 'next/navigation';

// Old address: the account sign-up lives at /register.
export default function Page() {
  redirect('/register');
}
