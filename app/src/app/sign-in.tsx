import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { setName, showError, useAction } from '../api';
import { useAuth } from '../auth';
import { supabase } from '../supabase';
import { Btn, C, Field, T } from '../ui';

/** Email, then the emailed code, then a name. Signed-in people land on the name step. */
export default function SignIn() {
  const { uid, name } = useAuth();
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  const display = draft ?? name ?? '';
  const save = useAction(setName, () => router.back());

  const attempt = async (work: () => Promise<{ error: Error | null }>) => {
    setBusy(true);
    try {
      const { error } = await work();
      if (error) showError(error);
      return !error;
    } finally {
      setBusy(false);
    }
  };
  const send = async () => {
    const to = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(to)) return Alert.alert('Check your email address', 'It should look like you@example.com.');
    if (await attempt(() => supabase.auth.signInWithOtp({ email: to }))) setSentTo(to);
  };
  const verify = async () => {
    const done = await attempt(() => supabase.auth.verifyOtp({ email: sentTo, token: code.trim(), type: 'email' }));
    if (!done) return;
    const { data } = await supabase.auth.getUser();
    const { data: profile } = await supabase
      .from('profiles').select('display_name').eq('id', data.user?.id ?? '').maybeSingle();
    if (profile?.display_name) router.back();
  };

  return (
    <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets
      contentContainerStyle={{ padding: 24, gap: 16 }}>
      <StatusBar style="light" />
      <View style={{ alignItems: 'flex-end' }}>
        <Btn label="Close" color={C.light} onPress={() => router.back()} />
      </View>
      {uid ? (
        <>
          <T v="h1">What should we call you?</T>
          <Field label="Your name" hint="Everyone can see this. It does not have to be your full name."
            value={display} onChangeText={setDraft} maxLength={40} textContentType="nickname" autoFocus />
          <Btn label="Save name" busy={save.isPending} onPress={() =>
            display.trim().length < 2
              ? Alert.alert('A bit longer', 'Use at least two letters.')
              : save.mutate({ uid, name: display })} />
        </>
      ) : sentTo ? (
        <>
          <T v="h1">Check your email</T>
          <T>We sent a 6-digit code to {sentTo}.</T>
          <Field label="Code" value={code} onChangeText={setCode} keyboardType="number-pad"
            textContentType="oneTimeCode" autoComplete="one-time-code" maxLength={6} autoFocus />
          <Btn label="Sign in" busy={busy} onPress={verify} />
          <Btn label="Use a different email" color={C.light} onPress={() => { setSentTo(''); setCode(''); }} />
        </>
      ) : (
        <>
          <T v="h1">Join the kitchen</T>
          <T>No password. We email you a code each time you sign in.</T>
          <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address"
            autoCapitalize="none" autoCorrect={false} textContentType="emailAddress" autoComplete="email" autoFocus />
          <Btn label="Email me a code" busy={busy} onPress={send} />
          <T v="small">
            House rules: be kind, post food you really cooked, credit the cook you learned it from. We remove abusive
            posts and the people who make them. You must be 13 or older.
          </T>
        </>
      )}
    </ScrollView>
  );
}
