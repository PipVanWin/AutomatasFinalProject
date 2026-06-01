//En este archivo se define la lógica del automata 
//Se separa acá para que sea independiente de la interfaz visual 


//DESCRICPCIÓN!!
//Esto lo usará la pantalla para mostrar texto explicativo al usuario 
export const STATE_INFO = {
    q0: {
    label: 'Bloqueado',
    description: 'Esperando patrón de acceso',
    color: '#888780',       // gris — sistema inactivo
  },
  q1: {
    label: 'Patrón aceptado',
    description: 'Esperando tarjeta NFC',
    color: '#185FA5',       // azul — en proceso
  },
  q2: {
    label: 'Acceso concedido',
    description: 'Autenticación completa',
    color: '#1D9E75',       // verde — éxito, estado de aceptación
  },
  q3: {
    label: 'Sesión activa',
    description: 'Operación en curso',
    color: '#185FA5',       // azul — operando
  },
  q4: {
    label: 'Error de sesión',
    description: 'Se requiere reinicio',
    color: '#E24B4A',       // rojo — error
  },
  q5: {
    label: 'Sesión cerrada',
    description: 'Logout completado',
    color: '#888780',       // gris — inactivo de nuevo
  },
}

export const TRANSITIONS = {
    q0: { 0: 'q0', 1: 'q1' },
    q1: { 0: 'q0', 1: 'q2' },
    q2: { 0: 'q4', 1: 'q3' },
    q3: { 0: 'q2', 1: 'q5' },
    q4: { 0: null, 1: 'q0' },
    q5: { 0: null, 1: 'q0' },
}

// FIX BUG 1: El parámetro se llamaba "Symbol" (mayúscula) pero dentro
// de la función se usaba "symbol" (minúscula) → siempre retornaba null
// y el autómata nunca avanzaba de estado. Ahora ambos son minúscula.
export function transition(currentState, symbol) {
    const stateTransitions = TRANSITIONS[currentState];
    if (!stateTransitions) return null;
    return stateTransitions[symbol] ?? null;
}

//estado inicial del autómata 
export const INITIAL_STATE = 'q0';

//ESTADO DE ACEPTACIÓN 
//Se hace con un array porque podrían haber más de uno en otros autómatas 
export const ACCEPT_STATES = ['q2'];

//Esta es la función que dice si el estado actual es el de aceptación 
export function isAccepted(state) {
    return ACCEPT_STATES.includes(state);
}
