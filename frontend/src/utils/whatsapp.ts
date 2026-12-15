/**
 * Link de WhatsApp con el mensaje ya escrito. Los telefonos se cargan como sea
 * ("11 3576-5122", "011 15...", "+54 9 11..."): se dejan solo los numeros y se arma
 * el formato internacional de celular argentino (549 + area + numero).
 * Si no hay telefono, el link abre WhatsApp para elegir el contacto a mano.
 */
export function numeroWhatsApp(telefono?: string | null): string | null {
  if (!telefono) return null;
  let n = telefono.replace(/\D/g, '');
  if (n.startsWith('00')) n = n.slice(2);
  if (n.startsWith('549')) return n.length >= 12 ? n : null;
  if (n.startsWith('54')) n = n.slice(2);
  if (n.startsWith('0')) n = n.slice(1);
  // "11 15 3576 5122": el 15 de celular local sobra en el formato internacional.
  const conQuince = n.match(/^(\d{2,4})15(\d{6,8})$/);
  if (conQuince && conQuince[1].length + conQuince[2].length === 10) n = conQuince[1] + conQuince[2];
  return n.length === 10 ? `549${n}` : null;
}

export function linkWhatsApp(telefono: string | null | undefined, mensaje: string): string {
  const numero = numeroWhatsApp(telefono);
  const texto = encodeURIComponent(mensaje);
  return numero ? `https://wa.me/${numero}?text=${texto}` : `https://wa.me/?text=${texto}`;
}
