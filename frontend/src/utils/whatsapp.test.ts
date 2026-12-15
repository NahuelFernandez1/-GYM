import { linkWhatsApp, numeroWhatsApp } from './whatsapp';

test('arma el numero internacional de celular argentino', () => {
  expect(numeroWhatsApp('3534241578')).toBe('5493534241578');
  expect(numeroWhatsApp('11 3576-5122')).toBe('5491135765122');
  expect(numeroWhatsApp('011 15 3576-5122')).toBe('5491135765122');
  expect(numeroWhatsApp('+54 9 11 3576 5122')).toBe('5491135765122');
  expect(numeroWhatsApp('+54 11 3576 5122')).toBe('5491135765122');
  expect(numeroWhatsApp('0353 15 424-1578')).toBe('5493534241578');
});

test('sin telefono o invalido no hay numero, y el link deja elegir el contacto', () => {
  expect(numeroWhatsApp(null)).toBeNull();
  expect(numeroWhatsApp('123')).toBeNull();
  expect(linkWhatsApp(null, 'Hola & chau')).toBe('https://wa.me/?text=Hola%20%26%20chau');
  expect(linkWhatsApp('3534241578', 'PIN: 1234')).toBe('https://wa.me/5493534241578?text=PIN%3A%201234');
});
