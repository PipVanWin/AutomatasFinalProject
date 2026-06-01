//Se define todos los mensajes que viajan entre la app y el ESP32
//Están separados en dos grupos 1. los que envia la app 2. los que recibe 
//El tener todo en un solo lugar puede evitar errore de tipo y faciliatar cambios 

//Mensaje que la app envía al ESP32
export const APP_MESSAGES = {
  AUTH_OK: 'AUTH_OK',
  AUTH_FAIL: 'AUTH_FAIL',
  OPERATION_START: 'OPERATION_START',
  SESSION_END: 'SESSION_END',
  SESSION_ERROR: 'SESSION_ERROR',
};

export const ESP_MESSAGES = {
  OBJECT_DETECTED: 'OBJECT_DETECTED',
  OBJECT_ENTERED: 'OBJECT_ENTERED',
  LED_DONE: 'LED_DONE',
  FAN_DONE: 'FAN_DONE',
  OBJECT_EXTRACTED: 'OBJECT_EXTRACTED',
  HARDWARE_ERROR: 'HARDWARE_ERROR',
  CONNECTED: 'CONNECTED',
  NFC_OK: 'NFC_OK',
  NFC_WRONG: 'NFC_WRONG',
  NFC_FAIL: 'NFC_FAIL',
};