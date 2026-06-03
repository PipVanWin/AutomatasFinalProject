import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, ActivityIndicator,
  StyleSheet, SafeAreaView, StatusBar, RefreshControl, Alert,
} from 'react-native';

import {
  collection, query, orderBy, limit, getDocs,
} from 'firebase/firestore';
import { db } from '../firebaseConfig';

import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

// ── Utilidades ────────────────────────────────────────────────────────────────

function formatDate(ts) {
  if (!ts) return '—';
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleDateString('es-GT', { day: '2-digit', month: '2-digit', year: 'numeric' })
    + ' ' + d.toLocaleTimeString('es-GT', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function Badge({ text, color, bg }) {
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[styles.badgeText, { color }]}>{text}</Text>
    </View>
  );
}

// ── Colores por resultado ─────────────────────────────────────────────────────

function resultBadge(result) {
  if (result === 'Exitoso' || result === 'Aceptado')
    return <Badge text={result} color="#0F6E56" bg="#E1F5EE" />;
  if (result === 'Fallido' || result === 'Denegado')
    return <Badge text={result} color="#A32D2D" bg="#FCEBEB" />;
  if (result === 'Bloqueado (3 fallos)')
    return <Badge text="Bloqueado" color="#854F0B" bg="#FAEEDA" />;
  return <Badge text={result || '—'} color="#5F5E5A" bg="#F1EFE8" />;
}

function alertBadge(type) {
  if (!type) return <Badge text="INFO" color="#185FA5" bg="#E6F1FB" />;
  if (type === 'ERROR')   return <Badge text="ERROR"   color="#A32D2D" bg="#FCEBEB" />;
  if (type === 'WARNING') return <Badge text="ALERTA"  color="#854F0B" bg="#FAEEDA" />;
  return <Badge text="INFO" color="#185FA5" bg="#E6F1FB" />;
}

// ── Generador de HTML para PDF ────────────────────────────────────────────────

