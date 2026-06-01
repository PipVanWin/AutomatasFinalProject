import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  TextInput,
  TouchableOpacity,
  Alert,
  StatusBar,
} from 'react-native';

// POR ESTO
import AutomataDiagram from './AutomataDiagram';
import ControlPanel    from './ControlPanel';
import HistoryLog      from './HistoryLog';
import { transition, INITIAL_STATE, STATE_INFO, isAccepted } from '../logic/automata';
import { APP_MESSAGES, ESP_MESSAGES } from '../constants/message';
import wsService from '../services/websocket';

export default function MainScreen() {

  const [currentState, setCurrentState] = useState(INITIAL_STATE);
  const [history, setHistory] = useState([]);
  const [ip, setIp] = useState('192.168.1.100');
  const [connected, setConnected] = useState(false);
  const [espStatus, setEspStatus] = useState('Sin conexión');

  useEffect(() => {
    const onConnection = ({ status }) => {
      setConnected(status === 'connected');
      setEspStatus(status === 'connected' ? 'ESP32 conectado ✓' : 'Desconectado');
    };

    const onMessage = (msg) => {
      switch (msg) {
        case ESP_MESSAGES.OBJECT_DETECTED:
          setEspStatus('Objeto detectado en sensor'); 
          break;
        case ESP_MESSAGES.OBJECT_ENTERED:
          setEspStatus('Objeto dentro de la cámara'); 
          break;
        case ESP_MESSAGES.LED_DONE:
          setEspStatus('Ciclo LED completado'); 
          break;
        case ESP_MESSAGES.FAN_DONE:
          setEspStatus('Ciclo ventilador completado'); 
          break;
        case ESP_MESSAGES.OBJECT_EXTRACTED:
          setEspStatus('Objeto extraído ✓'); 
          break;
        case ESP_MESSAGES.HARDWARE_ERROR:
          setEspStatus('Error de hardware ⚠');
          handleInput(0);
          break;
        case 'NFC_OK':
          setEspStatus('Tarjeta NFC autorizada');
          handleInput(1);
          break;
        case 'NFC_WRONG':
          setEspStatus('Tarejta NFC inválida');
          handleInput(0);
          break;
        case 'NFC_FAIL':
          setEspStatus('Bloqueado por 3 fallos NFC');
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
      wsService.disconnect();
    };
  }, []);

  const handleInput = useCallback((symbol) => {
    setCurrentState(prev => {
      const next = transition(prev, symbol);
      if (next === null) {
        Alert.alert('Transición no definida', `No existe transición desde ${prev} con símbolo ${symbol} (Ø)`);
        return prev;
      }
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

  const handleReset = () => {
    setCurrentState(INITIAL_STATE);
    setHistory([]);
    wsService.send(APP_MESSAGES.AUTH_FAIL);
  };

  const notifyESP32 = (state) => {
    switch (state) {
      case 'q2': wsService.send(APP_MESSAGES.AUTH_OK); break;
      case 'q3': wsService.send(APP_MESSAGES.OPERATION_START); break;
      case 'q4': wsService.send(APP_MESSAGES.SESSION_ERROR); break;
      case 'q5': wsService.send(APP_MESSAGES.SESSION_END); break;
      case 'q0': wsService.send(APP_MESSAGES.AUTH_FAIL); break;
    }
  };

  const handleConnect = () => {
    if (!ip.trim()) { Alert.alert('Error', 'Ingresa la IP del ESP32'); return; }
    setEspStatus('Conectando...');
    wsService.connect(ip.trim());
  };

  const handleDisconnect = () => {
    wsService.disconnect();
    setConnected(false);
    setEspStatus('Desconectado');
  };

  const stateInfo = STATE_INFO[currentState];

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor="#F2F2F7" />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>

        <View style={styles.header}>
          <Text style={styles.headerTitle}>Cámara Térmica</Text>
          <Text style={styles.headerSub}>Autómata de autenticación</Text>
        </View>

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
              />
              <TouchableOpacity style={styles.connBtn} onPress={handleConnect} activeOpacity={0.8}>
                <Text style={styles.connBtnText}>Conectar</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity style={styles.disconnBtn} onPress={handleDisconnect} activeOpacity={0.8}>
              <Text style={styles.disconnBtnText}>Desconectar</Text>
            </TouchableOpacity>
          )}
        </View>

        <HistoryLog history={history} />
        <View style={{ height: 32 }} />

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F2F2F7' },
  scroll: { flex: 1 },
  content: { padding: 16, gap: 12 },
  header: { paddingVertical: 8 },
  headerTitle: { fontSize: 22, fontWeight: '700', color: '#111' },
  headerSub: { fontSize: 13, color: '#888', marginTop: 2 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, gap: 10 },
  cardTitle: { fontSize: 14, fontWeight: '600', color: '#111' },
  statusCard: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stateBadge: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  stateBadgeText: { fontSize: 14, fontWeight: '700' },
  stateInfo: { flex: 1 },
  stateLabel: { fontSize: 15, fontWeight: '600', color: '#111' },
  stateDesc: { fontSize: 12, color: '#777', marginTop: 2 },
  acceptedBadge: { fontSize: 11, fontWeight: '600', color: '#1D9E75', backgroundColor: '#E8F8F2', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  connStatus: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  connDot: { width: 10, height: 10, borderRadius: 5 },
  connStatusText: { fontSize: 13, color: '#555' },
  connRow: { flexDirection: 'row', gap: 8 },
  ipInput: { flex: 1, borderWidth: 1, borderColor: '#DDD', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: '#111' },
  connBtn: { backgroundColor: '#185FA5', borderRadius: 10, paddingHorizontal: 16, paddingVertical: 10, justifyContent: 'center' },
  connBtnText: { color: '#FFF', fontSize: 13, fontWeight: '600' },
  disconnBtn: { borderWidth: 1, borderColor: '#E24B4A', borderRadius: 10, paddingVertical: 10, alignItems: 'center' },
  disconnBtnText: { color: '#E24B4A', fontSize: 13, fontWeight: '600' },
});