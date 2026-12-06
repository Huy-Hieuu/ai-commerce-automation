import '@fontsource-variable/archivo/wdth.css';
import '@fontsource-variable/jetbrains-mono/wght.css';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import './styles/index.css';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { Analytics } from './pages/Analytics.tsx';
import { Board } from './pages/Board.tsx';
import { Capacity } from './pages/Capacity.tsx';
import { ItemPage } from './pages/ItemPage.tsx';
import { Library } from './pages/Library.tsx';
import { NewBatch } from './pages/NewBatch.tsx';
import { Products } from './pages/Products.tsx';
import { Publishing } from './pages/Publishing.tsx';
import { Review } from './pages/Review.tsx';
import { Shell } from './Shell.tsx';

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
});

const router = createBrowserRouter([
  {
    element: <Shell />,
    children: [
      { index: true, element: <Board /> },
      { path: 'review/:id?', element: <Review /> },
      { path: 'products', element: <Products /> },
      { path: 'batches/new', element: <NewBatch /> },
      { path: 'library', element: <Library /> },
      { path: 'publishing', element: <Publishing /> },
      { path: 'analytics', element: <Analytics /> },
      { path: 'capacity', element: <Capacity /> },
      { path: 'items/:id', element: <ItemPage /> },
    ],
  },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
