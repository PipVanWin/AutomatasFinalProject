import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebaseConfig';

// ── Identificador de sesión ──────────────────────────────────────────────────
// Cada vez que la app arranca genera un ID único de sesión para agrupar
// todos los eventos de esa sesión en los reportes.
let currentSessionId = null;
let currentUserId    = 'usuario_nfc';   // Cámbialo si implementas autenticación

export function startSession(userId = 'usuario_nfc') {
  currentSessionId = `session_${Date.now()}`;
  currentUserId    = userId;
  return currentSessionId;
}

export function getCurrentSessionId() {
  return currentSessionId;
}

// ── REPORTE 1: Log de Autenticación ─────────────────────────────────────────
// Llámalo cada vez que ocurre un evento de autenticación (patrón o NFC)

/**
 * Registra un intento de acceso completo (Factor 1 + Factor 2)
 * @param {Object} params
 * @param {string} params.patternResult  - 'Exitoso' | 'Fallido'
 * @param {string} params.nfcResult      - 'Exitoso' | 'Fallido' | 'Pendiente' | 'Bloqueado (3 fallos)'
 * @param {string} params.finalState     - 'Aceptado' | 'Denegado'
 * @param {string} params.automataState  - estado final del autómata: 'q2', 'q0', 'q4', etc.
 * @param {string} [params.nfcUid]       - UID de la tarjeta NFC (opcional)
 */
export async function logAccessAttempt({
  patternResult,
  nfcResult,
  finalState,
  automataState,
  nfcUid = null,
}) {
  try {
    await addDoc(collection(db, 'access_logs'), {
      sessionId:     currentSessionId,
      userId:        currentUserId,
      patternResult,
      nfcResult,
      finalState,
      automataState,
      nfcUid,
      timestamp:     serverTimestamp(),
      // Marca legible adicional por si serverTimestamp tarda
      timestampLocal: new Date().toISOString(),
    });
  } catch (error) {
    console.error('[Firebase] Error al guardar access_log:', error);
  }
}

// ── REPORTE 2: Log de Operación de la Máquina ────────────────────────────────
// Llámalo en cada transición de estado del autómata de hardware

/**
 * Registra una transición de estado de la máquina
 * @param {Object} params
 * @param {string} params.fromState      - Estado anterior: 'Q0', 'Q1', ...
 * @param {string} params.toState        - Estado siguiente
 * @param {string} params.event          - Qué disparó el cambio (descripción humana)
 * @param {string} params.sensorData     - Descripción del dato sensor relevante (opcional)
 * @param {string} [params.alertType]    - 'INFO' | 'WARNING' | 'ERROR' | null
 * @param {string} [params.alertMessage] - Mensaje de alerta si aplica
 */
export async function logStateTransition({
  fromState,
  toState,
  event,
  sensorData = null,
  alertType  = null,
  alertMessage = null,
}) {
  try {
    await addDoc(collection(db, 'operation_logs'), {
      sessionId:    currentSessionId,
      userId:       currentUserId,
      fromState,
      toState,
      event,
      sensorData,
      alertType,
      alertMessage,
      timestamp:    serverTimestamp(),
      timestampLocal: new Date().toISOString(),
    });
  } catch (error) {
    console.error('[Firebase] Error al guardar operation_log:', error);
  }
}

// ── Helpers para errores y alertas ───────────────────────────────────────────

export async function logAlert(message, type = 'WARNING') {
  await logStateTransition({
    fromState:    'UNKNOWN',
    toState:      'ERROR',
    event:        'Alerta del sistema',
    alertType:    type,
    alertMessage: message,
  });
}
