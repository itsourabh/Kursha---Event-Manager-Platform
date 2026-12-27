import { fireEvent, render, screen } from '@testing-library/react';
import App from './App';

test('renders the requested navigation links', () => {
  render(<App />);

  expect(screen.getByRole('link', { name: 'Kursha home' })).toHaveAttribute('href', '/');
  expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
  expect(screen.getByRole('link', { name: 'Blogs' })).toHaveAttribute('href', '/blogs');
  expect(screen.getByRole('link', { name: 'Calendar' })).toHaveAttribute('href', '/calendar');
  expect(screen.getByRole('link', { name: 'Videos' })).toHaveAttribute('href', '/videos');
  expect(screen.getByRole('link', { name: 'News' })).toHaveAttribute('href', '/news');
  expect(screen.getByRole('link', { name: 'Articles' })).toHaveAttribute('href', '/articles');
  expect(screen.getByRole('link', { name: 'Admin' })).toHaveAttribute('href', '/admin');
});

test('switches navigation labels between English and Hindi', () => {
  render(<App />);

  fireEvent.click(screen.getByRole('button', { name: 'Switch to Hindi' }));
  expect(screen.getByRole('link', { name: 'होम' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'ब्लॉग' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'कैलेंडर' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'वीडियो' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'समाचार' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'प्रशासन' })).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Switch to English' }));
  expect(screen.getByRole('link', { name: 'Home' })).toBeInTheDocument();
});
