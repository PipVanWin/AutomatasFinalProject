import React, { useState, useRef } from 'react';
import { View, StyleSheet, PanResponder } from 'react-native';

const CELL_SIZE  = 90;
const DOT_RADIUS = 12;
const PADDING    = 24;

const generatePoints = () => {
  const points = [];
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      points.push({
        index: row * 3 + col,
        x: PADDING + col * CELL_SIZE + CELL_SIZE / 2,
        y: PADDING + row * CELL_SIZE + CELL_SIZE / 2,
      });
    }
  }
  return points;
};

const POINTS    = generatePoints();
const GRID_SIZE = CELL_SIZE * 3 + PADDING * 2;

export default function PatternLock({ onPatternComplete, color = '#185FA5', disabled = false }) {
  const [selectedPoints, setSelectedPoints] = useState([]);
  const [isDrawing, setIsDrawing]           = useState(false);
  const selectedRef = useRef([]);

  // Guardamos el offset del componente en la pantalla
  // para calcular correctamente dónde toca el dedo
  const containerRef = useRef(null);
  const offsetRef    = useRef({ x: 0, y: 0 });

  const findPoint = (x, y) => {
    return POINTS.find(p => {
      const distance = Math.sqrt((p.x - x) ** 2 + (p.y - y) ** 2);
      return distance < CELL_SIZE / 2;
    });
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder:  () => true,

      onPanResponderGrant: (evt) => {
        if (disabled) return;
        // Usamos pageX y pageY que son coordenadas absolutas de pantalla
        // y restamos el offset del contenedor para obtener coordenadas relativas
        const x = evt.nativeEvent.pageX - offsetRef.current.x;
        const y = evt.nativeEvent.pageY - offsetRef.current.y;

        selectedRef.current = [];
        setSelectedPoints([]);
        setIsDrawing(true);

        const point = findPoint(x, y);
        if (point) {
          selectedRef.current = [point.index];
          setSelectedPoints([point.index]);
        }
      },

      onPanResponderMove: (evt) => {
        if (disabled) return;
        const x = evt.nativeEvent.pageX - offsetRef.current.x;
        const y = evt.nativeEvent.pageY - offsetRef.current.y;

        const point = findPoint(x, y);
        if (point && !selectedRef.current.includes(point.index)) {
          selectedRef.current = [...selectedRef.current, point.index];
          setSelectedPoints([...selectedRef.current]);
        }
      },

      onPanResponderRelease: () => {
        setIsDrawing(false);
        if (selectedRef.current.length >= 4) {
          onPatternComplete(selectedRef.current);
        } else {
          setSelectedPoints([]);
          selectedRef.current = [];
        }
      },
    })
  ).current;

  const renderLines = () => {
    const lines  = [];
    const points = selectedRef.current;
    for (let i = 0; i < points.length - 1; i++) {
      const from   = POINTS[points[i]];
      const to     = POINTS[points[i + 1]];
      const dx     = to.x - from.x;
      const dy     = to.y - from.y;
      const length = Math.sqrt(dx * dx + dy * dy);
      const angle  = Math.atan2(dy, dx) * (180 / Math.PI);
      lines.push(
        <View
          key={`line-${i}`}
          style={{
            position:        'absolute',
            left:            from.x,
            top:             from.y - 1,
            width:           length,
            height:          2,
            backgroundColor: color + '80',
            transform: [
              { rotate: `${angle}deg` },
            ],
            transformOrigin: 'left center',
          }}
        />
      );
    }
    return lines;
  };

  return (
    <View
      ref={containerRef}
      onLayout={() => {
        // Cuando el componente se monta medimos su posición exacta en pantalla
        containerRef.current?.measure((fx, fy, width, height, px, py) => {
          offsetRef.current = { x: px, y: py };
        });
      }}
      style={[styles.grid, { width: GRID_SIZE, height: GRID_SIZE }]}
      {...panResponder.panHandlers}
    >
      {renderLines()}

      {POINTS.map(point => {
        const isSelected = selectedPoints.includes(point.index);
        return (
          <View
            key={point.index}
            style={[
              styles.pointContainer,
              {
                left:   point.x - CELL_SIZE / 2,
                top:    point.y - CELL_SIZE / 2,
                width:  CELL_SIZE,
                height: CELL_SIZE,
              },
            ]}
          >
            <View style={[
              styles.pointOuter,
              isSelected && { borderColor: color, borderWidth: 2 }
            ]}>
              <View style={[
                styles.pointInner,
                { backgroundColor: isSelected ? color : '#CCCCCC' }
              ]} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    position:  'relative',
    alignSelf: 'center',
  },
  pointContainer: {
    position:        'absolute',
    alignItems:      'center',
    justifyContent:  'center',
  },
  pointOuter: {
    width:           DOT_RADIUS * 4,
    height:          DOT_RADIUS * 4,
    borderRadius:    DOT_RADIUS * 2,
    borderWidth:     0,
    borderColor:     'transparent',
    alignItems:      'center',
    justifyContent:  'center',
  },
  pointInner: {
    width:        DOT_RADIUS * 2,
    height:       DOT_RADIUS * 2,
    borderRadius: DOT_RADIUS,
  },
});