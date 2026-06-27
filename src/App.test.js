import { render, screen } from '@testing-library/react';
import App from './App';

test('renders EcoClean heading', () => {
  render(<App />);
  const heading = screen.getByText(/limpieza sustentable/i);
  expect(heading).toBeInTheDocument();
});
