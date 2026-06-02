// HistoryLog.jsx
// Historial de transiciones del autómata.
// FIX: reemplazado FlatList por .map() para evitar el error
// "VirtualizedList nested inside ScrollView" de React Native.

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export default function HistoryLog({ history }) {
  if (history.length === 0) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Historial de transiciones</Text>
        <Text style={styles.empty}>Sin transiciones aún</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Historial de transiciones</Text>
      {history.map((item, index) => (
        <View key={index} style={styles.item}>
          <Text style={styles.itemIndex}>#{index + 1}</Text>
          <Text style={styles.state}>{item.from}</Text>
          <Text style={styles.arrow}>→</Text>
          <View style={[styles.symbol, item.symbol === 1 ? styles.symbolOne : styles.symbolZero]}>
            <Text style={styles.symbolText}>{item.symbol}</Text>
          </View>
          <Text style={styles.arrow}>→</Text>
          <Text style={styles.state}>{item.to}</Text>
          <Text style={styles.time}>{item.timestamp}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container:   { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, gap: 8 },
  title:       { fontSize: 14, fontWeight: '600', color: '#111' },
  empty:       { fontSize: 13, color: '#AAA', textAlign: 'center', paddingVertical: 16 },
  item:        { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 10, backgroundColor: '#F8F8F8', borderRadius: 10 },
  itemIndex:   { fontSize: 10, color: '#AAA', width: 24 },
  state:       { fontSize: 13, fontWeight: '600', color: '#111' },
  arrow:       { fontSize: 12, color: '#CCC' },
  symbol:      { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 },
  symbolOne:   { backgroundColor: '#E8F8F2' },
  symbolZero:  { backgroundColor: '#FFF0F0' },
  symbolText:  { fontSize: 12, fontWeight: '700', color: '#111' },
  time:        { fontSize: 10, color: '#AAA', marginLeft: 'auto' },
});
