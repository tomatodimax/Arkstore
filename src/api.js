import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const supabase = url && key ? createClient(url, key) : null;

export async function admin(action, payload = {}) {
  if (!supabase) throw new Error('Configura la conexión a Supabase.');
  const { data, error } = await supabase.rpc('ark_admin', { action, payload });
  if (error) throw error;
  return data;
}

export async function invoke(name, body) {
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (error) {
    const response = await error.context?.json?.().catch(() => null);
    throw new Error(response?.error ?? error.message);
  }
  return data;
}

export async function upload(file) {
  const extension = file.name.split('.').pop().toLowerCase();
  const bucket = supabase.storage.from('ark-media');
  const { data, error } = await bucket.upload(crypto.randomUUID() + '.' + extension, file);
  if (error) throw error;
  return bucket.getPublicUrl(data.path).data.publicUrl;
}

export const money = new Intl.NumberFormat('es-GT', { style: 'currency', currency: 'GTQ' }).format;
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guatemala' }).format();
export const displayDate = (date) => date && new Date(date.length === 10 ? date + 'T12:00:00-06:00' : date)
  .toLocaleDateString('es-GT', { timeZone: 'America/Guatemala' });
export const toList = (value) => value.split('\n').map((line) => line.trim()).filter(Boolean);

export function whatsapp(number, message = '') {
  const digits = number?.replace(/\D/g, '');
  return digits ? 'https://wa.me/' + (digits.length === 8 ? '502' + digits : digits)
    + (message ? '?text=' + encodeURIComponent(message) : '') : '';
}

export function safeMedia(value) {
  return /^https?:\/\//i.test(value || '') ? value : undefined;
}
