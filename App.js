
import React, { useState, useRef, useCallback } from 'react';
import LoginScreen   from './screens/LoginScreen';
import MainScreen    from './components/MainScreen';
import ReportsScreen from './components/ReportsScreen';
import { INITIAL_STATE } from './logic/automata';
 
export default function App() {
  const [screen, setScreen] = useState('login'); // 'login' | 'main' | 'reports'
 
  // ── Estado persistente del MainScreen ────────────────────────────────────────
  // Al ir a Reportes y volver, todo esto se conserva exactamente como estaba.
  const [savedIp, setSavedIp]               = useState('192.168.1.100');
  const [savedState, setSavedState]         = useState(INITIAL_STATE);
  const [savedHistory, setSavedHistory]     = useState([]);
  const [savedConnected, setSavedConnected] = useState(false);
  const [savedEspStatus, setSavedEspStatus] = useState('Sin conexión');
 
  // ── Navegar a Reportes: MainScreen guarda su estado antes de "salir" ─────────
  const handleOpenReports = useCallback(({ currentState, history, connected, espStatus, ip }) => {
    // MainScreen llama esto con su estado actual antes de que cambie la pantalla
    setSavedState(currentState);
    setSavedHistory(history);
    setSavedConnected(connected);
    setSavedEspStatus(espStatus);
    if (ip) setSavedIp(ip);
    setScreen('reports');
  }, []);
 
  // ── Fin de sesión (desconectar) ───────────────────────────────────────────────
  const handleSessionEnd = useCallback((ip) => {
    if (ip) setSavedIp(ip);
    // Reiniciamos el estado guardado para la próxima sesión
    setSavedState(INITIAL_STATE);
    setSavedHistory([]);
    setSavedConnected(false);
    setSavedEspStatus('Sin conexión');
    setScreen('login');
  }, []);
 
  if (screen === 'login') {
    return (
      <LoginScreen
        onLoginSuccess={() => setScreen('main')}
      />
    );
  }
 
  if (screen === 'reports') {
    return (
      <ReportsScreen
        onBack={() => setScreen('main')}
      />
    );
  }
 
  // ── Pantalla principal con estado restaurado ──────────────────────────────────
  return (
    <MainScreen
      patternAuthenticated={true}
      initialIp={savedIp}
      // Estado persistente que sobrevive la visita a Reportes
      restoredState={savedState}
      restoredHistory={savedHistory}
      restoredConnected={savedConnected}
      restoredEspStatus={savedEspStatus}
      onSessionEnd={handleSessionEnd}
      onOpenReports={handleOpenReports}
    />
  );
}