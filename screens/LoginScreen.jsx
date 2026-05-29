import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  TouchableOpacity,
  Alert,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import PatternLock from '../components/PatternLock';

const PATTERN_KEY  = 'user_pattern';
const MODE_SET     = 'set';
const MODE_CONFIRM = 'confirm';
const MODE_LOGIN   = 'login';

export default function LoginScreen({ onLoginSuccess }) {
  const [mode, setMode]               = useState(MODE_LOGIN);
  const [tempPattern, setTempPattern] = useState(null);
  const [message, setMessage]         = useState('Dibuja tu patrón');
  const [feedbackColor, setFeedbackColor] = useState('#185FA5');
  const [failedAttempts, setFailedAttempts] = useState(0);
  const failedAttemptsRef = useRef(0);
  const [isLocked, setIsLocked] = useState(false);
  const isLockedRef = useRef(false);

  const modeRef       = useRef(MODE_LOGIN);
  const tempPatternRef = useRef(null);

  console.log('Modo actual:', mode);

  const updateMode = (newMode) => {
    modeRef.current = newMode;
    setMode(newMode);
  };

  useEffect(() => {
    checkExistingPattern();
  }, []);

  const checkExistingPattern = async () => {
    try {
      const saved = await AsyncStorage.getItem(PATTERN_KEY);
      console.log('Patrón existente al iniciar:', saved);
      if (saved) {
        updateMode(MODE_LOGIN);
        setMessage('Dibuja tu patrón de acceso');
      } else {
        updateMode(MODE_SET);
        setMessage('Crea tu patrón de acceso\n(mínimo 4 puntos)');
      }
    } catch(e) {
      console.log('Error:', e);
      updateMode(MODE_SET);
    }
  };

  const patternToString = (pattern) => pattern.join('-');

  const handlePatternComplete = async (pattern) => {
    if (isLockedRef.current) return; // bloquea si está en espera
    const patternStr = patternToString(pattern);
    console.log('Modo al completar patrón:', modeRef.current);
    console.log('Patrón dibujado:', patternStr);

    if (modeRef.current === MODE_SET) {
      tempPatternRef.current = patternStr;
      setTempPattern(patternStr);
      updateMode(MODE_CONFIRM);
      setMessage('Confirma tu patrón');
      setFeedbackColor('#185FA5');

    } else if (modeRef.current === MODE_CONFIRM) {
      const patternToCompare = tempPatternRef.current;
      console.log('Comparando con:', patternToCompare);
      console.log('Ingresado:', patternStr);
      console.log('¿Coinciden?', patternStr === patternToCompare);

      if (patternStr === patternToCompare) {
        await AsyncStorage.setItem(PATTERN_KEY, patternStr);
        console.log('Patrón guardado exitosamente:', patternStr);
        setFeedbackColor('#1D9E75');
        setMessage('Patrón guardado ✓');
        setTimeout(() => {
          updateMode(MODE_LOGIN);
          setMessage('Dibuja tu patrón de acceso');
          setFeedbackColor('#185FA5');
        }, 1000);
      } else {
        setFeedbackColor('#E24B4A');
        setMessage('Los patrones no coinciden\nIntenta de nuevo');
        setTimeout(() => {
          tempPatternRef.current = null;
          setTempPattern(null);
          updateMode(MODE_SET);
          setMessage('Crea tu patrón de acceso\n(mínimo 4 puntos)');
          setFeedbackColor('#185FA5');
        }, 1500);
      }

    } else if (modeRef.current === MODE_LOGIN) {
      const saved = await AsyncStorage.getItem(PATTERN_KEY);
      console.log('Patrón guardado:', saved);
      console.log('Patrón ingresado:', patternStr);
      console.log('¿Coinciden?', patternStr === saved);

      if (patternStr === saved) {
        setFeedbackColor('#1D9E75');
        setMessage('Acceso concedido ✓');
        setFailedAttempts(0);
        setTimeout(() => {
          onLoginSuccess();
        }, 500);
      } else {
        const newFails = failedAttemptsRef.current + 1;
        failedAttemptsRef.current = newFails;
        setFailedAttempts(newFails);
        setFeedbackColor('#E24B4A');
      if (newFails >= 3) {
        isLockedRef.current = true;
        setIsLocked(true);
        setMessage('Demasiados intentos\nEspera 10 segundos');
        setTimeout(() => {
          failedAttemptsRef.current = 0;
          isLockedRef.current = false;
          setIsLocked(false);
          setFailedAttempts(0);
          setMessage('Dibuja tu patrón de acceso');
          setFeedbackColor('#185FA5');
        }, 10000);
      } else {
      setMessage(`Patrón incorrecto\nIntento ${newFails} de 3`);
      setTimeout(() => {
        setMessage('Dibuja tu patrón de acceso');
        setFeedbackColor('#185FA5');
      }, 1500);
    }
  }
    }
  };

  const handleChangePattern = () => {
    Alert.alert(
      'Cambiar patrón',
      '¿Estás seguro que quieres cambiar tu patrón?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Sí, cambiar',
          onPress: async () => {
            await AsyncStorage.removeItem(PATTERN_KEY);
            tempPatternRef.current = null;
            failedAttemptsRef.current = 0;
            setTempPattern(null);
            updateMode(MODE_SET);
            setMessage('Crea tu nuevo patrón\n(mínimo 4 puntos)');
            setFeedbackColor('#185FA5');
            setFailedAttempts(0);
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor="#F2F2F7" />
      <View style={styles.container}>

        <View style={styles.header}>
          <Text style={styles.title}>Cámara Térmica</Text>
          <Text style={styles.subtitle}>
            {modeRef.current === MODE_SET     && 'Configurar acceso'}
            {modeRef.current === MODE_CONFIRM && 'Confirmar patrón'}
            {modeRef.current === MODE_LOGIN   && 'Autenticación'}
          </Text>
        </View>

        <Text style={[styles.message, { color: feedbackColor }]}>
          {message}
        </Text>

        <View style={styles.patternContainer}>
          <PatternLock
            onPatternComplete={handlePatternComplete}
            color={feedbackColor}
            disabled={isLocked}
          />
        </View>

        {modeRef.current === MODE_LOGIN && (
          <TouchableOpacity style={styles.changeBtn} onPress={handleChangePattern}>
            <Text style={styles.changeBtnText}>Cambiar patrón</Text>
          </TouchableOpacity>
        )}

      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#F2F2F7',
  },
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 24,
  },
  header: {
    alignItems: 'center',
    gap: 4,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    color: '#111',
  },
  subtitle: {
    fontSize: 14,
    color: '#888',
  },
  message: {
    fontSize: 15,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 22,
  },
  patternContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  changeBtn: {
    paddingVertical: 10,
    paddingHorizontal: 20,
  },
  changeBtnText: {
    fontSize: 13,
    color: '#AAA',
    textDecorationLine: 'underline',
  },
});