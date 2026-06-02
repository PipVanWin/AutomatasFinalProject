// automata.js — Lógica del autómata de autenticación y control de ciclos

export const STATE_INFO = {
  q0: {
    label: 'Bloqueado',
    description: 'Esperando inicio de sesión',
    color: '#888780',
  },
  q1: {
    label: 'Patrón aceptado',
    description: 'Esperando tarjeta NFC',
    color: '#185FA5',
  },
  q2: {
    label: 'Acceso concedido',
    description: 'Autenticación completa — listo para recibir objeto',
    color: '#1D9E75',
  },
  q3: {
    label: 'Proceso en curso',
    description: 'Cámara de secado operando',
    color: '#185FA5',
  },
  q4: {
    label: 'Error de sesión',
    description: 'Se requiere reinicio',
    color: '#E24B4A',
  },
  q5: {
    label: 'Ciclo completado',
    description: 'Proceso terminado correctamente',
    color: '#1D9E75',
  },
  q6: {
    label: 'Esperando NFC',
    description: 'Acerca la tarjeta para iniciar nuevo ciclo',
    color: '#185FA5',
  },
};

// Símbolo 0 = fallo / error / rechazo
// Símbolo 1 = éxito / autorización / avance
export const TRANSITIONS = {
  q0: { 0: 'q0', 1: 'q1' },   // bloqueado → espera NFC (patrón ok)
  q1: { 0: 'q0', 1: 'q2' },   // espera NFC → acceso concedido o bloqueado
  q2: { 0: 'q4', 1: 'q3' },   // concedido → proceso activo o error
  q3: { 0: 'q4', 1: 'q5' },   // proceso → completado o error
  q4: { 0: null, 1: 'q0' },   // error → bloqueado (requiere reset)
  q5: { 0: null, 1: 'q6' },   // completado → espera NFC nuevo ciclo
  q6: { 0: 'q0', 1: 'q2' },   // espera NFC nuevo ciclo → acceso o bloqueado
};

// FIX: parámetro y uso ambos en minúscula — antes Symbol/symbol causaba que
// siempre retornara null y el autómata nunca avanzara de estado.
export function transition(currentState, symbol) {
  const stateTransitions = TRANSITIONS[currentState];
  if (!stateTransitions) return null;
  return stateTransitions[symbol] ?? null;
}

export const INITIAL_STATE = 'q0';

// q2 = autenticado listo, q5 = ciclo terminado
export const ACCEPT_STATES = ['q2', 'q5'];

export function isAccepted(state) {
  return ACCEPT_STATES.includes(state);
}