function buildPdfHtml(accessLogs, opLogs, generatedAt) {
  const resultColor = (r) => {
    if (r === 'Exitoso' || r === 'Aceptado') return '#0F6E56';
    if (r === 'Fallido' || r === 'Denegado') return '#A32D2D';
    if (r === 'Bloqueado (3 fallos)') return '#854F0B';
    return '#5F5E5A';
  };

  const accessRows = accessLogs.map((log, i) => `
    <tr style="background:${i % 2 === 0 ? '#FAFAFA' : '#FFF'}">
      <td>${formatDate(log.timestamp)}</td>
      <td style="color:${resultColor(log.patternResult)};font-weight:600">${log.patternResult || '—'}</td>
      <td style="color:${resultColor(log.nfcResult)};font-weight:600">${log.nfcResult || '—'}</td>
      <td style="color:${resultColor(log.finalState)};font-weight:600">${log.finalState || '—'}</td>
    </tr>`).join('');

  const opRows = opLogs.map((log, i) => `
    <tr style="background:${i % 2 === 0 ? '#FAFAFA' : '#FFF'}">
      <td>${formatDate(log.timestamp)}</td>
      <td style="color:#0C447C;font-weight:600">${log.fromState || '—'}</td>
      <td>${log.event || '—'}${log.sensorData ? '<br><small style="color:#888">' + log.sensorData + '</small>' : ''}${log.alertMessage ? '<br><span style="color:#E24B4A">⚠ ' + log.alertMessage + '</span>' : ''}</td>
      <td style="color:#0F6E56;font-weight:600">${log.toState || '—'}</td>
      <td style="color:${log.alertType === 'ERROR' ? '#A32D2D' : log.alertType === 'WARNING' ? '#854F0B' : '#185FA5'};font-weight:600">${log.alertType || 'INFO'}</td>
    </tr>`).join('');

  const totalAccess = accessLogs.length;
  const accepted    = accessLogs.filter(l => l.finalState === 'Aceptado').length;
  const denied      = accessLogs.filter(l => l.finalState === 'Denegado').length;
  const nfcFails    = accessLogs.filter(l => l.nfcResult  === 'Bloqueado (3 fallos)').length;
  const totalCycles = opLogs.filter(l => l.toState === 'q5').length;
  const totalErrors = opLogs.filter(l => l.alertType === 'ERROR').length;

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8"/>
<style>
  body { font-family: Arial, sans-serif; padding: 24px; color: #111; font-size: 12px; }
  h1   { font-size: 20px; color: #185FA5; margin-bottom: 4px; }
  h2   { font-size: 15px; color: #333; margin-top: 24px; border-bottom: 2px solid #185FA5; padding-bottom: 4px; }
  .sub { color: #888; font-size: 11px; margin-bottom: 4px; }
  .metrics { display: flex; gap: 12px; margin: 12px 0; }
  .metric  { flex: 1; border: 1px solid #DDD; border-top: 3px solid #185FA5; border-radius: 8px; padding: 12px; text-align: center; }
  .metric .val { font-size: 22px; font-weight: 700; color: #185FA5; }
  .metric .lbl { font-size: 10px; color: #888; margin-top: 4px; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  th    { background: #F0F4FA; color: #555; text-align: left; padding: 8px 6px; font-size: 10px; text-transform: uppercase; }
  td    { padding: 7px 6px; border-bottom: 0.5px solid #EEE; font-size: 11px; }
  .footer { margin-top: 24px; color: #AAA; font-size: 10px; text-align: center; }
</style>
</head>
<body>
  <h1>Reportes del Sistema — Cámara Térmica UV</h1>
  <p class="sub">Autómata de Control | Generado: ${generatedAt}</p>

  <h2>1. Reporte de Accesos y Autenticación</h2>
  <div class="metrics">
    <div class="metric"><div class="val">${totalAccess}</div><div class="lbl">Total intentos</div></div>
    <div class="metric" style="border-top-color:#1D9E75"><div class="val" style="color:#1D9E75">${accepted}</div><div class="lbl">Aceptados</div></div>
    <div class="metric" style="border-top-color:#E24B4A"><div class="val" style="color:#E24B4A">${denied}</div><div class="lbl">Denegados</div></div>
    <div class="metric" style="border-top-color:#EF9F27"><div class="val" style="color:#EF9F27">${nfcFails}</div><div class="lbl">Bloqueos NFC</div></div>
  </div>
  <table>
    <tr><th>Fecha y hora</th><th>Patrón</th><th>NFC</th><th>Resultado</th></tr>
    ${accessRows || '<tr><td colspan="4" style="text-align:center;color:#AAA">Sin registros</td></tr>'}
  </table>

  <h2>2. Bitácora de Operación</h2>
  <div class="metrics">
    <div class="metric"><div class="val">${totalCycles}</div><div class="lbl">Ciclos completados</div></div>
    <div class="metric"><div class="val">${opLogs.length}</div><div class="lbl">Total eventos</div></div>
    <div class="metric" style="border-top-color:#E24B4A"><div class="val" style="color:#E24B4A">${totalErrors}</div><div class="lbl">Errores</div></div>
  </div>
  <table>
    <tr><th>Timestamp</th><th>Estado inicial</th><th>Evento / Sensor</th><th>Estado siguiente</th><th>Alerta</th></tr>
    ${opRows || '<tr><td colspan="5" style="text-align:center;color:#AAA">Sin registros</td></tr>'}
  </table>

  <div class="footer">Reporte generado automáticamente por la aplicación Cámara Térmica UV</div>
</body>
</html>`;
}

// ── Componente principal ──────────────────────────────────────────────────────

export default function ReportsScreen({ onBack }) {
  const [tab, setTab]               = useState('acceso');
  const [accessLogs, setAccessLogs] = useState([]);
  const [opLogs, setOpLogs]         = useState([]);
  const [loading, setLoading]       = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [generatedAt, setGeneratedAt] = useState('');
  const [exporting, setExporting]   = useState(false);

  // ── Métricas calculadas ────────────────────────────────────────────────────
  const totalAccess   = accessLogs.length;
  const accepted      = accessLogs.filter(l => l.finalState === 'Aceptado').length;
  const denied        = accessLogs.filter(l => l.finalState === 'Denegado').length;
  const nfcFails      = accessLogs.filter(l => l.nfcResult  === 'Bloqueado (3 fallos)').length;
  const totalCycles   = opLogs.filter(l => l.toState === 'q5').length;
  const totalErrors   = opLogs.filter(l => l.alertType === 'ERROR').length;
  const totalWarnings = opLogs.filter(l => l.alertType === 'WARNING').length;

  // ── Carga de datos ────────────────────────────────────────────────────────
  async function fetchLogs(isRefresh = false) {
    isRefresh ? setRefreshing(true) : setLoading(true);
    try {
      const [aSnap, oSnap] = await Promise.all([
        getDocs(query(collection(db, 'access_logs'),    orderBy('timestamp', 'desc'), limit(100))),
        getDocs(query(collection(db, 'operation_logs'), orderBy('timestamp', 'desc'), limit(100))),
      ]);
      setAccessLogs(aSnap.docs.map(d => ({ id: d.id, ...d.data() })));
      setOpLogs(oSnap.docs.map(d => ({ id: d.id, ...d.data() })));
      setGeneratedAt(new Date().toLocaleString('es-GT'));
    } catch (err) {
      console.error('[Reportes] Error al cargar datos:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => { fetchLogs(); }, []);

  // ── Exportar PDF ──────────────────────────────────────────────────────────
  async function handleExportPDF() {
    setExporting(true);
    try {
      const html = buildPdfHtml(accessLogs, opLogs, generatedAt);
      const { uri } = await Print.printToFileAsync({ html, base64: false });

      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(uri, {
          mimeType: 'application/pdf',
          dialogTitle: 'Guardar o compartir reporte PDF',
          UTI: 'com.adobe.pdf',
        });
      } else {
        Alert.alert('PDF generado', `Archivo guardado en:\n${uri}`);
      }
    } catch (err) {
      console.error('[PDF] Error al exportar:', err);
      Alert.alert('Error', 'No se pudo generar el PDF. Intenta de nuevo.');
    } finally {
      setExporting(false);
    }
  }

  // ── Render ────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#185FA5" />
          <Text style={styles.loadingText}>Cargando reportes...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor="#F2F2F7" />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => fetchLogs(true)} tintColor="#185FA5" />}
      >

        {/* ── Encabezado con botón regresar ──────────────────────────────── */}
        <View style={styles.headerRow}>
          <TouchableOpacity style={styles.backBtn} onPress={onBack} activeOpacity={0.7}>
            <Text style={styles.backBtnText}>← Regresar</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.pdfBtn, exporting && styles.pdfBtnDisabled]}
            onPress={handleExportPDF}
            disabled={exporting}
            activeOpacity={0.8}
          >
            {exporting
              ? <ActivityIndicator size="small" color="#FFF" />
              : <Text style={styles.pdfBtnText}>⬇ Descargar PDF</Text>
            }
          </TouchableOpacity>
        </View>

        <View style={styles.header}>
          <Text style={styles.headerTitle}>Reportes del Sistema</Text>
          <Text style={styles.headerSub}>Cámara Térmica UV — Autómata de Control</Text>
          <Text style={styles.headerDate}>Generado: {generatedAt}</Text>
        </View>

        {/* ── Tabs ───────────────────────────────────────────────────────── */}
        <View style={styles.tabs}>
          <TouchableOpacity
            style={[styles.tab, tab === 'acceso' && styles.tabActive]}
            onPress={() => setTab('acceso')}
            activeOpacity={0.7}
          >
            <Text style={[styles.tabText, tab === 'acceso' && styles.tabTextActive]}>Accesos</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, tab === 'operacion' && styles.tabActive]}
            onPress={() => setTab('operacion')}
            activeOpacity={0.7}
          >
            <Text style={[styles.tabText, tab === 'operacion' && styles.tabTextActive]}>Operación</Text>
          </TouchableOpacity>
        </View>

        {/* ── REPORTE 1: ACCESOS ─────────────────────────────────────────── */}
        {tab === 'acceso' && (
          <>
            <View style={styles.metricsRow}>
              <View style={styles.metricCard}>
                <Text style={styles.metricValue}>{totalAccess}</Text>
                <Text style={styles.metricLabel}>Total intentos</Text>
              </View>
              <View style={[styles.metricCard, { borderTopColor: '#1D9E75' }]}>
                <Text style={[styles.metricValue, { color: '#1D9E75' }]}>{accepted}</Text>
                <Text style={styles.metricLabel}>Aceptados</Text>
              </View>
              <View style={[styles.metricCard, { borderTopColor: '#E24B4A' }]}>
                <Text style={[styles.metricValue, { color: '#E24B4A' }]}>{denied}</Text>
                <Text style={styles.metricLabel}>Denegados</Text>
              </View>
              <View style={[styles.metricCard, { borderTopColor: '#EF9F27' }]}>
                <Text style={[styles.metricValue, { color: '#EF9F27' }]}>{nfcFails}</Text>
                <Text style={styles.metricLabel}>Bloqueos NFC</Text>
              </View>
            </View>

            <View style={styles.tableCard}>
              <Text style={styles.tableTitle}>Historial de Accesos y Autenticación</Text>
              <View style={[styles.tableRow, styles.tableHeader]}>
                <Text style={[styles.cell, styles.cellDate, styles.headerCell]}>Fecha y hora</Text>
                <Text style={[styles.cell, styles.cellSmall, styles.headerCell]}>Patrón</Text>
                <Text style={[styles.cell, styles.cellSmall, styles.headerCell]}>NFC</Text>
                <Text style={[styles.cell, styles.cellSmall, styles.headerCell]}>Resultado</Text>
              </View>
              {accessLogs.length === 0 ? (
                <Text style={styles.emptyText}>Sin registros de acceso aún</Text>
              ) : (
                accessLogs.map((log, i) => (
                  <View key={log.id} style={[styles.tableRow, i % 2 === 0 && styles.tableRowEven]}>
                    <Text style={[styles.cell, styles.cellDate, styles.cellText]}>{formatDate(log.timestamp)}</Text>
                    <View style={[styles.cell, styles.cellSmall]}>{resultBadge(log.patternResult)}</View>
                    <View style={[styles.cell, styles.cellSmall]}>{resultBadge(log.nfcResult)}</View>
                    <View style={[styles.cell, styles.cellSmall]}>{resultBadge(log.finalState)}</View>
                  </View>
                ))
              )}
            </View>
          </>
        )}

        {/* ── REPORTE 2: OPERACIÓN ───────────────────────────────────────── */}
        {tab === 'operacion' && (
          <>
            <View style={styles.metricsRow}>
              <View style={styles.metricCard}>
                <Text style={styles.metricValue}>{totalCycles}</Text>
                <Text style={styles.metricLabel}>Ciclos completados</Text>
              </View>
              <View style={styles.metricCard}>
                <Text style={styles.metricValue}>{opLogs.length}</Text>
                <Text style={styles.metricLabel}>Total eventos</Text>
              </View>
              <View style={[styles.metricCard, { borderTopColor: '#E24B4A' }]}>
                <Text style={[styles.metricValue, { color: '#E24B4A' }]}>{totalErrors}</Text>
                <Text style={styles.metricLabel}>Errores</Text>
              </View>
              <View style={[styles.metricCard, { borderTopColor: '#EF9F27' }]}>
                <Text style={[styles.metricValue, { color: '#EF9F27' }]}>{totalWarnings}</Text>
                <Text style={styles.metricLabel}>Alertas</Text>
              </View>
            </View>

            <View style={styles.tableCard}>
              <Text style={styles.tableTitle}>Bitácora de Operación de la Máquina</Text>
              <View style={[styles.tableRow, styles.tableHeader]}>
                <Text style={[styles.cell, styles.cellDate, styles.headerCell]}>Timestamp</Text>
                <Text style={[styles.cell, styles.cellState, styles.headerCell]}>Estado inicial</Text>
                <Text style={[styles.cell, styles.cellEvent, styles.headerCell]}>Evento / Sensor</Text>
                <Text style={[styles.cell, styles.cellState, styles.headerCell]}>Estado siguiente</Text>
                <Text style={[styles.cell, styles.cellSmall, styles.headerCell]}>Alerta</Text>
              </View>
              {opLogs.length === 0 ? (
                <Text style={styles.emptyText}>Sin eventos de operación aún</Text>
              ) : (
                opLogs.map((log, i) => (
                  <View key={log.id} style={[styles.tableRow, i % 2 === 0 && styles.tableRowEven]}>
                    <Text style={[styles.cell, styles.cellDate, styles.cellText]}>{formatDate(log.timestamp)}</Text>
                    <View style={[styles.cell, styles.cellState]}>
                      <Badge text={log.fromState || '—'} color="#0C447C" bg="#E6F1FB" />
                    </View>
                    <Text style={[styles.cell, styles.cellEvent, styles.cellText]}>
                      {log.event || '—'}
                      {log.sensorData ? `\n${log.sensorData}` : ''}
                      {log.alertMessage ? `\n⚠ ${log.alertMessage}` : ''}
                    </Text>
                    <View style={[styles.cell, styles.cellState]}>
                      <Badge text={log.toState || '—'} color="#0F6E56" bg="#E1F5EE" />
                    </View>
                    <View style={[styles.cell, styles.cellSmall]}>{alertBadge(log.alertType)}</View>
                  </View>
                ))
              )}
            </View>
          </>
        )}

        <View style={{ height: 32 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:          { flex: 1, backgroundColor: '#F2F2F7' },
  scroll:        { flex: 1 },
  content:       { padding: 16, gap: 12 },
  center:        { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText:   { color: '#555', fontSize: 14 },

  headerRow:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  backBtn:       { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 4 },
  backBtnText:   { color: '#185FA5', fontSize: 15, fontWeight: '600' },
  pdfBtn:        { backgroundColor: '#185FA5', borderRadius: 10, paddingVertical: 9, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 6 },
  pdfBtnDisabled:{ opacity: 0.6 },
  pdfBtnText:    { color: '#FFF', fontSize: 13, fontWeight: '600' },

  header:        { paddingVertical: 4 },
  headerTitle:   { fontSize: 22, fontWeight: '700', color: '#111' },
  headerSub:     { fontSize: 13, color: '#888', marginTop: 2 },
  headerDate:    { fontSize: 11, color: '#AAA', marginTop: 4 },

  tabs:          { flexDirection: 'row', backgroundColor: '#E8E8ED', borderRadius: 10, padding: 3 },
  tab:           { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 8 },
  tabActive:     { backgroundColor: '#FFFFFF' },
  tabText:       { fontSize: 13, color: '#888', fontWeight: '500' },
  tabTextActive: { color: '#185FA5', fontWeight: '700' },

  metricsRow:    { flexDirection: 'row', gap: 8 },
  metricCard:    { flex: 1, backgroundColor: '#FFF', borderRadius: 12, padding: 12,
                   alignItems: 'center', borderTopWidth: 3, borderTopColor: '#185FA5' },
  metricValue:   { fontSize: 22, fontWeight: '700', color: '#185FA5' },
  metricLabel:   { fontSize: 10, color: '#888', marginTop: 4, textAlign: 'center' },

  tableCard:     { backgroundColor: '#FFF', borderRadius: 16, padding: 12 },
  tableTitle:    { fontSize: 13, fontWeight: '700', color: '#111', marginBottom: 12 },
  tableRow:      { flexDirection: 'row', paddingVertical: 8, borderBottomWidth: 0.5, borderBottomColor: '#F0F0F0', alignItems: 'center' },
  tableRowEven:  { backgroundColor: '#FAFAFA' },
  tableHeader:   { backgroundColor: '#F5F5F5', borderRadius: 8, borderBottomWidth: 0 },
  headerCell:    { fontSize: 10, fontWeight: '700', color: '#888', textTransform: 'uppercase' },

  cell:          { paddingHorizontal: 4 },
  cellText:      { fontSize: 11, color: '#333' },
  cellDate:      { flex: 2.5 },
  cellSmall:     { flex: 1.5 },
  cellState:     { flex: 1.5 },
  cellEvent:     { flex: 3 },

  badge:         { paddingHorizontal: 6, paddingVertical: 3, borderRadius: 6, alignSelf: 'flex-start' },
  badgeText:     { fontSize: 10, fontWeight: '700' },

  emptyText:     { textAlign: 'center', color: '#AAA', fontSize: 13, paddingVertical: 24 },
});