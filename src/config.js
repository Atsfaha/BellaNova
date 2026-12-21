/* Connexion Supabase du site.
   Ces deux valeurs sont PUBLIQUES par nature (elles sont envoyées à chaque visiteur) :
   la sécurité repose sur les règles RLS de la base, pas sur leur secret.
   Elles peuvent être remplacées par les variables Netlify VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY.
   Ne JAMAIS mettre ici la clé « service_role » ni une clé Stripe secrète. */
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'https://kbzikislssqhqeqtulan.supabase.co';
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_E15Dni1ehIkBVCuge_1tpQ_s0pgubpf';

/* Clé publique Stripe (mode test). Publique elle aussi ; le paiement passe par la page hébergée
   par Stripe, elle servira si un paiement intégré à la page est ajouté plus tard. */
export const STRIPE_PUBLISHABLE_KEY = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY || 'pk_test_51UotXFPPna6L3w1843Kl6zBVDZ1KjkvhZDDPBzGqVrdmROhyDCqcBpH1Co8PvMNV7ZHTU0O1m105QUqqm09r7bpK00DFiShWgY';
