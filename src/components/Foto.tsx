import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { View, type DimensionValue } from 'react-native';

import { C } from './ui';

export function Foto({ url, ancho, alto, icono }: { url: string | null; ancho: DimensionValue; alto: number; icono: number }) {
  return (
    <View style={{ width: ancho, height: alto, borderRadius: 10, overflow: 'hidden', backgroundColor: C.primarioSuave, alignItems: 'center', justifyContent: 'center' }}>
      {url ? <Image source={url} style={{ width: '100%', height: '100%' }} contentFit="contain" transition={150} />
        : <Ionicons name="image-outline" size={icono} color={C.primario} />}
    </View>
  );
}
