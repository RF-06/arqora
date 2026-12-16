'use client';

import React from 'react';
import { getRoomPolygon } from '@/engine/geometry/obb';
import type { PlacedFurnitureItem, RoomConfig } from '@/types/spatial';

export function MiniFloorPlanPreview({
  room,
  furniture,
}: {
  room: RoomConfig;
  furniture: PlacedFurnitureItem[];
}) {
  const pad = 42;
  const vbW = room.widthCm + pad * 2;
  const vbH = room.depthCm + pad * 2;
  const poly = getRoomPolygon(room);
  const polyStr = poly.map((p) => `${p.x + pad},${p.y + pad}`).join(' ');

  return (
    <svg
      viewBox={`0 0 ${vbW} ${vbH}`}
      className="h-full w-full"
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
    >
      {/* Room Floor */}
      <polygon
        points={polyStr}
        fill={room.wallColor || '#FAF6EE'}
        stroke="#333B35"
        strokeWidth={Math.max(8, room.wallThicknessCm * 0.7)}
        strokeLinejoin="round"
      />

      {/* Openings */}
      {room.openings.map((op) => {
        const isH = op.wall === 'NORTH' || op.wall === 'SOUTH';
        const x =
          op.wall === 'WEST'
            ? pad
            : op.wall === 'EAST'
              ? pad + room.widthCm
              : pad + op.offsetCm;
        const y =
          op.wall === 'NORTH'
            ? pad
            : op.wall === 'SOUTH'
              ? pad + room.depthCm
              : pad + op.offsetCm;

        return (
          <line
            key={op.id}
            x1={x}
            y1={y}
            x2={isH ? x + op.widthCm : x}
            y2={isH ? y : y + op.widthCm}
            stroke={op.kind === 'WINDOW' ? '#7AA6B8' : '#EBA477'}
            strokeWidth={Math.max(10, room.wallThicknessCm * 0.85)}
          />
        );
      })}

      {/* Placed Furniture (rugs first, then solid) */}
      {[...furniture]
        .sort((a, b) => (a.layer === 'FLOOR_RUG' ? -1 : b.layer === 'FLOOR_RUG' ? 1 : 0))
        .map((item) => {
          const fill =
            item.materials?.upholstery?.hex ||
            item.materials?.surface?.hex ||
            item.materials?.wood?.hex ||
            item.materials?.fabric?.hex ||
            '#A3B39A';
          return (
            <g
              key={item.id}
              transform={`translate(${item.xCm + pad}, ${item.yCm + pad}) rotate(${item.rotationDeg})`}
            >
              <rect
                x={-item.widthCm / 2}
                y={-item.depthCm / 2}
                width={item.widthCm}
                height={item.depthCm}
                rx={item.layer === 'FLOOR_RUG' ? 4 : 8}
                fill={fill}
                fillOpacity={item.layer === 'FLOOR_RUG' ? 0.55 : 0.92}
                stroke="#333B35"
                strokeWidth={item.layer === 'FLOOR_RUG' ? 2 : 3}
              />
            </g>
          );
        })}
    </svg>
  );
}
