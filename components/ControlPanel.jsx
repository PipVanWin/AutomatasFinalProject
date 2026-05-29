// ControlPanel.jsx
// Muestra los botones 0 y 1 para enviar símbolos al autómata,
// más el botón de reset y la etiqueta contextual que explica
// qué hará cada botón según el estado actual.

import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { STATE_INFO, TRANSITIONS } from '../logic/automata';

export default function ControlPanel({
  currentState,  // estado actual del autómata
  onInput,       // función que se llama cuando el usuario presiona 0 o 1
  onReset,       // función que se llama cuando presiona Reset
  disabled,      // deshabilita los botones si no hay conexión
}) {
  // Obtenemos las transiciones posibles desde el estado actual.
  // Esto nos permite mostrar a dónde llevará cada botón.
  const tr = TRANSITIONS[currentState] || {};

  // Texto descriptivo para cada botón según el estado actual.
  const getLabel = (symbol) => {
    const next = tr[symbol];
    if (!next) return 'Sin transición (Ø)';
    return `→ ${next}  ${STATE_INFO[next]?.label || ''}`;
  };

  // Si una transición no existe, el botón se deshabilita.
  const isDisabled = (symbol) => {
    return disabled || tr[symbol] === undefined;
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Enviar símbolo</Text>

      <View style={styles.btnRow}>
        {/* Botón 0 — fallo / error */}
        <TouchableOpacity
          style={[
            styles.btn,
            styles.btnZero,
            isDisabled(0) && styles.btnDisabled,
          ]}
          onPress={() => onInput(0)}
          disabled={isDisabled(0)}
          activeOpacity={0.7}
        >
          <Text style={styles.btnSymbol}>0</Text>
          <Text style={styles.btnLabel}>{getLabel(0)}</Text>
        </TouchableOpacity>

        {/* Botón 1 — correcto / válido */}
        <TouchableOpacity
          style={[
            styles.btn,
            styles.btnOne,
            isDisabled(1) && styles.btnDisabled,
          ]}
          onPress={() => onInput(1)}
          disabled={isDisabled(1)}
          activeOpacity={0.7}
        >
          <Text style={styles.btnSymbol}>1</Text>
          <Text style={styles.btnLabel}>{getLabel(1)}</Text>
        </TouchableOpacity>
      </View>

      {/* Botón de reset siempre visible */}
      <TouchableOpacity
        style={styles.btnReset}
        onPress={onReset}
        activeOpacity={0.7}
      >
        <Text style={styles.btnResetText}>↺  Reiniciar autómata</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    gap: 12,
  },
  title: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111',
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  btn: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: 8,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1.5,
    gap: 4,
  },
  btnZero: {
    borderColor: '#E24B4A',
    backgroundColor: '#FFF5F5',
  },
  btnOne: {
    borderColor: '#1D9E75',
    backgroundColor: '#F0FAF6',
  },
  btnDisabled: {
    opacity: 0.35,
  },
  btnSymbol: {
    fontSize: 26,
    fontWeight: '700',
    color: '#111',
  },
  btnLabel: {
    fontSize: 10,
    color: '#555',
    textAlign: 'center',
  },
  btnReset: {
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#DDD',
    alignItems: 'center',
  },
  btnResetText: {
    fontSize: 13,
    color: '#777',
  },
});