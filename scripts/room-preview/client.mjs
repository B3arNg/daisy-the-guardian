import React from 'react';
import { createRoot } from 'react-dom/client';
import DaisyHome from '../../src/components/room/DaisyHome.tsx';
import { sampleUser } from './store.mjs';

createRoot(document.getElementById('room')).render(
  React.createElement(DaisyHome, { userId: sampleUser.id, username: sampleUser.name, offline: true }),
);
