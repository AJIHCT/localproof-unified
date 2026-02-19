const supabase = require('../db');

const POINTS = {
  signup: 25,
  checkin: 50,
  share_facebook: 25,
  share_x: 25,
  review_google: 50,
  review_facebook: 25,
};

async function awardPoints(userId, businessId, amount, action, referenceId = null) {
  // Insert ledger entry
  const { error: ledgerErr } = await supabase.from('points_ledger').insert({
    user_id: userId,
    business_id: businessId,
    amount,
    action,
    reference_id: referenceId,
  });
  if (ledgerErr) throw ledgerErr;

  // Update enrollment balance via RPC or fetch-then-update
  const { data: enrollment, error: fetchErr } = await supabase
    .from('enrollments')
    .select('points_balance, total_points_earned')
    .eq('user_id', userId)
    .eq('business_id', businessId)
    .single();
  if (fetchErr) throw fetchErr;

  const { error: updateErr } = await supabase
    .from('enrollments')
    .update({
      points_balance: enrollment.points_balance + amount,
      total_points_earned: enrollment.total_points_earned + amount,
    })
    .eq('user_id', userId)
    .eq('business_id', businessId);
  if (updateErr) throw updateErr;
}

async function deductPoints(userId, businessId, amount, referenceId) {
  const { error: ledgerErr } = await supabase.from('points_ledger').insert({
    user_id: userId,
    business_id: businessId,
    amount: -amount,
    action: 'reward_redeemed',
    reference_id: referenceId,
  });
  if (ledgerErr) throw ledgerErr;

  const { data: enrollment, error: fetchErr } = await supabase
    .from('enrollments')
    .select('points_balance')
    .eq('user_id', userId)
    .eq('business_id', businessId)
    .single();
  if (fetchErr) throw fetchErr;

  const { error: updateErr } = await supabase
    .from('enrollments')
    .update({ points_balance: enrollment.points_balance - amount })
    .eq('user_id', userId)
    .eq('business_id', businessId);
  if (updateErr) throw updateErr;
}

async function hasCheckedInToday(userId, businessId) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const { data, error } = await supabase
    .from('checkins')
    .select('id')
    .eq('user_id', userId)
    .eq('business_id', businessId)
    .gte('created_at', today.toISOString())
    .lt('created_at', tomorrow.toISOString())
    .limit(1);
  if (error) throw error;
  return data.length > 0;
}

module.exports = { POINTS, awardPoints, deductPoints, hasCheckedInToday };
