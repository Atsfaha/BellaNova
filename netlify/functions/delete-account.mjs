/* POST /api/account/delete : suppression définitive du compte de la cliente connectée (RGPD).
   Les commandes sont conservées (obligation comptable) mais anonymisées. */
import { supabaseAdmin, siteUrl, userFromRequest } from '../lib/env.mjs';
import { json, fail, readJson, sameOrigin } from '../lib/http.mjs';

export const config = { path: '/api/account/delete', method: 'POST' };

export default async (req) => {
  if (!sameOrigin(req, siteUrl(req))) return fail(403, 'Origine refusée');
  const sb = supabaseAdmin();
  if (!sb) return fail(503, 'La suppression en ligne n’est pas encore activée. Écrivez-nous via la page Contact.');
  const user = await userFromRequest(req, sb);
  if (!user) return fail(401, 'Connexion requise');
  const body = await readJson(req);
  if (!body || body.confirm !== 'SUPPRIMER') return fail(400, 'Confirmation manquante');
  const { data: prof } = await sb.from('profiles').select('role').eq('id', user.id).maybeSingle();
  if (prof && prof.role !== 'customer') return fail(403, 'Un compte de l’équipe ne peut pas être supprimé ici.');
  const { error } = await sb.rpc('anonymize_user', { p_user: user.id });
  if (error) { console.error('[compte]', error.message); return fail(500, 'La suppression a échoué. Merci de réessayer.'); }
  const { error: del } = await sb.auth.admin.deleteUser(user.id);
  if (del) { console.error('[compte] auth', del.message); return fail(500, 'La suppression a échoué. Merci de réessayer.'); }
  return json(200, { deleted: true });
};
