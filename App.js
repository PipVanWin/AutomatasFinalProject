import React, { useState } from 'react';
import LoginScreen from './screens/LoginScreen';
import MainScreen from './components/MainScreen';

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  if (!isAuthenticated) {
    return (
      <LoginScreen
        onLoginSuccess={() => setIsAuthenticated(true)}
      />
    );
  }

  return <MainScreen />;
}