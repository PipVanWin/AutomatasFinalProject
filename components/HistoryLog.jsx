// HistoryLog.jsx
// Muestra el historial de todas las transiciones realizadas.
// Las más recientes aparecen arriba.
// Usamos FlatList porque maneja listas largas eficientemente,
// solo renderiza los elementos visibles en pantalla.

import React from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
} from 'react-native';

export default function HistoryLog({ history }) {
  // Si no hay historial mostramos un mensaje vacío
  if (history.length === 0) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Historial de transiciones</Text>
        <Text style={styles.empty}>Sin transiciones aún</Text>
      </View>
    );
  }

  // Cada elemento del historial tiene: { from, symbol, to, timestamp }
  const renderItem = ({ item, index }) => (
    <View style={styles.item}>
      {/* Número de transición */}
      <Text style={styles.itemIndex}>
        #{history.length - index}
      </Text>

      {/* Estado origen */}
      <Text style={styles.state}>{item.from}</Text>

      {/* Flecha */}
      <Text style={styles.arrow}>→</Text>

      {/* Símbolo enviado con color según sea 0 o 1 */}
      <View style={[
        styles.symbol,
        item.symbol === 1 ? styles.symbolOne : styles.symbolZero
      ]}>
        <Text style={styles.symbolText}>{item.symbol}</Text>
      </View>

      {/* Flecha */}
      <Text style={styles.arrow}>→</Text>

      {/* Estado destino */}
      <Text style={styles.state}>{item.to}</Text>

      {/* Hora de la transición */}
      <Text style={styles.time}>{item.timestamp}</Text>
    </View>
  );

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Historial de transiciones</Text>
      <FlatList
        data={[...history].reverse()} // mostramos la más reciente primero
        keyExtractor={(_, i) => i.toString()}
        renderItem={renderItem}
        style={styles.list}
        scrollEnabled={true}
        nestedScrollEnabled={true}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    gap: 8,
  },
  title: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111',
  },
  empty: {
    fontSize: 13,
    color: '#AAA',
    textAlign: 'center',
    paddingVertical: 16,
  },
  list: {
    maxHeight: 200,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 10,
    backgroundColor: '#F8F8F8',
    borderRadius: 10,
    marginBottom: 6,
  },
  itemIndex: {
    fontSize: 10,
    color: '#AAA',
    width: 24,
  },
  state: {
    fontSize: 13,
    fontWeight: '600',
    color: '#111',
  },
  arrow: {
    fontSize: 12,
    color: '#CCC',
  },
  symbol: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  symbolOne: {
    backgroundColor: '#E8F8F2',
  },
  symbolZero: {
    backgroundColor: '#FFF0F0',
  },
  symbolText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#111',
  },
  time: {
    fontSize: 10,
    color: '#AAA',
    marginLeft: 'auto',
  },
});