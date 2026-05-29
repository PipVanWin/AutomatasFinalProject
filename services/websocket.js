//Este es el archivo más importante de la comunicación 
//Maneja la conexión en tiempo real ESP32
//Se usa la clase webSocket nativa de React Native porque funciona como una navegador 

import { ESP_MESSAGES } from "../constants/message";

//Una clase que encapsula la conexión WebSocket 
//Eso quiere decir que todo lo complejo se queda adentro 
//Mientras que el resto de la app solo llamará metodos simples 

class WebSocketService {
    constructor(){
        this.socket = null; // la conexion entre si 
        this.isConnected = false; //Estado de la conexión 
        this.listeners = {}; //Funciones que escuhan los mensajes especificos 

    }

    //Se conecta al ESP32
    //EXPLICACIÓN: ip - La dirección del ESP32 en la red WIFI 
    //port: El puerto que abre el ESP32, casi por defecto abre el 8080
    connect(ip, port = 8080){
        //Si existe una conexión abierta se cierra primero 
        if(this.socket){
            this.socket.close();
        }

        //Se creea la conexión WebSocket
        //ws:// es el protocolo como http:// pero para el WebSocket
        this.socket = new WebSocket(`ws://${ip}:${port}`);

        //Este es el evento que dispara cuando la conexión se establece correctamente 
        this.socket.onopen = () => {
            this.isConnected = true;
            console.log('Conectado al ESP32');
            this._emit('conection', { status: 'conected'});

        };

        //Este es el evento que se dispara cuando el ESP32 nos envía un mensaje 
        this.socket.onmessage = (event) => {
            const message = event.data;
            console.log('Mensaje del ESP32:', message);
            // Notificamos a quien esté escuchando este mensaje específico
            this._emit('message', message);
            // También notificamos listeners específicos por tipo de mensaje
            this._emit(message, null);
        };

        // Este evento se dispara si hay un error de conexión
            this.socket.onerror = (error) => {
            console.error('Error WebSocket:', error);
            this._emit('error', error);
        };

        //Este es el evento que se dispara cuando la conexión se cierra 
        this.socket.onclose = () => {
            this.isConnected = false;
            console.log('Desconectado del ESP32');
            this._emit('connection', { status: 'disconnected' });
        };
    }



        //Envía un mensaje al ESP32
        //SOLO ENVÍA SI HAY UNA CONEXIÓN ACTIVA PARA EVITAR ERRORES 
        send(message){
           if (this.socket && this.isConnected) {
            this.socket.send(message);
            console.log('Enviado al ESP32:', message);
            } else {
            console.warn('No hay conexión con el ESP32');
            } 
        }

        //Registra una funcion que se ejecutará cuando llegue un evento 
        //eventName - Nombre del evento o mensaje 
        //callback - funcion que se ejecuta con los datos del evento 
        on(eventName, callback){
            if(!this.listeners[eventName]){
                this.listeners[eventName] = [];
            }
            this.listeners[eventName].push(callback);
        }

        //Elimina un listener para evitar las fugas de memoria 
        //Importante llamarlo cuando un componente se desmonta 

        Off(eventName, callback){
            if(!this.listeners[eventName]) return;
            this.listeners[eventName] = this.listeners[eventName].filter(cb => cb !== callback);
        }

        disconnect(){
            if(this.socket){
                this.socket.close();
                this.socket = null;
            }
        }

        //Este es un metodo interno que llama a todos los listeners de un evento 
        //El guion bajo al inicio es convención para metodos privados 

        _emit(eventName, data){
            if(!this.listeners[eventName]) return;
            this.listeners[eventName].forEach(cb => cb (data));                
        }
 }

 export default new WebSocketService();