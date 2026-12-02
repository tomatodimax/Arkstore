import React, { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import Store from './store';
import { Busy } from './ui';
import './styles.css';

const Admin = lazy(() => import('./admin'));
createRoot(document.getElementById('root')).render(
  <BrowserRouter><Suspense fallback={<Busy />}><Routes>
    <Route path="/admin/*" element={<Admin />} />
    <Route path="/*" element={<Store />} />
  </Routes></Suspense></BrowserRouter>,
);
