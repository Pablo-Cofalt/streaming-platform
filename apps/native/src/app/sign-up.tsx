import {
  limits,
  normalizeEmail,
  validateEmail,
  validatePassword,
  validateProfileName,
} from "@streaming/domain";
import { router } from "expo-router";
import { useRef, useState } from "react";
import { useSession } from "@/session/session";
import { AuthLayout } from "@/ui/AuthLayout";
import { Banner } from "@/ui/Banner";
import { Button } from "@/ui/Button";
import { TextField, type TextFieldHandle } from "@/ui/TextField";
import { useSubmit } from "@/ui/useSubmit";

export default function SignUp() {
  const session = useSession();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [attempted, setAttempted] = useState(false);
  const { loading, error, run } = useSubmit();
  const emailRef = useRef<TextFieldHandle>(null);
  const passwordRef = useRef<TextFieldHandle>(null);

  const errors = {
    name: validateProfileName(name),
    email: validateEmail(email),
    password: validatePassword(password, email),
  };

  const submit = () => {
    setAttempted(true);
    if (errors.name || errors.email || errors.password) return;
    void run(() => session.signUp(normalizeEmail(email), password, name.trim()));
  };

  return (
    <AuthLayout title="Creá tu cuenta">
      <Banner message={error} />
      <TextField
        label="Tu nombre"
        value={name}
        onChangeText={setName}
        error={attempted ? errors.name : null}
        hint="Así se va a llamar tu perfil."
        autoCapitalize="words"
        autoComplete="given-name"
        maxLength={limits.profileName.max}
        returnKeyType="next"
        onSubmitEditing={() => emailRef.current?.focus()}
        submitBehavior="submit"
        preferredFocus
      />
      <TextField
        ref={emailRef}
        label="Email"
        value={email}
        onChangeText={setEmail}
        error={attempted ? errors.email : null}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="username"
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
        submitBehavior="submit"
      />
      <TextField
        ref={passwordRef}
        label="Contraseña"
        value={password}
        onChangeText={setPassword}
        error={attempted ? errors.password : null}
        hint={`Mínimo ${limits.password.min} caracteres. Una frase es más segura y fácil de recordar.`}
        password
        autoComplete="new-password"
        textContentType="newPassword"
        maxLength={limits.password.max}
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      <Button label="Crear cuenta" onPress={submit} loading={loading} testID="sign-up" />
      <Button label="Ya tengo cuenta" variant="ghost" onPress={() => router.back()} />
    </AuthLayout>
  );
}
