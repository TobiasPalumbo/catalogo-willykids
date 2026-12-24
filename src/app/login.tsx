import { useState } from 'react';
import { Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Formulario } from '@/components/Formulario';
import { Aviso, Boton, Campo, s } from '@/components/ui';
import { supabase } from '@/lib/supabase';

export default function Login() {
  const [email, setEmail] = useState('');
  const [clave, setClave] = useState('');
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);

  async function entrar() {
    if (!supabase) return;
    setOcupado(true);
    setError('');
    const { error: e } = await supabase.auth.signInWithPassword({ email: email.trim(), password: clave });
    if (e) setError(e.code === 'invalid_credentials' ? 'Email o contraseña incorrectos' : `No se pudo entrar: ${e.message}`);
    setOcupado(false);
  }

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <Formulario>
        <Text style={[s.titulo, { marginTop: 48, fontSize: 28 }]}>WillyKids</Text>
        <Campo etiqueta="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
        <Campo etiqueta="Contraseña" value={clave} onChangeText={setClave} secureTextEntry autoComplete="current-password" onSubmitEditing={entrar} />
        {!!error && <Aviso tipo="error">{error}</Aviso>}
        <Boton titulo="Entrar" onPress={entrar} ocupado={ocupado} />
      </Formulario>
    </SafeAreaView>
  );
}
