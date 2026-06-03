import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View, Text, ScrollView, KeyboardAvoidingView, Platform,
  StyleSheet, SafeAreaView, TextInput, TouchableOpacity, Alert, StatusBar,
} from 'react-native';

import AutomataDiagram from './AutomataDiagram';
import ControlPanel    from './ControlPanel';
import HistoryLog      from './HistoryLog';
import { transition, INITIAL_STATE, STATE_INFO, isAccepted } from '../logic/automata';
import { APP_MESSAGES, ESP_MESSAGES } from '../constants/message';
import wsService from '../services/websocket';

// ── Firebase ──────────────────────────────────────────────────────────────────
import {
  startSession,
  logAccessAttempt,
  logStateTransition,
} from '../services/firebaseLogger';

// Mapa de estados del autómata a descripciones legibles para los reportes
const STATE_EVENTS = {
  q0: 'Sistema bloqueado — esperando autenticación',
  q1: 'Patrón correcto — esperando tarjeta NFC',
  q2: 'Autenticación completa — sistema listo para recibir objeto',
  q3: 'Objeto detectado — proceso de curado UV activo',
  q4: 'Error de sesión — se requiere reinicio',
  q5: 'Ciclo de curado completado',
  q6: 'Listo para nuevo ciclo — esperando tarjeta NFC',
};

// Mapa de mensajes ESP32 a descripciones de sensor para los logs
const SENSOR_DESCRIPTIONS = {
  [ESP_MESSAGES.OBJECT_DETECTED]: 'Sensor ultrasónico: objeto a menos de 10 cm',
  [ESP_MESSAGES.OBJECT_ENTERED]:  'Banda transportadora: objeto en cámara UV',
  [ESP_MESSAGES.LED_DONE]:        'Temporizador UV: 3 minutos completados',
  [ESP_MESSAGES.FAN_DONE]:        'Temporizador ventilación: enfriamiento completado',
  [ESP_MESSAGES.OBJECT_EXTRACTED]:'Banda transportadora: objeto expulsado',
  [ESP_MESSAGES.NFC_OK]:          'Lector NFC RC522: tarjeta autorizada',
  [ESP_MESSAGES.NFC_WRONG]:       'Lector NFC RC522: UID no autorizado',
  [ESP_MESSAGES.NFC_FAIL]:        'Lector NFC RC522: 3 intentos fallidos — bloqueado',
};

