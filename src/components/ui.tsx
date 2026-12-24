import type { ReactNode } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, TextInput, type TextInputProps, View } from 'react-native';

export const C = {
  fondo: '#F6F7F9', tarjeta: '#FFFFFF', texto: '#1B2430', suave: '#5C6878', borde: '#DDE2E9',
  primario: '#0B6E99', primarioSuave: '#E2F1F7', error: '#B3261E', errorSuave: '#FCEBEA',
  aviso: '#7A4F00', avisoSuave: '#FFF3D6',
};

export function Boton(p: { titulo: string; onPress: () => void; tipo?: 'lleno' | 'borde'; ocupado?: boolean }) {
  const lleno = p.tipo !== 'borde';
  return (
    <Pressable
      accessibilityRole="button" disabled={p.ocupado} onPress={p.onPress}
      style={({ pressed }) => [s.boton, lleno ? s.botonLleno : s.botonBorde, (pressed || p.ocupado) && { opacity: 0.6 }]}>
      {p.ocupado ? <ActivityIndicator color={lleno ? '#fff' : C.primario} />
        : <Text style={[s.botonTexto, { color: lleno ? '#fff' : C.primario }]}>{p.titulo}</Text>}
    </Pressable>
  );
}

export function Chip(p: { titulo: string; activo: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: p.activo }} onPress={p.onPress}
      style={[s.chip, p.activo && { backgroundColor: C.primario, borderColor: C.primario }]}>
      <Text style={{ color: p.activo ? '#fff' : C.texto, fontSize: 15 }}>{p.titulo}</Text>
    </Pressable>
  );
}

export function Campo({ etiqueta, ayuda, style, ...props }: TextInputProps & { etiqueta: string; ayuda?: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.etiqueta}>{etiqueta}</Text>
      <TextInput accessibilityLabel={etiqueta} placeholderTextColor={C.suave} style={[s.campo, style]} {...props} />
      {!!ayuda && <Text style={s.suave}>{ayuda}</Text>}
    </View>
  );
}

export function Aviso({ children, tipo = 'aviso' }: { children: ReactNode; tipo?: 'aviso' | 'error' }) {
  const e = tipo === 'error';
  return (
    <View accessibilityRole="alert" style={[s.aviso, { backgroundColor: e ? C.errorSuave : C.avisoSuave }]}>
      <Text style={{ color: e ? C.error : C.aviso, fontSize: 14, lineHeight: 20 }}>{children}</Text>
    </View>
  );
}

export const s = StyleSheet.create({
  pantalla: { padding: 16, gap: 16, width: '100%', maxWidth: 640, alignSelf: 'center' },
  tarjeta: { backgroundColor: C.tarjeta, borderRadius: 12, borderWidth: 1, borderColor: C.borde, padding: 14 },
  titulo: { fontSize: 22, fontWeight: '700', color: C.texto },
  subtitulo: { fontSize: 17, fontWeight: '600', color: C.texto },
  texto: { fontSize: 16, lineHeight: 23, color: C.texto },
  suave: { fontSize: 14, lineHeight: 19, color: C.suave },
  etiqueta: { fontSize: 15, fontWeight: '600', color: C.texto },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  entre: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: C.borde, backgroundColor: C.tarjeta, borderRadius: 22, paddingHorizontal: 14, minHeight: 44, justifyContent: 'center' },
  boton: { minHeight: 50, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  botonLleno: { backgroundColor: C.primario },
  botonBorde: { borderWidth: 1.5, borderColor: C.primario, backgroundColor: C.tarjeta },
  botonTexto: { fontSize: 16, fontWeight: '600' },
  campo: {
    borderWidth: 1, borderColor: C.borde, borderRadius: 10, backgroundColor: C.tarjeta, color: C.texto,
    paddingHorizontal: 12, paddingVertical: Platform.OS === 'ios' ? 13 : 10, fontSize: 16, minHeight: 48,
  },
  aviso: { padding: 12, borderRadius: 10 },
});
