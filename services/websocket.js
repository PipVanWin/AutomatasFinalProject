//Este es el archivo más importante de la comunicación 
//Maneja la conexión en tiempo real ESP32
//Se usa la clase webSocket nativa de React Native porque funciona como un navegador 

import { ESP_MESSAGES } from "../constants/message";

//Una clase que encapsula la conexión WebSocket 
//Eso quiere decir que todo lo complejo se queda adentro 
//Mientras que el resto de la app solo llamará métodos simples 

class WebSocketService {
    constructor() {
        this.socket = null;       // la conexión en sí
        this.isConnected = false; // estado de la conexión
        this.listeners = {};      // funciones que escuchan mensajes específicos
    }

    // Se conecta al ESP32
    // ip   - La dirección del ESP32 en la red WiFi
    // port - El puerto que abre el ESP32 (por defecto 8080)
    connect(ip, port = 8080) {
        // Si existe una conexión abierta, se cierra primero
        if (this.socket) {
            this.socket.close();
        }

        // Se crea la conexión WebSocket
        // ws:// es el protocolo, como http:// pero para WebSocket
        this.socket = new WebSocket(`ws://${ip}:${port}`);

        // Evento que dispara cuando la conexión se establece correctamente
        this.socket.onopen = () => {
            this.isConnected = true;
            console.log('Conectado al ESP32');
            // FIX BUG 3: antes emitía 'conection' (typo) y { status: 'conected' } (typo)
            // MainScreen escucha 'connection' y compara con 'connected', así que nunca
            // detectaba la conexión. Corregidos ambos strings.
            this._emit('connection', { status: 'connected' });
        };

        // Evento que se dispara cuando el ESP32 envía un mensaje
        this.socket.onmessage = (event) => {
            const message = event.data;
            console.log('Mensaje del ESP32:', message);
            // Notificamos a quien esté escuchando este mensaje específico
            this._emit('message', message);
            // También notificamos listeners específicos por tipo de mensaje
            this._emit(message, null);
        };

        // Evento que se dispara si hay un error de conexión
        this.socket.onerror = (error) => {
            console.error('Error WebSocket:', error);
            this._emit('error', error);
        };

        // Evento que se dispara cuando la conexión se cierra
        this.socket.onclose = () => {
            this.isConnected = false;
            console.log('Desconectado del ESP32');
            this._emit('connection', { status: 'disconnected' });
        };
    }

    // Envía un mensaje al ESP32
    // SOLO ENVÍA SI HAY UNA CONEXIÓN ACTIVA PARA EVITAR ERRORES
    send(message) {
        if (this.socket && this.isConnected) {
            this.socket.send(message);
            console.log('Enviado al ESP32:', message);
        } else {
            console.warn('No hay conexión con el ESP32');
        }
    }

    // Registra una función que se ejecutará cuando llegue un evento
    // eventName - Nombre del evento o mensaje
    // callback  - Función que se ejecuta con los datos del evento
    on(eventName, callback) {
        if (!this.listeners[eventName]) {
            this.listeners[eventName] = [];
        }
        this.listeners[eventName].push(callback);
    }

    // FIX BUG 4: el método se llamaba "Off" (O mayúscula) pero en MainScreen
    // se invocaba como wsService.off(...) (o minúscula) → el listener nunca
    // se eliminaba, causando memory leaks. Renombrado a "off" en minúscula.
    off(eventName, callback) {
        if (!this.listeners[eventName]) return;
        this.listeners[eventName] = this.listeners[eventName].filter(cb => cb !== callback);
    }

    disconnect() {
        if (this.socket) {
            this.socket.close();
            this.socket = null;
        }
    }

    // Método interno que llama a todos los listeners de un evento
    // El guion bajo al inicio es convención para métodos privados
    _emit(eventName, data) {
        if (!this.listeners[eventName]) return;
        this.listeners[eventName].forEach(cb => cb(data));
    }
}

export default new WebSocketService();
