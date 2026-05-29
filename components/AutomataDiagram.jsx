// AutomataDiagram.jsx
// Este componente dibuja el diagrama del autómata usando react-native-svg.
// Recibe como prop el estado actual y resalta visualmente el nodo activo.
// Cada vez que cambia el estado, el nodo se anima con un cambio de color.

import React, { useEffect, useRef } from 'react';
import { Animated } from 'react-native';
import Svg, {
  Circle,    // para dibujar los nodos
  Line,      // para las flechas rectas
  Path,      // para las flechas curvas
  Text,      // para las etiquetas
  Defs,      // contenedor de definiciones reutilizables
  Marker,    // para las puntas de flecha
  G,         // agrupa elementos como un <div>
} from 'react-native-svg';
import { STATE_INFO } from '../logic/automata';

// Posiciones fijas de cada nodo en el diagrama.
// Coordenadas (x, y) dentro del SVG de 340x220 puntos.
const NODE_POSITIONS = {
  q0: { x: 50,  y: 100 },
  q1: { x: 130, y: 100 },
  q2: { x: 210, y: 100 },
  q3: { x: 290, y: 100 },
  q4: { x: 210, y: 185 },
  q5: { x: 320, y: 40  },
};

const RADIUS = 24; // radio de cada círculo nodo