export default function MainScreen({
  patternAuthenticated = false,
  onSessionEnd,
  initialIp,
  onOpenReports,
  // Props de estado restaurado (persisten al volver desde Reportes)
  restoredState,
  restoredHistory,
  restoredConnected,
  restoredEspStatus,
}) {

  const [currentState, setCurrentState] = useState(restoredState || INITIAL_STATE);
  const [history, setHistory]           = useState(restoredHistory || []);
  const [ip, setIp]                     = useState(initialIp || '192.168.1.100');
  const [connected, setConnected]       = useState(restoredConnected || false);
  const [espStatus, setEspStatus]       = useState(restoredEspStatus || 'Sin conexión');

  const currentStateRef   = useRef(restoredState || INITIAL_STATE);
  // Guardamos el último evento NFC para combinar patrón + NFC en un solo log de acceso
  const lastPatternResult = useRef(patternAuthenticated ? 'Exitoso' : 'Fallido');

  // ── Iniciar sesión Firebase al montar ────────────────────────────────────────
  useEffect(() => {
    // Solo iniciamos una nueva sesión Firebase si es un arranque fresco (no restaurado desde Reportes)
    if (!restoredState) {
      startSession('usuario_nfc');
      logStateTransition({
        fromState:  'INICIO',
        toState:    'q0',
        event:      'Aplicación iniciada',
        sensorData: null,
      });
    }
  }, []);

  // ── Listeners WebSocket ──────────────────────────────────────────────────────
  useEffect(() => {
    const onConnection = ({ status }) => {
      const isConn = status === 'connected';
      setConnected(isConn);

      if (isConn) {
        setEspStatus('ESP32 conectado ✓');
        const state = currentStateRef.current;
        if (state === INITIAL_STATE && patternAuthenticated) {
          setTimeout(() => handleInput(1), 300);
        } else if (state === 'q1' || state === 'q6') {
          setTimeout(() => wsService.send(APP_MESSAGES.AUTH_OK), 300);
        }
      } else {
        setEspStatus('Desconectado — reconectando...');
      }
    };

    const onMessage = (msg) => {
      switch (msg) {

        case ESP_MESSAGES.CONNECTED:
          setEspStatus('ESP32 listo');
          break;

        // ── NFC ────────────────────────────────────────────────────────────────
        case ESP_MESSAGES.NFC_OK: {
          const state = currentStateRef.current;
          setEspStatus('Tarjeta NFC autorizada ✓');

          // ▶ LOG ACCESO: patrón OK + NFC OK → Aceptado
          logAccessAttempt({
            patternResult: lastPatternResult.current,
            nfcResult:     'Exitoso',
            finalState:    'Aceptado',
            automataState: state,
            sensorData:    SENSOR_DESCRIPTIONS[ESP_MESSAGES.NFC_OK],
          });

          if (state === 'q1' || state === 'q6') handleInput(1);
          break;
        }

        case ESP_MESSAGES.NFC_WRONG:
          setEspStatus('Tarjeta NFC inválida ✗');

          // ▶ LOG ACCESO: patrón OK + NFC incorrecto → Denegado (intento)
          logAccessAttempt({
            patternResult: lastPatternResult.current,
            nfcResult:     'Fallido',
            finalState:    'Denegado',
            automataState: currentStateRef.current,
            sensorData:    SENSOR_DESCRIPTIONS[ESP_MESSAGES.NFC_WRONG],
          });

          handleInput(0);
          break;

        case ESP_MESSAGES.NFC_FAIL:
          setEspStatus('Bloqueado: 3 fallos NFC');

          // ▶ LOG ACCESO: bloqueado por 3 intentos
          logAccessAttempt({
            patternResult: lastPatternResult.current,
            nfcResult:     'Bloqueado (3 fallos)',
            finalState:    'Denegado',
            automataState: currentStateRef.current,
            sensorData:    SENSOR_DESCRIPTIONS[ESP_MESSAGES.NFC_FAIL],
          });

          handleInput(0);
          break;

        // ── Proceso ────────────────────────────────────────────────────────────
        case ESP_MESSAGES.OBJECT_DETECTED:
          setEspStatus('Objeto detectado — iniciando proceso');
          if (currentStateRef.current === 'q2') handleInput(1);
          break;

        case ESP_MESSAGES.OBJECT_ENTERED:
          setEspStatus('Objeto dentro de la cámara UV');
          // Log informativo de sensor, sin cambio de estado en el autómata de la app
          logStateTransition({
            fromState:  currentStateRef.current,
            toState:    currentStateRef.current,
            event:      'Objeto entró a la cámara UV',
            sensorData: SENSOR_DESCRIPTIONS[ESP_MESSAGES.OBJECT_ENTERED],
          });
          break;

        case ESP_MESSAGES.LED_DONE:
          setEspStatus('Curado UV completado');
          logStateTransition({
            fromState:  currentStateRef.current,
            toState:    currentStateRef.current,
            event:      'Curado UV completado (3 min)',
            sensorData: SENSOR_DESCRIPTIONS[ESP_MESSAGES.LED_DONE],
          });
          break;

        case ESP_MESSAGES.FAN_DONE:
          setEspStatus('Enfriamiento completado');
          logStateTransition({
            fromState:  currentStateRef.current,
            toState:    currentStateRef.current,
            event:      'Ventilación completada (3 min)',
            sensorData: SENSOR_DESCRIPTIONS[ESP_MESSAGES.FAN_DONE],
          });
          break;

        case ESP_MESSAGES.OBJECT_EXTRACTED:
          setEspStatus('Objeto extraído — ciclo terminado ✓');
          if (currentStateRef.current === 'q3') {
            handleInput(1);  // q3 → q5
            setTimeout(() => handleInput(1), 2000);  // q5 → q6
          }
          break;

        case ESP_MESSAGES.HARDWARE_ERROR:
          setEspStatus('Error de hardware ⚠');
          logStateTransition({
            fromState:    currentStateRef.current,
            toState:      'q4',
            event:        'Error de hardware detectado',
            alertType:    'ERROR',
            alertMessage: 'El ESP32 reportó un error de hardware',
          });
          handleInput(0);
          break;

        default:
          setEspStatus(msg);
      }
    };

    const onError = () => {
      setEspStatus('Error de conexión ⚠');
      setConnected(false);
      logStateTransition({
        fromState:    currentStateRef.current,
        toState:      currentStateRef.current,
        event:        'Error de conexión WebSocket',
        alertType:    'WARNING',
        alertMessage: 'Se perdió la conexión con el ESP32',
      });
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

  // ── Autómata + Log de transición ─────────────────────────────────────────────
  const handleInput = useCallback((symbol) => {
    setCurrentState(prev => {
      const next = transition(prev, symbol);
      if (next === null) {
        Alert.alert('Transición no definida', `No existe transición desde ${prev} con símbolo ${symbol}`);
        return prev;
      }

      currentStateRef.current = next;

      const entry = {
        from:      prev,
        symbol,
        to:        next,
        timestamp: new Date().toLocaleTimeString(),
      };
      setHistory(h => [entry, ...h]);

      // ▶ LOG TRANSICIÓN en Firestore
      logStateTransition({
        fromState:  prev,
        toState:    next,
        event:      STATE_EVENTS[next] || `Transición ${prev} → ${next}`,
        sensorData: null,
        alertType:  next === 'q4' ? 'ERROR' : null,
        alertMessage: next === 'q4' ? 'El sistema entró en estado de error' : null,
      });

      notifyESP32(next);
      return next;
    });
  }, []);

  const notifyESP32 = (state) => {
    switch (state) {
      case 'q1': wsService.send(APP_MESSAGES.AUTH_OK);         break;
      case 'q2': wsService.send(APP_MESSAGES.AUTH_OK);         break;
      case 'q3': wsService.send(APP_MESSAGES.OPERATION_START); break;
      case 'q4': wsService.send(APP_MESSAGES.SESSION_ERROR);   break;
      case 'q6': wsService.send(APP_MESSAGES.AUTH_OK);         break;
      case 'q0': wsService.send(APP_MESSAGES.AUTH_FAIL);       break;
    }
  };

  const handleReset = () => {
    logStateTransition({
      fromState:  currentStateRef.current,
      toState:    INITIAL_STATE,
      event:      'Reset manual del sistema',
      alertType:  'INFO',
      alertMessage: 'El operador reinició el autómata manualmente',
    });
    currentStateRef.current = INITIAL_STATE;
    setCurrentState(INITIAL_STATE);
    setHistory([]);
    wsService.send(APP_MESSAGES.AUTH_FAIL);
  };

  // ── Conexión ──────────────────────────────────────────────────────────────────
  const handleConnect = () => {
    if (!ip.trim()) { Alert.alert('Error', 'Ingresa la IP del ESP32'); return; }
    setEspStatus('Conectando...');
    wsService.connect(ip.trim());
  };

  const handleDisconnect = () => {
    logStateTransition({
      fromState:   currentStateRef.current,
      toState:     'SESION_CERRADA',
      event:       'Sesión cerrada por el operador',
      alertType:   'INFO',
      alertMessage: 'El operador cerró la sesión manualmente',
    });
    wsService.disconnect();
    setConnected(false);
    setEspStatus('Desconectado');
    if (onSessionEnd) onSessionEnd(ip);
  };

  // ── Render ─────────────────────────────────────────────────────────────────────
  const stateInfo = STATE_INFO[currentState];

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor="#F2F2F7" />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 24}
      >
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

          <View style={styles.header}>
            <Text style={styles.headerTitle}>Cámara Térmica</Text>
            <Text style={styles.headerSub}>Autómata de autenticación</Text>
          </View>

          {/* Botón Ver Reportes — justo después del header */}
          <TouchableOpacity
            style={styles.reportsBtn}
            onPress={() => onOpenReports && onOpenReports({
              currentState,
              history,
              connected,
              espStatus,
              ip,
            })}
            activeOpacity={0.8}
          >
            <Text style={styles.reportsBtnText}>Ver Reportes</Text>
          </TouchableOpacity>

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

          {currentState === 'q6' && (
            <View style={styles.nfcBanner}>
              <Text style={styles.nfcBannerIcon}>📡</Text>
              <View style={styles.nfcBannerText}>
                <Text style={styles.nfcBannerTitle}>Listo para nuevo ciclo</Text>
                <Text style={styles.nfcBannerDesc}>Acerca la tarjeta NFC al lector para iniciar</Text>
              </View>
            </View>
          )}

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Diagrama de transición</Text>
            <AutomataDiagram currentState={currentState} />
          </View>

          <ControlPanel currentState={currentState} onInput={handleInput}
            onReset={handleReset} disabled={false} />

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Conexión ESP32</Text>
            <View style={styles.connStatus}>
              <View style={[styles.connDot, { backgroundColor: connected ? '#1D9E75' : '#CCCCCC' }]} />
              <Text style={styles.connStatusText}>{espStatus}</Text>
            </View>
            {!connected ? (
              <View style={styles.connRow}>
                <TextInput style={styles.ipInput} value={ip} onChangeText={setIp}
                  placeholder="192.168.1.100" keyboardType="decimal-pad"
                  placeholderTextColor="#AAA" returnKeyType="done" onSubmitEditing={handleConnect} />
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
  reportsBtn:     { backgroundColor: '#185FA5', borderRadius: 10, paddingVertical: 10, alignItems: 'center' },
  reportsBtnText: { color: '#FFF', fontSize: 13, fontWeight: '600' },
});