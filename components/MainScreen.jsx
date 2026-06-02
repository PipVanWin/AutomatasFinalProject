import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  SafeAreaView,
  TextInput,
  TouchableOpacity,
  Alert,
  StatusBar,
} from 'react-native';

import AutomataDiagram from './AutomataDiagram';
import ControlPanel    from './ControlPanel';
import HistoryLog      from './HistoryLog';
import { transition, INITIAL_STATE, STATE_INFO, isAccepted } from '../logic/automata';
import { APP_MESSAGES, ESP_MESSAGES } from '../constants/message';
import wsService from '../services/websocket';

export default function MainScreen({ patternAuthenticated = false, onSessionEnd, initialIp }) {

  const [currentState, setCurrentState] = useState(INITIAL_STATE);
  const [history, setHistory]           = useState([]);
  const [ip, setIp]                     = useState(initialIp || '192.168.1.100');
  const [connected, setConnected]       = useState(false);
  const [espStatus, setEspStatus]       = useState('Sin conexión');

  // Ref para leer el estado actual dentro de callbacks sin stale closure
  const currentStateRef = useRef(INITIAL_STATE);

  // ─── Listeners WebSocket ────────────────────────────────────────────────────
  useEffect(() => {
    const onConnection = ({ status }) => {
      const isConn = status === 'connected';
      setConnected(isConn);

      if (isConn) {
        setEspStatus('ESP32 conectado ✓');
        const state = currentStateRef.current;

        if (state === INITIAL_STATE && patternAuthenticated) {
          // Primera conexión: patrón ya validado en LoginScreen → q0 → q1
          setTimeout(() => handleInput(1), 300);
        } else if (state === 'q1' || state === 'q6') {
          // Reconexión mientras esperaba NFC (primer acceso o nuevo ciclo)
          // Re-enviar AUTH_OK para que el ESP32 vuelva a esperar tarjeta
          setTimeout(() => wsService.send(APP_MESSAGES.AUTH_OK), 300);
        }
        // q2 en adelante: sesión activa, no hacemos nada automático
      } else {
        setEspStatus('Desconectado — reconectando...');
      }
    };

    const onMessage = (msg) => {
      switch (msg) {

        case ESP_MESSAGES.CONNECTED:
          setEspStatus('ESP32 listo');
          break;

        // ── NFC ──────────────────────────────────────────────────────────────
        case ESP_MESSAGES.NFC_OK: {
          const state = currentStateRef.current;
          setEspStatus('Tarjeta NFC autorizada ✓');
          if (state === 'q1' || state === 'q6') {
            handleInput(1);  // q1→q2 (primer acceso) o q6→q2 (nuevo ciclo)
          }
          break;
        }
        case ESP_MESSAGES.NFC_WRONG:
          setEspStatus('Tarjeta NFC inválida ✗');
          handleInput(0);
          break;
        case ESP_MESSAGES.NFC_FAIL:
          setEspStatus('Bloqueado: 3 fallos NFC');
          handleInput(0);
          break;

        // ── Proceso ──────────────────────────────────────────────────────────
        case ESP_MESSAGES.OBJECT_DETECTED:
          setEspStatus('Objeto detectado — iniciando proceso');
          // q2 → q3: objeto detectado, arranca el ciclo
          if (currentStateRef.current === 'q2') handleInput(1);
          break;

        case ESP_MESSAGES.OBJECT_ENTERED:
          setEspStatus('Objeto dentro de la cámara UV');
          break;

        case ESP_MESSAGES.LED_DONE:
          setEspStatus('Curado UV completado');
          break;

        case ESP_MESSAGES.FAN_DONE:
          setEspStatus('Enfriamiento completado');
          break;

        case ESP_MESSAGES.OBJECT_EXTRACTED:
          // q3 → q5 (ciclo terminado) → esperar 2s → q6 (esperar NFC nuevo ciclo)
          setEspStatus('Objeto extraído — ciclo terminado ✓');
          if (currentStateRef.current === 'q3') {
            handleInput(1);  // q3 → q5
            setTimeout(() => {
              handleInput(1);  // q5 → q6 (listo para nuevo ciclo con tarjeta)
            }, 2000);
          }
          break;

        case ESP_MESSAGES.HARDWARE_ERROR:
          setEspStatus('Error de hardware ⚠');
          handleInput(0);
          break;

        default:
          setEspStatus(msg);
      }
    };

    const onError = () => {
      setEspStatus('Error de conexión ⚠');
      setConnected(false);
    };

    wsService.on('connection', onConnection);
    wsService.on('message',    onMessage);
    wsService.on('error',      onError);

    return () => {
      wsService.off('connection', onConnection);
      wsService.off('message',    onMessage);
      wsService.off('error',      onError);
    };
  }, []);

  // ─── Autómata ───────────────────────────────────────────────────────────────
  const handleInput = useCallback((symbol) => {
    setCurrentState(prev => {
      const next = transition(prev, symbol);
      if (next === null) {
        Alert.alert(
          'Transición no definida',
          `No existe transición desde ${prev} con símbolo ${symbol} (Ø)`
        );
        return prev;
      }
      currentStateRef.current = next;
      const entry = {
        from: prev,
        symbol,
        to: next,
        timestamp: new Date().toLocaleTimeString(),
      };
      setHistory(h => [entry, ...h]);
      notifyESP32(next);
      return next;
    });
  }, []);

  // Qué le avisamos al ESP32 según el estado nuevo del autómata
  const notifyESP32 = (state) => {
    switch (state) {
      case 'q1': wsService.send(APP_MESSAGES.AUTH_OK);         break; // patrón ok → ESP espera NFC
      case 'q2': wsService.send(APP_MESSAGES.AUTH_OK);         break; // acceso concedido → ESP acepta objetos
      case 'q3': wsService.send(APP_MESSAGES.OPERATION_START); break; // proceso activo
      case 'q4': wsService.send(APP_MESSAGES.SESSION_ERROR);   break; // error
      case 'q5': break;                                                // transitorio, no enviamos nada
      case 'q6': wsService.send(APP_MESSAGES.AUTH_OK);         break; // nuevo ciclo → ESP espera NFC
      case 'q0': wsService.send(APP_MESSAGES.AUTH_FAIL);       break; // bloqueado
    }
  };

  const handleReset = () => {
    currentStateRef.current = INITIAL_STATE;
    setCurrentState(INITIAL_STATE);
    setHistory([]);
    wsService.send(APP_MESSAGES.AUTH_FAIL);
  };

  // ─── Conexión ───────────────────────────────────────────────────────────────
  const handleConnect = () => {
    if (!ip.trim()) { Alert.alert('Error', 'Ingresa la IP del ESP32'); return; }
    setEspStatus('Conectando...');
    wsService.connect(ip.trim());
  };

  const handleDisconnect = () => {
    wsService.disconnect();
    setConnected(false);
    setEspStatus('Desconectado');
    // Regresa al login conservando la IP para no escribirla de nuevo
    if (onSessionEnd) onSessionEnd(ip);
  };

  // ─── Render ─────────────────────────────────────────────────────────────────
  const stateInfo = STATE_INFO[currentState];

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor="#F2F2F7" />

      {/* KeyboardAvoidingView sube la pantalla cuando aparece el teclado,
          para que el input de IP nunca quede tapado */}
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 24}
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >

          <View style={styles.header}>
            <Text style={styles.headerTitle}>Cámara Térmica</Text>
            <Text style={styles.headerSub}>Autómata de autenticación</Text>
          </View>

          {/* Estado actual */}
          <View style={[styles.card, styles.statusCard]}>
            <View style={[styles.stateBadge, { backgroundColor: stateInfo.color + '22' }]}>
              <Text style={[styles.stateBadgeText, { color: stateInfo.color }]}>{currentState}</Text>
            </View>
            <View style={styles.stateInfo}>
              <Text style={styles.stateLabel}>{stateInfo.label}</Text>
              <Text style={styles.stateDesc}>{stateInfo.description}</Text>
            </View>
            {isAccepted(currentState) && (
              <Text style={styles.acceptedBadge}>✓ Aceptado</Text>
            )}
          </View>

          {/* Banner visible cuando espera NFC para nuevo ciclo */}
          {currentState === 'q6' && (
            <View style={styles.nfcBanner}>
              <Text style={styles.nfcBannerIcon}>📡</Text>
              <View style={styles.nfcBannerText}>
                <Text style={styles.nfcBannerTitle}>Listo para nuevo ciclo</Text>
                <Text style={styles.nfcBannerDesc}>Acerca la tarjeta NFC al lector para iniciar</Text>
              </View>
            </View>
          )}

          {/* Diagrama */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Diagrama de transición</Text>
            <AutomataDiagram currentState={currentState} />
          </View>

          <ControlPanel
            currentState={currentState}
            onInput={handleInput}
            onReset={handleReset}
            disabled={false}
          />

          {/* Conexión ESP32 */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Conexión ESP32</Text>
            <View style={styles.connStatus}>
              <View style={[styles.connDot, { backgroundColor: connected ? '#1D9E75' : '#CCCCCC' }]} />
              <Text style={styles.connStatusText}>{espStatus}</Text>
            </View>

            {!connected ? (
              <View style={styles.connRow}>
                <TextInput
                  style={styles.ipInput}
                  value={ip}
                  onChangeText={setIp}
                  placeholder="192.168.1.100"
                  keyboardType="decimal-pad"
                  placeholderTextColor="#AAA"
                  returnKeyType="done"
                  onSubmitEditing={handleConnect}
                />
                <TouchableOpacity style={styles.connBtn} onPress={handleConnect} activeOpacity={0.8}>
                  <Text style={styles.connBtnText}>Conectar</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity style={styles.disconnBtn} onPress={handleDisconnect} activeOpacity={0.8}>
                <Text style={styles.disconnBtnText}>Desconectar sesión</Text>
              </TouchableOpacity>
            )}
          </View>

          <HistoryLog history={history} />
          <View style={{ height: 32 }} />

        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:           { flex: 1, backgroundColor: '#F2F2F7' },
  flex:           { flex: 1 },
  scroll:         { flex: 1 },
  content:        { padding: 16, gap: 12 },
  header:         { paddingVertical: 8 },
  headerTitle:    { fontSize: 22, fontWeight: '700', color: '#111' },
  headerSub:      { fontSize: 13, color: '#888', marginTop: 2 },
  card:           { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, gap: 10 },
  cardTitle:      { fontSize: 14, fontWeight: '600', color: '#111' },
  statusCard:     { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stateBadge:     { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  stateBadgeText: { fontSize: 14, fontWeight: '700' },
  stateInfo:      { flex: 1 },
  stateLabel:     { fontSize: 15, fontWeight: '600', color: '#111' },
  stateDesc:      { fontSize: 12, color: '#777', marginTop: 2 },
  acceptedBadge:  { fontSize: 11, fontWeight: '600', color: '#1D9E75', backgroundColor: '#E8F8F2', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  nfcBanner:      { backgroundColor: '#EBF4FF', borderRadius: 16, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: '#185FA522' },
  nfcBannerIcon:  { fontSize: 28 },
  nfcBannerText:  { flex: 1 },
  nfcBannerTitle: { fontSize: 14, fontWeight: '700', color: '#185FA5' },
  nfcBannerDesc:  { fontSize: 12, color: '#185FA5', marginTop: 2, opacity: 0.8 },
  connStatus:     { flexDirection: 'row', alignItems: 'center', gap: 8 },
  connDot:        { width: 10, height: 10, borderRadius: 5 },
  connStatusText: { fontSize: 13, color: '#555', flex: 1 },
  connRow:        { flexDirection: 'row', gap: 8 },
  ipInput:        { flex: 1, borderWidth: 1, borderColor: '#DDD', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: '#111', backgroundColor: '#FAFAFA' },
  connBtn:        { backgroundColor: '#185FA5', borderRadius: 10, paddingHorizontal: 16, paddingVertical: 10, justifyContent: 'center' },
  connBtnText:    { color: '#FFF', fontSize: 13, fontWeight: '600' },
  disconnBtn:     { borderWidth: 1, borderColor: '#E24B4A', borderRadius: 10, paddingVertical: 10, alignItems: 'center' },
  disconnBtnText: { color: '#E24B4A', fontSize: 13, fontWeight: '600' },
});