export default function AutomataDiagram({ currentState }) {
  // useRef guarda un valor que persiste entre renders sin causar re-render.
  // Aquí guardamos el valor animado de opacidad para el pulso del nodo activo.
  const pulseAnim = useRef(new Animated.Value(1)).current;

  // useEffect se ejecuta cada vez que cambia currentState.
  // Aquí disparamos la animación de pulso cuando el estado cambia.
  useEffect(() => {
    // Animated.sequence ejecuta animaciones una tras otra.
    Animated.sequence([
      // Primero reduce la opacidad a 0.3 en 150ms
      Animated.timing(pulseAnim, {
        toValue: 0.3,
        duration: 150,
        useNativeDriver: true, // usa el hilo nativo para mejor rendimiento
      }),
      // Luego regresa a 1 en 300ms
      Animated.timing(pulseAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start();
  }, [currentState]);

  // Función que devuelve el color de un nodo.
  // Si es el estado actual, usa su color definido en STATE_INFO.
  // Si no, usa gris neutro.
  const getNodeColor = (stateId) => {
    if (stateId === currentState) {
      return STATE_INFO[stateId].color;
    }
    return '#E8E8E8';
  };

  // Color del texto dentro del nodo.
  // Blanco si está activo, gris oscuro si no.
  const getTextColor = (stateId) => {
    return stateId === currentState ? '#FFFFFF' : '#555555';
  };

  return (
    <Svg
      width="100%"
      height={220}
      viewBox="0 0 340 220"
    >
      <Defs>
        {/* Definimos la punta de flecha una sola vez y la reutilizamos */}
        <Marker
          id="arrowhead"
          markerWidth="6"
          markerHeight="6"
          refX="5"
          refY="3"
          orient="auto"
        >
          <Path d="M0,0 L0,6 L6,3 z" fill="#AAAAAA" />
        </Marker>
      </Defs>

      {/* flechas entre estados*/}

      {/* q0 → q0  */}
      <Path
        d="M 35 80 Q 20 55 50 72"
        stroke="#AAAAAA" strokeWidth="1" fill="none"
        markerEnd="url(#arrowhead)"
      />
      <Text x="14" y="62" fontSize="9" fill="#777">0</Text>

      {/* q0 → q1 con 1 */}
      <Path
        d="M 74 94 Q 92 80 106 94"
        stroke="#AAAAAA" strokeWidth="1" fill="none"
        markerEnd="url(#arrowhead)"
      />
      <Text x="86" y="82" fontSize="9" fill="#777">1</Text>

      {/* q1 → q0 con 0  */}
      <Path
        d="M 106 108 Q 92 124 74 108"
        stroke="#AAAAAA" strokeWidth="1" fill="none"
        markerEnd="url(#arrowhead)"
      />
      <Text x="86" y="128" fontSize="9" fill="#777">0</Text>

      {/* q1 → q2 con 1 */}
      <Path
        d="M 154 94 Q 172 80 186 94"
        stroke="#AAAAAA" strokeWidth="1" fill="none"
        markerEnd="url(#arrowhead)"
      />
      <Text x="166" y="82" fontSize="9" fill="#777">1</Text>

      {/* q2 → q3 con 1 */}
      <Path
        d="M 234 94 Q 252 80 266 94"
        stroke="#AAAAAA" strokeWidth="1" fill="none"
        markerEnd="url(#arrowhead)"
      />
      <Text x="246" y="82" fontSize="9" fill="#777">1</Text>

      {/* q3 → q2 con 0 */}
      <Path
        d="M 266 108 Q 252 124 234 108"
        stroke="#AAAAAA" strokeWidth="1" fill="none"
        markerEnd="url(#arrowhead)"
      />
      <Text x="246" y="128" fontSize="9" fill="#777">0</Text>

      {/* q2 → q4 con 0  */}
      <Path
        d="M 210 124 L 210 161"
        stroke="#AAAAAA" strokeWidth="1" fill="none"
        markerEnd="url(#arrowhead)"
      />
      <Text x="214" y="148" fontSize="9" fill="#777">0</Text>

      {/* q4 → q0 con 1  */}
      <Path
        d="M 188 185 Q 100 210 50 124"
        stroke="#AAAAAA" strokeWidth="1" fill="none"
        markerEnd="url(#arrowhead)"
      />
      <Text x="108" y="214" fontSize="9" fill="#777">1</Text>

      {/* q3 → q5 con 1  */}
      <Path
        d="M 298 78 Q 312 60 318 58"
        stroke="#AAAAAA" strokeWidth="1" fill="none"
        markerEnd="url(#arrowhead)"
      />
      <Text x="316" y="70" fontSize="9" fill="#777">1</Text>

      {/* q5 → q0 con 1  */}
      <Path
        d="M 300 36 Q 180 10 68 82"
        stroke="#AAAAAA" strokeWidth="1" fill="none"
        markerEnd="url(#arrowhead)"
      />
      <Text x="178" y="14" fontSize="9" fill="#777">1</Text>

      {/* ── NODOS ── */}

      {/* Renderizamos cada estado como un círculo con su etiqueta */}
      {Object.entries(NODE_POSITIONS).map(([stateId, pos]) => (
        <G key={stateId}>
          {/* Círculo principal del nodo */}
          <Circle
            cx={pos.x}
            cy={pos.y}
            r={RADIUS}
            fill={getNodeColor(stateId)}
            stroke={stateId === currentState
              ? STATE_INFO[stateId].color
              : '#CCCCCC'}
            strokeWidth={stateId === currentState ? 2.5 : 1}
          />

          {/* q2 tiene doble círculo porque es estado de aceptación */}
          {stateId === 'q2' && (
            <Circle
              cx={pos.x}
              cy={pos.y}
              r={RADIUS - 5}
              fill="none"
              stroke={stateId === currentState ? '#FFFFFF' : '#CCCCCC'}
              strokeWidth={1}
            />
          )}

          {/* Etiqueta del estado dentro del círculo */}
          <Text
            x={pos.x}
            y={pos.y + 4}
            fontSize="11"
            fontWeight="bold"
            textAnchor="middle"
            fill={getTextColor(stateId)}
          >
            {stateId}
          </Text>
        </G>
      ))}

      {/* Flecha de inicio apuntando a q0 */}
      <Line
        x1="18" y1="100" x2="26" y2="100"
        stroke="#AAAAAA" strokeWidth="1.5"
        markerEnd="url(#arrowhead)"
      />
    </Svg>
  );
}