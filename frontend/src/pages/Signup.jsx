import AuthForm from "../components/AuthForm.jsx";
import useSession from "../useSession.js";

export default function Signup() {
  const { signUp } = useSession();

  return <AuthForm mode="signup" onSubmit={(name, email, password, role) => signUp(name, email, password, role)} />;
}
