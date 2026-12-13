import { normalizeEmail, validateEmail } from "@streaming/domain";
import { router } from "expo-router";
import { useRef, useState } from "react";
import { useSession } from "@/session/session";
import { AuthLayout } from "@/ui/AuthLayout";
import { Banner } from "@/ui/Banner";
import { Button } from "@/ui/Button";
import { TextField, type TextFieldHandle } from "@/ui/TextField";
import { useSubmit } from "@/ui/useSubmit";

export default function SignIn() {
  const session = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  // Errors appear after the first attempt, then update as the user types.
  const [attempted, setAttempted] = useState(false);
  const { loading, error, run } = useSubmit();
  const passwordRef = useRef<TextFieldHandle>(null);

  const emailError = attempted ? validateEmail(email) : null;
  const passwordError = attempted && !password ? "Ingresá tu contraseña." : null;
  const expired = session.status === "signed-out" && session.reason === "expired";

  const submit = () => {
    setAttempted(true);
    if (validateEmail(email) || !password) return;
    void run(() => session.signIn(normalizeEmail(email), password));
  };

  return (
    <AuthLayout title="Iniciá sesión">
      <Banner message={error ?? (expired ? "Tu sesión terminó. Volvé a iniciar sesión." : null)} />
      <TextField
        label="Email"
        value={email}
        onChangeText={setEmail}
        error={emailError}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="username"
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
        submitBehavior="submit"
        preferredFocus
      />
      <TextField
        ref={passwordRef}
        label="Contraseña"
        value={password}
        onChangeText={setPassword}
        error={passwordError}
        password
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      <Button label="Ingresar" onPress={submit} loading={loading} testID="sign-in" />
      <Button
        label="¿No tenés cuenta? Creá una"
        variant="ghost"
        onPress={() => router.push("/sign-up")}
      />
    </AuthLayout>
  );
}
